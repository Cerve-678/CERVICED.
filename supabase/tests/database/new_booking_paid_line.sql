-- A provider's "New Booking" notice says what the client paid (their share,
-- not CERVICED's fee) and names add-ons with a "+"; a request says how much
-- is held. Money the app didn't take is never claimed.
-- 20261223120000_new_booking_says_what_was_paid.sql. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

CREATE FUNCTION tests.provider_notice(p_provider uuid, p_booking uuid) RETURNS text
LANGUAGE sql AS $$
  SELECT message FROM public.notifications
   WHERE user_id = tests.provider_user(p_provider) AND booking_id = p_booking
   ORDER BY created_at DESC LIMIT 1
$$;

-- ── Paid in full, with an add-on, auto-accept ──────────────────────────────
DO $$
DECLARE
  v_provider uuid := tests.make_provider();
  v_add_on uuid;
  v_booking uuid;
  v_msg text;
BEGIN
  UPDATE public.providers SET auto_accept_bookings = true WHERE id = v_provider;
  INSERT INTO public.service_add_ons (service_id, name, price)
  VALUES (tests.service_of(v_provider), 'Nail art', 5.50) RETURNING id INTO v_add_on;
  v_booking := tests.paid_booking(tests.make_user('Ada'), v_provider,
    jsonb_build_object('add_on_ids', jsonb_build_array(v_add_on)));
  v_msg := tests.provider_notice(v_provider, v_booking);
  PERFORM tests.ok(v_msg LIKE '% booked Gel Manicure + Nail art for %',
    'the provider''s notice names the add-on with a +: ' || v_msg);
  PERFORM tests.ok(v_msg LIKE '% and paid £39.80 in full. Check their client profile%',
    'and says what was paid in full (£34.30 + £5.50): ' || v_msg);

  -- CERVICED's fee is the client's, not the provider's: it isn't counted.
  -- (service_charge is server-owned, so the test reads it, never sets it.)
  PERFORM tests.ok((SELECT service_charge > 0 AND amount_paid - service_charge = 39.80
                      FROM public.bookings WHERE id = v_booking),
    'the client paid a booking fee on top, and the £39.80 above leaves it out');
END $$;

-- ── A deposit ──────────────────────────────────────────────────────────────
DO $$
DECLARE
  v_provider uuid := tests.make_provider('{"depositType": "fixed", "depositAmount": 10}');
  v_booking uuid;
BEGIN
  UPDATE public.providers SET auto_accept_bookings = true WHERE id = v_provider;
  v_booking := tests.paid_booking(tests.make_user('Bea'), v_provider, '{"use_deposit": true}');
  PERFORM tests.ok(tests.provider_notice(v_provider, v_booking)
                   LIKE '% booked Gel Manicure for % and paid a £10.00 deposit. Check their client profile%',
    'a deposit reads "and paid a £10.00 deposit"');
END $$;

-- ── A request: says what's held, and once accepted, names it as booked ─────
DO $$
DECLARE
  v_provider uuid := tests.make_provider();
  v_booking uuid := tests.paid_booking(tests.make_user('Cy'), v_provider);
BEGIN
  PERFORM tests.ok(tests.provider_notice(v_provider, v_booking) NOT LIKE '% and paid %',
    'a request isn''t told anything was paid');
  UPDATE public.bookings SET payment_status = 'authorised' WHERE id = v_booking;
  PERFORM tests.is(public.booking_paid_words(v_booking, true), 'Their £34.30 payment',
    'a held card reads "Their £34.30 payment" (is held on their card…)');
  PERFORM tests.is(public.booking_paid_words(v_booking, false), NULL::text,
    'and money only held is never called paid');
END $$;

-- ── Money the app didn't take is never claimed ─────────────────────────────
DO $$
DECLARE
  v_provider uuid := tests.make_provider();
  v_booking uuid := tests.paid_booking(tests.make_user('Di'), v_provider);
BEGIN
  UPDATE public.bookings SET payment_intent_id = NULL, payment_status = 'fully_paid' WHERE id = v_booking;
  PERFORM tests.is(public.booking_paid_words(v_booking, false), NULL::text,
    'no Stripe payment on the row: nothing is said to be paid');
END $$;

-- Only the notice functions call the helpers.
SELECT tests.ok(NOT has_function_privilege('authenticated', 'public.booking_paid_words(uuid, boolean)', 'EXECUTE'),
  'a signed-in user can''t call booking_paid_words');

ROLLBACK;
