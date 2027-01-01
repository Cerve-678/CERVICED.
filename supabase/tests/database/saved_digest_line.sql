-- A provider's daily saves notice, in the owner's words: "Wooo, you're
-- someone's favourite!" for one save, "Wooo, you're 3 people's favourite!" for
-- several, then "They can find you and book you easily." It never points them
-- at "Your Providers" (the client's list).
-- 20261231130000_saved_digest_drops_your_providers.sql,
-- 20270101120000_saved_digest_favourite.sql. Run by scripts/sql-harness.sh.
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
  PERFORM tests.is(v_row.title, 'Wooo, you''re someone''s favourite!', 'one save: someone''s favourite');
  PERFORM tests.is(v_row.message, 'They can find you and book you easily.', 'one save: the line');

  SELECT title, message INTO v_row FROM public.notifications
   WHERE user_id = tests.provider_user(v_many) AND type = 'provider_saved';
  PERFORM tests.is(v_row.title, 'Wooo, you''re 3 people''s favourite!', 'three saves: 3 people''s favourite');
  PERFORM tests.is(v_row.message, 'They can find you and book you easily.', 'three saves: the same line');
END $$;

SELECT tests.ok(NOT EXISTS (SELECT 1 FROM public.notifications
                             WHERE type = 'provider_saved' AND message LIKE '%Your Providers%'),
  'no saves notice mentions Your Providers');

ROLLBACK;
