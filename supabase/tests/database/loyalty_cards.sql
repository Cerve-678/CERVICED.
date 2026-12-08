-- Loyalty cards (20261208200000): stamps land by themselves when a booking is
-- completed or by the artist's hand, one per day, a full card becomes a
-- reward on the terms the client started on, and prepare_checkout takes that
-- reward off the next booking with the artist. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

-- Every row written in this one transaction shares now(), so a notification
-- is found by what it carries, never by "the newest".

CREATE FUNCTION tests.complete(p_booking uuid) RETURNS void
LANGUAGE sql AS $$ UPDATE public.bookings SET status = 'completed' WHERE id = $1 $$;

CREATE FUNCTION tests.stamps(p_client uuid, p_provider uuid) RETURNS integer
LANGUAGE sql AS $$
  SELECT count(*)::integer FROM public.loyalty_stamps s
    JOIN public.loyalty_memberships m ON m.id = s.membership_id
   WHERE m.client_id = $1 AND m.provider_id = $2 AND s.reward_id IS NULL
$$;

CREATE FUNCTION tests.rewards(p_client uuid, p_provider uuid) RETURNS integer
LANGUAGE sql AS $$
  SELECT count(*)::integer FROM public.loyalty_rewards
   WHERE client_id = $1 AND provider_id = $2 AND given_in_person_at IS NULL
$$;

CREATE FUNCTION tests.card(p_provider uuid, p_visits integer, p_type text, p_value numeric,
                           p_service_ids uuid[] DEFAULT '{}') RETURNS void
LANGUAGE sql AS $$
  INSERT INTO public.loyalty_cards (provider_id, visits_required, reward_type, reward_value, service_ids)
  VALUES ($1, $2, $3, $4, $5)
  ON CONFLICT (provider_id) DO UPDATE SET visits_required = EXCLUDED.visits_required,
    reward_type = EXCLUDED.reward_type, reward_value = EXCLUDED.reward_value,
    service_ids = EXCLUDED.service_ids
$$;

CREATE FUNCTION tests.day(p_offset integer) RETURNS jsonb
LANGUAGE sql AS $$ SELECT jsonb_build_object('booking_date', (current_date + $1)::text) $$;

-- ── Completed bookings fill the card, then it becomes a reward ──────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Jess');
  v_provider uuid := tests.make_provider();
  v_b uuid;
  i integer;
BEGIN
  PERFORM tests.card(v_provider, 4, 'percent', 50);

  v_b := tests.paid_booking(v_client, v_provider, tests.day(7));
  PERFORM tests.is(tests.stamps(v_client, v_provider), 0, 'a booking that isn''t completed adds no stamp');
  PERFORM tests.complete(v_b);
  PERFORM tests.is(tests.stamps(v_client, v_provider), 1, 'completing a booking adds a stamp');
  PERFORM tests.is((SELECT message FROM public.notifications
                     WHERE user_id = v_client AND type = 'loyalty_stamp'),  -- the only one so far
                   'That''s 1 of 4. 3 more visits and you get 50% off your next booking.',
                   'and tells the client how far along they are');

  -- A second service the same day is the same visit.
  v_b := tests.paid_booking(v_client, v_provider, tests.day(7) || '{"booking_time": "14:00"}');
  PERFORM tests.complete(v_b);
  PERFORM tests.is(tests.stamps(v_client, v_provider), 1, 'two bookings on one day are one stamp');

  FOR i IN 8..10 LOOP
    PERFORM tests.complete(tests.paid_booking(v_client, v_provider, tests.day(i)));
  END LOOP;
  PERFORM tests.is(tests.rewards(v_client, v_provider), 1, 'the fourth visit fills the card and makes a reward');
  PERFORM tests.is(tests.stamps(v_client, v_provider), 0, 'and the next round starts empty');
  PERFORM tests.is((SELECT message FROM public.notifications
                     WHERE user_id = v_client AND type = 'loyalty_stamp' AND metadata ? 'reward_id'),
                   'Your card is full: 50% off your next booking with Test Studio.',
                   'the client is told the card is full');
