import React, { useState, useRef, useEffect, useCallback, useMemo } from "react";
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Platform,
  Keyboard,
  TouchableOpacity,
  Image,
  Animated,
  Easing,
} from "react-native";
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import type { ScrollViewInstance } from 'react-native';
import { SafeAreaView } from "../../components/SafeArea";
import BottomSheet, { BottomSheetBackdrop, BottomSheetFlatList } from "@gorhom/bottom-sheet";
import { KeyboardDismissView } from "../../components/KeyboardDismissView";
import { FLOATING_TAB_BAR_CLEARANCE } from "../../components/IslandPillTabBar";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { BeccaScreenProps } from "../../navigation/types";
import type {
  BeccaInspiration,
  ChatMessage,
  ChatSuggestion,
  ConversationContext,
} from "../../services/becca/types";
import { converse as beccaConverse, isConfirmToken } from "../../services/becca/engine";
import { getBeccaAIInterpreter } from "../../services/becca/aiRuntime";
import {
  CLIENT_BECCA_SCREENS,
  PROVIDER_PUSH_NAV,
  PROVIDER_TAB_NAV,
  PROVIDER_TAB_ROOTS,
} from "../../services/becca/navigationContract";
import beccaStorageService, {
  StoredSession,
  type BeccaHat,
} from "../../services/beccaStorageService";
import {
  Mark,
  AmbientMark,
  ChatBubble,
  Suggestions,
  ProviderRecommendations,
  InspirationGallery,
  ChatInput,
  ThinkingIndicator,
  stripRichText,
  AnswerBefore,
  AnswerAfter,
  ANSWER_SHOWN,
  answerRevealStart,
  answerListsProviders,
  type AnswerReveal,
} from "../../components/ChatComponents";
import { Provider } from "../../services/ProviderDataService";
import { formatTime12, dayName, ordinalDay, relativeDayLabel, formatSectionTitle } from "../../utils/dateUtils";
import { useTranslation, localeForLanguage } from "../../i18n";
import type { TranslationKey } from "../../i18n";
import { useTheme } from "../../contexts/ThemeContext";
import { useBooking } from "../../contexts/BookingContext";
import { useCart } from "../../contexts/CartContext";
import { useAuth } from "../../contexts/AuthContext";
import { ThemedBackground } from "../../components/ThemedBackground";
import { useAppDialog } from "../../components/AppDialog";
import { logger } from '../../utils/logger';
import { recordBeccaMiss } from '../../services/databaseService';
import { abandonMiss, trackTurn, type MissRecord, type PendingMiss } from '../../services/becca/missLog';
import { openLegalPage } from '../../utils/legalPage';
import { openAboutPage } from '../../utils/aboutPage';
import { withScriptRoom } from '../../features/providers/heroes/scriptRoom';

// "Wednesday 5th" — compact day+date for the hero screen's top-right label.
// No such formatter exists in dateUtils.ts (formatLongDate also includes
// month/year, too long for this spot), so it's composed here from the
// primitives dateUtils.ts already exports rather than duplicating a new
// full formatter for one call site.
function formatHeroDate(date: Date): string {
  return `${dayName(date.getDay(), 'full')} ${ordinalDay(date.getDate())}`;
}

/** Shown until the engine has understood the message and says what it's doing. */
const READING_LABEL = "Reading your message…";
/** How long each of a capability's loading steps stays on screen. */
const THINKING_STEP_MS = 700;

// ==================== MAIN SCREEN ====================

