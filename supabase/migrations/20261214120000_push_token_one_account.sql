-- A phone's push token belongs to one account at a time.
--
-- users.push_token was written straight onto the signed-in user's row, and
-- nothing took it off any other row holding the same token. A phone that had
-- been signed into another account kept that account's row pointing at it,
-- so send-push-notification delivered that account's notifications (client
-- bookings included) to the wrong phone. Found 2026-12-14: one phone's token
-- on three provider accounts, two of them set up on it and handed over.
--
-- claim_push_token(p_token) is now the only way the app writes the token. In
-- ONE statement it puts the token on the caller's row and clears it from
-- every other row that holds it. A client can't do that itself: RLS lets it
-- update only its own row, which is why this is SECURITY DEFINER. Null (or
-- no argument) releases the caller's own token at sign-out and touches no
-- other row.
--
-- Safe to expose: a token is an unguessable Expo id, and RLS lets a user read
-- only their own users row, so nobody can learn another account's token to
-- claim it away. Only Expo-shaped tokens are accepted.
--
-- Rows already sharing a token are NOT cleared here: the owner decides which
-- ones to clear. A later claim by the phone does clear them.

BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc
     WHERE proname = 'claim_push_token' AND pronamespace = 'public'::regnamespace
  ) THEN
    RAISE EXCEPTION 'claim_push_token already exists live; re-read it before replacing it';
  END IF;
END $$;

-- The clearing (and send-push-notification's DeviceNotRegistered cleanup,
-- which also matches on the token) look rows up by token.
CREATE INDEX IF NOT EXISTS users_push_token_idx
  ON public.users (push_token)
  WHERE push_token IS NOT NULL;

CREATE FUNCTION public.claim_push_token(p_token text DEFAULT NULL)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_token text := NULLIF(btrim(p_token), '');
  v_changed integer;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Not signed in' USING ERRCODE = '42501';
  END IF;
  IF v_token IS NOT NULL
     AND (length(v_token) > 200 OR v_token !~ '^Expo(nent)?PushToken\[[^]]+\]$') THEN
    RAISE EXCEPTION 'That is not a push token' USING ERRCODE = '22023';
  END IF;

  -- Two accounts claiming the same token at once queue here, so the second
  -- sees the first's write and exactly one row ends up holding it.
  IF v_token IS NOT NULL THEN
    PERFORM pg_advisory_xact_lock(hashtext('claim_push_token:' || v_token));
  END IF;

  -- Rows already right are left alone: no row version, no WAL, when the app
  -- re-registers on every foreground with an unchanged token.
  UPDATE public.users
     SET push_token = CASE WHEN id = v_uid THEN v_token ELSE NULL END
   WHERE (id = v_uid AND push_token IS DISTINCT FROM v_token)
      OR (v_token IS NOT NULL AND push_token = v_token AND id <> v_uid);

  GET DIAGNOSTICS v_changed = ROW_COUNT;
  RETURN v_changed > 0;
END;
$function$;

COMMENT ON FUNCTION public.claim_push_token(text) IS
  'Puts this phone''s Expo push token on the caller''s users row and clears it from every other row, in one statement. Null releases the caller''s own token only. Returns true if any row changed.';

REVOKE ALL ON FUNCTION public.claim_push_token(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.claim_push_token(text) TO authenticated;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261214120000', 'push_token_one_account')
ON CONFLICT (version) DO NOTHING;

COMMIT;
