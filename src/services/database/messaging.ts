// Database access: Provider conversations and messages.
// Part of the database layer. Screens and other code import from
// ../databaseService, never from this file directly.
import { clearCachedReads, supabase } from "../../lib/supabase";

// ─────────────────────────────────────────────────────────
// PROVIDER CONVERSATIONS & MESSAGES
// ─────────────────────────────────────────────────────────

export interface DbProviderMessage {
  id: string;
  conversation_id: string;
  sender_id: string;
  sender_type: "user" | "provider";
  content: string;
  created_at: string;
  read_at: string | null;
  /** 'text', or a card pointing at a booking or a service (20261213120000).
   *  Optional so a row from before that migration still reads as text. */
  kind?: ChatMessageKind;
  ref_id?: string | null;
  /** What was typed with a shared booking or service, sent with it as one
   *  message (20261215120000). Also on the line after the card's in
   *  `content`. Null on plain text and on a card sent with nothing typed. */
  note?: string | null;
  /** When the person who received this message hearted it, or null
   *  (20261216120000). Only set_provider_message_heart writes it. */
  hearted_at?: string | null;
}

export type ChatMessageKind = "text" | "service" | "booking";
export type ChatCardKind = Exclude<ChatMessageKind, "text">;

/** What a card in a chat shows, read live (get_conversation_cards). */
export interface ChatCardDetails {
  messageId: string;
  kind: ChatCardKind;
  refId: string;
  title: string | null;
  bookingDate: string | null;
  bookingTime: string | null;
  bookingStatus: string | null;
  price: number | null;
  priceMax: number | null;
  durationMinutes: number | null;
  /** False when the service was taken off, or the booking can't be read. */
  available: boolean;
}

/** Find an existing conversation or create one. Returns the conversation ID. */
export async function getOrCreateConversation(
  providerId: string,
  userId: string,
): Promise<string> {
  const { data, error } = await supabase.rpc(
    "get_or_create_provider_conversation",
    {
      p_provider_id: providerId,
      p_user_id: userId,
    },
  );
  if (error || !data) throw error ?? new Error("Could not create conversation");
  return data as string;
}

/** Clear the provider's unread badge for a conversation */
export async function markConversationReadByProvider(
  conversationId: string,
): Promise<void> {
  const { error } = await supabase.rpc("mark_conversation_read_by_provider", {
    p_conversation_id: conversationId,
  });
  if (error) throw error;
}

/** Clear the client/user's unread badge for a conversation */
export async function markConversationReadByUser(
  conversationId: string,
): Promise<void> {
  const { error } = await supabase.rpc("mark_conversation_read_by_user", {
    p_conversation_id: conversationId,
  });
  if (error) throw error;
}

/** Fetch the most recent bounded message window, returned oldest first. */
export async function getConversationMessages(
  conversationId: string,
  limit = 200,
): Promise<DbProviderMessage[]> {
  const { data, error } = await supabase
    .from("provider_messages")
    .select("id, conversation_id, sender_id, sender_type, content, created_at, read_at, kind, ref_id, note, hearted_at")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(Math.min(Math.max(Math.trunc(limit), 1), 200));
  if (error) throw error;
  return ((data ?? []) as DbProviderMessage[]).reverse();
}

/** Realtime inserts for one conversation, and with `onUpdate` changes to its
 *  messages too (a heart put on or taken off); caller owns cleanup. */
export function subscribeToConversationMessages(
  conversationId: string,
  onInsert: (message: DbProviderMessage) => void,
  onUpdate?: (message: DbProviderMessage) => void,
): () => void {
  let channel = supabase
    .channel(`conversation-messages-${conversationId}`)
    .on(
      "postgres_changes",
      { event: "INSERT", schema: "public", table: "provider_messages", filter: `conversation_id=eq.${conversationId}` },
      (payload) => {
        clearCachedReads();
        onInsert(payload.new as DbProviderMessage);
      },
    );
  if (onUpdate) {
    channel = channel.on(
      "postgres_changes",
      { event: "UPDATE", schema: "public", table: "provider_messages", filter: `conversation_id=eq.${conversationId}` },
      (payload) => {
        clearCachedReads();
        onUpdate(payload.new as DbProviderMessage);
      },
    );
  }
  channel.subscribe();
  return () => {
    void supabase.removeChannel(channel);
  };
}

