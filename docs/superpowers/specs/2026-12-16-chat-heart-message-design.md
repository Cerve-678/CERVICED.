# Heart a message in chat — design

Approved by the owner 2026-12-16 ("yep").

## Intent
Let either person in a client–provider chat put a heart on the other's
message, the way iMessage and Instagram do. The owner chose the gesture:
double-tap. The owner gave no reason beyond wanting it; read it as a light
acknowledgement that doesn't need a typed reply.

## What it does
- Double-tap the **other person's** message (text or a shared booking/service
  card) and a small ♥ sits on the bubble's corner. Double-tap again removes it.
- Both hats, every chat (client `ProviderChatScreen`, provider
  `ProviderConversationScreen`).
- Both people see it; the other person sees it appear live if the chat is open.
- Long-press still opens Report, unchanged.
- **Non-goals:** other emoji, counts, a list of who hearted, hearting your own
  message, a notification (quiet by design; adding one needs owner-approved
  wording first).

## Approaches considered
1. **One column on `provider_messages` (`hearted_at timestamptz`), set by a
   SECURITY DEFINER RPC — picked.** One reaction type, and only the recipient
   can set it, so one nullable timestamp says everything. No new table, no
   join on load, rides the existing select and realtime channel.
2. A `message_reactions` table — rejected: built for many emoji and many
   reactors, neither of which is wanted.
3. Client-side only / local storage — rejected: the sender must see it.

## Rules (enforced in the database, not the app)
- `set_provider_message_heart(p_message_id uuid, p_hearted boolean)`:
  signed in; caller is one of the two people in the message's conversation;
  caller is **not** the sender; refused when the two have blocked each other
  either way (`social_blocked_either_way`), same wording as sending. Returns
  the new `hearted_at`. Granted to `authenticated` only.
- Updating `hearted_at` doesn't fire the new-message notification (INSERT
  only) or the blocked-language check (UPDATE OF content only).
- Writes stay RPC-only: the table keeps its single SELECT policy.

## App
- `DbProviderMessage.hearted_at?: string | null`; added to
  `getConversationMessages`' select.
- `setMessageHeart(messageId, hearted)` in `database/messaging.ts`, re-exported
  via `databaseService`.
- The realtime subscription also listens for UPDATE so a heart from the other
  person shows live.
- A shared hook in `src/features/messaging/` handles double-tap detection,
  optimistic toggle, rollback + friendly error on failure, light haptic.
- The ♥ badge is one small shared component used by both screens and by
  `ChatCardBubble`.

## Left to the builder
Badge size/colour (accent from `useTheme().palette`), double-tap window
(~280 ms), accessibility action label.
