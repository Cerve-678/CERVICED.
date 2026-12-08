-- Optional General answer. The existing users-row RLS governs client access.
BEGIN;

ALTER TABLE public.users
  ADD COLUMN personality_type text
  CONSTRAINT users_personality_type_check
    CHECK (personality_type IN ('Type A · The planner', 'Type B · The free spirit', 'Type C · The organised chaos'));

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261208131421', 'beauty_profile_personality_type')
ON CONFLICT DO NOTHING;

COMMIT;
