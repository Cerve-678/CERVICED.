import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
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
  Modal,
  Alert,
} from "react-native";
import type { ViewInstance } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { HomeStackParamList } from "../../navigation/types";
import { useTheme } from "../../contexts/ThemeContext";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FLOATING_TAB_BAR_CLEARANCE } from "../../components/IslandPillTabBar";
import { useStackHidesTabBar } from "../../navigation/tabBarVisibility";
import { KeyboardDismissView } from "../../components/KeyboardDismissView";
import { ThemedBackground } from "../../components/ThemedBackground";
import { useAuth } from "../../contexts/AuthContext";
import {
  getOrCreateConversation,
  markConversationReadByUser,
  getConversationMessages,
  sendProviderMessage,
  updateConversationLastMessage,
  DbProviderMessage,
  subscribeToConversationMessages,
  getProviderBySlug,
  getMyBookingsWithProvider,
  type ChatBooking,
} from "../../services/databaseService";
import { mapProviderProfileData } from "../../features/providers/profileMapper";
import type { ProviderProfileData } from "../../features/providers/profileTypes";
import { buildPolicyDisplayRows, type PolicyDisplayData } from "../../utils/policyDisplay";
import {
  chatAnswersFor,
  hasChatInfo,
  nextChatBooking,
  servicePriceLine,
  type AnswerableChip,
  type ChatAnswer,
} from "../../features/messaging/chatContext";
import {
  ChatAnswerSheet,
  ChatBookingStrip,
  AttachedCardChip,
  ChatCardBubble,
  ChatInfoRow,
  ProviderInfoSheet,
} from "../../features/messaging/ChatContextViews";
import { cardLineOf, isCardMessage, useChatCards, useChatShare, type ShareableService } from "../../features/messaging/useChatCards";
import { useLatestMessageAboveKeyboard } from "../../features/messaging/useLatestMessageAboveKeyboard";
import { useAddressShare } from "../../features/messaging/useAddressShare";
import { mergeMessageUpdate, useMessageHeart } from "../../features/messaging/useMessageHeart";
import { HEART_BADGE_CLEARANCE, HeartBadge } from "../../features/messaging/HeartBadge";
import { formatShortDate, formatTime12 } from "../../utils/dateUtils";
import { logger } from "../../utils/logger";
import { toUserMessageAllowingDbGuard } from "../../utils/userFacingError";
import { useAppDialog } from "../../components/AppDialog";
import { FloatingActionSheet } from "../../components/FloatingSheet";
import { ReportSheet } from "../../features/safety/ReportSheet";
import { composerBottomGap } from "../../features/messaging/composerGap";
import { useChatSafety } from "../../features/safety/useChatSafety";
import { readableSheet } from '../../constants/readableWidth';
import { useTranslation, tr } from "../../i18n";

type Props = NativeStackScreenProps<HomeStackParamList, "ProviderChat">;

type Message = DbProviderMessage;

interface Prompt {
  label: string;
  text: string;
  /** Set when the provider may already have answered this in their own words. */
  answers?: AnswerableChip;
}

