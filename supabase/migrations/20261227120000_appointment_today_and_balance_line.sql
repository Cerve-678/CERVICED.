-- 20261227120000_appointment_today_and_balance_line.sql
--
-- Booking as an experience (owner, 2026-12-27): a client shouldn't have to ask
-- what they already could have been told.
--
-- 1. The day-before reminder says what's left to pay on the day:
--      "… £25.00 to pay Ria Nails at your appointment."
--    Only the amount. Nothing asks, records or confirms whether it was paid:
--    an in-person balance is between client and provider (CLAUDE.md, Terms
--    "Deposits & Remaining Balances").
--
-- 2. On the day, about 2 hours before and never before 7am London time, one
--    message titled "Appointment today":
--      at the provider's place, address out → "Today at 1:30pm with Ria Nails.
--        Tap for directions."  (metadata.action = 'directions': the app opens
--        Maps from the booking's gated address)
--      address not sent yet → "… The address will be on your booking once
--        Ria Nails sends it."  (action = 'booking')
--      home visit → "Ria Nails is coming to you at 1:30pm today."
--    A booking_reminder tagged reminder_timing = 'day_of', so it shares the
--    reminder's routing and styling; the emailer only emails '24h'.
--
-- process_client_appointment_reminders is redefined from the live body
-- (md5 guarded). Only delta: the 24h message gains the balance sentence.

BEGIN;

DO $$
DECLARE
  v_md5 text := md5(pg_get_functiondef('public.process_client_appointment_reminders()'::regprocedure));
BEGIN
  IF v_md5 <> 'c65ba137444bb8e65c3d9865d7955764' THEN
    RAISE EXCEPTION 'process_client_appointment_reminders changed live (md5 %). Re-read it before applying.', v_md5;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.process_client_appointment_reminders()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  t RECORD;
  r RECORD;
  v_prep_line TEXT := (SELECT c.message FROM public.maintenance_notification_copy('prep_line') c);
