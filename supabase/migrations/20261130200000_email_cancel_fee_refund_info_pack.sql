-- Email a client the booking events the app only shows as notifications:
-- a cancellation, a fee charged, a refund, and an Info Pack. A client who
-- booked on the website has no app yet, so without this they'd never hear
-- about any of them (user decision 2026-11-30).
--
-- 1. queue_booking_update_email_trigger already sends address_released and
--    booking_reminder rows to send-booking-update-email. It now sends four
--    more types. The function itself is unchanged; send-booking-update-email
--    checks each against the booking's own records before emailing.
-- 2. booking_info_packs.emailed_at: a booking can have several packs, and
--    info_pack_received rows don't say which one, so the edge function claims
--    unsent packs with an UPDATE … WHERE emailed_at IS NULL. Existing packs
--    are marked as already emailed, so only packs attached from now on are
--    sent and no client gets a pile of old ones.
--
-- Until send-booking-update-email is redeployed, the deployed version skips
-- the new types ("not an emailed type"), so applying this first is safe.

BEGIN;

DO $$
DECLARE
  v_def text;
BEGIN
  SELECT pg_get_triggerdef(t.oid) INTO v_def
    FROM pg_trigger t
   WHERE t.tgrelid = 'public.notifications'::regclass
     AND t.tgname = 'queue_booking_update_email_trigger';
  IF v_def IS DISTINCT FROM
     'CREATE TRIGGER queue_booking_update_email_trigger AFTER INSERT ON public.notifications FOR EACH ROW WHEN ((new.type = ANY (ARRAY[''address_released''::text, ''booking_reminder''::text]))) EXECUTE FUNCTION queue_booking_update_email()'
  THEN
    RAISE EXCEPTION 'queue_booking_update_email_trigger changed since this was written: %', v_def;
  END IF;
END $$;

ALTER TABLE public.booking_info_packs
  ADD COLUMN IF NOT EXISTS emailed_at timestamptz;

COMMENT ON COLUMN public.booking_info_packs.emailed_at IS
  'When send-booking-update-email emailed this pack to the client. Packs attached before 2026-11-30 are stamped with created_at so they are never sent.';

UPDATE public.booking_info_packs
   SET emailed_at = created_at
 WHERE emailed_at IS NULL;

DROP TRIGGER queue_booking_update_email_trigger ON public.notifications;

CREATE TRIGGER queue_booking_update_email_trigger
  AFTER INSERT ON public.notifications
  FOR EACH ROW
  WHEN (NEW.type = ANY (ARRAY[
    'address_released',
    'booking_reminder',
    'booking_cancelled',
    'fee_charged',
    'payment_refunded',
    'info_pack_received'
  ]::text[]))
  EXECUTE FUNCTION public.queue_booking_update_email();

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261130200000', 'email_cancel_fee_refund_info_pack')
ON CONFLICT (version) DO NOTHING;

COMMIT;
