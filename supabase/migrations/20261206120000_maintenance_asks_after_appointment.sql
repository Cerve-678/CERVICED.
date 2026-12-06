-- Maintenance asks after an appointment, instead of adding it on its own.
--
-- Until now handle_booking_completed_maintenance() turned every completed
-- booking into a reminder the moment the provider marked it done. The owner
-- (2026-12-06): "it should ask after the appointment". Now a new booking-made
-- item is written with pending_since set: it is the question "want us to
-- remember when this is next due?", not a reminder yet.
--
--   * Waiting items are never due, never pushed as due, and don't stop the
--     provider's own rebooking nudge.
--   * The client answers in the app: yes clears pending_since (the item
--     becomes a normal reminder), no deletes it. Changing the timing first is
--     an ordinary interval edit.
--   * The morning after (the 09:30 cron), opted-in clients get one push per
--     day naming the appointment, or a plural line for several. Reuses the
--     maintenance_due type with metadata kind 'maintenance_ask', so the
--     existing tap route opens the ask card; no new notification type.
--   * Unanswered asks are deleted after 14 days (owner's pick).
--   * Items a client already said yes to (every row that exists today) keep
--     moving on with each completed booking, exactly as before.
--   * App builds already on phones don't read pending_since and show a
--     waiting item as an ordinary reminder, which is today's behaviour.
--
-- Redefined from live (pg_get_functiondef, read 2026-12-06) behind md5
-- guards, with only the commented 2026-12-06 deltas:
--   handle_booking_completed_maintenance, process_maintenance_reminders,
--   maintenance_notification_copy, process_rebooking_nudges,
--   maintenance_items_before_update (a client can clear pending_since, never set it).
-- Live max(version) at authoring: 20261202200000. No open PR has a newer one.

BEGIN;

DO $guard$
DECLARE
  v_expected CONSTANT jsonb := jsonb_build_object(
    'handle_booking_completed_maintenance', 'cdd53796e7f0523c39c233f983defb46',
    'process_maintenance_reminders',        '0ef84c74e0c5463eed5de945274400d0',
    'maintenance_notification_copy',        '39422b7ba7ade7564c56e601bc644d8c',
    'process_rebooking_nudges',             '5c2a0f19813969714acbaa9721b1d581',
    'maintenance_items_before_update',      '21da87051432266696bba8e284176a48');
  v_name text;
  v_md5  text;
BEGIN
  FOR v_name IN SELECT jsonb_object_keys(v_expected) LOOP
    SELECT md5(pg_get_functiondef(p.oid)) INTO v_md5
      FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
     WHERE n.nspname = 'public' AND p.proname = v_name;
    IF v_md5 IS DISTINCT FROM v_expected->>v_name THEN
      RAISE EXCEPTION 'public.%() changed live since 2026-12-06 (md5 %); redo this migration from the live body', v_name, v_md5;
    END IF;
  END LOOP;
END
$guard$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Columns
-- ─────────────────────────────────────────────────────────────────────────────

ALTER TABLE public.maintenance_items
  -- When the item started waiting for the client's answer. NULL = it's hers.
  ADD COLUMN IF NOT EXISTS pending_since timestamptz,
  -- The day the "after your appointment" push went for it, so it goes once.
  ADD COLUMN IF NOT EXISTS ask_pushed_on date;

-- Only a booking-made item is ever asked about.
ALTER TABLE public.maintenance_items DROP CONSTRAINT IF EXISTS maintenance_items_pending_from_booking;
ALTER TABLE public.maintenance_items ADD CONSTRAINT maintenance_items_pending_from_booking
  CHECK (pending_since IS NULL OR origin = 'booking');

-- The client answers yes by clearing it. maintenance_items_before_update()
-- below keeps any other value a client sends, so the grant is clear-only.
GRANT UPDATE (pending_since) ON public.maintenance_items TO authenticated;

-- The cron's two scans: expiry and the morning-after push.
CREATE INDEX IF NOT EXISTS maintenance_items_pending_idx
  ON public.maintenance_items (pending_since) WHERE pending_since IS NOT NULL;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Functions, from live
-- ─────────────────────────────────────────────────────────────────────────────


CREATE OR REPLACE FUNCTION public.handle_booking_completed_maintenance()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_provider_user uuid;
  v_display_name  text;
  v_nudge         text;
  v_service_name  text;
  v_category      text;
  v_aftercare     text;
  v_title         text;
  v_type_key      text;
  v_type_weeks    int;
  v_weeks         int;
  v_source        text;
  v_learned_days  int;
  v_learned_from  int;
  v_copy          RECORD;
BEGIN
  -- service_id is null on ~half of real completed rows (deleted services):
  -- nothing to rebook, so nothing to remind about.
  IF NEW.status <> 'completed' OR OLD.status IS NOT DISTINCT FROM 'completed'
     OR NEW.service_id IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT p.user_id, p.display_name, p.automation_settings->>'rebookingNudgeWeeks'
    INTO v_provider_user, v_display_name, v_nudge
    FROM public.providers p WHERE p.id = NEW.provider_id;

  -- A provider's booking with themselves is not a client relationship.
  IF NOT FOUND OR v_provider_user = NEW.user_id THEN
    RETURN NEW;
  END IF;

  SELECT s.name, upper(COALESCE(s.service_category, NEW.service_category_snapshot)),
         NULLIF(btrim(s.aftercare_notes), '')
    INTO v_service_name, v_category, v_aftercare
    FROM public.services s WHERE s.id = NEW.service_id;
  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  -- The item. Its own exception block: a failure here must never roll back
  -- the booking's completion, nor stop the aftercare notice below.
  BEGIN
    v_title := left(COALESCE(NULLIF(btrim(NEW.service_name_snapshot), ''), v_service_name), 80);

    v_type_key := public.maintenance_type_for(v_category, v_title);
    SELECT t.default_weeks INTO v_type_weeks
      FROM public.maintenance_service_types t WHERE t.key = v_type_key;

    -- Categories with no type (MUA, injectables, consultations) make no item.
    IF v_type_key IS NOT NULL THEN
      -- How often this client actually goes, from their own completed
      -- bookings of this type. Kept on the row even when it isn't the
      -- interval in use, so the card can show it next to the provider's.
      SELECT l.learned_days, l.learned_from INTO v_learned_days, v_learned_from
        FROM public.maintenance_learned_gap(NEW.user_id, v_type_key) l;

      -- Precedence (user decision 2026-10-19): a client-set interval (kept
      -- below), then the provider's own recommendation, then the client's
      -- learned habit, then our neutral default.
      -- Length-checked before the cast, so a huge number can't overflow and
      -- quietly skip the item.
      IF v_nudge ~ '^[0-9]{1,2}$' AND v_nudge::int BETWEEN 1 AND 52 THEN
        v_weeks := v_nudge::int;  v_source := 'provider';
      ELSIF v_learned_days IS NOT NULL THEN
        v_weeks := LEAST(52, GREATEST(1, round(v_learned_days / 7.0)::int));  v_source := 'learned';
      ELSE
        v_weeks := v_type_weeks;  v_source := 'default';
      END IF;

      -- 2026-12-06: a new item waits for the client's answer (pending_since)
      -- instead of becoming a reminder on its own.
      INSERT INTO public.maintenance_items
        (user_id, kind, origin, title, type_key, provider_id, service_id, provider_name,
         source_booking_id, repeat_weeks, last_done_on, due_on,
         interval_source, learned_days, learned_from, pending_since)
      VALUES
        (NEW.user_id, 'service', 'booking', v_title, v_type_key, NEW.provider_id, NEW.service_id,
         COALESCE(NULLIF(btrim(v_display_name), ''), NEW.provider_name_snapshot),
         NEW.id, v_weeks, NEW.booking_date, NEW.booking_date + v_weeks * 7,
         v_source, v_learned_days, v_learned_from, now())
      ON CONFLICT (user_id, provider_id, service_id) WHERE origin = 'booking'
      DO UPDATE SET
        title             = EXCLUDED.title,
        provider_name     = EXCLUDED.provider_name,
        source_booking_id = EXCLUDED.source_booking_id,
        -- A client-edited interval is kept; only the due date resets.
        repeat_weeks      = CASE WHEN public.maintenance_items.interval_edited
                                 THEN public.maintenance_items.repeat_weeks
                                 ELSE EXCLUDED.repeat_weeks END,
        interval_source   = CASE WHEN public.maintenance_items.interval_edited
                                 THEN 'client' ELSE EXCLUDED.interval_source END,
        learned_days      = EXCLUDED.learned_days,
        learned_from      = EXCLUDED.learned_from,
        last_done_on      = EXCLUDED.last_done_on,
        -- One she already said yes to just moves on, as before. One still
        -- waiting for an answer asks again, from this appointment.
        pending_since     = CASE WHEN public.maintenance_items.pending_since IS NOT NULL
                                 THEN now() ELSE NULL END,
        ask_pushed_on     = CASE WHEN public.maintenance_items.pending_since IS NOT NULL
                                 THEN NULL ELSE public.maintenance_items.ask_pushed_on END,
        due_on            = EXCLUDED.last_done_on + 7 *
                            (CASE WHEN public.maintenance_items.interval_edited
                                  THEN public.maintenance_items.repeat_weeks
                                  ELSE EXCLUDED.repeat_weeks END)
      -- An older booking completing late never moves the item backwards.
      WHERE public.maintenance_items.last_done_on IS NULL
         OR public.maintenance_items.last_done_on <= EXCLUDED.last_done_on;
    END IF;
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'handle_booking_completed_maintenance item for booking %: %', NEW.id, SQLERRM;
  END;

  -- One aftercare notice, only when the provider wrote notes, only for a
  -- client who opted in to maintenance reminders. The text itself is shown
  -- in-app, quoted and credited; the notice is generic.
  IF v_aftercare IS NOT NULL THEN
    BEGIN
      IF EXISTS (
           SELECT 1 FROM public.users u
            WHERE u.id = NEW.user_id
              AND u.deletion_requested_at IS NULL
              AND COALESCE(u.notification_preferences->>'maintenanceReminders', 'false') = 'true')
         -- A group booking completes one row per guest for the same service:
         -- one notice, not one per row.
         AND NOT EXISTS (
           SELECT 1 FROM public.notifications n
            WHERE n.user_id = NEW.user_id
              AND n.type    = 'aftercare_available'
              AND n.metadata->>'service_id' = NEW.service_id::text
              AND n.created_at > now() - INTERVAL '1 day')
      THEN
        SELECT * INTO v_copy FROM public.maintenance_notification_copy('aftercare_available');
        INSERT INTO public.notifications
          (user_id, type, title, message, priority, is_actionable, booking_id, provider_id,
           recipient_role, metadata)
        VALUES
          (NEW.user_id, 'aftercare_available', v_copy.title, v_copy.message, 'low', TRUE,
           NEW.id, NEW.provider_id, 'client',
           jsonb_build_object('kind', 'aftercare_available', 'service_id', NEW.service_id));
      END IF;
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'handle_booking_completed_maintenance aftercare for booking %: %', NEW.id, SQLERRM;
    END;
  END IF;

  RETURN NEW;
END;
$function$;

CREATE OR REPLACE FUNCTION public.process_maintenance_reminders()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  r         RECORD;
  v_due     RECORD;
  v_again   RECORD;
  v_event   RECORD;
  v_ask     RECORD;
  v_asks    RECORD;
  a         RECORD;
  v_copy    RECORD;
  v_item    text;
  v_message text;
BEGIN
  -- One-off events expire the day after they happen.
  DELETE FROM public.maintenance_items WHERE kind = 'event' AND event_on < CURRENT_DATE;

  -- 2026-12-06: an ask nobody answered goes quietly after two weeks.
  DELETE FROM public.maintenance_items
   WHERE pending_since IS NOT NULL AND pending_since < now() - INTERVAL '14 days';

  SELECT * INTO v_due   FROM public.maintenance_notification_copy('maintenance_due');
  SELECT * INTO v_again FROM public.maintenance_notification_copy('maintenance_due_again');
  SELECT * INTO v_event FROM public.maintenance_notification_copy('maintenance_event');
  SELECT * INTO v_ask   FROM public.maintenance_notification_copy('maintenance_ask');
  SELECT * INTO v_asks  FROM public.maintenance_notification_copy('maintenance_ask_many');

  -- 2026-12-06: the morning after an appointment, one push per client asking
  -- whether to keep it in Maintenance. Opted-in clients only, once per ask.
  -- It reuses the maintenance_due type (no new type or tap route); its
  -- metadata kind tells them apart, and the item id opens the ask card.
  FOR a IN
    SELECT i.user_id,
           count(*) AS n,
           (array_agg(i.id ORDER BY i.pending_since))[1] AS first_id,
           (array_agg(btrim(i.title)
                      || COALESCE(' with ' || NULLIF(btrim(i.provider_name), ''), '')
                      ORDER BY i.pending_since))[1] AS first_item
      FROM public.maintenance_items i
      JOIN public.users u ON u.id = i.user_id
     WHERE i.pending_since IS NOT NULL
       AND i.pending_since::date < CURRENT_DATE
       AND i.ask_pushed_on IS NULL
       AND u.deletion_requested_at IS NULL
       AND COALESCE(u.notification_preferences->>'maintenanceReminders', 'false') = 'true'
     GROUP BY i.user_id
     LIMIT 5000
  LOOP
    INSERT INTO public.notifications
      (user_id, type, title, message, priority, is_actionable, recipient_role, metadata)
    VALUES
      (a.user_id, 'maintenance_due',
       CASE WHEN a.n = 1 THEN v_ask.title ELSE v_asks.title END,
       CASE WHEN a.n = 1 THEN replace(v_ask.message, '{item}', a.first_item) ELSE v_asks.message END,
       'low', TRUE, 'client',
       jsonb_build_object('kind', 'maintenance_ask', 'maintenance_item_id', a.first_id));

    UPDATE public.maintenance_items
       SET ask_pushed_on = CURRENT_DATE
     WHERE user_id = a.user_id
       AND pending_since IS NOT NULL
       AND ask_pushed_on IS NULL;
  END LOOP;

  FOR r IN
    SELECT i.id, i.user_id, i.kind, i.event_on, i.due_push_count,
           btrim(i.title) AS title,
           NULLIF(btrim(i.provider_name), '') AS provider_name
      FROM public.maintenance_items i
      JOIN public.users u ON u.id = i.user_id
     WHERE NOT i.paused
       -- 2026-12-06: nothing is due until she said yes to it.
       AND i.pending_since IS NULL
       AND i.due_on <= CURRENT_DATE
       AND u.deletion_requested_at IS NULL
       AND COALESCE(u.notification_preferences->>'maintenanceReminders', 'false') = 'true'
       AND (
             i.due_push_count = 0
          OR (i.kind <> 'event'
              AND i.due_push_count = 1
              AND CURRENT_DATE >= GREATEST(i.due_on + 3, COALESCE(i.last_pushed_on, i.due_on) + 3))
           )
       AND NOT (
             i.kind <> 'event'
         AND EXISTS (
               SELECT 1 FROM public.bookings b
                WHERE b.user_id = i.user_id
                  AND b.status IN ('pending', 'confirmed', 'in_progress')
                  AND b.booking_date >= CURRENT_DATE
                  AND (   (i.service_id IS NOT NULL AND b.service_id = i.service_id)
                       OR (i.service_id IS NULL AND i.provider_id IS NOT NULL
                           AND b.provider_id = i.provider_id)))
           )
     ORDER BY i.due_on
     LIMIT 5000
  LOOP
    IF r.kind = 'event' THEN
      v_copy := v_event;
    ELSIF r.due_push_count > 0 THEN
      v_copy := v_again;
    ELSE
      v_copy := v_due;
    END IF;

    v_item := r.title
           || CASE WHEN r.kind = 'service' AND r.provider_name IS NOT NULL
                   THEN ' with ' || r.provider_name ELSE '' END;
    v_message := replace(replace(v_copy.message, '{item}', v_item),
                         '{date}', COALESCE(to_char(r.event_on, 'Dy FMDD Mon'), ''));

    INSERT INTO public.notifications
      (user_id, type, title, message, priority, is_actionable, recipient_role, metadata)
    VALUES
      (r.user_id, 'maintenance_due', v_copy.title, v_message, 'low', TRUE, 'client',
       jsonb_build_object('kind', 'maintenance_due', 'maintenance_item_id', r.id));

    UPDATE public.maintenance_items
       SET due_push_count = due_push_count + 1,
           last_pushed_on = CURRENT_DATE
     WHERE id = r.id;
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.maintenance_notification_copy(p_type text)
 RETURNS TABLE(title text, message text)
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT v.title, v.message
    FROM (VALUES
      ('maintenance_due',       'Maintenance reminder', 'Your {item} is due.'),
      ('maintenance_due_again', 'Maintenance reminder', 'Your {item} is still due.'),
      ('maintenance_event',     'Maintenance reminder', 'Time to book in for {item} on {date}.'),
      ('aftercare_available',   'Aftercare notes',      'Aftercare notes from your provider are available.'),
      ('prep_line',             NULL,                   ' Prep notes are available for your booking.'),
      -- 2026-12-06: the morning after an appointment.
      ('maintenance_ask',       'After your appointment', 'Want us to remember when your {item} is next due?'),
      ('maintenance_ask_many',  'After your appointments', 'Want us to remember when your last appointments are next due?')
    ) AS v(kind, title, message)
   WHERE v.kind = p_type;
$function$;

CREATE OR REPLACE FUNCTION public.process_rebooking_nudges()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT
      b.user_id,
      b.provider_id,
      p.display_name,
      (p.automation_settings->>'rebookingNudgeWeeks')::INT AS nudge_weeks,
      (ARRAY_AGG(b.service_name_snapshot ORDER BY b.booking_date DESC))[1] AS last_service_name,
      (ARRAY_AGG(b.service_id ORDER BY b.booking_date DESC))[1] AS last_service_id
    FROM public.bookings b
    JOIN public.providers p ON p.id = b.provider_id
    WHERE p.automation_settings->>'rebookingNudgeWeeks' ~ '^[0-9]+$'
      AND b.status = 'completed'
    GROUP BY b.user_id, b.provider_id, p.display_name, p.automation_settings
    HAVING MAX(b.booking_date) = CURRENT_DATE
      - ((p.automation_settings->>'rebookingNudgeWeeks')::INT * 7)
      AND NOT EXISTS (
        SELECT 1 FROM public.bookings up
         WHERE up.user_id = b.user_id
           AND up.provider_id = b.provider_id
           AND up.status IN ('pending', 'confirmed')
           AND up.booking_date >= CURRENT_DATE
      )
  LOOP
    IF EXISTS (
      SELECT 1 FROM public.notifications n
       WHERE n.user_id     = r.user_id
         AND n.provider_id = r.provider_id
         AND n.type        = 'rebooking_nudge'
         AND n.created_at  > NOW() - INTERVAL '21 days'
    ) THEN CONTINUE; END IF;

    -- The client is already tracking this in Beauty Maintenance AND has opted
    -- in to its reminders, so that reminder covers it: one reminder about one
    -- thing. Without the opt-in the nudge still goes — otherwise each feature
    -- would assume the other one reminds them and neither would. A
    -- provider-only item (no service) covers any service with that provider.
    IF EXISTS (
      SELECT 1
        FROM public.maintenance_items mi
        JOIN public.users u ON u.id = mi.user_id
       WHERE mi.user_id     = r.user_id
         AND mi.provider_id = r.provider_id
         AND NOT mi.paused
         -- 2026-12-06: an unanswered ask isn't a reminder she has, so the
         -- provider's own nudge still goes.
         AND mi.pending_since IS NULL
         AND (mi.service_id = r.last_service_id OR mi.service_id IS NULL)
         AND COALESCE(u.notification_preferences->>'maintenanceReminders', 'false') = 'true'
    ) THEN CONTINUE; END IF;

    INSERT INTO public.notifications
      (user_id, type, title, message, priority, is_actionable, provider_id, metadata)
    VALUES (
      r.user_id,
      'rebooking_nudge',
      COALESCE(r.display_name, 'Your provider') || ' misses you!',
      'It''s been ' || r.nudge_weeks || ' week' || CASE WHEN r.nudge_weeks = 1 THEN '' ELSE 's' END ||
        ' since your last ' || COALESCE(r.last_service_name, 'appointment') ||
        ' with ' || COALESCE(r.display_name, 'them') || ' — book your next one now.',
      'medium',
      TRUE,
      r.provider_id,
      jsonb_build_object('kind', 'rebooking_nudge')
    );
  END LOOP;
END;
$function$;

CREATE OR REPLACE FUNCTION public.maintenance_items_before_update()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  NEW.updated_at := now();
  IF NEW.due_on IS DISTINCT FROM OLD.due_on THEN
    NEW.due_push_count := 0;
    NEW.last_pushed_on := NULL;
  END IF;
  -- The client's own interval, the moment they set one, even at the same value.
  IF NEW.interval_edited AND (NEW.repeat_weeks IS DISTINCT FROM OLD.repeat_weeks OR NOT OLD.interval_edited) THEN
    NEW.interval_source := 'client';
  END IF;
  -- 2026-12-06: a client's yes clears pending_since; a client never sets it.
  -- (Not SECURITY DEFINER, so a client's write runs as 'authenticated'; the
  -- completion trigger and the cron run as the owner and are unaffected.)
  IF current_user = 'authenticated'
     AND NEW.pending_since IS NOT NULL
     AND NEW.pending_since IS DISTINCT FROM OLD.pending_since THEN
    NEW.pending_since := OLD.pending_since;
  END IF;
  RETURN NEW;
END;
$function$;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261206120000', 'maintenance_asks_after_appointment')
ON CONFLICT (version) DO NOTHING;

COMMIT;
