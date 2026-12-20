-- A provider moving a booking can offer a time outside their own working
-- hours, after the app asks "Offer it anyway?", and the client can accept it.
--
-- Adding a booking by hand and offering a waitlist slot already allow this
-- (20261124150000); a reschedule offer was refused with "outside the
-- provider's working hours".
--
-- 1. provider_offer_reschedule_outside_hours(): new. Sends the same offer as
--    the two functions the app already calls, with the hours check off
--    (working hours and a service's latest start). Clashes, blocked dates,
--    closed days, notice and the booking window are still checked. Those two
--    functions are unchanged, so an offer outside the hours is still refused
--    until the provider has said yes, and older app builds behave as before.
-- 2. confirm_reschedule_own_booking(): the booking is checked against the
--    hours again when the client accepts, so an offered time passes that
--    check. Only a date and time in the provider's open offer, for no longer
--    than the booking already is, and not on a day closed since. Only the
--    provider's own functions write the offer (the table is read-only to
--    everyone else), so the offer is the record of their yes. The website's
--    confirm_reschedule_as_client() calls this one.
--
-- A client still can't ask for a time outside the hours.
--
-- confirm_reschedule_own_booking is redefined FROM LIVE, per
-- supabase/MIGRATION_OWNER.md: a literal swapped in the live body, behind an
-- md5 guard read on 2026-12-20.

BEGIN;

-- ── 1. The provider's offer ────────────────────────────────────────────────

