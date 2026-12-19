-- An add-on's description can be 600 characters and no longer, by the save
-- the app calls and by the table itself
-- (20261219140000_add_on_descriptions_600). ADD_ON_DESCRIPTION_LIMIT in
-- src/features/provider-registration/addOnLibrary.ts is the same number:
-- raise one and the other must follow. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_provider uuid := tests.make_provider();
BEGIN
  PERFORM tests.sign_in(tests.provider_user(v_provider));

  PERFORM public.replace_provider_add_ons(v_provider, jsonb_build_array(
    jsonb_build_object('client_key', 'a', 'name', 'Patch test', 'price', 0, 'applies_to', 'all',
      'description', repeat('a', 600))));
  PERFORM tests.is(
    (SELECT char_length(description) FROM public.provider_add_ons WHERE provider_id = v_provider),
    600, 'a 600-character description is kept whole');

  PERFORM tests.refuses(
    format($q$SELECT public.replace_provider_add_ons(%L, jsonb_build_array(
      jsonb_build_object('client_key', 'a', 'name', 'Patch test', 'price', 0, 'applies_to', 'all',
        'description', repeat('a', 601))))$q$, v_provider),
    'can be up to 600 characters', 'a longer one is refused, saying the limit');
END $$;

ROLLBACK;
