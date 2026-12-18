import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  FlatList,
  ScrollView,
  TextInput,
  TouchableOpacity,
  Platform,
  StyleSheet,
  ActivityIndicator,
  Keyboard,
} from 'react-native';
import type { ViewInstance } from 'react-native';
import { SafeAreaView } from '../../components/SafeArea';
import { Ionicons } from '@expo/vector-icons';
import { NativeStackScreenProps } from '@react-navigation/native-stack';
import { ProviderHomeStackParamList } from '../../navigation/types';
import { useTheme } from '../../contexts/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FLOATING_TAB_BAR_CLEARANCE } from '../../components/IslandPillTabBar';
import { useStackHidesTabBar } from '../../navigation/tabBarVisibility';
import { KeyboardDismissView } from '../../components/KeyboardDismissView';
import { useAppDialog } from '../../components/AppDialog';
import { FloatingActionSheet } from '../../components/FloatingSheet';
import { ReportSheet } from '../../features/safety/ReportSheet';
import { composerBottomGap } from '../../features/messaging/composerGap';
import { useAuth } from '../../contexts/AuthContext';
import {
  markConversationReadByProvider,
  getConversationMessages,
  getMyProviderMessageTemplates,
  sendProviderMessage,
  updateConversationLastMessage,
  DbProviderMessage,
  subscribeToConversationMessages,
  getMyBookingsWithClient,
  getMyProviderServices,
  getMyProviderProfile,
  getIntakeFormsByBooking,
  type ChatBooking,
} from '../../services/databaseService';
import { nextChatBooking, servicePriceLine } from '../../features/messaging/chatContext';
import { resolveDepositMode } from '../../utils/depositPolicy';
import { AttachedCardChip, ChatBookingStrip, ChatCardBubble } from '../../features/messaging/ChatContextViews';
import { cardLineOf, isCardMessage, useChatCards, useChatShare, type ShareableService } from '../../features/messaging/useChatCards';
import { useLatestMessageAboveKeyboard } from '../../features/messaging/useLatestMessageAboveKeyboard';
import { mergeMessageUpdate, useMessageHeart } from '../../features/messaging/useMessageHeart';
import { HEART_BADGE_CLEARANCE, HeartBadge } from '../../features/messaging/HeartBadge';
import { formatShortDate, formatTime12 } from '../../utils/dateUtils';
import { logger } from '../../utils/logger';
import { toUserMessageAllowingDbGuard } from '../../utils/userFacingError';
import { useChatSafety } from '../../features/safety/useChatSafety';
import { tr } from '../../i18n';
import { trp } from '../../i18n';
import { useTranslation } from '../../i18n';

type Props = NativeStackScreenProps<ProviderHomeStackParamList, 'ProviderConversation'>;

type Message = DbProviderMessage;

