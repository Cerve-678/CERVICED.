// supabase/functions/manage-booking/index.ts
// The website's booking page (www.cerviced.co/booking/<id>): shows a client
// their booking and lets them move or cancel it, or fill in the provider's
// form, without the app.
//
// CALLER: anyone, so verify_jwt is off (supabase/config.toml). Access is the
// caller's to prove, one of two ways:
//  • the private link from their booking emails, ?k=<key>, an HMAC of the
//    booking id (_shared/manageLink.ts). It works until the end of the
//    appointment day.
//  • a signed-in session (the browser they booked on) for the booking's own
//    client.
// A wrong key, a booking that doesn't exist and someone else's booking all get
// the same answer, so the endpoint can't be used to find bookings.
//
// A cancel that would cost the client money (inside the provider's notice
// window, or after moving it late) needs more than the link, which can be
// forwarded: a 6-digit code sent to the client's own account email
// (user decision 2026-12-01). 'send_code' sends it; 'cancel' checks it here,
// on the server, so the client's email address never reaches the page. A
// signed-in client, and a free cancel or withdrawn request, need no code.
//
// Cancelling runs cancel_own_booking() AS THE CLIENT
// (cancel_own_booking_as_client), so the booking is stamped cancelled_by
// 'client' exactly as in the app: the notice window, the late-cancel record
// and the refund rules all apply the same way. Run as the service role it
// would read as a system cancel, and apply-cancellation-refund would never
// apply the provider's policy. The same database call then queues the
// apply-cancellation-refund the app makes after a cancel, so the refund goes
// out once the cancel is saved; process_unsent_refunds retries it if not.
//
// Moving it works the same way, through the app's own reschedule functions run
// as the client (request_reschedule_as_client, confirm_reschedule_as_client,
// decline_reschedule_offer_as_client): ask for a new time ('reschedule_ask'),
// pick one of the times the provider offered ('reschedule_pick'), or turn
// them down ('reschedule_decline'). A pick must be one of the offered times,
// checked here, and its end time is worked out here from the booking's own
// length, never taken from the page. Moving costs nothing by itself, so it
// needs no code; the provider is told, as in the app, and every reply comes
// back to the client by email (send-booking-update-email).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { isManageLinkKey } from '../_shared/manageLink.ts';
import {
  isOfferedTime,
  manageBookingCancel,
  manageBookingReschedule,
  manageLinkStillOpen,
  movedEndTime,
  providerNoticeHours,
  toHhmm,
} from '../_shared/manageBookingState.ts';
import type { ManageBookingRescheduleRequest } from '../_shared/manageBookingState.ts';
import { formatBookingRef } from '../_shared/bookingDates.ts';
import { londonWallTimeToUtcMs } from '../_shared/londonTime.ts';
import { londonToday } from '../_shared/reminderEmailTiming.ts';
import { serveWithReporting } from '../_shared/serveWithReporting.ts';
import { reportError } from '../_shared/reportError.ts';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!;
const LINK_SECRET = Deno.env.get('MANAGE_BOOKING_LINK_SECRET');

const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY);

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

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** A real calendar day as YYYY-MM-DD (not 2026-02-31, which the database would
 *  refuse as an error rather than a reason). */
function isRealDate(value: unknown): value is string {
  return typeof value === 'string' && DATE.test(value)
    && new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
}

const ACTIONS = ['view', 'send_code', 'cancel', 'reschedule_ask', 'reschedule_pick', 'reschedule_decline', 'form_submit'] as const;
type Action = typeof ACTIONS[number];

/** A reschedule function's own refusal (P0001) is written for clients; an
 *  overlap (23P01/23505) means the time was taken meanwhile. */
