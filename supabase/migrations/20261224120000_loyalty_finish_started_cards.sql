-- 20261224120000_loyalty_finish_started_cards.sql
--
-- A card that's off still lets clients finish the one they started
-- (owner, 2026-12-24: "shouldn't they be able to complete the cards they
-- already began").
--
-- Before: turning the card off stopped every stamp, so a client on 4 of 6
-- could never fill it. Rewards already earned were never affected and still
-- aren't (prepare_checkout and mark_loyalty_reward_given don't read is_active).
--
-- Now, with the card off:
--   * a client with at least one stamp on their current round keeps getting
--     stamps (booking, from the booking screen, or from Clientele) until that
--     round is full and becomes a reward, as before;
--   * a client with no stamps on a current round doesn't start one, and a
--     client whose round has just filled doesn't start the next.
--
-- One new helper, loyalty_card_open_for(provider, client), says which. The
-- six functions below are redefined from their live bodies (read 2026-12-24)
-- behind md5 guards; each changes only where it read c.is_active. Money is
-- not touched.

DO $$
DECLARE
  v_expected constant jsonb := jsonb_build_object(
    'public.loyalty_add_stamp(uuid,uuid,date,text,uuid,uuid)', '57a3112ace6d10883b2ff7cf18cbd484',
    'public.loyalty_stamp_on_booking_completed()',              '798ff3b45cc56483e256a3d4a21a6a56',
    'public.add_loyalty_stamp_by_hand(uuid)',                   '7502992a2bbbecd5a1afed99fda28ef2',
    'public.add_loyalty_stamp_for_booking(uuid)',               'a5b9d7b260130a928445823305f4e30e',
    'public.get_booking_loyalty(uuid)',                         '092bf32b7de1cd4a612286b5dc704cf3',
    'public.loyalty_check_in_line(uuid,uuid,text)',             '29eeb1d6ccae2731161763e93550a216');
  v_sig text;
BEGIN
  FOR v_sig IN SELECT jsonb_object_keys(v_expected) LOOP
    IF (SELECT md5(prosrc) FROM pg_proc WHERE oid = v_sig::regprocedure)
       IS DISTINCT FROM v_expected->>v_sig THEN
      RAISE EXCEPTION '% changed since this migration was written', v_sig;
    END IF;
  END LOOP;
END $$;

-- ── Is the card open to this client? ────────────────────────────────────────
-- On: open to everyone. Off: open only to a client part way through a round.
CREATE FUNCTION public.loyalty_card_open_for(p_provider_id uuid, p_client_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.loyalty_cards c
     WHERE c.provider_id = p_provider_id
       AND (c.is_active OR EXISTS (
             SELECT 1 FROM public.loyalty_memberships m
               JOIN public.loyalty_stamps s ON s.membership_id = m.id AND s.reward_id IS NULL
              WHERE m.provider_id = p_provider_id AND m.client_id = p_client_id)))
$$;
-- The revoke matters: callable by anyone, this would say whether a client
-- has a started card with an artist. Only the functions below call it.
REVOKE ALL ON FUNCTION public.loyalty_card_open_for(uuid, uuid) FROM PUBLIC, anon, authenticated;

-- ── Adding a stamp ──────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.loyalty_add_stamp(p_provider_id uuid, p_client_id uuid, p_on date, p_source text, p_booking_id uuid, p_added_by uuid)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_card public.loyalty_cards%ROWTYPE;
  v_m public.loyalty_memberships%ROWTYPE;
  v_stamp_id uuid;
  v_count integer;
  v_reward_id uuid;
  v_name text;
  v_phrase text;