END $$;

-- ── Only services that count ────────────────────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Ada');
  v_provider uuid := tests.make_provider();
  v_other uuid;
BEGIN
  INSERT INTO public.services (provider_id, category_name, name, price, duration_minutes, is_active)
  VALUES (v_provider, 'Nails', 'Removal', 10, 30, true) RETURNING id INTO v_other;
  -- Adding a service re-checks go-live readiness and switches the bare
  -- fixture off (see tests.make_provider).
  UPDATE public.providers SET has_gone_live = true WHERE id = v_provider;
  PERFORM tests.card(v_provider, 5, 'amount', 10, ARRAY[v_other]);
  PERFORM tests.complete(tests.paid_booking(v_client, v_provider, tests.day(7)));
  PERFORM tests.is(tests.stamps(v_client, v_provider), 0, 'a service the artist left off the card adds no stamp');
END $$;

-- ── No card, or a card switched off ─────────────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Bo');
  v_provider uuid := tests.make_provider();
BEGIN
  PERFORM tests.complete(tests.paid_booking(v_client, v_provider, tests.day(7)));
  PERFORM tests.is((SELECT count(*)::integer FROM public.loyalty_memberships WHERE client_id = v_client), 0,
    'an artist without a card gives no card');
  PERFORM tests.card(v_provider, 4, 'percent', 20);
  UPDATE public.loyalty_cards SET is_active = false WHERE provider_id = v_provider;
  PERFORM tests.complete(tests.paid_booking(v_client, v_provider, tests.day(8)));
  PERFORM tests.is(tests.stamps(v_client, v_provider), 0, 'a card switched off adds no stamps');
END $$;

-- ── The deal a client started on holds for their round ──────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Cy');
  v_provider uuid := tests.make_provider();
  i integer;
BEGIN
  PERFORM tests.card(v_provider, 4, 'percent', 50);
  PERFORM tests.complete(tests.paid_booking(v_client, v_provider, tests.day(7)));
  PERFORM tests.card(v_provider, 8, 'amount', 5);
  FOR i IN 8..10 LOOP
    PERFORM tests.complete(tests.paid_booking(v_client, v_provider, tests.day(i)));
  END LOOP;
  PERFORM tests.is(tests.rewards(v_client, v_provider), 1,
    'changing the card mid-round doesn''t move the client''s goalposts');
  PERFORM tests.is((SELECT reward_type || ' ' || reward_value::text FROM public.loyalty_rewards WHERE client_id = v_client),
    'percent 50.00', 'and the reward is the one they started on');
  PERFORM tests.is((SELECT visits_required FROM public.loyalty_memberships WHERE client_id = v_client), 8,
    'the next round is on the card as it is now');
END $$;

-- ── Stamps by hand ──────────────────────────────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Dee');
  v_stranger uuid := tests.make_user('Eve');
  v_provider uuid := tests.make_provider();
  v_other_provider uuid := tests.make_provider();
  v_pending uuid;
