// supabase/functions/send-booking-update-email/index.ts
// Emails a client what the app tells them about a booking after it's made:
// the address once it's shared, the reminder, a cancellation, a fee charged,
// a refund, an Info Pack, a form to fill in, and replies about moving it (new times offered, the
// ask turned down, the change lapsing, or the booking moved). Called by the
// DATABASE
// (queue_booking_update_email, on the notification row), not the app.
//
// Everything in these emails is read from the booking's own records (the
// booking, booking_fee_charges, booking_refunds, booking_info_packs, booking_intake_forms), never
// from the notification's title or message: clients and providers can insert
// notification rows, and a CERVICED email must not carry their words about
// money. The row only says "look at this booking".
//
// The app sends both as notifications. A client who booked on the website, or
// who turned notifications off, would never see them, so every client gets
// them by email as well (user decision 2026-11-23). Hanging this off the
// notification row means the email follows the notification's own rules:
// the provider's release setting, the fixed reminder timing, the client's
// reminder switch, group bookings and the reminder throttle.
//
// Every call is written down in notification_emails (sent, skipped and why,
// or failed and why, with Resend's id), as the confirmation email keeps
// confirmation_email_sent_at on the booking.
//
// CALLER: the service role only, as send-booking-confirmation.
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  addressSharedEmail,
  appointmentReminderEmail,
  bookingCancelledEmail,
  bookingRescheduledEmail,
  feeChargedEmail,
  formToFillInEmail,
  infoPackEmail,
  refundEmail,
  rescheduleUpdateEmail,
  type AppointmentWhere,
} from '../_shared/emailTemplates.ts';
import { replyWindowWords } from '../_shared/manageBookingState.ts';
import { formatBookingRef, formatLongDate, formatTime12, formatUkMoment } from '../_shared/bookingDates.ts';
import { pickBookingPhoto } from '../_shared/bookingPhoto.ts';
import { addressEmailSendAt } from '../_shared/addressEmailTiming.ts';
import { feeKindLabel, type FeeKind } from '../_shared/bookingFeePlan.ts';
import { bookingFormUrl, manageBookingUrl } from '../_shared/manageLink.ts';
import { isServiceRoleRequest } from '../_shared/serviceAuth.ts';
import { EMAILED_REMINDER_TIMING, dayBeforeReminderComing, londonToday, reminderIsDue, type ReminderTiming } from '../_shared/reminderEmailTiming.ts';
import { serveWithReporting } from '../_shared/serveWithReporting.ts';
import { reportError } from '../_shared/reportError.ts';
import { outcomeOf, type SendReply } from '../_shared/notificationEmailOutcome.ts';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const FROM_EMAIL = 'CERVICED <noreply@cerviced.co>';

const EMAILED_TYPES = [
  'address_released',
  'booking_reminder',
  'booking_cancelled',
  'fee_charged',
  'payment_refunded',
  'info_pack_received',
  'intake_form_received',
  'reschedule_request',
  'reschedule_provider_response',
  'reschedule_declined',
  'reschedule_expired',
  'reschedule_confirmed',
] as const;
const RESCHEDULE_TYPES: readonly string[] = [
  'reschedule_request', 'reschedule_provider_response', 'reschedule_declined', 'reschedule_expired',
  'reschedule_confirmed',
];
type EmailedType = typeof EMAILED_TYPES[number];

/** The booking statuses each email still makes sense for. Fees and refunds
 *  are about money already moved, so any status. */
const STATUSES_FOR: Partial<Record<EmailedType, readonly string[]>> = {
  address_released: ['confirmed', 'in_progress'],
  booking_reminder: ['confirmed', 'in_progress'],
  booking_cancelled: ['cancelled'],
  info_pack_received: ['pending', 'confirmed', 'in_progress'],
  intake_form_received: ['pending', 'confirmed', 'in_progress'],
  // A reply about moving it only means something while the booking stands.
  reschedule_request: ['confirmed'],
  reschedule_provider_response: ['confirmed'],
  reschedule_declined: ['confirmed'],
  reschedule_expired: ['confirmed'],
  reschedule_confirmed: ['confirmed'],
};

/** `scheduledAt`: an ISO time for Resend to hold it until (addressEmailSendAt). */
type Mail = { subject: string; html: string; idempotencyKey: string; scheduledAt?: string | null };

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
}

/** What the record needs to know about the notification, filled in by
 *  handle() as soon as it has read the row. */
