-- The day before: what's left to pay on the day. On the day: a message about
-- 2 hours before that opens Maps, says the address is still to come, or says
-- the provider is coming to you. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

CREATE FUNCTION tests.day_of(p_booking uuid) RETURNS SETOF public.notifications
LANGUAGE sql AS $$
  SELECT * FROM public.notifications
   WHERE booking_id = p_booking AND type = 'booking_reminder'
     AND metadata->>'reminder_timing' = 'day_of'
$$;

-- A confirmed booking with this provider at v_day 1:30pm.
CREATE FUNCTION tests.booked_at(p_client uuid, p_provider uuid, p_day date, p_time time) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE v_booking uuid;
BEGIN
  v_booking := tests.paid_booking(p_client, p_provider);
  UPDATE public.bookings SET booking_date = p_day, booking_time = p_time, end_time = p_time + interval '1 hour', status = 'confirmed' WHERE id = v_booking;
  RETURN v_booking;
END $$;

-- ── The day before: the money left to pay ───────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Mia');
  v_provider uuid := tests.make_provider();
  v_deposit uuid;
  v_paid uuid;
  v_name text;
  v_message text;
BEGIN
  UPDATE public.providers SET auto_accept_bookings = true WHERE id = v_provider;
  UPDATE public.users SET reminder_enabled = true WHERE id = v_client;
  v_deposit := tests.booked_at(v_client, v_provider, current_date + 1, '14:00');
  v_paid := tests.booked_at(v_client, v_provider, current_date + 1, '16:00');
  UPDATE public.bookings SET remaining_balance = 25, payment_status = 'deposit_paid' WHERE id = v_deposit;
  UPDATE public.bookings SET remaining_balance = 0, payment_status = 'fully_paid' WHERE id = v_paid;
  SELECT provider_name_snapshot INTO v_name FROM public.bookings WHERE id = v_deposit;

  PERFORM public.process_client_appointment_reminders();

  SELECT message INTO v_message FROM public.notifications
   WHERE booking_id = v_deposit AND metadata->>'reminder_timing' = '24h';
  PERFORM tests.ok(v_message LIKE '% £25.00 to pay ' || v_name || ' at your appointment.',
    'a deposit booking ends with what is left to pay on the day');
  SELECT message INTO v_message FROM public.notifications
   WHERE booking_id = v_paid AND metadata->>'reminder_timing' = '24h';
  PERFORM tests.ok(v_message NOT LIKE '%to pay%', 'a fully paid booking says nothing about money');
END $$;

-- ── On the day ───────────────────────────────────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Ava');
  v_salon uuid := tests.make_provider();
  v_manual uuid := tests.make_provider();
  v_mobile uuid := tests.make_provider();
  v_day date := current_date + 3;
  v_noon timestamptz := (v_day + time '12:00') AT TIME ZONE 'Europe/London';
  v_at_salon uuid;
  v_at_manual uuid;
  v_at_home uuid;
  v_later uuid;
  v_early uuid;
  n public.notifications;
  v_name text;
BEGIN
  UPDATE public.providers SET auto_accept_bookings = true, business_type = 'salon', address_release_policy = 'on_confirmation' WHERE id = v_salon;
  UPDATE public.providers SET auto_accept_bookings = true, business_type = 'studio', address_release_policy = 'manual' WHERE id = v_manual;
  UPDATE public.providers SET auto_accept_bookings = true WHERE id = v_mobile;
  UPDATE public.users SET reminder_enabled = true WHERE id = v_client;

  v_at_salon := tests.booked_at(v_client, v_salon, v_day, '13:30');
  v_at_manual := tests.booked_at(v_client, v_manual, v_day, '13:30');
  UPDATE public.bookings SET address_released_at = NULL WHERE id = v_at_manual;
  v_at_home := tests.booked_at(v_client, v_mobile, v_day, '13:30');
  -- A home visit: the provider travels, to the address the client gave.
  INSERT INTO public.booking_client_addresses (booking_id, address) VALUES (v_at_home, '4 Client Road, London');
  UPDATE public.providers SET business_type = 'mobile' WHERE id = v_mobile;
  v_later := tests.booked_at(v_client, v_salon, v_day, '15:30');

  PERFORM public.process_client_day_of_reminders(v_noon);

  SELECT * INTO n FROM tests.day_of(v_at_salon);
  SELECT provider_name_snapshot INTO v_name FROM public.bookings WHERE id = v_at_salon;
  PERFORM tests.is(n.title, 'Appointment today', 'titled Appointment today');
  PERFORM tests.is(n.message, 'Today at 1:30pm with ' || v_name || '. Tap for directions.', 'at the provider''s place: tap for directions');
  PERFORM tests.is(n.metadata->>'action', 'directions', 'and the tap opens Maps');

  SELECT * INTO n FROM tests.day_of(v_at_manual);
  SELECT provider_name_snapshot INTO v_name FROM public.bookings WHERE id = v_at_manual;
  PERFORM tests.is(n.message, 'Today at 1:30pm with ' || v_name || '. The address will be on your booking once ' || v_name || ' sends it.',
    'address not sent yet: says it will come');
  PERFORM tests.is(n.metadata->>'action', 'booking', 'and the tap opens the booking');

  SELECT * INTO n FROM tests.day_of(v_at_home);
  SELECT provider_name_snapshot INTO v_name FROM public.bookings WHERE id = v_at_home;
  PERFORM tests.is(n.message, v_name || ' is coming to you at 1:30pm today.', 'a home visit: the provider is coming to you');

  PERFORM tests.is((SELECT count(*)::integer FROM tests.day_of(v_later)), 0, 'nothing yet for one more than 2 hours away');

  PERFORM public.process_client_day_of_reminders(v_noon + interval '15 minutes');
  PERFORM tests.is((SELECT count(*)::integer FROM tests.day_of(v_at_salon)), 1, 'sent once, however often the job runs');

  -- Never before 7am, even for an early appointment.
  v_early := tests.booked_at(v_client, v_salon, v_day + 1, '07:30');
  PERFORM public.process_client_day_of_reminders(((v_day + 1) + time '06:00') AT TIME ZONE 'Europe/London');
  PERFORM tests.is((SELECT count(*)::integer FROM tests.day_of(v_early)), 0, 'nothing before 7am');
  PERFORM public.process_client_day_of_reminders(((v_day + 1) + time '07:00') AT TIME ZONE 'Europe/London');
  PERFORM tests.is((SELECT count(*)::integer FROM tests.day_of(v_early)), 1, 'sent at 7am for a 7:30 appointment');

  -- A client who turned reminders off hears nothing.
  UPDATE public.users SET reminder_enabled = false WHERE id = v_client;
  PERFORM public.process_client_day_of_reminders(v_noon + interval '2 hours');
  PERFORM tests.is((SELECT count(*)::integer FROM tests.day_of(v_later)), 0, 'reminders off: no message');
END $$;

DO $$
BEGIN
  PERFORM tests.ok(EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'client-day-of-reminders' AND schedule = '*/15 * * * *'),
    'runs every 15 minutes');
  PERFORM tests.ok(NOT has_function_privilege('authenticated', 'public.process_client_day_of_reminders(timestamptz)', 'EXECUTE'),
    'clients cannot run it themselves');
END $$;

ROLLBACK;
