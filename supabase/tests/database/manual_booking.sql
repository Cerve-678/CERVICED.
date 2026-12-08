-- Add booking: provider_create_manual_booking, the provider putting a client
-- in themselves (an existing client, or someone new that
-- provider-add-client-booking has just opened an account for). The
-- confirmation email reads bookings.added_by_provider to say the provider
-- booked them in and the price is due at the appointment, so it must be set
-- here and never on a booking the client paid for. Run by scripts/sql-harness.sh.
BEGIN;
\ir _helpers/setup.sql

DO $$
DECLARE
  v_client uuid := tests.make_user('Ada');
  v_provider uuid := tests.make_provider();
  v_booking uuid;
  v_paid uuid;
BEGIN
  PERFORM tests.sign_in(tests.provider_user(v_provider));
  v_booking := public.provider_create_manual_booking(
    v_client, tests.service_of(v_provider), current_date + 3, '11:00');
  PERFORM tests.sign_out();

  PERFORM tests.is((SELECT added_by_provider FROM public.bookings WHERE id = v_booking), true,
    'a booking the provider adds is marked as added by them');
  PERFORM tests.is((SELECT status FROM public.bookings WHERE id = v_booking), 'confirmed',
    'and is confirmed straight away');
  PERFORM tests.is((SELECT amount_paid FROM public.bookings WHERE id = v_booking), 0::numeric,
    'with nothing paid through the app');

  v_paid := tests.paid_booking(v_client, v_provider, '{"booking_time": "15:00"}');
  PERFORM tests.is((SELECT added_by_provider FROM public.bookings WHERE id = v_paid), false,
    'a booking the client paid for is not');
END $$;

-- Only the provider whose diary it is can add one.
DO $$
DECLARE
  v_client uuid := tests.make_user('Bea');
  v_provider uuid := tests.make_provider();
BEGIN
  PERFORM tests.sign_in(v_client);
  PERFORM tests.refuses(
    format('SELECT public.provider_create_manual_booking(%L, %L, %L, %L)',
      v_client, tests.service_of(v_provider), current_date + 3, '11:00'),
    'Only the owning provider can add a booking',
    'a client cannot add a booking to a provider''s diary');
  PERFORM tests.sign_out();
END $$;

ROLLBACK;