type Subject = { bookingId: string | null; type: string | null };

serveWithReporting('send-booking-update-email', async (req) => {
  if (!(await isServiceRoleRequest(req.headers.get('Authorization')))) {
    return json({ error: 'This endpoint is called by the database only.' }, 403);
  }
  let notificationId: unknown;
  try {
    ({ notificationId } = await req.json());
  } catch {
    return json({ error: 'Body must be JSON.' }, 400);
  }
  if (typeof notificationId !== 'string' || !notificationId) return json({ error: 'Missing notificationId.' }, 400);

  const supabase = createClient(Deno.env.get('SUPABASE_URL')!, SERVICE_ROLE_KEY);
  const subject: Subject = { bookingId: null, type: null };
  const res = await handle(supabase, notificationId, subject);
  await recordOutcome(supabase, notificationId, subject, res);
  return res;
});

async function handle(supabase: SupabaseClient, notificationId: string, subject: Subject): Promise<Response> {
  try {
    const { data: notification, error: notificationError } = await supabase
      .from('notifications')
      .select('id, type, booking_id, user_id, metadata, created_at')
      .eq('id', notificationId)
      .maybeSingle();
    if (notificationError) throw notificationError;
    subject.bookingId = notification?.booking_id ?? null;
    subject.type = notification?.type ?? null;
    if (!notification?.booking_id) return json({ skipped: 'no booking' });
    if (!(EMAILED_TYPES as readonly string[]).includes(notification.type)) {
      return json({ skipped: `not an emailed type: ${notification.type}` });
    }
    const type = notification.type as EmailedType;

    const { data: booking, error: bookingError } = await supabase
      .from('bookings')
      .select(
        'id, user_id, status, customer_email, provider_id, provider_name_snapshot, service_name_snapshot, ' +
        'booking_date, booking_time, client_address, booking_instructions, group_booking_count, ' +
        'base_price, service_charge, amount_paid, payment_status, booking_ref, service_id, last_rescheduled_at, ' +
        'confirmation_email_queued_at',
      )
      .eq('id', notification.booking_id)
      .maybeSingle();
    if (bookingError) throw bookingError;
    if (!booking) return json({ skipped: 'booking not found' });
    if (!booking.customer_email) return json({ skipped: 'no customer email' });
    // The notification was for the client who booked, not someone else on it.
    if (notification.user_id !== booking.user_id) return json({ skipped: 'not the booking client' });
    // The booking must still be in the state the email describes: an address
    // or reminder for a cancelled booking has nothing to go to, and a
    // "cancelled" email for a live booking would be false.
    const statuses = STATUSES_FOR[type];
    if (statuses && !statuses.includes(booking.status)) return json({ skipped: `status ${booking.status}` });

    // The server tags every reminder it writes with its timing. A client can
    // insert their own notification rows, and a provider can send one about
    // their own booking, so an untagged reminder isn't one of ours.
    const timing = notification.metadata?.reminder_timing as ReminderTiming | undefined;
    if (notification.type === 'booking_reminder' && !timing) return json({ skipped: 'untagged reminder' });

    // One email per booking for each kind (and each reminder timing, fee or
    // refund): only the first such row is emailed, so writing the row again
    // by hand never sends a second one. Info Packs and forms are claimed
    // below instead, since a booking can have several.
    // A booking can be moved more than once, so a reschedule email is keyed
    // to the request's own state below instead.
    if (type !== 'info_pack_received' && type !== 'intake_form_received' && !RESCHEDULE_TYPES.includes(type)) {
      const feeChargeId = notification.metadata?.fee_charge_id as string | undefined;
      const stripeRefundId = notification.metadata?.stripe_refund_id as string | undefined;
      if (type === 'fee_charged' && !feeChargeId) return json({ skipped: 'fee notification without a fee' });
      if (type === 'payment_refunded' && !stripeRefundId) return json({ skipped: 'refund notification without a refund' });
      let earlier = supabase
        .from('notifications')
        .select('id', { count: 'exact', head: true })
        .eq('booking_id', booking.id)
        .eq('user_id', booking.user_id)
        .eq('type', type)
        .lt('created_at', notification.created_at);
      if (timing) {
        earlier = earlier.eq('metadata->>reminder_timing', timing);
        // A booking that has moved gets its reminder again for the new day.
        if (booking.last_rescheduled_at) earlier = earlier.gt('created_at', booking.last_rescheduled_at);
      }
      if (type === 'fee_charged') earlier = earlier.eq('metadata->>fee_charge_id', feeChargeId!);
      if (type === 'payment_refunded') earlier = earlier.eq('metadata->>stripe_refund_id', stripeRefundId!);
      const { count: earlierCount, error: earlierError } = await earlier;
      if (earlierError) throw earlierError;
      if ((earlierCount ?? 0) > 0) return json({ skipped: 'already emailed for an earlier notification' });
    }

    // The booking's private link for the address, reminder and Info Pack
    // emails. The notification is for the booking's client, checked above.
    // A provider-added walk-in has no client account, so no link (it couldn't open).
    const manageUrl = booking.user_id
      ? await manageBookingUrl(Deno.env.get('MANAGE_BOOKING_LINK_SECRET'), booking.id)
      : null;

    const common = {
      providerName: booking.provider_name_snapshot?.trim() || 'your provider',
      service: booking.service_name_snapshot || 'your appointment',
      date: formatLongDate(booking.booking_date),
      time: formatTime12(booking.booking_time),
    };

    if (RESCHEDULE_TYPES.includes(type)) {
      // What to say comes from the request itself, never the notification's
      // words: offered times only while the offer is still open, a "stays as
      // it was" only once the request really ended that way.
      const { data: request, error: requestError } = await supabase
        .from('booking_reschedule_requests')
        .select('status, requested_by, response_note, group_reschedule_batch_id, original_date, original_time, updated_at')
        .eq('booking_id', booking.id)
        .maybeSingle();
      if (requestError) throw requestError;
      if (!request) return json({ skipped: 'no reschedule request' });
      const kind = type === 'reschedule_declined' ? 'declined'
        : type === 'reschedule_expired' ? 'expired'
        : type === 'reschedule_confirmed' ? 'confirmed' : 'offered';
      const wanted = kind === 'offered' ? 'provider_responded' : kind === 'declined' ? 'rejected' : kind;
      if (request.status !== wanted) return json({ skipped: `request is ${request.status}` });
      // Services booked together are moved in the app only; the booking page
      // can't pick times for a group yet, so it isn't sent there to try.
      if (kind === 'offered' && request.group_reschedule_batch_id) return json({ skipped: 'group reschedule' });

      // Once per state the request reaches, however many rows say so.
      const idempotencyKey = `reschedule-${booking.id}-${request.status}-${request.updated_at}`;

      if (kind === 'confirmed') {
        const [details, { data: photos, error: photosError }, { data: client, error: clientError }] = await Promise.all([
          appointmentDetails(supabase, booking),
          // The oval at the top, as in the confirmation: the booked
          // service's own photo. Decoration, so a failed read means no
          // photo, never no email.
          booking.service_id
            ? supabase
              .from('service_images')
              .select('url, sort_order')
              .eq('service_id', booking.service_id)
              .limit(10)
            : Promise.resolve({ data: [], error: null }),
          supabase.from('users').select('reminder_enabled').eq('id', booking.user_id).maybeSingle(),
        ]);
        if (photosError) reportError(`[booking-update-email] photo read failed: ${photosError.message}`);
        if (clientError) reportError(`[booking-update-email] reminder setting read failed: ${clientError.message}`);
        const groupCount = Number(booking.group_booking_count) || 1;
        const moved = bookingRescheduledEmail({
          ...common,
          was: { date: formatLongDate(request.original_date), time: formatTime12(request.original_time) },
          reference: formatBookingRef(booking),
          where: details.where,
          dueAtAppointment: groupCount > 1 ? null : details.dueAtAppointment,
          groupCount,
          whatNext: {
            reminder: client?.reminder_enabled === true && dayBeforeReminderComing(booking.booking_date, londonToday()),
            addressComing: details.where.kind === 'not_yet',
          },
          manageUrl,
          photoUrl: pickBookingPhoto(photos ?? []),
        });
        return await send(booking.customer_email, { ...moved, idempotencyKey }, type);
      }

      let replyWithin: string | null = null;
      if (kind === 'offered') {
        const { data: window, error: windowError } = await supabase.rpc('reschedule_reply_window');
        if (windowError) reportError(`[booking-update-email] reply window read failed: ${windowError.message}`);
        replyWithin = replyWindowWords(typeof window === 'string' ? window : null);
      }
      const mail = rescheduleUpdateEmail({
        ...common,
        kind,
        note: request.response_note,
        replyWithin,
        byProvider: request.requested_by === 'provider',
        manageUrl,
      });
      return await send(booking.customer_email, { ...mail, idempotencyKey }, type);
    }

    if (type === 'booking_cancelled') {
      const mail = bookingCancelledEmail({ ...common, groupCount: Number(booking.group_booking_count) || 1 });
      return await send(booking.customer_email, { ...mail, idempotencyKey: `booking-update-${notification.id}` }, type);
    }

    if (type === 'fee_charged') {
      const { data: fee, error: feeError } = await supabase
        .from('booking_fee_charges')
        .select('id, booking_id, client_user_id, kind, amount_pence, charged_at')
        .eq('id', notification.metadata.fee_charge_id)
        .maybeSingle();
      if (feeError) throw feeError;
      // Only a fee that was really taken, on this booking, from this client.
      if (!fee || fee.booking_id !== booking.id || fee.client_user_id !== booking.user_id || !fee.charged_at) {
        return json({ skipped: 'no charged fee matches' });
      }
      const mail = feeChargedEmail({
        ...common,
        feeLabel: feeKindLabel(fee.kind as FeeKind),
        amount: (Number(fee.amount_pence) || 0) / 100,
        reference: formatBookingRef(booking),
      });
      return await send(booking.customer_email, { ...mail, idempotencyKey: `fee-charged-${fee.id}` }, type);
    }

    if (type === 'payment_refunded') {
      const { data: refund, error: refundError } = await supabase
        .from('booking_refunds')
        .select('stripe_refund_id, booking_id, amount_pence')
        .eq('stripe_refund_id', notification.metadata.stripe_refund_id)
        .maybeSingle();
      if (refundError) throw refundError;
      if (!refund || refund.booking_id !== booking.id || !(Number(refund.amount_pence) > 0)) {
        return json({ skipped: 'no refund matches' });
      }
      const mail = refundEmail({ ...common, amount: Number(refund.amount_pence) / 100 });
      return await send(booking.customer_email, { ...mail, idempotencyKey: `refund-${refund.stripe_refund_id}` }, type);
    }

    if (type === 'info_pack_received') {
      // Claim the packs on this booking that haven't been emailed. The UPDATE
      // is the lock: two notifications for two packs written together can't
      // both send the same one.
      const { data: packs, error: claimError } = await supabase
        .from('booking_info_packs')
        .update({ emailed_at: new Date().toISOString() })
        .eq('booking_id', booking.id)
        .eq('client_user_id', booking.user_id)
        .is('emailed_at', null)
        .select('id, title, content');
      if (claimError) throw claimError;
      if (!packs || packs.length === 0) return json({ skipped: 'no unsent info pack' });
      let sent = 0;
      const resendIds: string[] = [];
      for (const pack of packs) {
        const mail = infoPackEmail({ ...common, title: pack.title ?? '', content: pack.content ?? '', manageUrl });
        const res = await send(booking.customer_email, { ...mail, idempotencyKey: `info-pack-${pack.id}` }, type);
        if (res.status === 200) {
          sent += 1;
          const { resendId } = await res.json() as { resendId?: string | null };
          if (resendId) resendIds.push(resendId);
          continue;
        }
        // Not sent: release it so the next notification can try again.
        const { error: releaseError } = await supabase
          .from('booking_info_packs').update({ emailed_at: null }).eq('id', pack.id);
        if (releaseError) reportError(`[booking-update-email] releasing info pack ${pack.id} failed: ${releaseError.message}`);
      }
      return json({ sent, failed: packs.length - sent, type, resendIds });
    }

    if (type === 'intake_form_received') {
      // Nowhere to fill it in without the link, so there's nothing to send.
      if (!manageUrl) return json({ skipped: 'no booking link' });
      // Claim every form still waiting: one email covers them all, and a
      // second notification finds nothing left to send.
      const { data: forms, error: claimError } = await supabase
        .from('booking_intake_forms')
        .update({ emailed_at: new Date().toISOString() })
        .eq('booking_id', booking.id)
        .eq('client_user_id', booking.user_id)
        .eq('status', 'pending')
        .is('emailed_at', null)
        .select('id, due_at');
      if (claimError) throw claimError;
      if (!forms || forms.length === 0) return json({ skipped: 'no unsent form' });
      const ids = forms.map(f => f.id as string).sort();
      // The nearest deadline still ahead; a booking moved since can leave one
      // in the past.
      const due = forms.map(f => f.due_at as string | null)
        .filter((at): at is string => !!at && Date.parse(at) > Date.now())
        .sort((a, b) => Date.parse(a) - Date.parse(b))[0];
      const mail = formToFillInEmail({
        ...common,
        formCount: forms.length,
        dueBy: due ? formatUkMoment(due) : null,
        formUrl: bookingFormUrl(manageUrl),
      });
      const res = await send(booking.customer_email, { ...mail, idempotencyKey: `forms-${ids.join('-')}`.slice(0, 256) }, type);
      if (res.status !== 200) {
        // Not sent: release them so the next notification can try again.
        const { error: releaseError } = await supabase
          .from('booking_intake_forms').update({ emailed_at: null }).in('id', ids);
        if (releaseError) reportError(`[booking-update-email] releasing forms on ${booking.id} failed: ${releaseError.message}`);
      }
      return res;
    }

    const details = await appointmentDetails(supabase, booking);

    let mail: { subject: string; html: string; scheduledAt?: string | null };
    if (type === 'address_released') {
      // A mobile provider comes to the client, so there's no address of
      // theirs to share; and never send one that isn't released.
      if (details.where.kind === 'mobile') return json({ skipped: 'mobile provider' });
      if (details.where.kind !== 'venue') return json({ skipped: 'venue not released' });
      mail = addressSharedEmail({
        ...common,
        address: details.where.address,
        directions: details.directions,
        groupCount: Number(booking.group_booking_count) || 1,
        manageUrl,
      });
      // Never ahead of the booking confirmation it follows.
      mail = { ...mail, scheduledAt: addressEmailSendAt(booking.confirmation_email_queued_at, new Date()) };
    } else {
      const reminderTiming = timing ?? '24h';
      if (reminderTiming !== EMAILED_REMINDER_TIMING) {
        return json({ skipped: `reminder ${reminderTiming} is not the emailed one` });
      }
      const daysAhead = 1;
      if (!reminderIsDue(booking.booking_date, londonToday(), daysAhead)) {
        return json({ skipped: 'reminder outside its window' });
      }
      mail = appointmentReminderEmail({
        ...common,
        daysAhead,
        where: details.where,
        dueAtAppointment: details.dueAtAppointment,
        instructions: booking.booking_instructions,
        manageUrl,
      });
    }

    // One email per notification row, however often this is called.
    return await send(booking.customer_email, { ...mail, idempotencyKey: `booking-update-${notification.id}` }, type);
  } catch (error) {
    reportError(`[booking-update-email] unhandled: ${error instanceof Error ? error.message : String(error)}`);
    return json({ error: error instanceof Error ? error.message : String(error) }, 500);
  }
}

