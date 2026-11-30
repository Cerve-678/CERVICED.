-- Let the client's receipt say which card paid: "Visa •••• 4242", or
-- "Apple Pay · Visa •••• 4242" for a wallet.
--
-- settleCheckout already records how a checkout was paid (payment_method:
-- card / apple / google / paypal). This adds the card's brand and last four
-- digits beside it, written by the same step from Stripe's PaymentMethod.
-- Both are safe to keep under PCI DSS (never the full number); the client
-- already sees them for saved cards. NULL for PayPal, for bookings paid
-- before this, and for bookings nothing was paid on.
--
-- client_bookings gains the two columns at its end; nothing else in it
-- changes. The definition is the live one (pg_get_viewdef, read 2026-11-30).

BEGIN;

DO $$
BEGIN
  IF md5(pg_get_viewdef('public.client_bookings'::regclass, true)) IS DISTINCT FROM '9a78b14f667b63e45c17365b0177b3e9' THEN
    RAISE EXCEPTION 'public.client_bookings is not the version this migration was written against';
  END IF;
END $$;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS card_brand text,
  ADD COLUMN IF NOT EXISTS card_last4 text;

ALTER TABLE public.bookings
  DROP CONSTRAINT IF EXISTS bookings_card_last4_digits,
  ADD CONSTRAINT bookings_card_last4_digits CHECK (card_last4 IS NULL OR card_last4 ~ '^[0-9]{4}$');

COMMENT ON COLUMN public.bookings.card_brand IS 'Stripe card brand (visa, mastercard, amex...) of the card that paid; NULL for PayPal or unpaid.';
COMMENT ON COLUMN public.bookings.card_last4 IS 'Last four digits of the card that paid, for the receipt. Never the full number.';

CREATE OR REPLACE VIEW public.client_bookings WITH (security_invoker = true) AS
 SELECT b.id,
    b.user_id,
    b.provider_id,
    b.service_id,
    b.status,
    b.booking_date,
    b.booking_time,
    b.end_time,
    b.notes,
    b.booking_instructions,
    b.payment_type,
    b.base_price,
    b.add_ons_total,
    b.service_charge,
    b.deposit_amount,
    b.amount_paid,
    b.remaining_balance,
    b.payment_status,
    b.payment_method,
    b.payment_intent_id,
    b.is_group_booking,
    b.group_booking_id,
    b.group_booking_count,
    b.provider_name_snapshot,
    b.service_name_snapshot,
    b.service_category_snapshot,
    b.provider_logo_snapshot,
    venue.address AS provider_address_snapshot,
    b.provider_phone_snapshot,
    venue.coordinates AS provider_coordinates,
    b.customer_name,
    b.customer_email,
    b.customer_phone,
    b.confirmed_at,
    b.address_released_at,
    ca.address AS client_address,
    b.occasion_type,
    b.style_request,
    b.reference_image_url,
    b.created_at,
    b.updated_at,
    ( SELECT COALESCE(jsonb_agg(to_jsonb(a.*) ORDER BY a.id), '[]'::jsonb) AS "coalesce"
           FROM booking_add_ons a
          WHERE a.booking_id = b.id) AS add_ons,
    jsonb_build_object('logo_url', p.logo_url) AS provider,
    p.business_type AS provider_business_type,
    b.no_show_marked_at,
    b.no_show_disputed_at,
    b.no_show_dispute_reason,
    b.no_show_counted_at,
    b.booking_ref,
    b.refunded_amount,
    b.cancelled_by,
    b.policy_retained_amount,
    venue.directions AS provider_directions_snapshot,
    b.late_reschedule_from,
    b.created_at >= late_reschedule_rule_starts_at() AS late_reschedule_rule_applies,
    b.declined_at,
    b.created_at >= refund_request_window_starts_at() AS refund_request_window_applies,
    b.promo_discount,
    b.card_brand,
    b.card_last4
   FROM bookings b
     LEFT JOIN providers p ON p.id = b.provider_id
     LEFT JOIN booking_client_addresses ca ON ca.booking_id = b.id
     LEFT JOIN LATERAL client_booking_venue(b.id) venue(address, directions, coordinates) ON true
  WHERE b.status <> 'on_hold'::text;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261130100000', 'booking_card_brand_last4')
ON CONFLICT DO NOTHING;

COMMIT;
