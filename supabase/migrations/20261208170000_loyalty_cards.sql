-- Loyalty cards: an artist's own stamp card, kept by her clients.
--
-- The artist sets the card up (how many visits fill it, the reward, which of
-- her services count, and one of two looks). A client's card with her fills
-- one stamp per visit: by itself when a booking with her is marked completed,
-- or by hand from the artist's client sheet for a visit the app never saw.
-- A full card turns into a reward. This migration only issues rewards; the
-- reward coming off the next booking at checkout is a separate migration,
-- because it changes prepare_checkout.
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
-- Additive only: four new tables, new functions, one new trigger on bookings,
-- and `loyalty_stamp` added to notifications_type_check (rebuilt from the live
-- list). Nothing existing is redefined.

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
-- person here, or (next migration) used by a booking.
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
    WHEN p_type = 'percent' THEN trim(to_char(p_value, 'FM990.##'), '.') || '% off'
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
  -- A confirmed or completed booking, not just any row: a provider can insert
  -- a booking row for any user id (bookings_provider_insert), so "any row"
  -- would let her stamp a stranger.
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
BEGIN
  IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in is required'; END IF;
  UPDATE public.loyalty_rewards r SET given_in_person_at = now(), given_by = auth.uid()
   WHERE r.id = p_reward_id
     AND r.given_in_person_at IS NULL
     AND EXISTS (SELECT 1 FROM public.providers p WHERE p.id = r.provider_id AND p.user_id = auth.uid());
  IF NOT FOUND THEN RAISE EXCEPTION 'This reward has already been used'; END IF;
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
  ready_reward_ids uuid[]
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
         COALESCE((SELECT array_agg(r.id ORDER BY r.earned_at) FROM public.loyalty_rewards r
                    WHERE r.membership_id = m.id AND r.given_in_person_at IS NULL), '{}')
    FROM public.loyalty_memberships m
    -- No has_gone_live filter, deliberately: these are the client's own
    -- cards (m.client_id = v_client), and an artist who goes offline still
    -- owes the rewards on them. Only public page fields are returned.
    JOIN public.providers p ON p.id = m.provider_id
    JOIN public.loyalty_cards c ON c.provider_id = m.provider_id
   WHERE m.client_id = v_client
     AND (p_provider_id IS NULL OR m.provider_id = p_provider_id)
   ORDER BY m.updated_at DESC
   LIMIT 100;
END;
$$;
REVOKE ALL ON FUNCTION public.get_loyalty_cards(uuid, uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.get_loyalty_cards(uuid, uuid) TO authenticated;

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
VALUES ('20261208170000', 'loyalty_cards')
ON CONFLICT (version) DO NOTHING;

COMMIT;
