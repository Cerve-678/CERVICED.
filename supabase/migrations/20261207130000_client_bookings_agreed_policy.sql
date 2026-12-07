-- A client's own booking carries the policy they agreed to at checkout.
--
-- client_bookings is the view a client reads their bookings from (the provider
-- address inside it is released by policy, server-side). It never included the
-- four columns checkout writes about what the client agreed to:
--
--   policy_snapshot        the provider's policies, frozen at checkout
--   policy_accepted_at     when the client ticked "I agree"
--   is_emergency_request   whether it was booked as an emergency request
--   emergency_ack_at       when they acknowledged the emergency terms
--
-- So on every client's booking screen policySnapshot was undefined: the
-- screen fell back to the provider's CURRENT policy (its fallback for
-- bookings that predate snapshots), "Terms you agreed to" stayed empty, and
-- the deposit-non-refundable note never showed. 117 of 239 bookings have a
-- snapshot on 2026-12-07. Found when the Supabase client was typed from the
-- live schema (#1096).
--
-- Every key in policy_snapshot is policy wording the client is already shown
-- on the provider's page (deposit, cancel/reschedule/no-show notes, terms,
-- policy images); none is an address or a private detail. All four belong to
-- the client's own booking.
--
-- Redefined from the live view (pg_get_viewdef, read 2026-12-07) behind an md5
-- guard; every existing column is kept in place and the four are appended at
-- the end, which CREATE OR REPLACE VIEW allows. security_invoker stays on, so
-- bookings' RLS still decides whose rows anyone sees.

BEGIN;

DO $$
DECLARE
  v_md5 text := md5(pg_get_viewdef('public.client_bookings'::regclass, true));
BEGIN
  IF v_md5 IS DISTINCT FROM 'a64e91bb5aab153ef788b968c4067d65' THEN
    RAISE EXCEPTION 'public.client_bookings changed live since 2026-12-07 (md5 %); redo this migration from the live view', v_md5;
  END IF;
END $$;

CREATE OR REPLACE VIEW public.client_bookings
WITH (security_invoker = true) AS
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
    b.card_last4,
    b.policy_snapshot,
    b.policy_accepted_at,
    b.is_emergency_request,
    b.emergency_ack_at
   FROM bookings b
     LEFT JOIN providers p ON p.id = b.provider_id
     LEFT JOIN booking_client_addresses ca ON ca.booking_id = b.id
     LEFT JOIN LATERAL client_booking_venue(b.id) venue(address, directions, coordinates) ON true
  WHERE b.status <> 'on_hold'::text;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261207130000', 'client_bookings_agreed_policy')
ON CONFLICT (version) DO NOTHING;

COMMIT;
