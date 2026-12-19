-- A service saves on its own Save, and a Publish never deletes a service the
-- app couldn't see (20261219120000_services_save_one_and_recover).
-- Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_provider uuid := tests.make_provider();
  v_owner uuid;
  v_stranger uuid := tests.make_user('Sam');
  v_first uuid;
  v_saved uuid;
  v_hidden uuid;
  v_recovered uuid;
  v_count int;
BEGIN
  v_owner := tests.provider_user(v_provider);
  v_first := tests.service_of(v_provider);

  -- A needs-attention service put back for the provider (as the recovery did).
  INSERT INTO public.services (provider_id, category_name, name, price, duration_minutes, is_active, needs_attention)
  VALUES (v_provider, 'Recovered', 'Frontal Bun', 0, 60, false, true)
  RETURNING id INTO v_recovered;
  -- And a service the provider hid themselves.
  INSERT INTO public.services (provider_id, category_name, name, price, duration_minutes, is_active)
  VALUES (v_provider, 'Nails', 'Paused set', 40, 60, false)
  RETURNING id INTO v_hidden;

  -- One service saves on its own and comes back with its id.
  PERFORM tests.sign_in(v_owner);
  v_saved := public.save_provider_service(v_provider, jsonb_build_object(
    'category_name', 'Nails', 'name', 'BIAB infill', 'price', 30, 'duration_minutes', 75, 'sort_order', 1));
  PERFORM tests.ok(v_saved IS NOT NULL, 'save_provider_service returns the new id');
  PERFORM tests.is((SELECT count(*)::int FROM public.services WHERE provider_id = v_provider), 4,
    'saving one service leaves the others alone');
  PERFORM tests.ok((SELECT is_active FROM public.services WHERE id = v_saved), 'a saved service is visible');

  -- Saving it again by id updates it in place.
  PERFORM public.save_provider_service(v_provider, jsonb_build_object(
    'id', v_saved, 'category_name', 'Nails', 'name', 'BIAB infill', 'price', 32, 'duration_minutes', 75));
  PERFORM tests.is((SELECT price FROM public.services WHERE id = v_saved), 32::numeric, 'saving by id updates in place');

  -- A build already on phones publishes only what it loaded (visible ones).
  v_count := public.replace_provider_services(v_provider, jsonb_build_array(
    jsonb_build_object('id', v_first, 'category_name', 'Nails', 'name', 'Gel Manicure', 'price', 34.30, 'duration_minutes', 60),
    jsonb_build_object('id', v_saved, 'category_name', 'Nails', 'name', 'BIAB infill', 'price', 32, 'duration_minutes', 75)));
  PERFORM tests.ok(EXISTS (SELECT 1 FROM public.services WHERE id = v_recovered),
    'an older build''s publish keeps a needs-attention service');
  PERFORM tests.ok(EXISTS (SELECT 1 FROM public.services WHERE id = v_hidden),
    'an older build''s publish keeps a hidden service');
  PERFORM tests.ok((SELECT needs_attention AND NOT is_active FROM public.services WHERE id = v_recovered),
    'and leaves it needing attention and hidden');

  -- Still needing attention, it can't be made visible.
  PERFORM public.save_provider_service(v_provider, jsonb_build_object(
    'id', v_recovered, 'category_name', 'Recovered', 'name', 'Frontal Bun', 'price', 0, 'duration_minutes', 60,
    'is_active', true));
  PERFORM tests.ok(NOT (SELECT is_active FROM public.services WHERE id = v_recovered),
    'a service still needing attention stays hidden');

  -- Switched on directly (My Services' show/hide), it still stays hidden.
  UPDATE public.services SET is_active = true WHERE id = v_recovered;
  PERFORM tests.ok(NOT (SELECT is_active FROM public.services WHERE id = v_recovered),
    'showing it from My Services can''t make it visible while it needs attention');

  -- Completed, it is visible.
  PERFORM public.save_provider_service(v_provider, jsonb_build_object(
    'id', v_recovered, 'category_name', 'Recovered', 'name', 'Frontal Bun', 'price', 85, 'duration_minutes', 180,
    'is_active', true, 'needs_attention', false));
  PERFORM tests.ok((SELECT is_active AND NOT needs_attention FROM public.services WHERE id = v_recovered),
    'once completed it is visible and no longer needs attention');

  -- Given a price in My Services, it counts as completed.
  INSERT INTO public.services (provider_id, category_name, name, price, duration_minutes, is_active, needs_attention)
  VALUES (v_provider, 'Recovered', 'Glueless Wig', 0, 60, false, true)
  RETURNING id INTO v_hidden;
  UPDATE public.services SET price = 120, is_active = true WHERE id = v_hidden;
  PERFORM tests.ok((SELECT is_active AND NOT needs_attention FROM public.services WHERE id = v_hidden),
    'a price set in My Services completes it');
  UPDATE public.services SET is_active = false WHERE id = v_hidden;

  -- A new build names what it loaded; leaving one of those out deletes it,
  -- and anything it didn't load stays.
  PERFORM public.replace_provider_services(v_provider, jsonb_build_array(
    jsonb_build_object('id', v_first, 'category_name', 'Nails', 'name', 'Gel Manicure', 'price', 34.30, 'duration_minutes', 60)),
    ARRAY[v_first, v_saved, v_recovered]);
  PERFORM tests.ok(NOT EXISTS (SELECT 1 FROM public.services WHERE id IN (v_saved, v_recovered)),
    'a loaded service left out of a publish is deleted');
  PERFORM tests.ok(EXISTS (SELECT 1 FROM public.services WHERE id = v_hidden),
    'one it never loaded is kept');
  PERFORM tests.sign_out();

  -- Not someone else's provider.
  PERFORM tests.sign_in(v_stranger);
  PERFORM tests.refuses(format('SELECT public.save_provider_service(%L, %L::jsonb)', v_provider,
    '{"category_name":"x","name":"y","price":1,"duration_minutes":30}'),
    'not your provider', 'a stranger can''t add a service');
  PERFORM tests.sign_out();
  PERFORM tests.refuses(format('SELECT public.save_provider_service(%L, %L::jsonb)', v_provider,
    '{"category_name":"x","name":"y","price":1,"duration_minutes":30}'),
    'not authenticated', 'signed out, nothing is saved');
END $$;

-- Going live counts only services a client can book.
DO $$
DECLARE
  v_provider uuid := tests.make_provider('{"cancelNotice": "24", "depositMode": "full_only"}'::jsonb);
BEGIN
  UPDATE public.providers SET logo_url = 'https://example.com/logo.png' WHERE id = v_provider;
  UPDATE public.provider_private_details SET latitude = 51.5, longitude = -0.1 WHERE provider_id = v_provider;
  INSERT INTO public.provider_availability (provider_id, day_of_week, open_time, close_time, is_closed)
  VALUES (v_provider, 1, '09:00', '17:00', false);
  PERFORM public.check_and_set_provider_live(v_provider);
  PERFORM tests.ok((SELECT has_gone_live FROM public.providers WHERE id = v_provider),
    'a ready provider with a bookable service is live');

  UPDATE public.services SET is_active = false, needs_attention = true WHERE provider_id = v_provider;
  PERFORM tests.ok(NOT (SELECT has_gone_live FROM public.providers WHERE id = v_provider),
    'with only services needing attention they are not');

  UPDATE public.services SET is_active = true, needs_attention = false WHERE provider_id = v_provider;
  PERFORM tests.ok((SELECT has_gone_live FROM public.providers WHERE id = v_provider),
    'completing one puts them back live');
END $$;

SELECT tests.ok(NOT has_function_privilege('anon', 'public.save_provider_service(uuid, jsonb)', 'EXECUTE'),
  'anon can''t save a service');
SELECT tests.ok(has_function_privilege('authenticated', 'public.save_provider_service(uuid, jsonb)', 'EXECUTE'),
  'a signed-in provider can');
SELECT tests.ok(NOT has_function_privilege('authenticated', 'internal.upsert_provider_service(uuid, jsonb, integer)', 'EXECUTE'),
  'the shared row writer is not callable from the app');

ROLLBACK;