BEGIN
  SELECT * INTO v_card FROM public.loyalty_cards WHERE provider_id = p_provider_id;
  -- Off still lets a client finish the round they started (20261224120000).
  IF NOT FOUND OR NOT public.loyalty_card_open_for(p_provider_id, p_client_id) THEN RETURN false; END IF;

  INSERT INTO public.loyalty_memberships
    (provider_id, client_id, visits_required, reward_type, reward_value, reward_cap, service_ids)
  VALUES (p_provider_id, p_client_id, v_card.visits_required, v_card.reward_type,
          v_card.reward_value, v_card.reward_cap, v_card.service_ids)
  ON CONFLICT (provider_id, client_id) DO NOTHING;
  SELECT * INTO v_m FROM public.loyalty_memberships
   WHERE provider_id = p_provider_id AND client_id = p_client_id
   FOR UPDATE;

  INSERT INTO public.loyalty_stamps (membership_id, booking_id, source, added_by, stamped_on)
  VALUES (v_m.id, p_booking_id, p_source, p_added_by, p_on)
  ON CONFLICT DO NOTHING
  RETURNING id INTO v_stamp_id;
  IF v_stamp_id IS NULL THEN RETURN false; END IF;

  SELECT count(*) INTO v_count FROM public.loyalty_stamps
   WHERE membership_id = v_m.id AND reward_id IS NULL;

  SELECT display_name INTO v_name FROM public.providers WHERE id = p_provider_id;
  v_phrase := public.loyalty_reward_phrase(v_m.reward_type, v_m.reward_value, v_m.reward_cap);

  IF v_count >= v_m.visits_required THEN
    INSERT INTO public.loyalty_rewards
      (membership_id, provider_id, client_id, reward_type, reward_value, reward_cap, service_ids)
    VALUES (v_m.id, p_provider_id, p_client_id, v_m.reward_type, v_m.reward_value,
            v_m.reward_cap, v_m.service_ids)
    RETURNING id INTO v_reward_id;
    UPDATE public.loyalty_stamps SET reward_id = v_reward_id
     WHERE membership_id = v_m.id AND reward_id IS NULL;
    -- The next round is on the artist's card as it is now.
    UPDATE public.loyalty_memberships SET
      visits_required = v_card.visits_required, reward_type = v_card.reward_type,
      reward_value = v_card.reward_value, reward_cap = v_card.reward_cap,
      service_ids = v_card.service_ids
     WHERE id = v_m.id;

    INSERT INTO public.notifications
      (user_id, type, title, message, priority, is_actionable, provider_id, recipient_role, metadata)
    VALUES (p_client_id, 'loyalty_stamp', v_name || ' · your loyalty card',
            'Your card is full: ' || v_phrase || ' your next booking with ' || v_name || '.',
            'medium', true, p_provider_id, 'client',
            jsonb_build_object('reward_id', v_reward_id));
  ELSE
    INSERT INTO public.notifications
      (user_id, type, title, message, priority, is_actionable, provider_id, recipient_role, metadata)
    VALUES (p_client_id, 'loyalty_stamp', v_name || ' · your loyalty card',
            'That''s ' || v_count || ' of ' || v_m.visits_required || '. '
              || (v_m.visits_required - v_count) || ' more '
              || CASE WHEN v_m.visits_required - v_count = 1 THEN 'visit' ELSE 'visits' END
              || ' and you get ' || v_phrase || ' your next booking.',
            'low', true, p_provider_id, 'client',
            jsonb_build_object('stamps', v_count, 'of', v_m.visits_required));
  END IF;
  RETURN true;
END;
$function$;

-- ── A completed booking stamps itself ───────────────────────────────────────
CREATE OR REPLACE FUNCTION public.loyalty_stamp_on_booking_completed()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_service_ids uuid[];
BEGIN
  IF NEW.user_id IS NULL THEN RETURN NEW; END IF;
  BEGIN
    SELECT COALESCE(m.service_ids, c.service_ids) INTO v_service_ids
      FROM public.loyalty_cards c
      LEFT JOIN public.loyalty_memberships m
        ON m.provider_id = c.provider_id AND m.client_id = NEW.user_id
     WHERE c.provider_id = NEW.provider_id AND c.stamping = 'auto'
       AND public.loyalty_card_open_for(c.provider_id, NEW.user_id);
    IF NOT FOUND THEN RETURN NEW; END IF;
    IF cardinality(v_service_ids) > 0
       AND (NEW.service_id IS NULL OR NOT NEW.service_id = ANY (v_service_ids)) THEN
      RETURN NEW;
    END IF;
    PERFORM public.loyalty_add_stamp(NEW.provider_id, NEW.user_id, NEW.booking_date,
                                     'booking', NEW.id, NULL);
  EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'loyalty stamp not added for booking %: %', NEW.id, SQLERRM;
  END;
  RETURN NEW;
END;
$function$;

-- ── The artist adds a stamp from Clientele ──────────────────────────────────
CREATE OR REPLACE FUNCTION public.add_loyalty_stamp_by_hand(p_client_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_provider_id uuid;
  v_today date := (now() AT TIME ZONE 'Europe/London')::date;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  SELECT p.id INTO v_provider_id FROM public.providers p WHERE p.user_id = auth.uid() LIMIT 1;
  IF v_provider_id IS NULL THEN RAISE EXCEPTION 'Only an artist can add a stamp'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.loyalty_cards c WHERE c.provider_id = v_provider_id) THEN
    RAISE EXCEPTION 'Turn on your loyalty card first';
  END IF;
  -- A booking she has accepted (confirmed, under way or done), so a request
  -- she hasn't answered doesn't make someone her client. This is not proof of
  -- a real visit: an artist can also add a booking row for any account herself
  -- (bookings_provider_insert), as she already can to send them a booking.
  -- The stamp only ever costs her, and records that she added it.
  IF p_client_id IS NULL OR p_client_id = auth.uid() OR NOT EXISTS (
    SELECT 1 FROM public.bookings b
     WHERE b.provider_id = v_provider_id AND b.user_id = p_client_id
       AND b.status IN ('confirmed', 'in_progress', 'completed')
  ) THEN
    RAISE EXCEPTION 'You can only add a stamp for one of your clients';
  END IF;
  IF NOT public.loyalty_card_open_for(v_provider_id, p_client_id) THEN
    RAISE EXCEPTION 'Your card is off. Only clients who''ve already started one can still get stamps';
  END IF;
  IF NOT public.loyalty_add_stamp(v_provider_id, p_client_id, v_today, 'manual', NULL, auth.uid()) THEN
    RAISE EXCEPTION 'They already have a stamp for today';
  END IF;
