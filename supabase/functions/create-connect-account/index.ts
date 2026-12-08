import { readProviderFinance } from '../_shared/providerFinance.ts';
import { createConnectedAccount } from '../_shared/createConnectedAccount.ts';
import {
  DEFAULT_PAYOUT_SCHEDULE, getStripePayoutSchedule, parsePayoutScheduleChoice, setStripePayoutSchedule,
  type PayoutScheduleView,
} from '../_shared/payoutSchedule.ts';
import { createClient } from 'npm:@supabase/supabase-js@2.100.0';
import Stripe from 'npm:stripe@17.4.0';
import { serveWithReporting } from '../_shared/serveWithReporting.ts';
import { reportError } from '../_shared/reportError.ts';

// Express onboarding for CERVICED providers. Chosen model: "buyers purchase
// from you" + split payouts (Uber-Eats pattern) — the platform is merchant of
// record and pays providers out by Transfer. This function creates (or reuses)
// the provider's Express connected account and returns a hosted Account Link
// the app opens so Stripe collects KYC/bank details. It never trusts a
// client-sent account id; it resolves the account from the caller's own
// provider row and writes it with the service role.

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY')!, {
  apiVersion: '2024-12-18.acacia',
  httpClient: Stripe.createFetchHttpClient(),
});

interface RequestBody {
  // Deep links the app registers so Stripe can bounce the provider back into
  // it. `refreshUrl` is hit if the link expired before completion; `returnUrl`
  // when they finish (or bail) — the app then re-reads the account status.
  action?: 'onboard' | 'status' | 'dashboard' | 'finance' | 'payout_schedule' | 'set_payout_schedule';
  cursor?: string;
  /** set_payout_schedule: { interval, weeklyDay?, monthlyDay? } (parsePayoutScheduleChoice). */
  schedule?: unknown;
}

type AdminClient = ReturnType<typeof createClient>;

/**
 * Gives an account the default bank payout schedule (monthly, on the 1st) the
 * first time the app sees it, and never again, so a provider's own choice is
 * never overwritten. Claims the row first, so only one call applies it; gives
 * the claim back if Stripe refuses, so a later call tries again. Returns null
 * if the schedule has already been set.
 */
async function applyDefaultPayoutSchedule(admin: AdminClient, providerId: string, accountId: string): Promise<PayoutScheduleView | null> {
  const { data: claimed, error: claimError } = await admin.from('providers')
    .update({ stripe_payout_schedule_set_at: new Date().toISOString() })
    .eq('id', providerId).is('stripe_payout_schedule_set_at', null)
    .select('id');
  if (claimError) throw claimError;
  if (!claimed?.length) return null;
  try {
    return await setStripePayoutSchedule(Deno.env.get('STRIPE_SECRET_KEY')!, accountId, DEFAULT_PAYOUT_SCHEDULE);
  } catch (err) {
    const { error: releaseError } = await admin.from('providers')
      .update({ stripe_payout_schedule_set_at: null }).eq('id', providerId);
    if (releaseError) reportError(`[create-connect-account] could not release payout schedule claim for ${providerId}: ${String(releaseError)}`);
    throw err;
  }
}