BEGIN
  PERFORM tests.card(v_provider, 6, 'percent', 50);
  -- A request she hasn't accepted doesn't make someone her client.
  v_pending := tests.paid_booking(v_client, v_provider, tests.day(7));
  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM tests.refuses(format('SELECT public.add_loyalty_stamp_by_hand(%L)', v_client),
    'one of your clients', 'a request she hasn''t accepted doesn''t count');
  PERFORM tests.sign_out();
  UPDATE public.bookings SET status = 'confirmed' WHERE id = v_pending;

  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM public.add_loyalty_stamp_by_hand(v_client);
  PERFORM tests.sign_out();
  PERFORM tests.is(tests.stamps(v_client, v_provider), 1, 'the artist can add a stamp for one of her clients');
  PERFORM tests.is((SELECT source || ' ' || (added_by = tests.provider_user(v_provider))::text
                      FROM public.loyalty_stamps s JOIN public.loyalty_memberships m ON m.id = s.membership_id
                     WHERE m.client_id = v_client), 'manual true',
    'and the stamp records that she added it by hand');

  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM tests.refuses(format('SELECT public.add_loyalty_stamp_by_hand(%L)', v_client),
    'already have a stamp for today', 'a second hand stamp the same day is refused');
  PERFORM tests.refuses(format('SELECT public.add_loyalty_stamp_by_hand(%L)', v_stranger),
    'one of your clients', 'a stamp for someone who has never booked with her is refused');
  PERFORM tests.sign_out();

  PERFORM tests.sign_in(tests.provider_user(v_other_provider));
  PERFORM tests.refuses(format('SELECT public.add_loyalty_stamp_by_hand(%L)', v_client),
    'Turn on your loyalty card', 'an artist without a card can''t add stamps');
  PERFORM tests.sign_out();

  -- Each side sees only its own.
  PERFORM tests.sign_in(v_stranger);
  PERFORM tests.is((SELECT count(*)::integer FROM public.loyalty_stamps), 0, 'nobody else can read the stamps');
  PERFORM tests.is((SELECT count(*)::integer FROM public.get_loyalty_cards()), 0, 'or the card');
  PERFORM tests.refuses('INSERT INTO public.loyalty_stamps (membership_id, source, stamped_on) SELECT id, ''manual'', current_date FROM public.loyalty_memberships',
    'permission denied', 'and a client can''t write a stamp');
  PERFORM tests.sign_out();
  PERFORM tests.sign_in(v_client);
  PERFORM tests.is((SELECT stamps FROM public.get_loyalty_cards()), 1, 'the client reads their own card');
  PERFORM tests.sign_out();
  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM tests.is((SELECT stamps FROM public.get_loyalty_cards(v_client)), 1, 'the artist reads her card with that client');
  PERFORM tests.sign_out();
  PERFORM tests.sign_in(tests.provider_user(v_other_provider));
  PERFORM tests.is((SELECT count(*)::integer FROM public.get_loyalty_cards(v_client)), 0,
    'another artist can''t read it');
  PERFORM tests.sign_out();
END $$;

-- ── A reward given in person ────────────────────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Fay');
  v_provider uuid := tests.make_provider();
  v_reward uuid;
  i integer;
BEGIN
  PERFORM tests.card(v_provider, 4, 'amount', 7.5);
  FOR i IN 7..10 LOOP
    PERFORM tests.complete(tests.paid_booking(v_client, v_provider, tests.day(i)));
  END LOOP;
  PERFORM tests.is((SELECT message FROM public.notifications
                     WHERE user_id = v_client AND type = 'loyalty_stamp' AND metadata ? 'reward_id'),
                   'Your card is full: £7.50 off your next booking with Test Studio.',
                   'an amount reads in pounds and pence');
  SELECT id INTO v_reward FROM public.loyalty_rewards WHERE client_id = v_client;

  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(format('SELECT public.mark_loyalty_reward_given(%L)', v_reward),
    'already been used', 'a client can''t mark their own reward given');
  PERFORM tests.sign_out();

  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM public.mark_loyalty_reward_given(v_reward);
  PERFORM tests.refuses(format('SELECT public.mark_loyalty_reward_given(%L)', v_reward),
    'already been used', 'a reward can only be given once');
  PERFORM tests.sign_out();
  PERFORM tests.is(tests.rewards(v_client, v_provider), 0, 'the artist marks it given in person');
END $$;

-- ── A capped percentage says so ─────────────────────────────────────────────
DO $$
BEGIN
  PERFORM tests.is(public.loyalty_reward_phrase('percent', 50, 30), '50% off (up to £30)',
    'a capped percentage names its cap');
  PERFORM tests.is(public.loyalty_reward_phrase('percent', 12.5, NULL), '12.5% off', 'an uncapped one doesn''t');
END $$;

-- ── Keeping a card before the first visit ───────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Gil');
  v_provider uuid := tests.make_provider();
