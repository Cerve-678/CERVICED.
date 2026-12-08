-- prepare_checkout prices every booking on the server: the app's numbers are
-- never trusted. These pin what a client is charged (docs/PAYMENTS_AND_LOGIC.md
-- §2) and what it refuses. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

CREATE TEMP TABLE result (label text PRIMARY KEY, batch_id uuid, amount_due numeric);
GRANT ALL ON result TO authenticated;

-- Prices one checkout as `client` and keeps what it returned under `label`.
CREATE FUNCTION tests.checkout(p_label text, p_client uuid, p_items jsonb) RETURNS numeric
LANGUAGE plpgsql AS $$
DECLARE
  v_batch uuid;
  v_due numeric;
BEGIN
  PERFORM tests.sign_in(p_client);
  SELECT c.checkout_batch_id, c.amount_due INTO v_batch, v_due FROM public.prepare_checkout(p_items) c;
  PERFORM tests.sign_out();
  INSERT INTO result VALUES (p_label, v_batch, v_due);
  RETURN v_due;
END $$;

CREATE FUNCTION tests.booking_in(p_label text) RETURNS public.bookings
LANGUAGE sql AS $$
  SELECT b.* FROM public.bookings b JOIN result r ON b.hold_batch_id = r.batch_id
   WHERE r.label = p_label ORDER BY b.booking_time LIMIT 1
$$;

-- ── What a signed-in client can see ─────────────────────────────────────────
DO $$
DECLARE
  v_provider uuid := tests.make_provider();
  v_service uuid := tests.service_of(v_provider);
BEGIN
  PERFORM tests.sign_in(tests.make_user('Zed'));
  PERFORM tests.ok(EXISTS (SELECT 1 FROM public.providers WHERE id = v_provider),
    'a signed-in client can see a live provider');
  PERFORM tests.ok(EXISTS (SELECT 1 FROM public.services WHERE id = v_service),
    'and that provider''s active service');
  PERFORM tests.sign_out();
END $$;

-- ── Pay in full ─────────────────────────────────────────────────────────────
SELECT tests.is(
  tests.checkout('full', tests.make_user('Ada'), jsonb_build_array(tests.item(tests.make_provider()))),
  34.30::numeric, 'paying in full charges the service price');
SELECT tests.is((tests.booking_in('full')).status, 'on_hold', 'the booking waits on_hold until the payment goes through');
SELECT tests.is((tests.booking_in('full')).payment_status, 'fully_paid', 'payment_status is fully_paid');
SELECT tests.is((tests.booking_in('full')).remaining_balance, 0.00::numeric(10,2), 'nothing is left to pay');

