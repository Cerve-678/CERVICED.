-- Chat cards (20261213120000): a booking or service shared into a chat is
-- checked against the conversation, its text is written by the database, and
-- its details reach only the two people in the chat. provider_messages is
-- read-only to signed-in people, so nobody can speak as the other side.
-- Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

CREATE FUNCTION tests.conversation(p_client uuid, p_provider uuid) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE v_id uuid;
BEGIN
  PERFORM tests.sign_in(p_client);
  v_id := public.get_or_create_provider_conversation(p_provider, p_client);
  PERFORM tests.sign_out();
  RETURN v_id;
END $$;

CREATE FUNCTION tests.card_title(p_user uuid, p_conversation uuid, p_message uuid) RETURNS text
LANGUAGE plpgsql AS $$
DECLARE v_title text;
BEGIN
  PERFORM tests.sign_in(p_user);
  SELECT g.title INTO v_title FROM public.get_conversation_cards(p_conversation, ARRAY[p_message]) g;
  PERFORM tests.sign_out();
  RETURN v_title;
END $$;

DO $$
DECLARE
  v_client uuid := tests.make_user('Lou');
  v_other_client uuid := tests.make_user('Max');
  v_provider uuid := tests.make_provider();
  v_other_provider uuid := tests.make_provider();
  v_booking uuid := tests.paid_booking(v_client, v_provider);
  v_their_booking uuid := tests.paid_booking(v_other_client, v_provider, '{"booking_time": "15:00"}');
  v_chat uuid := tests.conversation(v_client, v_provider);
  v_message uuid;
  v_content text;
BEGIN
  -- The client shares their own booking: the text comes from the booking.
  PERFORM tests.sign_in(v_client);
  SELECT m.id, m.content INTO v_message, v_content
    FROM public.send_provider_conversation_card(v_chat, 'booking', v_booking) m;
  PERFORM tests.sign_out();
  PERFORM tests.ok(v_content LIKE 'Booking: Gel Manicure, %', 'a booking card''s text is written from the booking itself');
  PERFORM tests.is(tests.card_title(tests.provider_user(v_provider), v_chat, v_message), 'Gel Manicure',
    'the provider in the chat sees the card');
  PERFORM tests.is(tests.card_title(v_client, v_chat, v_message), 'Gel Manicure',
    'and so does the client');

  PERFORM tests.sign_in(v_other_client);
  PERFORM tests.refuses(format('SELECT * FROM public.get_conversation_cards(%L, ARRAY[%L]::uuid[])', v_chat, v_message),
    'not available to caller', 'someone outside the chat gets nothing');
  PERFORM tests.sign_out();

  -- Someone else's booking with the same provider can't be shared here.
  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(format('SELECT * FROM public.send_provider_conversation_card(%L, %L, %L)', v_chat, 'booking', v_their_booking),
    'isn''t available to share', 'a booking that isn''t between these two is refused');
  PERFORM tests.refuses(format('SELECT * FROM public.send_provider_conversation_card(%L, %L, %L)', v_chat, 'service', tests.service_of(v_other_provider)),
    'isn''t available to share', 'another provider''s service is refused');
  PERFORM tests.sign_out();

  -- The provider shares one of their own services.
  PERFORM tests.sign_in(tests.provider_user(v_provider));
  SELECT m.content INTO v_content
    FROM public.send_provider_conversation_card(v_chat, 'service', tests.service_of(v_provider)) m;
  PERFORM tests.sign_out();
  PERFORM tests.is(v_content, 'Service: Gel Manicure', 'a service card''s text is the service''s name');

  -- Nobody writes to the table directly any more.
  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(format(
    'INSERT INTO public.provider_messages (conversation_id, sender_id, sender_type, content) VALUES (%L, %L, %L, %L)',
    v_chat, v_client, 'provider', 'speaking as the provider'),
    'row-level security', 'a client can''t insert a message as the provider');
  UPDATE public.provider_messages SET content = 'changed' WHERE id = v_message;
  DELETE FROM public.provider_messages WHERE id = v_message;
  PERFORM tests.sign_out();
  PERFORM tests.ok(EXISTS (SELECT 1 FROM public.provider_messages WHERE id = v_message AND content LIKE 'Booking:%'),
    'nor edit or delete a message');
END $$;

ROLLBACK;
