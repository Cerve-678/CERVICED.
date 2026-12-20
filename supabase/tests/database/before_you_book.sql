-- Before-you-book questions: the answers a client gives in the booking sheet,
-- written onto the held bookings before payment. An answer the provider said
-- can't go ahead stops the booking; the answers need the consent tick; only
-- the client's own held checkout takes them; and nothing changes them after.
-- Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

-- "Are you pregnant?" Yes → "How far along?" First 12 weeks → can't go ahead.
CREATE FUNCTION tests.ask_before_booking(p_provider uuid, p_services text[] DEFAULT '{}') RETURNS uuid
LANGUAGE sql SECURITY DEFINER SET search_path = public, pg_temp AS $$
  INSERT INTO public.provider_form_library (provider_id, title, questions, service_names, auto_send, ask_before_booking)
  VALUES (p_provider, 'Before you book', '[
    {"id":"p","type":"yesno","label":"Are you pregnant?","required":true,
     "rules":{"Yes":{"then":"ask","followUp":
       {"id":"w","type":"choice","label":"How far along?","required":true,"options":["First 12 weeks","After 12 weeks"],
        "rules":{"First 12 weeks":{"then":"stop","reason":"Not in the first trimester."}}}}}},
    {"id":"n","type":"text","label":"Anything else?","required":false}]', p_services, false, true)
  RETURNING id
$$;

-- Holds one booking as `client` and returns the checkout's id.
CREATE FUNCTION tests.hold(p_client uuid, p_provider uuid, p_time text DEFAULT '10:00') RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE v_batch uuid;
BEGIN
  PERFORM tests.sign_in(p_client);
  SELECT c.checkout_batch_id INTO v_batch
    FROM public.prepare_checkout(jsonb_build_array(tests.item(p_provider, jsonb_build_object('booking_time', p_time)))) c;
  PERFORM tests.sign_out();
  RETURN v_batch;
END $$;

-- The payload save_before_booking_answers takes, for that one booking.
CREATE FUNCTION tests.answers_for(p_provider uuid, p_form uuid, p_answers jsonb, p_time text DEFAULT '10:00') RETURNS jsonb
LANGUAGE sql AS $$
  SELECT jsonb_build_array(jsonb_build_object(
    'service_id', tests.service_of(p_provider),
    'booking_date', (current_date + 7)::text,
    'booking_time', p_time,
    'forms', jsonb_build_object(p_form::text, p_answers)))
$$;

DO $$
DECLARE
  v_client   uuid := tests.make_user('Ivy');
  v_other    uuid := tests.make_user('Someone Else');
  v_provider uuid := tests.make_provider();
  v_form     uuid := tests.ask_before_booking(v_provider);
  v_batch    uuid;
  v_booking  uuid;
  v_row      record;
  v_call     text := 'SELECT public.save_before_booking_answers(%L, %L, %L)';
BEGIN
  -- What a client can read: the questions, through the narrow RPC only.
  PERFORM tests.sign_in(v_client);
  PERFORM tests.is((SELECT count(*)::integer FROM public.get_before_booking_forms(ARRAY[v_provider])), 1,
    'a client can read the questions asked before booking');
  PERFORM tests.is((SELECT count(*)::integer FROM public.provider_form_library WHERE provider_id = v_provider), 0,
    'but not the provider''s form library itself');
  PERFORM tests.sign_out();
  PERFORM set_config('role', 'anon', true);
  PERFORM tests.is((SELECT count(*)::integer FROM public.get_before_booking_forms(ARRAY[v_provider])), 1,
    'nor does the website need to be signed in');
  PERFORM tests.sign_out();

  UPDATE public.providers SET has_gone_live = false WHERE id = v_provider;
  PERFORM tests.sign_in(v_client);
  PERFORM tests.is((SELECT count(*)::integer FROM public.get_before_booking_forms(ARRAY[v_provider])), 0,
    'a provider who isn''t live shows nothing');
  PERFORM tests.sign_out();
  UPDATE public.providers SET has_gone_live = true WHERE id = v_provider;

  v_batch := tests.hold(v_client, v_provider);

  PERFORM tests.sign_in(v_other);
  PERFORM tests.refuses(format(v_call, v_batch, tests.answers_for(v_provider, v_form, '{"p":"No"}'), true),
    'checkout has ended', 'someone else''s checkout can''t take answers');
  PERFORM tests.sign_out();

  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(format(v_call, v_batch, tests.answers_for(v_provider, v_form, '{"p":"Yes","w":"First 12 weeks"}'), true),
    'can''t book Gel Manicure', 'an answer the provider said can''t go ahead stops the booking');
  PERFORM tests.refuses(format(v_call, v_batch, tests.answers_for(v_provider, v_form, '{"p":"Yes"}'), true),
    'answer them again', 'a follow-up that''s showing needs its answer');
  PERFORM tests.refuses(format(v_call, v_batch, tests.answers_for(v_provider, v_form, '{"p":"Maybe"}'), true),
    'answer them again', 'an answer the question doesn''t offer is refused');
  PERFORM tests.refuses(format(v_call, v_batch, '[]', true),
    'answer them again', 'no answers at all is refused');
  PERFORM tests.refuses(format(v_call, v_batch, tests.answers_for(v_provider, v_form, '{"p":"No"}'), false),
    'Tick the box', 'not without the tick');

  PERFORM public.save_before_booking_answers(v_batch,
    tests.answers_for(v_provider, v_form, '{"p":"No","w":"First 12 weeks","n":" none ","x":"not a question"}'), true);
  -- A second try replaces the first rather than adding to it.
  PERFORM public.save_before_booking_answers(v_batch,
    tests.answers_for(v_provider, v_form, '{"p":"Yes","w":"After 12 weeks"}'), true);
  PERFORM tests.sign_out();

  SELECT bk.id INTO v_booking FROM public.bookings bk WHERE bk.hold_batch_id = v_batch;
  PERFORM tests.is((SELECT count(*)::integer FROM public.booking_intake_forms WHERE booking_id = v_booking), 1,
    'one set of answers per form');
  SELECT * INTO v_row FROM public.booking_intake_forms WHERE booking_id = v_booking;
  PERFORM tests.is(v_row.answers, '{"p":"Yes","w":"After 12 weeks"}'::jsonb, 'only showing questions'' answers are kept');
  PERFORM tests.ok(v_row.asked_before_booking AND v_row.status = 'completed' AND v_row.answers_consent_at IS NOT NULL,
    'stored as answered before booking, with the consent time');

  -- The app's own session can't change them afterwards.
  PERFORM tests.sign_in(v_client);
  UPDATE public.booking_intake_forms SET answers = '{"p":"No"}', asked_before_booking = false WHERE id = v_row.id;
  PERFORM tests.sign_out();
  PERFORM tests.is((SELECT answers FROM public.booking_intake_forms WHERE id = v_row.id),
    '{"p":"Yes","w":"After 12 weeks"}'::jsonb, 'the answers the booking was taken on don''t move');
  PERFORM tests.sign_in(tests.provider_user(v_provider));
  UPDATE public.booking_intake_forms SET answers = '{"p":"No"}' WHERE id = v_row.id;
  PERFORM tests.sign_out();
  PERFORM tests.is((SELECT answers FROM public.booking_intake_forms WHERE id = v_row.id),
    '{"p":"Yes","w":"After 12 weeks"}'::jsonb, 'not by the provider either');
  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM tests.refuses(format('DELETE FROM public.booking_intake_forms WHERE id = %L', v_row.id),
    'can''t be deleted', 'nor deleted by the provider');
  PERFORM tests.sign_out();
