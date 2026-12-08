// supabase/functions/send-account-email/index.ts
// Sends a transactional account email — a welcome for a hat the signed-in
// user just took on, or a password-changed security notice — to that same
// user's own address.
//
// Replaces the client-side path where the app built the HTML itself and posted
// it to the old general-purpose send-email endpoint. The caller now names only
// WHICH email it is; the template, the recipient and the name on it are all
// resolved here, so the phone can neither choose who receives our branded mail
// nor what it says.
//
// `kind` is the one thing the caller supplies, and it deliberately is not
// derived from the account's role: a provider adding a client hat gets a
// CLIENT-side email, and role would give the wrong answer. Nor is it derivable
// here at all — by the time this runs the second hat is already on the account,
// so the row looks identical to a dual-hat account of long standing and cannot
// say which hat was just taken on. It only selects between our own templates
// going to the user's own address, so it carries no authority.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  clientWelcomeEmail,
  providerWelcomeEmail,
  passwordChangedEmail,
  clientHatAddedEmail,
  providerHatAddedEmail,
  generalWelcomeEmail,
  linkOnlyWelcomeEmail,
  linkOnlyHatAddedEmail,
  linkOnlyClientHatAddedEmail,
} from '../_shared/emailTemplates.ts';
import { serveWithReporting } from '../_shared/serveWithReporting.ts';
import { reportError } from '../_shared/reportError.ts';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!;
const FROM_EMAIL = 'CERVICED <noreply@cerviced.co>';

const KINDS = [
  'client_welcome',
  'provider_welcome',
  'password_changed',
  // An account that already exists here taking on its second hat. Separate
  // kinds rather than reusing the welcomes, which greet a stranger.
  'client_hat_added',
  'provider_hat_added',
  // The brand email: what CERVICED is and what it offers, both hats. Not
  // hat-specific and not tied to an event on the account, so it is the one
  // kind here that is safe to send to anybody at any point.
  'general_welcome',
] as const;
type Kind = typeof KINDS[number];

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

serveWithReporting('send-account-email', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer\s+/i, '');
    if (!jwt) return json({ error: 'Not signed in.' }, 401);

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    const { data: userData, error: userError } = await supabase.auth.getUser(jwt);
    const user = userData?.user;
    if (userError || !user) return json({ error: 'Not signed in.' }, 401);

    const { kind } = await req.json();
    if (!KINDS.includes(kind as Kind)) return json({ error: 'Unknown email kind.' }, 400);

    const [{ data: account }, { data: provider }] = await Promise.all([
      supabase
        .from('users')
        .select('name, email, business_name, external_booking_url')
        .eq('id', user.id)
        .maybeSingle(),
      supabase
        .from('providers')
        // No email — the provider email is deliberately no longer a recipient,
        // so fetching it would just be dead weight.
        // logo_url: the provider emails open on the provider's own logo when
        // they have one (user, 2026-12-02). A public storage link.
        .select('display_name, booking_mode, logo_url')
        .eq('user_id', user.id)
        .maybeSingle(),
    ]);

    const name = account?.name ?? '';
    // A link-only pro (books on their own page) has no services, prices or
    // availability here, so the provider kinds and client_hat_added get the
    // link-only wording for them. Decided here from the account, not by a separate kind from the
    // app: a new kind needs this function redeployed before the app can send
    // it, and an app ahead of the deploy loses the email silently. At sign-up
    // there is no providers row yet, so the link saved on users decides.
    const isLinkOnly = provider
      ? provider.booking_mode === 'external'
      : Boolean(account?.external_booking_url);
    const businessName = provider?.display_name ?? account?.business_name ?? undefined;

    // EVERY kind goes to the login address, including the provider ones.
    //
    // They used to prefer the business address, on the reasoning that it is
    // the address a business actually reads. In practice a live account had
    // `nailsbyellie@gamil.com` on file — "gamil", a registered typosquat of
    // gmail.com with working MX records — so the mail was accepted and
    // delivered to a third party instead of bouncing, and the provider simply
    // never received it. Nothing validates business addresses on the way in,
    // so that failure is silent and repeatable.
    //
    // The login address is the one address on the account that has been
    // verified: it had to receive a code before the account could exist. Until
    // business addresses are validated at entry, it is the only one we know
    // the account holder actually reads. Restore business-address routing when
    // that validation exists, not before.
    const to = account?.email || user.email;

    if (!to) return json({ error: 'No address on file for this account.' }, 422);

    // Raw, not escaped: the templates escape their own HTML interpolations and
    // keep the subject line as plain text. Escaping here escaped the subject
    // too, so a business with "&" in its name got "&amp;" in the inbox.
    // Raw: the template only shows a link from our own storage (emailImageUrl).
    const logoUrl = provider?.logo_url ?? null;
    const providerParams = {
      name,
      ...(businessName ? { businessName } : {}),
      logoUrl,
    };

    const { subject, html } = kind === 'provider_welcome'
      ? (isLinkOnly ? linkOnlyWelcomeEmail(providerParams) : providerWelcomeEmail(providerParams))
      : kind === 'provider_hat_added'
      ? (isLinkOnly ? linkOnlyHatAddedEmail(providerParams) : providerHatAddedEmail(providerParams))
      : kind === 'password_changed'
      ? passwordChangedEmail({ name })
      : kind === 'client_hat_added'
      ? (isLinkOnly ? linkOnlyClientHatAddedEmail({ name }) : clientHatAddedEmail({ name }))
      : kind === 'general_welcome'
      ? generalWelcomeEmail({ name })
      : clientWelcomeEmail({ name });

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: FROM_EMAIL, to, subject, html }),
    });

    if (!res.ok) {
      const errText = await res.text();
      reportError(`[account-email] ${kind} for ${user.id} failed: ${errText}`);
      return json({ error: 'Send failed.' }, 502);
    }

    // Report the address actually used. The caller cannot influence it — it is
    // resolved above from the JWT's own account — so echoing it back tells the
    // signed-in user only where their own mail went. Worth returning because
    // the provider kinds resolve to the business address, and "sent" with no
    // address hides a wrong one on file.
    return json({ sent: true, to });
  } catch (error) {
    reportError(`[account-email] unhandled: ${error instanceof Error ? error.message : String(error)}`);
    return json({ error: error instanceof Error ? error.message : String(error) }, 500);
  }
});
