-- The Weekly is on by default for new accounts, and every change to the
-- switch is recorded in marketing_email_choices (20261230150000). A client
-- can read their own record but can't write or forge one.
-- Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_client uuid := tests.make_user('Weekly Client');
  v_other  uuid := tests.make_user('Other Client');
BEGIN
  PERFORM tests.is((SELECT notification_preferences->>'weeklySummary' FROM public.users WHERE id = v_client), 'true',
    'a new account starts with The Weekly on');
  PERFORM tests.is((SELECT count(*)::int FROM public.marketing_email_choices WHERE user_id = v_client), 1,
    'the default is recorded once when the account is made');
  PERFORM tests.is((SELECT source FROM public.marketing_email_choices WHERE user_id = v_client), 'default',
    'recorded as a default, not a choice');

  -- Changing another key leaves the record alone.
  UPDATE public.users SET notification_preferences = notification_preferences || '{"promotions": true}'::jsonb
  WHERE id = v_client;
  PERFORM tests.is((SELECT count(*)::int FROM public.marketing_email_choices WHERE user_id = v_client), 1,
    'another switch changing records nothing');

  -- The client turns it off in settings.
  UPDATE public.users SET notification_preferences = notification_preferences || '{"weeklySummary": false}'::jsonb
  WHERE id = v_client;
  PERFORM tests.ok(EXISTS (
      SELECT 1 FROM public.marketing_email_choices
      WHERE user_id = v_client AND subscribed = false AND source = 'settings'),
    'turning it off is recorded as their choice');

  -- A sender can name its own source, e.g. the unsubscribe link.
  PERFORM set_config('cerviced.choice_source', 'unsubscribe_link', true);
  UPDATE public.users SET notification_preferences = notification_preferences || '{"weeklySummary": true}'::jsonb
  WHERE id = v_client;
  UPDATE public.users SET notification_preferences = notification_preferences || '{"weeklySummary": false}'::jsonb
  WHERE id = v_client;
  PERFORM set_config('cerviced.choice_source', '', true);
  PERFORM tests.ok(EXISTS (
      SELECT 1 FROM public.marketing_email_choices
      WHERE user_id = v_client AND subscribed = false AND source = 'unsubscribe_link'),
    'a change made by the unsubscribe link says so');

  -- Signed in: own rows only, and no writing.
  PERFORM tests.sign_in(v_client);
  PERFORM tests.is((SELECT count(*)::int FROM public.marketing_email_choices WHERE user_id = v_other), 0,
    'a client can''t see someone else''s record');
  PERFORM tests.ok((SELECT count(*) FROM public.marketing_email_choices) > 0,
    'a client can see their own record');
  PERFORM tests.refuses(
    format('INSERT INTO public.marketing_email_choices (user_id, subscribed, source, wording_version) VALUES (%L, true, %L, %L)',
           v_client, 'settings', 'forged'),
    'permission denied', 'a client can''t write a record themselves');
  PERFORM tests.sign_out();
END $$;

ROLLBACK;
