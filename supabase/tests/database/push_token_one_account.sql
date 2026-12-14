-- A phone's push token belongs to one account at a time: claiming it puts it
-- on the caller's row and clears it from every other row
-- (20261214120000_push_token_one_account). Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_phone constant text := 'ExponentPushToken[test-phone-one]';
  v_other_phone constant text := 'ExponentPushToken[test-phone-two]';
  v_owner uuid := tests.make_user('Phone Owner', 'provider');
  v_handed uuid := tests.make_user('Handed Over', 'provider');
  v_third uuid := tests.make_user('Third Account', 'provider');
  v_bystander uuid := tests.make_user('Bystander');
  v_changed boolean;
BEGIN
  -- The phone was signed into two accounts that kept its token, and another
  -- phone belongs to a fourth.
  UPDATE public.users SET push_token = v_phone WHERE id IN (v_handed, v_third);
  UPDATE public.users SET push_token = v_other_phone WHERE id = v_bystander;

  PERFORM tests.sign_in(v_owner);
  v_changed := public.claim_push_token(v_phone);
  PERFORM tests.sign_out();

  PERFORM tests.is(v_changed, true, 'claiming a token reports a change');
  PERFORM tests.is((SELECT push_token FROM public.users WHERE id = v_owner), v_phone,
    'the caller''s row holds the token');
  PERFORM tests.is((SELECT push_token FROM public.users WHERE id = v_handed), NULL::text,
    'an account the phone was signed into before no longer holds it');
  PERFORM tests.is((SELECT push_token FROM public.users WHERE id = v_third), NULL::text,
    'every other account holding it is cleared, not just one');
  PERFORM tests.is((SELECT push_token FROM public.users WHERE id = v_bystander), v_other_phone,
    'another phone''s token is left alone');
  PERFORM tests.is((SELECT count(*)::int FROM public.users WHERE push_token = v_phone), 1,
    'exactly one row holds the token');

  -- Re-registering on every foreground with the same token writes nothing.
  PERFORM tests.sign_in(v_owner);
  v_changed := public.claim_push_token(v_phone);
  PERFORM tests.sign_out();
  PERFORM tests.is(v_changed, false, 'claiming a token already held changes nothing');

  -- Signing into the handed-over account on the same phone moves it there.
  PERFORM tests.sign_in(v_handed);
  PERFORM public.claim_push_token(v_phone);
  PERFORM tests.sign_out();
  PERFORM tests.is((SELECT push_token FROM public.users WHERE id = v_handed), v_phone,
    'the account now signed in holds the token');
  PERFORM tests.is((SELECT push_token FROM public.users WHERE id = v_owner), NULL::text,
    'the account signed in before loses it');

  -- Null releases only the caller's own token.
  PERFORM tests.sign_in(v_handed);
  v_changed := public.claim_push_token(NULL);
  PERFORM tests.sign_out();
  PERFORM tests.is(v_changed, true, 'releasing a held token reports a change');
  PERFORM tests.is((SELECT push_token FROM public.users WHERE id = v_handed), NULL::text,
    'signing out releases the caller''s token');
  PERFORM tests.is((SELECT push_token FROM public.users WHERE id = v_bystander), v_other_phone,
    'releasing touches no other row');
END $$;

-- Only a signed-in person, and only an Expo-shaped token.
SELECT tests.sign_in((SELECT id FROM public.users WHERE name = 'Phone Owner'));
SELECT tests.refuses($$SELECT public.claim_push_token('not-a-token')$$,
  'not a push token', 'a value that is not an Expo token is refused');
SELECT tests.sign_out();

SELECT tests.refuses($$SELECT public.claim_push_token('ExponentPushToken[x]')$$,
  'Not signed in', 'nobody signed in can''t claim a token');

SELECT tests.ok(NOT has_function_privilege('anon', 'public.claim_push_token(text)', 'EXECUTE'),
  'anon can''t call claim_push_token');
SELECT tests.ok(has_function_privilege('authenticated', 'public.claim_push_token(text)', 'EXECUTE'),
  'a signed-in person can call claim_push_token');

ROLLBACK;
