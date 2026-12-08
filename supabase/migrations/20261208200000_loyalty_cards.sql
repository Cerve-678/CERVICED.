-- Loyalty cards: an artist's own stamp card, kept by her clients.
--
-- The artist sets the card up (how many visits fill it, the reward, which of
-- her services count, and one of two looks). A client's card with her fills
-- one stamp per visit: by itself when a booking with her is marked completed,
-- or by hand from the artist's client sheet for a visit the app never saw.
-- A full card turns into a reward, and prepare_checkout takes the reward off
-- the client's next booking with her by itself. Both live in this one
-- migration on purpose: the "card is full" notification promises the
-- discount, so the card must never go live without checkout honouring it.
--
-- Decisions (owner, 2026-12-08):
--   * The artist runs the card and pays for the reward (like her promo codes).
--   * A client keeps the deal they started on: each round of stamps is judged
--     by the terms copied onto their card when the round began, so an artist
--     changing her card mid-round never moves the goalposts.
--   * Stamps never expire.
--   * A hand-added stamp is limited to one per client per day, and every
--     stamp records who added it.
--   * A reward given in person (the next visit happened outside the app) is
--     marked given by the artist, which starts the client's next round.
--
--   * The reward never stacks with a promo code on the same service.
--
-- New: four tables, two booking columns and one checkout_batches column, new
-- functions, two triggers on bookings, and `loyalty_stamp` added to
-- notifications_type_check (rebuilt from the live list). Redefined from live,
-- behind md5 guards: prepare_checkout and the client_bookings view.

BEGIN;

-- ── The artist's card ────────────────────────────────────────────────────────
CREATE TABLE public.loyalty_cards (
  provider_id      uuid PRIMARY KEY REFERENCES public.providers(id) ON DELETE CASCADE,
  look             text NOT NULL DEFAULT 'stamps' CHECK (look IN ('stamps', 'mark')),
  visits_required  integer NOT NULL CHECK (visits_required BETWEEN 4 AND 10),
  reward_type      text NOT NULL CHECK (reward_type IN ('percent', 'amount')),
  reward_value     numeric(10,2) NOT NULL CHECK (reward_value > 0),
  -- Most a percentage reward can take off, in pounds. NULL = no cap.
  reward_cap       numeric(10,2) CHECK (reward_cap IS NULL OR reward_cap > 0),
  -- Services whose visits count and which the reward can go on. Empty = all.
  service_ids      uuid[] NOT NULL DEFAULT '{}',
  is_active        boolean NOT NULL DEFAULT true,
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT loyalty_cards_percent_at_most_100
    CHECK (reward_type <> 'percent' OR reward_value <= 100)
);

CREATE TRIGGER loyalty_cards_updated_at
  BEFORE UPDATE ON public.loyalty_cards
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

ALTER TABLE public.loyalty_cards ENABLE ROW LEVEL SECURITY;

-- Anyone can read the card of a live artist (it's shown on her page, in the
-- app and on the web); an artist can always read her own.
CREATE POLICY loyalty_cards_read_live ON public.loyalty_cards
  FOR SELECT TO anon, authenticated
  USING (
    is_active AND EXISTS (
      SELECT 1 FROM public.providers p
       WHERE p.id = loyalty_cards.provider_id
         AND p.has_gone_live = true AND p.is_active = true
    )
  );
CREATE POLICY loyalty_cards_read_own ON public.loyalty_cards
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.providers p
                  WHERE p.id = loyalty_cards.provider_id AND p.user_id = auth.uid()));
CREATE POLICY loyalty_cards_insert_own ON public.loyalty_cards
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.providers p
                       WHERE p.id = loyalty_cards.provider_id AND p.user_id = auth.uid()));
CREATE POLICY loyalty_cards_update_own ON public.loyalty_cards
  FOR UPDATE TO authenticated
  USING (EXISTS (SELECT 1 FROM public.providers p
                  WHERE p.id = loyalty_cards.provider_id AND p.user_id = auth.uid()))
  WITH CHECK (EXISTS (SELECT 1 FROM public.providers p
                       WHERE p.id = loyalty_cards.provider_id AND p.user_id = auth.uid()));

-- New tables inherit ALL for anon/authenticated (default privileges), TRUNCATE
-- included, which RLS doesn't cover. Grant only what's used.
REVOKE ALL ON public.loyalty_cards FROM anon, authenticated;
GRANT SELECT ON public.loyalty_cards TO anon;
GRANT SELECT, INSERT, UPDATE ON public.loyalty_cards TO authenticated;

-- ── A client's card with one artist ──────────────────────────────────────────
-- The terms columns are the deal for the round in progress, copied from the
-- artist's card when the round began.
CREATE TABLE public.loyalty_memberships (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_id      uuid NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  client_id        uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  visits_required  integer NOT NULL CHECK (visits_required BETWEEN 4 AND 10),
  reward_type      text NOT NULL CHECK (reward_type IN ('percent', 'amount')),
  reward_value     numeric(10,2) NOT NULL CHECK (reward_value > 0),
  reward_cap       numeric(10,2),
  service_ids      uuid[] NOT NULL DEFAULT '{}',
  created_at       timestamptz NOT NULL DEFAULT now(),
  updated_at       timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT loyalty_memberships_one_per_pair UNIQUE (provider_id, client_id)
);
CREATE INDEX loyalty_memberships_client_idx ON public.loyalty_memberships (client_id);

CREATE TRIGGER loyalty_memberships_updated_at
  BEFORE UPDATE ON public.loyalty_memberships
  FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- ── Rewards: a full round ────────────────────────────────────────────────────
-- Terms are those of the round that earned it. Ready until it's given in
-- person, or used by a booking (loyalty_reward_in_use below).
CREATE TABLE public.loyalty_rewards (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id       uuid NOT NULL REFERENCES public.loyalty_memberships(id) ON DELETE CASCADE,
  provider_id         uuid NOT NULL REFERENCES public.providers(id) ON DELETE CASCADE,
  client_id           uuid NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  reward_type         text NOT NULL CHECK (reward_type IN ('percent', 'amount')),
  reward_value        numeric(10,2) NOT NULL CHECK (reward_value > 0),
  reward_cap          numeric(10,2),
  service_ids         uuid[] NOT NULL DEFAULT '{}',
  earned_at           timestamptz NOT NULL DEFAULT now(),
  given_in_person_at  timestamptz,
  given_by            uuid REFERENCES public.users(id) ON DELETE SET NULL
);
CREATE INDEX loyalty_rewards_client_provider_idx
  ON public.loyalty_rewards (client_id, provider_id) WHERE given_in_person_at IS NULL;
CREATE INDEX loyalty_rewards_membership_idx ON public.loyalty_rewards (membership_id);