type BookingForDetails = {
  id: string;
  provider_id: string;
  client_address: string | null;
  base_price: number | string | null;
  service_charge: number | string | null;
  amount_paid: number | string | null;
  payment_status: string | null;
};

/** Where the appointment is and what's left to pay, as the client may see
 *  them now. Any failed read throws: a wrong address or amount is worse than
 *  an email that's recorded as failed. */
async function appointmentDetails(supabase: SupabaseClient, booking: BookingForDetails): Promise<{
  where: AppointmentWhere;
  directions: string | null;
  dueAtAppointment: number;
}> {
  const [
    { data: provider, error: providerError },
    { data: venueRows, error: venueError },
    { data: clientAddressRow, error: clientAddressError },
    { data: addOns, error: addOnsError },
  ] = await Promise.all([
    supabase.from('providers').select('business_type').eq('id', booking.provider_id).maybeSingle(),
    // Released venue only: the same check the app's client_bookings view
    // makes. An email can't be unsent, so it never carries an address the
    // client couldn't see in the app yet.
    supabase.rpc('booking_released_venue', { p_booking_id: booking.id }),
    // A mobile provider's client keeps their address here; the bookings
    // column is only the checkout funnel and is empty at rest.
    supabase.from('booking_client_addresses').select('address').eq('booking_id', booking.id).maybeSingle(),
    supabase.from('booking_add_ons').select('price_snapshot').eq('booking_id', booking.id).limit(50),
  ]);
  if (providerError) throw providerError;
  if (venueError) throw venueError;
  if (clientAddressError) throw clientAddressError;
  if (addOnsError) throw addOnsError;

  const venue = Array.isArray(venueRows) ? venueRows[0] : null;
  const venueAddress: string | null = venue?.address?.trim() || null;
  // Same figures as the confirmation email and the in-app receipt: the
  // total less what left the card. A held request that was accepted is
  // being taken, so it counts as paid.
  const addOnsTotal = (addOns ?? []).reduce((sum, a) => sum + (Number(a.price_snapshot) || 0), 0);
  const total = (Number(booking.base_price) || 0) + addOnsTotal + (Number(booking.service_charge) || 0);
  const paid = ['fully_paid', 'deposit_paid', 'authorised'].includes(booking.payment_status ?? '')
    ? Number(booking.amount_paid) || 0 : 0;
  return {
    where: provider?.business_type === 'mobile'
      ? { kind: 'mobile', address: clientAddressRow?.address?.trim() || booking.client_address?.trim() || null }
      : venueAddress ? { kind: 'venue', address: venueAddress } : { kind: 'not_yet' },
    directions: venue?.directions ?? null,
    dueAtAppointment: Math.max(0, Math.round((total - paid) * 100) / 100),
  };
}

