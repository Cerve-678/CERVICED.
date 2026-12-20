-- A provider can offer a new time outside their own working hours, once they've
-- said so, and the client can then accept it. Only the times they offered: a
-- client can't use the offer to reach any other time outside the hours.
-- Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

-- Open 9 to 5 every day, with a confirmed 10:00–11:00 booking a week from today.
CREATE FUNCTION tests.nine_to_five() RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE
  v_provider uuid := tests.make_provider();
BEGIN
  UPDATE public.provider_availability_windows SET start_time = '09:00', end_time = '17:00'
   WHERE provider_id = v_provider;
  -- Changing the hours re-checks go-live readiness, as make_provider() notes.
  UPDATE public.providers SET auto_accept_bookings = true, has_gone_live = true WHERE id = v_provider;
  RETURN v_provider;
END $$;

CREATE FUNCTION tests.slots(p_day integer, VARIADIC p_times text[]) RETURNS jsonb
LANGUAGE sql AS $$
  SELECT jsonb_build_array(jsonb_build_object('date', (current_date + p_day)::text, 'times', to_jsonb(p_times)))
$$;

CREATE FUNCTION tests.offer_anyway(p_booking uuid, p_slots jsonb, p_answering boolean DEFAULT false) RETURNS text
LANGUAGE sql AS $$
  SELECT format('SELECT public.provider_offer_reschedule_outside_hours(%L, %L, ''I can stay late for you'', false, %L)',
                p_booking, p_slots, p_answering)
$$;

-- The provider's note reached the client: saved on the offer, and in the
-- notification about it.
CREATE FUNCTION tests.note_arrived(p_booking uuid, p_client uuid) RETURNS boolean
LANGUAGE sql AS $$
  SELECT EXISTS (SELECT 1 FROM public.booking_reschedule_requests
                  WHERE booking_id = p_booking AND response_note = 'I can stay late for you')
     AND EXISTS (SELECT 1 FROM public.notifications
                  WHERE booking_id = p_booking AND user_id = p_client
                    AND type IN ('reschedule_request', 'reschedule_provider_response')
                    AND message LIKE '%I can stay late for you%')
$$;

CREATE FUNCTION tests.accept(p_booking uuid, p_day integer, p_start text, p_end text) RETURNS text
LANGUAGE sql AS $$
  SELECT format('SELECT public.confirm_reschedule_own_booking(%L, %L, %L, %L)',
                p_booking, current_date + p_day, p_start, p_end)
$$;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA tests TO anon, authenticated, service_role;

-- The provider moves a booking to 8pm, and the client takes it.
DO $$
DECLARE
  v_client uuid := tests.make_user('Ada');
  v_provider uuid := tests.nine_to_five();
  v_owner uuid := tests.provider_user(v_provider);
  v_booking uuid := tests.paid_booking(v_client, v_provider);
BEGIN
  PERFORM tests.sign_in(v_owner);
  PERFORM tests.refuses(
    format('SELECT public.provider_initiate_reschedule_with_note(%L, %L, false, NULL)', v_booking, tests.slots(8, '20:00')),
    'outside the provider''s working hours',
    'an ordinary offer outside the hours is still refused, so the app can ask first');

  EXECUTE tests.offer_anyway(v_booking, tests.slots(8, '20:00'));
  PERFORM tests.ok(COALESCE(current_setting('cerviced.bypass_working_hours', true), 'off') <> 'on',
    'the hours are checked again straight after the offer');
  PERFORM tests.sign_out();
  PERFORM tests.is((SELECT count(*)::integer FROM public.bookings
                     WHERE reschedule_hold_for = v_booking AND status = 'on_hold'
                       AND booking_date = current_date + 8 AND booking_time = '20:00'), 1,
    'the offered time is held for the client');
  PERFORM tests.ok(tests.note_arrived(v_booking, v_client), 'the provider''s note goes with it');

  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(tests.accept(v_booking, 8, '21:00', '22:00'), 'outside the provider''s working hours',
    'a client can''t take a different time outside the hours');
  PERFORM tests.refuses(tests.accept(v_booking, 9, '20:00', '21:00'), 'outside the provider''s working hours',
    'or the offered time on another day');
  PERFORM tests.refuses(tests.accept(v_booking, 8, '20:00', '23:00'), 'outside the provider''s working hours',
    'or make the appointment longer');

  EXECUTE tests.accept(v_booking, 8, '20:00', '21:00');
  PERFORM tests.ok(COALESCE(current_setting('cerviced.bypass_working_hours', true), 'off') <> 'on',
    'and the hours are checked again straight after they accept');
  PERFORM tests.sign_out();
  PERFORM tests.ok(EXISTS (SELECT 1 FROM public.bookings WHERE id = v_booking AND status = 'confirmed'
                             AND booking_date = current_date + 8 AND booking_time = '20:00' AND end_time = '21:00'),
    'the client can accept the time they were offered');