export default function ProviderChatScreen({ navigation, route }: Props) {
  const { providerDbId, providerName, promptMode = "conversation" } = route.params;
  const { palette: OP } = useTheme();
  const insets = useSafeAreaInsets();
  // Opened from the Profile tab there is no tab bar to clear, only the home indicator.
  const tabBarHidden = useStackHidesTabBar();
  const { user } = useAuth();
  const { t } = useTranslation();

  const [messages, setMessages] = useState<Message[]>([]);
  // The conversation is stored with the provider it was opened for, and only
  // counts while that provider is the one on screen. When this screen is
  // reused for another provider, a slow open for the previous one can't
  // attach this chat (its messages, Send, Send my address, cards) to their
  // conversation.
  const [conversation, setConversation] = useState<{ providerId: string; id: string } | null>(null);
  const conversationId =
    conversation !== null && conversation.providerId === providerDbId ? conversation.id : null;
  // Set when the thread genuinely cannot be opened, so the screen says why
  // instead of showing an empty conversation that silently swallows sends.
  const [conversationError, setConversationError] = useState<string | null>(null);
  const [inputText, setInputText] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const { showConfirm, showAlert, showToast, DialogHost } = useAppDialog();
  const heartFailed = useCallback((message: string) => showToast(message, "error"), [showToast]);
  const heart = useMessageHeart<Message>(setMessages, heartFailed);
  const { blockedByMe, openChatMenu, chatMenu, confirmReportMessage, reportSheet, unblock } = useChatSafety({
    conversationId,
    otherName: providerName,
    activeMode: "client",
    dialogs: { showConfirm, showAlert },
  });
  const userId = user?.id ?? null;
  const flatListRef = useRef<FlatList>(null);
  useLatestMessageAboveKeyboard(flatListRef);

  // The floating tab bar auto-hides while the keyboard is up (tabBarHideOnKeyboard),
  // so the input row only needs extra bottom clearance to clear the pill while
  // it's resting (keyboard down) — otherwise that clearance just becomes a dead
  // gap above the keyboard.
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showEvt =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvt, () =>
      setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener(hideEvt, () =>
      setKeyboardVisible(false),
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Keyboard events report where the keyboard starts in WINDOW coordinates,
  // but KeyboardAvoidingView only knows its own frame relative to its parent —
  // and here that parent starts below the stack header (opaque in most tabs,
  // transparent in the Cart tab). Without this offset the composer was lifted
  // by the keyboard's height MINUS the header's, which left the message box
  // under the keyboard. Measure where the area really sits rather than
  // assuming a header height, so it holds in every stack that opens this.
  const keyboardAreaRef = useRef<ViewInstance>(null);
  const [keyboardAreaTop, setKeyboardAreaTop] = useState(0);
  const measureKeyboardArea = useCallback(() => {
    keyboardAreaRef.current?.measureInWindow((_x, y) => {
      if (Number.isFinite(y)) setKeyboardAreaTop(Math.max(0, Math.round(y)));
    });
  }, []);
  // onLayout can fire mid push-animation; measure again once it has settled.
  useEffect(
    () => navigation.addListener("transitionEnd", measureKeyboardArea),
    [navigation, measureKeyboardArea],
  );


  // What the chat already knows: the provider's own words (FAQs, Key
  // Information, Aftercare, Custom sections, policy) from the same cached
  // profile read their page uses, and the bookings between the two of them.
  // Both are extras: if either fails, the chat still works as plain messages.
  const [providerPage, setProviderPage] = useState<ProviderProfileData | null>(null);
  const [chatBookings, setChatBookings] = useState<ChatBooking[]>([]);
  useEffect(() => {
    if (!providerDbId) return;
    let cancelled = false;
    setProviderPage(null);
    setChatBookings([]);
    getProviderBySlug(providerDbId)
      .then((row) => { if (!cancelled && row) setProviderPage(mapProviderProfileData(row)); })
      .catch((err) => logger.error('[ProviderChat] provider page load failed:', err));
    getMyBookingsWithProvider(providerDbId)
      .then((rows) => { if (!cancelled) setChatBookings(rows); })
      .catch((err) => logger.error('[ProviderChat] bookings load failed:', err));
    return () => { cancelled = true; };
  }, [providerDbId]);

  const nextBooking = useMemo(() => nextChatBooking(chatBookings), [chatBookings]);
  const ownSections = useMemo(() => providerPage?.ownSections ?? {}, [providerPage]);
  // The policy the client agreed to when they booked, when there is a booking
  // to come (#1097); otherwise the policy on the provider's page today. The
  // same rows their page and the booking page draw.
  // Only with consent on record: a few old rows carry a snapshot with no
  // policy_accepted_at, and a snapshot alone is not "you agreed to".
  const snapshot = nextBooking?.policy_snapshot ?? null;
  const agreedPolicy =
    nextBooking?.policy_accepted_at && snapshot && Object.keys(snapshot).length > 0 ? snapshot : null;
  const policyRows = useMemo(() => {
    if (agreedPolicy) return buildPolicyDisplayRows(agreedPolicy as PolicyDisplayData);
    if (!providerPage) return [];
    return buildPolicyDisplayRows(providerPage.bookingPolicies, providerPage.cancellationNoticeHours, {
      linkOnly: providerPage.isLinkOnly,
    });
  }, [agreedPolicy, providerPage]);
  const showInfo = hasChatInfo(ownSections, policyRows);
  const [infoOpen, setInfoOpen] = useState(false);
  const [answerFor, setAnswerFor] = useState<{ answers: ChatAnswer[]; text: string } | null>(null);

  const shareableServices = useMemo((): ShareableService[] => {
    if (!providerPage || providerPage.isLinkOnly) return [];
    const seen = new Set<string>();
    const list: ShareableService[] = [];
    for (const service of Object.values(providerPage.categories).flat()) {
      if (seen.has(service.dbId)) continue;
      seen.add(service.dbId);
      list.push({ id: service.dbId, name: service.name, line: servicePriceLine(service.price, null, null) });
    }
    return list;
  }, [providerPage]);

  // Get or create conversation
  useEffect(() => {
    if (!userId || !providerDbId) return;
    let cancelled = false;

    async function initConversation() {
      setLoading(true);
      setConversation(null);
      setConversationError(null);
      setMessages([]);
      try {
        const id = await getOrCreateConversation(providerDbId, userId!);
        if (cancelled) return;
        setConversation({ providerId: providerDbId, id });
      } catch (err) {
        if (cancelled) return;
        logger.error('[ProviderChat] failed to get/create conversation:', err);
        // The RPC raises self_conversation_not_allowed when a provider opens
        // a thread with their own profile. Never let a raw Postgres message
        // reach the client — name the two cases plainly instead.
        const raw = err instanceof Error ? err.message : String(err);
        setConversationError(
          raw.includes('self_conversation_not_allowed')
            ? tr('clientAccount.chat.selfConversation')
            : tr('clientAccount.chat.openFailed'),
        );
      }
      setLoading(false);
    }

    initConversation();
    return () => { cancelled = true; };
  }, [userId, providerDbId]);

  // Mark conversation as read by the user on open (mirrors provider side)
  useEffect(() => {
    if (!conversationId) return;
    markConversationReadByUser(conversationId).catch((err) =>
      logger.error('[ProviderChat] mark-read failed:', err),
    );
  }, [conversationId]);

  // Load initial messages
  useEffect(() => {
    if (!conversationId) return;
    getConversationMessages(conversationId)
      .then((data) => {
        setMessages(data as Message[]);
      })
      .catch((err) => logger.error('[ProviderChat] load messages failed:', err));
  }, [conversationId]);

  // Realtime new messages
  useEffect(() => {
    if (!conversationId) return;

    return subscribeToConversationMessages(
      conversationId,
      (row) => {
          const msg = row as Message;
          setMessages((prev) => {
            if (prev.find((m) => m.id === msg.id)) return prev;
            return [...prev, msg];
          });
          // Reading it live — clear the unread counter the sender just bumped
          if (msg.sender_type === "provider") {
            markConversationReadByUser(conversationId).catch((err) =>
              logger.error('[ProviderChat] mark-read (realtime) failed:', err),
            );
          }
          setTimeout(
            () => flatListRef.current?.scrollToEnd({ animated: true }),
            80,
          );
      },
      // A heart put on or taken off by the provider.
      (row) => setMessages((prev) => mergeMessageUpdate(prev, row as Message)),
    );
  }, [conversationId]);

  // Set header
  useEffect(() => {
    navigation.setOptions({
      title: providerName,
      headerShown: true,
      headerBackTitle: t('common.back'),
      headerRight: () => (
        <TouchableOpacity
          onPress={openChatMenu}
          activeOpacity={0.7}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          accessibilityLabel={tr('clientAccount.chat.reportBlockA11y', { name: providerName })}
        >
          <Ionicons name="ellipsis-horizontal" size={20} color={OP.text} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, providerName, openChatMenu, OP.text, t]);

  const postMessage = useCallback(
    async (text: string) => {
      if (!text || !conversationId || !userId) return;

      const inserted: DbProviderMessage = await sendProviderMessage({
        conversationId,
        senderId: userId,
        senderType: "user",
        content: text,
      });

      setMessages((prev) => {
        if (prev.find((m) => m.id === inserted.id)) return prev;
        return [...prev, inserted as Message];
      });
      setTimeout(
        () => flatListRef.current?.scrollToEnd({ animated: true }),
        80,
      );

      await updateConversationLastMessage({
        conversationId,
        message: text,
        senderType: "user",
      });
    },
    [conversationId, userId],
  );

  // "Send my address" for a mobile provider. Tied to the provider it was
  // opened for, so it never follows into another provider's chat when this
  // screen is reused for them.
  const onAddressSendFailed = useCallback(
    () => Alert.alert(t('clientAccount.chat.addressNotSent'), t('clientAccount.chat.checkConnection')),
    [t],
  );
  const addressShare = useAddressShare({
    providerId: providerDbId,
    postMessage,
    onSendFailed: onAddressSendFailed,
  });
  const closeAddressShare = addressShare.close;
  // A screen pushed on top doesn't hide a native Modal: close the sheet when
  // this chat stops being the one on screen.
  useEffect(
    () => navigation.addListener("blur", closeAddressShare),
    [navigation, closeAddressShare],
  );


  // Prompts go into the composer rather than sending immediately, so the
  // client can review or edit every message. Get In Touch opens with booking
  // queries; an existing conversation opens with the everyday messages a
  // client actually needs around an appointment. Address details never appear
  // in a template; they use the booking-scoped address flow instead.
  const isMobileProvider = addressShare.isMobileProvider;

  const enquiryPrompts: Prompt[] = [
    {
      label: t('clientAccount.chat.prompt.serviceQuestion'),
      text: t('clientAccount.chat.promptText.serviceQuestion', { name: providerName }),
    },
    {
      label: t('clientAccount.chat.prompt.pricePackages'),
      text: t('clientAccount.chat.promptText.pricePackages', { name: providerName }),
      answers: 'pricePackages',
    },
    {
      label: t('clientAccount.chat.prompt.availability'),
      text: t('clientAccount.chat.promptText.availability', { name: providerName }),
    },
    {
      label: t('clientAccount.chat.prompt.beforeBook'),
      text: t('clientAccount.chat.promptText.beforeBook', { name: providerName }),
      answers: 'beforeBook',
    },
    {
      label: t('clientAccount.chat.prompt.patchTest'),
      text: t('clientAccount.chat.promptText.patchTest', { name: providerName }),
      answers: 'patchTest',
    },
    {
      label: isMobileProvider ? t('clientAccount.chat.prompt.travelArea') : t('clientAccount.chat.prompt.locationAccess'),
      text: isMobileProvider
        ? t('clientAccount.chat.promptText.travelArea', { name: providerName })
        : t('clientAccount.chat.promptText.locationAccess', { name: providerName }),
      answers: isMobileProvider ? 'travelArea' : 'locationAccess',
    },
    {
      label: t('clientAccount.chat.prompt.suitable'),
      text: t('clientAccount.chat.promptText.suitable', { name: providerName }),
    },
    {
      label: t('clientAccount.chat.prompt.general'),
      text: t('clientAccount.chat.promptText.general', { name: providerName }),
    },
  ];

  const conversationPrompts: Prompt[] = [
    {
      label: t('clientAccount.chat.prompt.hello'),
      text: t('clientAccount.chat.promptText.hello', { name: providerName }),
    },
    {
      label: t('clientAccount.chat.prompt.bookingDetails'),
      text: t('clientAccount.chat.promptText.bookingDetails', { name: providerName }),
    },
    {
      label: t('clientAccount.chat.prompt.reschedule'),
      text: t('clientAccount.chat.promptText.reschedule', { name: providerName }),
      answers: 'reschedule',
    },
    {
      label: t('clientAccount.chat.prompt.runningLate'),
      text: t('clientAccount.chat.promptText.runningLate', { name: providerName }),
    },
    {
      label: t('clientAccount.chat.prompt.arrived'),
      text: t('clientAccount.chat.promptText.arrived', { name: providerName }),
    },
    {
      label: isMobileProvider ? t('clientAccount.chat.prompt.addressAccess') : t('clientAccount.chat.prompt.locationAccess'),
      text: isMobileProvider
        ? t('clientAccount.chat.promptText.addressAccess', { name: providerName })
        : t('clientAccount.chat.promptText.locationAccessBooking', { name: providerName }),
      answers: isMobileProvider ? 'addressAccess' : 'locationAccess',
    },
    {
      label: t('clientAccount.chat.prompt.payment'),
      text: t('clientAccount.chat.promptText.payment', { name: providerName }),
      answers: 'payment',
    },
    {
      label: t('clientAccount.chat.prompt.cancelBooking'),
      text: t('clientAccount.chat.promptText.cancelBooking', { name: providerName }),
      answers: 'cancelBooking',
    },
    {
      label: t('clientAccount.chat.prompt.aftercare'),
      text: t('clientAccount.chat.promptText.aftercare', { name: providerName }),
      answers: 'aftercare',
    },
    {
      label: t('clientAccount.chat.prompt.thankYou'),
      text: t('clientAccount.chat.promptText.thankYou', { name: providerName }),
    },
  ];

  const quickPrompts = promptMode === "enquiry" ? enquiryPrompts : conversationPrompts;

  // A chip the provider has already answered shows their answer first; the
  // client can still ask. Otherwise it drafts the message as before.
  const onPromptPress = (prompt: Prompt) => {
    const answers = prompt.answers ? chatAnswersFor(prompt.answers, ownSections, policyRows) : [];
    if (answers.length > 0) setAnswerFor({ answers, text: prompt.text });
    else setInputText(prompt.text);
  };

  const routeNames = navigation.getState()?.routeNames ?? [];
  const canOpenBooking = routeNames.includes("BookingDetail");
  const openBooking = useCallback(
    (bookingId: string) => navigation.navigate("BookingDetail", { bookingId }),
    [navigation],
  );
  const openService = useCallback(
    (serviceId: string) => navigation.navigate("ProviderProfile", { providerId: providerDbId, openServiceId: serviceId }),
    [navigation, providerDbId],
  );

  const cards = useChatCards(conversationId, messages);
  const onCardSent = useCallback((inserted: DbProviderMessage) => {
    setMessages((prev) => (prev.find((m) => m.id === inserted.id) ? prev : [...prev, inserted]));
    setTimeout(() => flatListRef.current?.scrollToEnd({ animated: true }), 80);
  }, []);
  const share = useChatShare({
    conversationId,
    side: "client",
    bookings: chatBookings,
    services: shareableServices,
    onSent: onCardSent,
  });
  const attachedCard = share.attached;
  const sendAttachedCard = share.sendAttached;

  // A booking or service picked from "+" waits above the message box and goes
  // with what's typed as one message. It never goes alone: it's there to say
  // what the message is about, so Send needs words either way.
  const sendMessage = useCallback(async () => {
    const text = inputText.trim();
    if (!text || !conversationId || !userId || sending) return;

    setSending(true);
    setInputText("");
    Keyboard.dismiss();

    try {
      if (attachedCard) await sendAttachedCard(text);
      else await postMessage(text);
    } catch (err) {
      logger.error('[ProviderChat] send message failed:', err);
      // Never reached the provider: put the text back (the card stays
      // attached) so nothing is lost.
      setInputText(text);
      Alert.alert(
        t('clientAccount.chat.messageNotSent'),
        toUserMessageAllowingDbGuard(
          err,
          attachedCard ? tr('shared.chat.share.failed') : "Check your connection and try again.",
          "ProviderChatScreen.sendMessage",
        ),
      );
    }
    setSending(false);
  }, [inputText, attachedCard, conversationId, userId, sending, sendAttachedCard, postMessage, t]);

  // A navigator can reuse this component for another provider. Never render a
  // stale thread while the next conversation is being resolved.
  const visibleMessages = messages.filter(
    (message) => message.conversation_id === conversationId,
  );


  const renderMessage = useCallback(
    ({ item, index }: { item: Message; index: number }) => {
      const isUser = item.sender_type === "user";
      const prev = messages[index - 1];
      const showTime =
        !prev ||
        new Date(item.created_at).getTime() -
          new Date(prev.created_at).getTime() >
          5 * 60 * 1000;

      return (
        <View>
          {showTime && (
            <Text style={[styles.timeStamp, { color: OP.sub }]}>
              {formatShortDate(item.created_at)},{" "}
              {formatTime12(new Date(item.created_at))}
            </Text>
          )}
          <View style={[styles.row, isUser ? styles.rowRight : styles.rowLeft, item.hearted_at ? styles.rowHearted : null]}>
            {isCardMessage(item) && item.ref_id ? (() => {
              const open = item.kind === "service"
                ? () => openService(item.ref_id!)
                : canOpenBooking ? () => openBooking(item.ref_id!) : undefined;
              const gone = cards[item.id]?.available === false;
              return (
                <ChatCardBubble
                  kind={item.kind === "service" ? "service" : "booking"}
                  fallbackText={cardLineOf(item)}
                  note={item.note}
                  details={cards[item.id]}
                  mine={isUser}
                  side="client"
                  otherName={providerName}
                  onPress={open}
                  onTap={isUser ? undefined : heart.pressHandlers(item, isUser, gone ? undefined : open).onPress}
                  onHeart={isUser ? undefined : () => heart.toggle(item)}
                  hearted={!!item.hearted_at}
                  onLongPress={isUser ? undefined : () => confirmReportMessage(item.id)}
                />
              );
            })() : (
            <TouchableOpacity
              activeOpacity={0.8}
              disabled={isUser}
              onPress={heart.pressHandlers(item, isUser).onPress}
              onLongPress={() => confirmReportMessage(item.id)}
              accessibilityHint={isUser ? undefined : tr('clientAccount.chat.reportHint')}
              accessibilityActions={isUser ? undefined : [{ name: "heart", label: tr("shared.chat.heart.a11y") }]}
              onAccessibilityAction={isUser ? undefined : (e) => { if (e.nativeEvent.actionName === "heart") heart.toggle(item); }}
              style={[
                styles.bubble,
                isUser
                  ? [styles.bubbleUser, { backgroundColor: OP.accent }]
                  : [
                      styles.bubbleProvider,
                      { backgroundColor: OP.surface, borderColor: OP.border },
                    ],
              ]}
            >
              <Text
                style={[
                  styles.bubbleText,
                  { color: isUser ? OP.onAccent : OP.text },
                ]}
              >
                {item.content}
              </Text>
              {item.hearted_at ? <HeartBadge mine={isUser} /> : null}
            </TouchableOpacity>
            )}
          </View>
        </View>
      );
    },
    [messages, OP, confirmReportMessage, cards, providerName, openService, openBooking, canOpenBooking, heart],
  );

  if (loading) {
    return (
      <ThemedBackground style={styles.center}>
        <ActivityIndicator color={OP.accent} />
      </ThemedBackground>
    );
  }

  return (
    <ThemedBackground style={{ flex: 1 }}>
      <View
        ref={keyboardAreaRef}
        style={{ flex: 1 }}
        onLayout={measureKeyboardArea}
      >
        <KeyboardDismissView style={{ flex: 1 }} extraOffset={keyboardAreaTop}>
          {nextBooking ? (
            <ChatBookingStrip
              booking={nextBooking}
              side="client"
              otherName={providerName}
              onPress={canOpenBooking ? () => openBooking(nextBooking.id) : undefined}
            />
          ) : null}
          {showInfo ? <ChatInfoRow providerName={providerName} onPress={() => setInfoOpen(true)} /> : null}
          <FlatList
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            onLayout={() => flatListRef.current?.scrollToEnd({ animated: false })}
            ref={flatListRef}
            data={visibleMessages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessage}
            contentContainerStyle={[
              styles.listContent,
              visibleMessages.length === 0 && { flex: 1 },
            ]}
            onContentSizeChange={() =>
              flatListRef.current?.scrollToEnd({ animated: false })
            }
            ListEmptyComponent={
              <View style={styles.emptyState}>
                <Text style={[styles.emptyTitle, { color: OP.accentText }]}>
                  {providerName}
                </Text>
                <Text style={[styles.emptyBody, { color: OP.sub }]}>
                  {conversationError ?? "Send a message to start a conversation"}
                </Text>
              </View>
            }
          />

          {blockedByMe ? (
            <View
              style={[
                styles.blockedRow,
                {
                  backgroundColor: OP.bg,
                  borderTopColor: OP.border,
                  paddingBottom: tabBarHidden ? Math.max(insets.bottom, 12) : FLOATING_TAB_BAR_CLEARANCE,
                },
              ]}
            >
              <Text style={[styles.blockedText, { color: OP.sub }]}>
                {tr('clientAccount.chat.blocked', { name: providerName })}
              </Text>
              <TouchableOpacity
                onPress={unblock}
                activeOpacity={0.75}
                style={[styles.blockedBtn, { borderColor: OP.border }]}
              >
                <Text style={[styles.blockedBtnText, { color: OP.accentText }]}>{tr('clientAccount.chat.unblock')}</Text>
              </TouchableOpacity>
            </View>
          ) : (
          <>
          {isMobileProvider && (
            <TouchableOpacity
              style={[
                styles.addressBtn,
                { backgroundColor: OP.surface, borderColor: OP.border },
              ]}
              onPress={() => { void addressShare.open(); }}
              activeOpacity={0.75}
            >
              <Ionicons name="location-outline" size={14} color={OP.accentText} />
              <Text style={[styles.addressBtnText, { color: OP.accentText }]}>
                {t('clientAccount.chat.sendMyAddress')}
              </Text>
            </TouchableOpacity>
          )}

          <View
            style={[
              styles.quickPromptRow,
              { borderTopColor: OP.border, backgroundColor: OP.bg },
            ]}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.quickPromptScrollContent}
            >
              {quickPrompts.map((prompt) => (
                <TouchableOpacity
                  key={prompt.label}
                  style={[
                    styles.quickPrompt,
                    { backgroundColor: OP.surface, borderColor: OP.border },
                  ]}
                  onPress={() => onPromptPress(prompt)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.quickPromptText, { color: OP.accentText }]}>
                    {prompt.label}
                  </Text>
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

          {/* Input bar */}
          <View
            style={[
              styles.inputRow,
              {
                backgroundColor: OP.bg,
                borderTopColor: OP.border,
                paddingBottom: composerBottomGap({
                  bottomInset: insets.bottom,
                  keyboardVisible,
                  tabBarHidden,
                  tabBarClearance: FLOATING_TAB_BAR_CLEARANCE,
                }),
              },
            ]}
          >
            {conversationId ? (
              <TouchableOpacity
                style={[styles.shareBtn, { borderColor: OP.border }]}
                onPress={share.open}
                activeOpacity={0.75}
                accessibilityLabel={tr('shared.chat.share.a11y')}
              >
                <Ionicons name="add" size={20} color={OP.accentText} />
              </TouchableOpacity>
            ) : null}
            <TextInput
              style={[
                styles.input,
                {
                  backgroundColor: OP.surface,
                  color: OP.text,
                  borderColor: OP.border,
                },
              ]}
              value={inputText}
              onChangeText={setInputText}
              placeholder={attachedCard ? tr('shared.chat.attach.placeholder') : t('clientAccount.chat.messagePlaceholder')}
              placeholderTextColor={OP.sub}
              multiline
              maxLength={1000}
              returnKeyType="default"
            />
            <TouchableOpacity
              style={[
                styles.sendBtn,
                {
                  backgroundColor: OP.accent,
                  opacity: !inputText.trim() || sending ? 0.4 : 1,
                },
              ]}
              onPress={sendMessage}
              disabled={!inputText.trim() || sending}
              activeOpacity={0.75}
            >
              {sending ? (
                <ActivityIndicator size="small" color={OP.onAccent} />
              ) : (
                <Text style={[styles.sendIcon, { color: OP.onAccent }]}>↑</Text>
              )}
            </TouchableOpacity>
          </View>
          </>
          )}

          <Modal
            visible={addressShare.visible}
            transparent statusBarTranslucent navigationBarTranslucent
            animationType="fade"
            onRequestClose={addressShare.close}
          >
            <KeyboardDismissView style={styles.modalOverlay}>
              <View style={[styles.modalCard, { backgroundColor: OP.card }]}>
                <Text style={[styles.modalTitle, { color: OP.text }]}>
                  {t('clientAccount.chat.sendYourAddress')}
                </Text>

                {addressShare.loading ? (
                  <ActivityIndicator
                    color={OP.accent}
                    style={{ marginVertical: 20 }}
                  />
                ) : addressShare.bookings.length === 0 ? (
                  <Text style={[styles.modalEmpty, { color: OP.sub }]}>
                    {tr('clientAccount.chat.noUpcoming', { name: providerName })}
                  </Text>
                ) : (
                  <>
                    {addressShare.bookings.length > 1 && (
                      <FlatList
                        data={addressShare.bookings}
                        keyExtractor={(b) => b.id}
                        style={styles.bookingList}
                        renderItem={({ item }) => (
                          <TouchableOpacity
                            style={[
                              styles.bookingOption,
                              {
                                borderColor:
                                  addressShare.selected?.id === item.id
                                    ? OP.accent
                                    : OP.border,
                              },
                            ]}
                            onPress={() => addressShare.select(item)}
                            activeOpacity={0.75}
                          >
                            <Text
                              style={[
                                styles.bookingOptionService,
                                { color: OP.text },
                              ]}
                            >
                              {item.service_name_snapshot}
                            </Text>
                            <Text
                              style={[
                                styles.bookingOptionDate,
                                { color: OP.sub },
                              ]}
                            >
                              {formatShortDate(item.booking_date)} •{" "}
                              {formatTime12(item.booking_time)}
                            </Text>
                          </TouchableOpacity>
                        )}
                      />
                    )}

                    <TextInput
                      style={[
                        styles.addressInput,
                        {
                          backgroundColor: OP.surface,
                          color: OP.text,
                          borderColor: OP.border,
                        },
                      ]}
                      value={addressShare.text}
                      onChangeText={addressShare.setText}
                      placeholder={t('clientAccount.chat.addressPlaceholder')}
                      placeholderTextColor={OP.sub}
                      multiline
                      editable={!!addressShare.selected}
                    />

                    <View style={styles.modalActions}>
                      <TouchableOpacity
                        style={[styles.modalBtn, { backgroundColor: OP.surface }]}
                        onPress={addressShare.close}
                        activeOpacity={0.75}
                      >
                        <Text style={[styles.modalBtnText, { color: OP.text }]}>
                          {t('common.cancel')}
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        style={[
                          styles.modalBtn,
                          {
                            backgroundColor: OP.accent,
                            opacity:
                              !addressShare.text.trim() ||
                              !addressShare.selected ||
                              addressShare.sending
                                ? 0.5
                                : 1,
                          },
                        ]}
                        onPress={() => { void addressShare.send(); }}
                        disabled={
                          !addressShare.text.trim() ||
                          !addressShare.selected ||
                          addressShare.sending
                        }
                        activeOpacity={0.75}
                      >
                        {addressShare.sending ? (
                          <ActivityIndicator size="small" color={OP.onAccent} />
                        ) : (
                          <Text
                            style={[styles.modalBtnText, { color: OP.onAccent }]}
                          >
                            {t('common.send')}
                          </Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  </>
                )}
              </View>
            </KeyboardDismissView>
          </Modal>
        </KeyboardDismissView>
      </View>
      <FloatingActionSheet {...chatMenu} />
      <ReportSheet {...reportSheet} />
      <FloatingActionSheet {...share.sheet} />
      <ProviderInfoSheet
        visible={infoOpen}
        onClose={() => setInfoOpen(false)}
        providerName={providerName}
        sections={ownSections}
        policyRows={policyRows}
        policyIsAgreed={!!agreedPolicy}
      />
      <ChatAnswerSheet
        visible={answerFor !== null}
        providerName={providerName}
        answers={answerFor?.answers ?? []}
        onAskAnyway={() => {
          if (answerFor) setInputText(answerFor.text);
          setAnswerFor(null);
        }}
        onClose={() => setAnswerFor(null)}
      />
      <DialogHost />
    </ThemedBackground>
  );
}

const styles = StyleSheet.create({
  blockedRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  blockedText: { flex: 1, fontSize: 13, lineHeight: 18 },
  blockedBtn: { borderWidth: 1, borderRadius: 18, paddingHorizontal: 14, paddingVertical: 8 },
  blockedBtnText: { fontSize: 13, fontWeight: "600" },
  center: { flex: 1, justifyContent: "center", alignItems: "center" },
  listContent: { padding: 16, paddingBottom: 8 },
  emptyState: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingTop: 80,
    paddingHorizontal: 32,
  },
  emptyTitle: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 20,
    marginBottom: 8,
    textAlign: "center",
  },
  emptyBody: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 14,
    textAlign: "center",
    opacity: 0.7,
  },
  timeStamp: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 10,
    textAlign: "center",
    marginVertical: 10,
    opacity: 0.6,
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  row: { flexDirection: "row", marginBottom: 6 },
  rowHearted: { marginBottom: 6 + HEART_BADGE_CLEARANCE },
  rowRight: { justifyContent: "flex-end" },
  rowLeft: { justifyContent: "flex-start" },
  bubble: {
    maxWidth: "76%",
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  bubbleUser: { borderBottomRightRadius: 4 },
  bubbleProvider: {
    borderBottomLeftRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bubbleText: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 15,
    lineHeight: 21,
  },
  inputRow: {
    flexDirection: "row",
    alignItems: "flex-end",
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
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 14,
    maxHeight: 120,
  },
  shareBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
  },
  sendBtn: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
  },
  sendIcon: { color: "#fff", fontSize: 20, fontWeight: "700" },
  addressBtn: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 6,
    marginHorizontal: 12,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  addressBtnText: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 12,
    fontWeight: "600",
  },
  quickPromptRow: {
    paddingTop: 16,
    paddingBottom: 14,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  quickPromptScrollContent: {
    flexDirection: "row",
    gap: 10,
    paddingHorizontal: 14,
  },
  quickPrompt: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 11,
  },
  quickPromptText: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 12,
    fontWeight: "700",
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  modalCard: { ...readableSheet,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 32,
  },
  modalTitle: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 17,
    marginBottom: 14,
  },
  modalEmpty: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 14,
    marginVertical: 20,
    textAlign: "center",
  },
  bookingList: { maxHeight: 150, marginBottom: 12 },
  bookingOption: {
    borderWidth: 1.5,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 8,
  },
  bookingOptionService: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 14,
    fontWeight: "600",
  },
  bookingOptionDate: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 12,
    marginTop: 2,
  },
  addressInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 14,
    minHeight: 70,
    textAlignVertical: "top",
  },
  modalActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 14,
  },
  modalBtn: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  modalBtnText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 13,
    fontWeight: "700",
  },
});
