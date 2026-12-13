-- Chat cards: a client or provider can share a booking or a service into a
-- conversation as a card, not just as text.
--
-- A card message stores only WHAT it points at (kind + ref_id). Its text,
-- `content`, is written here by the database from the real row, so it can't
-- claim a price, date or status the booking doesn't have, and older app
-- builds (which only read content) still show a sensible line. The details a
-- card draws (name, date, status, price) are read live through
-- get_conversation_cards, which answers only the two people in the chat and
-- returns no address, money taken or anything private.
--
-- Also closes a gap: provider_messages had one policy, FOR ALL with no WITH
-- CHECK, so either person in a conversation could insert a row directly with
-- the other side's sender_type (speaking as them), or edit or delete the
-- other person's messages. Every write the app makes goes through the
-- SECURITY DEFINER send functions (and the support edge function uses the
-- service role), so the table is now read-only to signed-in people.

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policy
     WHERE polrelid = 'public.provider_messages'::regclass
       AND polname = 'Participants see conversation messages'
       AND polcmd = '*'
  ) THEN
    RAISE EXCEPTION 'provider_messages policy changed live since this migration was written; re-read it first';
  END IF;
END $$;

ALTER TABLE public.provider_messages
  ADD COLUMN kind text NOT NULL DEFAULT 'text',
  ADD COLUMN ref_id uuid;

ALTER TABLE public.provider_messages
  ADD CONSTRAINT provider_messages_kind_check CHECK (kind IN ('text', 'service', 'booking')),
  ADD CONSTRAINT provider_messages_card_ref_check CHECK ((kind = 'text') = (ref_id IS NULL));

DROP POLICY "Participants see conversation messages" ON public.provider_messages;

CREATE POLICY "Participants read conversation messages" ON public.provider_messages
  FOR SELECT TO authenticated
  USING (conversation_id IN (
    SELECT c.id FROM public.provider_conversations c
     WHERE c.user_id = auth.uid()
        OR c.provider_id IN (SELECT p.id FROM public.providers p WHERE p.user_id = auth.uid())
  ));

