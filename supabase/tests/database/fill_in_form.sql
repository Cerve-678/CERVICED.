-- Sending a form's answers, from the app and from the booking page: whose form
-- it is, what counts as an answer, the consent tick, and once only.
-- Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

CREATE FUNCTION tests.form_on(p_booking uuid, p_provider uuid, p_client uuid) RETURNS uuid
LANGUAGE sql AS $$
  INSERT INTO public.booking_intake_forms (booking_id, provider_id, client_user_id, title, questions, requires_signature)
  VALUES (p_booking, p_provider, p_client, 'Before your lashes', '[
    {"id":"a","type":"yesno","label":"Any allergies?","required":true},
    {"id":"b","type":"choice","label":"Which curl?","required":false,"options":["C curl","D curl "]},
    {"id":"c","type":"text","label":"Anything else?","required":false}]', true)
  RETURNING id
$$;

DO $$
DECLARE
  v_client uuid := tests.make_user('Ivy');
  v_other uuid := tests.make_user('Someone Else');
  v_provider uuid := tests.make_provider();
  v_booking uuid := tests.paid_booking(v_client, v_provider);
  v_second uuid := tests.paid_booking(v_client, v_provider, '{"booking_time": "15:00"}');
  v_form uuid := tests.form_on(v_booking, v_provider, v_client);
  v_row record;
  v_call text := 'SELECT public.submit_intake_form(%L, %L, %L, %L)';
BEGIN
  PERFORM tests.sign_in(v_other);
  PERFORM tests.refuses(format(v_call, v_form, '{"a":"No"}', 'Ivy', true), 'couldn''t find', 'someone else can''t send it');
  PERFORM tests.sign_out();

  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(format(v_call, v_form, '{"a":"No"}', 'Ivy', false), 'Tick the box', 'not without the tick');
  PERFORM tests.refuses(format(v_call, v_form, '{"a":"No"}', 'Ivy', NULL), 'Tick the box', 'nor with it left out');
  PERFORM tests.refuses(format(v_call, v_form, '{}', 'Ivy', true), 'Any allergies?', 'a required question needs an answer');
  PERFORM tests.refuses(format(v_call, v_form, '{"a":"Maybe"}', 'Ivy', true), 'choose one', 'an answer that wasn''t a choice is refused');
  PERFORM tests.refuses(format(v_call, v_form, '{"a":"No"}', ' ', true), 'full name', 'and it must be signed');

  -- Neither server column can be set by hand.
  UPDATE public.booking_intake_forms SET answers_consent_at = now(), emailed_at = now() WHERE id = v_form;
  PERFORM tests.sign_out();
  SELECT * INTO v_row FROM public.booking_intake_forms WHERE id = v_form;
  PERFORM tests.ok(v_row.answers_consent_at IS NULL AND v_row.emailed_at IS NULL, 'a client can''t set the consent or emailed time');

  PERFORM tests.sign_in(v_client);
  PERFORM public.submit_intake_form(v_form, '{"a":"No","b":"D curl","z":"not a question"}', ' Ivy Lane ', true);
  PERFORM tests.refuses(format(v_call, v_form, '{"a":"Yes"}', 'Ivy', true), 'already been sent', 'a form is sent once');
  PERFORM tests.sign_out();
  SELECT * INTO v_row FROM public.booking_intake_forms WHERE id = v_form;
  PERFORM tests.is(v_row.answers, '{"a":"No","b":"D curl"}'::jsonb, 'only the form''s own questions are kept');
  PERFORM tests.ok(v_row.status = 'completed' AND v_row.answers_consent_at IS NOT NULL AND v_row.client_signature = 'Ivy Lane',
    'completed, signed, with the consent time');
  PERFORM tests.is((SELECT count(*)::integer FROM public.notifications
                     WHERE user_id = tests.provider_user(v_provider) AND type = 'intake_form_completed'), 1, 'the provider is told once');

  -- The booking page: one booking's link, that booking's forms.
  v_form := tests.form_on(v_booking, v_provider, v_client);
  PERFORM set_config('role', 'service_role', true);
  PERFORM tests.refuses(format('SELECT public.submit_intake_form_as_client(%L, %L, %L, %L, %L, true)',
    v_second, v_client, v_form, '{"a":"No"}', 'Ivy'), 'couldn''t find', 'another booking''s link can''t send it');
  PERFORM public.submit_intake_form_as_client(v_booking, v_client, v_form, '{"a":"No"}', 'Ivy', true);
  PERFORM tests.sign_out();
  PERFORM tests.is((SELECT status FROM public.booking_intake_forms WHERE id = v_form), 'completed', 'its own link can');

  v_form := tests.form_on(v_booking, v_provider, v_client);
  UPDATE public.bookings SET status = 'cancelled' WHERE id = v_booking;
  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(format(v_call, v_form, '{"a":"No"}', 'Ivy', true), 'no longer going ahead', 'not once it''s cancelled');
  PERFORM tests.sign_out();
END $$;

DO $$
BEGIN
  PERFORM tests.is(has_function_privilege('authenticated',
    'public.submit_intake_form_as_client(uuid, uuid, uuid, jsonb, text, boolean)', 'EXECUTE'), false, 'only the server can act as a client');
  PERFORM tests.is(has_function_privilege('authenticated',
    'public.save_intake_form_answers(uuid, uuid, jsonb, text, boolean)', 'EXECUTE'), false, 'or name whose form it is');
  PERFORM tests.is(has_function_privilege('anon',
    'public.submit_intake_form(uuid, jsonb, text, boolean)', 'EXECUTE'), false, 'nobody signed out can send one');
  PERFORM tests.ok((SELECT pg_get_triggerdef(oid) FROM pg_trigger WHERE tgname = 'queue_booking_update_email_trigger')
    LIKE '%intake_form_received%', 'a form is emailed');
END $$;

ROLLBACK;