BEGIN
  PERFORM tests.card(v_provider, 6, 'percent', 50);
  PERFORM tests.sign_in(v_client);
  PERFORM public.keep_loyalty_card(v_provider);
  PERFORM public.keep_loyalty_card(v_provider);
  PERFORM tests.is((SELECT count(*)::integer FROM public.get_loyalty_cards()), 1,
    'a client can keep an artist''s card before visiting, once');
  PERFORM tests.sign_out();
  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM tests.refuses(format('SELECT public.keep_loyalty_card(%L)', v_provider),
    'your own loyalty card', 'an artist can''t keep her own card');
  PERFORM tests.sign_out();
END $$;

-- ═════════════════════════════════════════════════════════════════════════════
-- The reward at checkout
-- ═════════════════════════════════════════════════════════════════════════════
CREATE FUNCTION tests.earn(p_client uuid, p_provider uuid, p_visits integer, p_from_day integer) RETURNS void
LANGUAGE plpgsql AS $$
DECLARE i integer;
BEGIN
  FOR i IN 0..p_visits - 1 LOOP
    PERFORM tests.complete(tests.paid_booking(p_client, p_provider, tests.day(p_from_day + i)));
  END LOOP;
END $$;

-- prepare_checkout as the client; returns the checkout's id.
CREATE FUNCTION tests.prepare(p_client uuid, p_items jsonb) RETURNS uuid
LANGUAGE plpgsql AS $$
DECLARE v_batch uuid;
BEGIN
  PERFORM tests.sign_in(p_client);
  SELECT c.checkout_batch_id INTO v_batch FROM public.prepare_checkout(p_items) c;
  PERFORM tests.sign_out();
  RETURN v_batch;
END $$;

-- What the card is charged, before CERVICED's platform fee.
CREATE FUNCTION tests.due(p_batch uuid) RETURNS numeric
LANGUAGE sql AS $$ SELECT amount_due - platform_fee FROM public.checkout_batches WHERE id = $1 $$;

CREATE FUNCTION tests.held(p_batch uuid, p_service uuid DEFAULT NULL) RETURNS public.bookings
LANGUAGE sql AS $$
  SELECT b.* FROM public.bookings b
   WHERE b.hold_batch_id = $1 AND ($2 IS NULL OR b.service_id = $2)
   ORDER BY b.booking_time LIMIT 1
$$;

CREATE FUNCTION tests.ready(p_client uuid, p_provider uuid) RETURNS integer
LANGUAGE plpgsql AS $$
DECLARE v integer;
BEGIN
  PERFORM tests.sign_in(p_client);
  SELECT cardinality(c.ready_reward_ids) INTO v FROM public.get_loyalty_cards(NULL, p_provider) c;
  PERFORM tests.sign_out();
  RETURN v;
END $$;

-- ── A full card comes off the next booking, without a code ──────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Hana');
  v_provider uuid := tests.make_provider();
  v_batch uuid;
  v_second uuid;
  v_b uuid;
  v_reward uuid;
