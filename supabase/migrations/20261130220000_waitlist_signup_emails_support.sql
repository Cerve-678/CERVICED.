-- Every new waitlist sign-up on cerviced.co is emailed to support@cerviced.co.
--
-- The website saves sign-ups straight into public.waitlist_signups with the
-- public anon key (20261110150000_waitlist_signups.sql). Until now nothing
-- told anyone a sign-up had arrived; they could only be found in the
-- dashboard. This AFTER INSERT trigger posts the new row's id to the
-- send-waitlist-signup-email edge function with the vault service key, the
-- same way queue_booking_update_email queues booking emails. The function
-- reads the row itself, so the email can only describe what was saved.
--
-- A sign-up must never fail because an email couldn't be queued: everything,
-- including the vault read, sits inside an exception block that only warns.
-- A repeat sign-up is refused by the unique index before any row exists, so
-- it never fires this.
--
-- SECURITY DEFINER because the inserting role is anon, which can't read the
-- vault. The function takes no arguments and only ever sends NEW.id.

BEGIN;

CREATE OR REPLACE FUNCTION public.queue_waitlist_signup_email()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_key text;
BEGIN
  BEGIN
    SELECT decrypted_secret INTO v_key
      FROM vault.decrypted_secrets
     WHERE name = 'service_role_key'
     LIMIT 1;

    IF v_key IS NULL OR v_key = '' OR v_key LIKE '<%' THEN
      RETURN NEW;
    END IF;

    PERFORM net.http_post(
      url     := 'https://ztrfpfvvejzaysrelmfm.supabase.co/functions/v1/send-waitlist-signup-email',
      headers := jsonb_build_object(
        'Content-Type',  'application/json',
        'Authorization', 'Bearer ' || v_key
      ),
      body    := jsonb_build_object('signupId', NEW.id),
      timeout_milliseconds := 15000
    );
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'queue_waitlist_signup_email: % for sign-up %', SQLERRM, NEW.id;
  END;
  RETURN NEW;
END;
$function$;

-- Trigger functions are never called directly; nobody needs EXECUTE.
REVOKE EXECUTE ON FUNCTION public.queue_waitlist_signup_email() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS waitlist_signup_email ON public.waitlist_signups;
CREATE TRIGGER waitlist_signup_email
  AFTER INSERT ON public.waitlist_signups
  FOR EACH ROW
  EXECUTE FUNCTION public.queue_waitlist_signup_email();

COMMIT;
