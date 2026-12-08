-- Optional General answer: music taste (genres, plus Podcasts). Multi-select.
-- The existing users-row RLS governs client access; providers don't read it.
BEGIN;

ALTER TABLE public.users
  ADD COLUMN music_taste text[] NOT NULL DEFAULT '{}'::text[];

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261208150000', 'beauty_profile_music_taste')
ON CONFLICT DO NOTHING;

COMMIT;
