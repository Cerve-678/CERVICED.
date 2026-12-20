-- Listing details (20261220100000): anyone can read the hours, release day,
-- hair types and postcode district of a live, unclaimed listing, and nothing
-- else; nobody can write them through the API. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_live uuid := gen_random_uuid();
  v_off uuid := gen_random_uuid();
  v_claimed uuid := tests.make_provider();
  v_client uuid := tests.make_user('Ola');
BEGIN
  INSERT INTO public.providers (id, slug, display_name, service_category, source, is_active, is_claimed)
  VALUES
    (v_live, 'listing-live-' || left(v_live::text, 8), 'Live Listing', 'HAIR', 'scraped', true, false),
    (v_off, 'listing-off-' || left(v_off::text, 8), 'Hidden Listing', 'HAIR', 'scraped', false, false);

  INSERT INTO public.listing_details (provider_id, opening_hours, slot_release, hair_types, postcode_district)
  VALUES
    (v_live, ARRAY['Mon–Sat 10am–6pm', 'Sun closed'], '15th monthly 7pm', 'Locs, Braids', 'N18'),
    (v_off, ARRAY['Mon 9am–5pm'], NULL, NULL, 'E8'),
    (v_claimed, '{}', NULL, NULL, 'E1');

  PERFORM set_config('role', 'anon', true);
  PERFORM tests.is((SELECT postcode_district FROM public.listing_details WHERE provider_id = v_live), 'N18',
    'a visitor reads a live listing''s details');
  PERFORM tests.is((SELECT count(*)::int FROM public.listing_details WHERE provider_id IN (v_off, v_claimed)), 0,
    'a hidden listing''s and a claimed provider''s details are not readable');
  PERFORM tests.refuses(
    format($q$INSERT INTO public.listing_details (provider_id, postcode_district) VALUES (%L, 'SW1')$q$, gen_random_uuid()),
    'permission denied',
    'a visitor cannot add details');
  PERFORM tests.sign_out();

  PERFORM tests.sign_in(v_client);
  PERFORM tests.is((SELECT hair_types FROM public.listing_details WHERE provider_id = v_live), 'Locs, Braids',
    'a signed-in client reads a live listing''s details');
  PERFORM tests.refuses(
    format($q$UPDATE public.listing_details SET slot_release = 'never' WHERE provider_id = %L$q$, v_live),
    'permission denied',
    'a signed-in client cannot change them');
  PERFORM tests.refuses(
    format($q$DELETE FROM public.listing_details WHERE provider_id = %L$q$, v_live),
    'permission denied',
    'or delete them');
  PERFORM tests.sign_out();

  PERFORM tests.refuses(
    format($q$INSERT INTO public.listing_details (provider_id, postcode_district) VALUES (%L, 'N18 1AB')$q$, v_off),
    'listing_details_postcode_district_check',
    'a full postcode is refused: the district only');
END $$;

ROLLBACK;