-- ── Stamps ───────────────────────────────────────────────────────────────────
CREATE TABLE public.loyalty_stamps (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  membership_id  uuid NOT NULL REFERENCES public.loyalty_memberships(id) ON DELETE CASCADE,
  -- The completed booking behind an automatic stamp. NULL for a stamp added
  -- by hand.
  booking_id     uuid REFERENCES public.bookings(id) ON DELETE SET NULL,
  source         text NOT NULL CHECK (source IN ('booking', 'manual')),
  added_by       uuid REFERENCES public.users(id) ON DELETE SET NULL,
  stamped_on     date NOT NULL,
  -- Set when this stamp's round fills; NULL while the round is in progress.
  reward_id      uuid REFERENCES public.loyalty_rewards(id) ON DELETE SET NULL,
  created_at     timestamptz NOT NULL DEFAULT now(),
  -- One visit a day counts, however it's recorded (two services on one day,
  -- or a booking and a hand stamp for the same visit, are one stamp).
  CONSTRAINT loyalty_stamps_one_per_day UNIQUE (membership_id, stamped_on),
  CONSTRAINT loyalty_stamps_booking_once UNIQUE (booking_id)
);
CREATE INDEX loyalty_stamps_open_round_idx
  ON public.loyalty_stamps (membership_id) WHERE reward_id IS NULL;

-- Memberships, stamps and rewards are written only by the functions below.
-- Each side reads its own.
ALTER TABLE public.loyalty_memberships ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_stamps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.loyalty_rewards ENABLE ROW LEVEL SECURITY;

CREATE POLICY loyalty_memberships_read_own ON public.loyalty_memberships
  FOR SELECT TO authenticated
  USING (client_id = auth.uid()
         OR EXISTS (SELECT 1 FROM public.providers p
                     WHERE p.id = loyalty_memberships.provider_id AND p.user_id = auth.uid()));
CREATE POLICY loyalty_rewards_read_own ON public.loyalty_rewards
  FOR SELECT TO authenticated
  USING (client_id = auth.uid()
         OR EXISTS (SELECT 1 FROM public.providers p
                     WHERE p.id = loyalty_rewards.provider_id AND p.user_id = auth.uid()));
CREATE POLICY loyalty_stamps_read_own ON public.loyalty_stamps
  FOR SELECT TO authenticated
  USING (EXISTS (
    SELECT 1 FROM public.loyalty_memberships m
     WHERE m.id = loyalty_stamps.membership_id
       AND (m.client_id = auth.uid()
            OR EXISTS (SELECT 1 FROM public.providers p
                        WHERE p.id = m.provider_id AND p.user_id = auth.uid()))
  ));

REVOKE ALL ON public.loyalty_memberships, public.loyalty_stamps, public.loyalty_rewards FROM anon, authenticated;
GRANT SELECT ON public.loyalty_memberships, public.loyalty_stamps, public.loyalty_rewards TO authenticated;

-- ═════════════════════════════════════════════════════════════════════════════
-- The reward comes off the client's next booking with the artist
-- ═════════════════════════════════════════════════════════════════════════════
-- prepare_checkout takes it off by itself (no code to type). A reward is in
-- use while a booking that carries it is live: held for payment (until the
-- hold lets go), a request, confirmed, under way, completed, or a client
-- no-show. A booking cancelled, or one the artist didn't turn up for, gives
-- the reward back for the next booking.

ALTER TABLE public.bookings
  ADD COLUMN loyalty_reward_id uuid REFERENCES public.loyalty_rewards(id) ON DELETE SET NULL,
  -- £ the reward took off the service. base_price is stored after it, as
  -- with promo_discount.
  ADD COLUMN loyalty_discount numeric(10,2) NOT NULL DEFAULT 0 CHECK (loyalty_discount >= 0);
CREATE INDEX bookings_loyalty_reward_idx ON public.bookings (loyalty_reward_id)
  WHERE loyalty_reward_id IS NOT NULL;

-- What the checkout's rewards took off in all, for the cart and the web page
-- to show beside the total the server worked out.
ALTER TABLE public.checkout_batches
  ADD COLUMN loyalty_discount numeric(10,2) NOT NULL DEFAULT 0;

-- Only prepare_checkout puts a reward on a booking. A provider can insert a
-- booking row (bookings_provider_insert), and one carrying a client's reward
-- would use it up; nobody can update a booking row directly (no UPDATE
-- policy), so INSERT is the only way in.
CREATE FUNCTION public.bookings_loyalty_reward_set_by_checkout_only()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'public', 'pg_temp'
AS $$
BEGIN
  NEW.loyalty_reward_id := NULL;
  NEW.loyalty_discount := 0;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.bookings_loyalty_reward_set_by_checkout_only() FROM PUBLIC, anon, authenticated;
CREATE TRIGGER before_booking_insert_no_loyalty_reward
  BEFORE INSERT ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.bookings_loyalty_reward_set_by_checkout_only();

-- The late, no-show and late cancellation fees are snapshotted from the price
-- when a booking is inserted and frozen on every update. prepare_checkout
-- puts the reward on by an update after the insert, so without this the fees
-- would stay on the full price (a client could be charged more for a no-show
-- than the booking cost them). Redefined from live (md5 of pg_get_functiondef
-- on 2026-12-08) with that one exception.
DO $$
BEGIN
  IF md5(pg_get_functiondef('public.snapshot_booking_fees()'::regprocedure))
     IS DISTINCT FROM '1978c4ab1c453a06dccf4240a2a51ba5' THEN
    RAISE EXCEPTION 'snapshot_booking_fees changed since this migration was written; redefine it from live';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.snapshot_booking_fees()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_policies jsonb;
  v_notice_column integer;
BEGIN
  -- Frozen at booking time: nothing may change what the client agreed to.
  -- Except while prepare_checkout still holds the booking and puts a loyalty
  -- reward on it (20261208200000): that's before the client is shown any fee
  -- or agrees to one, so the fees are worked out again on the price after
  -- the reward, as they would have been had it been priced in at insert.
  IF TG_OP = 'UPDATE' AND NOT (
       OLD.status = 'on_hold' AND NEW.status = 'on_hold'
       AND NEW.loyalty_discount IS DISTINCT FROM OLD.loyalty_discount
     ) THEN
    NEW.late_fee_pence := OLD.late_fee_pence;
    NEW.no_show_fee_pence := OLD.no_show_fee_pence;
    NEW.late_cancel_fee_pence := OLD.late_cancel_fee_pence;
    RETURN NEW;
  END IF;

  SELECT p.booking_policies, p.cancellation_notice_hours
    INTO v_policies, v_notice_column
    FROM public.providers p WHERE p.id = NEW.provider_id;
  NEW.late_fee_pence := public.booking_fee_pence(v_policies->>'lateFee', NEW.base_price);
  -- 'half': the rest up to half the price on a deposit-only booking
  -- (20261113200000). Otherwise a typed £ fee, from older app builds.
  NEW.no_show_fee_pence := CASE
    WHEN v_policies->>'noShowAction' = 'half'
    THEN public.booking_half_price_balance_pence(NEW.payment_type, NEW.base_price, NEW.add_ons_total, NEW.deposit_amount)
    ELSE public.booking_fee_pence(v_policies->>'noShowFee', NEW.base_price)
  END;
  -- Always computed here, never taken from the inserted row. Runs before
  -- freeze_cancel_notice_hours_on_insert (trigger order is by name), so the
  -- notice period is read the same way that trigger reads it.
  NEW.late_cancel_fee_pence := public.booking_late_cancel_fee_pence(
    v_policies->>'cancelPenalty', NEW.payment_type, NEW.base_price, NEW.add_ons_total,
    NEW.deposit_amount, public.cancel_notice_hours(v_notice_column, v_policies));
  RETURN NEW;
