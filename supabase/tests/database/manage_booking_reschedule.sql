-- Moving a booking from the website's booking page: the *_as_client wrappers
-- manage-booking calls, and the reschedule notifications being emailed.
-- Picking a new time must be one the provider offered (the app's own confirm
-- doesn't check), and only the server can call the wrappers at all.
-- Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

-- A pick that wasn't offered is refused, in any of the shapes times arrive in.
DO $$
DECLARE
  v_client uuid := tests.make_user('Cleo');
  v_provider uuid := tests.make_provider();
  v_booking uuid;
BEGIN
  v_booking := tests.paid_booking(v_client, v_provider, '{"booking_time": "11:00"}');
  INSERT INTO public.booking_reschedule_requests
    (booking_id, requested_by, original_date, original_time, status, provider_available_slots)
  SELECT b.id, 'user', b.booking_date, b.booking_time, 'provider_responded',
         jsonb_build_array(jsonb_build_object(
           'date', (current_date + 5)::text,
           'times', jsonb_build_array('2:30 PM', '16:00:00', 'not a time')))
    FROM public.bookings b WHERE b.id = v_booking;

  PERFORM set_config('role', 'service_role', true);
  PERFORM tests.refuses(
    format('SELECT public.confirm_reschedule_as_client(%L, %L, %L, %L, %L)',
      v_booking, v_client, current_date + 5, '15:00', '16:00'),
    'isn''t one of the times offered',
    'a time on an offered day that wasn''t offered is refused');
  PERFORM tests.refuses(
    format('SELECT public.confirm_reschedule_as_client(%L, %L, %L, %L, %L)',
      v_booking, v_client, current_date + 6, '14:30', '15:30'),
    'isn''t one of the times offered',
    'an offered time on a day that wasn''t offered is refused');
  PERFORM tests.sign_out();

  UPDATE public.booking_reschedule_requests SET status = 'rejected' WHERE booking_id = v_booking;
  PERFORM set_config('role', 'service_role', true);
  PERFORM tests.refuses(
    format('SELECT public.confirm_reschedule_as_client(%L, %L, %L, %L, %L)',
      v_booking, v_client, current_date + 5, '14:30', '15:30'),
    'isn''t one of the times offered',
    'nothing can be picked once the offer is no longer open');
  PERFORM tests.sign_out();
END $$;

-- Only the server: a signed-in client can't call a wrapper for anyone.
DO $$
BEGIN
  PERFORM tests.is(has_function_privilege('authenticated',
    'public.confirm_reschedule_as_client(uuid, uuid, date, time, time)', 'EXECUTE'), false,
    'a signed-in user cannot pick a time as someone else');
  PERFORM tests.is(has_function_privilege('anon',
    'public.request_reschedule_as_client(uuid, uuid, text[])', 'EXECUTE'), false,
    'nor can anyone signed out ask to move a booking');
  PERFORM tests.is(has_function_privilege('authenticated',
    'public.decline_reschedule_offer_as_client(uuid, uuid)', 'EXECUTE'), false,
    'or decline an offer for someone');
  PERFORM tests.is(has_function_privilege('service_role',
    'public.confirm_reschedule_as_client(uuid, uuid, date, time, time)', 'EXECUTE'), true,
    'the booking page''s function can');
END $$;

-- The client's reschedule notifications reach the email trigger.
DO $$
DECLARE
  v_def text := (SELECT pg_get_triggerdef(t.oid) FROM pg_trigger t
                  WHERE t.tgname = 'queue_booking_update_email_trigger');
BEGIN
  PERFORM tests.is(v_def LIKE '%reschedule_provider_response%', true,
    'new times from the provider are emailed');
  PERFORM tests.is(v_def LIKE '%reschedule_declined%' AND v_def LIKE '%reschedule_expired%', true,
    'and so is a turned-down or lapsed request');
  PERFORM tests.is(v_def LIKE '%booking_cancelled%', true,
    'the emails it already sent still go');
END $$;

ROLLBACK;
