-- A booking the provider put in themselves (Add booking), as opposed to one
-- the client booked and paid for. The confirmation email reads it: such a
-- booking was never paid through the app, so it says the price is due at the
-- appointment, and that the provider booked them in rather than "you booked".
--
-- Set only by provider_create_manual_booking, the one route that makes one.
-- Existing rows stay false: every past manual booking is long completed and
-- its email long sent.
--
-- The function is changed in place from its live definition, guarded by the
-- md5 of its body (prosrc, which is stored verbatim, so the guard holds on
-- the CI harness's Postgres too), so a newer version applied meanwhile is
-- refused rather than silently overwritten (MIGRATION_OWNER.md rule 3).

BEGIN;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS added_by_provider boolean NOT NULL DEFAULT false;

COMMENT ON COLUMN public.bookings.added_by_provider IS
  'True when the provider added this booking themselves (provider_create_manual_booking). Never paid through the app. Read by send-booking-confirmation.';

DO $migration$
DECLARE
  v_oid oid;
  v_def text;
  v_old_cols constant text := 'safety_ack_required, safety_ack_at
  ) VALUES (';
  v_new_cols constant text := 'safety_ack_required, safety_ack_at, added_by_provider
  ) VALUES (';
  v_old_vals constant text := 'v_safety_required, CASE WHEN v_safety_required THEN now() ELSE NULL END
  ) RETURNING id INTO v_booking_id;';
  v_new_vals constant text := 'v_safety_required, CASE WHEN v_safety_required THEN now() ELSE NULL END, TRUE
  ) RETURNING id INTO v_booking_id;';
BEGIN
  SELECT p.oid INTO v_oid
    FROM pg_proc p
   WHERE p.proname = 'provider_create_manual_booking'
     AND p.pronamespace = 'public'::regnamespace;
  IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = v_oid) <> 'aec80e435e2a1bc4ce8de83f13dc8c60' THEN
    RAISE EXCEPTION 'provider_create_manual_booking changed live since this migration was written; redo it from the live definition';
  END IF;
  v_def := pg_get_functiondef(v_oid);
  IF position(v_old_cols in v_def) = 0 OR position(v_old_vals in v_def) = 0 THEN
    RAISE EXCEPTION 'provider_create_manual_booking insert not found as expected';
  END IF;

  EXECUTE replace(replace(v_def, v_old_cols, v_new_cols), v_old_vals, v_new_vals);
END;
$migration$;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261208210000', 'bookings_added_by_provider')
ON CONFLICT (version) DO NOTHING;

COMMIT;
