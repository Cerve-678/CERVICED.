-- Loyalty cards (20261208170000): stamps land by themselves when a booking is
-- completed or by the artist's hand, one per day, and a full card becomes a
-- reward on the terms the client started on. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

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
                     WHERE user_id = v_client AND type = 'loyalty_stamp' ORDER BY created_at DESC LIMIT 1),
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
                     WHERE user_id = v_client AND type = 'loyalty_stamp' ORDER BY created_at DESC LIMIT 1),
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
                     WHERE user_id = v_client AND type = 'loyalty_stamp' ORDER BY created_at DESC LIMIT 1),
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

ROLLBACK;
