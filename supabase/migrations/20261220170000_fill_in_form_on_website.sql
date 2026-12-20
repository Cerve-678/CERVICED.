-- Filling in a provider's form on the website, for a client without the app.
--
-- A form on a booking was only ever a notification in the app, so someone who
-- booked on the website never heard about it and had nowhere to fill it in.
--
-- 1. booking_intake_forms.emailed_at: send-booking-update-email claims a
--    booking's unsent forms with an UPDATE … WHERE emailed_at IS NULL, as it
--    does Info Packs. Forms that exist today count as emailed: nobody is
--    written to about an old one.
-- 2. booking_intake_forms.answers_consent_at: when the client ticked that the
--    provider may use their answers, health included (owner, 2026-12-20). The
--    database's clock, never the client's.
-- 3. submit_intake_form(): the app's way to send answers, and
--    submit_intake_form_as_client(): the same for the booking page, which
--    proves who the client is first (manage-booking; service role only). Both
--    check the answers against the form's own questions, need the tick, and
--    take a form once.
-- 4. Neither column can be set from the app's own session: clients and
--    providers can update these rows directly, and builds from before this
--    still send answers that way (so without a recorded tick).
-- 5. queue_booking_update_email_trigger gains intake_form_received.

BEGIN;

ALTER TABLE public.booking_intake_forms
  ADD COLUMN IF NOT EXISTS emailed_at timestamptz,
  ADD COLUMN IF NOT EXISTS answers_consent_at timestamptz;

COMMENT ON COLUMN public.booking_intake_forms.emailed_at IS
  'When send-booking-update-email claimed this form to email the client about it. Server only.';
COMMENT ON COLUMN public.booking_intake_forms.answers_consent_at IS
  'When the client ticked that the provider may use these answers, health included. NULL: sent from an app build that did not ask. Server only.';

UPDATE public.booking_intake_forms SET emailed_at = created_at WHERE emailed_at IS NULL;

-- SECURITY INVOKER on purpose: current_user is the caller's role for a direct
-- write, and the owner inside the SECURITY DEFINER functions below.
CREATE OR REPLACE FUNCTION public.keep_intake_form_server_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.emailed_at := NULL;
      NEW.answers_consent_at := NULL;
    ELSE
      NEW.emailed_at := OLD.emailed_at;
      NEW.answers_consent_at := OLD.answers_consent_at;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.keep_intake_form_server_columns() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS keep_intake_form_server_columns ON public.booking_intake_forms;
CREATE TRIGGER keep_intake_form_server_columns
  BEFORE INSERT OR UPDATE ON public.booking_intake_forms
  FOR EACH ROW EXECUTE FUNCTION public.keep_intake_form_server_columns();

