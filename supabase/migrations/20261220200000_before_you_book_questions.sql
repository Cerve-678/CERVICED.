-- Before-you-book questions (owner, 2026-12-20).
--
-- A provider can set a saved form to "Before they book". Its questions decide
-- whether the treatment can go ahead at all ("Are you pregnant?"), so the
-- client answers them in the booking sheet, before paying. Each answer to a
-- yes/no or choice question can carry a rule the provider sets:
--
--   rules: { "<answer>": { "then": "stop", "reason": "<optional, the provider's words>" }
--                      | { "then": "ask",  "followUp": <one question, same shape> } }
--
-- An answer with no rule is fine. "stop" means the client can't book this
-- service: the app says so and nothing is held or paid. Everything else a
-- provider wants to know still goes out after booking, as it did.
--
--   1. provider_form_library.ask_before_booking (never also auto_send/terms).
--   2. booking_intake_forms.asked_before_booking: a booking can carry the
--      answers given before booking AND still get the after-booking form.
--   3. get_before_booking_forms(): the narrow window a client (or the website,
--      signed out) gets onto those forms, live providers only.
--      provider_form_library itself stays owner-only, as for get_provider_terms.
--   4. save_before_booking_answers(): called straight after prepare_checkout,
--      before any payment. Re-reads the provider's live questions and rules,
--      needs the client's tick, and writes the answers onto the held bookings.
--      A hold that lapses is deleted, and its answers with it (FK cascade).
--   5. keep_intake_form_server_columns() + keep_before_booking_answers():
--      those answers can't be changed or deleted afterwards from the app's
--      own session.
--   6. The triggers that send the after-booking form and the To Do message
--      ignore before-booking answers.
--
-- Functions are redefined from their live bodies; the md5 guard stops this from
-- overwriting a newer one.

BEGIN;

DO $$
BEGIN
  IF md5(pg_get_functiondef('public.apply_hold_claimed_side_effects()'::regprocedure)) <> 'ee00fd95135340b5775d61bfa7a1460b'
  OR md5(pg_get_functiondef('public.handle_auto_send_intake_form()'::regprocedure))   <> '810ccd08dacdcae03e09b829b6db83d5'
  OR md5(pg_get_functiondef('public.handle_booking_todo_notification()'::regprocedure)) <> '5dc650e3e63eae552ccab3434e645d84'
  OR md5(pg_get_functiondef('public.keep_intake_form_server_columns()'::regprocedure)) <> '3e279e146075dcc4be93baf088d8ff4c'
  THEN
    RAISE EXCEPTION 'A form trigger changed live since this migration was written; redefine from live.';
  END IF;
END $$;

-- 1 + 2 ───────────────────────────────────────────────────────────────────────
ALTER TABLE public.provider_form_library
  ADD COLUMN IF NOT EXISTS ask_before_booking boolean NOT NULL DEFAULT false;
ALTER TABLE public.provider_form_library
  DROP CONSTRAINT IF EXISTS provider_form_library_before_booking_alone;
ALTER TABLE public.provider_form_library
  ADD CONSTRAINT provider_form_library_before_booking_alone
  CHECK (NOT (ask_before_booking AND (auto_send OR is_terms)));
COMMENT ON COLUMN public.provider_form_library.ask_before_booking IS
  'Asked in the booking sheet before the client pays. Its answers can stop the booking (questions[].rules). Never also auto_send or is_terms.';

ALTER TABLE public.booking_intake_forms
  ADD COLUMN IF NOT EXISTS asked_before_booking boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.booking_intake_forms.asked_before_booking IS
  'Answered in the booking sheet before paying (save_before_booking_answers), not sent after booking. Server only.';

-- 3 ───────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_before_booking_forms(p_provider_ids uuid[])
RETURNS TABLE (id uuid, provider_id uuid, title text, questions jsonb, service_names text[])
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT f.id, f.provider_id, f.title, f.questions, COALESCE(f.service_names, '{}')
    FROM public.provider_form_library f
    JOIN public.providers p ON p.id = f.provider_id
   WHERE f.provider_id = ANY(p_provider_ids[1:50])
     AND f.ask_before_booking
     AND p.has_gone_live = true
     AND p.is_active = true
   ORDER BY f.provider_id, f.created_at
   LIMIT 200;
$$;
REVOKE ALL ON FUNCTION public.get_before_booking_forms(uuid[]) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_before_booking_forms(uuid[]) TO anon, authenticated;

-- 4 ───────────────────────────────────────────────────────────────────────────
-- Reads one form's answers against its questions. `problem` is NULL when they
-- can go, 'missing' when a question that is showing has no valid answer, 'stop'
-- when an answer means the booking can't go ahead. `clean` keeps only answers
-- to questions that were showing, so an answer under a follow-up the client
-- backed out of is never stored. Mirrors features/intake-forms/answerRules.ts.
CREATE OR REPLACE FUNCTION public.read_before_booking_answers(
  p_questions jsonb, p_answers jsonb, p_depth integer DEFAULT 0,
  OUT problem text, OUT clean jsonb)
