-- Admin → Live: "Needs you" came back as bare numbers ([6]) instead of rows.
--
-- In admin_live() the needs subquery aliased admin_live_needs() as `n`, which
-- is also the name of its count column, so to_jsonb(n) read the column, not
-- the row. The app then had no `what` to show or key by. The alias is now `x`;
-- nothing else changes. Redefined from the live definition, with an md5 guard.

BEGIN;

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM supabase_migrations.schema_migrations WHERE version > '20261220210000') THEN
    RAISE EXCEPTION 'A newer migration is already applied; renumber admin_live_needs_rows above it.';
  END IF;
  IF md5(pg_get_functiondef('public.admin_live(integer,integer)'::regprocedure)) <> 'fb2178bb303c9dc9658a65f72c440249' THEN
    RAISE EXCEPTION 'admin_live changed on live since this was written; redefine from the live version.';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.admin_live(p_days integer DEFAULT 7, p_limit integer DEFAULT 300)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
DECLARE
  v_days integer := greatest(1, least(coalesce(p_days, 7), 30));
BEGIN
  IF NOT public.is_cerviced_admin() THEN
    RAISE EXCEPTION 'Only CERVICED admins can see this.';
  END IF;

  RETURN jsonb_build_object(
    'generated_at', now(),
    'needs', coalesce((SELECT jsonb_agg(to_jsonb(x) ORDER BY x.ord) FROM public.admin_live_needs() x WHERE x.n > 0), '[]'::jsonb),
    'today', coalesce((SELECT jsonb_agg(to_jsonb(t) ORDER BY t.ord) FROM public.admin_live_today() t), '[]'::jsonb),
    'events', coalesce((SELECT jsonb_agg(to_jsonb(e) ORDER BY e.at DESC)
                          FROM public.admin_live_events(now() - make_interval(days => v_days), p_limit) e), '[]'::jsonb)
  );
END;
$function$;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261220210000', 'admin_live_needs_rows')
ON CONFLICT (version) DO NOTHING;

COMMIT;
