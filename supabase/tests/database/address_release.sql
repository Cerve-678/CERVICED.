-- A provider's street address reaches a client only through the client_bookings
-- view, and only when the provider's release policy says so. The database is
-- the enforcement point, not the app (CLAUDE.md, Security). Run by
-- scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

-- What `p_client` reads for one booking, as the app reads it.
CREATE FUNCTION tests.seen_by(p_client uuid, p_booking uuid)
RETURNS TABLE (visible boolean, address text, directions text, has_policy boolean)
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM tests.sign_in(p_client);
  RETURN QUERY
    SELECT true, cb.provider_address_snapshot, cb.provider_directions_snapshot, cb.policy_snapshot IS NOT NULL
      FROM public.client_bookings cb WHERE cb.id = p_booking;
  PERFORM tests.sign_out();
END $$;

CREATE FUNCTION tests.address_seen(p_client uuid, p_booking uuid) RETURNS text
LANGUAGE sql AS $$ SELECT address FROM tests.seen_by(p_client, p_booking) $$;

CREATE FUNCTION tests.confirm_as_provider(p_provider uuid, p_booking uuid) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  PERFORM tests.sign_in(tests.provider_user(p_provider));
  PERFORM public.provider_update_booking_status(p_booking, 'confirmed');
  PERFORM tests.sign_out();
END $$;

-- ── On confirmation (the default) ───────────────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Lou');
  v_stranger uuid := tests.make_user('Max');
  v_provider uuid := tests.make_provider('{"cancelPenalty": "half"}', 'on_confirmation');
  v_booking uuid := tests.paid_booking(v_client, v_provider,
    '{"policy_snapshot": {"cancelPenalty": "half"}}');
BEGIN
  PERFORM tests.ok((SELECT visible FROM tests.seen_by(v_client, v_booking)), 'the client sees their paid booking');
  PERFORM tests.is((SELECT status FROM public.bookings WHERE id = v_booking), 'pending',
    'it is a request waiting for the provider');
  PERFORM tests.is(tests.address_seen(v_client, v_booking), NULL::text,
    'on_confirmation: no address while the request is pending');
  PERFORM tests.is((SELECT directions FROM tests.seen_by(v_client, v_booking)), NULL::text,
    'on_confirmation: no directions while pending either');
  PERFORM tests.ok((SELECT has_policy FROM tests.seen_by(v_client, v_booking)),
    'the client sees the policy they agreed to (#1097)');
  PERFORM tests.ok(NOT EXISTS (SELECT 1 FROM tests.seen_by(v_stranger, v_booking)),
    'another client can''t see the booking at all');

  PERFORM tests.confirm_as_provider(v_provider, v_booking);
  PERFORM tests.is(tests.address_seen(v_client, v_booking), '12 Private Street, London',
    'on_confirmation: the address arrives once the provider confirms');
  PERFORM tests.is((SELECT directions FROM tests.seen_by(v_client, v_booking)), 'Ring the top bell',
    'and the directions with it');
  PERFORM tests.ok(NOT EXISTS (SELECT 1 FROM tests.seen_by(v_stranger, v_booking)),
    'still nothing for another client');
END $$;

-- ── Time-based: a week away is too early, confirmed or not ──────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Ned');
  v_provider uuid := tests.make_provider(p_release_policy => 'day_before');
  v_booking uuid := tests.paid_booking(v_client, v_provider);
BEGIN
  PERFORM tests.confirm_as_provider(v_provider, v_booking);
  PERFORM tests.is(tests.address_seen(v_client, v_booking), NULL::text,
    'day_before: a confirmed booking a week away has no address yet');
END $$;

-- ── Always, and manual ──────────────────────────────────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Oli');
  v_always uuid := tests.make_provider(p_release_policy => 'always');
  v_manual uuid := tests.make_provider(p_release_policy => 'manual');
  v_shown uuid := tests.paid_booking(v_client, v_always);
  v_held uuid := tests.paid_booking(v_client, v_manual, '{"booking_time": "15:00"}');
BEGIN
  PERFORM tests.is(tests.address_seen(v_client, v_shown), '12 Private Street, London',
    'always: the address is there from the start');
  PERFORM tests.confirm_as_provider(v_manual, v_held);
  PERFORM tests.is(tests.address_seen(v_client, v_held), NULL::text,
    'manual: confirming doesn''t send it');
  UPDATE public.bookings SET address_released_at = now() WHERE id = v_held;
  PERFORM tests.is(tests.address_seen(v_client, v_held), '12 Private Street, London',
    'manual: it arrives when the provider sends it');
END $$;

-- ── A slot still being paid for isn't a booking yet ─────────────────────────
DO $$
DECLARE
  v_client uuid := tests.make_user('Pip');
  v_provider uuid := tests.make_provider(p_release_policy => 'always');
  v_batch uuid;
BEGIN
  PERFORM tests.sign_in(v_client);
  SELECT c.checkout_batch_id INTO v_batch FROM public.prepare_checkout(jsonb_build_array(tests.item(v_provider))) c;
  PERFORM tests.ok(NOT EXISTS (
      SELECT 1 FROM public.client_bookings cb JOIN public.checkout_batch_items i ON i.booking_id = cb.id
       WHERE i.checkout_batch_id = v_batch),
    'an unpaid hold isn''t in client_bookings, so no address before payment');
  PERFORM tests.ok(NOT EXISTS (SELECT 1 FROM public.provider_private_details WHERE provider_id = v_provider),
    'a client can''t read provider_private_details directly (RLS: owner only)');
  PERFORM tests.ok(NOT EXISTS (SELECT 1 FROM public.booking_venue_details v
      JOIN public.checkout_batch_items i ON i.booking_id = v.booking_id WHERE i.checkout_batch_id = v_batch),
    'nor the address stamped on their own held booking');
  PERFORM tests.sign_out();
END $$;

ROLLBACK;
