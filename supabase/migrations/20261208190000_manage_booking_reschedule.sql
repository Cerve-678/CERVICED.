-- Moving a booking from the website's booking page (manage-booking), for
-- clients without the app.
--
-- 1. Three wrappers that run the app's own reschedule calls AS THE CLIENT,
--    the way cancel_own_booking_as_client already does for a cancel: the
--    edge function proves who the client is (the private link, or their
--    session), then the same rules apply as in the app, because it is the
--    same function underneath (cooldown, the provider's cap and notice, the
--    same-month rule, the late-cancel rule a late move keeps, holds, the
--    refund on a declined cancel-if-declined offer). Service role only.
--    Picking also checks the time was one of those offered, which the app's
--    own confirm doesn't.
--
-- 2. The client's reschedule notifications are emailed too
--    (send-booking-update-email), so someone without the app hears that the
--    provider has offered times, turned the request down, or let it lapse.
--    The trigger's type list gains the four reschedule types; the function
--    skips any row that isn't for the booking's client (the provider gets
--    'reschedule_request' rows of their own).

BEGIN;

-- ── 1. As the client ───────────────────────────────────────────────────────

CREATE OR REPLACE FUNCTION public.request_reschedule_as_client(
  p_booking_id uuid,
  p_user_id uuid,
  p_preferred_dates text[]
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_claims    text := current_setting('request.jwt.claims', true);
  v_claim_sub text := current_setting('request.jwt.claim.sub', true);
BEGIN
  IF p_booking_id IS NULL OR p_user_id IS NULL THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', p_user_id::text, true);
  PERFORM set_config('request.jwt.claims',
    jsonb_build_object('sub', p_user_id::text, 'role', 'authenticated')::text, true);

  -- Raises 'Booking not found' unless p_user_id is this booking's client.
  PERFORM public.request_reschedule_own_booking(p_booking_id, p_preferred_dates);

  PERFORM set_config('request.jwt.claim.sub', COALESCE(v_claim_sub, ''), true);
  PERFORM set_config('request.jwt.claims', COALESCE(v_claims, ''), true);
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_reschedule_as_client(
  p_booking_id uuid,
  p_user_id uuid,
  p_new_date date,
  p_new_time time,
  p_new_end_time time
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_claims    text := current_setting('request.jwt.claims', true);
  v_claim_sub text := current_setting('request.jwt.claim.sub', true);
  v_slots     jsonb;
  v_day       jsonb;
  v_time      text;
  v_offered   boolean := false;
BEGIN
  IF p_booking_id IS NULL OR p_user_id IS NULL OR p_new_date IS NULL OR p_new_time IS NULL THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  -- Only a time the provider offered. The app's own confirm takes any time;
  -- here it is checked against the offer as it stands, locked so a provider
  -- changing their offer at the same moment can't slip an old time through.
  -- Offered times arrive as 14:30, 14:30:00 or 2:30 PM; compared to the minute.
  SELECT r.provider_available_slots INTO v_slots
    FROM public.booking_reschedule_requests r
   WHERE r.booking_id = p_booking_id AND r.status = 'provider_responded'
     FOR UPDATE;
  IF jsonb_typeof(v_slots) = 'array' THEN
    FOR v_day IN SELECT value FROM jsonb_array_elements(v_slots) LOOP
      CONTINUE WHEN v_day->>'date' IS DISTINCT FROM p_new_date::text
                 OR jsonb_typeof(v_day->'times') IS DISTINCT FROM 'array';
      FOR v_time IN SELECT value FROM jsonb_array_elements_text(v_day->'times') LOOP
        BEGIN
          IF date_trunc('minute', DATE '2000-01-01' + v_time::time)
             = date_trunc('minute', DATE '2000-01-01' + p_new_time) THEN
            v_offered := true;
          END IF;
        EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
          NULL; -- a time that can't be read was never a real offer
        END;
      END LOOP;
    END LOOP;
  END IF;
  IF NOT v_offered THEN
    RAISE EXCEPTION 'That time isn''t one of the times offered. Pick one of them.';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', p_user_id::text, true);
  PERFORM set_config('request.jwt.claims',
    jsonb_build_object('sub', p_user_id::text, 'role', 'authenticated')::text, true);

  PERFORM public.confirm_reschedule_own_booking(p_booking_id, p_new_date, p_new_time, p_new_end_time);

  PERFORM set_config('request.jwt.claim.sub', COALESCE(v_claim_sub, ''), true);
  PERFORM set_config('request.jwt.claims', COALESCE(v_claims, ''), true);
END;
$$;

CREATE OR REPLACE FUNCTION public.decline_reschedule_offer_as_client(
  p_booking_id uuid,
  p_user_id uuid
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_claims    text := current_setting('request.jwt.claims', true);
  v_claim_sub text := current_setting('request.jwt.claim.sub', true);
BEGIN
  IF p_booking_id IS NULL OR p_user_id IS NULL THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', p_user_id::text, true);
  PERFORM set_config('request.jwt.claims',
    jsonb_build_object('sub', p_user_id::text, 'role', 'authenticated')::text, true);

  PERFORM public.decline_reschedule_offer(p_booking_id);

  PERFORM set_config('request.jwt.claim.sub', COALESCE(v_claim_sub, ''), true);
  PERFORM set_config('request.jwt.claims', COALESCE(v_claims, ''), true);
END;
$$;

REVOKE ALL ON FUNCTION public.request_reschedule_as_client(uuid, uuid, text[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.confirm_reschedule_as_client(uuid, uuid, date, time, time) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.decline_reschedule_offer_as_client(uuid, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_reschedule_as_client(uuid, uuid, text[]) TO service_role;
GRANT EXECUTE ON FUNCTION public.confirm_reschedule_as_client(uuid, uuid, date, time, time) TO service_role;
GRANT EXECUTE ON FUNCTION public.decline_reschedule_offer_as_client(uuid, uuid) TO service_role;

-- ── 2. Email the client's reschedule notifications ─────────────────────────

DROP TRIGGER IF EXISTS queue_booking_update_email_trigger ON public.notifications;
CREATE TRIGGER queue_booking_update_email_trigger
  AFTER INSERT ON public.notifications
  FOR EACH ROW
  WHEN (new.type = ANY (ARRAY[
    'address_released', 'booking_reminder', 'booking_cancelled', 'fee_charged',
    'payment_refunded', 'info_pack_received',
    'reschedule_request', 'reschedule_provider_response', 'reschedule_declined', 'reschedule_expired'
  ]::text[]))
  EXECUTE FUNCTION public.queue_booking_update_email();

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261208190000', 'manage_booking_reschedule')
ON CONFLICT (version) DO NOTHING;

COMMIT;