export default function BeccaScreen({
  navigation,
}: BeccaScreenProps<"BeccaMain">) {
  // Becca serves both hats, so it reads the context palette rather than local
  // literals — ThemeContext already returns the client (plum) palette when
  // activeMode is 'client' and the provider (brown/rose) palette otherwise.
  const { isDarkMode, palette: P } = useTheme();
  const { t, tp } = useTranslation();
  const { bookings } = useBooking();
  const { addToCart } = useCart();
  const { user, hatState, myBookingMode } = useAuth();
  const activeMode = hatState.active;
  const isProviderMode = activeMode === "provider";
  // Link-only pros take bookings on their own site; Becca keeps to what
  // they have here (see `fitsLinkOnly` on the provider capabilities).
  const isLinkOnly = isProviderMode && myBookingMode === "external";
  // The single source of truth for which Becca this is — drives the engine,
  // the persisted session's `hat`, and the screen's identity treatment.
  const beccaHat: BeccaHat = isProviderMode ? "provider" : "client";
  // In-app themed dialogs/toasts instead of the OS Alert. DialogHost must be
  // rendered (see bottom of the tree) for these to appear.
  const { showAlert, showConfirm, DialogHost } = useAppDialog();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState("");
  const [isTyping, setIsTyping] = useState(false);
  const [thinkingLabel, setThinkingLabel] = useState(() => t('shared.becca.thinking.default'));
  // The completed answer is kept separate until its visible type-in has
  // finished, so action chips never belong to the previous answer mid-stream.
  const [streamingResponse, setStreamingResponse] = useState<ChatMessage | null>(null);
  // How much of the streaming reply's answer (steps, headline, card) is out.
  const [streamingReveal, setStreamingReveal] = useState<AnswerReveal>(ANSWER_SHOWN);
  // When a quick action opens another screen, keep that answer's actions
  // docked at the bottom for the return journey. The original cards remain
  // in the transcript too; this is the immediately reachable continuation.
  const [returnActions, setReturnActions] = useState<ChatSuggestion[] | null>(null);
  const [usedSuggestionId, setUsedSuggestionId] = useState<string | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  // Attached to an `Animated.ScrollView` (see the hero⇄chat transition), which
  // forwards its ref to the underlying ScrollView — so `scrollToEnd` below
  // still resolves and the `ScrollView` type annotation stays accurate.
  const scrollViewRef = useRef<ScrollViewInstance>(null);
  const responseTypingTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  // Resolves the current typewriter wait. The stop button uses this same
  // completion path as the natural final character, so persistence, chips and
  // message state are finalized exactly once either way.
  const responseTypingResolveRef = useRef<(() => void) | null>(null);
  // `buildWelcomeMessage` changes whenever bookings refresh. That must never
  // reset an active chat when a user returns from Booking Detail/Reschedule;
  // only an actual client↔provider hat switch starts a fresh conversation.
  const initializedHatRef = useRef<BeccaHat | null>(null);

  useEffect(() => () => {
    if (responseTypingTimerRef.current) clearInterval(responseTypingTimerRef.current);
    responseTypingResolveRef.current = null;
  }, []);

  // Set by Stop: the rest of the reply (steps, card rows) appears at once.
  const skipRevealRef = useRef(false);
  const handleStopTyping = useCallback(() => {
    skipRevealRef.current = true;
    if (!responseTypingTimerRef.current) return;
    clearInterval(responseTypingTimerRef.current);
    responseTypingTimerRef.current = null;
    const finish = responseTypingResolveRef.current;
    responseTypingResolveRef.current = null;
    finish?.();
  }, []);

  // Floating tab-bar clearance below ChatInput — rendered as its own sibling
  // spacer AFTER ChatInput (both still inside KeyboardDismissView, so it
  // rides up with the keyboard exactly like the input does) rather than as
  // padding baked into ChatInput itself. That used to double-count: the
  // KeyboardAvoidingView already pushes the whole wrapped area up by the
  // exact keyboard height, so any additional keyboard-reactive padding
  // inside ChatInput was pure extra dead space stacked on top of that shift
  // — this is what made the input visibly float far above the keyboard.
  // Collapses to 0 when the keyboard is open (nothing below the input needs
  // clearing then); restores when closed so the floating tab bar doesn't
  // overlap the input.
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  // The hero's natural (keyboard-closed) height, measured once on layout.
  // KeyboardAvoidingView's `padding` behavior shrinks this whole wrapped area
  // when the keyboard opens; because heroScroll is flexGrow:1, that shrink
  // redistributes the hero's content upward and the greeting ends up tucked
  // directly under the mark. Pinning the content container to its original
  // height while the keyboard is up means the layout keeps its shape and
  // simply scrolls instead of reflowing.
  const [heroNaturalHeight, setHeroNaturalHeight] = useState<number | null>(null);
  useEffect(() => {
    const showEvt = Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt = Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";
    const showSub = Keyboard.addListener(showEvt, () => {
      setKeyboardVisible(true);
      // Once the viewport has started shrinking, keep the newest message and
      // composer together instead of leaving the thread a few pixels behind.
      requestAnimationFrame(() => {
        scrollViewRef.current?.scrollToEnd({ animated: false });
      });
    });
    const hideSub = Keyboard.addListener(hideEvt, () => {
      setKeyboardVisible(false);
      // The keyboard closing (e.g. right after send dismisses it) reflows
      // the chat thread's available height *after* the messages-triggered
      // scrollToEnd below already ran and settled — without this, the latest
      // bubble ends up tucked behind/just above the input bar once the
      // close animation finishes, looking like the thread "isn't scrolling."
      requestAnimationFrame(() => {
        scrollViewRef.current?.scrollToEnd({ animated: false });
      });
    });
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Chat history — native partial-height sheet (not a full-screen modal).
  // BottomSheet stays mounted at all times (index -1 = closed) rather than
  // conditionally rendered, since @gorhom/bottom-sheet's open/close is a
  // driven animation on an always-present component, not a visible prop.
  const [sessions, setSessions] = useState<StoredSession[]>([]);
  const [currentSessionId, setCurrentSessionId] = useState<string | null>(null);
  const [historyLoading, setHistoryLoading] = useState(false);
  const historySheetRef = useRef<BottomSheet>(null);
  // Conversation context carried between turns. A ref, not state: the next
  // turn reads it inside the same async callback, where a state update
  // wouldn't have landed yet. Reset wherever the thread genuinely ends.
  const conversationRef = useRef<ConversationContext | undefined>(undefined);
  // A reply can outlive a client/provider hat switch. Without an epoch guard,
  // a client discovery response can finish late and append provider cards to
  // the business conversation. Every switch invalidates outstanding work.
  const beccaHatRef = useRef<BeccaHat>(beccaHat);
  const conversationEpochRef = useRef(0);
  // Guards handleLoadChat against out-of-order resolution: tapping chat A
  // then chat B before A's fetch lands must never let A's slower response
  // overwrite B's messages onto the screen. Only the load whose token still
  // matches when it resolves is allowed to apply its result.
  const loadChatRequestRef = useRef(0);
  // "50%" — NOT "%50". The percent sign trails the number; @gorhom/bottom-sheet
  // silently fails to parse the reversed form, which is what made this sheet
  // behave like a full-height modal instead of snapping to half the screen.
  const historySnapPoints = useMemo(() => ["55%", "85%"], []);
  // Backdrop is only ever needed once the sheet has actually been opened —
  // rendering it from first mount made @gorhom/bottom-sheet run its internal
  // appear/disappear setup immediately on screen entrance, which showed up
  // as a brief full-screen dim flash right as Becca mounted.
  const [historySheetEverOpened, setHistorySheetEverOpened] = useState(false);
  // Opens the sheet on the render right after `historySheetEverOpened` turns
  // true, so the backdrop prop (which is keyed on that same flag) is already
  // wired in before the sheet starts its open animation. Calling snapToIndex
  // in the same handler that flips the flag fires it one render too early —
  // the sheet starts animating without a backdrop and then jumps once the
  // backdrop mounts mid-flight, which reads as a double slide-up.
  useEffect(() => {
    if (historySheetEverOpened) {
      historySheetRef.current?.snapToIndex(0);
    }
  }, [historySheetEverOpened]);

  // Live clock for the hero's date/time row. Rendering `new Date()` inline
  // freezes it at whatever the last render happened to be, so the time slowly
  // goes stale while the user sits on the hero. Ticking to the top of each
  // minute (rather than every 60s from mount) keeps it aligned with the real
  // clock — a fixed interval drifts and can show a minute that's already gone.
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;
    const scheduleNextTick = () => {
      const current = new Date();
      // ms remaining until the next minute boundary.
      const msToNextMinute =
        (60 - current.getSeconds()) * 1000 - current.getMilliseconds();
      timeoutId = setTimeout(() => {
        setNow(new Date());
        scheduleNextTick();
      }, msToNextMinute);
    };
    scheduleNextTick();
    return () => clearTimeout(timeoutId);
  }, []);

  // Fully unmount the backdrop once the sheet is closed. Leaving it mounted
  // is what strands a dim layer over the screen: if the sheet's close is
  // interrupted (drag-to-dismiss released mid-flight, or close() racing the
  // backdrop's own fade), the backdrop can settle at a non-zero opacity with
  // nothing left to drive it back down. Gating on index < 0 guarantees the
  // dim is gone rather than merely animated toward transparent.
  const handleHistorySheetChange = useCallback((index: number) => {
    if (index < 0) setHistorySheetEverOpened(false);
  }, []);

  const buildWelcomeMessage = useCallback((): ChatMessage => {
    const base = {
      id: `welcome-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      role: "assistant" as const,
      timestamp: new Date(),
    };

    // Provider hat → business assistant. The starters ask Becca a question and
    // answer in the conversation (pv.today / pv.clients / pv.inbox /
    // pv.analytics); each answer then offers its own "Open …" chip for the
    // full screen. See beccaProviderStarters.test.ts for the routing.
    if (isLinkOnly) {
      return {
        ...base,
        content:
          "## Your business assistant\n" +
          "I’m not perfect yet, but I can help with:\n" +
          "- **Messages** — unread messages from clients\n" +
          "- **Updates** — notifications you've missed\n" +
          "- **Your profile** — opening hours and reach\n\n" +
          "What would you like to check?",
        suggestions: [
          { id: "messages", text: t('shared.nav.messages'), action: "message", data: { message: "Any unread messages?" } },
          { id: "updates", text: t('shared.becca.chip.missed'), action: "message", data: { message: "Any updates?" } },
          { id: "hours", text: t('shared.becca.chip.hours'), action: "message", data: { message: "What are my working hours?" } },
          { id: "reach", text: t('shared.becca.chip.reach'), action: "message", data: { message: "How many followers have I got?" } },
        ],
      };
    }
    if (isProviderMode) {
      return {
        ...base,
        content:
          "## Your business assistant\n" +
          "I’m not perfect yet, but I can help with:\n" +
          "- **Your day** — bookings, schedule and capacity\n" +
          "- **Your clients** — messages, forms and waitlist\n" +
          "- **Your business** — services, reviews and analytics\n\n" +
          "What would you like to check?",
        suggestions: [
          {
            id: "today",
            text: t('shared.becca.chip.todaysBookings'),
            action: "message",
            data: { message: "What's on today?" },
          },
          {
            id: "clients",
            text: t('shared.becca.chip.myClients'),
            action: "message",
            data: { message: "How many clients do I have?" },
          },
          {
            id: "messages",
            text: t('shared.becca.chip.messages'),
            action: "message",
            data: { message: "Any unread messages?" },
          },
          {
            id: "analytics",
            text: t('shared.becca.chip.analytics'),
            action: "message",
            data: { message: "How am I doing?" },
          },
        ],
      };
    }

    const upcomingCount = bookings.filter(
      (b) => b.status === "upcoming",
    ).length;
    let welcomeText = t('shared.becca.welcome.client.heading');
    if (upcomingCount > 0) {
      welcomeText += tp('shared.becca.welcome.client.upcoming', upcomingCount);
    }
    const hasPastBooking = bookings.some((b) => b.status === "completed");
    welcomeText +=
      "I’m not perfect yet, but I can help with:\n" +
      "- **Bookings** — check, move or manage an appointment\n" +
      (hasPastBooking ? "- **Book again** — put your last appointment back in your cart\n" : "") +
      "- **Find someone** — search services, prices and availability\n" +
      "- **Get ready** — see forms and appointment details\n\n" +
      "What are you looking for today?";

    return {
      ...base,
      content: welcomeText,
      suggestions: [
        {
          id: "my-bookings",
          text: t('shared.becca.chip.myBookings'),
          action: "navigate",
          data: { screen: "Bookings" },
        },
        {
          id: "next-booking",
          text: t('shared.becca.chip.nextAppointment'),
          action: "message",
          data: { message: "When's my next appointment?" },
        },
        ...(hasPastBooking
          ? [{
            id: "book-again",
            text: t('shared.becca.chip.bookAgain'),
            action: "message" as const,
            data: { message: "Rebook my last appointment" },
          }]
          : []),
        {
          id: "browse",
          text: t('shared.becca.chip.browseServices'),
          action: "message",
          data: { message: "Show me all services" },
        },
      ],
    };
  }, [bookings, isProviderMode, isLinkOnly, t, tp]);

  // The miss log (services/becca/missLog.ts): a question Becca didn't catch
  // is held until the person's next move shows how it ended, then recorded
  // once. Logging is best effort: a failed write never reaches the person.
  const pendingMissRef = useRef<PendingMiss | null>(null);
  const missUserIdRef = useRef(user?.id);
  missUserIdRef.current = user?.id;
  const sendMisses = useCallback((records: MissRecord[]) => {
    if (!missUserIdRef.current) return;
    for (const record of records) {
      // Code and message only: a raw database error can echo the row back,
      // and the row is what the person typed.
      recordBeccaMiss(record).catch((err: { code?: string; message?: string }) =>
        logger.error('[Becca] miss log write failed:', err?.code, err?.message));
    }
  }, []);
  /** The conversation is ending (new chat, other hat, old chat, leaving): a held miss went unanswered. */
  const flushMiss = useCallback(() => {
    const records = abandonMiss(pendingMissRef.current);
    pendingMissRef.current = null;
    sendMisses(records);
  }, [sendMisses]);
  useEffect(() => flushMiss, [flushMiss]);

  // Initialize. The engine is stateless — hat and bookings are passed per
  // call rather than held on a singleton, so there's no cross-mode state to
  // pin before replying and no stale booking list to invalidate.
  useEffect(() => {
    if (initializedHatRef.current === beccaHat) return;
    initializedHatRef.current = beccaHat;
    flushMiss();
    beccaHatRef.current = beccaHat;
    conversationEpochRef.current += 1;
    setMessages([buildWelcomeMessage()]);
    setCurrentSessionId(null);
    setReturnActions(null);
    setUsedSuggestionId(null);
    setStreamingResponse(null);
    setIsTyping(false);
    conversationRef.current = undefined;
  }, [beccaHat, buildWelcomeMessage, flushMiss]);

  // Load sessions from Supabase on mount, and again whenever the hat changes.
  // History is per-hat: a provider must never see their client-side chats in
  // their business history, so switching hats swaps the whole list.
  useEffect(() => {
    if (!user?.id) return;
    setHistoryLoading(true);
    beccaStorageService
      .loadSessions(user.id, beccaHat)
      .then(setSessions)
      .catch((err) => logger.error('[Becca] session list load failed:', err))
      .finally(() => setHistoryLoading(false));
  }, [user?.id, beccaHat]);

  // Scroll to bottom
  useEffect(() => {
    setTimeout(() => {
      scrollViewRef.current?.scrollToEnd({ animated: true });
    }, 100);
  }, [messages, streamingResponse?.content]);

  // Save current chat title/preview into sessions list (for UI update)
  const refreshSessions = useCallback(async () => {
    if (!user?.id) return;
    try {
      const updated = await beccaStorageService.loadSessions(user.id, beccaHat);
      setSessions(updated);
    } catch (err) {
      logger.error('[Becca] session refresh failed:', err);
    }
  }, [user?.id, beccaHat]);

  const handleImagePick = async () => {
    try {
      const { status } =
        await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== "granted") {
        showAlert(
          t('shared.becca.photoPermission.title'),
          t('shared.becca.photoPermission.body'),
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.8,
      });

      if (!result.canceled && result.assets[0]) {
        setSelectedImage(result.assets[0].uri);
      }
    } catch {
      showAlert(t('common.error'), t('shared.becca.photoOpenFailed'));
    }
  };

  // displayText is what the person sees as their own bubble when it differs
  // from what Becca is sent (a confirm chip sends an internal token).
  const handleSend = async (messageText?: string, selectedBookingId?: string, displayText?: string) => {
    const textToSend = messageText || inputText.trim();
    const imageToSend = selectedImage;
    // A second send while a reply is visibly typing would interleave two
    // answers and make the conversation difficult to follow.
    if (isTyping || (!textToSend && !imageToSend)) return;

    // Capture identity before any await. A reply begun in one hat is never
    // allowed to mutate the other hat's UI, even if it completes later.
    const requestHat = beccaHat;
    const requestIsProvider = requestHat === "provider";
    const requestIsLinkOnly = requestIsProvider && isLinkOnly;
    const requestEpoch = conversationEpochRef.current;
    const isActiveTurn = () =>
      beccaHatRef.current === requestHat && conversationEpochRef.current === requestEpoch;

    Keyboard.dismiss();

    const userMessage: ChatMessage = {
      id: Date.now().toString(),
      role: "user",
      content: displayText || textToSend || "Sent an image",
      timestamp: new Date(),
    };
    if (imageToSend) userMessage.imageUri = imageToSend;

    setMessages((prev) => [...prev, userMessage]);
    setReturnActions(null);
    setUsedSuggestionId(null);
    setInputText("");
    setSelectedImage(null);
    setThinkingLabel(READING_LABEL);
    setIsTyping(true);
    const thinkingStartedAt = Date.now();
    // The steps come from the capability Becca chose (see Capability.thinking),
    // so they describe this request's real lookups. Each gets a full beat
    // before the answer replaces it.
    let progressTimers: ReturnType<typeof setTimeout>[] = [];
    let stepsFinishAt = 0;
    const showSteps = (steps: string[]) => {
      if (!isActiveTurn() || steps.length === 0) return;
      setThinkingLabel(steps[0]!);
      progressTimers = steps.slice(1).map((label, index) =>
        setTimeout(() => {
          if (isActiveTurn()) setThinkingLabel(label);
        }, THINKING_STEP_MS * (index + 1)),
      );
      stepsFinishAt = Date.now() + THINKING_STEP_MS * steps.length;
    };

    // Create session on first user message
    let sessionId = currentSessionId;
    if (!sessionId && user?.id) {
      try {
        const title =
          userMessage.content.length > 40
            ? userMessage.content.substring(0, 40) + "..."
            : userMessage.content;
        sessionId = await beccaStorageService.createSession(
          user.id,
          title,
          userMessage.content.substring(0, 80),
          requestHat,
        );
        // Keep the session for the hat that started it, but never let its
        // late completion select that session in the newly active hat.
        if (isActiveTurn()) setCurrentSessionId(sessionId);
        // Save welcome message too. If this fails, the session row exists
        // with zero messages — leaving it as-is turns into a permanently
        // "empty history" session, so surface it instead of swallowing it.
        const welcome = messages[0];
        if (welcome) {
          try {
            await beccaStorageService.saveMessage(sessionId, welcome);
          } catch (welcomeError) {
            console.error("[Becca] Failed to save welcome message for new session:", welcomeError);
          }
        }
      } catch (sessionError) {
        console.error("[Becca] Failed to create chat session:", sessionError);
      }
    }

    // Save user message
    if (sessionId) {
      beccaStorageService.saveMessage(sessionId, userMessage).catch((err) => logger.error('[Becca] save user message failed:', err));
    }

    setTimeout(async () => {
      const aiInterpreter = getBeccaAIInterpreter();
      const { message: response, context } = await beccaConverse({
        message: textToSend || "What can you tell me about this?",
        hat: requestHat,
        linkOnly: requestIsLinkOnly,
        // `bookings` is BookingContext's cache — the CLIENT hat's own
        // appointments. Provider capabilities query their own data and never
        // read this, so passing it in provider mode is inert today, but it's
        // still an unguarded client→provider handoff that a future capability
        // could start reading. Withhold it outside the client hat.
        bookings: requestIsProvider ? [] : bookings,
        // Client hat only, for the same reason: a confirmed "book again"
        // puts the service straight into the cart.
        ...(requestIsProvider ? {} : { addToCart }),
        ...(user?.id ? { userId: user.id } : {}),
        // Client hat only: "near me" falls back to it, like Home's Near You.
        ...(!requestIsProvider && user?.clientArea ? { clientArea: user.clientArea } : {}),
        // What the last turn established. Without this every follow-up
        // ("what about Saturday?", "the first one", "are they any good?")
        // arrives with no idea what came before and matches nothing.
        ...(conversationRef.current
          ? { conversation: conversationRef.current }
          : {}),
        ...(selectedBookingId ? { selectedBookingId } : {}),
        ...(aiInterpreter
          ? { interpreter: aiInterpreter }
          : {}),
        onProgress: showSteps,
      });
      let responsePersisted = false;
      const persistResponse = (refreshCurrentHat = false) => {
        if (!sessionId || responsePersisted) return;
        responsePersisted = true;
        // Keep the completed answer in the hat-specific transcript even if
        // its screen is no longer visible. Returning to that hat then shows
        // the result naturally, without ever rendering it in the other hat.
        beccaStorageService.saveMessage(sessionId, response)
          .catch((err) => logger.error('[Becca] save reply failed:', err));
        const previewText = stripRichText(response.content);
        const preview = previewText.length > 80
          ? previewText.substring(0, 80) + "..."
          : previewText;
        const title = messages.find((m) => m.role === "user")?.content ?? userMessage.content;
        const shortTitle = title.length > 40 ? title.substring(0, 40) + "..." : title;
        beccaStorageService.updateSession(sessionId, shortTitle, preview)
          .catch((err) => logger.error('[Becca] session preview update failed:', err));
        if (refreshCurrentHat) refreshSessions();
      };
      if (!isActiveTurn()) {
        progressTimers.forEach(clearTimeout);
        persistResponse();
        return;
      }
      if (textToSend) {
        const tracked = trackTurn(pendingMissRef.current, {
          hat: requestHat,
          sent: textToSend,
          // Typed messages come through the send button with no text
          // argument; every chip passes its own message.
          fromChip: messageText !== undefined,
          reply: response,
        });
        pendingMissRef.current = tracked.pending;
        sendMisses(tracked.records);
      }
      conversationRef.current = context;
      // A fast local match should still feel intentional rather than making
      // the processing state flash by before a person can read it.
      const remainingThinkingMs = Math.max(
        0,
        2_200 - (Date.now() - thinkingStartedAt),
        stepsFinishAt - Date.now(),
      );
      if (remainingThinkingMs > 0) {
        await new Promise<void>((resolve) => setTimeout(resolve, remainingThinkingMs));
      }
      progressTimers.forEach(clearTimeout);
      if (!isActiveTurn()) {
        persistResponse();
        return;
      }

      // Keep a markdown heading intact, then type the body at a readable pace.
      // This lets the answer feel present without exposing half a heading or
      // showing action chips until Becca has finished her sentence.
      const heading = response.content.match(/^(## [^\n]+\n?)/)?.[0] ?? "";
      const remainingCharacters = Array.from(response.content.slice(heading.length));
      const { suggestions: _suggestions, providerRecommendations: _providerRecommendations, ...streamingBase } = response;
      let characterIndex = 0;

      // An answer plays out in its layout's order: steps tick off and fold
      // before the text, or the card leads, or the headline sits above. Stop
      // (skipRevealRef) shows the rest at once.
      skipRevealRef.current = false;
      const answer = response.answer;
      let reveal: AnswerReveal = answer ? answerRevealStart(answer) : ANSWER_SHOWN;
      const showReveal = (next: Partial<AnswerReveal>) => {
        reveal = { ...reveal, ...next };
        setStreamingReveal(reveal);
      };
      const beat = async (ms: number) => {
        if (skipRevealRef.current) return;
        await new Promise<void>((resolve) => setTimeout(resolve, ms));
      };
      setStreamingReveal(reveal);
      setStreamingResponse({ ...streamingBase, content: answer ? "" : heading });
      if (answer?.layout === "stepsThenCard") {
        const steps = answer.work?.length ?? 0;
        for (let i = 1; i <= steps; i++) {
          await beat(i === 1 ? 250 : 520);
          showReveal({ steps: i });
        }
        await beat(450);
        showReveal({ folded: true });
      } else if (answer?.layout === "cardFirst") {
        const rows = Math.max(1, answer.card?.rows?.length ?? 0);
        for (let i = 1; i <= rows; i++) {
          await beat(130);
          showReveal({ rows: i });
        }
      } else if (answer?.layout === "headline") {
        await beat(500);
      }
      if (!isActiveTurn()) {
        persistResponse();
        return;
      }
      if (skipRevealRef.current) showReveal(ANSWER_SHOWN);
      setStreamingResponse({ ...streamingBase, content: heading });

      await new Promise<void>((resolve) => {
        responseTypingResolveRef.current = resolve;
        responseTypingTimerRef.current = setInterval(() => {
          if (!isActiveTurn()) {
            if (responseTypingTimerRef.current) clearInterval(responseTypingTimerRef.current);
            responseTypingTimerRef.current = null;
            const finish = responseTypingResolveRef.current;
            responseTypingResolveRef.current = null;
            finish?.();
            persistResponse();
            return;
          }
          characterIndex = Math.min(characterIndex + 3, remainingCharacters.length);
          setStreamingResponse({
            ...streamingBase,
            content: heading + remainingCharacters.slice(0, characterIndex).join(""),
          });

          if (characterIndex === remainingCharacters.length) {
            if (responseTypingTimerRef.current) clearInterval(responseTypingTimerRef.current);
            responseTypingTimerRef.current = null;
            const finish = responseTypingResolveRef.current;
            responseTypingResolveRef.current = null;
            finish?.();
          }
        }, 18);
      });

      if (!isActiveTurn()) {
        persistResponse();
        return;
      }

      // The card follows the text in the headline and steps layouts.
      if (answer && answer.layout !== "cardFirst") {
        const rows = Math.max(1, answer.card?.rows?.length ?? 0);
        for (let i = 1; i <= rows; i++) {
          await beat(110);
          showReveal({ rows: i });
        }
        if (!isActiveTurn()) {
          persistResponse();
          return;
        }
      }

      setStreamingResponse(null);
      setStreamingReveal(ANSWER_SHOWN);
      setMessages((prev) => [...prev, response]);
      setIsTyping(false);

      persistResponse(true);
    }, 800);
  };

  const handleNewChat = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    // In-app themed dialog, not the OS Alert — a system popup breaks the
    // screen's visual language and can't be styled to match Becca.
    showConfirm(t('shared.becca.newChat.title'), t('shared.becca.newChat.body'), [
      { text: t('common.cancel'), style: "cancel" },
      {
        text: t('shared.becca.newChat.title'),
        onPress: () => {
          // Invalidate any in-flight handleLoadChat so it can't resolve
          // after this and overwrite the fresh chat with old messages.
          loadChatRequestRef.current += 1;
          conversationEpochRef.current += 1;
          flushMiss();
          setCurrentSessionId(null);
          setMessages([buildWelcomeMessage()]);
          setReturnActions(null);
          setUsedSuggestionId(null);
          setInputText("");
          setSelectedImage(null);
          setStreamingResponse(null);
          setIsTyping(false);
          conversationRef.current = undefined;
        },
      },
    ]);
  };

  const handleLoadChat = async (session: StoredSession) => {
    historySheetRef.current?.close();
    const requestId = ++loadChatRequestRef.current;
    // A history selection starts a distinct conversation, so a live answer
    // from the thread we just left must not append after this load finishes.
    conversationEpochRef.current += 1;
    flushMiss();
    try {
      const msgs = await beccaStorageService.loadMessages(session.id);
      // A slower, earlier tap resolving after a newer one must not clobber
      // the chat the user actually asked to see.
      if (loadChatRequestRef.current !== requestId) return;
      // Never substitute a synthetic "today" welcome message for a session
      // being reopened from history — a session with zero stored messages
      // (a past write failure) must read as empty, not as a fresh chat
      // that looks like it happened just now.
      if (msgs.length === 0) {
        showAlert(t('shared.becca.chatUnavailable.title'), t('shared.becca.chatUnavailable.body'));
        return;
      }
      setMessages(msgs);
      setReturnActions(null);
      setUsedSuggestionId(null);
      setCurrentSessionId(session.id);
      setStreamingResponse(null);
      setIsTyping(false);
      // A loaded chat is not a continuation of the current thread.
      conversationRef.current = undefined;
    } catch {
      if (loadChatRequestRef.current !== requestId) return;
      showAlert(t('common.error'), t('shared.becca.loadChatFailed'));
    }
  };

  const handleDeleteChat = async (sessionId: string) => {
    try {
      await beccaStorageService.deleteSession(sessionId);
      setSessions((prev) => prev.filter((s) => s.id !== sessionId));
      if (currentSessionId === sessionId) {
        // Invalidate any in-flight handleLoadChat for the session just
        // deleted, so it can't resolve afterward and repopulate it.
        loadChatRequestRef.current += 1;
        conversationEpochRef.current += 1;
        setCurrentSessionId(null);
        setMessages([buildWelcomeMessage()]);
        setReturnActions(null);
        setUsedSuggestionId(null);
        setStreamingResponse(null);
        setIsTyping(false);
        conversationRef.current = undefined;
      }
    } catch {
      // Say so rather than leaving the row on screen with no explanation —
      // a silent failure here reads as an unresponsive button.
      showAlert(t('shared.becca.deleteFailed.title'), t('shared.becca.deleteFailed.body'));
    }
  };

  // Clear-all is destructive and irreversible, so it always confirms first and
  // names exactly which history is going — clearing business chats must never
  // read as though it might also wipe the user's beauty chats.
  const handleClearHistory = () => {
    if (!user?.id || sessions.length === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
    showConfirm(
      t('shared.becca.clearHistory.title'),
      isProviderMode
        ? tp('shared.becca.clearHistory.bodyBusiness', sessions.length)
        : tp('shared.becca.clearHistory.bodyBeauty', sessions.length),
      [
        { text: t('common.cancel'), style: "cancel" },
        {
          text: t('shared.becca.clearHistory.confirm'),
          style: "destructive",
          onPress: async () => {
            try {
              await beccaStorageService.clearSessions(user.id, beccaHat);
              // Invalidate any in-flight handleLoadChat so it can't resolve
              // after this and repopulate a session that was just cleared.
              loadChatRequestRef.current += 1;
              conversationEpochRef.current += 1;
              setSessions([]);
              setCurrentSessionId(null);
              setMessages([buildWelcomeMessage()]);
              setReturnActions(null);
              setUsedSuggestionId(null);
              setStreamingResponse(null);
              setIsTyping(false);
              conversationRef.current = undefined;
              historySheetRef.current?.close();
              Haptics.notificationAsync(
                Haptics.NotificationFeedbackType.Success,
              ).catch(() => {});
            } catch (err) {
              logger.error('[Becca] clear history failed:', err);
              showAlert(
                t('shared.becca.clearFailed.title'),
                t('shared.becca.clearFailed.body'),
              );
            }
          },
        },
      ],
    );
  };

  const handleSuggestionPress = (suggestion: ChatSuggestion) => {
    setUsedSuggestionId(suggestion.id);
    const data = suggestion.data;
    if (!data) return;

    if (suggestion.action === "message") {
      // `message` is only present on the message-shaped payload; a navigate
      // chip that reached here would have no message to send.
      if (data.message) {
        // A confirm chip ("Add to my cart") sends a token, not words, so the
        // bubble shows the chip's own label instead of the token.
        handleSend(
          data.message,
          data.bookingId,
          isConfirmToken(data.message) ? suggestion.text : undefined,
        );
        // handleSend clears a stale selection for typed messages; restore it
        // for this deliberate chip tap so the action visibly reads as used.
        setUsedSuggestionId(suggestion.id);
      }
      return;
    }
    if (suggestion.action !== "navigate" || !data.screen) return;

    // Keep the full action set that led to this destination ready for when
    // the client presses Back to return to Becca. A navigation acknowledgement
    // has no useful actions of its own, so without this the conversation
    // appeared to end simply because the user briefly left the chat.
    const source = [...messages]
      .reverse()
      .find((message) => message.role === "assistant" && message.suggestions?.some((item) => item.id === suggestion.id));
    setReturnActions(source?.suggestions ?? [suggestion]);

    // Navigate chips used to fire silently — the user tapped "Today's
    // Bookings", the app jumped screens, and nothing was ever added to the
    // thread. Coming back to Becca then showed no trace of what was asked.
    // Record the tap as a user turn (with Becca acknowledging) so the
    // conversation stays a faithful history of the interaction, exactly as
    // it already does for `message` chips via handleSend.
    const navUserMessage: ChatMessage = {
      id: `${Date.now()}-nav`,
      role: "user",
      content: suggestion.text,
      timestamp: new Date(),
    };
    const navReply: ChatMessage = {
      id: `${Date.now()}-nav-reply`,
      role: "assistant",
      content: `## Opening ${suggestion.text}\nI’ll take you there now.`,
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, navUserMessage, navReply]);
    if (currentSessionId) {
      beccaStorageService.saveMessage(currentSessionId, navUserMessage).catch((err) => logger.error('[Becca] save navigation prompt failed:', err));
      beccaStorageService.saveMessage(currentSessionId, navReply).catch((err) => logger.error('[Becca] save navigation reply failed:', err));
    }

    const { screen, params } = data;

    if (isProviderMode) {
      // Provider hat. Push within Becca's own stack where possible, so the
      // destination's back button returns to the conversation instead of
      // dispatching an unhandled GO_BACK. Client-side targets have no mapping
      // in either table, so they can never fire.
      const pushTarget = PROVIDER_PUSH_NAV[screen];
      if (pushTarget) {
        (navigation as any).navigate(pushTarget, params);
        return;
      }
      // Genuine tab switches (a tab's own root screen).
      // A page further into a tab (Profile → Notifications) keeps that tab's
      // main page underneath (`initial: false`), so its Back button has
      // somewhere to go even when the tab hadn't been opened yet.
      const tabTarget = PROVIDER_TAB_NAV[screen];
      if (tabTarget) {
        (navigation.getParent() as any)?.navigate(tabTarget.tab, {
          screen: tabTarget.screen,
          ...(params ? { params } : {}),
          ...(PROVIDER_TAB_ROOTS.has(tabTarget.screen) ? {} : { initial: false }),
        });
      }
      return;
    }

    // Client hat. Explicit allowlist rather than a pass-through: a capability
    // can only ever reach a screen named here, so a bad `screen` value is
    // inert instead of navigating somewhere unintended.
    if (screen === "Explore") {
      navigation.getParent()?.navigate("Explore", { screen: "ExploreMain" });
      return;
    }
    if (screen === "Profile") {
      const profileScreen = params?.["profileScreen"];
      // Account settings live on the Profile tab's own stack. Switching tabs
      // with its nested route opens the exact page Becca named, instead of
      // dropping the client at the Profile landing page to search again.
      // Terms and About are website pages now, not screens on that stack.
      if (profileScreen === "Terms") {
        openLegalPage("terms");
      } else if (profileScreen === "Privacy") {
        openLegalPage("privacy");
      } else if (profileScreen === "About") {
        openAboutPage();
      } else if (typeof profileScreen === "string") {
        // `initial: false` keeps the Profile page underneath, so Back from
        // the page Becca opened lands on Profile rather than nowhere when
        // the Profile tab hadn't been opened yet. Not for Profile itself,
        // which would then sit on top of a second copy of itself.
        navigation.getParent()?.navigate("Profile", profileScreen === "ProfileMain"
          ? { screen: profileScreen }
          : { screen: profileScreen, initial: false });
      }
      return;
    }
    if (CLIENT_BECCA_SCREENS.has(screen)) {
      // Params are forwarded so deep links land on the actual record —
      // "reschedule my nail booking" opens Reschedule with that booking
      // preloaded rather than a bare screen the user has to navigate again.
      (navigation as any).navigate(screen, params);
    }
  };

  const handleProviderPress = (provider: Provider) => {
    if (isProviderMode) return;
    navigation.navigate("ProviderProfile", {
      providerId: provider.id,
      source: "becca",
    });
  };

  const handleInspirationPress = (item: BeccaInspiration) => {
    if (isProviderMode) return;
    navigation.navigate("ProviderProfile", {
      providerId: item.providerSlug,
      source: "becca-inspiration",
    });
  };

  // The hero uses the welcome message's starter actions. In the conversation
  // view, actions render underneath every individual assistant reply instead.
  const lastMessage = messages[messages.length - 1];
  const upcomingCount = !isProviderMode
    ? bookings.filter((b) => b.status === "upcoming").length
    : 0;

  // The hero screen only makes sense before any real exchange has happened —
  // once the user has sent something, it's a full-screen greeting sitting
  // above an active conversation, which is exactly the state this design
  // scopes it out of. A loaded past session must never show it, even one
  // that only ever got as far as its saved welcome message — otherwise
  // reopening it renders today's live hero date/time instead of that
  // chat's own (possibly single-message) history, which reads as if the
  // chat didn't load at all.
  const showHero = messages.length <= 1 && !isTyping && !currentSessionId;

  // ==================== HERO ⇄ CHAT TRANSITION ====================
  // The two states are still a hard mount/unmount swap — they have different
  // layouts and rendering both at once would double the ScrollViews. What's
  // animated is each side's ENTRANCE, keyed off `showHero`, so the change
  // reads as Becca settling into conversation instead of a hard cut.
  //
  // Deliberately asymmetric, because the two directions mean different
  // things: entering the chat rises from below (moving forward into the
  // conversation), while returning to the hero settles down from above
  // (coming back to rest). Same duration both ways so neither feels laggier.
  const transition = useRef(new Animated.Value(showHero ? 0 : 1)).current;
  const enter = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // `enter` restarts from 0 on every switch so the incoming side always
    // animates in, rather than only on first mount.
    enter.setValue(0);
    Animated.parallel([
      Animated.timing(transition, {
        toValue: showHero ? 0 : 1,
        duration: 340,
        easing: Easing.bezier(0.22, 1, 0.36, 1), // gentle overshoot-free settle
        useNativeDriver: true,
      }),
      Animated.timing(enter, {
        toValue: 1,
        duration: 420,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [showHero, transition, enter]);

  const heroAnimStyle = useMemo(
    () => ({
      opacity: enter,
      transform: [
        {
          translateY: enter.interpolate({
            inputRange: [0, 1],
            outputRange: [-10, 0], // settles down into rest
          }),
        },
        {
          scale: enter.interpolate({ inputRange: [0, 1], outputRange: [0.985, 1] }),
        },
      ],
    }),
    [enter],
  );

  const chatAnimStyle = useMemo(
    () => ({
      opacity: enter,
      transform: [
        {
          translateY: enter.interpolate({
            inputRange: [0, 1],
            outputRange: [14, 0], // rises forward into the conversation
          }),
        },
      ],
    }),
    [enter],
  );

  return (
    <ThemedBackground style={styles.background}>
      <FocusAwareStatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
      <SafeAreaView style={styles.container} edges={["top"]}>
        <KeyboardDismissView style={styles.keyboardView}>
          {showHero ? (
            /* ==================== HERO SCREEN ==================== */
            <Animated.ScrollView
              style={[styles.heroScrollContainer, heroAnimStyle]}
              contentContainerStyle={[
                styles.heroScroll,
                // Only measured once, while the keyboard is closed — that's the
                // natural height we want to preserve. Once pinned, the keyboard
                // shrinking the container scrolls this content rather than
                // squeezing it, so the greeting stays put relative to the mark.
                keyboardVisible && heroNaturalHeight
                  ? { minHeight: heroNaturalHeight, flexGrow: 0 }
                  : null,
              ]}
              onLayout={(e) => {
                if (!keyboardVisible && heroNaturalHeight === null) {
                  setHeroNaturalHeight(e.nativeEvent.layout.height);
                }
              }}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              <View style={styles.heroDateTimeRow}>
                <Text style={[styles.heroDateTime, { color: P.sub }]}>
                  <Text style={{ color: P.text }}>{formatHeroDate(now)}</Text>
                  {"  ·  "}
                  {formatTime12(now)}
                </Text>
              </View>

              <View style={styles.heroMarkWrap}>
                <AmbientMark size={80} />
              </View>

              <View style={styles.heroSpacer} />

              <View style={styles.heroBody}>
                {/* Hat badge, not a bare label: the two Beccas answer from
                    different data and have separate histories, so which one
                    you're talking to has to be unmistakable at a glance. */}
                <View
                  style={[
                    styles.hatBadge,
                    { borderColor: P.accent, backgroundColor: P.iconBg },
                  ]}
                >
                  <Ionicons
                    name={isProviderMode ? "briefcase" : "sparkles"}
                    size={11}
                    color={P.accentText}
                  />
                  <Text style={[styles.hatBadgeText, { color: P.accentText }]}>
                    {isProviderMode ? t('shared.becca.badge.business') : t('shared.becca.badge.beauty')}
                  </Text>
                </View>
                <Text style={withScriptRoom([styles.heroGreeting, { color: P.text }])}>
                  {t('shared.becca.hero.greetingBefore')}{"\n"}
                  <Text style={{ color: P.accentText }}>Becca</Text>{t('shared.becca.hero.greetingAfter')}
                </Text>
                <Text style={[styles.heroQuestion, { color: P.sub }]}>
                  {t('shared.becca.hero.question')}
                </Text>
                {!isProviderMode && upcomingCount > 0 && (
                  <View style={styles.heroStatusLine}>
                    <View style={styles.liveDot} />
                    <Text style={[styles.heroStatusText, { color: P.sub }]}>
                      {tp('shared.becca.hero.upcoming', upcomingCount)}
                    </Text>
                  </View>
                )}

                {lastMessage?.suggestions && (
                  <View style={styles.heroActionsWrap}>
                    <Suggestions
                      suggestions={lastMessage.suggestions}
                      onSuggestionPress={handleSuggestionPress}
                      activeSuggestionId={usedSuggestionId}
                      indented={false}
                    />
                  </View>
                )}
              </View>
            </Animated.ScrollView>
          ) : (
            <>
              {/* ==================== HEADER (fixed card layer, mark is plain/static) ==================== */}
              <Animated.View style={[styles.header, chatAnimStyle, { backgroundColor: P.surface, borderBottomColor: P.border }]}>
                <View style={styles.headerId}>
                  <Mark size={32} />
                  <View>
                    <Text style={[styles.headerName, { color: P.text }]}>Becca</Text>
                    <View style={styles.headerStatusRow}>
                      <Ionicons
                        name={isProviderMode ? "briefcase" : "sparkles"}
                        size={10}
                        color={P.accentText}
                      />
                      <Text style={[styles.headerStatus, { color: P.sub }]}>
                        {isProviderMode ? t('shared.becca.header.business') : t('shared.becca.header.beauty')}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={styles.headerButtons}>
                  <TouchableOpacity
                    style={[styles.headerBtn, { backgroundColor: P.iconBg, borderColor: P.border }]}
                    onPress={() => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                      // snapToIndex(0), not expand() — expand() jumps to the
                      // LARGEST snap point (85%), which is the full-screen
                      // feel we don't want. Open at 55%; the user can drag up.
                      // Actual snapToIndex call happens in the effect above,
                      // once this state change has committed.
                      setHistorySheetEverOpened(true);
                    }}
                    activeOpacity={0.6}
                  >
                    <Ionicons name="time-outline" size={17} color={P.accentText} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.headerBtn, { backgroundColor: P.iconBg, borderColor: P.border }]}
                    onPress={handleNewChat}
                    activeOpacity={0.6}
                  >
                    <Ionicons name="add" size={18} color={P.accentText} />
                  </TouchableOpacity>
                </View>
              </Animated.View>

              {/* ==================== CHAT THREAD ==================== */}
              <Animated.ScrollView
                ref={scrollViewRef}
                style={[styles.scrollContainer, chatAnimStyle]}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                keyboardDismissMode="interactive"
                onContentSizeChange={() => scrollViewRef.current?.scrollToEnd({ animated: false })}
              >
                <View style={styles.daySep}>
                  <Text style={[styles.daySepText, { color: P.sub, backgroundColor: P.surface }]}>
                    {(
                      relativeDayLabel(messages[0]?.timestamp ?? new Date()) ??
                      formatSectionTitle(messages[0]?.timestamp ?? new Date())
                    ).toUpperCase()}
                  </Text>
                </View>

                {messages.map((message) => (
                  <React.Fragment key={message.id}>
                    {message.role === "assistant" && message.answer && (
                      <AnswerBefore answer={message.answer} onProviderPress={handleProviderPress} />
                    )}
                    <ChatBubble message={message} />
                    {message.role === "assistant" && message.answer && (
                      <AnswerAfter answer={message.answer} onProviderPress={handleProviderPress} />
                    )}
                    {/* Actions belong to the answer that introduced them.
                        Keeping them inline means a user can open a booking,
                        come back, and still use a prior answer's next step
                        instead of being forced to ask Becca again. */}
                    {message.role === "assistant" && message.suggestions && (
                      <Suggestions
                        suggestions={message.suggestions}
                        onSuggestionPress={handleSuggestionPress}
                        activeSuggestionId={usedSuggestionId}
                        indented
                      />
                    )}
                    {!isProviderMode && message.role === "assistant" && message.providerRecommendations && !answerListsProviders(message.answer) && (
                      <ProviderRecommendations
                        providers={message.providerRecommendations}
                        onProviderPress={handleProviderPress}
                      />
                    )}
                    {message.role === "assistant" && message.inspiration && (
                      <InspirationGallery
                        items={message.inspiration}
                        onInspirationPress={handleInspirationPress}
                      />
                    )}
                  </React.Fragment>
                ))}

                {streamingResponse?.answer && (
                  <AnswerBefore answer={streamingResponse.answer} reveal={streamingReveal} onProviderPress={handleProviderPress} />
                )}
                {streamingResponse && (streamingResponse.content.length > 0 || !streamingResponse.answer) && (
                  <ChatBubble key={streamingResponse.id} message={streamingResponse} />
                )}
                {streamingResponse?.answer && (
                  <AnswerAfter answer={streamingResponse.answer} reveal={streamingReveal} onProviderPress={handleProviderPress} />
                )}

                {/* Processing and visible typing are separate moments: once
                    Becca starts writing, the status card leaves so the reply
                    itself has the user's full attention. */}
                {isTyping && !streamingResponse && <ThinkingIndicator label={thinkingLabel} />}

                {returnActions && !isTyping && (
                  <Suggestions
                    suggestions={returnActions}
                    onSuggestionPress={handleSuggestionPress}
                    activeSuggestionId={usedSuggestionId}
                    indented
                  />
                )}

              </Animated.ScrollView>
            </>
          )}

          {/* ==================== IMAGE PREVIEW ==================== */}
          {selectedImage && (
            <View style={styles.imagePreviewContainer}>
              <View style={[styles.imagePreviewCard, { backgroundColor: P.card, borderColor: P.border }]}>
                <Image
                  source={{ uri: selectedImage }}
                  style={styles.imagePreview}
                  resizeMode="cover"
                  fadeDuration={0}
                />
                <TouchableOpacity
                  style={styles.removeImageButton}
                  onPress={() => setSelectedImage(null)}
                  activeOpacity={0.7}
                >
                  <Text style={styles.removeImageText}>✕</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {/* ==================== INPUT (fixed card layer) ==================== */}
          <ChatInput
            value={inputText}
            onChangeText={setInputText}
            onSend={() => handleSend()}
            onImagePick={handleImagePick}
            onStopTyping={handleStopTyping}
            isReplyTyping={!!streamingResponse}
            placeholder={t('shared.becca.inputPlaceholder')}
            hasImage={!!selectedImage}
          />

          {/* Floating tab-bar clearance — collapses when the keyboard is
              open (see keyboardVisible above) instead of living as padding
              inside ChatInput, which double-counted the KeyboardAvoidingView
              shift and made the input float far above the keyboard. */}
          {!keyboardVisible && <View style={{ height: FLOATING_TAB_BAR_CLEARANCE }} />}
        </KeyboardDismissView>
      </SafeAreaView>

      {/* ==================== CHAT HISTORY SHEET ====================
          Native partial-height bottom sheet (@gorhom/bottom-sheet) — real
          drag handle, spring physics, backdrop tap-to-dismiss, snaps to 55%
          or 85% of the screen rather than covering it fully. Always mounted
          (closed = index -1); opened via historySheetRef.snapToIndex(0). */}
      <BottomSheet
        ref={historySheetRef}
        index={-1}
        snapPoints={historySnapPoints}
        enablePanDownToClose
        onChange={handleHistorySheetChange}
        backgroundStyle={{ backgroundColor: P.bg }}
        handleIndicatorStyle={{ backgroundColor: P.sub }}
        {...(historySheetEverOpened
          ? {
              backdropComponent: (props: React.ComponentProps<typeof BottomSheetBackdrop>) => (
                <BottomSheetBackdrop
                  {...props}
                  appearsOnIndex={0}
                  disappearsOnIndex={-1}
                  pressBehavior="close"
                />
              ),
            }
          : {})}
      >
        <View style={[styles.historyHeader, { borderBottomColor: P.sep }]}>
          {/* Titled by hat, because the two lists are genuinely separate —
              without this a provider can't tell why their client-side chats
              aren't here. */}
          <View>
            <Text style={[styles.historyTitle, { color: P.text }]}>{t('shared.becca.history.title')}</Text>
            <View style={styles.headerStatusRow}>
              <Ionicons
                name={isProviderMode ? "briefcase" : "sparkles"}
                size={10}
                color={P.accentText}
              />
              <Text style={[styles.historySubtitle, { color: P.sub }]}>
                {isProviderMode ? t('shared.becca.history.business') : t('shared.becca.history.beauty')}
              </Text>
            </View>
          </View>
          <View style={styles.historyHeaderActions}>
            {sessions.length > 0 && (
              <TouchableOpacity
                onPress={handleClearHistory}
                activeOpacity={0.5}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="trash-outline" size={18} color="#C1666B" />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                historySheetRef.current?.close();
              }}
              activeOpacity={0.5}
            >
              <Text style={[styles.historyClose, { color: P.accentText }]}>{t('common.done')}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {historyLoading ? (
          <View style={styles.historyEmpty}>
            <Text style={[styles.historyEmptyText, { color: P.sub }]}>{t('shared.becca.history.loading')}</Text>
          </View>
        ) : sessions.length === 0 ? (
          <View style={styles.historyEmpty}>
            <Text style={[styles.historyEmptyText, { color: P.sub }]}>
              {isProviderMode
                ? t('shared.becca.history.emptyBusiness')
                : t('shared.becca.history.emptyBeauty')}
            </Text>
          </View>
        ) : (
          <BottomSheetFlatList
            data={sessions}
            keyExtractor={(item) => item.id}
            contentContainerStyle={[styles.historyList, { paddingBottom: 16 + FLOATING_TAB_BAR_CLEARANCE }]}
            renderItem={({ item }) => (
              <View
                style={[
                  styles.historyItem,
                  {
                    backgroundColor:
                      item.id === currentSessionId ? P.iconBg : P.surface,
                  },
                ]}
              >
                <TouchableOpacity
                  style={{ flex: 1 }}
                  onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    handleLoadChat(item);
                  }}
                  activeOpacity={0.5}
                >
                  <View style={styles.historyItemContent}>
                    <Text
                      style={[styles.historyItemTitle, { color: P.text }]}
                      numberOfLines={1}
                    >
                      {stripRichText(item.title)}
                    </Text>
                    <Text
                      style={[styles.historyItemPreview, { color: P.sub }]}
                      numberOfLines={2}
                    >
                      {/* Stripped at render too, not just on write: sessions
                          saved before markers were handled still have raw **
                          in their stored preview. */}
                      {stripRichText(item.preview)}
                    </Text>
                    <Text style={[styles.historyItemDate, { color: P.sub }]}>
                      {new Date(item.updated_at).toLocaleDateString(
                        localeForLanguage(),
                        {
                          month: "short",
                          day: "numeric",
                          hour: "numeric",
                          minute: "2-digit",
                        },
                      )}
                    </Text>
                  </View>
                </TouchableOpacity>
                <TouchableOpacity
                  style={styles.historyDeleteBtn}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    handleDeleteChat(item.id);
                  }}
                  activeOpacity={0.5}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                >
                  <Text style={styles.historyDeleteText}>✕</Text>
                </TouchableOpacity>
              </View>
            )}
          />
        )}
      </BottomSheet>

      {/* Last in the tree so dialogs/toasts layer above the history sheet. */}
      <DialogHost />
    </ThemedBackground>
  );
}

