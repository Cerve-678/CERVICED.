// supabase/functions/send-booking-confirmation/index.ts
// Sends the booking confirmation email. Called by the DATABASE, not the app.
//
// This used to run on the client: BookingContext built the HTML on the device
// and posted it up right after claiming the slot. That made the email
// conditional on the app staying open — close it a second too early, lose
// signal, and the booking existed while the confirmation simply never
// happened, silently. It also meant the phone decided what the email said.
//
// Now `queue_booking_confirmation_email()` fires on the bookings row itself
// and calls this with nothing but an id. Everything in the email is read here
// from the booking, so the content follows the record rather than whatever a
// client claimed at the time.
//
// CALLER: the service role only. The trigger authenticates with the
// service_role key from vault, exactly as send_push_on_notification_insert()
// already does — this is not reachable by a user session.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { bookingConfirmationEmail, requestNotAcceptedEmail } from '../_shared/emailTemplates.ts';
import { formatBookingRef, formatLongDate, formatTime12 } from '../_shared/bookingDates.ts';
import { isServiceRoleRequest } from '../_shared/serviceAuth.ts';
import { manageBookingUrl } from '../_shared/manageLink.ts';
import { pickBookingPhoto } from '../_shared/bookingPhoto.ts';
import { serveWithReporting } from '../_shared/serveWithReporting.ts';
import { reportError } from '../_shared/reportError.ts';
import { dayBeforeReminderComing, londonToday } from '../_shared/reminderEmailTiming.ts';

const RESEND_API_KEY = Deno.env.get('RESEND_API_KEY')!;
const SERVICE_ROLE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const FROM_EMAIL = 'CERVICED <noreply@cerviced.co>';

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

