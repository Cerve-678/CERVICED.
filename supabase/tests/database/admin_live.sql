-- admin_live (20261220190000): Admin → Live. Only a CERVICED admin can read
-- the feed, the readers behind it are the server's alone, it never names the
-- client, and going live now leaves a time behind. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_client uuid := tests.make_user('Ola Testclient');
  v_admin uuid := tests.make_user('Owner');
  v_provider uuid := tests.make_provider();
  v_booking uuid;
  v_feed jsonb;
BEGIN
  INSERT INTO public.admin_users (user_id, note) VALUES (v_admin, 'test');

  PERFORM tests.ok(
    (SELECT went_live_at IS NOT NULL FROM public.providers WHERE id = v_provider),
    'going live stamps went_live_at');
  UPDATE public.providers SET went_live_at = '2000-01-01' WHERE id = v_provider;
  PERFORM tests.ok(
    (SELECT went_live_at = now() FROM public.providers WHERE id = v_provider),
    'nobody can write a different time into it');
  UPDATE public.providers SET has_gone_live = false WHERE id = v_provider;
  UPDATE public.providers SET has_gone_live = true WHERE id = v_provider;
  PERFORM tests.ok(
    (SELECT went_live_at = now() FROM public.providers WHERE id = v_provider),
    'going back live stamps it again');

  v_booking := tests.paid_booking(v_client, v_provider);
  INSERT INTO public.notification_emails (notification_id, booking_id, type, outcome, detail)
  VALUES (gen_random_uuid(), v_booking, 'booking_reminder', 'failed', 'Invalid `to` field: ola.client@example.com is not valid');

  -- A client or provider is turned away.
  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses('SELECT public.admin_live(7, 50)', 'Only CERVICED admins', 'a client cannot open Live');
  PERFORM tests.refuses('SELECT count(*) FROM public.admin_live_events()', 'permission denied', 'or read the feed directly');
  PERFORM tests.refuses('SELECT count(*) FROM public.admin_live_needs()', 'permission denied', 'or what needs the owner');
  PERFORM tests.refuses('SELECT count(*) FROM public.admin_live_today()', 'permission denied', 'or today''s numbers');
  PERFORM tests.sign_out();

  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM tests.refuses('SELECT public.admin_live(7, 50)', 'Only CERVICED admins', 'a provider cannot open Live');
  PERFORM tests.sign_out();

  PERFORM set_config('role', 'anon', true);
  PERFORM tests.refuses('SELECT public.admin_live(7, 50)', 'permission denied', 'nor can a visitor');
  PERFORM tests.sign_out();

  -- Something that needs the owner, so "Needs you" has a row.
  UPDATE public.users SET deletion_requested_at = now() WHERE id = v_client;

  -- The owner sees it, and the client is never named.
  PERFORM tests.sign_in(v_admin);
  v_feed := public.admin_live(7, 300);
  PERFORM tests.sign_out();

  PERFORM tests.ok(jsonb_typeof(v_feed -> 'events') = 'array' AND jsonb_typeof(v_feed -> 'needs') = 'array' AND jsonb_typeof(v_feed -> 'today') = 'array',
    'an admin gets needs, today and events');
  PERFORM tests.ok(
    jsonb_array_length(v_feed -> 'needs') > 0
    AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_feed -> 'needs') x
                     WHERE jsonb_typeof(x) <> 'object' OR x ->> 'what' IS NULL OR (x ->> 'n')::int < 1),
    'each thing that needs the owner comes back as a named row with its count');
  PERFORM tests.ok(
    NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_feed -> 'today') x WHERE x ->> 'metric' IS NULL)
    AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(v_feed -> 'events') x WHERE x ->> 'what' IS NULL),
    'and so does every number for today and every event');
  PERFORM tests.ok(
    EXISTS (SELECT 1 FROM jsonb_array_elements(v_feed -> 'events') e
             WHERE e ->> 'what' = 'Payment received' AND e ->> 'area' = 'Money'),
    'the payment is in the feed');
  PERFORM tests.ok(
    EXISTS (SELECT 1 FROM jsonb_array_elements(v_feed -> 'events') e
             WHERE e ->> 'what' = 'Went live' AND e ->> 'who' = 'Test Studio'),
    'so is the provider going live');
  PERFORM tests.ok(strpos(v_feed::text, 'Ola') = 0 AND strpos(v_feed::text, '@test.invalid') = 0,
    'the client''s name and email appear nowhere');
  PERFORM tests.ok(
    EXISTS (SELECT 1 FROM jsonb_array_elements(v_feed -> 'events') e
             WHERE e ->> 'what' = 'Booking reminder email failed' AND e ->> 'detail' = 'Invalid `to` field: [address] is not valid')
    AND strpos(v_feed::text, 'example.com') = 0,
    'an address quoted in an email error is blanked out');
END $$;

ROLLBACK;