-- The messages are written for the client: both callers show a P0001 as it is.
CREATE OR REPLACE FUNCTION public.save_intake_form_answers(
  p_form_id uuid,
  p_user_id uuid,
  p_answers jsonb,
  p_signature text,
  p_consent boolean
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_form      record;
  v_q         jsonb;
  v_answer    text;
  v_clean     jsonb := '{}'::jsonb;
  v_signature text := NULLIF(btrim(COALESCE(p_signature, '')), '');
BEGIN
  SELECT f.status, f.questions, f.requires_signature, b.status AS booking_status
    INTO v_form
    FROM public.booking_intake_forms f
    JOIN public.bookings b ON b.id = f.booking_id
   WHERE f.id = p_form_id AND f.client_user_id = p_user_id AND b.user_id = p_user_id
     FOR UPDATE OF f;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'We couldn''t find this form.';
  END IF;
  IF v_form.status <> 'pending' THEN
    RAISE EXCEPTION 'This form has already been sent.';
  END IF;
  IF v_form.booking_status NOT IN ('pending', 'confirmed', 'in_progress') THEN
    RAISE EXCEPTION 'This booking is no longer going ahead, so there''s no form to fill in.';
  END IF;
  IF p_consent IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'Tick the box under the questions to send your answers.';
  END IF;

  -- Only the form's own questions are kept; anything else sent is dropped.
  FOR v_q IN SELECT value FROM jsonb_array_elements(
    CASE WHEN jsonb_typeof(v_form.questions) = 'array' THEN v_form.questions ELSE '[]'::jsonb END)
  LOOP
    v_answer := NULLIF(btrim(COALESCE(p_answers ->> (v_q ->> 'id'), '')), '');
    IF v_answer IS NULL THEN
      IF COALESCE((v_q ->> 'required')::boolean, false) THEN
        RAISE EXCEPTION 'Please answer: "%"', v_q ->> 'label';
      END IF;
      CONTINUE;
    END IF;
    IF length(v_answer) > 2000 THEN
      RAISE EXCEPTION 'Please keep each answer under 2,000 characters.';
    END IF;
    IF (v_q ->> 'type' = 'yesno' AND v_answer NOT IN ('Yes', 'No'))
       OR (v_q ->> 'type' = 'policy' AND v_answer <> 'Acknowledged')
       OR (v_q ->> 'type' = 'choice' AND NOT EXISTS (
             SELECT 1 FROM jsonb_array_elements_text(
               CASE WHEN jsonb_typeof(v_q -> 'options') = 'array' THEN v_q -> 'options' ELSE '[]'::jsonb END) o
              WHERE btrim(o) = v_answer)) THEN
      RAISE EXCEPTION 'Please choose one of the answers for: "%"', v_q ->> 'label';
    END IF;
    v_clean := v_clean || jsonb_build_object(v_q ->> 'id', v_answer);
  END LOOP;

  IF v_form.requires_signature AND v_signature IS NULL THEN
    RAISE EXCEPTION 'Please type your full name to sign this form.';
  END IF;
  IF length(v_signature) > 200 THEN
    RAISE EXCEPTION 'Please keep your name under 200 characters.';
  END IF;

  UPDATE public.booking_intake_forms
     SET answers = v_clean,
         client_signature = CASE WHEN v_form.requires_signature THEN v_signature END,
         answers_consent_at = now(),
         status = 'completed',
         completed_at = now()
   WHERE id = p_form_id;
END;
$$;
REVOKE ALL ON FUNCTION public.save_intake_form_answers(uuid, uuid, jsonb, text, boolean) FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.submit_intake_form(
  p_form_id uuid, p_answers jsonb, p_signature text, p_consent boolean
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Please sign in to send your form.';
  END IF;
  PERFORM public.save_intake_form_answers(p_form_id, auth.uid(), p_answers, p_signature, p_consent);
END;
$$;
REVOKE ALL ON FUNCTION public.submit_intake_form(uuid, jsonb, text, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.submit_intake_form(uuid, jsonb, text, boolean) TO authenticated;

CREATE OR REPLACE FUNCTION public.submit_intake_form_as_client(
  p_booking_id uuid, p_user_id uuid, p_form_id uuid, p_answers jsonb, p_signature text, p_consent boolean
) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  -- The link opens one booking, so only that booking's forms.
  IF NOT EXISTS (SELECT 1 FROM public.booking_intake_forms
                  WHERE id = p_form_id AND booking_id = p_booking_id) THEN
    RAISE EXCEPTION 'We couldn''t find this form.';
  END IF;
  PERFORM public.save_intake_form_answers(p_form_id, p_user_id, p_answers, p_signature, p_consent);
END;
$$;
REVOKE ALL ON FUNCTION public.submit_intake_form_as_client(uuid, uuid, uuid, jsonb, text, boolean) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.submit_intake_form_as_client(uuid, uuid, uuid, jsonb, text, boolean) TO service_role;

DO $$
BEGIN
  IF (SELECT pg_get_triggerdef(oid) FROM pg_trigger WHERE tgname = 'queue_booking_update_email_trigger')
     NOT LIKE '%''reschedule_expired''::text, ''reschedule_confirmed''::text]%' THEN
    RAISE EXCEPTION 'queue_booking_update_email_trigger changed live since this was written. Re-read its types.';
  END IF;
END $$;
DROP TRIGGER queue_booking_update_email_trigger ON public.notifications;
CREATE TRIGGER queue_booking_update_email_trigger
  AFTER INSERT ON public.notifications
  FOR EACH ROW
  WHEN (new.type = ANY (ARRAY[
    'address_released', 'booking_reminder', 'booking_cancelled', 'fee_charged',
    'payment_refunded', 'info_pack_received', 'intake_form_received',
    'reschedule_request', 'reschedule_provider_response', 'reschedule_declined', 'reschedule_expired',
    'reschedule_confirmed'
  ]::text[]))
  EXECUTE FUNCTION public.queue_booking_update_email();

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261220170000', 'fill_in_form_on_website')
ON CONFLICT (version) DO NOTHING;

COMMIT;