END;
$function$;

CREATE FUNCTION public.loyalty_reward_in_use(p_reward_id uuid)
RETURNS boolean
LANGUAGE sql STABLE
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.bookings b
     WHERE b.loyalty_reward_id = p_reward_id
       AND (b.status IN ('pending', 'confirmed', 'in_progress', 'completed', 'no_show')
            -- A hold keeps it until it lets go, or past that while a payment
            -- started on its checkout may still finish (the checkout is still
            -- open). An expired or cancelled checkout lets it go.
            OR (b.status = 'on_hold'
                AND (b.hold_expires_at IS NULL OR b.hold_expires_at > now()
                     OR EXISTS (SELECT 1 FROM public.checkout_batches cb
                                 WHERE cb.id = b.hold_batch_id AND cb.status = 'prepared'
                                   AND cb.payment_intent_id IS NOT NULL))))
  );
$$;
REVOKE ALL ON FUNCTION public.loyalty_reward_in_use(uuid) FROM PUBLIC, anon, authenticated;

-- ── Wording ──────────────────────────────────────────────────────────────────
-- "50% off" / "50% off (up to £30)" / "£10 off" / "£7.50 off".
-- Same as loyaltyRewardPhrase (src/features/loyalty/loyaltyPresentation.ts).
CREATE FUNCTION public.loyalty_money(p_value numeric)
RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT '£' || CASE WHEN p_value = trunc(p_value) THEN to_char(p_value, 'FM999990')
                     ELSE to_char(p_value, 'FM999990.00') END;
$$;
CREATE FUNCTION public.loyalty_reward_phrase(p_type text, p_value numeric, p_cap numeric)
RETURNS text
LANGUAGE sql IMMUTABLE
SET search_path TO 'public', 'pg_temp'
AS $$
  SELECT CASE
    WHEN p_type = 'percent' THEN trim(trailing '.' from trim(trailing '0' from to_char(round(p_value, 2), 'FM999990.00'))) || '% off'
      || CASE WHEN p_cap IS NOT NULL THEN ' (up to ' || public.loyalty_money(p_cap) || ')' ELSE '' END
    ELSE public.loyalty_money(p_value) || ' off'
  END;
$$;

-- ── The one place a stamp is added ───────────────────────────────────────────
-- Finds or opens the client's card with the artist (copying the artist's
-- current terms), adds the stamp, and turns a full round into a reward.
-- Tells the client either way. Returns false when the stamp wasn't added
-- because that day already has one.
CREATE FUNCTION public.loyalty_add_stamp(
  p_provider_id uuid,
  p_client_id uuid,
  p_on date,
  p_source text,
  p_booking_id uuid,
  p_added_by uuid
) RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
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
  IF NOT FOUND OR NOT v_card.is_active THEN RETURN false; END IF;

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
$$;
REVOKE ALL ON FUNCTION public.loyalty_add_stamp(uuid, uuid, date, text, uuid, uuid) FROM PUBLIC, anon, authenticated;

-- ── A completed booking stamps itself ────────────────────────────────────────
-- Only a client with an account, and only a service that counts on the
-- client's current round (or on the artist's card, for a first visit).
-- A loyalty problem must never stop a booking being completed.
CREATE FUNCTION public.loyalty_stamp_on_booking_completed()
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
     WHERE c.provider_id = NEW.provider_id AND c.is_active;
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

CREATE TRIGGER on_booking_completed_loyalty_stamp
  AFTER UPDATE OF status ON public.bookings
  FOR EACH ROW
  WHEN (NEW.status = 'completed' AND OLD.status IS DISTINCT FROM 'completed')
  EXECUTE FUNCTION public.loyalty_stamp_on_booking_completed();

