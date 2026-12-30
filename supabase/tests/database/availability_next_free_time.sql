-- get_providers_availability says when each provider is next free, for Home's
-- Available this week (owner, 2026-12-30), and still only for live providers.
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
  UPDATE public.providers SET auto_accept_bookings = true, has_gone_live = true WHERE id = v_provider;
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
  v_provider uuid := tests.nine_to_five();
  v_slug text := tests.slug_of(v_provider);
  v_row record;
BEGIN
  PERFORM tests.sign_in(v_client);
  SELECT * INTO v_row FROM public.get_providers_availability(ARRAY[v_slug]);
  PERFORM tests.is(v_row.next_tomorrow, (current_date + 1) + time '09:00',
    'next free tomorrow is the first start of the day');
  PERFORM tests.ok(v_row.next_this_week <= v_row.next_tomorrow,
    'next free this week is never later than tomorrow''s');
  PERFORM tests.ok(v_row.available_tomorrow, 'the flags still come back as before');
  PERFORM tests.sign_out();

  -- Tomorrow at 9 is taken: tomorrow's next free start moves to 10.
  PERFORM tests.paid_booking(v_client, v_provider,
    jsonb_build_object('booking_date', (current_date + 1)::text, 'booking_time', '09:00'));
  PERFORM tests.sign_in(v_client);
  SELECT * INTO v_row FROM public.get_providers_availability(ARRAY[v_slug]);
  PERFORM tests.is(v_row.next_tomorrow, (current_date + 1) + time '10:00',
    'a booked start is skipped');
  PERFORM tests.sign_out();

  -- No hours at all: nothing to say.
  DELETE FROM public.provider_availability_windows WHERE provider_id = v_provider;
  PERFORM tests.sign_in(v_client);
  SELECT * INTO v_row FROM public.get_providers_availability(ARRAY[v_slug]);
  PERFORM tests.ok(v_row.next_today IS NULL AND v_row.next_tomorrow IS NULL AND v_row.next_this_week IS NULL,
    'no hours, no next free time');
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
