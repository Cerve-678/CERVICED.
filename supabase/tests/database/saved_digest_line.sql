-- A provider's daily saves notice reads "They can find you again." and never
-- points them at "Your Providers" (the client's list), for one save or many.
-- 20261231130000_saved_digest_drops_your_providers.sql. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_one uuid := tests.make_provider();
  v_many uuid := tests.make_provider();
  v_row record;
BEGIN
  INSERT INTO public.bookmarks (user_id, provider_id) VALUES (tests.make_user('Ada'), v_one);
  INSERT INTO public.bookmarks (user_id, provider_id)
  SELECT tests.make_user('Saver ' || g), v_many FROM generate_series(1, 3) AS g;

  PERFORM public.process_provider_saved_digest();

  SELECT title, message INTO v_row FROM public.notifications
   WHERE user_id = tests.provider_user(v_one) AND type = 'provider_saved';
  PERFORM tests.is(v_row.title, '1 person saved you today', 'one save: the title counts one person');
  PERFORM tests.is(v_row.message, 'They can find you again.', 'one save: the line drops "Your Providers"');

  SELECT title, message INTO v_row FROM public.notifications
   WHERE user_id = tests.provider_user(v_many) AND type = 'provider_saved';
  PERFORM tests.is(v_row.title, '3 people saved you today', 'three saves: the title counts three');
  PERFORM tests.is(v_row.message, 'They can find you again.', 'three saves: the same line');
END $$;

SELECT tests.ok(NOT EXISTS (SELECT 1 FROM public.notifications
                             WHERE type = 'provider_saved' AND message LIKE '%Your Providers%'),
  'no saves notice mentions Your Providers');

ROLLBACK;