function rescheduleRefusal(error: { code?: string; message?: string }): Response | null {
  // The app's own guard wording, written for the client; a few start with a
  // code for the app ("slot_taken: …"), which isn't for them to read.
  if (error.code === 'P0001') {
    const message = (error.message ?? '').replace(/^[a-z_]+:\s*/, '').trim();
    return json({ code: 'cannot_reschedule', message: message || 'That can’t be changed right now.' }, 409);
  }
  if (error.code === '23P01' || error.code === '23505') {
    return json({ code: 'cannot_reschedule', message: 'That time has just been taken. Please pick another.' }, 409);
  }
  return null;
}

const BOOKING_COLUMNS = [
  'id', 'user_id', 'provider_id', 'service_id', 'status', 'booking_ref', 'booking_date', 'booking_time', 'end_time',
  'provider_name_snapshot', 'service_name_snapshot', 'group_booking_count',
  'base_price', 'service_charge', 'amount_paid', 'refunded_amount', 'deposit_amount', 'payment_status',
  'cancel_notice_hours', 'late_reschedule_from', 'policy_snapshot', 'late_cancel_fee_pence', 'client_address',
].join(', ');

type BookingRow = {
  id: string;
  user_id: string | null;
  provider_id: string;
  service_id: string | null;
  status: string;
  booking_ref: string | null;
  booking_date: string;
  booking_time: string;
  end_time: string | null;
  provider_name_snapshot: string | null;
  service_name_snapshot: string | null;
  group_booking_count: number | null;
  base_price: number | string | null;
  service_charge: number | string | null;
  amount_paid: number | string | null;
  refunded_amount: number | string | null;
  deposit_amount: number | string | null;
  payment_status: string | null;
  cancel_notice_hours: number | null;
  late_reschedule_from: string | null;
  policy_snapshot: Record<string, unknown> | null;
  late_cancel_fee_pence: number | null;
  client_address: string | null;
};

/** "a•••@gmail.com": enough for the client to know where the code went. */
function emailHint(email: string): string {
  const [name, domain] = email.split('@');
  return domain ? `${name.slice(0, 1)}•••@${domain}` : '•••';
}