export default function ProviderConversationScreen({ navigation, route }: Props) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { conversationId, clientName, clientUserId } = route.params;
  // Use the shared provider palette from the theme context so this screen obeys
  // light/dark mode the same way every other provider surface does, instead of a
  // hand-rolled OL/OD copy that could drift from the canonical palette.
  const { palette: OP } = useTheme();
  const { user } = useAuth();
  const { showToast, showConfirm, showAlert, DialogHost } = useAppDialog();
  const { blockedByMe, openChatMenu, chatMenu, confirmReportMessage, reportSheet, unblock } = useChatSafety({
    conversationId,
    otherName: clientName,
    activeMode: 'provider',
    dialogs: { showConfirm, showAlert },
  });
  const insets = useSafeAreaInsets();
  // Opened from Settings → Inbox or Home → Quick Access → Inbox there is no tab
  // bar to clear, only the home indicator.
  const tabBarHidden = useStackHidesTabBar();

  const [messages, setMessages] = useState<Message[]>([]);
  const heartFailed = useCallback((message: string) => showToast(message, 'error'), [showToast]);
  const heart = useMessageHeart<Message>(setMessages, heartFailed);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const providerUserId = user?.id ?? null;
  const [savedTemplates, setSavedTemplates] = useState<{ label: string; content: string }[]>([]);
  const flatListRef = useRef<FlatList>(null);
  useLatestMessageAboveKeyboard(flatListRef);
  // The custom header sits above the keyboard-aware area. Keyboard events use
  // window coordinates, so measure that area's top instead of assuming the
  // keyboard starts relative to this screen's content.
  const keyboardAreaRef = useRef<ViewInstance>(null);
  const [keyboardAreaTop, setKeyboardAreaTop] = useState(0);
  const measureKeyboardArea = useCallback(() => {
    keyboardAreaRef.current?.measureInWindow((_x, y) => {
      if (Number.isFinite(y)) setKeyboardAreaTop(Math.max(0, Math.round(y)));
    });
  }, []);
  useEffect(
    () => navigation.addListener('transitionEnd', measureKeyboardArea),
    [navigation, measureKeyboardArea],
  );
  // The floating tab bar auto-hides while the keyboard is up (tabBarHideOnKeyboard),
  // so the input row only needs extra bottom clearance to clear the pill while
  // it's resting (keyboard down) — otherwise that clearance just becomes a dead
  // gap above the keyboard.
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const showSub = Keyboard.addListener(showEvt, () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(hideEvt, () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // What the chat already knows about this client: the bookings between you
  // (the next one pinned above the thread, with its patch test and form), and
  // your services and bookings to share as cards. Extras: if a read fails the
  // chat still works as plain messages.
  const [chatBookings, setChatBookings] = useState<ChatBooking[]>([]);
  const [myServices, setMyServices] = useState<ShareableService[]>([]);
  const [isLinkOnly, setIsLinkOnly] = useState(false);
  const [takesDepositInApp, setTakesDepositInApp] = useState(false);
  const [formsWaiting, setFormsWaiting] = useState<boolean | null>(null);
  useEffect(() => {
    if (!clientUserId) return;
    let cancelled = false;
    getMyBookingsWithClient(clientUserId)
      .then((rows) => { if (!cancelled) setChatBookings(rows); })
      .catch((err) => logger.error('[ProviderConversation] bookings load failed:', err));
    return () => { cancelled = true; };
  }, [clientUserId]);
  useEffect(() => {
    getMyProviderServices()
      .then((rows) => setMyServices(rows.map((service) => ({
        id: service.id,
        name: service.name,
        line: servicePriceLine(service.price, service.price_max, service.duration_minutes),
      }))))
      .catch((err) => logger.error('[ProviderConversation] services load failed:', err));
    getMyProviderProfile()
      .then((profile) => {
        const linkOnly = profile?.booking_mode === 'external' && !!profile?.external_booking_url;
        setIsLinkOnly(linkOnly);
        // Same rule as the client's booking sheet: a deposit is taken only
        // through the app's own checkout, with payouts on, under a policy
        // that asks for one.
        const mode = resolveDepositMode(profile?.booking_policies ?? null);
        setTakesDepositInApp(
          !linkOnly && profile?.stripe_payouts_enabled === true && (mode === 'deposit_required' || mode === 'client_choice'),
        );
      })
      .catch((err) => logger.error('[ProviderConversation] profile load failed:', err));
  }, []);
  const nextBooking = useMemo(() => nextChatBooking(chatBookings), [chatBookings]);
  const nextBookingId = nextBooking?.id ?? null;
  useEffect(() => {
    setFormsWaiting(null);
    if (!nextBookingId) return;
    let cancelled = false;
    getIntakeFormsByBooking(nextBookingId)
      .then((forms) => {
        if (cancelled || forms.length === 0) return;
        setFormsWaiting(forms.some((form) => form.status === 'pending'));
      })
      .catch((err) => logger.error('[ProviderConversation] forms load failed:', err));
    return () => { cancelled = true; };
  }, [nextBookingId]);

  const routeNames = navigation.getState()?.routeNames ?? [];
  const canOpenBooking = routeNames.includes('BookingDetail');
  const openBooking = useCallback(
    (bookingId: string) => navigation.navigate('BookingDetail', { bookingId }),
    [navigation],
  );
  const cards = useChatCards(conversationId, messages);
  const onCardSent = useCallback((inserted: DbProviderMessage) => {
    setMessages((prev) => (prev.find((m) => m.id === inserted.id) ? prev : [...prev, inserted]));
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);
  }, []);
  const share = useChatShare({
    conversationId,
    side: 'provider',
    bookings: chatBookings,
    // A link-only provider's services are booked on their own site, so a
    // card that opens them here would lead nowhere.
    services: isLinkOnly ? [] : myServices,
    onSent: onCardSent,
  });
  const attachedCard = share.attached;
  const sendAttachedCard = share.sendAttached;

  useEffect(() => {
    getMyProviderMessageTemplates()
      .then(templates => setSavedTemplates(templates))
      .catch((err) => logger.error('[ProviderConversation] load templates failed:', err));
  }, []);

  // Mark conversation as read by the provider on open
  useEffect(() => {
    if (!conversationId) return;
    markConversationReadByProvider(conversationId).catch((err) =>
      logger.error('[ProviderConversation] mark-read failed:', err),
    );
  }, [conversationId]);

  // Load initial messages
  useEffect(() => {
    if (!conversationId) return;
    setMessages([]);
    setLoading(true);
    getConversationMessages(conversationId)
      .then(data => { setMessages(data as Message[]); setLoading(false); })
      .catch((err) => {
        logger.error('[ProviderConversation] load messages failed:', err);
        setLoading(false);
      });
  }, [conversationId]);

  // Realtime new messages
  useEffect(() => {
    if (!conversationId) return;

    return subscribeToConversationMessages(
      conversationId,
      (row) => {
          const msg = row as Message;
          setMessages(prev => {
            if (prev.find(m => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
          // Reading it live — clear the unread counter the sender just bumped
          if (msg.sender_type === 'user') {
            markConversationReadByProvider(conversationId).catch((err) =>
              logger.error('[ProviderConversation] mark-read (realtime) failed:', err),
            );
          }
          setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);
      },
      // A heart put on or taken off by the client.
      (row) => setMessages(prev => mergeMessageUpdate(prev, row as Message)),
    );
  }, [conversationId]);


  // A booking or service picked from "+" waits above the message box and goes
  // with what's typed as one message. It never goes alone: it's there to say
  // what the message is about, so Send needs words either way.
  const sendMessage = useCallback(async () => {
    const text = inputText.trim();
    if (!text || !conversationId || !providerUserId || sending) return;

    setSending(true);
    setInputText('');
    Keyboard.dismiss();

    if (attachedCard) {
      try {
        await sendAttachedCard(text);
      } catch (err) {
        logger.error('[ProviderConversation] send card failed:', err);
        // Never reached the client: put the text back (the card stays
        // attached) so nothing is lost.
        setInputText(text);
        showToast(toUserMessageAllowingDbGuard(err, tr('shared.chat.share.failed'), 'ProviderConversationScreen.sendCard'), 'error');
      }
      setSending(false);
      return;
    }

    try {
      const inserted: DbProviderMessage = await sendProviderMessage({
        conversationId,
        senderId: providerUserId,
        senderType: 'provider',
        content: text,
      });

      setMessages(prev => {
        if (prev.find(m => m.id === inserted.id)) return prev;
        return [...prev, inserted as Message];
      });
      setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);

      // Non-fatal: the message itself is already delivered; this only updates
      // the inbox preview + the client's unread badge
      updateConversationLastMessage({
        conversationId,
        message: text,
        senderType: 'provider',
      }).catch((err) => logger.error('[ProviderConversation] update last-message failed:', err));
    } catch (err) {
      logger.error('[ProviderConversation] send message failed:', err);
      // Message never reached the client — put the text back so it isn't lost
      setInputText(text);
      showToast(toUserMessageAllowingDbGuard(err, 'Message not sent. Check your connection and try again.', 'ProviderConversationScreen.sendMessage'), 'error');
    }
    setSending(false);
  }, [inputText, attachedCard, conversationId, providerUserId, sending, sendAttachedCard, showToast]);

  // Prompts fill the composer instead of sending automatically, so providers
  // can edit every reply and client details are never copied into canned text.
  const defaultPrompts = [
    { label: tr('providerBusiness.conversation.prompt.confirmAddress'), text: 'Thanks — please confirm the address for your appointment.' },
    { label: tr('providerBusiness.conversation.prompt.bookingDetails'), text: 'Thanks for your message. I’ll check your booking details and come back to you shortly.' },
    { label: tr('providerBusiness.conversation.prompt.availability'), text: 'Thanks for getting in touch. What date and time were you hoping for?' },
    { label: tr('providerBusiness.conversation.prompt.onMyWay'), text: 'On my way now — see you shortly!' },
    { label: tr('providerBusiness.conversation.prompt.runningLate'), text: 'Sorry, I\'m running a little behind — I\'ll be there as soon as I can and will keep you posted.' },
    { label: tr('providerBusiness.conversation.prompt.reschedule'), text: 'Would you like to reschedule? Let me know a few days/times that work for you.' },
    // No number of hours: how far ahead is the provider's own rule, not ours.
    { label: tr('providerBusiness.conversation.prompt.patchTest'), text: 'Quick reminder: this service needs a patch test before your appointment. Let me know when suits you to come in for one.' },
    { label: tr('providerBusiness.conversation.prompt.aftercare'), text: 'Thanks for booking in! I\'ll send over your aftercare notes after the appointment.' },
    { label: tr('providerBusiness.conversation.prompt.priceCheck'), text: 'Thanks for asking — let me confirm the price for you and get right back.' },
    { label: tr('providerBusiness.conversation.prompt.parking'), text: 'Just so you know, here\'s some info on parking/access for your appointment.' },
    { label: tr('providerBusiness.conversation.prompt.mobile'), text: 'I travel to clients for this service — happy to come to you if that\'s easier.' },
    { label: tr('providerBusiness.conversation.prompt.thankYou'), text: 'Thank you so much — really appreciate it!' },
    { label: tr('providerBusiness.conversation.prompt.cantMake'), text: 'Unfortunately I\'m not able to make this one — really sorry for the short notice. Let me help find another time.' },
  ];
  // A deposit is only ever taken by the app's own checkout when the client
  // books, never by sending payment details in a chat (CLAUDE.md, Security).
  // Offered only to a provider whose checkout actually takes one; for anyone
  // else (no deposit, payouts off, link-only) the line would be untrue.
  if (takesDepositInApp) {
    defaultPrompts.push({
      label: tr('providerBusiness.conversation.prompt.deposit'),
      text: 'The deposit is taken here in the app when you book, so there\'s no need to send it another way.',
    });
  }
  const quickPrompts = savedTemplates.length > 0
    ? savedTemplates.map(template => ({ label: template.label, text: template.content }))
    : defaultPrompts;

  // If navigation reuses this screen, prevent even a transient render of a
  // previous client’s messages while the next thread loads.
  const visibleMessages = messages.filter(message => message.conversation_id === conversationId);

  const renderMessage = useCallback(({ item, index }: { item: Message; index: number }) => {
    const isMine = item.sender_type === 'provider';
    const prev = messages[index - 1];
    const showTime =
      !prev ||
      new Date(item.created_at).getTime() - new Date(prev.created_at).getTime() > 5 * 60 * 1000;

    return (
      <View>
        {showTime && (
          <Text style={[styles.timeStamp, { color: OP.sub }]}>
            {formatShortDate(item.created_at)}, {formatTime12(new Date(item.created_at))}
          </Text>
        )}
        <View style={[styles.row, isMine ? styles.rowRight : styles.rowLeft, item.hearted_at ? styles.rowHearted : null]}>
          {isCardMessage(item) && item.ref_id ? (() => {
            const open = item.kind === 'booking' && canOpenBooking ? () => openBooking(item.ref_id!) : undefined;
            const gone = cards[item.id]?.available === false;
            return (
              <ChatCardBubble
                kind={item.kind === 'service' ? 'service' : 'booking'}
                fallbackText={cardLineOf(item)}
                note={item.note}
                details={cards[item.id]}
                mine={isMine}
                side="provider"
                otherName={clientName}
                onPress={open}
                onTap={isMine ? undefined : heart.pressHandlers(item, isMine, gone ? undefined : open).onPress}
                onHeart={isMine ? undefined : () => heart.toggle(item)}
                hearted={!!item.hearted_at}
                onLongPress={isMine ? undefined : () => confirmReportMessage(item.id)}
              />
            );
          })() : (
          <TouchableOpacity
            activeOpacity={0.8}
            disabled={isMine}
            onPress={heart.pressHandlers(item, isMine).onPress}
            onLongPress={() => confirmReportMessage(item.id)}
            accessibilityHint={isMine ? undefined : tr('providerBusiness.ui2.pressAndHoldToReportThis')}
            accessibilityActions={isMine ? undefined : [{ name: 'heart', label: tr('shared.chat.heart.a11y') }]}
            onAccessibilityAction={isMine ? undefined : (e) => { if (e.nativeEvent.actionName === 'heart') heart.toggle(item); }}
            style={[
              styles.bubble,
              isMine
                ? [styles.bubbleUser, { backgroundColor: OP.accent }]
                : [styles.bubbleProvider, { backgroundColor: OP.surface, borderColor: OP.border }],
            ]}
          >
            <Text style={[styles.bubbleText, { color: isMine ? OP.onAccent : OP.text }]}>
              {item.content}
            </Text>
            {item.hearted_at ? <HeartBadge mine={isMine} /> : null}
          </TouchableOpacity>
          )}
        </View>
      </View>
    );
  }, [messages, OP, confirmReportMessage, cards, clientName, canOpenBooking, openBooking, heart]);

  // The custom header is inside this root; its height is already in the
  // avoiding view's measured y position. Adding it again doubles the gap.

  if (loading) {
    return (
      <View style={[styles.fill, { backgroundColor: OP.bg }]}>
        <SafeAreaView edges={['top']} style={{ backgroundColor: OP.bg }}>
          <View style={[styles.header, { borderBottomColor: OP.border }]}>
            <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.iconBtn, { backgroundColor: OP.surface }]}>
              <Ionicons name="chevron-back" size={20} color={OP.text} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: OP.text }]}>{clientName}</Text>
            <View style={styles.iconBtn} />
          </View>
        </SafeAreaView>
        <View style={[styles.center, { flex: 1 }]}>
          <ActivityIndicator color={OP.accent} />
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.fill, { backgroundColor: OP.bg }]}>
      {/* Custom header */}
      <SafeAreaView edges={['top']} style={{ backgroundColor: OP.bg }}>
        <View style={[styles.header, { borderBottomColor: OP.border }]}>
          <TouchableOpacity onPress={() => navigation.goBack()} style={[styles.iconBtn, { backgroundColor: OP.surface }]}>
            <Ionicons name="chevron-back" size={20} color={OP.text} />
          </TouchableOpacity>
          <Text style={[styles.headerTitle, { color: OP.text }]} numberOfLines={1}>{clientName}</Text>
          <TouchableOpacity
            onPress={openChatMenu}
            style={[styles.iconBtn, { backgroundColor: OP.surface }]}
            activeOpacity={0.7}
            accessibilityLabel={tr('providerBusiness.ui2.reportOrBlock')}
          >
            <Ionicons name="ellipsis-horizontal" size={18} color={OP.text} />
          </TouchableOpacity>
        </View>
      </SafeAreaView>

      <View ref={keyboardAreaRef} style={{ flex: 1 }} onLayout={measureKeyboardArea}>
      <KeyboardDismissView style={{ flex: 1 }} extraOffset={keyboardAreaTop}>
        {nextBooking ? (
          <ChatBookingStrip
            booking={nextBooking}
            side="provider"
            otherName={clientName}
            formsWaiting={formsWaiting}
            onPress={canOpenBooking ? () => openBooking(nextBooking.id) : undefined}
          />
        ) : null}
        <FlatList
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
          ref={flatListRef}
          data={visibleMessages}
          keyExtractor={item => item.id}
          renderItem={renderMessage}
          contentContainerStyle={[styles.listContent, visibleMessages.length === 0 && { flex: 1 }]}
          onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: false })}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Text style={[styles.emptyTitle, { color: OP.accent }]}>{clientName}</Text>
              <Text style={[styles.emptyBody, { color: OP.sub }]}>{tr('providerBusiness.conversation.empty')}</Text>
            </View>
          }
        />

        {blockedByMe ? (
          <View style={[styles.blockedRow, {
            backgroundColor: OP.bg,
            borderTopColor: OP.border,
            paddingBottom: tabBarHidden ? Math.max(insets.bottom, 12) : FLOATING_TAB_BAR_CLEARANCE,
          }]}>
            <Text style={[styles.blockedText, { color: OP.sub }]}>
              {tr('providerBusiness.ui.blocked', { name: clientName })}
            </Text>
            <TouchableOpacity onPress={unblock} activeOpacity={0.75} style={[styles.blockedBtn, { borderColor: OP.border }]}>
              <Text style={[styles.blockedBtnText, { color: OP.accent }]}>{tr('providerBusiness.ui2.unblock')}</Text>
            </TouchableOpacity>
          </View>
        ) : (
        <>
        <View style={[styles.quickPromptRow, { borderTopColor: OP.border, backgroundColor: OP.bg }]}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.quickPromptScrollContent}
          >
            {quickPrompts.map(prompt => (
              <TouchableOpacity
                key={prompt.label}
                style={[styles.quickPrompt, { backgroundColor: OP.surface, borderColor: OP.border }]}
                onPress={() => setInputText(prompt.text)}
                activeOpacity={0.75}
              >
                <Text style={[styles.quickPromptText, { color: OP.accent }]}>{prompt.label}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {attachedCard ? (
          <AttachedCardChip
            kind={attachedCard.kind}
            title={attachedCard.title}
            line={attachedCard.line}
            onRemove={share.detach}
          />
        ) : null}

        {/* Input bar — clears the home indicator, and (while resting, keyboard
            down) the floating pill tab bar that overlays this screen */}
        <View style={[styles.inputRow, {
          backgroundColor: OP.bg,
          borderTopColor: OP.border,
          paddingBottom: composerBottomGap({
            bottomInset: insets.bottom,
            keyboardVisible,
            tabBarHidden,
            tabBarClearance: FLOATING_TAB_BAR_CLEARANCE,
          }),
        }]}>
          <TouchableOpacity
            style={[styles.shareBtn, { borderColor: OP.border }]}
            onPress={share.open}
            activeOpacity={0.75}
            accessibilityLabel={tr('shared.chat.share.a11y')}
          >
            <Ionicons name="add" size={20} color={OP.accent} />
          </TouchableOpacity>
          <TextInput
            style={[styles.input, { backgroundColor: OP.surface, color: OP.text, borderColor: OP.border }]}
            value={inputText}
            onChangeText={setInputText}
            placeholder={attachedCard ? tr('shared.chat.attach.placeholder') : tr('providerBusiness.conversation.placeholder')}
            placeholderTextColor={OP.sub}
            multiline
            maxLength={1000}
            returnKeyType="default"
          />
          <TouchableOpacity
            style={[styles.sendBtn, { backgroundColor: OP.accent, opacity: (!inputText.trim() || sending) ? 0.4 : 1 }]}
            onPress={sendMessage}
            disabled={!inputText.trim() || sending}
            activeOpacity={0.75}
          >
            {sending ? (
              <ActivityIndicator size="small" color={OP.onAccent} />
            ) : (
              <Ionicons name="arrow-up" size={20} color={OP.onAccent} />
            )}
          </TouchableOpacity>
        </View>
        </>
        )}
      </KeyboardDismissView>
      </View>
      <FloatingActionSheet {...chatMenu} />
      <ReportSheet {...reportSheet} />
      <FloatingActionSheet {...share.sheet} />
      <DialogHost />
    </View>
  );
}