CREATE FUNCTION public.provider_offer_reschedule_outside_hours(
  p_booking_id uuid,
  p_slots jsonb,
  p_note text,
  p_cancel_if_declined boolean,
  p_answering_request boolean
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_provider_id uuid;
  v_length interval;
BEGIN
  SELECT b.provider_id,
         COALESCE(b.end_time, b.booking_time + INTERVAL '1 hour') - b.booking_time
    INTO v_provider_id, v_length
    FROM public.bookings b
    JOIN public.providers p ON p.id = b.provider_id
   WHERE b.id = p_booking_id AND p.user_id = auth.uid();
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Booking not found';
  END IF;

  -- The hours check is also what refuses a day closed as a one-off, and
  -- saying yes to a late time isn't a yes to working a day they closed.
  IF EXISTS (
    SELECT 1
      FROM jsonb_array_elements(p_slots) AS slot
      JOIN public.provider_availability_overrides o
        ON o.availability_date::text = slot->>'date'
     WHERE o.provider_id = v_provider_id AND o.is_closed
  ) THEN
    RAISE EXCEPTION 'Provider is unavailable on this date';
  END IF;

  -- A time of day wraps at midnight, which would save an end before the start.
  -- The working hours used to rule this out.
  IF EXISTS (
    SELECT 1
      FROM jsonb_array_elements(p_slots) AS slot,
           jsonb_array_elements_text(slot->'times') AS offered
     WHERE offered::time::interval + v_length >= INTERVAL '24 hours'
  ) THEN
    RAISE EXCEPTION 'An appointment can''t run past midnight. Offer an earlier time.';
  END IF;

  -- Transaction-local, the same switch provider_create_manual_booking() uses;
  -- only the bookings check reads it.
  PERFORM set_config('cerviced.bypass_working_hours', 'on', true);
  IF p_answering_request THEN
    PERFORM public.respond_to_reschedule_request_with_policy(p_booking_id, p_slots, p_note, p_cancel_if_declined);
  ELSE
    PERFORM public.provider_initiate_reschedule_with_note(p_booking_id, p_slots, p_cancel_if_declined, p_note);
  END IF;
  PERFORM set_config('cerviced.bypass_working_hours', 'off', true);
END;
$function$;

REVOKE ALL ON FUNCTION public.provider_offer_reschedule_outside_hours(uuid, jsonb, text, boolean, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.provider_offer_reschedule_outside_hours(uuid, jsonb, text, boolean, boolean) TO authenticated, service_role;

-- ── 2. The client accepting it ─────────────────────────────────────────────

-- Whether the provider's open offer on this booking includes this time.
-- Offered times arrive as 14:30, 14:30:00 or 2:30 PM; compared to the minute,
-- as confirm_reschedule_as_client() does.
CREATE FUNCTION public.reschedule_offer_covers(p_booking_id uuid, p_date date, p_time time, p_end_time time)
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_provider_id uuid;
  v_length interval;
  v_slots jsonb;
  v_time text;
BEGIN
  SELECT b.provider_id,
         COALESCE(b.end_time, b.booking_time + INTERVAL '1 hour') - b.booking_time,
         r.provider_available_slots
    INTO v_provider_id, v_length, v_slots
    FROM public.bookings b
    JOIN public.booking_reschedule_requests r ON r.booking_id = b.id
   WHERE b.id = p_booking_id AND r.status = 'provider_responded';
  IF NOT FOUND OR jsonb_typeof(v_slots) IS DISTINCT FROM 'array' THEN
    RETURN false;
  END IF;

  IF p_end_time IS NULL OR p_end_time <= p_time OR p_end_time - p_time > v_length THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1 FROM public.provider_availability_overrides
     WHERE provider_id = v_provider_id AND availability_date = p_date AND is_closed
  ) THEN
    RETURN false;
  END IF;

  FOR v_time IN
    SELECT offered
      FROM jsonb_array_elements(v_slots) AS slot,
           jsonb_array_elements_text(CASE WHEN jsonb_typeof(slot->'times') = 'array' THEN slot->'times' ELSE '[]'::jsonb END) AS offered
     WHERE slot->>'date' = p_date::text
  LOOP
    BEGIN
      IF date_trunc('minute', DATE '2000-01-01' + v_time::time) = date_trunc('minute', DATE '2000-01-01' + p_time) THEN
        RETURN true;
      END IF;
    EXCEPTION WHEN invalid_datetime_format OR datetime_field_overflow THEN
      NULL; -- a time that can't be read was never a real offer
    END;
  END LOOP;
  RETURN false;
END;
$function$;

REVOKE ALL ON FUNCTION public.reschedule_offer_covers(uuid, date, time, time) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reschedule_offer_covers(uuid, date, time, time) TO service_role;

DO $$
DECLARE
  v_fn regprocedure := 'public.confirm_reschedule_own_booking(uuid, date, time, time)'::regprocedure;
  v_def text := pg_get_functiondef(v_fn);
  v_move text := E'  UPDATE public.bookings\n     SET booking_date = p_new_date,';
  v_done text := E'  UPDATE public.booking_reschedule_requests\n     SET status = ''confirmed''';
BEGIN
  IF md5(v_def) <> 'a3e7ea490c629d730b10056b27df1a01' THEN
    RAISE EXCEPTION 'confirm_reschedule_own_booking changed live since this migration was written';
  END IF;
  IF array_length(string_to_array(v_def, v_move), 1) <> 2 OR array_length(string_to_array(v_def, v_done), 1) <> 2 THEN
    RAISE EXCEPTION 'confirm_reschedule_own_booking: the lines to change were not found exactly once';
  END IF;
  v_def := replace(v_def, v_move,
       E'  -- A time the provider offered is theirs to keep, inside their hours or not.\n'
    || E'  IF public.reschedule_offer_covers(p_booking_id, p_new_date, p_new_time, p_new_end_time) THEN\n'
    || E'    PERFORM set_config(''cerviced.bypass_working_hours'', ''on'', true);\n'
    || E'  END IF;\n\n' || v_move);
  v_def := replace(v_def, v_done,
       E'  PERFORM set_config(''cerviced.bypass_working_hours'', ''off'', true);\n\n' || v_done);
  EXECUTE v_def;
END $$;

NOTIFY pgrst, 'reload schema';

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261220170000', 'reschedule_outside_hours')
ON CONFLICT (version) DO NOTHING;

COMMIT;