-- ── Deposits, in whole pence, rounded half up (#1068) ───────────────────────
-- 25% of £34.30 is £8.575: the client pays £8.58, as the app shows.
SELECT tests.is(
  tests.checkout('pct', tests.make_user('Bea'), jsonb_build_array(tests.item(
    tests.make_provider('{"depositRequired": true, "depositType": "percentage", "depositAmount": 25}'),
    '{"use_deposit": true}'))),
  8.58::numeric, 'a 25% deposit on £34.30 is £8.58 (half a penny rounds up)');
SELECT tests.is((tests.booking_in('pct')).remaining_balance, 25.72::numeric(10,2), 'the rest, £25.72, is owed at the appointment');
SELECT tests.is((tests.booking_in('pct')).payment_status, 'deposit_paid', 'payment_status is deposit_paid');

SELECT tests.is(
  tests.checkout('fixed', tests.make_user('Cat'), jsonb_build_array(tests.item(
    tests.make_provider('{"depositType": "fixed", "depositAmount": 10}'), '{"use_deposit": true}'))),
  10.00::numeric, 'a fixed £10 deposit charges £10');

SELECT tests.is(
  tests.checkout('capped', tests.make_user('Dot'), jsonb_build_array(tests.item(
    tests.make_provider('{"depositType": "fixed", "depositAmount": 50}'), '{"use_deposit": true}'))),
  34.30::numeric, 'a deposit larger than the price is capped at the price');

SELECT tests.is(
  tests.checkout('no-deposits', tests.make_user('Eve'), jsonb_build_array(tests.item(
    tests.make_provider('{"depositRequired": false, "depositAmount": 25}'), '{"use_deposit": true}'))),
  34.30::numeric, 'a provider who takes no deposits is paid in full, whatever the app asks');

SELECT tests.is(
  tests.checkout('deposit-only', tests.make_user('Fay'), jsonb_build_array(tests.item(
    tests.make_provider('{"depositOnly": true, "depositAmount": 20}'), '{"use_deposit": false}'))),
  6.86::numeric, 'a deposit-only provider takes the deposit (20% default of £34.30 = £6.86), whatever the app asks');

-- ── Several bookings, add-ons and promo codes, all priced from the database ─
DO $$
DECLARE
  v_provider uuid := tests.make_provider();
  v_service uuid := tests.service_of(v_provider);
  v_add_on uuid;
BEGIN
  INSERT INTO public.service_add_ons (service_id, name, price, extra_minutes)
  VALUES (v_service, 'Nail art', 5.50, 30) RETURNING id INTO v_add_on;
  PERFORM tests.checkout('two-with-add-on', tests.make_user('Gus'), jsonb_build_array(
    tests.item(v_provider, jsonb_build_object('add_on_ids', jsonb_build_array(v_add_on), 'booking_time', '10:00')),
    tests.item(v_provider, '{"booking_time": "14:00"}')));
END $$;
SELECT tests.is((SELECT amount_due FROM result WHERE label = 'two-with-add-on'), 74.10::numeric,
  'two bookings and a £5.50 add-on come to £34.30 + £5.50 + £34.30');
SELECT tests.is((tests.booking_in('two-with-add-on')).end_time, '11:30'::time,
  'the add-on''s extra 30 minutes are added to the appointment');

DO $$
DECLARE
  v_provider uuid := tests.make_provider();
BEGIN
  INSERT INTO public.promotions (provider_id, title, promo_code, discount_percent, valid_until)
  VALUES (v_provider, 'Ten off', 'TENOFF', 10, current_date + 30);
  PERFORM tests.checkout('promo', tests.make_user('Hal'),
    jsonb_build_array(tests.item(v_provider, '{"promo_code": "tenoff"}')));
END $$;
SELECT tests.is((SELECT amount_due FROM result WHERE label = 'promo'), 30.87::numeric,
  'a 10% code takes £3.43 off £34.30 (code matched in any case)');
SELECT tests.is((tests.booking_in('promo')).promo_discount, 3.43::numeric(10,2), 'the discount is recorded on the booking');
SELECT tests.is((tests.booking_in('promo')).base_price, 30.87::numeric(10,2),
  'base_price is stored discounted, so fees, payouts and refunds follow what was charged');

-- ── What it refuses ─────────────────────────────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Ivy');
  v_live uuid := tests.make_provider();
  v_hidden uuid := tests.make_provider();
  v_mobile uuid := tests.make_provider(p_business_type => 'mobile');
  v_free uuid := tests.make_provider();
  v_other_add_on uuid;
BEGIN
  UPDATE public.providers SET has_gone_live = false WHERE id = v_hidden;
  INSERT INTO public.service_add_ons (service_id, name, price)
  VALUES (tests.service_of(tests.make_provider()), 'Someone else''s add-on', 1) RETURNING id INTO v_other_add_on;
  INSERT INTO public.promotions (provider_id, title, promo_code, discount_percent, valid_until)
  VALUES (v_free, 'All free', 'FREE', 100, current_date + 30);

  PERFORM tests.refuses(format('SELECT public.prepare_checkout(%L)', jsonb_build_array(tests.item(v_live))),
    'Sign in is required', 'nobody signed in: refused');

  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(format('SELECT public.prepare_checkout(%L)', jsonb_build_array(tests.item(v_hidden))),
    'Provider is not available for booking', 'a provider who hasn''t gone live can''t be booked');
  PERFORM tests.refuses(format('SELECT public.prepare_checkout(%L)',
      jsonb_build_array(tests.item(v_live, '{"policy_accepted": false, "safety_ack": false}'))),
    'Please agree to the booking terms', 'the booking terms must be agreed');
  PERFORM tests.refuses(format('SELECT public.prepare_checkout(%L)',
      jsonb_build_array(tests.item(v_live, '{"policy_snapshot": {"cancelPenalty": "full"}}'))),
    'changed their booking policy', 'a client who saw different money terms is stopped, not charged under the new ones');
  PERFORM tests.refuses(format('SELECT public.prepare_checkout(%L)', jsonb_build_array(tests.item(v_mobile))),
    'needs the client''s address', 'a mobile booking needs the client''s address');
  PERFORM tests.refuses(format('SELECT public.prepare_checkout(%L)',
      jsonb_build_array(tests.item(v_live, jsonb_build_object('add_on_ids', jsonb_build_array(v_other_add_on))))),
    'add-ons are unavailable', 'another service''s add-on can''t be added');
  PERFORM tests.refuses(format('SELECT public.prepare_checkout(%L)',
      jsonb_build_array(tests.item(v_free, '{"promo_code": "FREE"}'))),
    'comes to £0', 'nothing to charge is refused plainly (Stripe can''t take £0)');
  PERFORM tests.sign_out();

  -- Someone else's held slot stays taken.
  PERFORM tests.checkout('first-in', tests.make_user('Jay'), jsonb_build_array(tests.item(v_live)));
  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(format('SELECT public.prepare_checkout(%L)', jsonb_build_array(tests.item(v_live))),
    'That time is no longer available', 'a time another client is paying for can''t be taken');
  PERFORM tests.sign_out();
END $$;

-- ── Only the payment turns a hold into a booking ────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Kit');
  v_batch uuid;
BEGIN
  PERFORM tests.checkout('pay', v_client, jsonb_build_array(tests.item(tests.make_provider())));
  SELECT batch_id INTO v_batch FROM result WHERE label = 'pay';

  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(format('SELECT public.finalize_checkout(%L, %L)', v_batch, 'pi_test'),
    'permission denied', 'a client can''t finalise their own checkout without paying');
  PERFORM tests.sign_out();

  UPDATE public.checkout_batches SET payment_intent_id = 'pi_test' WHERE id = v_batch;
  PERFORM set_config('role', 'service_role', true);
  PERFORM tests.refuses(format('SELECT public.finalize_checkout(%L, %L)', v_batch, 'pi_other'),
    'Payment does not match', 'a different payment can''t finalise this checkout');
  PERFORM public.finalize_checkout(v_batch, 'pi_test');
  PERFORM tests.sign_out();
END $$;
SELECT tests.is((SELECT status FROM public.bookings b JOIN result r ON r.label = 'pay'
                  JOIN public.checkout_batch_items i ON i.checkout_batch_id = r.batch_id AND i.booking_id = b.id),
  'pending', 'once paid, the booking is a request waiting for the provider');
SELECT tests.is((SELECT status FROM public.checkout_batches c JOIN result r ON r.batch_id = c.id AND r.label = 'pay'),
  'finalised', 'the checkout is finalised');

ROLLBACK;