END;
$function$;

-- ── The artist stamps a visit from its booking ──────────────────────────────
CREATE OR REPLACE FUNCTION public.add_loyalty_stamp_for_booking(p_booking_id uuid)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_provider_id uuid;
  v_b public.bookings%ROWTYPE;
  v_service_ids uuid[];
  v_today date := (now() AT TIME ZONE 'Europe/London')::date;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  SELECT p.id INTO v_provider_id FROM public.providers p WHERE p.user_id = auth.uid() LIMIT 1;
  IF v_provider_id IS NULL THEN RAISE EXCEPTION 'Only an artist can add a stamp'; END IF;

  SELECT * INTO v_b FROM public.bookings b WHERE b.id = p_booking_id AND b.provider_id = v_provider_id;
  IF NOT FOUND OR v_b.user_id IS NULL OR v_b.user_id = auth.uid() THEN
    RAISE EXCEPTION 'You can only stamp one of your own bookings';
  END IF;

  SELECT COALESCE(m.service_ids, c.service_ids) INTO v_service_ids
    FROM public.loyalty_cards c
    LEFT JOIN public.loyalty_memberships m
      ON m.provider_id = c.provider_id AND m.client_id = v_b.user_id
   WHERE c.provider_id = v_provider_id;
  IF NOT FOUND THEN RAISE EXCEPTION 'Turn on your loyalty card first'; END IF;
  IF NOT public.loyalty_card_open_for(v_provider_id, v_b.user_id) THEN
    RAISE EXCEPTION 'Your card is off. Only clients who''ve already started one can still get stamps';
  END IF;

  IF v_b.status NOT IN ('confirmed', 'in_progress', 'completed') OR v_b.booking_date > v_today THEN
    RAISE EXCEPTION 'You can add a stamp once the appointment has happened';
  END IF;
  IF cardinality(v_service_ids) > 0
     AND (v_b.service_id IS NULL OR NOT v_b.service_id = ANY (v_service_ids)) THEN
    RAISE EXCEPTION 'This service doesn''t count on your loyalty card';
  END IF;

  IF NOT public.loyalty_add_stamp(v_provider_id, v_b.user_id, v_b.booking_date,
                                  'manual', v_b.id, auth.uid()) THEN
    RAISE EXCEPTION 'This visit already has a stamp';
  END IF;
END;
$function$;

-- ── Where the client is, on the booking screen ──────────────────────────────
-- Shown while the card is open to them, so an artist with her card off still
-- sees (and can stamp) a client finishing theirs.
CREATE OR REPLACE FUNCTION public.get_booking_loyalty(p_booking_id uuid)
 RETURNS TABLE(stamping text, stamps integer, visits_required integer, stamped boolean, service_counts boolean)
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_provider_id uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  SELECT p.id INTO v_provider_id FROM public.providers p WHERE p.user_id = auth.uid() LIMIT 1;
  IF v_provider_id IS NULL THEN RETURN; END IF;

  RETURN QUERY
  SELECT c.stamping,
         COALESCE((SELECT count(*)::integer FROM public.loyalty_stamps s
                    WHERE s.membership_id = m.id AND s.reward_id IS NULL), 0),
         COALESCE(m.visits_required, c.visits_required),
         EXISTS (SELECT 1 FROM public.loyalty_stamps s
                  WHERE s.booking_id = b.id
                     OR (s.membership_id = m.id AND s.stamped_on = b.booking_date)),
         (cardinality(COALESCE(m.service_ids, c.service_ids)) = 0
          OR b.service_id = ANY (COALESCE(m.service_ids, c.service_ids)))
    FROM public.bookings b
    JOIN public.loyalty_cards c ON c.provider_id = b.provider_id
    LEFT JOIN public.loyalty_memberships m
      ON m.provider_id = b.provider_id AND m.client_id = b.user_id
   WHERE b.id = p_booking_id
     AND b.provider_id = v_provider_id
     AND b.user_id IS NOT NULL
     AND b.user_id <> auth.uid()
     AND public.loyalty_card_open_for(b.provider_id, b.user_id);
END;
$function$;

-- ── The day-after check-in's loyalty line ───────────────────────────────────
-- A client part way through still hears where they are with the card off;
-- only the offer to someone who hasn't started needs the card on.
CREATE OR REPLACE FUNCTION public.loyalty_check_in_line(p_provider_id uuid, p_client_id uuid, p_name text)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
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
   WHERE provider_id = p_provider_id;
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

  IF NOT v_card.is_active THEN RETURN NULL; END IF;

  RETURN p_name || ' has a loyalty card: after ' || v_card.visits_required || ' visits, '
    || public.loyalty_reward_phrase(v_card.reward_type, v_card.reward_value, v_card.reward_cap)
    || ' your next booking.';
END;
$function$;
