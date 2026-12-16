-- Either person in a chat can heart the other's message
-- (20261216120000_chat_message_heart). Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_client uuid := tests.make_user('Lou');
  v_stranger uuid := tests.make_user('Sam');
  v_provider uuid := tests.make_provider();
  v_provider_user uuid;
  v_chat uuid;
  v_message uuid;
  v_hearted timestamptz;
  v_before record;
  v_after record;
  v_notes_before int;
BEGIN
  v_provider_user := tests.provider_user(v_provider);

  PERFORM tests.sign_in(v_client);
  v_chat := public.get_or_create_provider_conversation(v_provider, v_client);
  SELECT id INTO v_message FROM public.send_provider_conversation_message(v_chat, 'See you Friday');
  PERFORM tests.sign_out();

  SELECT last_message, unread_count_user, unread_count_provider INTO v_before
    FROM public.provider_conversations WHERE id = v_chat;
  SELECT count(*)::int INTO v_notes_before FROM public.notifications
   WHERE user_id IN (v_client, v_provider_user);

  -- The provider hearts the client's message, then takes it off.
  PERFORM tests.sign_in(v_provider_user);
  v_hearted := public.set_provider_message_heart(v_message, true);
  PERFORM tests.ok(v_hearted IS NOT NULL, 'hearting returns when it was hearted');
  PERFORM tests.ok((SELECT hearted_at FROM public.provider_messages WHERE id = v_message) IS NOT NULL,
    'the message is hearted');
  PERFORM tests.is(public.set_provider_message_heart(v_message, true), v_hearted,
    'hearting it again keeps the first time');

  SELECT last_message, unread_count_user, unread_count_provider INTO v_after
    FROM public.provider_conversations WHERE id = v_chat;
  PERFORM tests.is(v_after.last_message, v_before.last_message, 'a heart doesn''t change the chat list preview');
  PERFORM tests.is(v_after.unread_count_user, v_before.unread_count_user, 'nor the client''s unread count');
  PERFORM tests.is(v_after.unread_count_provider, v_before.unread_count_provider, 'nor the provider''s');
  PERFORM tests.is((SELECT count(*)::int FROM public.notifications WHERE user_id IN (v_client, v_provider_user)),
    v_notes_before, 'a heart sends no notification');

  PERFORM tests.is(public.set_provider_message_heart(v_message, false), NULL::timestamptz,
    'taking the heart off returns nothing');
  PERFORM tests.is((SELECT hearted_at FROM public.provider_messages WHERE id = v_message), NULL::timestamptz,
    'and the message is no longer hearted');
  PERFORM tests.sign_out();

  -- Not your own message.
  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(format('SELECT public.set_provider_message_heart(%L, true)', v_message),
    'your own message', 'the sender can''t heart their own message');
  PERFORM tests.sign_out();

  -- Not someone else's chat.
  PERFORM tests.sign_in(v_stranger);
  PERFORM tests.refuses(format('SELECT public.set_provider_message_heart(%L, true)', v_message),
    'not found', 'someone outside the chat can''t heart in it');
  PERFORM tests.sign_out();

  PERFORM tests.refuses(format('SELECT public.set_provider_message_heart(%L, true)', v_message),
    'Authentication is required', 'signed out, nothing is hearted');

  -- Not once either has blocked the other.
  INSERT INTO public.client_blocks (blocker_id, blocked_id) VALUES (v_client, v_provider_user);
  PERFORM tests.sign_in(v_provider_user);
  PERFORM tests.refuses(format('SELECT public.set_provider_message_heart(%L, true)', v_message),
    'can''t send messages', 'no hearts once either has blocked the other');
  PERFORM tests.sign_out();
END $$;

SELECT tests.ok(NOT has_function_privilege('anon', 'public.set_provider_message_heart(uuid, boolean)', 'EXECUTE'),
  'anon can''t heart a message');
SELECT tests.ok(has_function_privilege('authenticated', 'public.set_provider_message_heart(uuid, boolean)', 'EXECUTE'),
  'a signed-in person can heart a message');

ROLLBACK;
