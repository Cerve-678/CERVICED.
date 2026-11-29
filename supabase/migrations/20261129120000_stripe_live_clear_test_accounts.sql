-- Stripe goes live (2026-11-29): clear the test-mode Stripe data the live key
-- can't use. Data only, no schema change.
--
-- Under the live secret key, Stripe can't find any test-mode connected account,
-- customer, payment or transfer. Left in place:
--   * providers' Payments screens error (accounts.retrieve on a test id), and
--     create-payment-intent would take a real card payment for a provider
--     whose payout can never land;
--   * release-payouts would try to transfer held test payouts to test accounts.
--
-- After this, each provider sees "Connect Stripe" again and onboards in live
-- mode. Until they do, create-payment-intent refuses checkout for them (no
-- stripe_account_id / payouts not enabled). They stay listed: going live
-- (check_and_set_provider_live) doesn't look at Stripe, and the Stripe-change
-- trigger is paused for this update so it doesn't recompute has_gone_live.
--
-- Not touched: transferred/cancelled history, refunds, disputes, receipts,
-- and the bookings already paid with test money (the owner's call).

BEGIN;

-- 1. Providers: forget their test connected accounts.
ALTER TABLE public.providers DISABLE TRIGGER on_provider_stripe_change;

UPDATE public.providers
   SET stripe_account_id             = NULL,
       stripe_charges_enabled        = FALSE,
       stripe_payouts_enabled        = FALSE,
       stripe_details_submitted      = FALSE,
       stripe_payout_schedule_set_at = NULL
 WHERE stripe_account_id IS NOT NULL
    OR stripe_charges_enabled OR stripe_payouts_enabled OR stripe_details_submitted;

ALTER TABLE public.providers ENABLE TRIGGER on_provider_stripe_change;

-- 2. Held test payouts: never paid; cancel so the payout job skips them.
UPDATE public.provider_payouts
   SET status         = 'cancelled',
       failure_reason = 'Stripe test mode: not paid out at the live switch (2026-11-29)',
       updated_at     = now()
 WHERE status = 'held';

-- 3. Late/no-show fee payouts still waiting on a test account.
UPDATE public.booking_fee_charges
   SET payout_status         = 'cancelled',
       payout_failure_reason = 'Stripe test mode: not paid out at the live switch (2026-11-29)',
       updated_at            = now()
 WHERE payout_status IN ('pending', 'held');

-- 4. Tips: a test payment that never completed, and any payout still waiting.
UPDATE public.booking_tips
   SET status         = 'failed',
       failure_reason = 'Stripe test mode: not completed at the live switch (2026-11-29)',
       updated_at     = now()
 WHERE status = 'pending';

UPDATE public.booking_tips
   SET payout_status = 'cancelled',
       updated_at    = now()
 WHERE payout_status IN ('pending', 'held');

-- 5. Clients' test Stripe customers. A live one is created on next checkout
--    (_shared/stripeCustomer.ts). payment_methods is already empty.
DELETE FROM public.client_stripe_customers;

COMMIT;
