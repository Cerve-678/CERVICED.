-- The day-after check-in ends with the artist's loyalty card line
-- (20261209100000): an offer when the client has no card with her, where
-- they are when they do, and the reward when the card is full. Run by
-- scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

-- Deferred checks on bookings run at once, so the trigger can be switched
-- off below to date a visit yesterday (this transaction is rolled back).
SET CONSTRAINTS ALL IMMEDIATE;

CREATE FUNCTION tests.card(p_provider uuid, p_visits integer, p_type text, p_value numeric,
                           p_cap numeric DEFAULT NULL) RETURNS void
LANGUAGE sql AS $$
  INSERT INTO public.loyalty_cards (provider_id, visits_required, reward_type, reward_value, reward_cap)
  VALUES ($1, $2, $3, $4, $5)
  ON CONFLICT (provider_id) DO UPDATE SET visits_required = EXCLUDED.visits_required,
    reward_type = EXCLUDED.reward_type, reward_value = EXCLUDED.reward_value,
    reward_cap = EXCLUDED.reward_cap, is_active = true
$$;

-- A paid booking, marked done: the card stamps itself.
CREATE FUNCTION tests.visit(p_client uuid, p_provider uuid, p_day integer) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE v_id uuid;
BEGIN
  v_id := tests.paid_booking(p_client, p_provider,
            jsonb_build_object('booking_date', (current_date + p_day)::text));
  UPDATE public.bookings SET status = 'completed' WHERE id = v_id;
  RETURN v_id;
END $$;

CREATE FUNCTION tests.line(p_provider uuid, p_client uuid) RETURNS text
LANGUAGE sql AS $$ SELECT public.loyalty_check_in_line($1, $2, 'Amara') $$;

DO $$
DECLARE
  v_client uuid := tests.make_user('Rio');
  v_provider uuid := tests.make_provider();
  v_booking uuid;
  v_message text;
BEGIN
  PERFORM tests.is(tests.line(v_provider, v_client), NULL::text, 'no card, no line');

  PERFORM tests.card(v_provider, 4, 'percent', 50);
  PERFORM tests.is(tests.line(v_provider, v_client),
    'Amara has a loyalty card: after 4 visits, 50% off your next booking.',
    'a client without her card is offered it');

  PERFORM tests.visit(v_client, v_provider, 3);
  PERFORM tests.is(tests.line(v_provider, v_client),
    'Your loyalty card with Amara is on 1 of 4. 3 more visits and you get 50% off your next booking.',
    'a client with her card hears where they are');

  PERFORM tests.visit(v_client, v_provider, 4);
  PERFORM tests.visit(v_client, v_provider, 5);
  PERFORM tests.is(tests.line(v_provider, v_client),
    'Your loyalty card with Amara is on 3 of 4. 1 more visit and you get 50% off your next booking.',
    'one visit to go reads as one visit');

  -- The last visit is the one the check-in is about: yesterday.
  v_booking := tests.visit(v_client, v_provider, 6);
  PERFORM tests.is(tests.line(v_provider, v_client),
    'Your loyalty card with Amara is full: 50% off your next booking.',
    'a full card says what comes off the next booking');

  -- The artist switching her card off doesn't hide a reward still owed.
  UPDATE public.loyalty_cards SET is_active = false WHERE provider_id = v_provider;
  PERFORM tests.is(tests.line(v_provider, v_client),
    'Your loyalty card with Amara is full: 50% off your next booking.',
    'a reward still owed is mentioned with the card switched off');
  UPDATE public.loyalty_cards SET is_active = true WHERE provider_id = v_provider;

  -- In the check-in itself, after the feedback ask.
  UPDATE public.providers SET automation_settings = jsonb_build_object('postApptCheckIn', true),
         display_name = 'Amara'
   WHERE id = v_provider;
  ALTER TABLE public.bookings DISABLE TRIGGER before_booking_enforce_bookability;
  UPDATE public.bookings SET booking_date = current_date - 1 WHERE id = v_booking;
  ALTER TABLE public.bookings ENABLE TRIGGER before_booking_enforce_bookability;
  PERFORM public.process_post_appt_check_ins();
  SELECT message INTO v_message FROM public.notifications
   WHERE booking_id = v_booking AND metadata->>'kind' = 'post_appt_check_in';
  PERFORM tests.is(v_message,
    'How are you getting on after your Gel Manicure? If you have a moment, leave Amara some personal feedback on your visit. '
      || 'Your loyalty card with Amara is full: 50% off your next booking.',
    'the check-in ends with the loyalty line');
END $$;

-- A cap is spelled out, and an artist without a card sends the check-in as before.
DO $$
DECLARE
  v_client uuid := tests.make_user('Sol');
  v_capped uuid := tests.make_provider();
  v_plain uuid := tests.make_provider();
  v_booking uuid;
  v_message text;
BEGIN
  PERFORM tests.card(v_capped, 6, 'percent', 50, 30);
  PERFORM tests.is(tests.line(v_capped, v_client),
    'Amara has a loyalty card: after 6 visits, 50% off (up to £30) your next booking.',
    'a capped reward says its cap');

  v_booking := tests.visit(v_client, v_plain, 3);
  UPDATE public.providers SET automation_settings = jsonb_build_object('postApptCheckIn', true),
         display_name = 'Bea'
   WHERE id = v_plain;
  ALTER TABLE public.bookings DISABLE TRIGGER before_booking_enforce_bookability;
  UPDATE public.bookings SET booking_date = current_date - 1 WHERE id = v_booking;
  ALTER TABLE public.bookings ENABLE TRIGGER before_booking_enforce_bookability;
  PERFORM public.process_post_appt_check_ins();
  SELECT message INTO v_message FROM public.notifications
   WHERE booking_id = v_booking AND metadata->>'kind' = 'post_appt_check_in';
  PERFORM tests.is(v_message,
    'How are you getting on after your Gel Manicure? If you have a moment, leave Bea some personal feedback on your visit.',
    'no card, the check-in is unchanged');
END $$;

-- Only the database calls the helper.
DO $$
BEGIN
  PERFORM tests.is(has_function_privilege('authenticated', 'public.loyalty_check_in_line(uuid, uuid, text)', 'EXECUTE'),
    false, 'clients can''t call the line helper');
  PERFORM tests.is(has_function_privilege('anon', 'public.loyalty_check_in_line(uuid, uuid, text)', 'EXECUTE'),
    false, 'nor can anyone signed out');
END $$;

ROLLBACK;
