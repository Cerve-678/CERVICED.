# Heart a Message Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Double-tap the other person's chat message to put a ♥ on it (again to take it off), in both hats, seen live by both people.

**Architecture:** One nullable `provider_messages.hearted_at` set only through a SECURITY DEFINER RPC that enforces "in the conversation, not the sender, not blocked". The app reads it with the existing message select, hears changes on the existing realtime channel (now INSERT + UPDATE), and toggles it optimistically through one shared hook used by both chat screens.

**Tech Stack:** Postgres/Supabase (plpgsql, RLS, realtime), React Native + Expo, TypeScript, jest-expo, `supabase/tests/database` harness.

**Spec:** `docs/superpowers/specs/2026-12-16-chat-heart-message-design.md`

## Global Constraints

- Migration version above live `max(version)` (20261215130000 on 2026-12-16) and above any unapplied migration on an open PR; check `supabase/MIGRATION_OWNER.md` OWNER first, take it, release it once APPLIED.
- Only `src/services/database/*` calls Supabase; screens import from `databaseService`.
- DB functions throw; no `any` in new service code.
- No notification for a heart. No user-facing copy except the accessibility label and an error line, both shown to the owner before merge.
- Colours from `useTheme().palette`; `fadeDuration` n/a (no images).

## Review Focus

- Double-tap on a **card** that also opens on single tap: the single tap must wait out the double-tap window, not navigate on the first tap. (Task 3 test `single press fires only after the window`.)
- Double-tap on **your own** message does nothing (no RPC call). (Task 3 test `ignores own messages`.)
- RPC fails (blocked, offline): the heart rolls back and a friendly line shows; raw Postgres text never shows. (Task 3 test `rolls back on failure`.)
- A realtime UPDATE for a message not in the loaded window is ignored, and an INSERT still appends exactly once. (Task 4 test.)
- Hearting must not bump unread counts, last_message, or send a notification. (Task 1 SQL asserts.)

---

### Task 1: Database — `hearted_at` + `set_provider_message_heart`

**Files:**
- Create: `supabase/migrations/20261216120000_chat_message_heart.sql` (renumber if the frontier moved)
- Create: `supabase/tests/database/chat_message_heart.sql`
- Modify: `supabase/MIGRATION_OWNER.md` (OWNER while working; APPLIED entry after)

**Interfaces:**
- Produces: column `provider_messages.hearted_at timestamptz NULL`; `public.set_provider_message_heart(p_message_id uuid, p_hearted boolean) RETURNS timestamptz`, SECURITY DEFINER, `search_path public, pg_temp`, EXECUTE revoked from PUBLIC/anon, granted to authenticated.

- [ ] **Step 1:** Write `chat_message_heart.sql` in the style of `chat_card_note.sql` (`\ir _helpers/setup.sql`, `tests.make_user/make_provider/sign_in/is/ok/refuses`). Assertions:
  - client sends text; provider hearts it → returns non-null; row `hearted_at` non-null.
  - provider un-hearts (`false`) → returns NULL; row NULL.
  - sender hearting own message → refuses `'your own message'`.
  - a third user → refuses `'not found'`.
  - signed out → refuses `'Authentication is required'`.
  - blocked either way: `INSERT INTO public.client_blocks (blocker_id, blocked_id) VALUES (<client>, tests.provider_user(<provider>))` as superuser, then the provider hearting → refuses `'can''t react'`.
  - hearting leaves `provider_conversations.last_message`, `unread_count_user`, `unread_count_provider` unchanged and inserts no `notifications` row.
  - `anon` lacks EXECUTE; `authenticated` has it.
- [ ] **Step 2:** Write the migration: `BEGIN`; `ALTER TABLE … ADD COLUMN hearted_at timestamptz`; `COMMENT`; create the function (resolve conversation via message → participant check like `send_provider_conversation_card` → `sender_id = auth.uid()` refuse `'You can''t heart your own message.'` → `social_blocked_either_way` refuse `'You can''t react in this conversation.'` → `UPDATE … SET hearted_at = CASE WHEN p_hearted THEN coalesce(hearted_at, now()) END RETURNING hearted_at`); grants; self-insert into `schema_migrations`; `COMMIT`.
- [ ] **Step 3:** Forced-rollback dry run against live (strip COMMIT, `RAISE EXCEPTION 'DRYRUN_OK'`), confirm live max unchanged. (SQL harness itself runs in CI.)
- [ ] **Step 4:** **Stop for the owner's OK**, then apply, verify column/function/grants live, mark APPLIED, OWNER `(none)`.
- [ ] **Step 5:** Commit (pathspec form) `feat(chat): let either person heart the other's message in the database`.

### Task 2: Database layer

