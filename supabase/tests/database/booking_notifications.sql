-- Booking notifications are written by the database, not the app: payment
-- (book_checkout_booking) and status changes (handle_booking_status_change).
-- These pin who is told what. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

CREATE FUNCTION tests.told(p_user uuid, p_booking uuid, p_type text) RETURNS integer
LANGUAGE sql AS $$
  SELECT count(*)::integer FROM public.notifications
   WHERE user_id = p_user AND booking_id = p_booking AND type = p_type
$$;

-- ── Paying for a request ────────────────────────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Quin');
  v_provider uuid := tests.make_provider();
  v_booking uuid := tests.paid_booking(v_client, v_provider);
BEGIN
  PERFORM tests.is(tests.told(v_client, v_booking, 'booking_pending'), 1,
    'paying for a request tells the client once that it''s awaiting confirmation');
  PERFORM tests.is(tests.told(tests.provider_user(v_provider), v_booking, 'booking_pending'), 1,
    'and tells the provider once that there''s a request to answer');
  PERFORM tests.is((SELECT recipient_role FROM public.notifications
                     WHERE user_id = tests.provider_user(v_provider) AND booking_id = v_booking), 'provider',
    'the provider''s copy is addressed to their provider side');

  -- The provider accepts.
  PERFORM tests.sign_in(tests.provider_user(v_provider));
  PERFORM public.provider_update_booking_status(v_booking, 'confirmed');
  PERFORM tests.sign_out();
  PERFORM tests.is(tests.told(v_client, v_booking, 'booking_confirmed'), 1,
    'accepting tells the client it''s confirmed, once');
END $$;

-- ── Auto-accept ─────────────────────────────────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Rae');
  v_provider uuid := tests.make_provider();
  v_booking uuid;
BEGIN
  UPDATE public.providers SET auto_accept_bookings = true WHERE id = v_provider;
  v_booking := tests.paid_booking(v_client, v_provider);
  PERFORM tests.is((SELECT status FROM public.bookings WHERE id = v_booking), 'confirmed',
    'auto-accept confirms the booking at payment');
  PERFORM tests.is(tests.told(v_client, v_booking, 'booking_confirmed'), 1, 'the client is told it''s confirmed');
  PERFORM tests.is(tests.told(v_client, v_booking, 'booking_pending'), 0, 'and not that it''s waiting');
END $$;

-- ── A request that ends before it's accepted ────────────────────────────────
-- Status changes as the database sees them, with auth.uid() saying who made it.
CREATE FUNCTION tests.cancel_as(p_actor uuid, p_booking uuid) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', p_actor::text, true);
  PERFORM set_config('request.jwt.claims', jsonb_build_object('sub', p_actor)::text, true);
  UPDATE public.bookings SET status = 'cancelled' WHERE id = p_booking;
  PERFORM tests.sign_out();
END $$;

DO $$
DECLARE
  v_client uuid := tests.make_user('Sol');
  v_provider uuid := tests.make_provider();
  v_withdrawn uuid := tests.paid_booking(v_client, v_provider);
  v_declined uuid := tests.paid_booking(v_client, v_provider, '{"booking_time": "15:00"}');
BEGIN
  PERFORM tests.cancel_as(v_client, v_withdrawn);
  PERFORM tests.is(tests.told(tests.provider_user(v_provider), v_withdrawn, 'booking_cancelled'), 1,
    'a client withdrawing their request tells the provider');
  PERFORM tests.is(tests.told(v_client, v_withdrawn, 'booking_declined'), 0,
    'and doesn''t tell the client they were declined');

  PERFORM tests.cancel_as(tests.provider_user(v_provider), v_declined);
  PERFORM tests.is(tests.told(v_client, v_declined, 'booking_declined'), 1,
    'a provider declining tells the client');
END $$;

ROLLBACK;
