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
//   - An email that already has an account is booked into it only when that
//     person has booked with this provider before. Anyone else is turned away
//     and asked to book themselves: a booking would show the provider their
//     Beauty Profile (health-adjacent answers included) and the name and
//     phone they keep on CERVICED, and neither is the provider's to see just
//     because they know an email. The account itself is never read for the
//     provider and never changed.
//   - Only a live provider can add someone new, and no more than
//     NEW_CLIENTS_PER_DAY a day, since every one of them gets an email.
//   - A new account is stamped app_metadata.added_by_provider (its holder
//     can't edit app_metadata) so it can always be told apart from one the
//     person opened themselves.
//   - If the booking is refused (slot taken, outside the booking window…),
//     an account made by this call is removed again, so a refusal never
//     leaves behind an account with nothing on it. Only while it still has
//     no bookings and has never been signed into: never anyone else's.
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

/** New clients one provider can add in a day. Each one is emailed, so this is
 *  what stops the form being used to send CERVICED email to anyone. */
const NEW_CLIENTS_PER_DAY = 20;

const ALREADY_ON_CERVICED =
  'That email is already on CERVICED. Send them your booking link so they can book you themselves.';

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
    const existing = await existingClientOf(admin, client.email, providerId);
    if (existing instanceof Response) return existing;
    if (!existing) return refuse(ALREADY_ON_CERVICED);
    // One of their own clients already: booked as they would be from the
    // list, with the account left exactly as it is.
    return { userId: existing, createdLogin: false, createdProfile: false };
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

/** The account behind an email that's already a login, when that person has
 *  booked with this provider before; null when they haven't (or when the login
 *  has no profile yet, so can't have). Read from the profile table rather than
 *  Auth, whose only lookup by email (generateLink) rewrites the person's
 *  sign-in tokens. */
async function existingClientOf(
  admin: Admin,
  email: string,
  providerId: string,
): Promise<string | null | Response> {
  const { data: profiles, error: profileError } = await admin
    .from('users')
    .select('id')
    // Any case (older accounts kept it as typed); _ and % are literal here.
    .ilike('email', email.replace(/[\\%_]/g, (c) => `\\${c}`))
    .limit(2);
  if (profileError) {
    reportError('[provider-add-client-booking] profile lookup failed:', profileError);
    return json({ error: 'Something went wrong.' }, 500);
  }
  if ((profiles ?? []).length !== 1) return null;
  const userId = String((profiles as { id: string }[])[0].id);

  const { data: before, error: bookingsError } = await admin
    .from('bookings')
    .select('id')
    .eq('provider_id', providerId)
    .eq('user_id', userId)
    .limit(1);
  if (bookingsError) {
    reportError('[provider-add-client-booking] booking history lookup failed:', bookingsError);
    return json({ error: 'Something went wrong.' }, 500);
  }
  return (before ?? []).length > 0 ? userId : null;
}

/** How many people new to CERVICED this provider has booked in over the last
 *  24 hours: accounts made that day with a booking from them added by hand.
 *  Every booking from Add booking carries added_by_provider, so the bookings
 *  alone would also count an ordinary busy day of regulars. */
async function newClientsAddedToday(admin: Admin, providerId: string): Promise<number | Response> {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
  const { data: added, error: bookingsError } = await admin
    .from('bookings')
    .select('user_id')
    .eq('provider_id', providerId)
    .eq('added_by_provider', true)
    .gte('created_at', since)
    .limit(500);
  if (bookingsError) {
    reportError('[provider-add-client-booking] daily count failed:', bookingsError);
    return json({ error: 'Something went wrong.' }, 500);
  }
  const userIds = [...new Set((added ?? []).map((row) => String((row as { user_id: string }).user_id)))];
  if (userIds.length === 0) return 0;
  const { count, error: usersError } = await admin
    .from('users')
    .select('id', { count: 'exact', head: true })
    .in('id', userIds)
    .gte('created_at', since);
  if (usersError) {
    reportError('[provider-add-client-booking] daily count failed:', usersError);
    return json({ error: 'Something went wrong.' }, 500);
  }
  return count ?? 0;
}

async function removeLogin(admin: Admin, userId: string): Promise<void> {
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) reportError('[provider-add-client-booking] could not remove the new login:', error);
}

/** Undo what resolveAccount made, when the booking itself was refused. Only an
 *  account still untouched: no bookings on it and never signed into, so a
 *  login someone else has started using in the meantime is left alone. */
async function undoAccount(
  admin: Admin,
  account: { userId: string; createdLogin: boolean; createdProfile: boolean },
): Promise<void> {
  if (!account.createdLogin && !account.createdProfile) return;
  const [{ data: login }, { count, error: countError }] = await Promise.all([
    admin.auth.admin.getUserById(account.userId),
    admin.from('bookings').select('id', { count: 'exact', head: true }).eq('user_id', account.userId),
  ]);
  if (countError || (count ?? 0) > 0 || login?.user?.last_sign_in_at) {
    if (countError) reportError('[provider-add-client-booking] undo check failed:', countError);
    return;
  }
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
      .select('id, has_gone_live')
      .eq('user_id', caller.id)
      .maybeSingle();
    if (providerError) {
      reportError('[provider-add-client-booking] provider read failed:', providerError);
      return json({ error: 'Something went wrong.' }, 500);
    }
    if (!provider) return refuse('Only a provider can add a booking.', 403);
    if (provider.has_gone_live !== true) {
      return refuse('Your page needs to be live before you can add someone new.', 403);
    }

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

    if (booking.collection !== undefined && !['none', 'partial', 'full'].includes(String(booking.collection))) {
      return refuse('Check the payment selection.');
    }
    const addedToday = await newClientsAddedToday(admin, String(provider.id));
    if (addedToday instanceof Response) return addedToday;
    if (addedToday >= NEW_CLIENTS_PER_DAY) {
      return refuse('You’ve added a lot of new clients today. Try again tomorrow.', 429);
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
    const { data: bookingId, error: bookingError } = await asProvider.rpc(
      booking.collection === undefined ? 'provider_create_manual_booking' : 'provider_book_with_collection', {
      ...(booking.collection === undefined ? {} : { p_collection: booking.collection }),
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
      // The function's own guards (P0001) are written for the provider and
      // pass on as they are. The overlap constraint (23P01) goes as its code
      // only: the screen has its own words for it, and the raw message names
      // the constraint. Anything else is ours, and stays in the log.
      if (bookingError && code === 'P0001') {
        return json({ error: bookingError.message, code }, 400);
      }
      if (bookingError && code === '23P01') {
        return json({ error: 'That time overlaps another booking.', code }, 400);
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
