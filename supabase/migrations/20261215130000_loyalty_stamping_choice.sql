-- 20261215130000_loyalty_stamping_choice.sql
--
-- The artist chooses how stamps go on her loyalty card (owner, 2026-12-15):
--
--   * By themselves ('auto', the default, as before): a completed booking
--     with her stamps itself (loyalty_stamp_on_booking_completed).
--   * By you ('manual'): nothing stamps itself. She adds each one, from the
--     booking (add_loyalty_stamp_for_booking, new) or from Clientele
--     (add_loyalty_stamp_by_hand, unchanged).
--
-- The booking screen also shows where that client is on her card
-- (get_booking_loyalty, new), so she can see whether a visit is stamped.
--
-- Redefines loyalty_stamp_on_booking_completed() from the live body, behind
-- an md5 guard. Adds one column and two functions. Money is not touched: a
-- stamp is a stamp however it went on, and a full card still becomes the same
-- reward through loyalty_add_stamp.

DO $$
BEGIN
  IF (SELECT md5(prosrc) FROM pg_proc
       WHERE oid = 'public.loyalty_stamp_on_booking_completed()'::regprocedure)
     IS DISTINCT FROM '10c1a6a2666125b16b746472732a5b96' THEN
    RAISE EXCEPTION 'loyalty_stamp_on_booking_completed() changed since this migration was written';
  END IF;
END $$;

ALTER TABLE public.loyalty_cards
  ADD COLUMN stamping text NOT NULL DEFAULT 'auto'
  CONSTRAINT loyalty_cards_stamping_check CHECK (stamping IN ('auto', 'manual'));

COMMENT ON COLUMN public.loyalty_cards.stamping IS
  'auto: a completed booking stamps itself. manual: the artist adds every stamp.';

-- ── A completed booking stamps itself, on an 'auto' card only ───────────────
CREATE OR REPLACE FUNCTION public.loyalty_stamp_on_booking_completed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_service_ids uuid[];
BEGIN
  IF NEW.user_id IS NULL THEN RETURN NEW; END IF;
  BEGIN
    SELECT COALESCE(m.service_ids, c.service_ids) INTO v_service_ids
      FROM public.loyalty_cards c
      LEFT JOIN public.loyalty_memberships m
        ON m.provider_id = c.provider_id AND m.client_id = NEW.user_id
     WHERE c.provider_id = NEW.provider_id AND c.is_active AND c.stamping = 'auto';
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
$$;
REVOKE ALL ON FUNCTION public.loyalty_stamp_on_booking_completed() FROM PUBLIC, anon, authenticated;

-- ── The artist stamps one visit from its booking ────────────────────────────
-- Works on either setting. The stamp is dated to the visit and tied to the
-- booking, so the same visit can't be stamped twice (loyalty_stamps'
-- one-per-day and one-per-booking constraints). Only once the visit's day
-- has come, and only for a service that counts on her card.
CREATE FUNCTION public.add_loyalty_stamp_for_booking(p_booking_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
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
   WHERE c.provider_id = v_provider_id AND c.is_active;
  IF NOT FOUND THEN RAISE EXCEPTION 'Turn on your loyalty card first'; END IF;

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
$$;
REVOKE ALL ON FUNCTION public.add_loyalty_stamp_for_booking(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_loyalty_stamp_for_booking(uuid) TO authenticated;

-- ── Where this client is on her card, seen from one booking ─────────────────
-- No row when she has no card on, or the booking isn't hers. A client with
-- no stamps yet gets stamps = 0 on the card's current terms.
CREATE FUNCTION public.get_booking_loyalty(p_booking_id uuid)
RETURNS TABLE (
  stamping text,
  stamps integer,
  visits_required integer,
  -- This visit has a stamp: tied to the booking, or another on the same day
  -- (one visit, one stamp).
  stamped boolean,
  -- The booking's service counts on the card.
  service_counts boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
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
    JOIN public.loyalty_cards c ON c.provider_id = b.provider_id AND c.is_active
    LEFT JOIN public.loyalty_memberships m
      ON m.provider_id = b.provider_id AND m.client_id = b.user_id
   WHERE b.id = p_booking_id
     AND b.provider_id = v_provider_id
     AND b.user_id IS NOT NULL
     AND b.user_id <> auth.uid();
END;
$$;
REVOKE ALL ON FUNCTION public.get_booking_loyalty(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_booking_loyalty(uuid) TO authenticated;
