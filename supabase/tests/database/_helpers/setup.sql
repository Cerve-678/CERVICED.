-- Shared setup for supabase/tests/database/*.sql. Each test file starts with
--   BEGIN;
--   \ir _helpers/setup.sql
-- and ends with ROLLBACK, so the schema `tests`, its helpers and every row the
-- test made disappear with the transaction. Nothing here can outlive a run.
--
-- Assertions raise on failure, so psql's ON_ERROR_STOP ends the run at the
-- first one that doesn't hold, naming it.

CREATE SCHEMA tests;
GRANT USAGE ON SCHEMA tests TO anon, authenticated, service_role;

-- ── Assertions ──────────────────────────────────────────────────────────────

CREATE FUNCTION tests.ok(condition boolean, label text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF condition IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'not ok - %', label;
  END IF;
  RAISE NOTICE 'ok - %', label;
END $$;

CREATE FUNCTION tests.is(actual anyelement, expected anyelement, label text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF actual IS DISTINCT FROM expected THEN
    RAISE EXCEPTION 'not ok - % (got %, expected %)', label, actual, expected;
  END IF;
  RAISE NOTICE 'ok - %', label;
END $$;

-- The statement must fail, with a message containing `expected`.
CREATE FUNCTION tests.refuses(statement text, expected text, label text) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE
  v_message text;
BEGIN
  BEGIN
    EXECUTE statement;
  EXCEPTION WHEN OTHERS THEN
    v_message := SQLERRM;
  END;
  IF v_message IS NULL THEN
    RAISE EXCEPTION 'not ok - % (it was allowed)', label;
  END IF;
  IF strpos(v_message, expected) = 0 THEN
    RAISE EXCEPTION 'not ok - % (refused with "%", expected "%")', label, v_message, expected;
  END IF;
  RAISE NOTICE 'ok - %', label;
END $$;

-- ── Who is asking ───────────────────────────────────────────────────────────
-- What PostgREST does for a signed-in request: the authenticated role, with
-- the user's id where auth.uid() reads it. Transaction-local.

CREATE FUNCTION tests.sign_in(p_user_id uuid) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claims',
    jsonb_build_object('sub', p_user_id, 'role', 'authenticated')::text, true);
  PERFORM set_config('request.jwt.claim.sub', p_user_id::text, true);
  PERFORM set_config('role', 'authenticated', true);
END $$;

-- Back to the test runner's own role (the tables' owner), for set-up and for
-- reading what a function wrote.
CREATE FUNCTION tests.sign_out() RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('role', 'none', true);
  PERFORM set_config('request.jwt.claims', '', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
END $$;

-- ── People and places ───────────────────────────────────────────────────────

-- users.role must be 'user' or 'provider': its column default, 'client', fails
-- its own check (live too, 2026-12-08), so every sign-up has to name a role.
CREATE FUNCTION tests.make_user(p_name text, p_role text DEFAULT 'user') RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE
  v_id uuid := gen_random_uuid();
  v_email text := lower(replace(p_name, ' ', '.')) || '.' || left(v_id::text, 8) || '@test.invalid';
BEGIN
  INSERT INTO auth.users (id, email, aud, role) VALUES (v_id, v_email, 'authenticated', 'authenticated');
  INSERT INTO public.users (id, email, name, phone, role) VALUES (v_id, v_email, p_name, '07700900123', p_role);
  RETURN v_id;
END $$;

-- A live provider, open every day 00:00–23:59, with one £34.30, 60-minute
-- service and a private street address. `p_policies` is booking_policies.
-- They answer requests (auto_accept_bookings off; the column defaults to on),
-- so a paid booking is 'pending' until they accept.
CREATE FUNCTION tests.make_provider(
  p_policies jsonb DEFAULT '{}'::jsonb,
  p_release_policy text DEFAULT 'on_confirmation',
  p_business_type text DEFAULT 'studio'
) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE
  v_owner uuid := tests.make_user('Test Provider', 'provider');
  v_id uuid := gen_random_uuid();
BEGIN
  INSERT INTO public.providers (
    id, user_id, is_claimed, slug, display_name, service_category, service_categories,
    has_gone_live, is_active, business_type, address_release_policy, booking_policies,
    location_text, min_booking_notice_hrs, stripe_account_id, auto_accept_bookings
  ) VALUES (
    v_id, v_owner, true, 'test-' || left(v_id::text, 8), 'Test Studio', 'NAILS', ARRAY['NAILS'],
    true, true, p_business_type, p_release_policy, p_policies,
    'Shoreditch', 0, 'acct_test_' || left(v_id::text, 8), false
  );
  INSERT INTO public.provider_private_details (provider_id, full_address, how_to_get_there)
  VALUES (v_id, '12 Private Street, London', 'Ring the top bell');
  INSERT INTO public.provider_availability_windows (provider_id, day_of_week, start_time, end_time)
  SELECT v_id, d, '00:00', '23:59' FROM generate_series(0, 6) AS d;
  INSERT INTO public.services (provider_id, category_name, name, price, duration_minutes, is_active)
  VALUES (v_id, 'Nails', 'Gel Manicure', 34.30, 60, true);
  -- Adding a service re-checks go-live readiness (logo, coordinates, policy
  -- keys…) and switches this bare fixture off; these tests are about what
  -- happens once a provider IS live, so say so last.
  UPDATE public.providers SET has_gone_live = true WHERE id = v_id;
  RETURN v_id;
END $$;

-- Fixture lookups read as the tables' owner (SECURITY DEFINER), so they give
-- the same answer whoever is signed in when a test builds its request.
CREATE FUNCTION tests.service_of(p_provider_id uuid) RETURNS uuid
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$
  SELECT id FROM public.services WHERE provider_id = p_provider_id ORDER BY created_at LIMIT 1
$$;

-- One prepare_checkout item for that service, a week from today at 10:00,
-- with the boxes the Confirm & Pay sheet ticks. `p_extra` overrides keys.
CREATE FUNCTION tests.item(p_provider_id uuid, p_extra jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
LANGUAGE sql AS $$
  SELECT jsonb_build_object(
    'provider_id', p_provider_id,
    'service_id', tests.service_of(p_provider_id),
    'booking_date', (current_date + 7)::text,
    'booking_time', '10:00',
    'policy_accepted', true,
    'safety_ack', true
  ) || p_extra
$$;

-- A booking paid for the way the app does it: prepare_checkout as the client,
-- then finalize_checkout as the Stripe edge function would (service role).
-- Returns the booking's id; it is 'pending', or 'confirmed' for auto-accept.
CREATE FUNCTION tests.paid_booking(p_client uuid, p_provider uuid, p_extra jsonb DEFAULT '{}'::jsonb) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE
  v_batch uuid;
  v_booking uuid;
  v_intent text := 'pi_test_' || left(gen_random_uuid()::text, 8);
BEGIN
  PERFORM tests.sign_in(p_client);
  SELECT c.checkout_batch_id INTO v_batch
    FROM public.prepare_checkout(jsonb_build_array(tests.item(p_provider, p_extra))) c;
  PERFORM tests.sign_out();
  UPDATE public.checkout_batches SET payment_intent_id = v_intent WHERE id = v_batch;
  PERFORM set_config('role', 'service_role', true);
  SELECT f.booking_id INTO v_booking FROM public.finalize_checkout(v_batch, v_intent) f;
  PERFORM tests.sign_out();
  RETURN v_booking;
END $$;

CREATE FUNCTION tests.provider_user(p_provider_id uuid) RETURNS uuid
LANGUAGE sql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp AS $$ SELECT user_id FROM public.providers WHERE id = p_provider_id $$;

GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA tests TO anon, authenticated, service_role;