LANGUAGE plpgsql IMMUTABLE
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  q        jsonb;
  v_answer text;
  v_rule   jsonb;
  v_inner  record;
BEGIN
  clean := '{}'::jsonb;
  -- The form editor makes follow-ups two deep at most.
  IF p_depth > 2 OR jsonb_typeof(p_questions) IS DISTINCT FROM 'array' THEN
    RETURN;
  END IF;
  FOR q IN SELECT value FROM jsonb_array_elements(p_questions) LOOP
    v_answer := NULLIF(btrim(COALESCE(p_answers ->> (q ->> 'id'), '')), '');
    IF v_answer IS NULL THEN
      IF COALESCE((q ->> 'required')::boolean, false) THEN problem := 'missing'; RETURN; END IF;
      CONTINUE;
    END IF;
    IF length(v_answer) > 2000
       OR (q ->> 'type' = 'yesno' AND v_answer NOT IN ('Yes', 'No'))
       OR (q ->> 'type' = 'policy' AND v_answer <> 'Acknowledged')
       OR (q ->> 'type' = 'choice' AND NOT EXISTS (
             SELECT 1 FROM jsonb_array_elements_text(
               CASE WHEN jsonb_typeof(q -> 'options') = 'array' THEN q -> 'options' ELSE '[]'::jsonb END) o
              WHERE btrim(o) = v_answer)) THEN
      problem := 'missing';
      RETURN;
    END IF;
    clean := clean || jsonb_build_object(q ->> 'id', v_answer);
    IF q ->> 'type' IN ('yesno', 'choice') THEN
      v_rule := q -> 'rules' -> v_answer;
      IF v_rule ->> 'then' = 'stop' THEN problem := 'stop'; RETURN; END IF;
      IF v_rule ->> 'then' = 'ask' AND jsonb_typeof(v_rule -> 'followUp') = 'object' THEN
        SELECT * INTO v_inner FROM public.read_before_booking_answers(
          jsonb_build_array(v_rule -> 'followUp'), p_answers, p_depth + 1);
        IF v_inner.problem IS NOT NULL THEN problem := v_inner.problem; RETURN; END IF;
        clean := clean || v_inner.clean;
      END IF;
    END IF;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.read_before_booking_answers(jsonb, jsonb, integer) FROM PUBLIC, anon, authenticated;

-- p_answers: [{ "service_id", "booking_date", "booking_time",
--               "forms": { "<form id>": { "<question id>": "<answer>" } } }, …]
-- one entry per booking, named as prepare_checkout was sent it. The messages
-- are written for the client: the app shows a P0001 as it is.
CREATE OR REPLACE FUNCTION public.save_before_booking_answers(
  p_checkout_batch_id uuid, p_answers jsonb, p_consent boolean)
RETURNS void
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_uid     uuid := auth.uid();
  v_booking record;
  v_form    record;
  v_forms   jsonb;
  v_read    record;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Please sign in to book.';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.checkout_batches b
     WHERE b.id = p_checkout_batch_id AND b.user_id = v_uid AND b.status = 'prepared'
  ) THEN
    RAISE EXCEPTION 'This checkout has ended. Please try again.';
  END IF;

  FOR v_booking IN
    SELECT bk.id, bk.provider_id, bk.service_id, bk.booking_date, bk.booking_time, bk.service_name_snapshot
      FROM public.checkout_batch_items i
      JOIN public.bookings bk ON bk.id = i.booking_id
     WHERE i.checkout_batch_id = p_checkout_batch_id
       AND bk.user_id = v_uid
       AND bk.status = 'on_hold'
  LOOP
    v_forms := NULL;
    SELECT e -> 'forms' INTO v_forms
      FROM jsonb_array_elements(
        CASE WHEN jsonb_typeof(p_answers) = 'array' THEN p_answers ELSE '[]'::jsonb END) e
     WHERE e ->> 'service_id' = v_booking.service_id::text
       AND (e ->> 'booking_date')::date = v_booking.booking_date
       AND (e ->> 'booking_time')::time = v_booking.booking_time
     LIMIT 1;

    -- A second try on the same held row replaces the first one's answers.
    DELETE FROM public.booking_intake_forms
     WHERE booking_id = v_booking.id AND asked_before_booking;

    FOR v_form IN
      SELECT f.id, f.title, f.questions
        FROM public.provider_form_library f
       WHERE f.provider_id = v_booking.provider_id
         AND f.ask_before_booking
         AND (cardinality(COALESCE(f.service_names, '{}')) = 0
              OR v_booking.service_name_snapshot = ANY(f.service_names))
       ORDER BY f.created_at
    LOOP
      SELECT * INTO v_read
        FROM public.read_before_booking_answers(v_form.questions, v_forms -> v_form.id::text);
      IF v_read.problem = 'stop' THEN
        RAISE EXCEPTION 'You can''t book % with the answers you gave.', v_booking.service_name_snapshot;
      ELSIF v_read.problem IS NOT NULL THEN
        RAISE EXCEPTION 'The questions for % have changed. Please answer them again before you pay.', v_booking.service_name_snapshot;
      END IF;
      IF p_consent IS DISTINCT FROM true THEN
        RAISE EXCEPTION 'Tick the box under the questions before you pay.';
      END IF;
      INSERT INTO public.booking_intake_forms
        (booking_id, provider_id, client_user_id, library_form_id, title, questions,
         answers, status, completed_at, due_at, answers_consent_at, asked_before_booking)
      VALUES
        (v_booking.id, v_booking.provider_id, v_uid, v_form.id, v_form.title, v_form.questions,
         v_read.clean, 'completed', now(), now(), now(), true);
    END LOOP;
  END LOOP;
