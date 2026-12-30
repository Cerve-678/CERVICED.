-- The Weekly: what goes in each week's email, picked by hand in Admin
-- (owner, 2026-12-30: "You pick everything"). The app doesn't record when a
-- look was saved, and few artists join in a given week, so nothing here is
-- worked out from saves: an admin chooses the look of the week, up to three
-- more looks and up to two new artists, from live providers only.
--
-- One row per week, keyed by that week's Monday. Nobody reads or writes the
-- table directly: the two functions below refuse anyone who isn't an admin,
-- and the the-weekly edge function reads it with the service role.

BEGIN;

CREATE TABLE public.the_weekly_issues (
  week_of          date PRIMARY KEY CHECK (extract(isodow FROM week_of) = 1),
  hero_item_id     uuid REFERENCES public.portfolio_items(id) ON DELETE SET NULL,
  look_item_ids    uuid[] NOT NULL DEFAULT '{}' CHECK (cardinality(look_item_ids) <= 3),
  new_provider_ids uuid[] NOT NULL DEFAULT '{}' CHECK (cardinality(new_provider_ids) <= 2),
  updated_by       uuid REFERENCES public.users(id) ON DELETE SET NULL,
  updated_at       timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.the_weekly_issues ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.the_weekly_issues FROM anon, authenticated;

-- The week's picks plus everything an admin can pick from: photos and
-- providers of live, active providers only (has_gone_live: these go to
-- clients), newest first.
CREATE OR REPLACE FUNCTION public.admin_the_weekly(p_week date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NOT public.is_cerviced_admin() THEN
    RAISE EXCEPTION 'Only CERVICED admins can do this.';
  END IF;
  IF extract(isodow FROM p_week) <> 1 THEN
    RAISE EXCEPTION 'A week starts on a Monday.';
  END IF;

  RETURN jsonb_build_object(
    'week_of', p_week,
    'issue', (
      SELECT jsonb_build_object(
        'hero_item_id', i.hero_item_id,
        'look_item_ids', to_jsonb(i.look_item_ids),
        'new_provider_ids', to_jsonb(i.new_provider_ids),
        'updated_at', i.updated_at)
      FROM public.the_weekly_issues i WHERE i.week_of = p_week),
    'photos', coalesce((
      SELECT jsonb_agg(x ORDER BY x.created_at DESC)
      FROM (
        SELECT pi.id, pi.image_url, pi.caption, pi.created_at,
               p.display_name AS provider_name, p.slug
        FROM public.portfolio_items pi
        JOIN public.providers p ON p.id = pi.provider_id
        WHERE p.has_gone_live AND coalesce(p.is_active, true)
        ORDER BY pi.created_at DESC NULLS LAST
        LIMIT 300
      ) x), '[]'::jsonb),
    'providers', coalesce((
      SELECT jsonb_agg(y ORDER BY y.created_at DESC)
      FROM (
        SELECT p.id, p.display_name AS name, p.slug, p.logo_url, p.location_text, p.created_at
        FROM public.providers p
        WHERE p.has_gone_live AND coalesce(p.is_active, true)
        ORDER BY p.created_at DESC NULLS LAST
        LIMIT 100
      ) y), '[]'::jsonb)
  );
END;
$function$;

CREATE OR REPLACE FUNCTION public.admin_save_the_weekly(
  p_week date,
  p_hero_item_id uuid,
  p_look_item_ids uuid[],
  p_new_provider_ids uuid[]
)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_looks uuid[] := coalesce(p_look_item_ids, '{}');
  v_new uuid[] := coalesce(p_new_provider_ids, '{}');
BEGIN
  IF NOT public.is_cerviced_admin() THEN
    RAISE EXCEPTION 'Only CERVICED admins can do this.';
  END IF;
  IF extract(isodow FROM p_week) <> 1 THEN
    RAISE EXCEPTION 'A week starts on a Monday.';
  END IF;
  IF cardinality(v_looks) > 3 THEN
    RAISE EXCEPTION 'Pick up to three looks.';
  END IF;
  IF cardinality(v_new) > 2 THEN
    RAISE EXCEPTION 'Pick up to two new artists.';
  END IF;

  -- Every photo must belong to a live, active provider.
  IF EXISTS (
    SELECT 1 FROM unnest(array_append(v_looks, p_hero_item_id)) AS t(id)
    WHERE t.id IS NOT NULL AND NOT EXISTS (
      SELECT 1 FROM public.portfolio_items pi
      JOIN public.providers p ON p.id = pi.provider_id
      WHERE pi.id = t.id AND p.has_gone_live AND coalesce(p.is_active, true))
  ) THEN
    RAISE EXCEPTION 'One of those photos is no longer on a live page.';
  END IF;
  IF EXISTS (
    SELECT 1 FROM unnest(v_new) AS t(id)
    WHERE NOT EXISTS (
      SELECT 1 FROM public.providers p
      WHERE p.id = t.id AND p.has_gone_live AND coalesce(p.is_active, true))
  ) THEN
    RAISE EXCEPTION 'One of those artists isn''t live.';
  END IF;

  INSERT INTO public.the_weekly_issues (week_of, hero_item_id, look_item_ids, new_provider_ids, updated_by, updated_at)
  VALUES (p_week, p_hero_item_id, v_looks, v_new, auth.uid(), now())
  ON CONFLICT (week_of) DO UPDATE SET
    hero_item_id = EXCLUDED.hero_item_id,
    look_item_ids = EXCLUDED.look_item_ids,
    new_provider_ids = EXCLUDED.new_provider_ids,
    updated_by = EXCLUDED.updated_by,
    updated_at = EXCLUDED.updated_at;
END;
$function$;

REVOKE ALL ON FUNCTION public.admin_the_weekly(date) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_save_the_weekly(date, uuid, uuid[], uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_the_weekly(date) TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_save_the_weekly(date, uuid, uuid[], uuid[]) TO authenticated;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261230160000', 'the_weekly_issues')
ON CONFLICT (version) DO NOTHING;

COMMIT;
