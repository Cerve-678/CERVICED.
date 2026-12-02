-- A welcome notification for new clients and new providers.
--
-- Frontier: live 20261202120000 (2026-12-02). Check the lock in
-- MIGRATION_OWNER.md and re-check max(version) before applying.
--
-- Decided with the user 2026-12-02:
--   - New sign-ups only. Nobody who already has an account is sent one.
--   - A plain notice like terms_updated: no button, the row opens the normal
--     pop-up, and a push tap opens Notifications.
--   - Wording is the user's own (title "Welcome to CERVICED"), spelling
--     tidied:
--       client:   This is where the ultimate beauty maintenance experience
--                 begins. From your everyday essentials to your next big
--                 event, consider your beauty routine taken care of. Book all
--                 your favourite services, create your beauty maintenance
--                 reminders and manage your maintenance days like a pro.
--       provider: You're now part of a dedicated space for beauty
--                 maintenance. Make it your space, showcase your expertise
--                 and become someone's go-to beauty professional. Happy to
--                 have you on board! Complete your profile to go live and get
--                 booked.
--
-- What this adds:
--   - notification type welcome, added to notifications_type_check by reading
--     the live list (refuses to rebuild if it reads fewer than 50).
--     send-push-notification needs no change: a type in neither preference
--     map always pushes.
--   - notify_welcome_client(): AFTER INSERT OR UPDATE OF has_client_profile on
--     users. Fires when the client hat appears: at client sign-up, or when a
--     provider adds a client profile.
--   - notify_welcome_provider(): AFTER INSERT OR UPDATE OF user_id on
--     providers. Fires when a provider row gets its owner: at provider sign-up,
--     or when someone claims a directory listing (those have no user_id).
--   - Each sends at most one welcome per user per hat, ever. A failure to write
--     the notification is only a warning, so it can never stop a sign-up.

BEGIN;

DO $$
DECLARE
  v_def   text;
  v_types text[];
BEGIN
  SELECT pg_get_constraintdef(oid) INTO v_def
    FROM pg_constraint
   WHERE conrelid = 'public.notifications'::regclass AND conname = 'notifications_type_check';
  IF v_def IS NULL THEN
    RAISE EXCEPTION 'notifications_type_check not found; refusing to rebuild it blind';
  END IF;

  IF v_def ~ '''\{[a-z_,]+\}''' THEN
    v_types := (substring(v_def from '''(\{[a-z_,]+\})'''))::text[];
  ELSE
    SELECT array_agg(DISTINCT r.m[1]) INTO v_types
      FROM regexp_matches(v_def, '''([a-z_]+)''::text', 'g') AS r(m);
  END IF;
  IF COALESCE(array_length(v_types, 1), 0) < 50 THEN
    RAISE EXCEPTION 'read only % types from notifications_type_check; refusing to rebuild it',
      COALESCE(array_length(v_types, 1), 0);
  END IF;

  v_types := ARRAY(
    SELECT DISTINCT t FROM unnest(v_types || ARRAY['welcome']) AS t ORDER BY t
  );
  ALTER TABLE public.notifications DROP CONSTRAINT notifications_type_check;
  EXECUTE format(
    'ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check CHECK (type = ANY (%L::text[]))',
    v_types);
END $$;

-- One welcome per user per hat. Shared by both triggers.
CREATE OR REPLACE FUNCTION public.send_welcome_notification(p_user_id uuid, p_role text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF p_user_id IS NULL OR p_role NOT IN ('client', 'provider') THEN
    RETURN;
  END IF;
  IF EXISTS (
    SELECT 1 FROM public.notifications n
     WHERE n.user_id = p_user_id AND n.type = 'welcome' AND n.recipient_role = p_role
  ) THEN
    RETURN;
  END IF;

  INSERT INTO public.notifications
    (user_id, type, title, message, priority, is_actionable, recipient_role)
  VALUES (
    p_user_id, 'welcome', 'Welcome to CERVICED',
    CASE p_role
      WHEN 'client' THEN
        'This is where the ultimate beauty maintenance experience begins. From your everyday essentials to your next big event, consider your beauty routine taken care of. Book all your favourite services, create your beauty maintenance reminders and manage your maintenance days like a pro.'
      ELSE
        'You''re now part of a dedicated space for beauty maintenance. Make it your space, showcase your expertise and become someone''s go-to beauty professional. Happy to have you on board! Complete your profile to go live and get booked.'
    END,
    'medium', FALSE, p_role
  );
EXCEPTION WHEN OTHERS THEN
  -- A welcome is never worth a failed sign-up.
  RAISE WARNING 'welcome notification not sent for % (%): %', p_user_id, p_role, SQLERRM;
END;
$function$;

REVOKE ALL ON FUNCTION public.send_welcome_notification(uuid, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_welcome_client()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF COALESCE(NEW.has_client_profile, false)
     AND (TG_OP = 'INSERT' OR NOT COALESCE(OLD.has_client_profile, false)) THEN
    PERFORM public.send_welcome_notification(NEW.id, 'client');
  END IF;
  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.notify_welcome_client() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.notify_welcome_provider()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.user_id IS NOT NULL
     AND (TG_OP = 'INSERT' OR OLD.user_id IS DISTINCT FROM NEW.user_id) THEN
    PERFORM public.send_welcome_notification(NEW.user_id, 'provider');
  END IF;
  RETURN NULL;
END;
$function$;

REVOKE ALL ON FUNCTION public.notify_welcome_provider() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS users_welcome_client ON public.users;
CREATE TRIGGER users_welcome_client
  AFTER INSERT OR UPDATE OF has_client_profile ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.notify_welcome_client();

DROP TRIGGER IF EXISTS providers_welcome_provider ON public.providers;
CREATE TRIGGER providers_welcome_provider
  AFTER INSERT OR UPDATE OF user_id ON public.providers
  FOR EACH ROW EXECUTE FUNCTION public.notify_welcome_provider();

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261202200000', 'welcome_notifications')
ON CONFLICT (version) DO NOTHING;

COMMIT;
