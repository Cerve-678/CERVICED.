-- Optional General answer. The existing users-row RLS governs client access.
BEGIN;

ALTER TABLE public.users
  ADD COLUMN beauty_era text
  CONSTRAINT users_beauty_era_check
    CHECK (beauty_era IN (
      'My maintenance era', 'My soft life era', 'My reinvention era', 'My natural beauty era',
      'My budget-conscious era', 'My experimental era', 'My self-care era', 'My luxury era'
    ));

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261208131623', 'beauty_profile_era')
ON CONFLICT DO NOTHING;

COMMIT;
