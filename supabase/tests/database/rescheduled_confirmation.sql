-- Once a booking has moved: the client is told (and so emailed) as well as the
-- provider, and the reminders go out again for the new day.
-- Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

CREATE FUNCTION tests.told(p_user uuid, p_booking uuid, p_type text) RETURNS integer
LANGUAGE sql AS $$
  SELECT count(*)::integer FROM public.notifications
   WHERE user_id = p_user AND booking_id = p_booking AND type = p_type
$$;

DO $$
DECLARE
  v_client uuid := tests.make_user('Mia');
  v_provider uuid := tests.make_provider();
  v_owner uuid := tests.provider_user(v_provider);
  v_booking uuid;
  v_message text;
BEGIN
  UPDATE public.providers SET auto_accept_bookings = true, reminder_notifications_enabled = true WHERE id = v_provider;
  UPDATE public.users SET reminder_enabled = true WHERE id = v_client;
  v_booking := tests.paid_booking(v_client, v_provider);

  -- All its reminders for the old day have gone out, up to the limit.
  INSERT INTO public.notifications (user_id, type, title, message, booking_id, provider_id, recipient_role, metadata, created_at)
  VALUES
    (v_client, 'booking_reminder', 'x', 'x', v_booking, v_provider, 'client', '{"reminder_timing":"48h"}', now() - interval '5 days'),
    (v_client, 'booking_reminder', 'x', 'x', v_booking, v_provider, 'client', '{"reminder_timing":"24h"}', now() - interval '3 days'),
    (v_client, 'booking_reminder', 'x', 'x', v_booking, v_provider, 'client', '{}',                        now() - interval '1 day'),
    (v_owner,  'booking_reminder', 'x', 'x', v_booking, v_provider, 'provider', '{}',                      now() - interval '3 days');
  PERFORM tests.is(tests.told(v_client, v_booking, 'booking_reminder'), 3, 'three reminders for the old day');

  -- The provider offers tomorrow at 2:30pm and the client picks it.
  INSERT INTO public.booking_reschedule_requests
    (booking_id, requested_by, original_date, original_time, status, provider_available_slots)
  SELECT b.id, 'provider', b.booking_date, b.booking_time, 'provider_responded',
         jsonb_build_array(jsonb_build_object('date', (current_date + 1)::text, 'times', jsonb_build_array('14:30')))
    FROM public.bookings b WHERE b.id = v_booking;
  PERFORM set_config('role', 'service_role', true);
  PERFORM public.confirm_reschedule_as_client(v_booking, v_client, current_date + 1, '14:30', '15:30');
  PERFORM tests.sign_out();

  PERFORM tests.is(tests.told(v_client, v_booking, 'reschedule_confirmed'), 1, 'the client is told once that it moved');
  PERFORM tests.is(tests.told(v_owner, v_booking, 'reschedule_confirmed'), 1, 'and so is the provider');
  SELECT message INTO v_message FROM public.notifications
   WHERE user_id = v_client AND booking_id = v_booking AND type = 'reschedule_confirmed';
  PERFORM tests.ok(v_message LIKE '%' || to_char(current_date + 1, 'FMDy FMDD Mon') || ' at 2:30pm.',
    'with the new day and time, not the old one');

  -- now() stands still inside a transaction, so put the move just behind it.
  UPDATE public.bookings SET last_rescheduled_at = now() - interval '1 minute' WHERE id = v_booking;

  PERFORM public.process_client_appointment_reminders();
  PERFORM public.process_provider_24hr_reminders();
  PERFORM tests.is(tests.told(v_client, v_booking, 'booking_reminder'), 4, 'the client is reminded again for the new day');
  PERFORM tests.is(tests.told(v_owner, v_booking, 'booking_reminder'), 2, 'and so is the provider');

  PERFORM public.process_client_appointment_reminders();
  PERFORM public.process_provider_24hr_reminders();
  PERFORM tests.is(tests.told(v_client, v_booking, 'booking_reminder'), 4, 'but only once');
  PERFORM tests.is(tests.told(v_owner, v_booking, 'booking_reminder'), 2, 'for either of them');
END $$;

DO $$
BEGIN
  PERFORM tests.ok((SELECT pg_get_triggerdef(t.oid) FROM pg_trigger t
                     WHERE t.tgname = 'queue_booking_update_email_trigger') LIKE '%reschedule_confirmed%',
    'the moved booking is emailed');
END $$;

ROLLBACK;
