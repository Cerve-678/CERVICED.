-- A time a provider offers a client themselves isn't refused by their own
-- booking window or minimum notice.
--
-- Both are rules for clients booking them. Adding a booking by hand already
-- lets the provider go past them once asked (bypass_scheduling_policy); a
-- reschedule offer didn't, so:
--
--   • A date past the window was refused when the provider pressed send, with
--     "Booking is outside this provider's booking window". The app now asks
--     "Offer it anyway?" instead, as it does for the hours, and the yes goes
--     through provider_offer_reschedule_outside_hours().
--   • A time the provider offered could fail the notice when the client
--     accepted it: notice set after the offer, a time overlapping the booking
--     itself (not held, so never checked), or simply the days passing between
--     offer and answer. The client's confirm now skips the window and notice
--     for a time in the provider's open offer.
--
-- 1. enforce_booking_bookability(): a new transaction-local switch,
--    cerviced.provider_offered_time, skips ONLY the booking window and the
--    minimum notice. Blocked dates, closed days, a closed schedule, the
--    provider's synced calendar, clashes and a time already passed still
--    apply. bypass_scheduling_policy is not reused: it skips all of those.
-- 2. provider_offer_reschedule_outside_hours(): the provider's yes. Sets the
--    new switch beside the hours one. Its name stays, as builds out there
--    call it; it is now the yes to any of their own diary rules it can pass.
-- 3. confirm_reschedule_own_booking(): sets the new switch where it already
--    sets the hours one, i.e. only for a date and time in the provider's open
--    offer (reschedule_offer_covers). The website's confirm_reschedule_as_client()
--    calls this one.
--
-- A client still can't book or ask for a time past the window or inside the
-- notice. Older builds send the ordinary offer and see the refusal as before.
--
-- All three redefined FROM LIVE, per supabase/MIGRATION_OWNER.md: literals
-- swapped in the live bodies, behind md5 guards read on 2026-12-22.

BEGIN;

DO $$
BEGIN
  IF (SELECT max(version) FROM supabase_migrations.schema_migrations) > '20261222120000' THEN
    RAISE EXCEPTION 'A newer migration is live: renumber this one above it';
  END IF;
END $$;

-- Replace each pair once, refusing if a line isn't there exactly once.
CREATE FUNCTION pg_temp.swap(p_def text, p_pairs text[]) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE
  i integer;
BEGIN
  FOR i IN 1 .. array_length(p_pairs, 1) BY 2 LOOP
    IF array_length(string_to_array(p_def, p_pairs[i]), 1) <> 2 THEN
      RAISE EXCEPTION 'Line to change not found exactly once: %', p_pairs[i];
    END IF;
    p_def := replace(p_def, p_pairs[i], p_pairs[i + 1]);
  END LOOP;
  RETURN p_def;
END $$;

-- ── 1. The bookings check ──────────────────────────────────────────────────

DO $$
DECLARE
  v_def text := pg_get_functiondef('public.enforce_booking_bookability()'::regprocedure);
BEGIN
  IF md5(v_def) <> 'aa3859c2b81f66c31f8ca1ab5a0651ac' THEN
    RAISE EXCEPTION 'enforce_booking_bookability changed live since this migration was written';
  END IF;
  EXECUTE pg_temp.swap(v_def, ARRAY[
    E'  v_bypass_policy BOOLEAN;\n',
    E'  v_bypass_policy BOOLEAN;\n  v_provider_offered BOOLEAN;\n',

    E'  v_bypass_policy := COALESCE(current_setting(''cerviced.bypass_scheduling_policy'', true), ''off'') = ''on'';\n',
    E'  v_bypass_policy := COALESCE(current_setting(''cerviced.bypass_scheduling_policy'', true), ''off'') = ''on'';\n'
    || E'\n'
    || E'  -- A time the provider offered a client themselves: their booking window\n'
    || E'  -- and minimum notice are rules for clients booking them, so neither\n'
    || E'  -- refuses it. Set only by provider_offer_reschedule_outside_hours() (their\n'
    || E'  -- yes) and confirm_reschedule_own_booking() (for a time in their open\n'
    || E'  -- offer); transaction-local. Everything else below still applies.\n'
    || E'  v_provider_offered := COALESCE(current_setting(''cerviced.provider_offered_time'', true), ''off'') = ''on'';\n',

    E'       AND NOT (v_emergency AND v_allow_window) THEN',
    E'       AND NOT (v_emergency AND v_allow_window)\n       AND NOT v_provider_offered THEN',

    E'       AND NOT (v_emergency AND v_allow_notice) THEN',
    E'       AND NOT (v_emergency AND v_allow_notice)\n       AND NOT v_provider_offered THEN'
  ]);
END $$;

-- ── 2. The provider's yes ──────────────────────────────────────────────────

DO $$
DECLARE
  v_def text := pg_get_functiondef('public.provider_offer_reschedule_outside_hours(uuid, jsonb, text, boolean, boolean)'::regprocedure);
BEGIN
  IF md5(v_def) <> '0bf9acee1927c14459c988e9454c2435' THEN
    RAISE EXCEPTION 'provider_offer_reschedule_outside_hours changed live since this migration was written';
  END IF;
  EXECUTE pg_temp.swap(v_def, ARRAY[
    E'  PERFORM set_config(''cerviced.bypass_working_hours'', ''on'', true);\n',
    E'  PERFORM set_config(''cerviced.bypass_working_hours'', ''on'', true);\n'
    || E'  -- Their booking window and minimum notice too (20261222120000).\n'
    || E'  PERFORM set_config(''cerviced.provider_offered_time'', ''on'', true);\n',

    E'  PERFORM set_config(''cerviced.bypass_working_hours'', ''off'', true);\n',
    E'  PERFORM set_config(''cerviced.bypass_working_hours'', ''off'', true);\n'
    || E'  PERFORM set_config(''cerviced.provider_offered_time'', ''off'', true);\n'
  ]);
END $$;

-- ── 3. The client accepting it ─────────────────────────────────────────────

DO $$
DECLARE
  v_def text := pg_get_functiondef('public.confirm_reschedule_own_booking(uuid, date, time, time)'::regprocedure);
BEGIN
  IF md5(v_def) <> 'c6bb6c3649f7c2058e4802e231da4d58' THEN
    RAISE EXCEPTION 'confirm_reschedule_own_booking changed live since this migration was written';
  END IF;
  EXECUTE pg_temp.swap(v_def, ARRAY[
    E'  -- A time the provider offered is theirs to keep, inside their hours or not.\n',
    E'  -- A time the provider offered is theirs to keep, inside their hours,\n'
    || E'  -- booking window and minimum notice or not.\n',

    E'    PERFORM set_config(''cerviced.bypass_working_hours'', ''on'', true);\n',
    E'    PERFORM set_config(''cerviced.bypass_working_hours'', ''on'', true);\n'
    || E'    PERFORM set_config(''cerviced.provider_offered_time'', ''on'', true);\n',

    E'  PERFORM set_config(''cerviced.bypass_working_hours'', ''off'', true);\n',
    E'  PERFORM set_config(''cerviced.bypass_working_hours'', ''off'', true);\n'
    || E'  PERFORM set_config(''cerviced.provider_offered_time'', ''off'', true);\n'
  ]);
END $$;

NOTIFY pgrst, 'reload schema';

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261222120000', 'provider_offers_past_window_and_notice')
ON CONFLICT (version) DO NOTHING;

COMMIT;
