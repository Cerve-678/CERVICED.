-- A shared booking or service can carry a message, sent with it as one.
--
-- In the chat, picking a booking or service from "+" no longer sends it on
-- the spot: it waits above the message box, like a reply in iMessage, and
-- goes with what is typed when Send is tapped. One message, so one
-- notification, not a card and a text a moment apart. The app always sends
-- words with a card; p_note stays optional here only because builds already
-- on phones send cards with three arguments and no note.
--
-- provider_messages.note holds what was typed, so the app can draw it under
-- the card. The message's text (content, still written here from the real
-- row) carries it too, on the line after the card's own line, which is what
-- the new-message notification, refuse_blocked_language and app builds that
-- only read content already use. The conversation's preview reads
-- "Service: Box braids · the note".
--
-- send_provider_conversation_card gains p_note DEFAULT NULL. It is dropped
-- and made again rather than overloaded: two versions would make a call with
-- three named arguments (older builds) ambiguous. Those calls still work and
-- send a card with no note. Redefined from the live definition behind an
-- md5 guard on its body (MIGRATION_OWNER.md rule 3).

BEGIN;

DO $$
BEGIN
  IF (SELECT md5(prosrc) FROM pg_proc
       WHERE oid = 'public.send_provider_conversation_card(uuid, text, uuid)'::regprocedure)
     IS DISTINCT FROM 'ce5ba36cd32db9acde02b98c7d7622a7' THEN
    RAISE EXCEPTION 'send_provider_conversation_card changed live since this migration was written; redo it from the live definition';
  END IF;
END $$;

ALTER TABLE public.provider_messages ADD COLUMN note text;

ALTER TABLE public.provider_messages
  ADD CONSTRAINT provider_messages_note_check
  CHECK (note IS NULL OR (kind <> 'text' AND char_length(note) BETWEEN 1 AND 1000));

COMMENT ON COLUMN public.provider_messages.note IS
  'What was typed with a shared booking or service (cards only). Also appended to content on its own line. Written only by send_provider_conversation_card.';

DROP FUNCTION public.send_provider_conversation_card(uuid, text, uuid);

CREATE FUNCTION public.send_provider_conversation_card(
  p_conversation_id uuid,
  p_kind text,
  p_ref_id uuid,
  p_note text DEFAULT NULL
)
RETURNS TABLE(
  id uuid, conversation_id uuid, sender_id uuid, sender_type text, content text,
  created_at timestamptz, read_at timestamptz, kind text, ref_id uuid, note text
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
  -- Spaces, tabs and line breaks alone are no note.
  v_note text := NULLIF(btrim(p_note, E' \t\r\n'), '');
BEGIN
  IF v_sender_id IS NULL THEN
    RAISE EXCEPTION 'Authentication is required';
  END IF;
  IF v_note IS NOT NULL AND char_length(v_note) > 1000 THEN
    RAISE EXCEPTION 'Messages must be between 1 and 1000 characters';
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
  INSERT INTO public.provider_messages (conversation_id, sender_id, sender_type, content, kind, ref_id, note)
  VALUES (
    p_conversation_id, v_sender_id, v_sender_type,
    v_content || CASE WHEN v_note IS NULL THEN '' ELSE E'\n' || v_note END,
    p_kind, p_ref_id, v_note
  )
  RETURNING provider_messages.id, provider_messages.conversation_id,
            provider_messages.sender_id, provider_messages.sender_type,
            provider_messages.content, provider_messages.created_at,
            provider_messages.read_at, provider_messages.kind, provider_messages.ref_id,
            provider_messages.note;

  UPDATE public.provider_conversations c
     SET last_message = v_content || CASE WHEN v_note IS NULL THEN '' ELSE ' · ' || v_note END,
         last_message_at = now(),
         updated_at = now(),
         unread_count_provider = CASE WHEN v_sender_type = 'user' THEN c.unread_count_provider + 1 ELSE c.unread_count_provider END,
         unread_count_user = CASE WHEN v_sender_type = 'provider' THEN c.unread_count_user + 1 ELSE c.unread_count_user END
   WHERE c.id = p_conversation_id;
END;
$function$;

REVOKE ALL ON FUNCTION public.send_provider_conversation_card(uuid, text, uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.send_provider_conversation_card(uuid, text, uuid, text) TO authenticated;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261215120000', 'chat_card_note')
ON CONFLICT (version) DO NOTHING;

COMMIT;
