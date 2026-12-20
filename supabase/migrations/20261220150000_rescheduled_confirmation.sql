-- A booking that has moved: tell the client it's confirmed for its new time,
-- and remind both of them again before the new day.
--
-- 1. handle_reschedule_request_change(): when the client picks a new time, the
--    provider was told and the client wasn't. The client now gets a
--    reschedule_confirmed notification too (one for services moved together),
--    and send-booking-update-email turns it into the confirmation email for
--    the new time. Someone who booked on the website has only email.
-- 2. queue_booking_update_email_trigger: gains reschedule_confirmed. The
--    provider's own row of that type is skipped by the function ("not the
--    booking client").
-- 3. process_client_appointment_reminders(), process_provider_24hr_reminders():
--    "already reminded" now means since the booking last moved, so a booking
--    moved after its reminder went out is reminded again for the new day.
-- 4. throttle_reminder_notifications(): the limit of 3 reminders per booking
--    starts again when the booking moves. Two before the move and two after is
--    four, and the one dropped would have been the day-before reminder.
--
-- Redefined FROM LIVE, per supabase/MIGRATION_OWNER.md: exact literals swapped
-- in the live bodies, behind md5 guards read on 2026-12-20. If a body has
-- changed, or a literal isn't there exactly once, this stops.

BEGIN;

CREATE FUNCTION pg_temp.swap_once(p_fn regprocedure, p_md5 text, p_old text[], p_new text[]) RETURNS void
LANGUAGE plpgsql AS $fn$
DECLARE
  v_def text := pg_get_functiondef(p_fn);
  v_count int;
BEGIN
  IF md5(v_def) <> p_md5 THEN
    RAISE EXCEPTION '% changed live (md5 %). Re-read it before applying.', p_fn, md5(v_def);
  END IF;
  FOR i IN 1 .. array_length(p_old, 1) LOOP
    v_count := (length(v_def) - length(replace(v_def, p_old[i], ''))) / length(p_old[i]);
    IF v_count <> 1 THEN
      RAISE EXCEPTION '%: expected literal % once, found % times.', p_fn, i, v_count;
    END IF;
    v_def := replace(v_def, p_old[i], p_new[i]);
  END LOOP;
  EXECUTE v_def;
END
$fn$;

-- ── 1. Tell the client ─────────────────────────────────────────────────────
-- The booking already holds its new date and time here: both confirm functions
-- update it before they close the request.

SELECT pg_temp.swap_once(
  'public.handle_reschedule_request_change()', 'ffe7e1f7a8f097af4e3e39e8133bc7f3',
  ARRAY[
    $o$         b.group_booking_id, b.group_booking_count
    INTO v_booking$o$,
    $o$    ELSIF NEW.status = 'confirmed' THEN
$o$
  ],
  ARRAY[
    $n$         b.group_booking_id, b.group_booking_count,
         b.booking_date, b.booking_time
    INTO v_booking$n$,
    $n$    ELSIF NEW.status = 'confirmed' THEN
      IF v_booking.user_id IS NOT NULL
         AND (NEW.group_reschedule_batch_id IS NULL OR v_representative_id = NEW.booking_id) THEN
        INSERT INTO public.notifications
          (user_id, type, title, message, priority, is_actionable, booking_id, provider_id, recipient_role)
        VALUES (
          v_booking.user_id, 'reschedule_confirmed', 'Your booking has been rescheduled',
          'Here is your confirmation: ' ||
            COALESCE(NULLIF(btrim(v_booking.service_name_snapshot), ''), 'your appointment') ||
            CASE WHEN NEW.group_reschedule_batch_id IS NOT NULL AND COALESCE(v_booking.group_booking_count, 1) > 1
                 THEN ' and ' || (v_booking.group_booking_count - 1)::TEXT || ' more' ELSE '' END ||
            ' with ' || COALESCE(NULLIF(btrim(v_booking.provider_name_snapshot), ''), 'your provider') ||
            ' on ' || to_char(v_booking.booking_date, 'FMDy FMDD Mon') ||
            ' at ' || public.format_notification_time(v_booking.booking_time) || '.',
          'medium', TRUE, NEW.booking_id, v_booking.provider_id, 'client'
        );
      END IF;

$n$
  ]);

-- ── 2. And email them ──────────────────────────────────────────────────────

DROP TRIGGER IF EXISTS queue_booking_update_email_trigger ON public.notifications;
CREATE TRIGGER queue_booking_update_email_trigger
  AFTER INSERT ON public.notifications
  FOR EACH ROW
  WHEN (new.type = ANY (ARRAY[
    'address_released', 'booking_reminder', 'booking_cancelled', 'fee_charged',
    'payment_refunded', 'info_pack_received',
    'reschedule_request', 'reschedule_provider_response', 'reschedule_declined', 'reschedule_expired',
    'reschedule_confirmed'
  ]::text[]))
  EXECUTE FUNCTION public.queue_booking_update_email();

-- ── 3. Remind them again for the new day ───────────────────────────────────

SELECT pg_temp.swap_once(
  'public.process_client_appointment_reminders()', 'c73244013d898198608c4e9b963f4f64',
  ARRAY[$o$             AND n.type       = 'booking_reminder'
$o$],
  ARRAY[$n$             AND n.type       = 'booking_reminder'
             AND n.created_at > COALESCE(b.last_rescheduled_at, '-infinity'::timestamptz)
$n$]);

SELECT pg_temp.swap_once(
  'public.process_provider_24hr_reminders()', '557588155f72f738859e7ea96e9b63b8',
  ARRAY[$o$          AND n.type = 'booking_reminder' AND n.recipient_role = 'provider'
$o$],
  ARRAY[$n$          AND n.type = 'booking_reminder' AND n.recipient_role = 'provider'
          AND n.created_at > COALESCE(b.last_rescheduled_at, '-infinity'::timestamptz)
$n$]);

-- ── 4. A moved booking's reminder limit starts again ───────────────────────

SELECT pg_temp.swap_once(
  'public.throttle_reminder_notifications()', '112d5e4e3afa365dd6e8f8cf59e88c7c',
  ARRAY[$o$n.provider_id::text, '') = v_item_key;$o$],
  ARRAY[$n$n.provider_id::text, '') = v_item_key
     and (NEW.type <> 'booking_reminder' or n.created_at > coalesce(
           (select b.last_rescheduled_at from public.bookings b where b.id = NEW.booking_id),
           '-infinity'::timestamptz));$n$]);

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261220150000', 'rescheduled_confirmation')
ON CONFLICT (version) DO NOTHING;

COMMIT;