BEGIN
  PERFORM tests.card(v_provider, 4, 'percent', 50);
  PERFORM tests.earn(v_client, v_provider, 4, 7);
  PERFORM tests.is(tests.ready(v_client, v_provider), 1, 'four visits make one reward');
  SELECT id INTO v_reward FROM public.loyalty_rewards WHERE client_id = v_client AND provider_id = v_provider;

  v_batch := tests.prepare(v_client, jsonb_build_array(tests.item(v_provider, tests.day(20))));
  PERFORM tests.is(tests.due(v_batch), 17.15::numeric, 'the next booking with her is 50% off: £17.15 of £34.30');
  PERFORM tests.is((tests.held(v_batch)).loyalty_discount, 17.15::numeric(10,2), 'the reward is recorded on the booking');
  PERFORM tests.is((tests.held(v_batch)).base_price, 17.15::numeric(10,2),
    'base_price is stored after it, so the fee, payout and refund follow what was charged');
  PERFORM tests.is((tests.held(v_batch)).loyalty_reward_id, v_reward, 'the booking carries the reward');
  PERFORM tests.is((tests.held(v_batch)).notes, 'Loyalty card reward: −£17.15', 'and a note tells the artist why it''s less');
  PERFORM tests.is((SELECT loyalty_discount FROM public.checkout_batches WHERE id = v_batch), 17.15::numeric(10,2),
    'the checkout says what the reward took off');
  PERFORM tests.is(tests.ready(v_client, v_provider), 0, 'while it''s held for payment the card doesn''t show it as ready');

  -- Once a payment has started on it, another checkout can't have it.
  UPDATE public.checkout_batches SET payment_intent_id = 'pi_test_paying' WHERE id = v_batch;
  v_second := tests.prepare(v_client, jsonb_build_array(tests.item(v_provider, tests.day(21))));
  PERFORM tests.is(tests.due(v_second), 34.30::numeric, 'a second checkout while the first is being paid pays full price');

  PERFORM tests.sign_in(v_client);
  PERFORM public.cancel_checkout(v_second);
  PERFORM public.cancel_checkout(v_batch);
  PERFORM tests.sign_out();
  PERFORM tests.is(tests.ready(v_client, v_provider), 1, 'backing out of the checkout gives the reward back');

  -- An unpaid try the client walked away from doesn't keep it from a retry.
  v_batch := tests.prepare(v_client, jsonb_build_array(tests.item(v_provider, tests.day(24))));
  v_second := tests.prepare(v_client, jsonb_build_array(tests.item(v_provider, tests.day(25))));
  PERFORM tests.is(tests.due(v_second), 17.15::numeric, 'a retry from the cart gets the reward');
  PERFORM tests.is((SELECT status FROM public.checkout_batches WHERE id = v_batch), 'cancelled',
    'and the abandoned unpaid try is let go');
  PERFORM tests.sign_in(v_client);
  PERFORM public.cancel_checkout(v_second);
  PERFORM tests.sign_out();
  PERFORM tests.sign_in(v_client);
  PERFORM tests.is((SELECT c.next_reward_value FROM public.get_loyalty_cards(NULL, v_provider) c), 50.00::numeric,
    'with its terms, for the cart to show');
  PERFORM tests.sign_out();

  v_b := tests.paid_booking(v_client, v_provider, tests.day(22));
  PERFORM tests.is((SELECT loyalty_discount FROM public.bookings WHERE id = v_b), 17.15::numeric(10,2), 'a paid booking keeps it');
  PERFORM tests.is((SELECT loyalty_discount FROM public.client_bookings WHERE id = v_b), 17.15::numeric(10,2),
    'and the client''s own booking shows what it took off');
  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM tests.refuses(format('SELECT public.mark_loyalty_reward_given(%L)', v_reward),
    'already been used', 'a reward on a booking can''t also be given in person');
  PERFORM tests.sign_out();

  UPDATE public.bookings SET status = 'cancelled' WHERE id = v_b;
  PERFORM tests.is(tests.ready(v_client, v_provider), 1, 'a cancelled booking gives the reward back');

  v_b := tests.paid_booking(v_client, v_provider, tests.day(23));
  PERFORM tests.complete(v_b);
  PERFORM tests.is(tests.ready(v_client, v_provider), 0, 'once that visit is done the reward is spent');
  PERFORM tests.is(tests.stamps(v_client, v_provider), 1, 'and the visit is the first stamp of the next card');
END $$;

-- ── Only her bookings, only services that count, never twice ────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Ines');
  v_provider uuid := tests.make_provider();
  v_elsewhere uuid := tests.make_provider();
  v_cheap uuid;
  v_gel uuid;
  v_batch uuid;
