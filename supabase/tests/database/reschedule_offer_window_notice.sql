-- A time a provider offers a client themselves isn't refused by their own
-- booking window or minimum notice once they've said yes, and the client can
-- accept a time they were offered even if it now falls inside the notice.
-- Nothing else about the offer is loosened, and a client still can't reach
-- past either rule on their own. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

-- Open all day, auto-accepting, a 14-day booking window and no notice yet,
-- with a confirmed 10:00–11:00 booking a week from today.
CREATE FUNCTION tests.windowed() RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE
  v_provider uuid := tests.make_provider();
BEGIN
  UPDATE public.providers SET auto_accept_bookings = true, booking_window_days = 14 WHERE id = v_provider;
  RETURN v_provider;
END $$;

CREATE FUNCTION tests.slots(p_day integer, VARIADIC p_times text[]) RETURNS jsonb
LANGUAGE sql AS $$
  SELECT jsonb_build_array(jsonb_build_object('date', (current_date + p_day)::text, 'times', to_jsonb(p_times)))
$$;

CREATE FUNCTION tests.offer(p_booking uuid, p_slots jsonb) RETURNS text
LANGUAGE sql AS $$
  SELECT format('SELECT public.provider_initiate_reschedule_with_note(%L, %L, false, NULL)', p_booking, p_slots)
$$;

CREATE FUNCTION tests.offer_anyway(p_booking uuid, p_slots jsonb, p_answering boolean DEFAULT false) RETURNS text
LANGUAGE sql AS $$
  SELECT format('SELECT public.provider_offer_reschedule_outside_hours(%L, %L, NULL, false, %L)',
                p_booking, p_slots, p_answering)
$$;

CREATE FUNCTION tests.accept(p_booking uuid, p_day integer, p_start text, p_end text) RETURNS text
LANGUAGE sql AS $$
  SELECT format('SELECT public.confirm_reschedule_own_booking(%L, %L, %L, %L)',
                p_booking, current_date + p_day, p_start, p_end)
$$;

CREATE FUNCTION tests.switch_off() RETURNS boolean
LANGUAGE sql AS $$
  SELECT COALESCE(current_setting('cerviced.provider_offered_time', true), 'off') <> 'on'
$$;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA tests TO anon, authenticated, service_role;

-- Past the booking window: asked first, then offered, then accepted.
DO $$
DECLARE
  v_client uuid := tests.make_user('Ada');
  v_provider uuid := tests.windowed();
  v_owner uuid := tests.provider_user(v_provider);
  v_booking uuid := tests.paid_booking(v_client, v_provider);
BEGIN
  PERFORM tests.sign_in(v_owner);
  PERFORM tests.refuses(tests.offer(v_booking, tests.slots(20, '14:00')), 'booking window',
    'an ordinary offer past the window is still refused, so the app can ask first');

  EXECUTE tests.offer_anyway(v_booking, tests.slots(20, '14:00'));
  PERFORM tests.ok(tests.switch_off(), 'the window is checked again straight after the offer');
  PERFORM tests.sign_out();
  PERFORM tests.is((SELECT count(*)::integer FROM public.bookings
                     WHERE reschedule_hold_for = v_booking AND status = 'on_hold'
                       AND booking_date = current_date + 20 AND booking_time = '14:00'), 1,
    'the date past the window is held for the client');

  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(tests.accept(v_booking, 21, '14:00', '15:00'), 'booking window',
    'a client can''t take a different date past the window');
  EXECUTE tests.accept(v_booking, 20, '14:00', '15:00');
  PERFORM tests.ok(tests.switch_off(), 'and it is checked again straight after they accept');
  PERFORM tests.sign_out();
  PERFORM tests.ok(EXISTS (SELECT 1 FROM public.bookings WHERE id = v_booking AND status = 'confirmed'
                             AND booking_date = current_date + 20 AND booking_time = '14:00'),
    'the client can accept the date they were offered');
END $$;

-- Inside the minimum notice: asked first, then offered, then accepted.
DO $$
DECLARE
  v_client uuid := tests.make_user('Bea');
  v_provider uuid := tests.windowed();
  v_owner uuid := tests.provider_user(v_provider);
  v_booking uuid := tests.paid_booking(v_client, v_provider);
BEGIN
  UPDATE public.providers SET min_booking_notice_hrs = 24 * 9 WHERE id = v_provider;

  PERFORM tests.sign_in(v_owner);
  PERFORM tests.refuses(tests.offer(v_booking, tests.slots(8, '14:00')), 'minimum notice',
    'an ordinary offer inside the notice is still refused, so the app can ask first');
  EXECUTE tests.offer_anyway(v_booking, tests.slots(8, '14:00'));
  PERFORM tests.sign_out();

  PERFORM tests.sign_in(v_client);
  EXECUTE tests.accept(v_booking, 8, '14:00', '15:00');
  PERFORM tests.sign_out();
  PERFORM tests.is((SELECT booking_time FROM public.bookings WHERE id = v_booking), '14:00'::time,
    'the client can accept a time inside the notice they were offered');
END $$;

-- Notice set after the offer went out (the same as days passing before the
-- client answers): the offered time can still be accepted, nothing else can.
DO $$
DECLARE
  v_client uuid := tests.make_user('Cat');
  v_provider uuid := tests.windowed();
  v_owner uuid := tests.provider_user(v_provider);
  v_booking uuid := tests.paid_booking(v_client, v_provider);
BEGIN
  PERFORM tests.sign_in(v_owner);
  EXECUTE tests.offer(v_booking, tests.slots(8, '14:00'));
  PERFORM tests.sign_out();
  UPDATE public.providers SET min_booking_notice_hrs = 24 * 9 WHERE id = v_provider;

  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(tests.accept(v_booking, 8, '16:00', '17:00'), 'minimum notice',
    'a time they weren''t offered still has to meet the notice');
  EXECUTE tests.accept(v_booking, 8, '14:00', '15:00');
  PERFORM tests.sign_out();
  PERFORM tests.is((SELECT booking_time FROM public.bookings WHERE id = v_booking), '14:00'::time,
    'the time they were offered can be accepted after the notice changed');
END $$;

-- The yes covers the window and notice, nothing else; and clients can't use it.
DO $$
DECLARE
  v_client uuid := tests.make_user('Dee');
  v_provider uuid := tests.windowed();
  v_owner uuid := tests.provider_user(v_provider);
  v_booking uuid := tests.paid_booking(v_client, v_provider);
BEGIN
  INSERT INTO public.provider_blocked_dates (provider_id, blocked_date) VALUES (v_provider, current_date + 20);

  PERFORM tests.sign_in(v_owner);
  PERFORM tests.refuses(tests.offer_anyway(v_booking, tests.slots(20, '14:00')), 'unavailable on this date',
    'a blocked date past the window is still refused');
  PERFORM tests.sign_out();

  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(
    format('SELECT public.request_reschedule_own_booking(%L, ARRAY[%L])', v_booking, (current_date + 21)::text || ' 14:00'),
    'booking window',
    'a client still can''t ask for a date past the window');
  PERFORM tests.sign_out();
END $$;

ROLLBACK;
