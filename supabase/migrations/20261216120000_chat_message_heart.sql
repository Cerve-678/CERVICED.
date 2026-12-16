-- Either person in a chat can heart the other's message.
--
-- Double-tap a message from the other person and a small heart sits on its
-- corner; double-tap again to take it off. Both people see it. There is one
-- kind of reaction and only the person who received a message can set it, so
-- a single timestamp on the message says everything: when it was hearted, or
-- NULL.
--
-- The table keeps its one SELECT policy: hearts, like messages, are written
-- only through a SECURITY DEFINER function, which checks the caller is in the
-- conversation, isn't the sender, and that neither has blocked the other.
-- Setting hearted_at fires neither the new-message notification (AFTER
-- INSERT) nor the blocked-language check (UPDATE OF content), so a heart is
-- quiet: no notification, no unread count, no change to the chat list.

BEGIN;

ALTER TABLE public.provider_messages ADD COLUMN hearted_at timestamptz;

COMMENT ON COLUMN public.provider_messages.hearted_at IS
  'When the person who received this message hearted it; NULL when not hearted. Written only by set_provider_message_heart.';

CREATE FUNCTION public.set_provider_message_heart(p_message_id uuid, p_hearted boolean)
RETURNS timestamptz
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_uid uuid := auth.uid();
  v_sender uuid;
  v_client uuid;
  v_provider_user uuid;
  v_hearted timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication is required';
  END IF;

  SELECT m.sender_id, c.user_id, p.user_id
    INTO v_sender, v_client, v_provider_user
    FROM public.provider_messages m
    JOIN public.provider_conversations c ON c.id = m.conversation_id
    JOIN public.providers p ON p.id = c.provider_id
   WHERE m.id = p_message_id
     AND (c.user_id = v_uid OR p.user_id = v_uid);

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Message not found';
  END IF;
  IF v_sender = v_uid THEN
    RAISE EXCEPTION 'You can''t heart your own message.';
  END IF;
  IF public.social_blocked_either_way(v_client, v_provider_user) THEN
    RAISE EXCEPTION 'You can''t send messages in this conversation.';
  END IF;

  UPDATE public.provider_messages m
     SET hearted_at = CASE WHEN p_hearted THEN coalesce(m.hearted_at, now()) END
   WHERE m.id = p_message_id
  RETURNING m.hearted_at INTO v_hearted;

  RETURN v_hearted;
END;
$function$;

REVOKE ALL ON FUNCTION public.set_provider_message_heart(uuid, boolean) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.set_provider_message_heart(uuid, boolean) TO authenticated;

INSERT INTO supabase_migrations.schema_migrations (version, name)
VALUES ('20261216120000', 'chat_message_heart')
ON CONFLICT (version) DO NOTHING;

COMMIT;