async function send(to: string, mail: Mail, type: EmailedType): Promise<Response> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      'Content-Type': 'application/json',
      'Idempotency-Key': mail.idempotencyKey,
    },
    body: JSON.stringify({
      from: FROM_EMAIL,
      to,
      subject: mail.subject,
      html: mail.html,
      ...(mail.scheduledAt ? { scheduled_at: mail.scheduledAt } : {}),
    }),
  });
  if (!res.ok) {
    const reason = `Resend ${res.status}: ${await res.text()}`;
    reportError(`[booking-update-email] ${type} ${mail.idempotencyKey} failed: ${reason}`);
    return json({ error: 'Send failed.', reason }, 502);
  }
  const accepted = await res.json().catch(() => null) as { id?: unknown } | null;
  const resendId = typeof accepted?.id === 'string' ? accepted.id : null;
  return json({ sent: true, type, resendId });
}

/** Writes down what happened to this notification's email. Never throws and
 *  never changes the answer: a record that can't be written is reported, and
 *  the email (sent or not) stands. A "sent" row is never replaced: a second
 *  call for the same notification (an Info Pack already claimed, a trigger
 *  fired twice) skips, and must not hide that the email went. */
async function recordOutcome(supabase: SupabaseClient, notificationId: string, subject: Subject, res: Response) {
  try {
    const body = await res.clone().json().catch(() => null) as SendReply | null;
    const { outcome, detail, resendId } = outcomeOf(res.status, body);
    const row = {
      notification_id: notificationId,
      booking_id: subject.bookingId,
      type: (subject.type ?? 'unknown').slice(0, 60),
      outcome,
      detail: detail ? detail.slice(0, 500) : null,
      resend_id: resendId ? resendId.slice(0, 100) : null,
      recorded_at: new Date().toISOString(),
    };
    let error = await writeRecord(supabase, row);
    // The booking was deleted since the notification was read: keep the
    // record without the link rather than lose it.
    if (error?.code === '23503') error = await writeRecord(supabase, { ...row, booking_id: null });
    if (error) reportError(`[booking-update-email] recording ${notificationId} failed: ${error.message}`);
  } catch (error) {
    reportError(`[booking-update-email] recording ${notificationId} failed: ${error instanceof Error ? error.message : String(error)}`);
  }
}

type RecordRow = {
  notification_id: string;
  booking_id: string | null;
  type: string;
  outcome: 'sent' | 'skipped' | 'failed';
  detail: string | null;
  resend_id: string | null;
  recorded_at: string;
};

async function writeRecord(supabase: SupabaseClient, row: RecordRow): Promise<{ code?: string; message: string } | null> {
  if (row.outcome === 'sent') {
    const { error } = await supabase.from('notification_emails').upsert(row, { onConflict: 'notification_id' });
    return error;
  }
  // Skipped or failed: replace an earlier skip or failure, never a send.
  const { data: replaced, error: updateError } = await supabase
    .from('notification_emails')
    .update(row)
    .eq('notification_id', row.notification_id)
    .neq('outcome', 'sent')
    .select('notification_id');
  if (updateError) return updateError;
  if (replaced && replaced.length > 0) return null;
  const { error } = await supabase
    .from('notification_emails')
    .upsert(row, { onConflict: 'notification_id', ignoreDuplicates: true });
  return error;
}
