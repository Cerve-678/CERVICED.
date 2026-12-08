// supabase/functions/provider-add-client-booking/index.ts
// Add booking, for someone who isn't on CERVICED yet. The provider types the
// client's name, email and mobile; this opens the same account the website
// opens when someone books there (email, no password, signed into later with
// an emailed code), just without the code step, and books them in through
// provider_create_manual_booking exactly as for an existing client.
//
// From there it is a website booking: the confirmation email with its Manage
// booking link, the address email, the day-before reminder. Nothing new is
// sent from here: the database queues all of those off the booking itself.
//
//   - An email that already has an account books that account, and leaves
//     everything on it as it is. The answer doesn't say which happened, so a
//     provider can't use this to find out whether an email is on CERVICED.
//   - A new account is stamped app_metadata.added_by_provider (its holder
//     can't edit app_metadata) so it can always be told apart from one the
//     person opened themselves.
//   - If the booking is refused (slot taken, outside the booking window…),
//     an account made by this call is removed again, so a refusal never
//     leaves behind an account with nothing on it.
//
// CALLER: a signed-in provider (verify_jwt). The booking is made with the
// caller's own session, so every ownership, hours and overlap check in
// provider_create_manual_booking applies as it does in the app.
import { createClient } from 'npm:@supabase/supabase-js@2.100.0';
import { serveWithReporting } from '../_shared/serveWithReporting.ts';
import { reportError } from '../_shared/reportError.ts';
import { cleanNewClient, type NewClient } from '../_shared/newClient.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

/** A reason written for the provider to read, shown as it is (the app treats
 *  P0001 as the database's own guard wording). */
function refuse(message: string, status = 400): Response {
  return json({ error: message, code: 'P0001' }, status);
}

type Admin = ReturnType<typeof createClient>;

/** The account for this email: an existing one, or a new website-style one. */
async function resolveAccount(
  admin: Admin,
  client: NewClient,
  providerId: string,
): Promise<{ userId: string; createdLogin: boolean; createdProfile: boolean } | Response> {
  let userId: string;
  let createdLogin = false;

  const { data: created, error: createError } = await admin.auth.admin.createUser({
    email: client.email,
    // Unconfirmed, as a website account is until its code is entered. Auth
    // sends nothing for an admin-made user; the first email they get is the
    // booking confirmation.
    email_confirm: false,
    user_metadata: { name: client.name, role: 'user', phone: client.phone },
    app_metadata: {
      added_by_provider: providerId,
      added_by_provider_at: new Date().toISOString(),
    },
  });

  if (created?.user) {
    userId = created.user.id;
    createdLogin = true;
  } else {
    const code = (createError as { code?: string } | null)?.code;
    const message = (createError as { message?: string } | null)?.message ?? '';
    if (code !== 'email_exists' && !/already (been )?registered|already exists/i.test(message)) {
      reportError('[provider-add-client-booking] createUser failed:', createError);
      return json({ error: 'Something went wrong.' }, 500);
    }
    // The email is already a login. generateLink hands back that user
    // without sending anything (the link it makes is never used).
    const { data: link, error: linkError } = await admin.auth.admin.generateLink({
      type: 'magiclink',
      email: client.email,
    });
    if (linkError || !link?.user) {
      reportError('[provider-add-client-booking] finding the existing login failed:', linkError);
      return json({ error: 'Something went wrong.' }, 500);
    }
    userId = link.user.id;
  }

  // The same row the website's sign-in writes (createSocialProfileIfMissing),
  // as a client. Never overwrites: an account that already has a row keeps it
  // exactly as it is, name and all.
  const { data: inserted, error: profileError } = await admin
    .from('users')
    .upsert(
      {
        id: userId,
        email: client.email,
        name: client.name,
        phone: client.phone,
        role: 'user',
        login_method: 'email',
        has_client_profile: true,
      },
      { onConflict: 'id', ignoreDuplicates: true },
    )
    .select('id');
  if (profileError) {
    reportError('[provider-add-client-booking] profile insert failed:', profileError);
    if (createdLogin) await removeLogin(admin, userId);
    return json({ error: 'Something went wrong.' }, 500);
  }

  return { userId, createdLogin, createdProfile: (inserted ?? []).length > 0 };
}

