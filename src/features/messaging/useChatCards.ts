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

/** A booking or service picked from "+", waiting above the message box. */
export interface AttachedCard {
  kind: ChatCardKind;
  refId: string;
  title: string;
  line: string;
}

/** The text of a card message without its note: the card's own line, as the
 *  database wrote it. A note sits on the line after it (20261215120000). */
export function cardLineOf(message: Pick<DbProviderMessage, 'content' | 'note'>): string {
  const note = message.note;
  if (note && message.content.endsWith(`\n${note}`)) {
    return message.content.slice(0, message.content.length - note.length - 1);
  }
  return message.content;
}

/**
 * The "+" beside the message box. Picking a booking or a service doesn't send
 * it: it waits above the message box, like a reply in iMessage, and goes with
 * what is typed as one message when Send is tapped. Never on its own.
 */
export function useChatShare({
  conversationId,
  side,
  bookings,
  services,
  onSent,
}: {
  conversationId: string | null;
  side: 'client' | 'provider';
  bookings: readonly ChatBooking[];
  services: readonly ShareableService[];
  onSent: (message: DbProviderMessage) => void;
}) {
  // The sheet and the attached card belong to the conversation they were
  // picked in. The chat screens can be reused for another conversation
  // (opened in place from a notification or Becca), and neither may follow
  // into it.
  const [openIn, setOpenIn] = useState<{ conversationId: string | null; step: Step } | null>(null);
  const step: Step = openIn !== null && openIn.conversationId === conversationId ? openIn.step : null;
  const setStep = useCallback(
    (next: Step) => setOpenIn(next === null ? null : { conversationId, step: next }),
    [conversationId],
  );
  const [attachedIn, setAttachedIn] = useState<{ conversationId: string; card: AttachedCard } | null>(null);
  const attached = attachedIn !== null && attachedIn.conversationId === conversationId ? attachedIn.card : null;

  const close = useCallback(() => setStep(null), [setStep]);
  const open = useCallback(() => setStep('menu'), [setStep]);

  const attach = useCallback((card: AttachedCard) => {
    setStep(null);
    if (conversationId) setAttachedIn({ conversationId, card });
  }, [conversationId, setStep]);
  const detach = useCallback(() => setAttachedIn(null), []);

  /** Sends the attached card with `note` as one message. A card says what
   *  the message is about, so it never goes without one: nothing is sent when
   *  `note` is blank. Throws on failure, leaving the card attached so nothing
   *  is lost; the caller says why. */
  const sendAttached = useCallback(async (note: string): Promise<void> => {
    if (!conversationId || !attached || !note.trim()) return;
    const message = await sendConversationCard({
      conversationId,
      kind: attached.kind,
      refId: attached.refId,
      note,
    });
    setAttachedIn((current) => (current?.card === attached ? null : current));
    onSent(message);
  }, [conversationId, attached, onSent]);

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
      return bookings.slice(0, 8).map((booking) => {
        const line = [formatShortDate(booking.booking_date), formatTime12Safe(booking.booking_time)].filter(Boolean).join(', ');
        return {
          key: booking.id,
          icon: 'calendar-outline',
          title: booking.service_name_snapshot,
          subtitle: line,
          onPress: () => attach({ kind: 'booking', refId: booking.id, title: booking.service_name_snapshot, line }),
        };
      });
    }
    if (step === 'service') {
      return services.slice(0, 12).map((service) => ({
        key: service.id,
        icon: 'sparkles-outline',
        title: service.name,
        subtitle: service.line || undefined,
        onPress: () => attach({ kind: 'service', refId: service.id, title: service.name, line: service.line }),
      }));
    }
    return [];
  }, [step, setStep, bookings, services, side, attach]);

  const title = step === 'booking'
    ? tr('shared.chat.share.pickBooking')
    : step === 'service'
      ? tr('shared.chat.share.pickService')
      : tr('shared.chat.share.title');

  return {
    open,
    attached,
    detach,
    sendAttached,
    sheet: { visible: step !== null, onClose: close, title, actions },
  };
}
