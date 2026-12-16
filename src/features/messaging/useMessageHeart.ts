// Double-tap the other person's message to heart it; again to take it off
// (20261216120000_chat_message_heart). Shared by the client's chat with a
// provider and the provider's chat with a client.
//
// The heart shows at once and is put back if the database refuses or the
// network fails. A message that also opens on a tap (a shared booking or
// service) waits out the double-tap window before opening, so a double-tap
// hearts it without opening it. Your own messages can't be hearted: they keep
// whatever tap they had, straight away.
import { useCallback, useEffect, useMemo, useRef, type Dispatch, type SetStateAction } from 'react';
import * as Haptics from 'expo-haptics';
import { setMessageHeart } from '../../services/databaseService';
import { toUserMessageAllowingDbGuard } from '../../utils/userFacingError';
import { tr } from '../../i18n';

/** How close two taps must be to count as a double-tap. */
export const DOUBLE_TAP_MS = 280;

export type HeartableMessage = { id: string; hearted_at?: string | null };

/** A realtime change to one message, folded into the loaded list. A message
 *  outside the loaded window is ignored. */
export function mergeMessageUpdate<M extends { id: string }>(prev: M[], row: M): M[] {
  const index = prev.findIndex((m) => m.id === row.id);
  if (index === -1) return prev;
  const next = prev.slice();
  next[index] = { ...prev[index], ...row };
  return next;
}

export function useMessageHeart<M extends HeartableMessage>(
  setMessages: Dispatch<SetStateAction<M[]>>,
  onError: (message: string) => void,
): {
  pressHandlers: (message: M, mine: boolean, onSingle?: () => void) => { onPress: (() => void) | undefined };
  /** Heart or un-heart straight away: the screen reader's Heart action. */
  toggle: (message: M) => void;
} {
  const pending = useRef<{ id: string; timer: ReturnType<typeof setTimeout> } | null>(null);
  useEffect(() => () => {
    if (pending.current) clearTimeout(pending.current.timer);
  }, []);

  const setHearted = useCallback((id: string, heartedAt: string | null) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, hearted_at: heartedAt } : m)));
  }, [setMessages]);

  const toggle = useCallback((message: M) => {
    const before = message.hearted_at ?? null;
    const hearted = before === null;
    setHearted(message.id, hearted ? new Date().toISOString() : null);
    Haptics.selectionAsync().catch(() => {});
    setMessageHeart(message.id, hearted)
      .then((saved) => setHearted(message.id, saved))
      .catch((err: unknown) => {
        setHearted(message.id, before);
        // A refusal from the database (they've blocked each other) is shown as
        // it is and logged as a warning; anything else is "try again".
        onError(toUserMessageAllowingDbGuard(err, tr('shared.chat.heart.failed'), 'chat.heart'));
      });
  }, [setHearted, onError]);

  const pressHandlers = useCallback((message: M, mine: boolean, onSingle?: () => void) => {
    if (mine) return { onPress: onSingle };
    return {
      onPress: () => {
        const last = pending.current;
        if (last && last.id === message.id) {
          clearTimeout(last.timer);
          pending.current = null;
          toggle(message);
          return;
        }
        if (last) clearTimeout(last.timer);
        const timer = setTimeout(() => {
          pending.current = null;
          onSingle?.();
        }, DOUBLE_TAP_MS);
        pending.current = { id: message.id, timer };
      },
    };
  }, [toggle]);

  return useMemo(() => ({ pressHandlers, toggle }), [pressHandlers, toggle]);
}
