-- Loyalty card stamping choice (20261215130000): on a 'manual' card nothing
-- stamps itself; the artist stamps a visit from its booking, once, after the
-- visit's day has come, for a service that counts; get_booking_loyalty shows
-- where the client is. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

CREATE FUNCTION tests.stamps(p_client uuid, p_provider uuid) RETURNS integer
LANGUAGE sql AS $$
  SELECT count(*)::integer FROM public.loyalty_stamps s
    JOIN public.loyalty_memberships m ON m.id = s.membership_id
   WHERE m.client_id = $1 AND m.provider_id = $2 AND s.reward_id IS NULL
$$;

CREATE FUNCTION tests.day(p_offset integer) RETURNS jsonb
LANGUAGE sql AS $$ SELECT jsonb_build_object('booking_date', (current_date + $1)::text) $$;

-- ── A new card stamps by itself, as before ──────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Fay');
  v_provider uuid := tests.make_provider();
  v_b uuid;
BEGIN
  INSERT INTO public.loyalty_cards (provider_id, visits_required, reward_type, reward_value)
  VALUES (v_provider, 6, 'percent', 50);
  PERFORM tests.is((SELECT stamping FROM public.loyalty_cards WHERE provider_id = v_provider), 'auto',
    'a card stamps by itself unless she says otherwise');
  v_b := tests.paid_booking(v_client, v_provider, tests.day(7));
  UPDATE public.bookings SET status = 'completed' WHERE id = v_b;
  PERFORM tests.is(tests.stamps(v_client, v_provider), 1, 'a completed booking still stamps itself');

  PERFORM tests.refuses(format('UPDATE public.loyalty_cards SET stamping = %L WHERE provider_id = %L', 'sometimes', v_provider),
    'loyalty_cards_stamping_check', 'only the two settings are allowed');
END $$;

-- ── By you: nothing stamps itself, she stamps the booking ───────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Gia');
  v_other uuid := tests.make_user('Hal');
  v_provider uuid := tests.make_provider();
  v_other_provider uuid := tests.make_provider();
  v_done uuid;
  v_today uuid;
  v_later uuid;
  v_pending uuid;
  v_row record;
