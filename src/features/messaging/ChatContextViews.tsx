/**
 * The pieces a chat uses to show what it already knows: the next appointment
 * pinned above the thread, the client's row into the provider's own FAQs and
 * policies, the sheet a prompt chip opens when the provider has already
 * answered it, and the card a shared booking or service is drawn as.
 *
 * Both hats' chat screens use them, themed with useTheme().palette.
 */
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { FloatingSheet } from '../../components/FloatingSheet';
import type { ChatBooking, ChatCardDetails, ChatCardKind } from '../../services/databaseService';
import type { PolicyDisplayRow } from '../../utils/policyDisplay';
import { formatShortDate, formatTime12Safe } from '../../utils/dateUtils';
import { tr, useTranslation } from '../../i18n';
import type { OwnSections } from '../providers/ownSections';
import { pounds, servicePriceLine, type ChatAnswer } from './chatContext';
import { HeartBadge } from './HeartBadge';

type Side = 'client' | 'provider';

export function bookingStatusLabel(status: string, side: Side, otherName: string): string {
  switch (status) {
    case 'pending':
      return side === 'client'
        ? tr('shared.chat.status.pendingClient', { name: otherName })
        : tr('shared.chat.status.pendingProvider');
    case 'confirmed': return tr('shared.chat.status.confirmed');
    case 'in_progress': return tr('shared.chat.status.inProgress');
    case 'completed': return tr('shared.chat.status.completed');
    case 'cancelled': return tr('shared.chat.status.cancelled');
    default: return tr('shared.chat.status.missed');
  }
}

const CHARGED: ReadonlySet<string> = new Set(['deposit_paid', 'fully_paid']);
function isCharged(paymentStatus: string | null): boolean {
  return paymentStatus !== null && CHARGED.has(paymentStatus);
}

function whenLine(date: string | null, time: string | null): string {
  if (!date) return '';
  const at = formatTime12Safe(time);
  return at ? `${formatShortDate(date)}, ${at}` : formatShortDate(date);
}

// ── Next appointment ────────────────────────────────────────────────────────

