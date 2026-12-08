-- Optional General answers. The existing users-row RLS governs client access.
BEGIN;

ALTER TABLE public.users
  ADD COLUMN beauty_meaning text[] NOT NULL DEFAULT '{}'::text[];

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261208131725', 'beauty_profile_relationship')
ON CONFLICT DO NOTHING;

COMMIT;