// ==================== STYLES ====================

const styles = StyleSheet.create({
  background: {
    flex: 1,
  },
  container: {
    flex: 1,
    backgroundColor: "transparent",
  },
  keyboardView: {
    flex: 1,
  },

  // Hero screen
  heroScrollContainer: {
    flex: 1,
    // A ScrollView clips its overflow by default, which cut the mark's outer
    // haze off long before it reached the top of the screen. The glow spans
    // ~3.7x the mark's size, so it needs to paint outside the scroll bounds.
    overflow: "visible",
  },
  heroScroll: {
    flexGrow: 1,
    paddingHorizontal: 24,
    paddingTop: 24,
    paddingBottom: 20,
  },
  // Everything in the hero (date/time, mark, greeting block) shifts down
  // together via heroScroll's paddingTop; heroMarkWrap adds a further,
  // smaller nudge so the mark sits lower than the date/time row above it.
  heroSpacer: {
    flexGrow: 1,
    flexBasis: 0,
    maxHeight: 28,
  },
  // Slight, deliberate nudge down for the mark and everything below it,
  // while heroDateTimeRow above is left untouched.
  heroMarkWrap: {
    marginTop: 30,
    // Must not clip — the mark's glow paints well outside this wrapper.
    overflow: "visible",
  },
  heroDateTimeRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  heroDateTime: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 12,
    letterSpacing: 0.3,
  },
  // Greeting block — its own container so its left edge (no extra padding)
  // matches the action cards' left edge below (sectionWrap's 16px padding is
  // cancelled out by heroActionsWrap's -16px margin, so "Hi, Becca" and the
  // quick-action pills share the same start position).
  heroBody: {
    paddingBottom: 12,
  },
  heroEyebrow: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 12,
    letterSpacing: 3,
    marginBottom: 10,
  },
  // Hat badge — the bordered pill that makes "which Becca" unmistakable.
  hatBadge: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    marginBottom: 12,
  },
  hatBadgeText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 10,
    // Tightened from 2 when the badge went from "BEAUTY" to the full
    // "BEAUTY ASSISTANT" — at 2 the longer string stretched the pill most of
    // the way across the screen and stopped reading as a badge.
    letterSpacing: 1.2,
  },
  heroGreeting: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 48,
    lineHeight: 48,
    letterSpacing: -0.5,
  },
  heroQuestion: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 18,
    lineHeight: 25,
    marginTop: 14,
    maxWidth: 260,
  },
  heroStatusLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 18,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: "#4CAF50",
  },
  heroStatusText: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 13,
  },
  heroActionsWrap: {
    marginTop: 40,
    marginHorizontal: -16,
  },

  // Header — fixed card layer, mark is plain/static (no glow)
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerId: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  headerName: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 22,
    letterSpacing: 0.4,
    lineHeight: 25,
  },
  headerStatus: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 11,
    letterSpacing: 0.2,
  },
  headerStatusRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 1,
  },
  headerButtons: {
    flexDirection: "row",
    gap: 8,
  },
  headerBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
  },

  // Chat area
  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 16,
    paddingBottom: 20,
    gap: 16,
  },

  daySep: {
    alignItems: "center",
  },
  daySepText: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 9,
    letterSpacing: 1.5,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 10,
    overflow: "hidden",
  },

  // Image preview
  imagePreviewContainer: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  imagePreviewCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: "hidden",
    padding: 8,
  },
  imagePreview: {
    width: "100%",
    height: 120,
    borderRadius: 12,
  },
  removeImageButton: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
    alignItems: "center",
    justifyContent: "center",
  },
  removeImageText: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "bold",
  },

  // Chat History Sheet — native partial-height bottom sheet
  // (@gorhom/bottom-sheet handles rounded corners, safe-area bottom inset,
  // and the backdrop itself; only inner content styling lives here).
  historyHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  historyTitle: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 20,
    letterSpacing: 0.5,
  },
  historySubtitle: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 11,
    letterSpacing: 0.2,
  },
  historyHeaderActions: {
    flexDirection: "row",
    alignItems: "center",
    gap: 18,
  },
  historyClose: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 16,
    fontWeight: "600",
  },
  historyEmpty: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 40,
    paddingVertical: 60,
  },
  historyEmptyText: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
  },
  historyList: {
    padding: 16,
    gap: 10,
  },
  historyItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 14,
    borderRadius: 14,
  },
  historyItemContent: {
    flex: 1,
    marginRight: 12,
  },
  historyItemTitle: {
    fontFamily: "BakbakOne-Regular",
    fontSize: 15,
    marginBottom: 4,
  },
  historyItemPreview: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 4,
  },
  historyItemDate: {
    fontFamily: "Jura-VariableFont_wght",
    fontSize: 11,
  },
  historyDeleteBtn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: "rgba(255,104,104,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  historyDeleteText: {
    color: "#FF6868",
    fontSize: 12,
    fontWeight: "700",
  },
});