export function ChatBookingStrip({
  booking,
  side,
  otherName,
  formsWaiting,
  onPress,
}: {
  booking: ChatBooking;
  side: Side;
  otherName: string;
  /** Provider side: true while a form sent for it hasn't come back. */
  formsWaiting?: boolean | null;
  onPress?: (() => void) | undefined;
}) {
  useTranslation();
  const { palette: P } = useTheme();
  const notes: { icon: React.ComponentProps<typeof Ionicons>['name']; text: string }[] = [];
  // Client side only, and only money actually taken through checkout (not a
  // hold on the card). amount_paid includes the platform fee, which is the
  // client's figure but not the provider's, so the provider never sees it
  // here. Anything paid in person is between them and the app says nothing
  // about it (CLAUDE.md, Security).
  if (side === 'client' && booking.amount_paid > 0 && isCharged(booking.payment_status)) notes.push({ icon: 'card-outline', text: tr('shared.chat.paid', { amount: pounds(booking.amount_paid) }) });
  if (side === 'provider' && booking.patch_test_required) notes.push({ icon: 'flask-outline', text: tr('shared.chat.patchTest') });
  if (side === 'provider' && formsWaiting === true) notes.push({ icon: 'document-text-outline', text: tr('shared.chat.formWaiting') });
  if (side === 'provider' && formsWaiting === false) notes.push({ icon: 'checkmark-circle-outline', text: tr('shared.chat.formBack') });

  const body = (
    <>
      <View style={styles.stripMain}>
        <Text style={[styles.kicker, { color: P.sub }]}>
          {side === 'client' ? tr('shared.chat.next.client') : tr('shared.chat.next.provider', { name: otherName })}
        </Text>
        <Text style={[styles.stripTitle, { color: P.text }]} numberOfLines={1}>{booking.service_name_snapshot}</Text>
        <Text style={[styles.stripLine, { color: P.sub }]} numberOfLines={1}>
          {whenLine(booking.booking_date, booking.booking_time)} · {bookingStatusLabel(booking.status, side, otherName)}
        </Text>
        {notes.length > 0 ? (
          <View style={styles.noteRow}>
            {notes.map((note) => (
              <View key={note.text} style={[styles.note, { borderColor: P.border }]}>
                <Ionicons name={note.icon} size={12} color={P.accentText} />
                <Text style={[styles.noteText, { color: P.accentText }]}>{note.text}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={16} color={P.sub} /> : null}
    </>
  );
  const style = [styles.strip, { backgroundColor: P.surface, borderBottomColor: P.border }];
  return onPress ? (
    <TouchableOpacity style={style} activeOpacity={0.75} onPress={onPress} accessibilityRole="button">
      {body}
    </TouchableOpacity>
  ) : (
    <View style={style}>{body}</View>
  );
}

// ── The provider's own words ────────────────────────────────────────────────

export function ChatInfoRow({ providerName, onPress }: { providerName: string; onPress: () => void }) {
  useTranslation();
  const { palette: P } = useTheme();
  return (
    <TouchableOpacity
      style={[styles.infoRow, { backgroundColor: P.surface, borderBottomColor: P.border }]}
      activeOpacity={0.75}
      onPress={onPress}
      accessibilityRole="button"
    >
      <Ionicons name="information-circle-outline" size={16} color={P.accentText} />
      <Text style={[styles.infoRowText, { color: P.accentText }]} numberOfLines={1}>
        {tr('clientAccount.chat.info.row', { name: providerName })}
      </Text>
      <Ionicons name="chevron-up" size={14} color={P.sub} />
    </TouchableOpacity>
  );
}

function FoldText({ text, color }: { text: string; color: string }) {
  const { palette: P } = useTheme();
  const [open, setOpen] = useState(false);
  const long = text.length > 220;
  return (
    <View>
      <Text style={[styles.body, { color }]} numberOfLines={open || !long ? undefined : 4}>{text}</Text>
      {long ? (
        <TouchableOpacity onPress={() => setOpen((v) => !v)} activeOpacity={0.7} hitSlop={8}>
          <Text style={[styles.more, { color: P.accentText }]}>
            {open ? tr('clientAccount.chat.info.readLess') : tr('clientAccount.chat.info.readMore')}
          </Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

function FaqItem({ question, answer }: { question: string; answer: string }) {
  const { palette: P } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <View style={[styles.faq, { borderColor: P.border }]}>
      <TouchableOpacity style={styles.faqHead} onPress={() => setOpen((v) => !v)} activeOpacity={0.7}>
        <Text style={[styles.faqQ, { color: P.text }]}>{question}</Text>
        <Ionicons name={open ? 'remove' : 'add'} size={16} color={P.sub} />
      </TouchableOpacity>
      {open ? <Text style={[styles.body, { color: P.sub }]}>{answer}</Text> : null}
    </View>
  );
}

export function ProviderInfoSheet({
  visible,
  onClose,
  providerName,
  sections,
  policyRows,
  policyIsAgreed,
}: {
  visible: boolean;
  onClose: () => void;
  providerName: string;
  sections: OwnSections;
  policyRows: readonly PolicyDisplayRow[];
  /** True when the rows are the policy frozen on the client's booking. */
  policyIsAgreed: boolean;
}) {
  useTranslation();
  const { palette: P } = useTheme();
  const heading = (text: string) => <Text style={[styles.sectionHead, { color: P.sub }]}>{text}</Text>;
  return (
    <FloatingSheet visible={visible} onClose={onClose}>
      <Text style={[styles.sheetTitle, { color: P.text }]}>{tr('clientAccount.chat.info.title', { name: providerName })}</Text>
      <Text style={[styles.sheetSub, { color: P.sub }]}>{tr('clientAccount.chat.info.subtitle')}</Text>
      <ScrollView style={styles.sheetScroll} contentContainerStyle={{ paddingBottom: 8 }} showsVerticalScrollIndicator={false}>
        {sections.keyInfo?.trim() ? (
          <View style={styles.section}>
            {heading(tr('clientAccount.chat.info.keyInfo'))}
            <FoldText text={sections.keyInfo.trim()} color={P.text} />
          </View>
        ) : null}
        {(sections.faq ?? []).length > 0 ? (
          <View style={styles.section}>
            {heading(tr('clientAccount.chat.info.faqs'))}
            {(sections.faq ?? []).map((item) => (
              <FaqItem key={item.question} question={item.question} answer={item.answer} />
            ))}
          </View>
        ) : null}
        {policyRows.length > 0 ? (
          <View style={styles.section}>
            {heading(policyIsAgreed ? tr('clientAccount.chat.info.agreedPolicy') : tr('clientAccount.chat.info.policy'))}
            {policyRows.map((row) => (
              <View key={row.label} style={styles.policyRow}>
                <Ionicons name={row.icon} size={15} color={P.accentText} style={{ marginTop: 2 }} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.policyLabel, { color: P.text }]}>{row.label}</Text>
                  <FoldText text={[row.value, ...(row.notes ?? [])].join('\n')} color={P.sub} />
                </View>
              </View>
            ))}
          </View>
        ) : null}
        {sections.aftercare?.trim() ? (
          <View style={styles.section}>
            {heading(tr('clientAccount.chat.info.aftercare'))}
            <FoldText text={sections.aftercare.trim()} color={P.text} />
          </View>
        ) : null}
        {(sections.custom ?? []).map((section) => (
          <View key={section.title} style={styles.section}>
            {heading(section.title)}
            <FoldText text={section.body} color={P.text} />
          </View>
        ))}
      </ScrollView>
    </FloatingSheet>
  );
}

export function ChatAnswerSheet({
  visible,
  providerName,
  answers,
  onAskAnyway,
  onClose,
}: {
  visible: boolean;
  providerName: string;
  answers: readonly ChatAnswer[];
  onAskAnyway: () => void;
  onClose: () => void;
}) {
  useTranslation();
  const { palette: P } = useTheme();
  return (
    <FloatingSheet visible={visible} onClose={onClose}>
      <Text style={[styles.sheetTitle, { color: P.text }]}>{tr('clientAccount.chat.answer.title', { name: providerName })}</Text>
      <ScrollView style={styles.sheetScroll} showsVerticalScrollIndicator={false}>
        {answers.map((answer) => (
          <View key={`${answer.heading}:${answer.text.slice(0, 24)}`} style={styles.section}>
            <Text style={[styles.policyLabel, { color: P.text }]}>{answer.heading}</Text>
            <FoldText text={answer.text} color={P.sub} />
          </View>
        ))}
      </ScrollView>
      <View style={styles.answerActions}>
        <TouchableOpacity style={[styles.answerBtn, { borderColor: P.border }]} onPress={onAskAnyway} activeOpacity={0.75}>
          <Text style={[styles.answerBtnText, { color: P.text }]}>{tr('clientAccount.chat.answer.ask')}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.answerBtn, { backgroundColor: P.accent, borderColor: P.accent }]} onPress={onClose} activeOpacity={0.75}>
          <Text style={[styles.answerBtnText, { color: P.onAccent }]}>{tr('clientAccount.chat.answer.done')}</Text>
        </TouchableOpacity>
      </View>
    </FloatingSheet>
  );
}

// ── A shared booking or service ─────────────────────────────────────────────

export function ChatCardBubble({
  kind,
  fallbackText,
  details,
  mine,
  side,
  otherName,
  onPress,
  onTap,
  onHeart,
  hearted = false,
  onLongPress,
  note,
}: {
  kind: ChatCardKind;
  /** The card's own line as the database wrote it (cardLineOf), shown until
   *  the details load or if they can't. */
  fallbackText: string;
  /** What was typed with it, drawn under the card in the same bubble. */
  note?: string | null | undefined;
  details: ChatCardDetails | undefined;
  mine: boolean;
  side: Side;
  otherName: string;
  /** Opens the booking or service; also what shows the chevron. */
  onPress?: (() => void) | undefined;
  /** What a tap does when it isn't only opening: the other person's card
   *  waits out a double-tap first, so a double-tap hearts it (useMessageHeart). */
  onTap?: (() => void) | undefined;
  /** The screen reader's Heart action, on the other person's card. */
  onHeart?: (() => void) | undefined;
  hearted?: boolean;
  onLongPress?: (() => void) | undefined;
}) {
  useTranslation();
  const { palette: P } = useTheme();
  const gone = details !== undefined && !details.available;
  const title = details?.title ?? fallbackText.replace(/^(Service|Booking): /, '');
  let line = '';
  if (details && !gone) {
    line = kind === 'service'
      ? servicePriceLine(details.price, details.priceMax, details.durationMinutes)
      : [whenLine(details.bookingDate, details.bookingTime), details.bookingStatus ? bookingStatusLabel(details.bookingStatus, side, otherName) : '']
          .filter(Boolean).join(' · ');
  } else if (!details) {
    line = kind === 'booking' ? fallbackText.replace(/^Booking: [^,]*, /, '') : '';
  }
  return (
    <TouchableOpacity
      activeOpacity={1}
      disabled={!onLongPress && !onTap}
      onPress={onTap}
      onLongPress={onLongPress}
      // On the card itself: VoiceOver focuses this outer, accessible element
      // and doesn't reach actions on the row inside it.
      accessibilityActions={onHeart ? [{ name: 'heart', label: tr('shared.chat.heart.a11y') }] : undefined}
      onAccessibilityAction={onHeart ? (e) => { if (e.nativeEvent.actionName === 'heart') onHeart(); } : undefined}
      style={[styles.card, { backgroundColor: P.surface, borderColor: mine ? P.accent : P.border }]}
    >
      <TouchableOpacity
        activeOpacity={0.8}
        disabled={!onTap && !onPress && !onLongPress}
        onPress={onTap ?? (gone ? undefined : onPress)}
        onLongPress={onLongPress}
        style={styles.cardRow}
        accessibilityRole={onPress && !gone ? 'button' : undefined}
      >
        <View style={[styles.cardIcon, { backgroundColor: P.accent + '22' }]}>
          <Ionicons name={kind === 'service' ? 'sparkles-outline' : 'calendar-outline'} size={16} color={P.accentText} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[styles.kicker, { color: P.sub }]}>
            {kind === 'service' ? tr('shared.chat.card.service') : tr('shared.chat.card.booking')}
          </Text>
          <Text style={[styles.cardTitle, { color: P.text }]} numberOfLines={2}>{title}</Text>
          {gone ? (
            <Text style={[styles.stripLine, { color: P.sub }]}>{tr('shared.chat.card.gone')}</Text>
          ) : line ? (
            <Text style={[styles.stripLine, { color: P.sub }]} numberOfLines={1}>{line}</Text>
          ) : null}
        </View>
        {onPress && !gone ? <Ionicons name="chevron-forward" size={14} color={P.sub} /> : null}
      </TouchableOpacity>
      {note ? (
        <Text selectable style={[styles.cardNote, { color: P.text, borderTopColor: P.border }]}>{note}</Text>
      ) : null}
      {hearted ? <HeartBadge mine={mine} /> : null}
    </TouchableOpacity>
  );
}

// ── A card waiting above the message box ────────────────────────────────────

/** The booking or service picked from "+", waiting to go with the next
 *  message. The ✕ takes it off without sending anything. */
export function AttachedCardChip({
  kind,
  title,
  line,
  onRemove,
}: {
  kind: ChatCardKind;
  title: string;
  line: string;
  onRemove: () => void;
}) {
  useTranslation();
  const { palette: P } = useTheme();
  return (
    <View style={[styles.attached, { backgroundColor: P.bg, borderTopColor: P.border }]}>
      <View style={[styles.attachedBar, { backgroundColor: P.accent }]} />
      <View style={[styles.cardIcon, { backgroundColor: P.accent + '22' }]}>
        <Ionicons name={kind === 'service' ? 'sparkles-outline' : 'calendar-outline'} size={16} color={P.accentText} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.kicker, { color: P.sub }]}>
          {kind === 'service' ? tr('shared.chat.card.service') : tr('shared.chat.card.booking')}
        </Text>
        <Text style={[styles.cardTitle, { color: P.text }]} numberOfLines={1}>{title}</Text>
        {line ? <Text style={[styles.stripLine, { color: P.sub }]} numberOfLines={1}>{line}</Text> : null}
      </View>
      <TouchableOpacity
        onPress={onRemove}
        activeOpacity={0.75}
        hitSlop={10}
        accessibilityRole="button"
        accessibilityLabel={tr('shared.chat.attach.remove')}
      >
        <Ionicons name="close-circle" size={22} color={P.sub} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  stripMain: { flex: 1, gap: 2 },
  kicker: { fontSize: 11, fontWeight: '600', letterSpacing: 0.3 },
  stripTitle: { fontSize: 15, fontWeight: '600' },
  stripLine: { fontSize: 13 },
  noteRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 },
  note: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: StyleSheet.hairlineWidth, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 3 },
  noteText: { fontSize: 12, fontWeight: '500' },
  infoRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, paddingVertical: 9, borderBottomWidth: StyleSheet.hairlineWidth },
  infoRowText: { flex: 1, fontSize: 13, fontWeight: '600' },
  sheetTitle: { fontSize: 18, fontWeight: '700', marginBottom: 4 },
  sheetSub: { fontSize: 13, marginBottom: 10 },
  sheetScroll: { maxHeight: 460 },
  section: { marginTop: 12, gap: 6 },
  sectionHead: { fontSize: 12, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  body: { fontSize: 14, lineHeight: 20 },
  more: { fontSize: 13, fontWeight: '600', marginTop: 4 },
  faq: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 8, gap: 6 },
  faqHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  faqQ: { flex: 1, fontSize: 14, fontWeight: '600' },
  policyRow: { flexDirection: 'row', gap: 10, paddingVertical: 4 },
  policyLabel: { fontSize: 14, fontWeight: '600' },
  answerActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  answerBtn: { flex: 1, borderWidth: 1, borderRadius: 14, paddingVertical: 12, alignItems: 'center' },
  answerBtnText: { fontSize: 15, fontWeight: '600' },
  card: { maxWidth: '80%', borderWidth: 1, borderRadius: 18, padding: 12 },
  cardRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  cardNote: { fontSize: 15, lineHeight: 21, marginTop: 10, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth },
  attached: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 8, borderTopWidth: StyleSheet.hairlineWidth },
  attachedBar: { width: 3, alignSelf: 'stretch', borderRadius: 2 },
  cardIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  cardTitle: { fontSize: 15, fontWeight: '600' },
});
