-- Available this week shows the next three free times under each provider's
-- name, in square boxes (owner, 2026-12-30: "it should have the square boxes
-- and be under the name like in design", then picked three).
--
-- 20261230120000 returned the first free start in each window (next_today,
-- next_tomorrow, next_this_week). Those become arrays of up to three starts,
-- earliest first, with each start counted once: times_today, times_tomorrow,
-- times_this_week (London wall-clock, timestamp without time zone). Nothing
-- else in the function changes. The app moves to the new columns in the
-- same change; a build still reading next_* just shows no time.
--
-- The return type changes, so it is dropped and created again in this
-- transaction with its live grants (authenticated only).
--
-- Redefined from live on 2026-12-30; the md5 guard refuses if it has changed.

BEGIN;

DO $$
BEGIN
  IF md5(pg_get_functiondef('public.get_providers_availability(text[],text)'::regprocedure))
     <> 'c26f9d1310960ab9345e9e39c76a1878' THEN
    RAISE EXCEPTION 'get_providers_availability changed since this migration was written; redefine it from live again.';
  END IF;
END $$;

DROP FUNCTION public.get_providers_availability(text[], text);

CREATE FUNCTION public.get_providers_availability(p_slugs text[], p_hair_type text DEFAULT NULL::text)
 RETURNS TABLE(slug text, status text, hair_match boolean, available_today boolean, available_tomorrow boolean, available_this_week boolean, times_today timestamp without time zone[], times_tomorrow timestamp without time zone[], times_this_week timestamp without time zone[])
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
WITH listed AS (
  SELECT p.id, p.slug, p.hair_types_catered,
         coalesce(p.booking_window_days, 60) AS booking_window_days,
         coalesce(p.slot_interval_mins, 60) AS slot_interval_mins,
         coalesce(p.buffer_mins, 0) AS buffer_mins,
         coalesce(p.min_booking_notice_hrs, 0) AS min_booking_notice_hrs
  FROM public.providers p
  WHERE p.slug = ANY(p_slugs)
    AND p.has_gone_live = true
    AND p.is_active = true
),
clock AS (
  SELECT (now() AT TIME ZONE 'Europe/London') AS local_now
),
days AS (
  SELECT d::date AS day, extract(dow FROM d)::integer AS dow
  FROM generate_series(current_date, current_date + 6, interval '1 day') AS d
),
service_options AS (
  SELECT s.provider_id, s.duration_minutes,
         coalesce(s.buffer_before_mins, 0) AS buffer_before_mins,
         coalesce(s.buffer_after_mins, l.buffer_mins) AS buffer_after_mins,
         s.latest_start_time
  FROM public.services s
  JOIN listed l ON l.id = s.provider_id
  WHERE s.is_active = true
),
schedule_windows AS (
  SELECT l.id AS provider_id, d.day, w.start_time, w.end_time
  FROM listed l
  CROSS JOIN days d
  CROSS JOIN LATERAL (
    SELECT o.start_time, o.end_time
    FROM public.provider_availability_overrides o
    WHERE o.provider_id = l.id AND o.availability_date = d.day
      AND o.is_closed = false AND o.start_time IS NOT NULL AND o.end_time IS NOT NULL
      AND NOT EXISTS (
        SELECT 1 FROM public.provider_blocked_dates bd
        WHERE bd.provider_id = l.id AND bd.blocked_date = d.day
      )
    UNION ALL
    SELECT w2.start_time, w2.end_time
    FROM public.provider_availability_windows w2
    WHERE w2.provider_id = l.id AND w2.day_of_week = d.dow
      AND NOT EXISTS (
        SELECT 1 FROM public.provider_availability_overrides o
        WHERE o.provider_id = l.id AND o.availability_date = d.day
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.provider_blocked_dates bd
        WHERE bd.provider_id = l.id AND bd.blocked_date = d.day
      )
    UNION ALL
    SELECT a.open_time, a.close_time
    FROM public.provider_availability a
    WHERE a.provider_id = l.id AND a.day_of_week = d.dow AND a.is_closed = false
      AND NOT EXISTS (
        SELECT 1 FROM public.provider_availability_overrides o
        WHERE o.provider_id = l.id AND o.availability_date = d.day
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.provider_availability_windows w2
        WHERE w2.provider_id = l.id AND w2.day_of_week = d.dow
      )
      AND NOT EXISTS (
        SELECT 1 FROM public.provider_blocked_dates bd
        WHERE bd.provider_id = l.id AND bd.blocked_date = d.day
      )
  ) w
),
candidates AS (
  SELECT l.id AS provider_id, sw.day,
         sw.day + make_interval(mins => slot_minute) AS starts_at,
         sw.day + make_interval(mins => slot_minute + so.duration_minutes) AS ends_at,
         so.buffer_before_mins, so.buffer_after_mins
  FROM listed l
  JOIN schedule_windows sw ON sw.provider_id = l.id
  JOIN service_options so ON so.provider_id = l.id
  CROSS JOIN clock c
  CROSS JOIN LATERAL generate_series(
    extract(epoch FROM sw.start_time)::integer / 60,
    (extract(epoch FROM sw.end_time)::integer / 60) - so.duration_minutes,
    CASE WHEN l.slot_interval_mins IN (15, 30, 60) THEN l.slot_interval_mins ELSE 60 END
  ) AS slot_minute
  -- The first two lines are kept exactly as live (bracketed, unchanged in
  -- meaning) so the latest-start line below applies to every provider.
  WHERE (l.booking_window_days <= 0 OR sw.day <= current_date + l.booking_window_days
    AND sw.day + make_interval(mins => slot_minute) >= c.local_now + make_interval(hours => l.min_booking_notice_hrs))
    AND (so.latest_start_time IS NULL OR slot_minute <= extract(epoch FROM so.latest_start_time)::integer / 60)
),
bookable_slots AS (
  SELECT c.provider_id, c.day, c.starts_at
  FROM candidates c
  WHERE NOT EXISTS (
    SELECT 1
    FROM public.bookings b
    WHERE b.provider_id = c.provider_id
      AND b.booking_date = c.day
      AND b.status IN ('pending', 'confirmed', 'in_progress', 'on_hold')
      AND coalesce(b.effective_start, b.booking_date + b.booking_time)
            < c.ends_at + make_interval(mins => c.buffer_after_mins)
      AND coalesce(b.effective_end, b.booking_date + coalesce(b.end_time, b.booking_time + interval '1 hour'))
            > c.starts_at - make_interval(mins => c.buffer_before_mins)
  )
),
counts AS (
  SELECT provider_id,
         count(*) AS slot_count,
         bool_or(day = current_date) AS today,
         bool_or(day = current_date + 1) AS tomorrow,
         bool_or(day BETWEEN current_date AND current_date + 6) AS this_week,
         -- The next three free start times in each window, earliest first
         -- (owner, 2026-12-30: three boxes under the name). Several services
         -- can share a start, so each time is counted once.
         (array_agg(DISTINCT starts_at ORDER BY starts_at) FILTER (WHERE day = current_date))[1:3] AS times_today,
         (array_agg(DISTINCT starts_at ORDER BY starts_at) FILTER (WHERE day = current_date + 1))[1:3] AS times_tomorrow,
         (array_agg(DISTINCT starts_at ORDER BY starts_at) FILTER (WHERE day BETWEEN current_date AND current_date + 6))[1:3] AS times_this_week
  FROM bookable_slots
  GROUP BY provider_id
)
SELECT l.slug,
  CASE
    WHEN coalesce(c.slot_count, 0) >= 3 THEN 'available'
    WHEN coalesce(c.slot_count, 0) > 0 THEN 'limited'
    ELSE 'none'
  END AS status,
  CASE
    WHEN p_hair_type IS NULL THEN true
    WHEN l.hair_types_catered IS NULL OR array_length(l.hair_types_catered, 1) IS NULL THEN true
    ELSE public.hair_type_matches(l.hair_types_catered, p_hair_type)
  END AS hair_match,
  coalesce(c.today, false) AS available_today,
  coalesce(c.tomorrow, false) AS available_tomorrow,
  coalesce(c.this_week, false) AS available_this_week,
  c.times_today,
  c.times_tomorrow,
  c.times_this_week
FROM listed l
LEFT JOIN counts c ON c.provider_id = l.id;
$function$;

-- The same grants as live: signed-in users only.
REVOKE ALL ON FUNCTION public.get_providers_availability(text[], text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_providers_availability(text[], text) TO authenticated, service_role;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261230130000', 'availability_three_free_times')
ON CONFLICT (version) DO NOTHING;

COMMIT;
