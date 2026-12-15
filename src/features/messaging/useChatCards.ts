/**
 * Cards in a chat: the details every shared booking or service shows (one
 * batched read for all of them, never one per card), and the "+" sheet that
 * shares one.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  getConversationCards,
  sendConversationCard,
  type ChatBooking,
  type ChatCardDetails,
  type ChatCardKind,
  type DbProviderMessage,
} from '../../services/databaseService';
import type { FloatingSheetAction } from '../../components/FloatingSheet';
import { formatShortDate, formatTime12Safe } from '../../utils/dateUtils';
import { logger } from '../../utils/logger';
import { toUserMessageAllowingDbGuard } from '../../utils/userFacingError';
import { tr } from '../../i18n';

export function isCardMessage(message: Pick<DbProviderMessage, 'kind' | 'ref_id'>): boolean {
  return (message.kind === 'service' || message.kind === 'booking') && !!message.ref_id;
}

/** Details for every card among `messages`, keyed by message id. */
export function useChatCards(
  conversationId: string | null,
  messages: readonly DbProviderMessage[],
): Record<string, ChatCardDetails> {
  const [cards, setCards] = useState<Record<string, ChatCardDetails>>({});
  const requested = useRef(new Set<string>());

  useEffect(() => {
    requested.current = new Set();
    setCards({});
  }, [conversationId]);

  const cardIdsKey = useMemo(
    () => messages
      .filter((m) => m.conversation_id === conversationId && isCardMessage(m))
      .map((m) => m.id)
      .join(','),
    [messages, conversationId],
  );

  useEffect(() => {
    if (!conversationId || !cardIdsKey) return;
    const wanted = cardIdsKey.split(',').filter((id) => !requested.current.has(id));
    if (wanted.length === 0) return;
    for (const id of wanted) requested.current.add(id);
    getConversationCards(conversationId, wanted)
      .then((rows) => {
        if (rows.length === 0) return;
        setCards((prev) => {
          const next = { ...prev };
          for (const row of rows) next[row.messageId] = row;
          return next;
        });
      })
      .catch((err: unknown) => {
        // The card keeps its own text (written by the database), so a failed
        // read degrades to that; let a later render try again.
        logger.error('[useChatCards] card details failed:', err);
        for (const id of wanted) requested.current.delete(id);
      });
  }, [conversationId, cardIdsKey]);

  return cards;
}

export interface ShareableService {
  id: string;
  name: string;
  line: string;
}

type Step = 'menu' | 'booking' | 'service' | null;

/** The "+" beside the message box: share a booking or a service as a card. */
export function useChatShare({
  conversationId,
  side,
  bookings,
  services,
  onSent,
  onError,
}: {
  conversationId: string | null;
  side: 'client' | 'provider';
  bookings: readonly ChatBooking[];
  services: readonly ShareableService[];
  onSent: (message: DbProviderMessage) => void;
  onError: (message: string) => void;
}) {
  // The sheet belongs to the conversation it was opened in. The chat screens
  // can be reused for another conversation (opened in place from a
  // notification or Becca), and an open sheet must not follow into it.
  const [openIn, setOpenIn] = useState<{ conversationId: string | null; step: Step } | null>(null);
  const step: Step = openIn !== null && openIn.conversationId === conversationId ? openIn.step : null;
  const setStep = useCallback(
    (next: Step) => setOpenIn(next === null ? null : { conversationId, step: next }),
    [conversationId],
  );
  const [sending, setSending] = useState(false);

  const close = useCallback(() => setStep(null), [setStep]);
  const open = useCallback(() => setStep('menu'), [setStep]);

  const share = useCallback(async (kind: ChatCardKind, refId: string) => {
    if (!conversationId || sending) return;
    setSending(true);
    try {
      const message = await sendConversationCard({ conversationId, kind, refId });
      setStep(null);
      onSent(message);
    } catch (err) {
      logger.error('[useChatShare] share failed:', err);
      setStep(null);
      onError(toUserMessageAllowingDbGuard(err, tr('shared.chat.share.failed'), 'useChatShare'));
    } finally {
      setSending(false);
    }
  }, [conversationId, sending, setStep, onSent, onError]);

  const actions = useMemo((): FloatingSheetAction[] => {
    if (step === 'menu') {
      return [
        {
          key: 'booking',
          icon: 'calendar-outline',
          title: tr('shared.chat.share.booking'),
          subtitle: bookings.length > 0 ? tr('shared.chat.share.bookingSub') : tr('shared.chat.share.noBookings'),
          onPress: () => { if (bookings.length > 0) setStep('booking'); },
        },
        {
          key: 'service',
          icon: 'sparkles-outline',
          title: tr('shared.chat.share.service'),
          subtitle: services.length > 0
            ? (side === 'client' ? tr('shared.chat.share.serviceSubClient') : tr('shared.chat.share.serviceSubProvider'))
            : tr('shared.chat.share.noServices'),
          onPress: () => { if (services.length > 0) setStep('service'); },
        },
      ];
    }
    if (step === 'booking') {
      return bookings.slice(0, 8).map((booking) => ({
        key: booking.id,
        icon: 'calendar-outline',
        title: booking.service_name_snapshot,
        subtitle: [formatShortDate(booking.booking_date), formatTime12Safe(booking.booking_time)].filter(Boolean).join(', '),
        onPress: () => { void share('booking', booking.id); },
      }));
    }
    if (step === 'service') {
      return services.slice(0, 12).map((service) => ({
        key: service.id,
        icon: 'sparkles-outline',
        title: service.name,
        subtitle: service.line || undefined,
        onPress: () => { void share('service', service.id); },
      }));
    }
    return [];
  }, [step, setStep, bookings, services, side, share]);

  const title = step === 'booking'
    ? tr('shared.chat.share.pickBooking')
    : step === 'service'
      ? tr('shared.chat.share.pickService')
      : tr('shared.chat.share.title');

  return {
    open,
    sheet: { visible: step !== null, onClose: close, title, actions, loading: sending },
  };
}