-- ── Send a card ─────────────────────────────────────────────────────────────
CREATE FUNCTION public.send_provider_conversation_card(
  p_conversation_id uuid,
  p_kind text,
  p_ref_id uuid
)
RETURNS TABLE(
  id uuid, conversation_id uuid, sender_id uuid, sender_type text, content text,
  created_at timestamptz, read_at timestamptz, kind text, ref_id uuid
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_sender_id uuid := auth.uid();
  v_sender_type text;
  v_provider_id uuid;
  v_client_id uuid;
  v_content text;
BEGIN
  IF v_sender_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required';
  END IF;

  SELECT CASE
           WHEN c.user_id = v_sender_id THEN 'user'
           WHEN EXISTS (SELECT 1 FROM public.providers p
                         WHERE p.id = c.provider_id AND p.user_id = v_sender_id) THEN 'provider'
         END,
         c.provider_id, c.user_id
    INTO v_sender_type, v_provider_id, v_client_id
    FROM public.provider_conversations c
   WHERE c.id = p_conversation_id;

  IF v_sender_type IS NULL THEN
    RAISE EXCEPTION 'Conversation not found or not available to caller';
  END IF;

  IF p_kind = 'service' THEN
    SELECT 'Service: ' || s.name INTO v_content
      FROM public.services s
     WHERE s.id = p_ref_id AND s.provider_id = v_provider_id AND s.is_active;
    IF v_content IS NULL THEN
      RAISE EXCEPTION 'That service isn''t available to share here.';
    END IF;
  ELSIF p_kind = 'booking' THEN
    SELECT 'Booking: ' || b.service_name_snapshot || ', '
           || to_char(b.booking_date + b.booking_time, 'FMDy FMDD FMMon')
           || ' at ' || to_char(b.booking_date + b.booking_time, 'FMHH12:MIam')
      INTO v_content
      FROM public.bookings b
     WHERE b.id = p_ref_id
       AND b.provider_id = v_provider_id
       AND b.user_id = v_client_id
       AND b.status <> 'on_hold';
    IF v_content IS NULL THEN
      RAISE EXCEPTION 'That booking isn''t available to share here.';
    END IF;
  ELSE
    RAISE EXCEPTION 'Unknown card kind';
  END IF;

  RETURN QUERY
  INSERT INTO public.provider_messages (conversation_id, sender_id, sender_type, content, kind, ref_id)
  VALUES (p_conversation_id, v_sender_id, v_sender_type, v_content, p_kind, p_ref_id)
  RETURNING provider_messages.id, provider_messages.conversation_id,
            provider_messages.sender_id, provider_messages.sender_type,
            provider_messages.content, provider_messages.created_at,
            provider_messages.read_at, provider_messages.kind, provider_messages.ref_id;

  UPDATE public.provider_conversations c
     SET last_message = v_content,
         last_message_at = now(),
         updated_at = now(),
         unread_count_provider = CASE WHEN v_sender_type = 'user' THEN c.unread_count_provider + 1 ELSE c.unread_count_provider END,
         unread_count_user = CASE WHEN v_sender_type = 'provider' THEN c.unread_count_user + 1 ELSE c.unread_count_user END
   WHERE c.id = p_conversation_id;
END;
$function$;

-- ── Read what the cards show ────────────────────────────────────────────────
-- One call for every card on screen (no per-card round trip). Only the two
-- people in the conversation get an answer. Deliberately no address, no
-- amount paid and no private notes: a card is a pointer, and the booking
-- page it opens applies its own rules.
CREATE FUNCTION public.get_conversation_cards(
  p_conversation_id uuid,
  p_message_ids uuid[]
)
RETURNS TABLE(
  message_id uuid, kind text, ref_id uuid, title text,
  booking_date date, booking_time time, booking_status text,
  price numeric, price_max numeric, duration_minutes integer,
  available boolean
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
BEGIN
  IF v_uid IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.provider_conversations c
     WHERE c.id = p_conversation_id
       AND (c.user_id = v_uid
            OR EXISTS (SELECT 1 FROM public.providers p WHERE p.id = c.provider_id AND p.user_id = v_uid))
  ) THEN
    RAISE EXCEPTION 'Conversation not found or not available to caller';
  END IF;

  RETURN QUERY
  -- A service taken off the menu keeps its name (so the card still reads)
  -- but no longer shows a price or length.
  SELECT m.id, m.kind, m.ref_id,
         COALESCE(s.name, b.service_name_snapshot),
         b.booking_date, b.booking_time, b.status::text,
         CASE WHEN s.is_active THEN s.price END,
         CASE WHEN s.is_active THEN s.price_max END,
         CASE WHEN s.is_active THEN s.duration_minutes END,
         CASE WHEN m.kind = 'service' THEN COALESCE(s.is_active, false)
              ELSE b.id IS NOT NULL END
    FROM public.provider_messages m
    JOIN public.provider_conversations c ON c.id = m.conversation_id
    LEFT JOIN public.services s
           ON m.kind = 'service' AND s.id = m.ref_id AND s.provider_id = c.provider_id
    LEFT JOIN public.bookings b
           ON m.kind = 'booking' AND b.id = m.ref_id
          AND b.provider_id = c.provider_id AND b.user_id = c.user_id
   WHERE m.conversation_id = p_conversation_id
     AND m.kind <> 'text'
     AND m.id = ANY (p_message_ids[1:200]);
END;
$function$;

REVOKE ALL ON FUNCTION public.send_provider_conversation_card(uuid, text, uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_conversation_cards(uuid, uuid[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_provider_conversation_card(uuid, text, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_conversation_cards(uuid, uuid[]) TO authenticated;
