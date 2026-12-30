-- get_providers_availability gives the boxes under each name in Home's
-- Available this week (owner, 2026-12-30): the next three free starts today
-- and tomorrow, one start a day on up to five days this week, and still only
-- for live providers.
-- Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

-- Open 9 to 5 every day, hourly starts, one 60-minute service.
CREATE FUNCTION tests.nine_to_five() RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE
  v_provider uuid := tests.make_provider();
BEGIN
  UPDATE public.provider_availability_windows SET start_time = '09:00', end_time = '17:00'
   WHERE provider_id = v_provider;
  UPDATE public.providers SET auto_accept_bookings = true, slot_interval_mins = 60, has_gone_live = true
   WHERE id = v_provider;
  RETURN v_provider;
END $$;

CREATE FUNCTION tests.slug_of(p_provider uuid) RETURNS text
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT slug FROM public.providers WHERE id = p_provider
$$;

CREATE FUNCTION tests.at(p_day integer, VARIADIC p_times text[]) RETURNS timestamp[]
LANGUAGE sql AS $$
  SELECT array_agg((current_date + p_day) + t::time ORDER BY t) FROM unnest(p_times) AS t
$$;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA tests TO anon, authenticated, service_role;

DO $$
DECLARE
  v_client uuid := tests.make_user('Ada');
  v_provider uuid := tests.nine_to_five();
  v_slug text := tests.slug_of(v_provider);
  v_row record;
BEGIN
  -- A second service on the same hours: its starts are the same times, and
  -- each is counted once.
  INSERT INTO public.services (provider_id, category_name, name, price, duration_minutes, is_active)
  VALUES (v_provider, 'Nails', 'Gel Pedicure', 30, 60, true);
  UPDATE public.providers SET has_gone_live = true WHERE id = v_provider;

  PERFORM tests.sign_in(v_client);
  SELECT * INTO v_row FROM public.get_providers_availability(ARRAY[v_slug]);
  PERFORM tests.is(v_row.times_tomorrow, tests.at(1, '09:00', '10:00', '11:00'),
    'tomorrow''s first three free starts, earliest first, each once');
  -- This week: the first free start on each of up to five different days
  -- (owner, 2026-12-30), so tomorrow's box says 9:00 and no day repeats.
  PERFORM tests.ok(cardinality(v_row.times_this_week) BETWEEN 4 AND 5,
    'this week gives up to five boxes');
  PERFORM tests.is((SELECT count(DISTINCT t::date)::integer FROM unnest(v_row.times_this_week) AS t),
    cardinality(v_row.times_this_week), 'each box on this week is a different day');
  PERFORM tests.ok((current_date + 1) + time '09:00' = ANY(v_row.times_this_week),
    'tomorrow''s box is its first free start');
  PERFORM tests.ok(v_row.available_tomorrow, 'the flags still come back as before');
  PERFORM tests.sign_out();

  -- Tomorrow at 10 is taken: it's skipped.
  PERFORM tests.paid_booking(v_client, v_provider,
    jsonb_build_object('booking_date', (current_date + 1)::text, 'booking_time', '10:00'));
  PERFORM tests.sign_in(v_client);
  SELECT * INTO v_row FROM public.get_providers_availability(ARRAY[v_slug]);
  PERFORM tests.is(v_row.times_tomorrow, tests.at(1, '09:00', '11:00', '12:00'),
    'a booked start is skipped');
  PERFORM tests.sign_out();

  -- No hours at all: nothing to say.
  DELETE FROM public.provider_availability_windows WHERE provider_id = v_provider;
  PERFORM tests.sign_in(v_client);
  SELECT * INTO v_row FROM public.get_providers_availability(ARRAY[v_slug]);
  PERFORM tests.ok(v_row.times_today IS NULL AND v_row.times_tomorrow IS NULL AND v_row.times_this_week IS NULL,
    'no hours, no free times');
  PERFORM tests.sign_out();

  -- A provider who isn't live isn't returned at all.
  UPDATE public.providers SET has_gone_live = false WHERE id = v_provider;
  PERFORM tests.sign_in(v_client);
  PERFORM tests.is((SELECT count(*)::integer FROM public.get_providers_availability(ARRAY[v_slug])), 0,
    'only live providers come back');
  PERFORM tests.sign_out();

  PERFORM tests.is(has_function_privilege('anon', 'public.get_providers_availability(text[], text)', 'EXECUTE'), false,
    'signed-out callers still can''t run it');
  PERFORM tests.is(has_function_privilege('authenticated', 'public.get_providers_availability(text[], text)', 'EXECUTE'), true,
    'signed-in clients can');
END $$;

ROLLBACK;
