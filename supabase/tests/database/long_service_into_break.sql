-- A service longer than every stretch of a provider's day can run on into
-- their break (owner, 2026-12-31; 20261231120000). CuratedByCilva works
-- 10:30-13:45 and 15:00-17:30, and her 3h30 cornrows could never be booked.
-- Anything that fits one stretch still has to; nothing starts in a break or
-- runs past the end of the day.
-- Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

-- Cilva's hours every day, half-hour starts, one 3h30 service.
CREATE FUNCTION tests.split_day(p_minutes integer) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE
  v_provider uuid := tests.make_provider();
BEGIN
  DELETE FROM public.provider_availability_windows WHERE provider_id = v_provider;
  INSERT INTO public.provider_availability_windows (provider_id, day_of_week, start_time, end_time)
  SELECT v_provider, d, w.s, w.e
    FROM generate_series(0, 6) AS d,
         (VALUES (time '10:30', time '13:45'), (time '15:00', time '17:30')) AS w(s, e);
  UPDATE public.services SET duration_minutes = p_minutes WHERE provider_id = v_provider;
  UPDATE public.providers SET slot_interval_mins = 30, auto_accept_bookings = true, has_gone_live = true
   WHERE id = v_provider;
  RETURN v_provider;
END $$;

CREATE FUNCTION tests.slug_of(p_provider uuid) RETURNS text
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT slug FROM public.providers WHERE id = p_provider
$$;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA tests TO anon, authenticated, service_role;

DO $$
DECLARE
  v_client uuid := tests.make_user('Ada');
  v_long uuid := tests.split_day(210);
  v_short uuid := tests.split_day(150);
  v_booking uuid;
  v_row record;
BEGIN
  -- The badge: the long service has a free time again.
  PERFORM tests.sign_in(v_client);
  PERFORM tests.ok((SELECT has_slot FROM public.get_services_open_within(ARRAY[tests.service_of(v_long)], 14)),
    'a service longer than every stretch is no longer fully booked');

  -- Home's free times: the morning start that runs into the break is offered.
  SELECT * INTO v_row FROM public.get_providers_availability(ARRAY[tests.slug_of(v_long)]);
  PERFORM tests.ok((current_date + 1) + time '10:30' = ANY(v_row.times_tomorrow),
    'Home offers 10:30 for it');
  PERFORM tests.ok(NOT ((current_date + 1) + time '15:00' = ANY(v_row.times_tomorrow)),
    'but not 15:00, which would run past the end of the day');

  -- A start in the break, or one that runs past 17:30, is still refused.
  PERFORM tests.refuses(
    format('SELECT public.prepare_checkout(%L::jsonb)',
      jsonb_build_array(tests.item(v_long, '{"booking_time": "14:00"}'))),
    'outside the provider''s working hours',
    'it can''t start in the break');
  PERFORM tests.refuses(
    format('SELECT public.prepare_checkout(%L::jsonb)',
      jsonb_build_array(tests.item(v_long, '{"booking_time": "15:00"}'))),
    'outside the provider''s working hours',
    'it can''t run past the end of the day');

  -- A service that fits the morning may not span the break.
  PERFORM tests.refuses(
    format('SELECT public.prepare_checkout(%L::jsonb)',
      jsonb_build_array(tests.item(v_short, '{"booking_time": "13:00"}'))),
    'outside the provider''s working hours',
    'a service that fits one stretch still has to');
  PERFORM tests.sign_out();

  -- Booked and paid for at 10:30, ending 14:00 in the break.
  v_booking := tests.paid_booking(v_client, v_long, '{"booking_time": "10:30"}');
  PERFORM tests.is((SELECT end_time FROM public.bookings WHERE id = v_booking), time '14:00',
    'the long service books at 10:30 and runs to 14:00');

  -- And that time is now taken like any other.
  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(
    format('SELECT public.prepare_checkout(%L::jsonb)',
      jsonb_build_array(tests.item(v_long, '{"booking_time": "11:00"}'))),
    'no longer available',
    'it still can''t land on another booking');
  PERFORM tests.sign_out();

  -- One stretch a day: nothing changes. 3h30 can't fit 10:30-13:45.
  DELETE FROM public.provider_availability_windows
   WHERE provider_id = v_long AND start_time = time '15:00';
  PERFORM tests.sign_in(v_client);
  PERFORM tests.ok(NOT (SELECT has_slot FROM public.get_services_open_within(ARRAY[tests.service_of(v_long)], 14)),
    'with one stretch a day, a longer service still has no time');
  PERFORM tests.sign_out();
END $$;

ROLLBACK;