BEGIN
  v_gel := tests.service_of(v_provider);
  INSERT INTO public.services (provider_id, category_name, name, price, duration_minutes, is_active)
  VALUES (v_provider, 'Nails', 'File and polish', 10, 30, true) RETURNING id INTO v_cheap;
  -- Adding a service re-checks go-live readiness and switches the bare
  -- fixture off (see tests.make_provider).
  UPDATE public.providers SET has_gone_live = true WHERE id = v_provider;
  PERFORM tests.card(v_provider, 4, 'percent', 50);
  PERFORM tests.earn(v_client, v_provider, 4, 7);

  -- Another artist's booking in the same checkout pays full price.
  v_batch := tests.prepare(v_client, jsonb_build_array(
    tests.item(v_elsewhere, tests.day(30)),
    tests.item(v_provider, tests.day(30) || jsonb_build_object('service_id', v_cheap, 'booking_time', '09:00')),
    tests.item(v_provider, tests.day(30) || '{"booking_time": "12:00"}')));
  PERFORM tests.is(tests.due(v_batch), (34.30 + 10 + 17.15)::numeric,
    'it goes on the service it takes most off, only with the artist who owes it');
  PERFORM tests.is((tests.held(v_batch, v_cheap)).loyalty_discount, 0.00::numeric(10,2), 'not on the cheaper one too');
  PERFORM tests.sign_in(v_client);
  PERFORM public.cancel_checkout(v_batch);
  PERFORM tests.sign_out();

  -- Only on a service the reward covers.
  UPDATE public.loyalty_rewards SET service_ids = ARRAY[v_cheap] WHERE client_id = v_client;
  v_batch := tests.prepare(v_client, jsonb_build_array(tests.item(v_provider, tests.day(29))));
  PERFORM tests.is(tests.due(v_batch), 34.30::numeric, 'a service the card doesn''t cover pays full price');
  PERFORM tests.sign_in(v_client);
  PERFORM public.cancel_checkout(v_batch);
  PERFORM tests.sign_out();
  UPDATE public.loyalty_rewards SET service_ids = '{}' WHERE client_id = v_client;

  -- Never with a promo code on the same service.
  INSERT INTO public.promotions (provider_id, title, promo_code, discount_percent, valid_until)
  VALUES (v_provider, 'Ten off', 'TENOFF', 10, current_date + 60);
  v_batch := tests.prepare(v_client, jsonb_build_array(tests.item(v_provider, tests.day(27) || '{"promo_code": "TENOFF"}')));
  PERFORM tests.is(tests.due(v_batch), 30.87::numeric, 'a promo code and the reward don''t stack: the code alone applies');
  PERFORM tests.is((tests.held(v_batch)).loyalty_reward_id, NULL::uuid, 'and the reward waits for the next booking');
  PERFORM tests.sign_in(v_client);
  PERFORM public.cancel_checkout(v_batch);
  PERFORM tests.sign_out();

  -- A provider can't put a client's reward on a booking she makes herself.
  PERFORM set_config('role', 'service_role', true);
  INSERT INTO public.bookings (user_id, provider_id, service_id, status, booking_date, booking_time,
                               end_time, payment_type, base_price, amount_paid,
                               provider_name_snapshot, service_name_snapshot,
                               loyalty_reward_id, loyalty_discount)
  SELECT v_client, v_provider, v_gel, 'confirmed', current_date + 28, '10:00', '11:00', 'full', 34.30, 34.30,
         'Test Studio', 'Gel Manicure', r.id, 17.15
    FROM public.loyalty_rewards r WHERE r.client_id = v_client;
  PERFORM tests.sign_out();
  PERFORM tests.is(tests.ready(v_client, v_provider), 1, 'a booking inserted with a reward on it doesn''t take the reward');
END $$;

-- ── Fees follow the price after the reward ─────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Kit');
  v_provider uuid := tests.make_provider(
    '{"depositRequired": true, "depositType": "percentage", "depositAmount": 20, "noShowAction": "half", "cancelPenalty": "half"}');
  v_batch uuid;
  v_b public.bookings;
  v_id uuid;
