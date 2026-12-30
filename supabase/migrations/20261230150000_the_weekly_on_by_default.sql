-- The Weekly: a once-a-week email to clients, on by default (owner,
-- 2026-12-30: "on if u have the app with account", then "yh" to turning it
-- on for every existing account).
--
-- It reuses the client's existing `weeklySummary` switch, which nothing has
-- ever read, so every account holds it as false today. That false can't be
-- told apart from someone who switched the old "Weekly Summary" off, so the
-- owner's call turns it on for both.
--
-- Under-18s stay off. "Under 18" is public.social_is_minor, the app's existing
-- rule, which also counts an account with no birth date as under 18 until one
-- is given. The sender (not built yet) must check the same rule at send time,
-- because a new account starts with the switch on before its age is known.
--
-- The legal-flagger's notes on 2026-12-30: on-by-default contradicts the live
-- Privacy Policy ("We only send marketing … if you have agreed"), and PECR
-- needs consent for marketing email to anyone who hasn't bought through the
-- app. Nothing is sent by this migration; the first send waits on the policy.
--
-- 1. New accounts start with weeklySummary true.
-- 2. Every change to the switch is recorded in marketing_email_choices with
--    when, how (default / backfill / settings, or whatever a later sender sets
--    in cerviced.choice_source) and the wording version, so who was opted in
--    by default and who chose can be shown later.
-- 3. Existing accounts that aren't under 18 are turned on, recorded as
--    'backfill'.

BEGIN;

ALTER TABLE public.users
  ALTER COLUMN notification_preferences
  SET DEFAULT '{"promotions": false, "newProviders": true, "weeklySummary": true, "bookingConfirm": true, "bookingUpdates": true, "bookingReminder": true}'::jsonb;

CREATE TABLE public.marketing_email_choices (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id         uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  email_kind      text NOT NULL DEFAULT 'the_weekly' CHECK (email_kind IN ('the_weekly')),
  subscribed      boolean NOT NULL,
  source          text NOT NULL CHECK (source IN ('default', 'backfill', 'settings', 'unsubscribe_link')),
  wording_version text NOT NULL,
  created_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX marketing_email_choices_user_idx
  ON public.marketing_email_choices (user_id, created_at DESC);

ALTER TABLE public.marketing_email_choices ENABLE ROW LEVEL SECURITY;

-- A client can see their own record. Nobody writes it from the app: only the
-- trigger below (SECURITY DEFINER) does.
CREATE POLICY marketing_email_choices_own_read ON public.marketing_email_choices
  FOR SELECT TO authenticated USING (user_id = auth.uid());

REVOKE ALL ON public.marketing_email_choices FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON public.marketing_email_choices FROM authenticated;
GRANT SELECT ON public.marketing_email_choices TO authenticated;

CREATE OR REPLACE FUNCTION public.record_marketing_email_choice()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_new boolean := coalesce((NEW.notification_preferences->>'weeklySummary')::boolean, false);
  v_old boolean;
  v_source text := nullif(current_setting('cerviced.choice_source', true), '');
BEGIN
  IF TG_OP = 'UPDATE' THEN
    v_old := coalesce((OLD.notification_preferences->>'weeklySummary')::boolean, false);
    IF v_old = v_new THEN
      RETURN NEW;
    END IF;
  END IF;

  INSERT INTO public.marketing_email_choices (user_id, subscribed, source, wording_version)
  VALUES (
    NEW.id,
    v_new,
    coalesce(v_source, CASE WHEN TG_OP = 'INSERT' THEN 'default' ELSE 'settings' END),
    'the-weekly-2026-12-30'
  );
  RETURN NEW;
END;
$function$;

REVOKE ALL ON FUNCTION public.record_marketing_email_choice() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER users_record_marketing_email_choice
  AFTER INSERT OR UPDATE OF notification_preferences ON public.users
  FOR EACH ROW EXECUTE FUNCTION public.record_marketing_email_choice();

-- Existing accounts: on, unless under 18 (or age not given).
SELECT set_config('cerviced.choice_source', 'backfill', true);

UPDATE public.users u
SET notification_preferences = u.notification_preferences || '{"weeklySummary": true}'::jsonb
WHERE coalesce((u.notification_preferences->>'weeklySummary')::boolean, false) = false
  AND NOT public.social_is_minor(u.id);

SELECT set_config('cerviced.choice_source', '', true);

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261230150000', 'the_weekly_on_by_default')
ON CONFLICT (version) DO NOTHING;

COMMIT;