async function removeLogin(admin: Admin, userId: string): Promise<void> {
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) reportError('[provider-add-client-booking] could not remove the new login:', error);
}

/** Undo what resolveAccount made, when the booking itself was refused. */
async function undoAccount(
  admin: Admin,
  account: { userId: string; createdLogin: boolean; createdProfile: boolean },
): Promise<void> {
  if (account.createdProfile) {
    const { error } = await admin.from('users').delete().eq('id', account.userId);
    if (error) reportError('[provider-add-client-booking] could not remove the new profile:', error);
  }
  if (account.createdLogin) await removeLogin(admin, account.userId);
}

serveWithReporting('provider-add-client-booking', async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ error: 'Use POST.' }, 405);

  try {
    const authHeader = req.headers.get('Authorization') ?? '';
    const jwt = authHeader.replace(/^Bearer\s+/i, '');
    if (!jwt) return json({ error: 'Not signed in.' }, 401);

    const url = Deno.env.get('SUPABASE_URL')!;
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });

    const { data: callerData, error: callerError } = await admin.auth.getUser(jwt);
    const caller = callerData?.user;
    if (callerError || !caller) return json({ error: 'Not signed in.' }, 401);

    const { data: provider, error: providerError } = await admin
      .from('providers')
      .select('id')
      .eq('user_id', caller.id)
      .maybeSingle();
    if (providerError) {
      reportError('[provider-add-client-booking] provider read failed:', providerError);
      return json({ error: 'Something went wrong.' }, 500);
    }
    if (!provider) return refuse('Only a provider can add a booking.', 403);

    const body = await req.json().catch(() => null) as Record<string, unknown> | null;
    const client = cleanNewClient(body?.client);
    if (typeof client === 'string') return refuse(client);
    if (client.email === (caller.email ?? '').toLowerCase()) {
      return refuse('That’s your own email. Add the client’s email instead.');
    }

    const booking = (body?.booking ?? {}) as Record<string, unknown>;
    if (typeof booking.serviceId !== 'string' || typeof booking.bookingDate !== 'string'
      || typeof booking.bookingTime !== 'string') {
      return json({ error: 'Missing booking details.' }, 400);
    }

    const account = await resolveAccount(admin, client, String(provider.id));
    if (account instanceof Response) return account;
    if (account.userId === caller.id) {
      await undoAccount(admin, account);
      return refuse('That’s your own email. Add the client’s email instead.');
    }

    // As the provider, so the function's own checks see who is asking.
    const asProvider = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: { headers: { Authorization: `Bearer ${jwt}` } },
    });
    const addOnIds = Array.isArray(booking.addOnIds)
      ? booking.addOnIds.filter((id): id is string => typeof id === 'string')
      : [];
    const { data: bookingId, error: bookingError } = await asProvider.rpc('provider_create_manual_booking', {
      p_client_user_id: account.userId,
      p_service_id: booking.serviceId,
      p_booking_date: booking.bookingDate,
      p_booking_time: booking.bookingTime,
      p_notes: typeof booking.notes === 'string' && booking.notes.trim() ? booking.notes.trim() : null,
      p_add_on_ids: addOnIds,
      p_safety_ack: booking.safetyAck === true,
      p_override_scheduling: booking.overrideScheduling === true,
      p_extra_minutes: typeof booking.extraMinutes === 'number' ? booking.extraMinutes : 0,
    });

    if (bookingError || !bookingId) {
      await undoAccount(admin, account);
      const code = (bookingError as { code?: string } | null)?.code;
      // The function's own guards (P0001) and the overlap constraint (23P01)
      // are what the app already explains to the provider; pass them on as
      // they are. Anything else is ours, and stays in the log.
      if (bookingError && (code === 'P0001' || code === '23P01')) {
        return json({ error: bookingError.message, code }, 400);
      }
      reportError('[provider-add-client-booking] booking failed:', bookingError);
      return json({ error: 'Something went wrong.' }, 500);
    }

    return json({ bookingId });
  } catch (err) {
    reportError('[provider-add-client-booking] unexpected error:', err);
    return json({ error: 'Something went wrong.' }, 500);
  }
});