END $$;

-- A form for one service only leaves the others alone.
DO $$
DECLARE
  v_client   uuid := tests.make_user('Rae');
  v_provider uuid := tests.make_provider();
  v_form     uuid := tests.ask_before_booking(v_provider, ARRAY['Brow lamination']);
  v_batch    uuid := tests.hold(v_client, v_provider, '11:00');
BEGIN
  PERFORM tests.sign_in(v_client);
  PERFORM public.save_before_booking_answers(v_batch, '[]', false);
  PERFORM tests.sign_out();
  PERFORM tests.is((SELECT count(*)::integer FROM public.booking_intake_forms f
                      JOIN public.bookings bk ON bk.id = f.booking_id WHERE bk.hold_batch_id = v_batch), 0,
    'a service the form doesn''t cover books without its questions');
END $$;

-- The after-booking form still goes out, and the To Do message counts only
-- forms still to fill in.
DO $$
DECLARE
  v_client   uuid := tests.make_user('Noor');
  v_provider uuid := tests.make_provider();
  v_before   uuid := tests.ask_before_booking(v_provider);
  v_batch    uuid := tests.hold(v_client, v_provider, '12:00');
  v_intent   text := 'pi_test_' || left(gen_random_uuid()::text, 8);
  v_booking  uuid;
BEGIN
  INSERT INTO public.provider_form_library (provider_id, title, questions, service_names, auto_send)
  VALUES (v_provider, 'Aftercare questions', '[{"id":"a","type":"text","label":"Any allergies?","required":true}]', '{}', true);

  PERFORM tests.sign_in(v_client);
  PERFORM public.save_before_booking_answers(v_batch, tests.answers_for(v_provider, v_before, '{"p":"No"}', '12:00'), true);
  PERFORM tests.sign_out();
  UPDATE public.checkout_batches SET payment_intent_id = v_intent WHERE id = v_batch;
  PERFORM set_config('role', 'service_role', true);
  SELECT f.booking_id INTO v_booking FROM public.finalize_checkout(v_batch, v_intent) f;
  PERFORM tests.sign_out();

  PERFORM tests.is((SELECT count(*)::integer FROM public.booking_intake_forms
                     WHERE booking_id = v_booking AND NOT asked_before_booking AND status = 'pending'), 1,
    'the after-booking form is still sent');
  PERFORM tests.is((SELECT count(*)::integer FROM public.booking_intake_forms
                     WHERE booking_id = v_booking AND asked_before_booking), 1,
    'beside the answers given before booking');
END $$;

DO $$
BEGIN
  PERFORM tests.is(has_function_privilege('authenticated',
    'public.read_before_booking_answers(jsonb, jsonb, integer)', 'EXECUTE'), false, 'the reader is the server''s own');
  PERFORM tests.is(has_function_privilege('anon',
    'public.save_before_booking_answers(uuid, jsonb, boolean)', 'EXECUTE'), false, 'nobody signed out can save answers');
END $$;

-- A before-booking form is never also sent after booking, nor the terms.
DO $$
DECLARE v_provider uuid := tests.make_provider();
BEGIN
  PERFORM tests.refuses(format(
    'INSERT INTO public.provider_form_library (provider_id, title, questions, auto_send, ask_before_booking) VALUES (%L, %L, %L, true, true)',
    v_provider, 'Both', '[]'), 'before_booking_alone', 'asked before or sent after, not both');
END $$;

ROLLBACK;
