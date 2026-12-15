-- A shared booking or service can carry a message, sent with it as one
-- (20261215120000_chat_card_note). Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_client uuid := tests.make_user('Lou');
  v_provider uuid := tests.make_provider();
  v_other_provider uuid := tests.make_provider();
  v_chat uuid;
  v_message record;
  v_preview text;
  v_notified text;
BEGIN
  PERFORM tests.sign_in(v_client);
  v_chat := public.get_or_create_provider_conversation(v_provider, v_client);

  -- A service with a message: one row, the note kept on its own and on the
  -- line after the card's.
  SELECT * INTO v_message
    FROM public.send_provider_conversation_card(v_chat, 'service', tests.service_of(v_provider), '  Is this OK with short hair?  ');
  PERFORM tests.sign_out();

  PERFORM tests.is(v_message.note, 'Is this OK with short hair?', 'the note is kept, trimmed');
  PERFORM tests.is(v_message.content, E'Service: Gel Manicure\nIs this OK with short hair?',
    'the message text carries the card line, then the note');
  PERFORM tests.is((SELECT count(*)::int FROM public.provider_messages WHERE conversation_id = v_chat), 1,
    'a card and its note are one message');

  SELECT last_message INTO v_preview FROM public.provider_conversations WHERE id = v_chat;
  PERFORM tests.is(v_preview, 'Service: Gel Manicure · Is this OK with short hair?',
    'the chat list preview shows the card and the note');

  SELECT message INTO v_notified FROM public.notifications
   WHERE user_id = tests.provider_user(v_provider) AND type = 'new_message'
   ORDER BY created_at DESC LIMIT 1;
  PERFORM tests.ok(v_notified LIKE '%Is this OK with short hair?%', 'the provider''s notification includes the note');

  -- Without a note, and with the three arguments older builds send, it is a
  -- plain card as before.
  PERFORM tests.sign_in(v_client);
  SELECT * INTO v_message
    FROM public.send_provider_conversation_card(p_conversation_id => v_chat, p_kind => 'service', p_ref_id => tests.service_of(v_provider));
  PERFORM tests.is(v_message.note, NULL::text, 'no note when none is sent');
  PERFORM tests.is(v_message.content, 'Service: Gel Manicure', 'and the text is the card line alone');

  SELECT * INTO v_message
    FROM public.send_provider_conversation_card(v_chat, 'service', tests.service_of(v_provider), '   ');
  PERFORM tests.is(v_message.note, NULL::text, 'a note of only spaces counts as none');

  SELECT * INTO v_message
    FROM public.send_provider_conversation_card(v_chat, 'service', tests.service_of(v_provider), E'\n\t \n');
  PERFORM tests.is(v_message.note, NULL::text, 'nor does one of only line breaks and tabs');

  PERFORM tests.refuses(
    format('SELECT * FROM public.send_provider_conversation_card(%L, %L, %L, %L)',
      v_chat, 'service', tests.service_of(v_provider), repeat('a', 1001)),
    'between 1 and 1000', 'a note over 1000 characters is refused');

  -- A note doesn't loosen which cards may be shared here.
  PERFORM tests.refuses(
    format('SELECT * FROM public.send_provider_conversation_card(%L, %L, %L, %L)',
      v_chat, 'service', tests.service_of(v_other_provider), 'Do you do this one?'),
    'isn''t available to share', 'another provider''s service is refused, note or not');
  PERFORM tests.sign_out();

  -- The note is checked for blocked language like any message.
  INSERT INTO public.blocked_terms (pattern, note) VALUES ('zzblockedtestword', 'test only');
  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(
    format('SELECT * FROM public.send_provider_conversation_card(%L, %L, %L, %L)',
      v_chat, 'service', tests.service_of(v_provider), 'you zzblockedtestword'),
    'isn''t allowed on CERVICED', 'a note with blocked language is refused');
  PERFORM tests.sign_out();

  PERFORM tests.refuses(
    format('INSERT INTO public.provider_messages (conversation_id, sender_id, sender_type, content, note) VALUES (%L, %L, %L, %L, %L)',
      v_chat, v_client, 'user', 'hi', 'a note on plain text'),
    'provider_messages_note_check', 'only a card can carry a note');
END $$;

SELECT tests.ok(NOT has_function_privilege('anon', 'public.send_provider_conversation_card(uuid, text, uuid, text)', 'EXECUTE'),
  'anon can''t send a card');
SELECT tests.ok(has_function_privilege('authenticated', 'public.send_provider_conversation_card(uuid, text, uuid, text)', 'EXECUTE'),
  'a signed-in person can send a card');

ROLLBACK;