const styles = StyleSheet.create({
  blockedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  blockedText: { flex: 1, fontSize: 13, lineHeight: 18 },
  blockedBtn: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
  blockedBtnText: { fontSize: 13, fontWeight: '600' },
  fill: { flex: 1 },
  shareBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    paddingHorizontal: 14,
    gap: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: {
    flex: 1,
    fontFamily: 'BakbakOne-Regular',
    fontSize: 16,
    textAlign: 'center',
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: { padding: 16, paddingBottom: 8 },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 80,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 20,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyBody: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 14,
    textAlign: 'center',
    opacity: 0.7,
  },
  timeStamp: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 10,
    textAlign: 'center',
    marginVertical: 10,
    opacity: 0.6,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  row: { flexDirection: 'row', marginBottom: 6 },
  rowHearted: { marginBottom: 6 + HEART_BADGE_CLEARANCE },
  rowRight: { justifyContent: 'flex-end' },
  rowLeft: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '76%', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 10 },
  bubbleUser: { borderBottomRightRadius: 4 },
  bubbleProvider: { borderBottomLeftRadius: 4, borderWidth: StyleSheet.hairlineWidth },
  bubbleText: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '700', fontSize: 15, lineHeight: 21 },
  quickPromptRow: { paddingTop: 16, paddingBottom: 14, borderTopWidth: StyleSheet.hairlineWidth },
  quickPromptScrollContent: { flexDirection: 'row', gap: 10, paddingHorizontal: 14 },
  quickPrompt: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 11 },
  quickPromptText: { fontFamily: 'Jura-VariableFont_wght', fontSize: 12, fontWeight: '700' },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: 12,
    gap: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 22,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 14,
    maxHeight: 120,
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendIcon: { color: '#fff', fontSize: 20, fontWeight: '700' },
});
