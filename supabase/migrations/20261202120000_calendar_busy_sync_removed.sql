-- 20261202120000_calendar_busy_sync_removed.sql
-- Calendar busy-time sync is removed (owner, 2026-12-02: "remove this for
-- now", for everyone). Busy times from a provider's phone calendar no longer
-- block clients. Calendar Sync now only puts CERVICED bookings INTO the
-- provider's calendar, which is all on the phone and needs nothing here.
--
--  * Every synced busy time is cleared (138 rows across 17 providers, 11 of
--    them live, when this was written), and the sync status with them.
--  * sync_my_calendar_busy_blocks keeps its signature, because app builds
--    already on phones still call it from Home: it now clears the caller's
--    rows and stores nothing, so those builds can't put busy times back.
--  * The table, get_provider_busy_spans and enforce_booking_bookability are
--    left as they are; with no rows they block nothing. Bringing the feature
--    back is a new migration restoring the 20261113150000 body.
--
-- Redefined from live behind an md5 guard.
BEGIN;

DO $$
DECLARE v_md5 text;
BEGIN
  SELECT md5(pg_get_functiondef('public.sync_my_calendar_busy_blocks(date, date, jsonb)'::regprocedure)) INTO v_md5;
  IF v_md5 IS DISTINCT FROM '81402aa30bea9e7f558d25e19e00bca5' THEN
    RAISE EXCEPTION 'sync_my_calendar_busy_blocks changed live (md5 %), re-read it first', v_md5;
  END IF;
END $$;

DELETE FROM public.provider_calendar_busy_blocks;
DELETE FROM public.provider_calendar_sync;

CREATE OR REPLACE FUNCTION public.sync_my_calendar_busy_blocks(p_from date, p_to date, p_blocks jsonb)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_provider uuid;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Please sign in again';
  END IF;
  v_provider := public.my_calendar_sync_provider_id();
  IF v_provider IS NULL THEN
    RAISE EXCEPTION 'Only a business account can sync a calendar';
  END IF;
  -- Busy-time sync is removed (20261202120000). Older app builds still call
  -- this: whatever they send, nothing is stored and nothing is blocked.
  DELETE FROM public.provider_calendar_busy_blocks WHERE provider_id = v_provider;
  DELETE FROM public.provider_calendar_sync WHERE provider_id = v_provider;
  RETURN jsonb_build_object('provider_id', v_provider, 'block_count', 0);
END;
$function$;
REVOKE ALL ON FUNCTION public.sync_my_calendar_busy_blocks(date, date, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.sync_my_calendar_busy_blocks(date, date, jsonb) TO authenticated;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261202120000', 'calendar_busy_sync_removed')
ON CONFLICT (version) DO NOTHING;

COMMIT;