/** A throwaway client for the email code: the code's session never leaves this call. */
function codeClient() {
  return createClient(SUPABASE_URL, ANON_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

/** The client's account email, which is where a sign-in code goes. */
async function accountEmail(userId: string): Promise<string | null> {
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error) throw error;
  return data.user?.email ?? null;
}

/** The caller's signed-in user id, or null for a visitor (the anon key). */
async function sessionUserId(authHeader: string | null): Promise<string | null> {
  const token = authHeader?.replace(/^Bearer\s+/i, '').trim();
  if (!token) return null;
  const { data, error } = await admin.auth.getUser(token);
  if (error || !data.user) return null;
  return data.user.id;
}

serveWithReporting('manage-booking', async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return json({ code: 'bad_request' }, 405);

  try {
    let body: { bookingId?: unknown; key?: unknown; action?: unknown; code?: unknown; date?: unknown; time?: unknown;
      formId?: unknown; answers?: unknown; signature?: unknown; consent?: unknown };
    try {
      body = await req.json();
    } catch {
      return json({ code: 'bad_request' }, 400);
    }
    const bookingId = typeof body.bookingId === 'string' ? body.bookingId.toLowerCase() : '';
    const action = (ACTIONS as readonly unknown[]).includes(body.action) ? body.action as Action : null;
    if (!UUID.test(bookingId) || !action) return json({ code: 'bad_request' }, 400);

    // Who may see it: the link's key, else the signed-in client.
    const hasKey = typeof body.key === 'string' && body.key.length > 0;
    const keyOk = hasKey && await isManageLinkKey(LINK_SECRET, bookingId, body.key);
    const callerId = keyOk ? null : await sessionUserId(req.headers.get('Authorization'));

    const { data, error: bookingError } = await admin
      .from('bookings')
      .select(BOOKING_COLUMNS)
      .eq('id', bookingId)
      .maybeSingle();
    if (bookingError) throw bookingError;
    const booking = data as BookingRow | null;

    // One answer for "no such booking", "wrong key" and "not yours".
    if (!booking || !booking.user_id || (!keyOk && callerId !== booking.user_id)) {
      return json({ code: 'link_invalid' }, 401);
    }
    if (keyOk && !manageLinkStillOpen(booking.booking_date, londonToday())) {
      return json({ code: 'link_expired' }, 410);
    }

    const { data: provider, error: providerError } = await admin
      .from('providers')
      .select('cancellation_notice_hours, booking_policies, business_type, slug, has_gone_live')
      .eq('id', booking.provider_id)
      .maybeSingle();
    if (providerError) throw providerError;

    // The window this booking was made under; older rows fall back to the
    // provider's current one (cancel_own_booking does the same).
    const noticeHours = booking.cancel_notice_hours != null
      ? Number(booking.cancel_notice_hours)
      : providerNoticeHours(provider?.cancellation_notice_hours, (provider?.booking_policies ?? null) as Record<string, unknown> | null);
    const cancel = manageBookingCancel(booking, {
      noticeHours,
      appointmentMs: londonWallTimeToUtcMs(booking.booking_date, booking.booking_time),
      nowMs: Date.now(),
    });
    // Money at stake and only the link to go on: ask for the email code.
    const needsCode = keyOk && cancel.action === 'cancel' && cancel.policyApplies;

    if (action === 'send_code') {
      if (!needsCode) return json({ code: 'code_not_needed' }, 409);
      const email = await accountEmail(booking.user_id);
      if (!email) return json({ code: 'cannot_cancel' }, 409);
      const { error: sendError } = await codeClient().auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
      if (sendError) {
        if ((sendError as { status?: number }).status === 429) return json({ code: 'code_rate_limited' }, 429);
        throw sendError;
      }
      return json({ sent: true, emailHint: emailHint(email) });
    }

    if (action === 'cancel') {
      if (!cancel.action) return json({ code: 'cannot_cancel' }, 409);
      if (needsCode) {
        const code = typeof body.code === 'string' ? body.code.replace(/\D/g, '') : '';
        if (code.length !== 6) return json({ code: 'code_required' }, 409);
        const email = await accountEmail(booking.user_id);
        if (!email) return json({ code: 'cannot_cancel' }, 409);
        const client = codeClient();
        const { data: verified, error: verifyError } = await client.auth.verifyOtp({ email, token: code, type: 'email' });
        if (verifyError || verified.user?.id !== booking.user_id) return json({ code: 'code_invalid' }, 401);
        // The code was only ever proof for this cancel: end the session it opened.
        await client.auth.signOut().catch(() => {});
      }
      const { error: cancelError } = await admin.rpc('cancel_own_booking_as_client', {
        p_booking_id: booking.id,
        p_user_id: booking.user_id,
      });
      if (cancelError) {
        // cancel_own_booking's own guards (P0001) are written for clients.
        if ((cancelError as { code?: string }).code === 'P0001') {
          return json({ code: 'cannot_cancel', message: cancelError.message }, 409);
        }
        throw cancelError;
      }
      // The app tells the provider, not the client, when a client cancels. A
      // link can be forwarded, so the client is told too: this row is emailed
      // by send-booking-update-email ("Your booking was cancelled", built from
      // the booking itself), so a cancel they didn't make doesn't go unseen.
      const { error: noticeError } = await admin.from('notifications').insert({
        user_id: booking.user_id,
        type: 'booking_cancelled',
        title: 'Booking Cancelled',
        message: `Your ${booking.service_name_snapshot || 'appointment'} with ${booking.provider_name_snapshot?.trim() || 'your provider'} has been cancelled.`,
        priority: 'high',
        is_actionable: false,
        booking_id: booking.id,
        provider_id: booking.provider_id,
        recipient_role: 'client',
      });
      if (noticeError) reportError(`[manage-booking] client notice for ${booking.id} failed: ${noticeError.message}`);
      return json({ cancelled: true });
    }

    // ── Filling in the provider's form ──
    // The database checks the answers against the form's own questions. What
    // was answered is never sent back here: the link can be forwarded, and the
    // answers can be about health.
    if (action === 'form_submit') {
      const formId = typeof body.formId === 'string' ? body.formId.toLowerCase() : '';
      const answers = body.answers;
      if (!UUID.test(formId) || typeof answers !== 'object' || answers === null || Array.isArray(answers)) {
        return json({ code: 'bad_request' }, 400);
      }
      const { error: formError } = await admin.rpc('submit_intake_form_as_client', {
        p_booking_id: booking.id,
        p_user_id: booking.user_id,
        p_form_id: formId,
        p_answers: answers,
        p_signature: typeof body.signature === 'string' ? body.signature : null,
        p_consent: body.consent === true,
      });
      if (formError) {
        // The function's own refusal (P0001) is written for the client.
        if (formError.code === 'P0001') return json({ code: 'cannot_send_form', message: formError.message }, 409);
        throw formError;
      }
      return json({ formSent: true });
    }

    // ── Moving it ──
    const { data: requestRow, error: requestError } = await admin
      .from('booking_reschedule_requests')
      .select('status, requested_by, requested_dates, requested_times, provider_available_slots, response_note, cancel_if_declined, group_reschedule_batch_id')
      .eq('booking_id', booking.id)
      .in('status', ['pending', 'provider_responded'])
      .maybeSingle();
    if (requestError) throw requestError;
    const reschedule = manageBookingReschedule(booking, requestRow as ManageBookingRescheduleRequest | null, {
      appointmentMs: londonWallTimeToUtcMs(booking.booking_date, booking.booking_time),
      nowMs: Date.now(),
    });

    if (action === 'reschedule_ask' || action === 'reschedule_pick') {
      const date = isRealDate(body.date) ? body.date : null;
      const time = toHhmm(body.time);
      if (!date || !time) return json({ code: 'bad_request' }, 400);

      if (action === 'reschedule_ask') {
        if (reschedule.state !== 'can_ask') return json({ code: 'cannot_reschedule' }, 409);
        const { error: askError } = await admin.rpc('request_reschedule_as_client', {
          p_booking_id: booking.id,
          p_user_id: booking.user_id,
          // The token request_reschedule_own_booking splits on its space.
          p_preferred_dates: [`${date} ${time}`],
        });
        if (askError) {
          const refused = rescheduleRefusal(askError);
          if (refused) return refused;
          throw askError;
        }
        return json({ asked: true });
      }

      if (reschedule.state !== 'offered' || !isOfferedTime(reschedule.offered, date, time)) {
        return json({ code: 'cannot_reschedule', message: 'That isn’t one of the times offered. Please pick one of them.' }, 409);
      }
      const endTime = movedEndTime(booking.booking_time, booking.end_time, time);
      if (!endTime) return json({ code: 'cannot_reschedule', message: 'That time runs past midnight. Please pick an earlier one.' }, 409);
      const { error: pickError } = await admin.rpc('confirm_reschedule_as_client', {
        p_booking_id: booking.id,
        p_user_id: booking.user_id,
        p_new_date: date,
        p_new_time: time,
        p_new_end_time: endTime,
      });
      if (pickError) {
        const refused = rescheduleRefusal(pickError);
        if (refused) return refused;
        throw pickError;
      }
      return json({ moved: true });
    }

    if (action === 'reschedule_decline') {
      if (reschedule.state !== 'offered') return json({ code: 'cannot_reschedule' }, 409);
      const { error: declineError } = await admin.rpc('decline_reschedule_offer_as_client', {
        p_booking_id: booking.id,
        p_user_id: booking.user_id,
      });
      if (declineError) {
        const refused = rescheduleRefusal(declineError);
        if (refused) return refused;
        throw declineError;
      }
      return json({ declined: true, cancelled: reschedule.cancelIfDeclined });
    }

    // Where to go: the venue only once its release rule allows (the same check
    // as the app's client_bookings view); a mobile provider comes to the client.
    const isMobile = provider?.business_type === 'mobile';
    let location: { kind: 'venue' | 'mobile'; address: string } | { kind: 'not_yet' } = { kind: 'not_yet' };
    if (isMobile) {
      const { data: addressRow, error: addressError } = await admin
        .from('booking_client_addresses').select('address').eq('booking_id', booking.id).maybeSingle();
      if (addressError) throw addressError;
      const address = addressRow?.address?.trim() || booking.client_address?.trim();
      if (address) location = { kind: 'mobile', address };
    } else {
      const { data: venueRows, error: venueError } = await admin.rpc('booking_released_venue', { p_booking_id: booking.id });
      if (venueError) throw venueError;
      const address = (Array.isArray(venueRows) ? venueRows[0]?.address : null)?.trim();
      if (address) location = { kind: 'venue', address };
    }

    // Forms still waiting for answers, questions only. Sent ones aren't listed.
    let forms: { id: string; title: string; questions: unknown; requires_signature: boolean; due_at: string | null }[] = [];
    if (['pending', 'confirmed', 'in_progress'].includes(booking.status)) {
      const { data: formRows, error: formsError } = await admin
        .from('booking_intake_forms')
        .select('id, title, questions, requires_signature, due_at')
        .eq('booking_id', booking.id)
        .eq('client_user_id', booking.user_id)
        .eq('status', 'pending')
        .order('created_at', { ascending: true })
        .limit(20);
      if (formsError) throw formsError;
      forms = formRows ?? [];
    }

    const { data: addOns, error: addOnsError } = await admin
      .from('booking_add_ons').select('price_snapshot').eq('booking_id', booking.id).limit(50);
    if (addOnsError) throw addOnsError;
    const addOnsTotal = (addOns ?? []).reduce((sum, a) => sum + (Number(a.price_snapshot) || 0), 0);

    return json({
      booking: {
        id: booking.id,
        reference: formatBookingRef(booking),
        status: booking.status,
        serviceName: booking.service_name_snapshot || 'Your appointment',
        providerName: booking.provider_name_snapshot?.trim() || 'Your provider',
        date: booking.booking_date,
        time: booking.booking_time,
        endTime: booking.end_time,
        groupCount: Number(booking.group_booking_count) || 1,
        location,
        total: (Number(booking.base_price) || 0) + addOnsTotal + (Number(booking.service_charge) || 0),
        amountPaid: Number(booking.amount_paid) || 0,
        refundedAmount: Number(booking.refunded_amount) || 0,
        depositAmount: Number(booking.deposit_amount) || 0,
        paymentStatus: booking.payment_status,
      },
      cancel: { ...cancel, needsCode },
      // The page probes the provider's open times itself (as the website's
      // booking sheet does), so it needs whose diary and which service.
      reschedule: {
        ...reschedule,
        providerId: booking.provider_id,
        serviceId: booking.service_id,
        sameMonth: (provider?.booking_policies as Record<string, unknown> | null)?.['rescheduleWithin'] === 'same_month',
      },
      forms: forms.map(f => ({
        id: f.id,
        title: f.title,
        questions: Array.isArray(f.questions) ? f.questions : [],
        requiresSignature: f.requires_signature,
        dueAt: f.due_at,
      })),
      // Their page, where the provider's cancellation policy is, for a live
      // provider only (client-facing provider reads are has_gone_live only).
      providerHandle: provider?.has_gone_live === true && provider.slug ? provider.slug : null,
    });
  } catch (error) {
    reportError(`[manage-booking] unhandled: ${error instanceof Error ? error.message : String(error)}`);
    return json({ code: 'server_error' }, 500);
  }
});