serveWithReporting('create-connect-account', async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    );
    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Invalid session' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body: RequestBody = await req.json();

    // Resolve the caller's OWN provider row (providers.user_id = auth.uid()).
    // The RLS SELECT policy already scopes this to the caller, but we filter
    // explicitly too so the account can only ever be attached to their row.
    const { data: provider, error: providerError } = await supabase
      .from('providers')
      .select('id, stripe_account_id, display_name, stripe_payout_schedule_set_at')
      .eq('user_id', user.id)
      .single();
    if (providerError || !provider) {
      return new Response(JSON.stringify({ error: 'No provider profile for this account' }), {
        status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    let accountId = provider.stripe_account_id as string | null;
    const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
    if (body.action === 'status') {
      if (!accountId) return json({ connected: false, payoutsEnabled: false, detailsSubmitted: false });
      const account = await stripe.accounts.retrieve(accountId);
      const { error } = await admin.from('providers').update({
        stripe_charges_enabled: account.charges_enabled,
        stripe_payouts_enabled: account.payouts_enabled,
        stripe_details_submitted: account.details_submitted,
      }).eq('id', provider.id);
      if (error) throw error;
      // Which bank payouts land in, so the app can name it without the
      // provider opening Stripe. Bank name and last four only — Stripe never
      // returns the full number, and the app never handles bank details.
      const banks = (account.external_accounts?.data ?? [])
        .filter((ext): ext is Stripe.BankAccount => ext.object === 'bank_account');
      const bank = banks.find(b => b.default_for_currency) ?? banks[0];
      return json({ connected: true, payoutsEnabled: account.payouts_enabled,
        detailsSubmitted: account.details_submitted,
        requirementsDue: account.requirements?.currently_due?.length ?? 0,
        bankAccount: bank ? { bankName: bank.bank_name ?? null, last4: bank.last4 } : null });
    }
    if (body.action === 'finance') {
      if (body.cursor !== undefined && (typeof body.cursor !== 'string' || !/^po_[A-Za-z0-9]+$/.test(body.cursor))) {
        return json({ error: 'Invalid payout cursor' }, 400);
      }
      return json(await readProviderFinance(stripe, accountId, body.cursor));
    }
    // How often Stripe pays this provider's balance into their bank. Read
    // from Stripe, the only copy; the first read gives the default.
    if (body.action === 'payout_schedule') {
      if (!accountId) return json({ schedule: null });
      const secret = Deno.env.get('STRIPE_SECRET_KEY')!;
      // If Stripe refuses the default (an account still being set up, say),
      // show what Stripe has; the next read tries the default again.
      const applied = provider.stripe_payout_schedule_set_at
        ? null
        : await applyDefaultPayoutSchedule(admin, provider.id, accountId).catch(err => {
          reportError(`[create-connect-account] default payout schedule not applied for ${provider.id}: ${String(err)}`);
          return null;
        });
      return json({ schedule: applied ?? await getStripePayoutSchedule(secret, accountId) });
    }
    if (body.action === 'set_payout_schedule') {
      if (!accountId) return json({ code: 'payout_schedule_needs_stripe', error: 'Set up Stripe first.' }, 409);
      const choice = parsePayoutScheduleChoice(body.schedule);
      if (!choice) return json({ code: 'payout_schedule_invalid', error: 'Choose daily, weekly or monthly.' }, 400);
      // Stamp first, so no later read applies the default over this choice.
      // If Stripe refuses it, the stamp goes back to what it was, so a
      // provider who never got the default still gets it.
      const { error: stampError } = await admin.from('providers')
        .update({ stripe_payout_schedule_set_at: new Date().toISOString() }).eq('id', provider.id);
      if (stampError) throw stampError;
      try {
        const schedule = await setStripePayoutSchedule(Deno.env.get('STRIPE_SECRET_KEY')!, accountId, choice);
        return json({ schedule });
      } catch (err) {
        const { error: restoreError } = await admin.from('providers')
          .update({ stripe_payout_schedule_set_at: provider.stripe_payout_schedule_set_at ?? null }).eq('id', provider.id);
        if (restoreError) reportError(`[create-connect-account] could not restore payout schedule stamp for ${provider.id}: ${String(restoreError)}`);
        throw err;
      }
    }
    if (body.action === 'dashboard') {
      if (!accountId) throw new Error('No connected account');
      const link = await stripe.accounts.createLoginLink(accountId);
      return json({ url: link.url });
    }
    if (body.action && body.action !== 'onboard') return json({ error: 'Invalid action' }, 400);

    // Create the Express account once; reuse it on every subsequent call so a
    // provider who re-opens onboarding continues the same account rather than
    // orphaning a new one each time.
    if (!accountId) {
      if (!user.email?.trim()) return json({ code: 'stripe_contact_email_required', error: 'Add an email address to your account before setting up Stripe.' }, 422);
      const account = await createConnectedAccount(Deno.env.get('STRIPE_SECRET_KEY')!, provider.id, user.id, user.email);
      accountId = account.id;

      // Persist with the service role — clients cannot write these columns
      // (REVOKE UPDATE in the schema migration). Guard against a concurrent
      // create by only writing when the row still has no account id.
      const { error: writeError } = await admin.from('providers')
        .update({ stripe_account_id: accountId }).eq('id', provider.id).is('stripe_account_id', null);
      if (writeError) throw writeError;
      const { data: fresh, error: readError } = await admin.from('providers')
        .select('stripe_account_id').eq('id', provider.id).single();
      if (readError || !fresh?.stripe_account_id) throw readError ?? new Error('Account could not be linked');
      accountId = fresh.stripe_account_id;

      // Start the new account on the default bank schedule. Not fatal: if
      // Stripe refuses, the next Payments read applies it instead.
      await applyDefaultPayoutSchedule(admin, provider.id, accountId)
        .catch(err => reportError(`[create-connect-account] default payout schedule not applied for ${provider.id}: ${String(err)}`));

    }

    // A fresh Account Link every call — they are single-use and short-lived.
    const accountLink = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/stripe-connect-return?result=refresh`,
      return_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/stripe-connect-return?result=return`,
      type: 'account_onboarding',
    });

    return new Response(
      JSON.stringify({ url: accountLink.url, accountId }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  } catch (err) {
    reportError(`[create-connect-account] fatal: ${String(err)}`);
    // Friendly to the client, real reason in the logs (error-message-sweep).
    return new Response(
      JSON.stringify({ code: 'stripe_setup_unavailable', error: 'Stripe account setup is unavailable. Please try again or contact support.' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
});


function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
}