END;
$$;
REVOKE ALL ON FUNCTION public.save_before_booking_answers(uuid, jsonb, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.save_before_booking_answers(uuid, jsonb, boolean) TO authenticated;

-- 5 ───────────────────────────────────────────────────────────────────────────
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
      NEW.asked_before_booking := false;
    ELSIF OLD.asked_before_booking THEN
      -- The booking was taken on these answers: nothing about them moves.
      RETURN OLD;
    ELSE
      NEW.emailed_at := OLD.emailed_at;
      NEW.answers_consent_at := OLD.answers_consent_at;
      NEW.asked_before_booking := false;
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Nor deleted: the provider's own RLS policy on booking_intake_forms covers
-- every command, DELETE included. A held booking that lapses still takes its
-- answers with it (that delete runs as the server, not the app).
CREATE OR REPLACE FUNCTION public.keep_before_booking_answers()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') AND OLD.asked_before_booking THEN
    RAISE EXCEPTION 'The answers a booking was taken on can''t be deleted.';
  END IF;
  RETURN OLD;
END;
$$;
REVOKE ALL ON FUNCTION public.keep_before_booking_answers() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS keep_before_booking_answers ON public.booking_intake_forms;
CREATE TRIGGER keep_before_booking_answers
  BEFORE DELETE ON public.booking_intake_forms
  FOR EACH ROW EXECUTE FUNCTION public.keep_before_booking_answers();

-- 6 ───────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.apply_hold_claimed_side_effects()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_provider  RECORD;
  v_form      RECORD;
  v_has_form  BOOLEAN;
  v_has_packs BOOLEAN;
  v_type      TEXT;
  v_msg       TEXT;
BEGIN
  -- Only a hold that became real. A hold that expired or was declined goes
  -- on_hold -> cancelled and must stay silent: that client is being told the
  -- slot is gone, not handed paperwork for it.
  IF NOT (OLD.status = 'on_hold' AND NEW.status NOT IN ('on_hold', 'cancelled', 'no_show')) THEN
    RETURN NEW;
  END IF;

  SELECT id, user_id, display_name INTO v_provider
    FROM public.providers WHERE id = NEW.provider_id;
  IF NOT FOUND THEN RETURN NEW; END IF;

  -- (a) info packs
  INSERT INTO public.booking_info_packs
    (booking_id, info_pack_id, provider_id, client_user_id, title, service, content)
  SELECT NEW.id, ip.id, v_provider.id, NEW.user_id, ip.title, NEW.service_name_snapshot, ip.content
    FROM public.info_packs ip
   WHERE ip.provider_id IN (v_provider.id, v_provider.user_id)
     AND (NEW.service_name_snapshot = ANY(ip.service_names) OR cardinality(ip.service_names) = 0)
  ON CONFLICT (booking_id, info_pack_id) DO NOTHING;

  -- (b) auto-send intake form. Answers given before booking
  -- (asked_before_booking) are not the after-booking form and don't stop it.
  SELECT * INTO v_form FROM public.provider_form_library f
   WHERE f.provider_id = NEW.provider_id AND f.auto_send = TRUE
     AND (cardinality(f.service_names) = 0 OR NEW.service_name_snapshot = ANY(f.service_names))
   ORDER BY f.created_at DESC LIMIT 1;
  IF FOUND AND NOT EXISTS (
    SELECT 1 FROM public.booking_intake_forms bf
     WHERE bf.booking_id = NEW.id AND NOT bf.asked_before_booking
  ) THEN
    INSERT INTO public.booking_intake_forms
      (booking_id, provider_id, client_user_id, title, questions, requires_signature, library_form_id)
    VALUES (NEW.id, NEW.provider_id, NEW.user_id, v_form.title, v_form.questions,
            v_form.requires_signature, v_form.id);
    UPDATE public.provider_form_library
       SET sent_count = COALESCE(sent_count, 0) + 1 WHERE id = v_form.id;
  END IF;

  -- (c) combined To Do notification, reading what (a) and (b) just wrote.
  -- Only a form still to fill in counts; before-booking answers are done.
  v_has_form  := EXISTS (SELECT 1 FROM public.booking_intake_forms
                          WHERE booking_id = NEW.id AND status = 'pending');
  v_has_packs := EXISTS (SELECT 1 FROM public.booking_info_packs   WHERE booking_id = NEW.id);
  IF NOT v_has_form AND NOT v_has_packs THEN RETURN NEW; END IF;

  IF v_has_form AND v_has_packs THEN
    v_msg := 'You have a form to fill in and an info pack to read for your ' || NEW.service_name_snapshot || ' booking.';
  ELSIF v_has_form THEN
    v_msg := 'You have a form to fill in for your ' || NEW.service_name_snapshot || ' booking.';
  ELSE
    v_msg := 'You have an info pack to read for your ' || NEW.service_name_snapshot || ' booking.';
  END IF;
  v_type := CASE WHEN v_has_form THEN 'intake_form_received' ELSE 'info_pack_received' END;

  INSERT INTO public.notifications
    (user_id, type, title, message, priority, is_actionable, booking_id, provider_id, recipient_role)
  VALUES (NEW.user_id, v_type, 'To Do', v_msg,
    CASE WHEN v_has_form THEN 'high' ELSE 'medium' END, TRUE, NEW.id, NEW.provider_id, 'client');

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_auto_send_intake_form()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_provider RECORD;
  v_form     RECORD;
BEGIN
  IF NEW.status = 'on_hold' THEN
    RETURN NEW;
  END IF;

  SELECT id, display_name INTO v_provider FROM public.providers WHERE id = NEW.provider_id;
  IF NOT FOUND THEN RETURN NEW; END IF;
  SELECT * INTO v_form FROM public.provider_form_library f
   WHERE f.provider_id = NEW.provider_id AND f.auto_send = TRUE
     AND (cardinality(f.service_names) = 0 OR NEW.service_name_snapshot = ANY(f.service_names))
   ORDER BY f.created_at DESC LIMIT 1;
  IF NOT FOUND THEN RETURN NEW; END IF;
  IF EXISTS (SELECT 1 FROM public.booking_intake_forms bf
              WHERE bf.booking_id = NEW.id AND NOT bf.asked_before_booking) THEN RETURN NEW; END IF;
  INSERT INTO public.booking_intake_forms
    (booking_id, provider_id, client_user_id, title, questions, requires_signature, library_form_id)
  VALUES (NEW.id, NEW.provider_id, NEW.user_id, v_form.title, v_form.questions, v_form.requires_signature, v_form.id);
  UPDATE public.provider_form_library SET sent_count = COALESCE(sent_count, 0) + 1 WHERE id = v_form.id;
  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.handle_booking_todo_notification()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_has_form  BOOLEAN;
  v_has_packs BOOLEAN;
  v_type      TEXT;
  v_msg       TEXT;
BEGIN
  IF NEW.status = 'on_hold' THEN
    RETURN NEW;
  END IF;

  v_has_form  := EXISTS (SELECT 1 FROM public.booking_intake_forms
                          WHERE booking_id = NEW.id AND status = 'pending');
  v_has_packs := EXISTS (SELECT 1 FROM public.booking_info_packs   WHERE booking_id = NEW.id);
  IF NOT v_has_form AND NOT v_has_packs THEN RETURN NEW; END IF;
  IF v_has_form AND v_has_packs THEN
    v_msg := 'You have a form to fill in and an info pack to read for your ' || NEW.service_name_snapshot || ' booking.';
  ELSIF v_has_form THEN
    v_msg := 'You have a form to fill in for your ' || NEW.service_name_snapshot || ' booking.';
  ELSE
    v_msg := 'You have an info pack to read for your ' || NEW.service_name_snapshot || ' booking.';
  END IF;
  v_type := CASE WHEN v_has_form THEN 'intake_form_received' ELSE 'info_pack_received' END;
  INSERT INTO public.notifications (user_id, type, title, message, priority, is_actionable, booking_id, provider_id, recipient_role)
  VALUES (NEW.user_id, v_type, 'To Do', v_msg,
    CASE WHEN v_has_form THEN 'high' ELSE 'medium' END, TRUE, NEW.id, NEW.provider_id, 'client');
  RETURN NEW;
END;
$function$;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261220200000', 'before_you_book_questions')
ON CONFLICT (version) DO NOTHING;

COMMIT;
