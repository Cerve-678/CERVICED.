-- GENERATED FROM THE LINKED CERVICED SUPABASE PROJECT.
-- Remote version: 20260904010250
-- Remote name: tighten_cron_run_history_retention
-- Recovered 2026-12-07 from supabase_migrations.schema_migrations.statements: applied live
-- (via the MCP/CLI) but never saved to the repo. Do not edit; create a new migration for changes.
-- pg_cron does not prune cron.job_run_details automatically. At the current
-- schedule volume, seven days retains roughly 18k rows, so keep three days of
-- diagnostics instead and remove the existing backlog immediately.

select cron.schedule(
  'purge-cron-run-history',
  '17 4 * * *',
  $$delete from cron.job_run_details where end_time < now() - interval '3 days'$$
);

delete from cron.job_run_details
where end_time < now() - interval '3 days';
