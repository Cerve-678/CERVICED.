-- A fingerprint of the public schema: one row per kind of object, with a count
-- and an md5 over every object's definition. Read-only. Run it against live
-- (`supabase db query --linked -f supabase/tests/catalog/fingerprint.sql`) and
-- scripts/sql-harness.sh prints it for the clean build, so the two can be
-- compared: matching rows mean the clean build has the same objects, defined
-- the same way, as production.
WITH parts(kind, item) AS (
  SELECT 'columns', c.table_name || '.' || c.column_name || ':' || c.data_type || ':' ||
         c.is_nullable || ':' || COALESCE(c.column_default, '')
    FROM information_schema.columns c
   WHERE c.table_schema = 'public'
  UNION ALL
  SELECT 'functions', p.proname || '(' || pg_get_function_identity_arguments(p.oid) || '):' ||
         md5(pg_get_functiondef(p.oid))
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public' AND p.prokind IN ('f', 'p')
     AND NOT EXISTS (SELECT 1 FROM pg_depend d WHERE d.objid = p.oid AND d.deptype = 'e')
  UNION ALL
  SELECT 'policies', pol.tablename || '.' || pol.policyname || ':' || pol.cmd || ':' ||
         array_to_string(pol.roles, ',') || ':' || COALESCE(pol.qual, '') || ':' || COALESCE(pol.with_check, '')
    FROM pg_policies pol
   WHERE pol.schemaname IN ('public', 'storage')
  UNION ALL
  SELECT 'triggers', c.relname || '.' || t.tgname || ':' || pg_get_triggerdef(t.oid)
    FROM pg_trigger t JOIN pg_class c ON c.oid = t.tgrelid JOIN pg_namespace n ON n.oid = c.relnamespace
   WHERE n.nspname = 'public' AND NOT t.tgisinternal
  UNION ALL
  SELECT 'views', v.viewname || ':' || md5(v.definition)
    FROM pg_views v
   WHERE v.schemaname = 'public'
  UNION ALL
  SELECT 'cron jobs', j.jobname || ':' || j.schedule || ':' || j.command
    FROM cron.job j
)
SELECT kind, count(*) AS objects, md5(string_agg(item, E'\n' ORDER BY item)) AS fingerprint
  FROM parts
 GROUP BY kind
 ORDER BY kind;