END $$;

-- Answering a client's own request works the same way.
DO $$
DECLARE
  v_client uuid := tests.make_user('Bea');
  v_provider uuid := tests.nine_to_five();
  v_owner uuid := tests.provider_user(v_provider);
  v_booking uuid := tests.paid_booking(v_client, v_provider);
BEGIN
  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(
    format('SELECT public.request_reschedule_own_booking(%L, ARRAY[%L])', v_booking, (current_date + 8)::text || ' 20:00'),
    'outside the provider''s working hours',
    'a client still can''t ask for a time outside the hours');
  PERFORM public.request_reschedule_own_booking(v_booking, ARRAY[(current_date + 8)::text || ' 14:00']);

  PERFORM tests.sign_in(v_owner);
  EXECUTE tests.offer_anyway(v_booking, tests.slots(8, '07:30', '20:00'), true);
  PERFORM tests.sign_out();
  PERFORM tests.ok(tests.note_arrived(v_booking, v_client), 'the note goes with an answer too');
  PERFORM tests.sign_in(v_client);
  EXECUTE tests.accept(v_booking, 8, '07:30', '08:30');
  PERFORM tests.sign_out();
  PERFORM tests.is((SELECT booking_time FROM public.bookings WHERE id = v_booking), '07:30'::time,
    'a provider can answer a request with times outside their hours');
END $$;

-- Saying yes to the hours is a yes to nothing else.
DO $$
DECLARE
  v_client uuid := tests.make_user('Cat');
  v_provider uuid := tests.nine_to_five();
  v_owner uuid := tests.provider_user(v_provider);
  v_booking uuid := tests.paid_booking(v_client, v_provider);
  v_other uuid := tests.paid_booking(tests.make_user('Dee'), v_provider, '{"booking_time": "13:00"}');
BEGIN
  INSERT INTO public.provider_blocked_dates (provider_id, blocked_date) VALUES (v_provider, current_date + 9);
  INSERT INTO public.provider_availability_overrides (provider_id, availability_date, is_closed)
  VALUES (v_provider, current_date + 10, true);

  PERFORM tests.sign_in(v_owner);
  PERFORM tests.refuses(tests.offer_anyway(v_booking, tests.slots(7, '13:30')), 'no longer available',
    'a time that clashes with another booking is refused');
  PERFORM tests.refuses(tests.offer_anyway(v_booking, tests.slots(9, '20:00')), 'unavailable on this date',
    'so is a blocked date');
  PERFORM tests.refuses(tests.offer_anyway(v_booking, tests.slots(10, '20:00')), 'unavailable on this date',
    'and a day they closed');
  PERFORM tests.refuses(tests.offer_anyway(v_booking, tests.slots(8, '23:30')), 'past midnight',
    'and an appointment that would run past midnight');

  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(tests.offer_anyway(v_booking, tests.slots(8, '20:00')), 'Booking not found',
    'a client can''t make the offer themselves');
  PERFORM tests.sign_out();

  -- Closed after the offer went out: the offer no longer reaches past that.
  PERFORM tests.sign_in(v_owner);
  EXECUTE tests.offer_anyway(v_booking, tests.slots(11, '20:00'));
  PERFORM tests.sign_out();
  INSERT INTO public.provider_availability_overrides (provider_id, availability_date, is_closed)
  VALUES (v_provider, current_date + 11, true);
  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(tests.accept(v_booking, 11, '20:00', '21:00'), 'unavailable on this date',
    'a day closed after the offer can''t be accepted');
  PERFORM tests.sign_out();
END $$;

DO $$
BEGIN
  PERFORM tests.is(has_function_privilege('anon',
    'public.provider_offer_reschedule_outside_hours(uuid, jsonb, text, boolean, boolean)', 'EXECUTE'), false,
    'nobody signed out can make an offer');
  PERFORM tests.is(has_function_privilege('authenticated',
    'public.reschedule_offer_covers(uuid, date, time, time)', 'EXECUTE'), false,
    'the offer check is the server''s own');
END $$;

ROLLBACK;
