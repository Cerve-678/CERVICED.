-- notification_emails (20261220120000): the record of booking update emails
-- is the server's alone. A client or provider can neither read why an email
-- was skipped nor mark one as sent. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_client uuid := tests.make_user('Ola');
  v_notification uuid := gen_random_uuid();
BEGIN
  INSERT INTO public.notification_emails (notification_id, type, outcome, detail)
  VALUES (v_notification, 'address_released', 'skipped', 'venue not released');

  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(
    'SELECT count(*) FROM public.notification_emails',
    'permission denied',
    'a signed-in user cannot read the email record');
  PERFORM tests.refuses(
    format($q$INSERT INTO public.notification_emails (notification_id, type, outcome) VALUES (%L, 'booking_reminder', 'sent')$q$, gen_random_uuid()),
    'permission denied',
    'or write a "sent" row');
  PERFORM tests.refuses(
    format($q$UPDATE public.notification_emails SET outcome = 'sent' WHERE notification_id = %L$q$, v_notification),
    'permission denied',
    'or change one');
  PERFORM tests.sign_out();

  PERFORM set_config('role', 'anon', true);
  PERFORM tests.refuses(
    'SELECT count(*) FROM public.notification_emails',
    'permission denied',
    'a visitor cannot read it either');
  PERFORM tests.sign_out();

  PERFORM tests.refuses(
    format($q$INSERT INTO public.notification_emails (notification_id, type, outcome) VALUES (%L, 'booking_reminder', 'delivered')$q$, gen_random_uuid()),
    'notification_emails_outcome_check',
    'only sent, skipped or failed');
END $$;

ROLLBACK;