BEGIN
  FOR t IN SELECT * FROM (VALUES ('24h', 1), ('48h', 2)) AS v(timing, days_ahead)
  LOOP
    FOR r IN
      SELECT
        b.id                    AS booking_id,
        b.user_id,
        b.booking_time,
        b.service_name_snapshot,
        b.provider_name_snapshot,
        b.provider_id,
        b.remaining_balance,
        b.payment_status,
        EXISTS (SELECT 1 FROM public.booking_info_packs bip WHERE bip.booking_id = b.id) AS has_prep
      FROM public.bookings b
      JOIN public.users u     ON u.id = b.user_id
      JOIN public.providers p ON p.id = b.provider_id
      WHERE b.booking_date = CURRENT_DATE + t.days_ahead
        AND b.status = 'confirmed'
        AND u.reminder_enabled = TRUE
        AND NOT EXISTS (
          SELECT 1
            FROM public.notifications n
           WHERE n.booking_id = b.id
             AND n.user_id    = b.user_id
             AND n.type       = 'booking_reminder'
             AND n.created_at > COALESCE(b.last_rescheduled_at, '-infinity'::timestamptz)
             AND (
               n.metadata->>'reminder_timing' = t.timing
               -- legacy untagged 24h reminders from the old job
               OR (t.timing = '24h' AND n.metadata->>'reminder_timing' IS NULL)
             )
        )
    LOOP
      INSERT INTO public.notifications
        (user_id, type, title, message, priority, is_actionable, booking_id, provider_id, metadata)
      VALUES (
        r.user_id,
        'booking_reminder',
        CASE t.timing WHEN '24h' THEN 'Appointment Tomorrow' ELSE 'Upcoming Appointment' END,
        'Your ' || r.service_name_snapshot ||
          ' with ' || r.provider_name_snapshot ||
          ' is ' || CASE t.timing WHEN '24h' THEN 'tomorrow' ELSE 'in 2 days' END ||
          ' at ' || public.format_notification_time(r.booking_time) ||
          CASE t.timing WHEN '24h' THEN '.' || COALESCE((
            SELECT ' ' || regexp_replace(btrim(bk.booking_instructions), '\s+', ' ', 'g')
              FROM public.bookings bk
             WHERE bk.id = r.booking_id
               AND NULLIF(btrim(bk.booking_instructions), '') IS NOT NULL
          ), ' Please read ' || r.provider_name_snapshot || '''s policies before your appointment.') ELSE '.' END ||
          CASE WHEN t.timing = '24h' AND r.has_prep THEN COALESCE(v_prep_line, '') ELSE '' END ||
          -- What's left to pay on the day: the amount only, never asked about.
          CASE WHEN t.timing = '24h'
                    AND COALESCE(r.remaining_balance, 0) > 0
                    AND COALESCE(r.payment_status, '') <> 'refunded'
               THEN ' £' || to_char(r.remaining_balance, 'FM999990.00') || ' to pay '
                    || r.provider_name_snapshot || ' at your appointment.'
               ELSE '' END,
        'medium',
        TRUE,
        r.booking_id,
        r.provider_id,
        jsonb_build_object('reminder_timing', t.timing)
      );
    END LOOP;
  END LOOP;
END;
$function$;

-- p_now is the clock, so a test can stand at a fixed time; cron passes nothing.
CREATE OR REPLACE FUNCTION public.process_client_day_of_reminders(p_now timestamptz DEFAULT now())
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_sent integer;
BEGIN
  -- Never before 7am where the appointments are.
  IF (p_now AT TIME ZONE 'Europe/London')::time < time '07:00' THEN
    RETURN 0;
  END IF;

  INSERT INTO public.notifications
    (user_id, type, title, message, priority, is_actionable, booking_id, provider_id, metadata)
  SELECT
    b.user_id,
    'booking_reminder',
    'Appointment today',
    CASE
      WHEN w.home_visit THEN
        b.provider_name_snapshot || ' is coming to you at ' || public.format_notification_time(b.booking_time) || ' today.'
      WHEN w.address_out THEN
        'Today at ' || public.format_notification_time(b.booking_time) || ' with ' || b.provider_name_snapshot
          || '. Tap for directions.'
      ELSE
        'Today at ' || public.format_notification_time(b.booking_time) || ' with ' || b.provider_name_snapshot
          || '. The address will be on your booking once ' || b.provider_name_snapshot || ' sends it.'
    END,
    'medium',
    TRUE,
    b.id,
    b.provider_id,
    jsonb_build_object(
      'reminder_timing', 'day_of',
      'action', CASE WHEN NOT w.home_visit AND w.address_out THEN 'directions' ELSE 'booking' END
    )
  FROM public.bookings b
  JOIN public.users u     ON u.id = b.user_id
  JOIN public.providers p ON p.id = b.provider_id
  CROSS JOIN LATERAL (
    SELECT (b.booking_date + b.booking_time) AT TIME ZONE 'Europe/London' AS starts_at
  ) s
  CROSS JOIN LATERAL (
    SELECT
      -- isMobileBooking: a mobile provider travels to the client; a salon,
      -- studio or home-based one doesn't; otherwise a client address says so.
      CASE
        WHEN p.business_type = 'mobile' THEN TRUE
        WHEN p.business_type IN ('salon', 'studio', 'home_based') THEN FALSE
        ELSE EXISTS (SELECT 1 FROM public.booking_client_addresses ca
                      WHERE ca.booking_id = b.id AND NULLIF(btrim(ca.address), '') IS NOT NULL)
      END AS home_visit,
      -- The same gate the client's own booking reads (booking_released_venue).
      public.is_address_released(b.status, p.address_release_policy, b.address_released_at,
                                 b.booking_date, b.booking_time)
        AND EXISTS (SELECT 1 FROM public.booking_venue_details v
                     WHERE v.booking_id = b.id AND NULLIF(btrim(v.address), '') IS NOT NULL) AS address_out
  ) w
  WHERE b.status = 'confirmed'
    AND u.reminder_enabled = TRUE
    AND b.booking_date BETWEEN (p_now AT TIME ZONE 'Europe/London')::date - 1
                           AND (p_now AT TIME ZONE 'Europe/London')::date + 1
    AND s.starts_at > p_now
    AND s.starts_at <= p_now + interval '2 hours'
    AND NOT EXISTS (
      SELECT 1 FROM public.notifications n
       WHERE n.booking_id = b.id
         AND n.user_id    = b.user_id
         AND n.type       = 'booking_reminder'
         AND n.metadata->>'reminder_timing' = 'day_of'
         AND n.created_at > COALESCE(b.last_rescheduled_at, '-infinity'::timestamptz)
    );

  GET DIAGNOSTICS v_sent = ROW_COUNT;
  RETURN v_sent;
END;
$function$;

REVOKE ALL ON FUNCTION public.process_client_day_of_reminders(timestamptz) FROM PUBLIC, anon, authenticated;

SELECT cron.unschedule('client-day-of-reminders')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'client-day-of-reminders');
SELECT cron.schedule('client-day-of-reminders', '*/15 * * * *', 'SELECT public.process_client_day_of_reminders();');

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261227120000', 'appointment_today_and_balance_line')
ON CONFLICT (version) DO NOTHING;

COMMIT;
