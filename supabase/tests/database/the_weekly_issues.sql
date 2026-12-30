-- The Weekly's picks (20261230160000): only an admin can read or save a
-- week, a week starts on a Monday, and only live providers' photos and
-- artists can be picked. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_admin   uuid := tests.make_user('Weekly Admin');
  v_client  uuid := tests.make_user('Weekly Client');
  v_live    uuid := tests.make_provider();
  v_hidden  uuid := tests.make_provider();
  v_photo   uuid := gen_random_uuid();
  v_photo2  uuid := gen_random_uuid();
  v_off     uuid := gen_random_uuid();
  v_monday  date := date '2027-01-04';
  v_result  jsonb;
BEGIN
  INSERT INTO public.admin_users (user_id) VALUES (v_admin);
  INSERT INTO public.portfolio_items (id, provider_id, image_url) VALUES
    (v_photo,  v_live,   'https://example.invalid/a.jpg'),
    (v_photo2, v_live,   'https://example.invalid/b.jpg'),
    (v_off,    v_hidden, 'https://example.invalid/c.jpg');
  -- A photo can re-check go-live; these fixtures are about one live provider
  -- and one that isn't, so say so last.
  UPDATE public.providers SET has_gone_live = true WHERE id = v_live;
  UPDATE public.providers SET has_gone_live = false WHERE id = v_hidden;

  -- A client can't read or save.
  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(format('SELECT public.admin_the_weekly(%L)', v_monday),
    'Only CERVICED admins', 'a client can''t read the picks');
  PERFORM tests.refuses(format('SELECT public.admin_save_the_weekly(%L, %L, %L, %L)', v_monday, v_photo, '{}', '{}'),
    'Only CERVICED admins', 'a client can''t save picks');
  PERFORM tests.refuses('SELECT count(*) FROM public.the_weekly_issues',
    'permission denied', 'a client can''t read the table directly');

  -- An admin can.
  PERFORM tests.sign_in(v_admin);
  v_result := public.admin_the_weekly(v_monday);
  PERFORM tests.ok(v_result->'issue' = 'null'::jsonb, 'a week with no picks yet has no issue');
  PERFORM tests.ok(EXISTS (SELECT 1 FROM jsonb_array_elements(v_result->'photos') e WHERE e->>'id' = v_photo::text),
    'a live provider''s photo can be picked');
  PERFORM tests.ok(NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_result->'photos') e WHERE e->>'id' = v_off::text),
    'a photo from a provider who isn''t live is not offered');
  PERFORM tests.ok(NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_result->'providers') e WHERE e->>'id' = v_hidden::text),
    'a provider who isn''t live is not offered');

  PERFORM public.admin_save_the_weekly(v_monday, v_photo, ARRAY[v_photo2], ARRAY[v_live]);
  v_result := public.admin_the_weekly(v_monday);
  PERFORM tests.is(v_result->'issue'->>'hero_item_id', v_photo::text, 'the look of the week is saved');
  PERFORM tests.is(jsonb_array_length(v_result->'issue'->'new_provider_ids'), 1, 'the new artist is saved');

  PERFORM public.admin_save_the_weekly(v_monday, v_photo2, '{}', '{}');
  -- Counted as the table's owner: nobody signed in can read it directly, admins included.
  PERFORM tests.sign_out();
  PERFORM tests.is((SELECT count(*)::int FROM public.the_weekly_issues), 1, 'saving again changes the same week');
  PERFORM tests.sign_in(v_admin);

  PERFORM tests.refuses(format('SELECT public.admin_save_the_weekly(%L, %L, %L, %L)', v_monday, v_off, '{}', '{}'),
    'no longer on a live page', 'a photo from a provider who isn''t live is refused');
  PERFORM tests.refuses(format('SELECT public.admin_save_the_weekly(%L, NULL, %L, %L)', v_monday, '{}', ARRAY[v_hidden]),
    'isn''t live', 'an artist who isn''t live is refused');
  PERFORM tests.refuses(format('SELECT public.admin_save_the_weekly(%L, NULL, %L, %L)', v_monday,
      ARRAY[v_photo, v_photo, v_photo2, v_photo2], '{}'),
    'up to three looks', 'more than three looks is refused');
  PERFORM tests.refuses(format('SELECT public.admin_the_weekly(%L)', date '2027-01-05'),
    'starts on a Monday', 'a week that doesn''t start on a Monday is refused');
  PERFORM tests.sign_out();
END $$;

ROLLBACK;