BEGIN
  INSERT INTO public.loyalty_cards (provider_id, visits_required, reward_type, reward_value, stamping)
  VALUES (v_provider, 4, 'percent', 50, 'manual');

  v_done := tests.paid_booking(v_client, v_provider, tests.day(7));
  UPDATE public.bookings SET status = 'completed' WHERE id = v_done;
  PERFORM tests.is(tests.stamps(v_client, v_provider), 0, 'on a By you card a completed booking adds no stamp');

  -- Booked a week out (prepare_checkout won't take the past), then moved to
  -- yesterday with the bookability check off for that one update, as
  -- check_in_loyalty_line.sql does. SET CONSTRAINTS ALL IMMEDIATE first fires
  -- the deferred checks still queued, which ALTER TABLE won't run past:
  -- a visit that has happened.
  v_today := tests.paid_booking(v_client, v_provider, tests.day(8));
  SET CONSTRAINTS ALL IMMEDIATE;
  ALTER TABLE public.bookings DISABLE TRIGGER before_booking_enforce_bookability;
  UPDATE public.bookings SET status = 'confirmed', booking_date = current_date - 1 WHERE id = v_today;
  ALTER TABLE public.bookings ENABLE TRIGGER before_booking_enforce_bookability;
  v_later := tests.paid_booking(v_other, v_provider, tests.day(3));
  UPDATE public.bookings SET status = 'confirmed' WHERE id = v_later;
  v_pending := tests.paid_booking(v_other, v_provider, tests.day(9) || '{"booking_time": "15:00"}');
  SET CONSTRAINTS ALL IMMEDIATE;
  ALTER TABLE public.bookings DISABLE TRIGGER before_booking_enforce_bookability;
  UPDATE public.bookings SET booking_date = current_date - 1 WHERE id = v_pending;
  ALTER TABLE public.bookings ENABLE TRIGGER before_booking_enforce_bookability;

  PERFORM tests.sign_in(tests.provider_user(v_provider));
  SELECT * INTO v_row FROM public.get_booking_loyalty(v_today);
  PERFORM tests.is(v_row.stamping || ' ' || v_row.stamps || '/' || v_row.visits_required || ' ' || v_row.stamped::text,
    'manual 0/4 false', 'the booking shows a client with no stamps yet');

  PERFORM public.add_loyalty_stamp_for_booking(v_today);
  PERFORM tests.is(tests.stamps(v_client, v_provider), 1, 'she stamps a visit from its booking');
  PERFORM tests.is((SELECT source || ' ' || (booking_id = v_today)::text || ' ' || (stamped_on = current_date - 1)::text
                      FROM public.loyalty_stamps WHERE booking_id = v_today), 'manual true true',
    'the stamp is hers, tied to the booking and dated to the visit');
  SELECT * INTO v_row FROM public.get_booking_loyalty(v_today);
  PERFORM tests.is(v_row.stamps || ' ' || v_row.stamped::text, '1 true', 'and the booking shows it stamped');

  PERFORM tests.refuses(format('SELECT public.add_loyalty_stamp_for_booking(%L)', v_today),
    'already has a stamp', 'the same visit can''t be stamped twice');
  PERFORM tests.refuses(format('SELECT public.add_loyalty_stamp_for_booking(%L)', v_later),
    'once the appointment has happened', 'a visit still to come can''t be stamped');
  PERFORM tests.refuses(format('SELECT public.add_loyalty_stamp_for_booking(%L)', v_pending),
    'once the appointment has happened', 'nor a request she hasn''t accepted');
  PERFORM tests.sign_out();

  PERFORM tests.sign_in(tests.provider_user(v_other_provider));
  PERFORM tests.refuses(format('SELECT public.add_loyalty_stamp_for_booking(%L)', v_today),
    'one of your own bookings', 'another artist can''t stamp her booking');
  PERFORM tests.is((SELECT count(*)::integer FROM public.get_booking_loyalty(v_today)), 0,
    'or read where her client is');
  PERFORM tests.sign_out();

  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(format('SELECT public.add_loyalty_stamp_for_booking(%L)', v_today),
    'Only an artist', 'a client can''t stamp their own booking');
  PERFORM tests.sign_out();
END $$;

-- ── Only services that count ────────────────────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Ivy');
  v_provider uuid := tests.make_provider();
  v_b uuid;
BEGIN
  v_b := tests.paid_booking(v_client, v_provider);
  SET CONSTRAINTS ALL IMMEDIATE;
  ALTER TABLE public.bookings DISABLE TRIGGER before_booking_enforce_bookability;
  UPDATE public.bookings SET status = 'confirmed', booking_date = current_date - 1 WHERE id = v_b;
  ALTER TABLE public.bookings ENABLE TRIGGER before_booking_enforce_bookability;
  -- A card that counts only some other service.
  INSERT INTO public.loyalty_cards (provider_id, visits_required, reward_type, reward_value, stamping, service_ids)
  VALUES (v_provider, 4, 'amount', 10, 'manual', ARRAY[gen_random_uuid()]);

  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM tests.is((SELECT service_counts FROM public.get_booking_loyalty(v_b)), false,
    'the booking says its service doesn''t count');
  PERFORM tests.refuses(format('SELECT public.add_loyalty_stamp_for_booking(%L)', v_b),
    'doesn''t count on your loyalty card', 'and it can''t be stamped');
  PERFORM tests.sign_out();

  UPDATE public.loyalty_cards SET is_active = false WHERE provider_id = v_provider;
  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM tests.is((SELECT count(*)::integer FROM public.get_booking_loyalty(v_b)), 0,
    'a card that''s off shows nothing on the booking');
  PERFORM tests.refuses(format('SELECT public.add_loyalty_stamp_for_booking(%L)', v_b),
    'Only clients who''ve already started', 'and stamps nothing for a client who hasn''t started');
  PERFORM tests.sign_out();
END $$;

-- ── Who can call what ───────────────────────────────────────────────────────
DO $$
BEGIN
  PERFORM tests.is(has_function_privilege('anon', 'public.add_loyalty_stamp_for_booking(uuid)', 'EXECUTE'), false,
    'anon can''t stamp');
  PERFORM tests.is(has_function_privilege('anon', 'public.get_booking_loyalty(uuid)', 'EXECUTE'), false,
    'anon can''t read a booking''s card');
  PERFORM tests.is(has_function_privilege('authenticated', 'public.loyalty_stamp_on_booking_completed()', 'EXECUTE'), false,
    'nobody calls the trigger function directly');
END $$;

ROLLBACK;
