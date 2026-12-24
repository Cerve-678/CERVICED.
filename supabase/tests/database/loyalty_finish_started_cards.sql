-- A card that's off still lets clients finish the one they started
-- (20261224120000). Nobody new starts one, and a round that fills while the
-- card is off doesn't start the next. Run by scripts/sql-harness.sh.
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

CREATE FUNCTION tests.day(p_offset integer) RETURNS jsonb
LANGUAGE sql AS $$ SELECT jsonb_build_object('booking_date', (current_date + $1)::text) $$;

-- ── Part way through: the round still fills, then stops ─────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Nia');
  v_provider uuid := tests.make_provider();
  v_b uuid;
BEGIN
  INSERT INTO public.loyalty_cards (provider_id, visits_required, reward_type, reward_value)
  VALUES (v_provider, 4, 'percent', 20);
  PERFORM tests.complete(tests.paid_booking(v_client, v_provider, tests.day(7)));
  PERFORM tests.complete(tests.paid_booking(v_client, v_provider, tests.day(8)));
  PERFORM tests.is(tests.stamps(v_client, v_provider), 2, 'two stamps while the card is on');

  UPDATE public.loyalty_cards SET is_active = false WHERE provider_id = v_provider;
  PERFORM tests.is(public.loyalty_check_in_line(v_provider, v_client, 'Amara'),
    'Your loyalty card with Amara is on 2 of 4. 2 more visits and you get 20% off your next booking.',
    'with the card off, the check-in still says where they are');

  PERFORM tests.complete(tests.paid_booking(v_client, v_provider, tests.day(9)));
  PERFORM tests.is(tests.stamps(v_client, v_provider), 3, 'with the card off, a started card still gets stamps');

  -- The fourth visit is stamped by her hand, today, from Clientele.
  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM public.add_loyalty_stamp_by_hand(v_client);
  PERFORM tests.sign_out();
  PERFORM tests.is(tests.rewards(v_client, v_provider), 1, 'and fills into a reward');
  PERFORM tests.is(tests.stamps(v_client, v_provider), 0, 'which closes the round');

  PERFORM tests.is(public.loyalty_check_in_line(v_provider, v_client, 'Amara'),
    'Your loyalty card with Amara is full: 20% off your next booking.',
    'the reward is still owed with the card off');

  -- The next booking takes the reward off, as it always has, and its visit
  -- doesn't start a new card.
  v_b := tests.paid_booking(v_client, v_provider, tests.day(10));
  PERFORM tests.is((SELECT loyalty_reward_id IS NOT NULL FROM public.bookings WHERE id = v_b), true,
    'the next booking takes the reward with the card off');
  PERFORM tests.complete(v_b);
  PERFORM tests.is(tests.stamps(v_client, v_provider), 0, 'a filled card doesn''t start another while the card is off');
END $$;

-- ── Not started: nothing begins while the card is off ───────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Oli');
  v_provider uuid := tests.make_provider();
  v_b uuid;
BEGIN
  INSERT INTO public.loyalty_cards (provider_id, visits_required, reward_type, reward_value, stamping, is_active)
  VALUES (v_provider, 4, 'amount', 10, 'manual', false);
  v_b := tests.paid_booking(v_client, v_provider);
  SET CONSTRAINTS ALL IMMEDIATE;
  ALTER TABLE public.bookings DISABLE TRIGGER before_booking_enforce_bookability;
  UPDATE public.bookings SET status = 'confirmed', booking_date = current_date - 1 WHERE id = v_b;
  ALTER TABLE public.bookings ENABLE TRIGGER before_booking_enforce_bookability;

  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM tests.is((SELECT count(*)::integer FROM public.get_booking_loyalty(v_b)), 0,
    'the booking shows no card for someone who hasn''t started');
  PERFORM tests.refuses(format('SELECT public.add_loyalty_stamp_for_booking(%L)', v_b),
    'Only clients who''ve already started', 'a booking can''t start a card');
  PERFORM tests.refuses(format('SELECT public.add_loyalty_stamp_by_hand(%L)', v_client),
    'Only clients who''ve already started', 'nor can Clientele');
  PERFORM tests.sign_out();
  PERFORM tests.is(public.loyalty_check_in_line(v_provider, v_client, 'Amara'), NULL,
    'and the check-in offers no card');
END $$;

-- ── By you, off, part way through: the booking screen still stamps ──────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Pip');
  v_provider uuid := tests.make_provider();
  v_b uuid;
  v_row record;
BEGIN
  INSERT INTO public.loyalty_cards (provider_id, visits_required, reward_type, reward_value, stamping)
  VALUES (v_provider, 4, 'percent', 50, 'manual');
  v_b := tests.paid_booking(v_client, v_provider, tests.day(7));
  PERFORM tests.complete(v_b);
  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM public.add_loyalty_stamp_by_hand(v_client);
  PERFORM tests.sign_out();
  UPDATE public.loyalty_cards SET is_active = false WHERE provider_id = v_provider;

  v_b := tests.paid_booking(v_client, v_provider, tests.day(8));
  SET CONSTRAINTS ALL IMMEDIATE;
  ALTER TABLE public.bookings DISABLE TRIGGER before_booking_enforce_bookability;
  UPDATE public.bookings SET status = 'confirmed', booking_date = current_date - 1 WHERE id = v_b;
  ALTER TABLE public.bookings ENABLE TRIGGER before_booking_enforce_bookability;

  PERFORM tests.sign_in(tests.provider_user(v_provider));
  SELECT * INTO v_row FROM public.get_booking_loyalty(v_b);
  PERFORM tests.is(v_row.stamps || '/' || v_row.visits_required || ' ' || v_row.stamped::text, '1/4 false',
    'the booking still shows a started card with the card off');
  PERFORM public.add_loyalty_stamp_for_booking(v_b);
  PERFORM tests.sign_out();
  PERFORM tests.is(tests.stamps(v_client, v_provider), 2, 'and she can stamp it');
END $$;

-- ── Who can call the helper ─────────────────────────────────────────────────
DO $$
BEGIN
  PERFORM tests.is(has_function_privilege('anon', 'public.loyalty_card_open_for(uuid,uuid)', 'EXECUTE'), false,
    'anon can''t ask who a card is open to');
  PERFORM tests.is(has_function_privilege('authenticated', 'public.loyalty_card_open_for(uuid,uuid)', 'EXECUTE'), false,
    'nor can a signed-in user');
END $$;

ROLLBACK;
