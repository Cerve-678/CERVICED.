-- Cancel a booking from the website's booking page, as its client
-- (user decision 2026-12-01: a private "Manage booking" link in the emails).
--
-- The manage-booking edge function proves who's asking (the link's key, or the
-- signed-in client) and then calls this with the booking's own client. It runs
-- the app's cancel_own_booking() AS THAT CLIENT: auth.uid() is the client for
-- the length of the call, so everything downstream reads it exactly as a
-- cancel from the app —
--   • cancel_own_booking's ownership check, status guard and late-cancel record;
--   • stamp_booking_cancellation sets cancelled_by = 'client' (run as the
--     service role it would say 'system', and apply-cancellation-refund would
--     never apply the provider's cancellation policy);
--   • handle_booking_status_change notifies the provider, not the client.
-- Then it queues apply-cancellation-refund, the call the app makes after a
-- cancel, the same way process_unsent_refunds does (pg_net sends it once this
-- transaction commits). That job retries it every 10 minutes if it fails.
--
-- Callable by the service role only.

BEGIN;

DO $$
BEGIN
  IF md5(pg_get_functiondef('public.cancel_own_booking(uuid)'::regprocedure)) <> '470da6b52cdd9e3e04f621eb9a6c0652' THEN
    RAISE EXCEPTION 'cancel_own_booking changed since this was written; re-check that running it as the client is still right';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.cancel_own_booking_as_client(p_booking_id uuid, p_user_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_claims     text := current_setting('request.jwt.claims', true);
  v_claim_sub  text := current_setting('request.jwt.claim.sub', true);
  v_key        text;
BEGIN
  IF p_booking_id IS NULL OR p_user_id IS NULL THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  -- auth.uid() reads request.jwt.claim.sub, then request.jwt.claims ->> 'sub'.
  PERFORM set_config('request.jwt.claim.sub', p_user_id::text, true);
  PERFORM set_config('request.jwt.claims',
    jsonb_build_object('sub', p_user_id::text, 'role', 'authenticated')::text, true);

  -- Raises 'Booking not found' unless p_user_id is this booking's client.
  PERFORM public.cancel_own_booking(p_booking_id);

  PERFORM set_config('request.jwt.claim.sub', COALESCE(v_claim_sub, ''), true);
  PERFORM set_config('request.jwt.claims', COALESCE(v_claims, ''), true);

  -- The money half. Without the key the retry job sends it later.
  SELECT decrypted_secret INTO v_key FROM vault.decrypted_secrets WHERE name = 'service_role_key' LIMIT 1;
  IF v_key IS NOT NULL AND v_key <> '' AND v_key NOT LIKE '<%' THEN
    PERFORM net.http_post(
      url     := 'https://ztrfpfvvejzaysrelmfm.supabase.co/functions/v1/apply-cancellation-refund',
      headers := jsonb_build_object('Content-Type', 'application/json', 'Authorization', 'Bearer ' || v_key),
      body    := jsonb_build_object('bookingId', p_booking_id),
      timeout_milliseconds := 30000
    );
  END IF;
END;
$function$;

COMMENT ON FUNCTION public.cancel_own_booking_as_client(uuid, uuid) IS
  'manage-booking only: cancel_own_booking() run as the booking''s client, then the refund queued. Service role only.';

REVOKE ALL ON FUNCTION public.cancel_own_booking_as_client(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.cancel_own_booking_as_client(uuid, uuid) TO service_role;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261201200000', 'cancel_own_booking_as_client')
ON CONFLICT (version) DO NOTHING;

COMMIT;