-- ── The artist adds a stamp by hand ──────────────────────────────────────────
-- For a visit the app never saw. Only for someone who has booked with her
-- before (her client list), at most once a day.
CREATE FUNCTION public.add_loyalty_stamp_by_hand(p_client_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_provider_id uuid;
  v_today date := (now() AT TIME ZONE 'Europe/London')::date;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  SELECT p.id INTO v_provider_id FROM public.providers p WHERE p.user_id = auth.uid() LIMIT 1;
  IF v_provider_id IS NULL THEN RAISE EXCEPTION 'Only an artist can add a stamp'; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.loyalty_cards c WHERE c.provider_id = v_provider_id AND c.is_active) THEN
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
  IF NOT public.loyalty_add_stamp(v_provider_id, p_client_id, v_today, 'manual', NULL, auth.uid()) THEN
    RAISE EXCEPTION 'They already have a stamp for today';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.add_loyalty_stamp_by_hand(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.add_loyalty_stamp_by_hand(uuid) TO authenticated;

-- ── The artist gives a reward in person ──────────────────────────────────────
CREATE FUNCTION public.mark_loyalty_reward_given(p_reward_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_r public.loyalty_rewards%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  -- Locked first, then checked in its own statement, so a checkout taking
  -- the same reward at the same moment can't also have it given in person.
  SELECT r.* INTO v_r FROM public.loyalty_rewards r
   WHERE r.id = p_reward_id
     AND EXISTS (SELECT 1 FROM public.providers p WHERE p.id = r.provider_id AND p.user_id = auth.uid())
   FOR UPDATE;
  IF NOT FOUND OR v_r.given_in_person_at IS NOT NULL OR public.loyalty_reward_in_use(v_r.id) THEN
    RAISE EXCEPTION 'This reward has already been used';
  END IF;
  UPDATE public.loyalty_rewards SET given_in_person_at = now(), given_by = auth.uid()
   WHERE id = v_r.id;
END;
$$;
REVOKE ALL ON FUNCTION public.mark_loyalty_reward_given(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mark_loyalty_reward_given(uuid) TO authenticated;

-- ── The client keeps an artist's card before their first visit ───────────────
CREATE FUNCTION public.keep_loyalty_card(p_provider_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_card public.loyalty_cards%ROWTYPE;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  SELECT c.* INTO v_card FROM public.loyalty_cards c
    JOIN public.providers p ON p.id = c.provider_id
   WHERE c.provider_id = p_provider_id AND c.is_active
     AND p.has_gone_live = true AND p.is_active = true;
  IF NOT FOUND THEN RAISE EXCEPTION 'This loyalty card isn''t available'; END IF;
  IF EXISTS (SELECT 1 FROM public.providers p WHERE p.id = p_provider_id AND p.user_id = auth.uid()) THEN
    RAISE EXCEPTION 'You can''t keep your own loyalty card';
  END IF;
  INSERT INTO public.loyalty_memberships
    (provider_id, client_id, visits_required, reward_type, reward_value, reward_cap, service_ids)
  VALUES (p_provider_id, auth.uid(), v_card.visits_required, v_card.reward_type,
          v_card.reward_value, v_card.reward_cap, v_card.service_ids)
  ON CONFLICT (provider_id, client_id) DO NOTHING;
END;
$$;
REVOKE ALL ON FUNCTION public.keep_loyalty_card(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.keep_loyalty_card(uuid) TO authenticated;

-- ── Reads ────────────────────────────────────────────────────────────────────
-- One row per card: the client's own (p_client_id NULL), or, for an artist,
-- one client's card with her. stamps = the round in progress.
CREATE FUNCTION public.get_loyalty_cards(p_client_id uuid DEFAULT NULL, p_provider_id uuid DEFAULT NULL)
RETURNS TABLE (
  membership_id uuid,
  provider_id uuid,
  provider_name text,
  provider_slug text,
  provider_logo_url text,
  profile_theme text,
  accent_color text,
  look text,
  card_active boolean,
  visits_required integer,
  reward_type text,
  reward_value numeric,
  reward_cap numeric,
  service_ids uuid[],
  stamps integer,
  last_stamped_on date,
  last_stamp_source text,
  -- Rewards not yet given in person or used by a booking, oldest first.
  ready_reward_ids uuid[],
  -- The terms of the oldest one: the one checkout takes off next.
  next_reward_type text,
  next_reward_value numeric,
  next_reward_cap numeric,
  next_reward_service_ids uuid[]
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $$
DECLARE
  v_client uuid;
  v_own_provider uuid;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  IF p_client_id IS NULL OR p_client_id = auth.uid() THEN
    v_client := auth.uid();
  ELSE
    -- An artist reading one of her clients: only her own card with them.
    SELECT p.id INTO v_own_provider FROM public.providers p WHERE p.user_id = auth.uid() LIMIT 1;
    IF v_own_provider IS NULL THEN RAISE EXCEPTION 'Not allowed'; END IF;
    v_client := p_client_id;
    p_provider_id := v_own_provider;
  END IF;

  RETURN QUERY
  SELECT m.id, m.provider_id, p.display_name, p.slug, p.logo_url, p.profile_theme, p.accent_color,
         c.look, c.is_active,
         m.visits_required, m.reward_type, m.reward_value, m.reward_cap, m.service_ids,
         (SELECT count(*)::integer FROM public.loyalty_stamps s
           WHERE s.membership_id = m.id AND s.reward_id IS NULL),
         (SELECT max(s.stamped_on) FROM public.loyalty_stamps s WHERE s.membership_id = m.id),
         (SELECT s.source FROM public.loyalty_stamps s WHERE s.membership_id = m.id
           ORDER BY s.stamped_on DESC, s.created_at DESC LIMIT 1),
         COALESCE((SELECT array_agg(r.id ORDER BY r.earned_at, r.id) FROM public.loyalty_rewards r
                    WHERE r.membership_id = m.id AND r.given_in_person_at IS NULL
                      AND NOT public.loyalty_reward_in_use(r.id)), '{}'),
         nr.reward_type, nr.reward_value, nr.reward_cap, nr.service_ids
    FROM public.loyalty_memberships m
    -- No has_gone_live filter, deliberately: these are the client's own
    -- cards (m.client_id = v_client), and an artist who goes offline still
    -- owes the rewards on them. Only public page fields are returned.
    JOIN public.providers p ON p.id = m.provider_id
    JOIN public.loyalty_cards c ON c.provider_id = m.provider_id
    LEFT JOIN LATERAL (
      SELECT r.reward_type, r.reward_value, r.reward_cap, r.service_ids
        FROM public.loyalty_rewards r
       WHERE r.membership_id = m.id AND r.given_in_person_at IS NULL
         AND NOT public.loyalty_reward_in_use(r.id)
       ORDER BY r.earned_at, r.id LIMIT 1
    ) nr ON true
   WHERE m.client_id = v_client
     AND (p_provider_id IS NULL OR m.provider_id = p_provider_id)
   ORDER BY m.updated_at DESC
   LIMIT 100;
END;
$$;
REVOKE ALL ON FUNCTION public.get_loyalty_cards(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_loyalty_cards(uuid, uuid) TO authenticated;

-- ── prepare_checkout takes the reward off ────────────────────────────────────
-- Redefined from live (md5 of pg_get_functiondef on 2026-12-08). Changes:
-- an abandoned, unpaid checkout of the client's own holding their reward
-- with an artist in this one is let go first (as one on the same day already
-- is), loyalty_reward_id/loyalty_discount reset on a reused waitlist hold, the
-- reward section after the items loop, a plain refusal when a reward leaves
-- nothing to pay, and checkout_batches.loyalty_discount.
DO $$
BEGIN
  IF md5(pg_get_functiondef('public.prepare_checkout(jsonb)'::regprocedure))
     IS DISTINCT FROM 'c5663f068d8afd636a5aab58e8986400' THEN
    RAISE EXCEPTION 'prepare_checkout changed since this migration was written; redefine it from live';
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.prepare_checkout(p_items jsonb)
 RETURNS TABLE(checkout_batch_id uuid, amount_due numeric, expires_at timestamp with time zone)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_item jsonb;
  v_provider public.providers%ROWTYPE;
  v_service public.services%ROWTYPE;
  v_booking_id uuid;
  v_batch_id uuid := gen_random_uuid();
  v_add_on_ids jsonb;
  v_add_ons_total numeric(10,2);
  v_add_on_minutes integer;
  v_subtotal numeric(10,2);
  v_deposit numeric(10,2);
  v_due numeric(10,2) := 0;
  v_use_deposit boolean;
  v_deposit_type text;
  v_deposit_amount numeric(10,2);
  v_end_time time;
  v_user public.users%ROWTYPE;
  v_expiry timestamptz := now() + interval '5 minutes';
  v_daily_booking_cap integer;
  v_active_booking_count integer;
  v_safety_required boolean;
  v_safety_ack boolean;
  v_emergency boolean;
  v_emergency_ack boolean;
  v_stale_batch_id uuid;
  -- Consent and the policy it was given to (20261113090000).
  v_policy_accepted boolean;
  v_policies jsonb;
  v_client_snapshot jsonb;
  v_terms_title text;
  v_terms_body text;
  v_agreed_terms boolean;
  v_policy_snapshot jsonb;
  v_key text;
  v_seen jsonb;
  v_live jsonb;
  -- The provider's promo code, priced here (20261113100000).
  v_promo_code text;
  v_promo public.promotions%ROWTYPE;
  v_discount numeric(10,2);
  v_uk_today date := (now() AT TIME ZONE 'Europe/London')::date;
  -- A waitlist hold paid for through this checkout (20261113210000).
  v_wl_hold public.bookings%ROWTYPE;
  v_wl_count integer;
  v_is_wl boolean;
  -- The client's loyalty reward with each artist (20261208200000).
  v_lcands jsonb := '[]'::jsonb;
  v_lprovider uuid;
  v_reward public.loyalty_rewards%ROWTYPE;
  v_lc jsonb;
  v_lbest jsonb;
  v_lsave numeric(10,2);
  v_lbest_save numeric(10,2);
  v_lsub numeric(10,2);
  v_ldep numeric(10,2);
  v_lpaid numeric(10,2);
  v_lold_paid numeric(10,2);
  v_loyalty_total numeric(10,2) := 0;
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'At least one booking is required';
  END IF;
  IF jsonb_array_length(p_items) > 20 THEN RAISE EXCEPTION 'Too many bookings in one checkout'; END IF;

  SELECT u.* INTO v_user FROM public.users u WHERE u.id = auth.uid();
  IF NOT FOUND THEN RAISE EXCEPTION 'Client profile was not found'; END IF;

  -- NEW: release the caller's own abandoned, unpaid checkouts that hold a
  -- slot with a provider on a date this checkout books (see header).
  FOR v_stale_batch_id IN
    SELECT DISTINCT cb.id
      FROM public.checkout_batches cb
      JOIN public.bookings b ON b.hold_batch_id = cb.id
     WHERE cb.user_id = auth.uid()
       AND cb.status = 'prepared'
       AND cb.payment_intent_id IS NULL
       AND b.status = 'on_hold'
       AND EXISTS (
         SELECT 1 FROM jsonb_array_elements(p_items) AS i(value)
          WHERE NULLIF(i.value->>'provider_id', '')::uuid = b.provider_id
            AND (NULLIF(i.value->>'booking_date', '')::date = b.booking_date
                 -- Or one holding the client's loyalty reward with this artist
                 -- (20261208200000): a retry from the cart gets the reward,
                 -- not full price while the abandoned try still holds it.
                 OR b.loyalty_reward_id IS NOT NULL)
       )
  LOOP
    PERFORM public.cancel_checkout(v_stale_batch_id);
  END LOOP;

  -- A waitlist hold can be paid for here. Its row is reused, so it keeps its
  -- id and its own 15 minutes, and this checkout can't outlast it: the
  -- client's time keeps running while they pay (decided 2026-11-10).
  SELECT count(*) INTO v_wl_count
    FROM jsonb_array_elements(p_items) AS i(value)
   WHERE NULLIF(i.value->>'waitlist_hold_id', '') IS NOT NULL;
  IF v_wl_count > 1 THEN RAISE EXCEPTION 'Pay for one waitlist slot at a time'; END IF;
  IF v_wl_count = 1 THEN
    SELECT b.* INTO v_wl_hold
      FROM public.bookings b
     WHERE b.id = (SELECT NULLIF(i.value->>'waitlist_hold_id', '')::uuid
                     FROM jsonb_array_elements(p_items) AS i(value)
                    WHERE NULLIF(i.value->>'waitlist_hold_id', '') IS NOT NULL)
       AND b.user_id = auth.uid()
       AND b.status = 'on_hold'
       AND b.waitlist_entry_id IS NOT NULL
       AND b.hold_expires_at > now()
     FOR UPDATE;
    IF NOT FOUND THEN RAISE EXCEPTION 'This waitlist slot is no longer held for you'; END IF;
    -- A payment already started on this hold must finish (or be cancelled)
    -- first. Re-pointing the row at a new checkout would leave the first
    -- payment finalising with no booking, and the client charged twice.
    IF v_wl_hold.hold_batch_id IS NOT NULL AND EXISTS (
      SELECT 1 FROM public.checkout_batches cb
       WHERE cb.id = v_wl_hold.hold_batch_id
         AND cb.status = 'prepared'
         AND cb.payment_intent_id IS NOT NULL
         AND cb.expires_at > now()
    ) THEN
      RAISE EXCEPTION 'Your payment for this slot is still going through. Check your bookings in a moment.';
    END IF;
    v_expiry := LEAST(v_expiry, v_wl_hold.hold_expires_at);
  END IF;

  INSERT INTO public.checkout_batches (id, user_id, amount_due, expires_at)
  VALUES (v_batch_id, auth.uid(), 0, v_expiry);

  FOR v_item IN SELECT value FROM jsonb_array_elements(p_items)
  LOOP
    IF NULLIF(v_item->>'provider_id', '') IS NULL
       OR NULLIF(v_item->>'service_id', '') IS NULL
       OR NULLIF(v_item->>'booking_date', '') IS NULL
       OR NULLIF(v_item->>'booking_time', '') IS NULL THEN
      RAISE EXCEPTION 'Each booking needs a provider, service, date and time';
    END IF;

    SELECT p.* INTO v_provider FROM public.providers p
     WHERE p.id = (v_item->>'provider_id')::uuid AND p.has_gone_live = true FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Provider is not available for booking'; END IF;
    SELECT s.* INTO v_service FROM public.services s
     WHERE s.id = (v_item->>'service_id')::uuid AND s.provider_id = v_provider.id AND s.is_active = true FOR SHARE;
    IF NOT FOUND THEN RAISE EXCEPTION 'Service is no longer available'; END IF;

    v_add_on_ids := COALESCE(v_item->'add_on_ids', '[]'::jsonb);
    IF jsonb_typeof(v_add_on_ids) <> 'array' THEN RAISE EXCEPTION 'Invalid add-ons'; END IF;
    -- Universal add-ons: an add-on can make the appointment longer, so its
    -- extra time is summed from the same rows that price it.
    SELECT COALESCE(sum(a.price), 0), COALESCE(sum(a.extra_minutes), 0)
      INTO v_add_ons_total, v_add_on_minutes
      FROM public.service_add_ons a
     WHERE a.service_id = v_service.id AND a.is_active = true
       AND a.id IN (SELECT e.value::uuid FROM jsonb_array_elements_text(v_add_on_ids) AS e(value));
    IF (SELECT count(*) FROM jsonb_array_elements_text(v_add_on_ids)) <>
       (SELECT count(*) FROM public.service_add_ons a WHERE a.service_id = v_service.id AND a.is_active = true
          AND a.id IN (SELECT e.value::uuid FROM jsonb_array_elements_text(v_add_on_ids) AS e(value))) THEN
      RAISE EXCEPTION 'One or more add-ons are unavailable';
    END IF;

    -- Promo code. The cart shows the discount and used to send nothing, so the
    -- card was charged full price. Validated and priced here, never from the
    -- app: same rule as the cart's itemPromoDiscounts (CartScreen.tsx), a
    -- percentage of service + add-ons or a fixed amount, capped at the
    -- service price, and nothing for a service or category outside the
    -- code's scope. The provider funds it: base_price is stored discounted, so
    -- the fee, payout, deposit and refund maths all follow what was charged.
    v_discount := 0;
    v_promo := NULL;
    v_promo_code := NULLIF(btrim(v_item->>'promo_code'), '');
    IF v_promo_code IS NOT NULL THEN
      SELECT pr.* INTO v_promo
        FROM public.promotions pr
       WHERE pr.provider_id = v_provider.id
         AND lower(btrim(pr.promo_code)) = lower(v_promo_code)
         AND pr.is_active
         AND pr.valid_from <= v_uk_today
         AND pr.valid_until >= v_uk_today
       ORDER BY pr.created_at DESC
       LIMIT 1;
      IF NOT FOUND THEN
        RAISE EXCEPTION 'The code % has ended or isn''t valid for %. Go back to your cart to see the price without it.',
          upper(v_promo_code), v_provider.display_name;
      END IF;
      IF (COALESCE(cardinality(v_promo.service_ids), 0) = 0 OR v_service.id = ANY (v_promo.service_ids))
         AND (NULLIF(btrim(v_promo.service_category), '') IS NULL
              OR upper(v_promo.service_category) = upper(COALESCE(v_provider.service_category, 'General'))) THEN
        v_discount := CASE
          WHEN COALESCE(v_promo.discount_percent, 0) > 0
            THEN round((v_service.price + v_add_ons_total) * v_promo.discount_percent / 100, 2)
          WHEN COALESCE(v_promo.discount_amount, 0) > 0 THEN round(v_promo.discount_amount, 2)
          ELSE 0 END;
        v_discount := GREATEST(0, LEAST(v_discount, v_service.price));
      END IF;
    END IF;

    v_safety_required := COALESCE(v_service.patch_test_required, false)
      OR v_service.is_pregnancy_safe = false;
    v_safety_ack := COALESCE((v_item->>'safety_ack')::boolean, false);
    IF v_safety_required AND NOT v_safety_ack THEN
      RAISE EXCEPTION 'Please confirm you have seen this treatment''s safety information before continuing';
    END IF;

    v_emergency := COALESCE((v_item->>'emergency')::boolean, false);
    v_is_wl := NULLIF(v_item->>'waitlist_hold_id', '') IS NOT NULL;
    IF v_is_wl THEN
      IF v_wl_hold.provider_id <> v_provider.id
         OR v_wl_hold.service_id IS DISTINCT FROM v_service.id
         OR v_wl_hold.booking_date <> (v_item->>'booking_date')::date
         OR v_wl_hold.booking_time <> (v_item->>'booking_time')::time THEN
        RAISE EXCEPTION 'This waitlist slot is held for a different time';
      END IF;
      IF v_emergency THEN
        RAISE EXCEPTION 'A waitlist slot can''t be an out-of-hours request';
      END IF;
    END IF;
    v_emergency_ack := COALESCE((v_item->>'emergency_ack')::boolean, false);
    IF v_emergency AND NOT v_emergency_ack THEN
      RAISE EXCEPTION 'Please confirm you have read this provider''s policy before requesting a time outside their availability';
    END IF;

    -- Agreement to CERVICED's Terms and the provider's cancellation policy:
    -- the Confirm & Pay checkbox gates the button that gets here. Builds from
    -- before 20261113090000 send that same checkbox only as safety_ack (the
    -- cart sets safety_ack := agreedToPolicy), so it stands in when
    -- policy_accepted is absent. Same refusal as hold_cart_booking_slots().
    v_policy_accepted := COALESCE((v_item->>'policy_accepted')::boolean,
                                  (v_item->>'safety_ack')::boolean, false);
    IF NOT v_policy_accepted THEN
      RAISE EXCEPTION 'Please agree to the booking terms before continuing';
    END IF;

    -- The policy this booking is judged by is the provider's live one, read
    -- here, never the app's copy: apply-cancellation-refund reads
    -- cancelPenalty / cancelCustomFee / depositNonRefundable from it. The cart
    -- shows the client the copy frozen when the item was added (e.g. the
    -- non-refundable deposit notice), so when the app sends that copy and any
    -- money term differs from live, the client never saw the terms they would
    -- be charged under: refuse rather than bind them to it.
    v_policies := CASE WHEN jsonb_typeof(v_provider.booking_policies) = 'object'
                       THEN v_provider.booking_policies END;
    v_client_snapshot := CASE WHEN jsonb_typeof(v_item->'policy_snapshot') = 'object'
                              THEN v_item->'policy_snapshot' END;
    SELECT t.title, t.body INTO v_terms_title, v_terms_body
      FROM public.get_provider_terms(v_provider.id) AS t;
    IF v_client_snapshot IS NOT NULL THEN
      FOREACH v_key IN ARRAY ARRAY['cancelNotice', 'cancelPenalty', 'cancelCustomFee',
          'depositNonRefundable', 'depositMode', 'depositRequired', 'depositOnly',
          'depositType', 'depositAmount', 'lateFee', 'noShowFee']
      LOOP
        -- Absent, JSON null and "" all mean "not set", so a copy that
        -- dropped an empty key isn't mistaken for a changed policy.
        v_seen := v_client_snapshot->v_key;
        v_live := v_policies->v_key;
        IF v_seen IN ('null'::jsonb, '""'::jsonb) THEN v_seen := NULL; END IF;
        IF v_live IN ('null'::jsonb, '""'::jsonb) THEN v_live := NULL; END IF;
        IF v_seen IS DISTINCT FROM v_live THEN
          RAISE EXCEPTION '% changed their booking policy after you added %. Remove it from your cart and add it again to see the new policy.',
            v_provider.display_name, v_service.name;
        END IF;
      END LOOP;
      -- The provider's own written terms, agreed to in the booking sheet.
      IF v_client_snapshot ? 'providerTerms'
         AND (v_client_snapshot->'providerTerms'->>'body') IS DISTINCT FROM v_terms_body THEN
        RAISE EXCEPTION '% changed their terms after you added %. Remove it from your cart and add it again to see the new terms.',
          v_provider.display_name, v_service.name;
      END IF;
    END IF;
    -- Terms are recorded only when the client's own copy shows they agreed to
    -- them (Quick Book and older builds never showed them).
    v_agreed_terms := v_client_snapshot IS NOT NULL
      AND v_client_snapshot ? 'providerTerms' AND v_terms_body IS NOT NULL;
    -- Same shape buildPolicySnapshot() (src/utils/policyDisplay.ts) writes.
    v_policy_snapshot := CASE
      WHEN v_policies IS NULL AND NOT v_agreed_terms THEN NULL
      ELSE COALESCE(v_policies, '{}'::jsonb)
        || CASE WHEN v_agreed_terms
                THEN jsonb_build_object('providerTerms', jsonb_build_object(
                       'title', COALESCE(v_terms_title, 'Terms & Conditions'), 'body', v_terms_body))
                ELSE '{}'::jsonb END
    END;

    -- Mobile-address gate: a mobile provider travels TO the client, so a mobile
    -- booking with no client address is a provider sent nowhere. Fail closed
    -- here -- same shape as the two gates above. business_type is read from the
    -- provider row, never trusted from the client payload.
    IF v_provider.business_type = 'mobile'
       AND NULLIF(btrim(v_item->>'client_address'), '') IS NULL THEN
      RAISE EXCEPTION 'A mobile booking needs the client''s address before payment';
    END IF;

    v_subtotal := v_service.price - v_discount + v_add_ons_total;
    v_use_deposit := COALESCE((v_item->>'use_deposit')::boolean, false);
    v_deposit_type := COALESCE(v_provider.booking_policies->>'depositType', 'percentage');
    v_deposit_amount := NULLIF(v_provider.booking_policies->>'depositAmount', '')::numeric;
    IF COALESCE((v_provider.booking_policies->>'depositRequired')::boolean, true) = false THEN v_use_deposit := false; END IF;
    IF COALESCE((v_provider.booking_policies->>'depositOnly')::boolean, false) THEN v_use_deposit := true; END IF;
    v_deposit := CASE WHEN v_use_deposit THEN LEAST(v_subtotal,
      CASE WHEN v_deposit_type = 'fixed' THEN COALESCE(v_deposit_amount, 0)
           ELSE round(v_subtotal * COALESCE(v_deposit_amount, 20) / 100, 2) END)
      ELSE 0 END;
    v_due := v_due + CASE WHEN v_use_deposit THEN v_deposit ELSE v_subtotal END;
    v_end_time := (v_item->>'booking_time')::time + make_interval(mins => v_service.duration_minutes + v_add_on_minutes);

    v_daily_booking_cap := COALESCE(v_provider.max_bookings_per_day, 0);
    IF v_daily_booking_cap > 0 THEN
      SELECT count(*) INTO v_active_booking_count
        FROM public.bookings b
       WHERE b.provider_id = v_provider.id
         AND b.booking_date = (v_item->>'booking_date')::date
         AND b.status IN ('pending', 'confirmed', 'in_progress', 'on_hold')
         -- The waitlist hold being paid for is this booking, not another one.
         AND b.id IS DISTINCT FROM v_wl_hold.id;
      IF v_active_booking_count >= v_daily_booking_cap THEN
        RAISE EXCEPTION 'This provider has reached their booking limit for that date';
      END IF;
    END IF;

    IF v_is_wl THEN
      -- Price and consent are written onto the held row exactly as an insert
      -- below would write them. hold_expires_at is left alone.
      UPDATE public.bookings SET
        notes = NULLIF(btrim(v_item->>'notes'), ''),
        payment_type = CASE WHEN v_use_deposit THEN 'deposit' ELSE 'full' END,
        base_price = v_service.price - v_discount,
        add_ons_total = v_add_ons_total,
        service_charge = 0,
        deposit_amount = v_deposit,
        amount_paid = CASE WHEN v_use_deposit THEN v_deposit ELSE v_subtotal END,
        remaining_balance = CASE WHEN v_use_deposit THEN v_subtotal - v_deposit ELSE 0 END,
        payment_status = CASE WHEN v_use_deposit THEN 'deposit_paid' ELSE 'fully_paid' END,
        provider_name_snapshot = v_provider.display_name,
        service_name_snapshot = v_service.name,
        service_category_snapshot = v_provider.service_category,
        provider_logo_snapshot = v_provider.logo_url,
        customer_name = v_user.name,
        customer_email = v_user.email,
        customer_phone = v_user.phone,
        hold_batch_id = v_batch_id,
        safety_ack_required = v_safety_required,
        safety_ack_at = CASE WHEN v_safety_required THEN now() ELSE NULL END,
        client_address = CASE WHEN v_provider.business_type = 'mobile' THEN NULLIF(btrim(v_item->>'client_address'), '') ELSE NULL END,
        client_area = CASE WHEN v_provider.business_type = 'mobile' THEN NULLIF(btrim(v_item->>'client_area'), '') ELSE NULL END,
        policy_snapshot = v_policy_snapshot,
        policy_accepted_at = now(),
        promotion_id = CASE WHEN v_discount > 0 THEN v_promo.id END,
        promo_discount = v_discount,
        -- Priced afresh: a reward from an earlier try at this hold is let go,
        -- and given again below if it's still the best place for it.
        loyalty_reward_id = NULL,
        loyalty_discount = 0
      WHERE id = v_wl_hold.id;
      -- Only when add-ons make it longer: writing end_time re-runs the
      -- booking gate, which must not refuse an unchanged held time.
      IF v_end_time IS DISTINCT FROM v_wl_hold.end_time THEN
        UPDATE public.bookings SET end_time = v_end_time WHERE id = v_wl_hold.id;
      END IF;
      v_booking_id := v_wl_hold.id;
    ELSE
    INSERT INTO public.bookings (
      user_id, provider_id, service_id, status, booking_date, booking_time, end_time, notes,
      payment_type, base_price, add_ons_total, service_charge, deposit_amount, amount_paid,
      remaining_balance, payment_status, provider_name_snapshot, service_name_snapshot,
      service_category_snapshot, provider_logo_snapshot, customer_name, customer_email,
      customer_phone, hold_batch_id, hold_expires_at, safety_ack_required, safety_ack_at,
      is_emergency_request, emergency_ack_at, client_address, client_area,
      policy_snapshot, policy_accepted_at, promotion_id, promo_discount
    ) VALUES (
      auth.uid(), v_provider.id, v_service.id, 'on_hold', (v_item->>'booking_date')::date,
      (v_item->>'booking_time')::time, v_end_time, NULLIF(btrim(v_item->>'notes'), ''),
      CASE WHEN v_use_deposit THEN 'deposit' ELSE 'full' END, v_service.price - v_discount, v_add_ons_total, 0,
      v_deposit, CASE WHEN v_use_deposit THEN v_deposit ELSE v_subtotal END,
      CASE WHEN v_use_deposit THEN v_subtotal - v_deposit ELSE 0 END,
      CASE WHEN v_use_deposit THEN 'deposit_paid' ELSE 'fully_paid' END,
      v_provider.display_name, v_service.name, v_provider.service_category, v_provider.logo_url,
      v_user.name, v_user.email, v_user.phone, v_batch_id, v_expiry,
      v_safety_required, CASE WHEN v_safety_required THEN now() ELSE NULL END,
      v_emergency, CASE WHEN v_emergency THEN now() ELSE NULL END,
      CASE WHEN v_provider.business_type = 'mobile' THEN NULLIF(btrim(v_item->>'client_address'), '') ELSE NULL END,
      CASE WHEN v_provider.business_type = 'mobile' THEN NULLIF(btrim(v_item->>'client_area'), '') ELSE NULL END,
      v_policy_snapshot, now(),
      CASE WHEN v_discount > 0 THEN v_promo.id END, v_discount
    ) RETURNING id INTO v_booking_id;
    END IF;
    INSERT INTO public.checkout_batch_items (checkout_batch_id, booking_id, add_on_ids)
    VALUES (v_batch_id, v_booking_id, v_add_on_ids);

    -- Where a loyalty reward could go (below). Never on a service a promo
    -- code already took money off: the two don't stack.
    IF v_discount = 0 THEN
      v_lcands := v_lcands || jsonb_build_object(
        'booking_id', v_booking_id, 'provider_id', v_provider.id, 'service_id', v_service.id,
        'price', v_service.price, 'add_ons', v_add_ons_total, 'use_deposit', v_use_deposit,
        'deposit_type', v_deposit_type, 'deposit_amount', v_deposit_amount);
    END IF;
  END LOOP;

  -- Loyalty rewards (20261208200000). A client whose card with an artist is
  -- full gets the reward on this booking with her, without asking: the
  -- oldest ready reward, on the eligible service it takes the most off (the
  -- first one, on a tie). Priced like a promo code: a percentage of service
  -- + add-ons (capped at the reward's own cap) or a fixed amount, never more
  -- than the service price. The artist funds it, so base_price is stored
  -- discounted and the deposit, fee, payout and refund follow what was
  -- charged. The reward row is locked, so two checkouts can't both use it;
  -- once one has, loyalty_reward_in_use() says so until that booking is
  -- cancelled or its hold lets go.
  FOR v_lprovider IN
    SELECT DISTINCT (c.value->>'provider_id')::uuid FROM jsonb_array_elements(v_lcands) AS c(value)
  LOOP
    -- A FOR over no rows leaves its target alone: clear the last artist's.
    v_reward := NULL;
    FOR v_reward IN
      SELECT r.* FROM public.loyalty_rewards r
       WHERE r.client_id = auth.uid() AND r.provider_id = v_lprovider
         AND r.given_in_person_at IS NULL
       ORDER BY r.earned_at, r.id
       FOR UPDATE
    LOOP
      -- Its own statement, so it sees a checkout that took this reward
      -- while this one waited for the lock.
      EXIT WHEN NOT public.loyalty_reward_in_use(v_reward.id);
      v_reward := NULL;
    END LOOP;
    CONTINUE WHEN v_reward.id IS NULL;

    v_lbest := NULL;
    v_lbest_save := 0;
    FOR v_lc IN SELECT c.value FROM jsonb_array_elements(v_lcands) AS c(value)
    LOOP
      CONTINUE WHEN (v_lc->>'provider_id')::uuid <> v_lprovider;
      CONTINUE WHEN cardinality(v_reward.service_ids) > 0
        AND NOT ((v_lc->>'service_id')::uuid = ANY (v_reward.service_ids));
      v_lsave := CASE WHEN v_reward.reward_type = 'percent'
        THEN round(((v_lc->>'price')::numeric + (v_lc->>'add_ons')::numeric) * v_reward.reward_value / 100, 2)
        ELSE round(v_reward.reward_value, 2) END;
      IF v_reward.reward_cap IS NOT NULL THEN v_lsave := LEAST(v_lsave, v_reward.reward_cap); END IF;
      v_lsave := GREATEST(0, LEAST(v_lsave, (v_lc->>'price')::numeric));
      IF v_lsave > v_lbest_save THEN
        v_lbest := v_lc;
        v_lbest_save := v_lsave;
      END IF;
    END LOOP;
    CONTINUE WHEN v_lbest IS NULL;

    -- The same sums as the loop above, with the reward taken off.
    v_lsub := (v_lbest->>'price')::numeric - v_lbest_save + (v_lbest->>'add_ons')::numeric;
    v_ldep := CASE WHEN (v_lbest->>'use_deposit')::boolean THEN LEAST(v_lsub,
      CASE WHEN v_lbest->>'deposit_type' = 'fixed' THEN COALESCE((v_lbest->>'deposit_amount')::numeric, 0)
           ELSE round(v_lsub * COALESCE((v_lbest->>'deposit_amount')::numeric, 20) / 100, 2) END)
      ELSE 0 END;
    v_lpaid := CASE WHEN (v_lbest->>'use_deposit')::boolean THEN v_ldep ELSE v_lsub END;
    SELECT b.amount_paid INTO v_lold_paid FROM public.bookings b WHERE b.id = (v_lbest->>'booking_id')::uuid;
    UPDATE public.bookings SET
      base_price = (v_lbest->>'price')::numeric - v_lbest_save,
      deposit_amount = v_ldep,
      amount_paid = v_lpaid,
      remaining_balance = CASE WHEN (v_lbest->>'use_deposit')::boolean THEN v_lsub - v_ldep ELSE 0 END,
      loyalty_reward_id = v_reward.id,
      loyalty_discount = v_lbest_save,
      -- So the artist sees why the price is lower, as a promo code's note
      -- tells her (the app adds that one; this one is the server's, so the
      -- website and older app builds carry it too).
      notes = concat_ws(E'\n', NULLIF(btrim(notes), ''),
                        'Loyalty card reward: −£' || to_char(v_lbest_save, 'FM999990.00'))
    WHERE id = (v_lbest->>'booking_id')::uuid;
    v_due := v_due - v_lold_paid + v_lpaid;
    v_loyalty_total := v_loyalty_total + v_lbest_save;
  END LOOP;

  -- A 100%-off code can leave nothing to charge, and Stripe can't take £0
  -- (create-payment-intent answers "Invalid amount"). Say so plainly instead.
  IF v_due <= 0 AND v_loyalty_total > 0 THEN
    RAISE EXCEPTION 'Your loyalty reward covers the whole booking, so there''s nothing to pay by card. Ask your artist to add the booking for you, and they can mark the reward given.';
  END IF;
  IF v_due <= 0 THEN
    RAISE EXCEPTION 'This comes to £0 after the promo code, so there''s nothing to pay by card. Ask the provider to add the booking for you.';
  END IF;

  UPDATE public.checkout_batches SET amount_due = v_due, loyalty_discount = v_loyalty_total WHERE id = v_batch_id;
  RETURN QUERY SELECT v_batch_id, v_due, v_expiry;
END;
$function$;

-- ── client_bookings shows what the reward took off ───────────────────────────
-- Redefined from live with loyalty_discount added last; security_invoker kept.
DO $$
BEGIN
  IF md5(pg_get_viewdef('public.client_bookings'::regclass))
     IS DISTINCT FROM '3118cbb310d4124e38425f91528d1783' THEN
    RAISE EXCEPTION 'client_bookings changed since this migration was written; redefine it from live';
  END IF;
END $$;

CREATE OR REPLACE VIEW public.client_bookings WITH (security_invoker = true) AS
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
          WHERE (a.booking_id = b.id)) AS add_ons,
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
    (b.created_at >= late_reschedule_rule_starts_at()) AS late_reschedule_rule_applies,
    b.declined_at,
    (b.created_at >= refund_request_window_starts_at()) AS refund_request_window_applies,
    b.promo_discount,
    b.card_brand,
    b.card_last4,
    b.policy_snapshot,
    b.policy_accepted_at,
    b.is_emergency_request,
    b.emergency_ack_at,
    b.loyalty_discount
   FROM (((bookings b
     LEFT JOIN providers p ON ((p.id = b.provider_id)))
     LEFT JOIN booking_client_addresses ca ON ((ca.booking_id = b.id)))
     LEFT JOIN LATERAL client_booking_venue(b.id) venue(address, directions, coordinates) ON (true))
  WHERE (b.status <> 'on_hold'::text);

-- ── Notifications ────────────────────────────────────────────────────────────
-- Rebuilt from the live list with loyalty_stamp added.
DO $$
DECLARE
  v_def text;
  v_types text[];
BEGIN
  SELECT pg_get_constraintdef(oid) INTO v_def FROM pg_constraint
   WHERE conrelid = 'public.notifications'::regclass AND conname = 'notifications_type_check';
  v_types := (regexp_match(v_def, '''(\{[^'']*\})''::text\[\]'))[1]::text[];
  IF v_types IS NULL OR cardinality(v_types) < 40 THEN
    RAISE EXCEPTION 'notifications_type_check is not in the expected shape: %', v_def;
  END IF;
  IF NOT 'loyalty_stamp' = ANY (v_types) THEN
    v_types := v_types || 'loyalty_stamp'::text;
  END IF;
  ALTER TABLE public.notifications DROP CONSTRAINT notifications_type_check;
  EXECUTE format('ALTER TABLE public.notifications ADD CONSTRAINT notifications_type_check CHECK (type = ANY (%L::text[]))', v_types);
END $$;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261208200000', 'loyalty_cards')
ON CONFLICT (version) DO NOTHING;

COMMIT;
