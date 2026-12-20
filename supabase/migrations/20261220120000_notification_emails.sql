-- ============================================================
-- A record of every booking update email: sent, skipped or failed
--
-- send-booking-update-email emails a client the address once it's shared,
-- the day-before reminder, a cancellation, a fee, a refund, an Info Pack and
-- replies about moving a booking. Until now it kept no record of what it did:
-- it answers "OK" whether it sent an email or decided not to, and the only
-- trace was a 200 in the function logs, which doesn't say which. On
-- 2026-12-20 the owner asked whether Reeslashess's client had been sent her
-- address email, and the answer had to be worked out from the code
-- (owner's yes to keeping a record the same day). The booking confirmation
-- email already keeps one on the booking (confirmation_email_sent_at, _error,
-- _attempts); this is the same for the emails that hang off a notification.
--
-- One row per notification the function was called for:
--   outcome    'sent'    Resend accepted the email (not proof it reached the
--                        inbox: that would need Resend's delivery webhook)
--              'skipped' the function chose not to send; detail says why
--                        ("no customer email", "status cancelled", ...)
--              'failed'  Resend refused it or the function hit an error;
--                        detail holds the reason
--   resend_id  Resend's id for the email, to look it up in Resend
--
-- Its own table, not columns on notifications: clients and providers can
-- read and update their own notification rows (marking them read), and they
-- must not be able to read the internal reasons or mark an email as sent.
-- Only the service role reads or writes this table. No foreign key to
-- notifications, so the record outlives a notification being cleared;
-- booking_id is kept for looking up every email on a booking.
-- ============================================================

CREATE TABLE public.notification_emails (
  notification_id  uuid PRIMARY KEY,
  booking_id       uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  type             text NOT NULL CHECK (length(type) BETWEEN 1 AND 60),
  outcome          text NOT NULL CHECK (outcome IN ('sent', 'skipped', 'failed')),
  detail           text CHECK (detail IS NULL OR length(detail) <= 500),
  resend_id        text CHECK (resend_id IS NULL OR length(resend_id) <= 100),
  recorded_at      timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX notification_emails_booking_id_idx ON public.notification_emails (booking_id);

ALTER TABLE public.notification_emails ENABLE ROW LEVEL SECURITY;

-- Server only: no policies, and no grants to the app's roles.
REVOKE ALL ON public.notification_emails FROM PUBLIC, anon, authenticated;