/** Insert a new message into a conversation */
export async function sendProviderMessage(params: {
  conversationId: string;
  /** Retained for existing call sites; the database derives the real sender. */
  senderId: string;
  senderType: "provider" | "user";
  content: string;
}): Promise<DbProviderMessage> {
  const { data, error } = await supabase
    .rpc("send_provider_conversation_message", {
      p_conversation_id: params.conversationId,
      p_content: params.content,
    })
    .single();
  if (error) throw error;
  return data as DbProviderMessage;
}

/** Heart the other person's message, or take the heart off. Returns when it
 *  was hearted, or null once it isn't. The database refuses your own message,
 *  a chat you aren't in, and a chat where either has blocked the other. */
export async function setMessageHeart(messageId: string, hearted: boolean): Promise<string | null> {
  const { data, error } = await supabase.rpc("set_provider_message_heart", {
    p_message_id: messageId,
    p_hearted: hearted,
  });
  if (error) throw error;
  return (data as string | null) ?? null;
}

/** Share a booking or a service into a conversation as a card, with what was
 *  typed alongside it (`note`) as the same message. The database checks it
 *  belongs to these two people and writes the message's text from the real
 *  row; a refusal arrives as a P0001 guard message. */
export async function sendConversationCard(params: {
  conversationId: string;
  kind: ChatCardKind;
  refId: string;
  note?: string;
}): Promise<DbProviderMessage> {
  const note = params.note?.trim();
  const { data, error } = await supabase
    .rpc("send_provider_conversation_card", {
      p_conversation_id: params.conversationId,
      p_kind: params.kind,
      p_ref_id: params.refId,
      ...(note ? { p_note: note } : {}),
    })
    .single();
  if (error) throw error;
  return data as DbProviderMessage;
}

/** The details every card in `messageIds` shows, in one call. Only the two
 *  people in the conversation get an answer. */
export async function getConversationCards(
  conversationId: string,
  messageIds: string[],
): Promise<ChatCardDetails[]> {
  if (messageIds.length === 0) return [];
  const { data, error } = await supabase.rpc("get_conversation_cards", {
    p_conversation_id: conversationId,
    p_message_ids: messageIds.slice(0, 200),
  });
  if (error) throw error;
  type Row = {
    message_id: string; kind: ChatCardKind; ref_id: string; title: string | null;
    booking_date: string | null; booking_time: string | null; booking_status: string | null;
    price: number | null; price_max: number | null; duration_minutes: number | null; available: boolean;
  };
  return ((data ?? []) as Row[]).map((row) => ({
    messageId: row.message_id,
    kind: row.kind,
    refId: row.ref_id,
    title: row.title,
    bookingDate: row.booking_date,
    bookingTime: row.booking_time,
    bookingStatus: row.booking_status,
    price: row.price === null ? null : Number(row.price),
    priceMax: row.price_max === null ? null : Number(row.price_max),
    durationMinutes: row.duration_minutes,
    available: row.available,
  }));
}

/** Update the inbox preview after a message has been accepted by RLS. The
 * database RPC independently verifies that the caller is the stated sender. */
export async function updateConversationLastMessage(params: {
  conversationId: string;
  message: string;
  senderType: "provider" | "user";
}): Promise<void> {
  // Kept as a compatibility no-op while older screens transition. The send
  // RPC above updates the preview and recipient unread counter atomically.
  void params;
}

/** Send a provider reply and update the conversation's last-message preview
 *  in one call — the same two-step sequence ProviderConversationScreen uses
 *  (insert, then the non-fatal update_conversation_last_message RPC), bundled
 *  here so callers like the inbox quick-reply don't need a raw supabase.rpc()
 *  of their own. */
export async function sendConversationQuickReply(params: {
  conversationId: string;
  senderId: string;
  content: string;
}): Promise<DbProviderMessage> {
  const inserted = await sendProviderMessage({
    conversationId: params.conversationId,
    senderId: params.senderId,
    senderType: "provider",
    content: params.content,
  });
  updateConversationLastMessage({
    conversationId: params.conversationId,
    message: params.content,
    senderType: "provider",
  }).catch(() => {});
  return inserted;
}

/** Whether the signed-in person has blocked the other person in this chat. */
export async function getConversationBlockState(conversationId: string): Promise<boolean> {
  const { data, error } = await supabase.rpc("get_conversation_block_state", {
    p_conversation_id: conversationId,
  });
  if (error) throw error;
  return data === true;
}

/** Blocks or unblocks the other person in this chat. Uses the same block list
 *  as Circle, and while it's on neither side can send a message. */
export async function setConversationBlock(conversationId: string, blocked: boolean): Promise<void> {
  const { error } = await supabase.rpc("set_conversation_block", {
    p_conversation_id: conversationId,
    p_blocked: blocked,
  });
  if (error) throw error;
}
