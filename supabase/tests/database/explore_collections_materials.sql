-- Explore collection materials (20261218120000): a client can make a folder
-- in dalmatian, cow, zebra or croc, or change one to a material, through
-- the same RLS and column grant as the pastels; a look the app doesn't offer
-- is still refused. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_client uuid := tests.make_user('Ola');
  v_id uuid;
  v_material text;
BEGIN
  PERFORM tests.sign_in(v_client);

  FOREACH v_material IN ARRAY ARRAY['dalmatian', 'cow', 'zebra', 'croc'] LOOP
    INSERT INTO public.explore_collections (user_id, name, color)
    VALUES (v_client, 'Nails ' || v_material, v_material)
    RETURNING id INTO v_id;
    PERFORM tests.is((SELECT color FROM public.explore_collections WHERE id = v_id), v_material,
      format('a client makes a %s folder', v_material));
  END LOOP;

  INSERT INTO public.explore_collections (user_id, name) VALUES (v_client, 'Brows') RETURNING id INTO v_id;
  PERFORM tests.is((SELECT color FROM public.explore_collections WHERE id = v_id), 'pink',
    'a folder with no look chosen is still pink');

  UPDATE public.explore_collections SET color = 'croc' WHERE id = v_id;
  PERFORM tests.is((SELECT color FROM public.explore_collections WHERE id = v_id), 'croc',
    'a pastel folder can be changed to a material');

  PERFORM tests.refuses(
    format($q$INSERT INTO public.explore_collections (user_id, name, color) VALUES (%L, 'Hair', 'snake')$q$, v_client),
    'explore_collections_color_check',
    'a look the app does not offer is refused');
  PERFORM tests.refuses(
    format($q$UPDATE public.explore_collections SET color = 'leopard' WHERE id = %L$q$, v_id),
    'explore_collections_color_check',
    'a folder cannot be changed to a look the app does not offer');

  PERFORM tests.sign_out();
END $$;

ROLLBACK;