serveWithReporting('send-booking-confirmation', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Not a plain string compare: the vault holds the legacy eyJ… service key
    // while the runtime may be handed the newer sb_secret_… one, and an exact
    // match 403'd every call from 10 Oct 2026 (no confirmation email went out
    // for three weeks). isServiceRoleRequest accepts either, as release-payouts
    // has since its own 403 on 11 Oct.
    if (!(await isServiceRoleRequest(req.headers.get('Authorization')))) {
      return json({ error: 'This endpoint is called by the database only.' }, 403);
    }

    const { bookingId } = await req.json();
    if (!bookingId) return json({ error: 'Missing bookingId.' }, 400);

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, SERVICE_ROLE_KEY);

    const { data: booking, error: bookingError } = await supabase
      .from('bookings')
      .select(
        'id, user_id, customer_email, provider_name_snapshot, service_name_snapshot, ' +
        'client_address, booking_date, booking_time, provider_id, service_id, ' +
        'booking_ref, base_price, promo_discount, loyalty_discount, service_charge, deposit_amount, amount_paid, payment_type, payment_status, status, is_emergency_request, declined_at, added_by_provider',
      )
      .eq('id', bookingId)
      .maybeSingle();

    if (bookingError || !booking) return json({ error: 'Booking not found.' }, 404);
    if (!booking.customer_email) return json({ skipped: 'no customer email' });

    // A request that ended without being accepted: the provider declined it,
    // or it expired unanswered, which is treated as declined. queue_booking_confirmation_email asks for this
    // as the request is cancelled; declined_at (stamped in the same write, by
    // a trigger that runs after the queueing one) is what tells it apart from
    // the client withdrawing it, which gets nothing. Sent once, by the
    // trigger: the confirmation stamps and their retry job are left alone.
    if (booking.status === 'cancelled') {
      if (!booking.declined_at) return json({ skipped: 'cancelled, not a declined request' });
      const amount = Number(booking.amount_paid) || 0;
      const status = booking.payment_status ?? 'pending';
      const kind: 'released' | 'refunded' | 'none' =
        status === 'authorised' || status === 'not_charged' ? 'released'
          : ['fully_paid', 'deposit_paid', 'refund_pending', 'refunded', 'partially_refunded'].includes(status)
            ? 'refunded' : 'none';
      // No answer in time counts as declined, the same as the app's label.
      const { subject, html } = requestNotAcceptedEmail({
        providerName: booking.provider_name_snapshot?.trim() || 'your provider',
        service: booking.service_name_snapshot || 'your appointment',
        date: formatLongDate(booking.booking_date),
        time: formatTime12(booking.booking_time),
        money: { kind, amount },
      });
      const sent = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${RESEND_API_KEY}`,
          'Content-Type': 'application/json',
          'Idempotency-Key': `booking-request-ended-${booking.id}`,
        },
        body: JSON.stringify({ from: FROM_EMAIL, to: booking.customer_email, subject, html }),
      });
      if (!sent.ok) {
        reportError(`[booking-confirmation] request-ended ${booking.id} failed: ${await sent.text()}`);
        return json({ error: 'Send failed.' }, 502);
      }
      return json({ sent: true, kind: 'request declined' });
    }

    // A mobile provider travels to the client, so the address that belongs in
    // the client's confirmation is their own — the same rule the app applies
    // (see memory `mobile-vs-fixed-address-is-business-type`: the venue is
    // decided by business_type, never by whether client_address happens to be
    // populated).
    // Independent reads: the venue rule needs the provider's business_type,
    // and the itemised services need the add-on snapshots written alongside
    // the booking (claim_cart_booking_slots sets the money and the status in
    // the same UPDATE that queues this email, so both are final by now).
    // The provider's venue goes through booking_released_venue(), which returns
    // it only once the provider's release setting allows (the same check the
    // app's client_bookings view makes). An email can't be unsent, so it
    // must never carry an address the client couldn't see in the app yet.
    const [
      { data: provider },
      { data: addOns, error: addOnsError },
      { data: venueRows, error: venueError },
      { data: photos, error: photosError },
      { data: client, error: clientError },
    ] = await Promise.all([
      supabase.from('providers').select('business_type').eq('id', booking.provider_id).maybeSingle(),
      supabase.from('booking_add_ons').select('name_snapshot, price_snapshot').eq('booking_id', booking.id).limit(50),
      supabase.rpc('booking_released_venue', { p_booking_id: booking.id }),
      // The photo in the email's oval: one the provider put on the booked
      // service itself, never other work of theirs (pickBookingPhoto).
      // Decoration only, so a failed read just means no photo, never no email.
      booking.service_id
        ? supabase
          .from('service_images')
          .select('url, sort_order')
          .eq('service_id', booking.service_id)
          .limit(10)
        : Promise.resolve({ data: [], error: null }),
      // Whether they'll get the day-before reminder: it only goes to clients
      // with reminders on (process_client_appointment_reminders).
      supabase.from('users').select('reminder_enabled').eq('id', booking.user_id).maybeSingle(),
    ]);
    if (addOnsError) throw addOnsError;
    // Only decides one line, so a failed read leaves the line out, never the email.
    if (clientError) reportError('booking email reminder setting read failed', clientError.message);
    if (venueError) throw venueError;

    if (photosError) reportError('booking email photo read failed', photosError.message);
    const photoUrl = pickBookingPhoto(photos ?? []);

    const isMobile = provider?.business_type === 'mobile';
    const releasedAddress: string | null =
      (Array.isArray(venueRows) ? venueRows[0]?.address : null) ?? null;
    const location = (isMobile ? booking.client_address : releasedAddress)
      || 'Shared before your appointment';

    // Raw — the template escapes its own HTML and leaves the subject as plain
    // text, so a service called "Gel manicure & art" no longer reaches the
    // inbox as "Gel manicure &amp; art".
    // A request the provider hasn't accepted yet gets "Request sent", not
    // "Booking confirmed". When it's accepted, queue_booking_confirmation_email
    // clears the stamps and this runs again for the confirmed email.
    const isRequest = booking.status === 'pending';

    const { subject, html } = bookingConfirmationEmail({
      providerName: booking.provider_name_snapshot?.trim() || 'your provider',
      service: booking.service_name_snapshot || 'your appointment',
      date: formatLongDate(booking.booking_date),
      time: formatTime12(booking.booking_time),
      location,
      reference: formatBookingRef(booking),
      basePrice: Number(booking.base_price) || 0,
      promoDiscount: Number(booking.promo_discount) || 0,
      loyaltyDiscount: Number(booking.loyalty_discount) || 0,
      addOns: (addOns ?? []).map((a) => ({ name: a.name_snapshot ?? 'Add-on', price: Number(a.price_snapshot) || 0 })),
      serviceCharge: Number(booking.service_charge) || 0,
      depositAmount: Number(booking.deposit_amount) || 0,
      amountPaid: Number(booking.amount_paid) || 0,
      paymentType: booking.payment_type ?? 'full',
      paymentStatus: booking.payment_status ?? 'pending',
      isRequest,
      isOutOfHours: booking.is_emergency_request === true,
      clientEmail: booking.customer_email,
      whatNext: {
        reminder: client?.reminder_enabled === true && dayBeforeReminderComing(booking.booking_date, londonToday()),
        // Held back until nearer the time; the address_released email brings it.
        // A mobile provider comes to the client, so there's no address to send.
        addressComing: !isMobile && !releasedAddress,
      },
      addedByProvider: booking.added_by_provider === true,
      // Only a client with an account can be cancelled for (manage-booking
      // cancels as the booking's client). Every booking has one today,
      // including a provider-added client new to CERVICED
      // (provider-add-client-booking opens one for them).
      manageUrl: booking.user_id
        ? await manageBookingUrl(Deno.env.get('MANAGE_BOOKING_LINK_SECRET'), booking.id)
        : null,
      photoUrl,
    });

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY}`,
        'Content-Type': 'application/json',
        // The database retries a confirmation it never saw confirmed
        // (retry_unsent_booking_confirmations), so the same booking can reach
        // here more than once. Resend collapses repeats of one key within 24h,
        // which is what stops a slow first attempt plus a retry becoming two
        // emails.
        // The request and the confirmed email are two different emails, so
        // they need two keys, or the confirmed one would be swallowed.
        'Idempotency-Key': `${isRequest ? 'booking-request' : 'booking-confirmation'}-${booking.id}`,
      },
      body: JSON.stringify({ from: FROM_EMAIL, to: booking.customer_email, subject, html }),
    });

    if (!res.ok) {
      const errText = await res.text();
      // Recorded on the row, not just logged: "did this booking's confirmation
      // actually go out" has to be answerable from the data. Not answering it
      // is what let an unverified sending domain go unnoticed for months.
      await supabase
        .from('bookings')
        .update({ confirmation_email_error: errText.slice(0, 2000) })
        .eq('id', booking.id);
      reportError(`[booking-confirmation] ${booking.id} failed: ${errText}`);
      return json({ error: 'Send failed.' }, 502);
    }

    // Recorded here, by the only party that knows Resend accepted it, so the
    // retry job can tell "never sent" from "sent". Without it, every booking
    // was sent up to three times once emails got through again (2026-10-31):
    // this half of a3ffa2fe (25 Sep) never reached main, though its retry job
    // went live. A failed stamp is logged, not surfaced: the email did go out,
    // and the idempotency key above covers a needless retry.
    // Only while the booking is still in the state this email described: if
    // the request was accepted while the request email was going out, the
    // stamps now belong to the confirmed email, and stamping here would
    // stop the retry job sending it.
    const stamp = supabase
      .from('bookings')
      .update({ confirmation_email_sent_at: new Date().toISOString(), confirmation_email_error: null })
      .eq('id', booking.id);
    const { error: stampError } = await (isRequest ? stamp.eq('status', 'pending') : stamp.neq('status', 'pending'));
    if (stampError) {
      reportError(`[booking-confirmation] ${booking.id} sent but could not be recorded: ${stampError.message}`);
    }

    return json({ sent: true });
  } catch (error) {
    reportError(`[booking-confirmation] unhandled: ${error instanceof Error ? error.message : String(error)}`);
    return json({ error: error instanceof Error ? error.message : String(error) }, 500);
  }
});
