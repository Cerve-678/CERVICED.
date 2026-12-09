-- 20261209100000_check_in_loyalty_line.sql
--
-- The artist's day-after check-in (process_post_appt_check_ins, only when
-- she has switched it on) ends with one line about her loyalty card, when
-- she runs one. The owner's call on 2026-12-09: it's an offer to come back,
-- in the same message.
--
--   - The client's card is full, and its reward isn't on a booking yet:
--       "Your loyalty card with Amara is full: 50% off your next booking."
--   - The client's card has stamps in the round in progress:
--       "Your loyalty card with Amara is on 3 of 6. 3 more visits and you get
--        50% off your next booking."
--   - The client has no card with her, or a new round with no stamps yet:
--       "Amara has a loyalty card: after 6 visits, 50% off your next booking."
--
-- A full card is mentioned even if she has since switched her card off (the
-- reward still comes off the next booking). The other two need the card on.
-- Numbers come from the same tables and phrase as the stamp notification
-- (20261208230000_loyalty_cards), so the two never disagree.
--
-- process_post_appt_check_ins is redefined from its live definition
-- (pg_get_functiondef, 2026-12-09), behind an md5 guard. Only the message
-- changes; if the loyalty line can't be worked out, the check-in still goes
-- out without it. Grants are kept by CREATE OR REPLACE (postgres and
-- service_role only).

BEGIN;

DO $guard$
BEGIN
  IF md5(pg_get_functiondef('public.process_post_appt_check_ins()'::regprocedure))
     IS DISTINCT FROM '65477876e2cfae023395a120aa9a26e4' THEN
    RAISE EXCEPTION 'process_post_appt_check_ins changed since this was written; rebuild it from the live definition';
  END IF;
END
$guard$;

-- The loyalty line for one client and one artist, or NULL for none.
CREATE FUNCTION public.loyalty_check_in_line(p_provider_id uuid, p_client_id uuid, p_name text)
RETURNS text
LANGUAGE plpgsql
STABLE
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_card public.loyalty_cards%ROWTYPE;
  v_m public.loyalty_memberships%ROWTYPE;
  v_reward public.loyalty_rewards%ROWTYPE;
  v_count integer := 0;
  v_left integer;
BEGIN
  IF p_name IS NULL OR btrim(p_name) = '' THEN RETURN NULL; END IF;

  SELECT * INTO v_m FROM public.loyalty_memberships
   WHERE provider_id = p_provider_id AND client_id = p_client_id;

  IF FOUND THEN
    SELECT r.* INTO v_reward FROM public.loyalty_rewards r
     WHERE r.membership_id = v_m.id
       AND r.given_in_person_at IS NULL
       AND NOT public.loyalty_reward_in_use(r.id)
     ORDER BY r.earned_at, r.id
     LIMIT 1;
    IF FOUND THEN
      RETURN 'Your loyalty card with ' || p_name || ' is full: '
        || public.loyalty_reward_phrase(v_reward.reward_type, v_reward.reward_value, v_reward.reward_cap)
        || ' your next booking.';
    END IF;
  END IF;

  SELECT * INTO v_card FROM public.loyalty_cards
   WHERE provider_id = p_provider_id AND is_active;
  IF NOT FOUND THEN RETURN NULL; END IF;

  IF v_m.id IS NOT NULL THEN
    SELECT count(*) INTO v_count FROM public.loyalty_stamps
     WHERE membership_id = v_m.id AND reward_id IS NULL;
  END IF;

  IF v_count > 0 THEN
    v_left := v_m.visits_required - v_count;
    RETURN 'Your loyalty card with ' || p_name || ' is on ' || v_count || ' of ' || v_m.visits_required
      || '. ' || v_left || ' more ' || CASE WHEN v_left = 1 THEN 'visit' ELSE 'visits' END
      || ' and you get '
      || public.loyalty_reward_phrase(v_m.reward_type, v_m.reward_value, v_m.reward_cap)
      || ' your next booking.';
  END IF;

  RETURN p_name || ' has a loyalty card: after ' || v_card.visits_required || ' visits, '
    || public.loyalty_reward_phrase(v_card.reward_type, v_card.reward_value, v_card.reward_cap)
    || ' your next booking.';
END;
$$;

REVOKE ALL ON FUNCTION public.loyalty_check_in_line(uuid, uuid, text) FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.process_post_appt_check_ins()
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  r RECORD;
  v_loyalty text;
BEGIN
  FOR r IN
    SELECT
      b.id AS booking_id,
      b.user_id,
      b.provider_id,
      b.service_name_snapshot,
      p.display_name
    FROM public.bookings b
    JOIN public.providers p ON p.id = b.provider_id
    WHERE b.status = 'completed'
      AND b.booking_date = CURRENT_DATE - 1
      AND COALESCE((p.automation_settings->>'postApptCheckIn')::BOOLEAN, FALSE) = TRUE
      AND NOT EXISTS (
        SELECT 1 FROM public.notifications n
         WHERE n.booking_id = b.id
           AND n.user_id    = b.user_id
           AND n.metadata->>'kind' = 'post_appt_check_in'
      )
  LOOP
    -- The artist's loyalty card, if she runs one (20261209100000). Never
    -- stops the check-in itself.
    BEGIN
      v_loyalty := public.loyalty_check_in_line(r.provider_id, r.user_id, r.display_name);
    EXCEPTION WHEN OTHERS THEN
      RAISE WARNING 'check-in loyalty line skipped for booking %: %', r.booking_id, SQLERRM;
      v_loyalty := NULL;
    END;

    INSERT INTO public.notifications
      (user_id, type, title, message, priority, is_actionable, booking_id, provider_id, metadata)
    VALUES (
      r.user_id,
      'post_appt_check_in',
      COALESCE(r.display_name, 'Your provider') || ' — Checking In',
      'How are you getting on after your ' || COALESCE(r.service_name_snapshot, 'appointment') ||
        '? If you have a moment, leave ' || COALESCE(r.display_name, 'them') ||
        ' some personal feedback on your visit.'
        || COALESCE(' ' || v_loyalty, ''),
      'low',
      TRUE,
      r.booking_id,
      r.provider_id,
      jsonb_build_object('kind', 'post_appt_check_in')
    );
  END LOOP;
END;
$function$;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261209100000', 'check_in_loyalty_line')
ON CONFLICT (version) DO NOTHING;

COMMIT;