BEGIN
  PERFORM tests.card(v_provider, 4, 'percent', 50);
  PERFORM tests.earn(v_client, v_provider, 4, 7);
  v_batch := tests.prepare(v_client, jsonb_build_array(tests.item(v_provider, tests.day(30) || '{"use_deposit": true}')));
  v_b := tests.held(v_batch);
  PERFORM tests.is(v_b.loyalty_discount, 17.15::numeric(10,2), 'the reward is on this deposit booking');
  PERFORM tests.is(v_b.no_show_fee_pence,
    public.booking_half_price_balance_pence(v_b.payment_type, v_b.base_price, v_b.add_ons_total, v_b.deposit_amount),
    'a no-show fee is worked out on the price after the reward');
  PERFORM tests.ok(v_b.no_show_fee_pence < public.booking_half_price_balance_pence('deposit', 34.30, 0, 6.86),
    'not on the full price');
  PERFORM tests.is(v_b.late_cancel_fee_pence,
    public.booking_late_cancel_fee_pence('half', v_b.payment_type, v_b.base_price, v_b.add_ons_total, v_b.deposit_amount,
      public.cancel_notice_hours((SELECT cancellation_notice_hours FROM public.providers WHERE id = v_provider),
                                 (SELECT booking_policies FROM public.providers WHERE id = v_provider))),
    'and so is the late cancellation fee');
  PERFORM tests.sign_in(v_client);
  PERFORM public.cancel_checkout(v_batch);
  PERFORM tests.sign_out();

  -- Paid for, it's a real booking: the fees stay as agreed.
  v_id := tests.paid_booking(v_client, v_provider, tests.day(29) || '{"use_deposit": true}');
  SELECT * INTO v_b FROM public.bookings WHERE id = v_id;
  PERFORM tests.is(v_b.loyalty_discount, 17.15::numeric(10,2), 'paid for with the reward on it');
  UPDATE public.bookings SET loyalty_discount = 0 WHERE id = v_id;
  PERFORM tests.is((SELECT no_show_fee_pence FROM public.bookings WHERE id = v_id), v_b.no_show_fee_pence,
    'after checkout the fees are frozen again');
END $$;

-- ── Caps, deposits, and a reward that covers everything ─────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Jo');
  v_deposits uuid := tests.make_provider('{"depositRequired": true, "depositType": "percentage", "depositAmount": 25}');
  v_capped uuid := tests.make_provider();
  v_free uuid := tests.make_provider();
  v_batch uuid;
BEGIN
  PERFORM tests.card(v_deposits, 4, 'percent', 50);
  PERFORM tests.earn(v_client, v_deposits, 4, 7);
  v_batch := tests.prepare(v_client, jsonb_build_array(tests.item(v_deposits, tests.day(30) || '{"use_deposit": true}')));
  -- £34.30 - £17.15 = £17.15; 25% of that is £4.2875, so £4.29.
  PERFORM tests.is(tests.due(v_batch), 4.29::numeric, 'the deposit is worked out on the price after the reward');
  PERFORM tests.is((tests.held(v_batch)).remaining_balance, 12.86::numeric(10,2), 'and so is what''s left to pay');

  PERFORM tests.card(v_capped, 4, 'percent', 50);
  UPDATE public.loyalty_cards SET reward_cap = 10 WHERE provider_id = v_capped;
  PERFORM tests.earn(v_client, v_capped, 4, 11);
  v_batch := tests.prepare(v_client, jsonb_build_array(tests.item(v_capped, tests.day(30))));
  PERFORM tests.is(tests.due(v_batch), 24.30::numeric, 'a capped percentage takes off no more than its cap');

  PERFORM tests.card(v_free, 4, 'amount', 40);
  PERFORM tests.earn(v_client, v_free, 4, 15);
  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(format('SELECT public.prepare_checkout(%L)', jsonb_build_array(tests.item(v_free, tests.day(29)))),
    'covers the whole booking', 'a reward worth the whole booking is refused plainly, and kept');
  PERFORM tests.sign_out();
  PERFORM tests.is(tests.ready(v_client, v_free), 1, 'the refused checkout didn''t spend it');
END $$;

ROLLBACK;
