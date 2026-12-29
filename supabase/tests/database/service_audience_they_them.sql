-- Who's it for: Everyone becomes all four, They/them is a choice, and an
-- older build's Everyone still saves (20261229120000_service_audience_they_them).
-- Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_provider uuid := tests.make_provider();
  v_service uuid;
  v_all text[] := ARRAY['women', 'men', 'they_them', 'kids'];
BEGIN
  v_service := tests.service_of(v_provider);

  -- The app's own write.
  UPDATE public.services SET audiences = ARRAY['they_them'] WHERE id = v_service;
  PERFORM tests.is((SELECT audiences FROM public.services WHERE id = v_service), ARRAY['they_them'],
    'They/them saves on its own');
  PERFORM tests.is((SELECT audience FROM public.services WHERE id = v_service), 'they_them',
    'the old column follows');

  -- An older build's Everyone, in the list or the old column.
  UPDATE public.services SET audiences = ARRAY['everyone'] WHERE id = v_service;
  PERFORM tests.is((SELECT audiences FROM public.services WHERE id = v_service), v_all,
    'Everyone in the list becomes all four');
  PERFORM tests.is((SELECT audience FROM public.services WHERE id = v_service), 'everyone',
    'an older build still reads Everyone');
  UPDATE public.services SET audiences = ARRAY['men'] WHERE id = v_service;
  UPDATE public.services SET audience = 'everyone' WHERE id = v_service;
  PERFORM tests.is((SELECT audiences FROM public.services WHERE id = v_service), v_all,
    'Everyone in the old column becomes all four');

  -- Nothing else gets past the check.
  BEGIN
    UPDATE public.services SET audiences = ARRAY['pets'] WHERE id = v_service;
    PERFORM tests.ok(false, 'an unknown audience is refused');
  EXCEPTION WHEN check_violation THEN
    PERFORM tests.ok(true, 'an unknown audience is refused');
  END;

  PERFORM tests.ok(public.search_audience_words('they_them', NULL, NULL) LIKE '%nonbinary%',
    'a They/them service carries the words people search for it');
  PERFORM tests.ok(public.search_audience_words(NULL, 'Cuts', 'Gender neutral cut') LIKE '%nonbinary%',
    'so does one whose name says it');
END $$;

ROLLBACK;