**Files:**
- Modify: `src/services/database/messaging.ts`, `src/services/databaseService.ts`
- Test: `src/tests/chatMessageHeart.test.ts`

**Interfaces:**
- Consumes: Task 1 RPC.
- Produces: `DbProviderMessage.hearted_at?: string | null`; `setMessageHeart(messageId: string, hearted: boolean): Promise<string | null>`; `subscribeToConversationMessages(conversationId, onInsert, onUpdate?: (m: DbProviderMessage) => void)`.

- [ ] **Step 1:** Test (mock `../lib/supabase` like other database tests): `setMessageHeart('m1', true)` calls `rpc('set_provider_message_heart', { p_message_id: 'm1', p_hearted: true })` and returns the data; throws when `error` is set; `getConversationMessages` select string contains `hearted_at`; subscription registers an `UPDATE` handler only when `onUpdate` is given.
- [ ] **Step 2:** Run `npx jest src/tests/chatMessageHeart.test.ts` → FAIL.
- [ ] **Step 3:** Implement; re-export `setMessageHeart` from `databaseService`.
- [ ] **Step 4:** Run → PASS. Commit.

### Task 3: `useMessageHeart` hook + `HeartBadge`

**Files:**
- Create: `src/features/messaging/useMessageHeart.ts`, `src/features/messaging/HeartBadge.tsx`
- Modify: i18n catalogs `en` + `fr` `shared.ts`: `shared.chat.heart.a11y` ("Double-tap to heart" / FR), `shared.chat.heart.failed` ("That heart didn't go through. Try again." / FR)
- Test: `src/tests/useMessageHeart.test.tsx`

**Interfaces:**
- Consumes: `setMessageHeart` from `databaseService`.
- Produces:
  - `useMessageHeart<M extends { id: string; hearted_at?: string | null }>(setMessages: Dispatch<SetStateAction<M[]>>, onError: (msg: string) => void): { pressHandlers(message: M, mine: boolean, onSingle?: () => void): { onPress: (() => void) | undefined } }` — double-tap window `DOUBLE_TAP_MS = 280`.
  - `HeartBadge({ mine }: { mine: boolean })` — 18pt circle, `palette.surface` fill, `palette.border` hairline, `heart` Ionicon 11pt in `palette.accent`; absolutely placed at the bubble's bottom-left (mine) / bottom-right (theirs), `bottom: -8`.

- [ ] **Step 1:** Tests (fake timers): two presses within 280 ms on theirs → optimistic `hearted_at` set, RPC called once with `true`; again → `false`; `ignores own messages`; `single press fires only after the window` (onSingle not called at 0 ms, called at 281 ms, not called if second tap arrives); `rolls back on failure` (RPC rejects → state restored, `onError('That heart didn't go through. Try again.')`, logger.error called); haptic `selectionAsync` on heart.
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement. **Step 4:** Run → PASS. Commit.

### Task 4: Wire into both chats and the card bubble

**Files:**
- Modify: `src/screens/client/ProviderChatScreen.tsx`, `src/screens/provider/ProviderConversationScreen.tsx`, `src/features/messaging/ChatContextViews.tsx` (`ChatCardBubble` gets `hearted?: boolean`, `onPress` routed through the hook)
- Test: extend `src/tests/chatMessageHeart.test.ts` with a source-text architecture check that both screens call `useMessageHeart` and render `HeartBadge`, and a unit test for the realtime merge helper.

**Interfaces:**
- Consumes: Tasks 2–3.
- Produces: `mergeMessageUpdate<M extends { id: string }>(prev: M[], row: M): M[]` in `src/features/messaging/useMessageHeart.ts` (replace by id; unknown id → `prev` unchanged).

- [ ] **Step 1:** Tests for `mergeMessageUpdate` and the architecture check → FAIL.
- [ ] **Step 2:** Implement: text bubbles become `onPress` from `pressHandlers(item, isUser)` (keep `onLongPress` report; remove `disabled={isUser}` only if needed for own-message double-tap no-op — keep disabled for own); cards pass `onSingle` = existing open handler; render `<HeartBadge mine={isUser} />` when `item.hearted_at`; subscription passes `onUpdate: row => setMessages(prev => mergeMessageUpdate(prev, row))`; bubble wrapper gets `marginBottom` when hearted so the badge doesn't overlap the next row; `accessibilityHint` adds the heart hint on theirs.
- [ ] **Step 3:** Run targeted tests → PASS; `npx tsc --noEmit` clean; `npx jest --testTimeout=60000` green; `npm run lint` 0 errors.
- [ ] **Step 4:** Run `cerviced-security-review` on the diff (RPC + boundary) and `cerviced-design-review` on the badge; fix findings.
- [ ] **Step 5:** Commit; push; PR; show owner the two new lines of copy; merge only on owner's say-so; update memory.
