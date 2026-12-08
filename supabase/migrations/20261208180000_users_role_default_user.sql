-- users.role defaulted to 'client', a value its own check (users_role_check:
-- 'user' or 'provider') refuses, so any insert that left the role out failed.
-- None does today (sign-up and admin-create-account name it), so no row
-- changes: this makes the default one the column accepts. 'user' is a client
-- account, as everywhere else ('provider' is set when they register).
BEGIN;

DO $$
BEGIN
  -- Stop if live has moved on from what this was written against.
  IF (SELECT column_default FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'users' AND column_name = 'role')
     IS DISTINCT FROM '''client''::text' THEN
    RAISE EXCEPTION 'users.role default is no longer ''client''; re-check before applying';
  END IF;
  IF (SELECT pg_get_constraintdef(oid) FROM pg_constraint WHERE conname = 'users_role_check')
     IS DISTINCT FROM 'CHECK ((role = ANY (ARRAY[''user''::text, ''provider''::text])))' THEN
    RAISE EXCEPTION 'users_role_check has changed; re-check before applying';
  END IF;
END $$;

ALTER TABLE public.users ALTER COLUMN role SET DEFAULT 'user';

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261208180000', 'users_role_default_user')
ON CONFLICT DO NOTHING;

COMMIT;
