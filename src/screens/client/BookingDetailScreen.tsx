// BookingDetailScreen.tsx
// Full-screen booking detail view extracted from BookingsScreen modal.
import React, { useState, useCallback, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert,
  Linking, Platform, Modal, Pressable, ActivityIndicator, TextInput,
  Keyboard, KeyboardAvoidingView, TouchableWithoutFeedback,
  LayoutAnimation,
} from 'react-native';
import type { ScrollViewInstance } from 'react-native';
import { Image } from 'expo-image';
import { ProviderLogoCircle } from '../../features/providers/ProviderLogoCircle';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from '../../components/SafeArea';
import { useFocusEffect } from '@react-navigation/native';
import { useHideTabBar } from '../../navigation/useHideTabBar';
import { Ionicons } from '@expo/vector-icons';
import { FloatingActionSheet } from '../../components/FloatingSheet';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as Haptics from 'expo-haptics';
import { useFont } from '../../contexts/FontContext';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemedBackground } from '../../components/ThemedBackground';
import { KeyboardDismissView } from '../../components/KeyboardDismissView';
import { useBooking, ConfirmedBooking, BookingStatus, createBookingDateTime } from '../../contexts/BookingContext';
import { canDisputeNoShow, hasDirectionsDestination, isAddressPending, isMobileBooking, PaymentStatus, type RefundRequest } from '../../types/booking';
import { directionsUrlFor } from '../../utils/mapsLink';
import BookingFeeCard from '../../features/bookings/BookingFeeCard';
import { dueByLabel } from '../../features/intake-forms/formDeadline';
import { fileNoShowDispute } from '../../features/bookings/noShowDispute';
import { isDeclinedRequest } from '../../features/bookings/statusPresentation';
import { AnonymousReviewToggle } from '../../features/bookings/AnonymousReviewToggle';
import {
  describeRefundScope, fileBookingSupportRequest, getRefundRequestScope, isSupportRequestReady, refundRequestLastDay,
  OTHER_SUPPORT_REASON, SUPPORT_REASONS, type BookingSupportKind,
} from '../../features/bookings/bookingSupportRequest';
import { SUPPORT_EMAIL } from '../../constants/support';
import { rescheduleReplyBy } from '../../utils/rescheduleReplyBy';
import { toUserMessageAllowingDbGuard } from '../../utils/userFacingError';
import { useCart } from '../../contexts/CartContext';
import { useAuth } from '../../contexts/AuthContext';
import {
  submitReview, getProviderIdByDisplayName, hasReviewedBooking,
  getIntakeFormsByBooking, IntakeForm, getBookedClientContact, getMyBookingLateCancelFee,
  ProviderContactInfo,
  getProviderBookingDetailMetadata,
  type ProviderBookingDetailMetadata,
  ProviderAddressPolicy,
  getInfoPacksByBooking, markInfoPackViewed, BookingInfoPack,
  getPatchTestFacts,
  ProviderReschedulePolicy,
  getRebookableService,
  startBookingTipPayment,
  confirmBookingTipPayment,
  getBookingTip,
  getRefundRequestsForBooking,
} from '../../services/databaseService';
import { describeRefundRequestTimeline, isRefundRequestOpen } from '../../features/bookings/refundRequestTimeline';
import { describeCancelConfirm } from '../../features/bookings/cancelConfirm';
import { clientRequestNote, requestAnswerDeadline } from '../../features/bookings/requestWindow';
import RefundRequestSteps from '../../features/bookings/RefundRequestSteps';
import { FullImageViewer } from '../../components/FullImageViewer';
import { policyImageUrls, type PolicyImageFields } from '../../features/providers/policyImages';
import { formatShortDate, formatShortDayDate, formatTime12, formatTime12Safe } from '../../utils/dateUtils';
import { buildPolicyDisplayRows, readProviderTermsSnapshot } from '../../utils/policyDisplay';
import {
  calculateBookingPaymentBreakdown,
  describeCancelRefund,
  describeRefundOutcome,
  paymentMethodLabel,
} from '../../features/bookings/paymentPresentation';
import {
  formatNoticeWindow,
  isLongBookingInfoPack,
} from '../../features/bookings/clientBookingPresentation';
import { A4_PRINT_SIZE, buildClientReceiptHTML } from '../../features/bookings/receipt';
import { formatBookingDisplayDate } from '../../features/bookings/datePresentation';
import { formatBookingRef } from '../../features/bookings/presentation';
import { logger } from '../../utils/logger';
import { patchTestNeeded } from '../../features/bookings/patchTestNeed';
import { buildPaymentSheetAppearance } from '../../features/payments/paymentSheetAppearance';
import { isTipWindowOpen } from '../../features/bookings/tipWindow';
import { buildRebookCartItem } from '../../features/bookings/rebook';
import { formsToDoFirst } from '../../features/bookings/bookingForms';
import { RecommendBookingButton } from '../../features/social/RecommendBookingButton';
import { RecommendAfterRatingBar, useRecommendAfterRating } from '../../features/social/RecommendAfterRating';
import { readableSheet } from '../../constants/readableWidth';
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';
import { trp } from '../../i18n';

const useStripe: typeof import('@stripe/stripe-react-native').useStripe =
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@stripe/stripe-react-native').useStripe;

// ── Types ──────────────────────────────────────────────────────────────────────
type Props = {
  navigation: any;
  route: { params: { bookingId: string; openDirections?: boolean | undefined } };
};

/**
 * Generate the receipt PDF (always possible — built from the booking's own
 * data) and open the share sheet. Returns false only when the device has no
 * share sheet available; a user cancelling the sheet resolves normally (not an
 * error). Throwing here now means a genuine, loggable failure.
 */
async function shareReceipt(booking: ConfirmedBooking): Promise<boolean> {
  const { uri } = await Print.printToFileAsync({ html: buildClientReceiptHTML(booking), ...A4_PRINT_SIZE });
  if (!(await Sharing.isAvailableAsync())) return false;
  await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: tr('clientBooking.detail.shareReceipt'), UTI: 'com.adobe.pdf' });
  return true;
}

// ── Main Component ─────────────────────────────────────────────────────────────
export default function BookingDetailScreen({ navigation, route }: Props) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  useFont();
  const { bookingId } = route.params;
  const { isDarkMode, palette: C } = useTheme();
  const { initPaymentSheet, presentPaymentSheet } = useStripe();
  const { user, hatState } = useAuth();
  const activeMode = hatState.active;
  const { addToCart } = useCart();
  const {
    todayBookings, upcomingBookings, pastBookings,
    cancelBooking, canReschedule, markProviderNoShow,
  } = useBooking();

  // Look up the booking from context
  const booking = useMemo(() =>
    [...(todayBookings ?? []), ...(upcomingBookings ?? []), ...(pastBookings ?? [])].find(b => b.id === bookingId)
  , [bookingId, todayBookings, upcomingBookings, pastBookings]);

  // Native stack header (not a custom in-body top bar) — gives the real
  // OS-provided back button and swipe-back gesture, same convention as
  // SearchScreen/RescheduleScreen. No title text: the provider name already
  // renders prominently as the screen's own in-content header just below,
  // so a duplicate native title would be redundant.
  useLayoutEffect(() => {
    navigation.setOptions({
      headerShown: true,
      headerTransparent: false,
      headerTitle: '',
      headerStyle: { backgroundColor: C.bg },
      headerShadowVisible: false,
      headerTintColor: C.accentText,
      headerBackButtonDisplayMode: 'minimal',
      headerRight: () => (
        <TouchableOpacity
          onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowMoreMenu(true); }}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={tr('clientBooking.detail.moreOptionsA11y')}
        >
          <Ionicons name="ellipsis-horizontal" size={22} color={C.accentText} />
        </TouchableOpacity>
      ),
    });
  }, [navigation, C]);

  // The pill would sit over the bottom of the booking card and its actions.
  useHideTabBar();

  const insets = useSafeAreaInsets();

  // Async data loaded on mount
  const [bookingIntakeForms, setBookingIntakeForms] = useState<IntakeForm[]>([]);
  const [bookingInfoPacks, setBookingInfoPacks] = useState<BookingInfoPack[]>([]);
  const [todoLoaded, setTodoLoaded] = useState(false);
  const [todoLoadError, setTodoLoadError] = useState(false);
  const [todoRetryNonce, setTodoRetryNonce] = useState(0);
  // "Patch test needed" in To do: the booking id it was worked out for, so a
  // slow answer for another booking never shows here.
  const [patchTestBookingId, setPatchTestBookingId] = useState<string | null>(null);
  const [patchTestLoadError, setPatchTestLoadError] = useState(false);
  const todoBookingIdRef = useRef<string | null>(null);
  const [reschedulePolicy, setReschedulePolicy] = useState<ProviderReschedulePolicy | null>(null);
  // The reschedule gate below is only as good as this metadata. Holding the
  // in-flight promise lets a tap that lands before it resolves wait for the
  // real answer instead of falling through the gate — which is what let a
  // booking inside the notice window reach the Reschedule screen and get
  // blocked there instead of by the popup here.
  const metadataRef = useRef<Promise<ProviderBookingDetailMetadata | null> | null>(null);
  const [addrSettings, setAddrSettings] = useState<ProviderAddressPolicy | null>(null);
  const [addrCountdown, setAddrCountdown] = useState('');
  const [cancellationNoticeHrs, setCancellationNoticeHrs] = useState(0);
  // Fallback only — used when this booking predates policy_snapshot (or the
  // client booked via a path that never captured one). booking.policySnapshot
  // is preferred whenever present, since it's frozen to what the client
  // actually agreed to, not whatever the provider's policy says today.
  const [livePolicyFallback, setLivePolicyFallback] = useState<Record<string, unknown> | null>(null);
  // The provider's "Detailed Policy Image" (optional) — their current one, read
  // live rather than from the snapshot: it's a reference document shown as a
  // pop-up (same as on their profile), not a term the client froze at checkout.
  // Every page of the provider's detailed policy, in order.
  const [policyPages, setPolicyPages] = useState<string[]>([]);

  // UI state
  const [showReceipt, setShowReceipt] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showRatingModal, setShowRatingModal] = useState(false);
  const [rating, setRating] = useState(0);
  const [reviewText, setReviewText] = useState('');
  // Off by default: a review is named unless the client chooses otherwise.
  const [reviewAnonymous, setReviewAnonymous] = useState(false);
  const [hasRated, setHasRated] = useState(false);
  // Recommend: the button on a completed booking, and the bar after a 4–5 star rating.
  const [recommendRefresh, setRecommendRefresh] = useState(0);
  const recommendAfterRating = useRecommendAfterRating(user?.id ?? null, () => setRecommendRefresh((n) => n + 1));
  const showRecommendError = useCallback((title: string, message: string) => Alert.alert(title, message), []);
  const [ratedBookings, setRatedBookings] = useState<Set<string>>(new Set());
  const [showTipModal, setShowTipModal] = useState(false);
  const [tipAmount, setTipAmount] = useState(0);
  const [tippedBookings, setTippedBookings] = useState<Set<string>>(new Set());
  const [rebookBusy, setRebookBusy] = useState(false);
  const [showRebookAddOnsModal, setShowRebookAddOnsModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');
  const [successIcon, setSuccessIcon] = useState('✓');
  const [shouldNavigateToCart, setShouldNavigateToCart] = useState(false);
  const [showCooldownModal, setShowCooldownModal] = useState(false);
  // Heads-up before rescheduling inside the cancellation window: doing so
  // keeps the late-cancel policy on this booking (confirm_reschedule_own_booking).
  const [lateRescheduleNoticeHrs, setLateRescheduleNoticeHrs] = useState<number | null>(null);
  const [showProviderNoShowModal, setShowProviderNoShowModal] = useState(false);
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeBusy, setDisputeBusy] = useState(false);
  // ⋯ menu → a refund request or a complaint, both filed as a support ticket
  // (see fileBookingSupportRequest). supportKind non-null = the form is open.
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [supportKind, setSupportKind] = useState<BookingSupportKind | null>(null);
  const [supportReason, setSupportReason] = useState<string | null>(null);
  const [supportMessage, setSupportMessage] = useState('');
  const supportFormScrollRef = useRef<ScrollViewInstance>(null);
  const [supportBusy, setSupportBusy] = useState(false);
  // This booking's refund requests, newest first — the latest drives the
  // timeline in the payment section. Reloaded on focus, so returning from a
  // "your refund request moved" notification shows where it is now.
  const [refundRequests, setRefundRequests] = useState<RefundRequest[]>([]);
  const [refundRequestsNonce, setRefundRequestsNonce] = useState(0);
  const [cooldownMessage, setCooldownMessage] = useState('');
  const [viewingPack, setViewingPack] = useState<BookingInfoPack | null>(null);
  const [contactSheetVisible, setContactSheetVisible] = useState(false);
  const [contactSheetInfo, setContactSheetInfo] = useState<ProviderContactInfo | null>(null);
  const [contactSheetLoading, setContactSheetLoading] = useState(false);
  const [showPolicyImage, setShowPolicyImage] = useState(false);

  // One focus-aware loader owns both to-do requests. This runs once on first
  // focus and once when returning from the intake form, without a separate
  // mount effect racing a navigation focus listener. The active flag prevents
  // a slow response for booking A from appearing after this route changes to B.
  useFocusEffect(useCallback(() => {
    // Reading the nonce makes the Retry action intentionally restart this
    // focus effect without giving it any other semantic meaning.
    void todoRetryNonce;
    if (!bookingId) return undefined;
    const bookingChanged = todoBookingIdRef.current !== bookingId;
    todoBookingIdRef.current = bookingId;
    if (bookingChanged) {
      setBookingIntakeForms([]);
      setBookingInfoPacks([]);
      setTodoLoaded(false);
    }
    setTodoLoadError(false);

    let active = true;
    Promise.allSettled([
      getIntakeFormsByBooking(bookingId),
      getInfoPacksByBooking(bookingId),
    ]).then(([intakeResult, packsResult]) => {
      if (!active) return;
      const forms = intakeResult.status === 'fulfilled' ? intakeResult.value : [];
      const packs = packsResult.status === 'fulfilled' ? packsResult.value : [];
      if (intakeResult.status === 'fulfilled') setBookingIntakeForms(forms);
      if (packsResult.status === 'fulfilled') setBookingInfoPacks(packs);
      const hadError = intakeResult.status === 'rejected' || packsResult.status === 'rejected';
      setTodoLoadError(hadError);
      // Only animate when the section is actually about to appear (there's a
      // form, a pack, or an error card). Most bookings have none of these, and
      // firing configureNext then left a stray easeInEaseOut to land on the
      // next unrelated commit (the policy/countdown metadata resolving a beat
      // later) — which is the "glitch" where the whole screen twitched. A
      // fade, not the position-animating preset, so siblings don't slide.
      if (forms.length > 0 || packs.length > 0 || hadError) {
        LayoutAnimation.configureNext({
          duration: 220,
          create: { type: 'easeInEaseOut', property: 'opacity' },
          update: { type: 'easeInEaseOut' },
        });
      }
      setTodoLoaded(true);
    });

    return () => { active = false; };
  }, [bookingId, todoRetryNonce]));

  const patchServiceId = booking?.serviceId;
  const patchProviderId = booking?.providerId;
  const patchBookingDate = booking?.bookingDate;
  useEffect(() => {
    void todoRetryNonce;
    setPatchTestLoadError(false);
    if (!bookingId || !patchServiceId || !patchProviderId || !patchBookingDate) {
      setPatchTestBookingId(null);
      return undefined;
    }
    let active = true;
    getPatchTestFacts({ serviceId: patchServiceId, providerId: patchProviderId, bookingDate: patchBookingDate })
      .then((facts) => { if (active) setPatchTestBookingId(patchTestNeeded(facts) ? bookingId : null); })
      .catch((error: unknown) => {
        logger.error('[BookingDetail] patch test facts failed:', error);
        if (active) setPatchTestLoadError(true);
      });
    return () => { active = false; };
  }, [bookingId, patchServiceId, patchProviderId, patchBookingDate, todoRetryNonce]);

  useFocusEffect(useCallback(() => {
    void refundRequestsNonce;
    if (!bookingId) return undefined;
    let active = true;
    getRefundRequestsForBooking(bookingId)
      .then(rows => { if (active) setRefundRequests(rows); })
      // No timeline is the honest fallback: the request itself is safe server-side.
      .catch(err => logger.error('[BookingDetail] refund requests failed to load:', err));
    return () => { active = false; };
  }, [bookingId, refundRequestsNonce]));

  // Hydrate rated/tipped state from the DB. These were local-only, so after any
  // remount an already-rated booking showed an active "Rate" button again (the
  // duplicate insert was blocked, but the UI misreported the state).
  useEffect(() => {
    if (!bookingId) return;
    let cancelled = false;
    hasReviewedBooking(bookingId)
      .then(reviewed => {
        if (cancelled || !reviewed) return;
        setHasRated(true);
        setRatedBookings(prev => new Set(prev).add(bookingId));
      })
      // The buttons just stay in their default state; the server still blocks a second review or tip.
      .catch(err => logger.warn('[BookingDetail] review state failed to load:', err));
    getBookingTip(bookingId)
      .then(tip => {
        if (cancelled || tip == null || tip <= 0) return;
        setTippedBookings(prev => new Set(prev).add(bookingId));
      })
      .catch(err => logger.warn('[BookingDetail] tip state failed to load:', err));
    return () => { cancelled = true; };
  }, [bookingId]);

  useEffect(() => {
    if (!booking) return;
    // Look these up by provider ID, falling back to the name only for legacy
    // cached bookings that predate providerId. booking.providerName is a
    // SNAPSHOT taken when the booking was made, so a provider who later renames
    // stops matching their own past bookings — which silently dropped their
    // reschedule limits, cancellation notice period and address countdown for
    // every booking already on the books. The id never changes.
    const pid = booking.providerId;

    let cancelled = false;
    const request = getProviderBookingDetailMetadata({
      ...(pid ? { providerId: pid } : {}),
      displayName: booking.providerName,
      bookingId: booking.id,
    });
    // Resolves to null rather than rejecting, so awaiting it in the reschedule
    // handler can never throw out of the tap.
    metadataRef.current = request.catch(() => null);
    request
      .then(metadata => {
        if (cancelled) return;
        setReschedulePolicy(metadata.reschedulePolicy);
        setCancellationNoticeHrs(metadata.cancellationNoticeHours);
        setLivePolicyFallback(
          booking.policySnapshot ? null : metadata.bookingPolicies,
        );
        setPolicyPages(policyImageUrls(metadata.bookingPolicies as PolicyImageFields | null));
        // Kept even for a booking that already has a client address: its
        // business_type is what says whose address is the venue. Dropping it
        // whenever a client address existed is what let a salon booking be
        // mistaken for a mobile one.
        setAddrSettings(metadata.addressPolicy);
      })
      .catch(err => {
        // Swallowing this outright left reschedulePolicy null for the rest of
        // the session, which silently disabled the notice gate entirely.
        logger.error('Failed to load booking detail metadata', err);
      });
    return () => { cancelled = true; };
  }, [booking]);

  // Who travels to whom. The booking carries the provider's business_type
  // (client_bookings view); addrSettings is the same answer fetched by id, and
  // covers a booking read before the view exposed it.
  const isMobile = useMemo(
    () =>
      !!booking &&
      isMobileBooking({
        providerBusinessType:
          booking.providerBusinessType ?? addrSettings?.business_type ?? null,
        clientAddress: booking.clientAddress ?? null,
      }),
    [booking, addrSettings],
  );

  // Address countdown timer — release timings belong to a provider the client
  // travels to. A mobile provider's own address is never the venue, so there
  // is nothing here to count down to.
  useEffect(() => {
    if (!booking || isMobile) return;
    const policy = addrSettings?.address_release_policy ?? null; // ProviderAddressPolicy field
    if (!policy || policy === 'always' || policy === 'manual') return;
    const offsetDays: Record<string, number> = {
      on_confirmation: 0, day_before: 1, two_days_before: 2,
      three_days_before: 3, five_days_before: 5, week_before: 7,
    };
    const days = offsetDays[policy];
    if (days === undefined) return;
    const tick = () => {
      const appt = new Date(`${booking.bookingDate}T12:00:00`);
      const releaseAt = new Date(appt);
      releaseAt.setDate(releaseAt.getDate() - days);
      const diff = releaseAt.getTime() - Date.now();
      if (diff <= 0) { setAddrCountdown(''); return; }
      const totalHours = Math.floor(diff / 3600000);
      const mins = Math.floor((diff % 3600000) / 60000);
      if (totalHours >= 48) setAddrCountdown(`${Math.ceil(diff / 86400000)} days`);
      else if (totalHours >= 1) setAddrCountdown(`${totalHours}h ${mins}m`);
      else setAddrCountdown(`${mins}m`);
    };
    tick();
    const id = setInterval(tick, 60000);
    return () => clearInterval(id);
  }, [booking, addrSettings, isMobile]);

  const getStatusColor = useCallback((status: string, isPending?: boolean) => {
    if (isPending) return C.accent;
    const map: Record<string, string> = {
      [BookingStatus.UPCOMING]: '#4CAF50', [BookingStatus.IN_PROGRESS]: '#2196F3',
      [BookingStatus.COMPLETED]: '#2196F3', [BookingStatus.CANCELLED]: '#F44336',
      [BookingStatus.NO_SHOW]: '#FF9800', [BookingStatus.PROVIDER_NO_SHOW]: '#FF9800',
    };
    return map[status] || '#9E9E9E';
  }, [C.accent]);

  const openInMaps = useCallback(async (b: ConfirmedBooking) => {
    if (!hasDirectionsDestination(b)) {
      Alert.alert(tr('clientBooking.detail.locationUnavailableTitle'), tr('clientBooking.detail.locationUnavailable'));
      return;
    }
    try {
      await Linking.openURL(directionsUrlFor({
        fullAddress: b.address,
      }));
    } catch (err) { logger.error('[BookingDetail] open maps failed:', err); Alert.alert(tr('clientBooking.detail.mapsFailedTitle'), tr('clientBooking.detail.tryAgainMoment')); }
  }, []);

  // "Today at 1:30pm with Ria Nails. Tap for directions." The tap lands here
  // and goes straight on to Maps, once, as soon as the booking (and its gated
  // address) has loaded. If the address isn't out, the booking just shows.
  const openDirectionsDoneRef = useRef(false);
  const wantsDirections = route.params?.openDirections === true;
  useEffect(() => {
    if (!wantsDirections || openDirectionsDoneRef.current || !booking) return;
    if (!hasDirectionsDestination(booking)) return;
    openDirectionsDoneRef.current = true;
    openInMaps(booking).catch((error: unknown) => logger.error('[BookingDetail] open directions from reminder failed:', error));
    navigation.setParams({ openDirections: undefined });
  }, [wantsDirections, booking, openInMaps, navigation]);

  const openContactSheet = useCallback(async (b: ConfirmedBooking) => {
    setContactSheetInfo(null);
    setContactSheetVisible(true);
    setContactSheetLoading(true);
    try {
      // By booking, not provider: the server only answers the client on
      // this booking, and swaps in the provider's booked-client details
      // (set in Communications) where they've given one. Also immune to a
      // renamed provider no longer matching the booking's name snapshot.
      setContactSheetInfo(await getBookedClientContact(b.id));
    } catch {
      setContactSheetInfo({ preferred_contact_methods: ['in_app'], whatsapp_number: null, email: null, phone: null });
    } finally { setContactSheetLoading(false); }
  }, []);

  // Prefer the frozen snapshot (what the client actually agreed to at
  // booking time) over the live fallback (today's policy, for older bookings
  // that predate policy_snapshot). No enforced-hours override here: the
  // snapshot's cancelNotice text already says the window applied, because the
  // database keeps it in step with providers.cancellation_notice_hours
  // (keep_cancel_notice_in_step, 13 Nov; earlier snapshots may differ).
  const policyRows = useMemo(
    () => buildPolicyDisplayRows(booking?.policySnapshot ?? livePolicyFallback),
    [booking?.policySnapshot, livePolicyFallback],
  );

  // Only ever from the frozen snapshot — never the live fallback. The point of
  // showing these is that they are what THIS client agreed to; reading the
  // provider's current terms instead would assert agreement to text the client
  // may never have seen, which is the exact failure this records against.
  const agreedTerms = useMemo(
    () => readProviderTermsSnapshot(booking?.policySnapshot),
    [booking?.policySnapshot],
  );

  const noticeWindowText = useMemo(() => formatNoticeWindow(cancellationNoticeHrs), [cancellationNoticeHrs]);
  const refundOutcome = useMemo(
    () => (booking ? describeRefundOutcome(booking, cancellationNoticeHrs) : null),
    [booking, cancellationNoticeHrs],
  );
  // Cerviced only gets involved with money paid through the app — the refund
  // sheet says so up front, and for an off-app booking that's all it says.
  const refundScope = booking ? getRefundRequestScope(booking) : 'settled';
  const refundScopeCopy = useMemo(() => (booking ? describeRefundScope(booking) : null), [booking]);
  const isOffAppRefund = supportKind === 'refund' && refundScope === 'off_app';
  // Past the five days: the sheet only explains when it closed.
  const isClosedRefund = supportKind === 'refund' && refundScope === 'closed';
  const latestRefundRequest = refundRequests[0] ?? null;
  const hasOpenRefundRequest = !!latestRefundRequest && isRefundRequestOpen(latestRefundRequest);
  const refundTimeline = useMemo(
    () => (latestRefundRequest && booking ? describeRefundRequestTimeline(latestRefundRequest, booking.providerName) : null),
    [latestRefundRequest, booking],
  );

  // Whether cancelling right now would fall inside the provider's notice
  // window — purely informational (drives the modal's warning copy below).
  // The notice window never blocks a cancellation: cancel_own_booking() lets
  // the cancel through and only records it against the client's reliability
  // with that provider (so they stay subject to the provider's policy without
  // being prevented from cancelling). This flag just decides whether to warn.
  const isPastCancellationWindow = useMemo(() => {
    if (!booking || booking.status === BookingStatus.PENDING || cancellationNoticeHrs <= 0) return false;
    if (!booking.bookingDate || !booking.bookingTime) return false;
    const apptMs = createBookingDateTime(booking.bookingDate, booking.bookingTime).getTime();
    const hoursUntil = (apptMs - Date.now()) / 3_600_000;
    // After the start counts too: the refund treats it as late
    // (isLateClientCancel in supabase/functions/_shared/cancellationSettlement.ts).
    return hoursUntil < cancellationNoticeHrs;
  }, [booking, cancellationNoticeHrs]);
  // Moved while already inside the window: the policy applies to any cancel,
  // however far off the new date is (apply-cancellation-refund).
  const cancelPolicyStillApplies =
    isPastCancellationWindow || (!!booking?.lateRescheduleFrom && cancellationNoticeHrs > 0);

  // From the frozen policy, the same field the refund itself reads.
  const depositIsNonRefundable = booking?.policySnapshot?.['depositNonRefundable'] === true
    && (booking?.paymentStatus === PaymentStatus.DEPOSIT_PAID || Number(booking?.depositAmount ?? 0) > 0);

  // What the provider could charge on top of a kept deposit if this is
  // cancelled late (frozen at checkout). Read only for a deposit-only booking
  // that can still be cancelled; a failed read just leaves the generic warning.
  const [lateCancelFeePence, setLateCancelFeePence] = useState<number | null>(null);
  const lateCancelBookingId = booking
    && booking.paymentStatus === PaymentStatus.DEPOSIT_PAID
    && (booking.status === BookingStatus.UPCOMING || booking.status === BookingStatus.PENDING)
    ? booking.id : null;
  useEffect(() => {
    if (!lateCancelBookingId) { setLateCancelFeePence(null); return; }
    let active = true;
    getMyBookingLateCancelFee(lateCancelBookingId)
      .then(pence => { if (active) setLateCancelFeePence(pence); })
      .catch(err => { logger.error('BookingDetailScreen.lateCancelFee', err); });
    return () => { active = false; };
  }, [lateCancelBookingId]);

  // Worked out before the cancel, so the message reads the booking as it was
  // when the client agreed to it, not after the refund starts landing.
  const cancelRefund = useMemo(
    () => (booking ? describeCancelRefund(booking, {
      policyApplies: cancelPolicyStillApplies,
      depositNonRefundable: depositIsNonRefundable,
      lateCancelFeePence,
    }) : null),
    [booking, cancelPolicyStillApplies, depositIsNonRefundable, lateCancelFeePence],
  );

  const cancelConfirm = useMemo(
    () => describeCancelConfirm({
      serviceName: booking?.serviceName ?? '',
      providerName: booking?.providerName ?? '',
      policyApplies: cancelPolicyStillApplies,
      isPastWindow: isPastCancellationWindow,
      noticeWindowText,
      depositNonRefundable: depositIsNonRefundable,
      cancelRefund,
    }),
    [booking?.serviceName, booking?.providerName, cancelPolicyStillApplies, isPastCancellationWindow, noticeWindowText, depositIsNonRefundable, cancelRefund],
  );

  const handleCancelBooking = useCallback(async () => {
    if (!booking) return;
    setIsLoading(true);
    try {
      await cancelBooking(booking.id);
      setShowCancelModal(false);
      setSuccessMessage(cancelRefund?.doneMessage ?? 'Your appointment has been cancelled successfully.');
      setSuccessIcon('✓');
      setShowSuccessModal(true);
    } catch (err) {
      logger.error('[BookingDetail] cancel failed:', err);
      Alert.alert(
        tr('clientBooking.detail.cancelFailedTitle'),
        // The notice window no longer blocks a cancel, but cancel_own_booking()
        // still throws readable guards for the cases that genuinely stop one
        // ("Booking not found", "This booking can no longer be cancelled") —
        // let those through rather than masking them with a generic line.
        toUserMessageAllowingDbGuard(err, "We couldn't cancel this booking just now. Please try again.", 'BookingDetailScreen.handleCancelBooking'),
      );
    }
    finally { setIsLoading(false); }
  }, [booking, cancelBooking, cancelRefund]);

  // "Provider didn't show up" — client-side mirror of the RPC's guardrails
  // (client_mark_provider_no_show / fix_provider_no_show_status.sql), used
  // only to decide the button's visible/disabled state. The RPC itself is
  // the real enforcement, same relationship as isPastCancellationWindow
  // above — same calendar day as the appointment, and the appointment start
  // time must have already passed.
  // Once the appointment's start time has passed, Cancel is gone: a client
  // whose provider never came reports it instead (and is asked for a refund),
  // rather than cancelling and paying the late-cancel charge.
  const hasStarted = useMemo(() => {
    if (!booking?.bookingDate || !booking.bookingTime) return false;
    return Date.now() >= createBookingDateTime(booking.bookingDate, booking.bookingTime).getTime();
  }, [booking?.bookingDate, booking?.bookingTime]);

  const canMarkProviderNoShow = useMemo(() => {
    if (!booking || !booking.bookingDate || !booking.bookingTime) return false;
    if (booking.status !== BookingStatus.UPCOMING && booking.status !== BookingStatus.IN_PROGRESS) return false;
    if (booking.isPendingReschedule) return false;
    const apptStart = createBookingDateTime(booking.bookingDate, booking.bookingTime);
    const now = new Date();
    const isSameDay = apptStart.getFullYear() === now.getFullYear()
      && apptStart.getMonth() === now.getMonth()
      && apptStart.getDate() === now.getDate();
    return isSameDay && now.getTime() >= apptStart.getTime();
  }, [booking]);

  const handleMarkProviderNoShow = useCallback(async () => {
    if (!booking || !canMarkProviderNoShow) return;
    setIsLoading(true);
    try {
      await markProviderNoShow(booking.id);
      // Paid in the app: the report also opened a refund request
      // (client_mark_provider_no_show), so show it under the booking.
      const askedForRefund = refundScope === 'in_app';
      if (askedForRefund) setRefundRequestsNonce(n => n + 1);
      setSuccessMessage(askedForRefund
        ? tr('clientBooking.detail.noShowReportedRefund', { provider: booking.providerName || 'Your provider' })
        : tr('clientBooking.detail.noShowReported'));
      setSuccessIcon('✓');
      setShowSuccessModal(true);
    } catch (error: any) {
      logger.error('[BookingDetail] mark provider no-show failed:', error);
      // The RPC raises a human reason (P0001, e.g. timing/status rules). Show
      // that; genericise anything coded/technical.
      const isTechnical = error?.code && error.code !== 'P0001';
      const friendly = typeof error?.message === 'string' && error.message.length > 0 && !isTechnical && !error.message.includes('Network')
        ? error.message : null;
      Alert.alert(tr('clientBooking.detail.reportFailedTitle'), friendly ?? "We couldn't report this just now. Please try again.");
    } finally { setIsLoading(false); }
  }, [booking, canMarkProviderNoShow, markProviderNoShow, refundScope]);

  // Disputing a no-show the PROVIDER recorded against this client. The button
  // that opens this is gated on canDisputeNoShow; dispute_no_show() re-checks
  // identity and window server-side, so this is presentation, not enforcement.
  const canDispute = useMemo(
    () => !!booking && canDisputeNoShow(booking, BookingStatus.NO_SHOW),
    [booking],
  );

  const handleSubmitDispute = useCallback(async () => {
    if (!booking || !disputeReason.trim()) return;
    setDisputeBusy(true);
    try {
      const { ticketNumber } = await fileNoShowDispute(booking, disputeReason, 'client', activeMode);
      setShowDisputeModal(false);
      setDisputeReason('');
      // ticketNumber null means the dispute is recorded but the support
      // ticket didn't file — don't hand them a reference that doesn't exist,
      // and don't call it a failure either (see fileNoShowDispute).
      setSuccessMessage(
        ticketNumber
          ? tr('clientBooking.detail.disputeSentRef', { provider: booking.providerName, ticket: ticketNumber })
          : tr('clientBooking.detail.disputeSentNoRef', { provider: booking.providerName, email: SUPPORT_EMAIL }),
      );
      setSuccessIcon('✓');
      setShowSuccessModal(true);
    } catch (error: unknown) {
      logger.error('[BookingDetail] dispute no-show failed:', error);
      Alert.alert(
        tr('clientBooking.detail.disputeFailedTitle'),
        // dispute_no_show()'s guards are written for the person reading
        // them ("You have already disputed this no-show"), so let them through.
        toUserMessageAllowingDbGuard(error, 'Please try again in a moment.', 'BookingDetailScreen.handleSubmitDispute'),
      );
    } finally {
      setDisputeBusy(false);
    }
  }, [booking, disputeReason, activeMode]);

  const openSupportForm = useCallback((kind: BookingSupportKind) => {
    setShowMoreMenu(false);
    setSupportReason(null);
    setSupportMessage('');
    // Let the menu's fade finish before the next Modal mounts — two Modals
    // animating at once on iOS can leave the second one never presented.
    setTimeout(() => setSupportKind(kind), 260);
  }, []);

  const handleSubmitSupport = useCallback(async () => {
    if (!booking || !supportKind || !supportReason || !isSupportRequestReady(supportReason, supportMessage) || supportBusy) return;
    setSupportBusy(true);
    try {
      const { ticketNumber } = await fileBookingSupportRequest(booking, supportKind, supportReason, supportMessage, activeMode);
      setSupportKind(null);
      setSupportReason(null);
      setSupportMessage('');
      if (supportKind === 'refund') setRefundRequestsNonce(n => n + 1);
      // ticketNumber null = the refund request is recorded and the provider
      // has it, but the support copy didn't file (see fileBookingSupportRequest).
      setSuccessMessage(
        supportKind === 'refund'
          ? ticketNumber
            ? `${booking.providerName} has your refund request, and Cerviced support has a copy (#${ticketNumber}). You can follow it on this booking.`
            : `${booking.providerName} has your refund request. You can follow it on this booking. We couldn't reach support just now, so email ${SUPPORT_EMAIL} if you need us.`
          : tr('clientBooking.detail.complaintSent', { ticket: ticketNumber ?? '' }),
      );
      setSuccessIcon('✓');
      setShowSuccessModal(true);
    } catch (error: unknown) {
      logger.error('[BookingDetail] booking support request failed:', error);
      Alert.alert(
        tr('clientBooking.detail.sendFailedTitle'),
        // Never say it sent when it didn't — hand them the address instead.
        // A server refusal (e.g. past the five days) says why in its own words.
        tr('clientBooking.detail.sendFailed', { reason: toUserMessageAllowingDbGuard(error, 'Please try again in a moment.', 'BookingDetailScreen.handleSubmitSupport'), email: SUPPORT_EMAIL }),
      );
    } finally {
      setSupportBusy(false);
    }
  }, [booking, supportKind, supportReason, supportMessage, supportBusy, activeMode]);

  const handleReschedulePress = useCallback(async () => {
    if (!booking) return;
    const check = canReschedule(booking.id);
    if (!check.canReschedule) {
      setCooldownMessage(check.reason || 'Unable to reschedule at this time');
      setShowCooldownModal(true);
      return;
    }
    // Wait for the policy if the tap beat the fetch. Reading state alone meant
    // a fast tap saw null, skipped every check below, and pushed the client
    // into the Reschedule screen — which then blocked them with its own
    // full-screen "Too Close to Reschedule" state after its copy of the same
    // fetch landed. The popup here is the intended stop.
    const policy =
      reschedulePolicy ?? (await metadataRef.current)?.reschedulePolicy ?? null;
    if (policy) {
      const used = booking.rescheduleRequest?.rescheduleCount ?? 0;
      if (policy.maxReschedules !== null && used >= policy.maxReschedules) {
        setCooldownMessage(trp('clientBooking.reschedule.maxAllowed', policy.maxReschedules, { provider: booking.providerName }));
        setShowCooldownModal(true);
        return;
      }
      if (policy.rescheduleNoticeHours > 0 && booking.bookingDate && booking.bookingTime) {
        const start = createBookingDateTime(booking.bookingDate, booking.bookingTime);
        const hoursUntil = (start.getTime() - Date.now()) / 3_600_000;
        // No lower bound: an appointment that has already started is further
        // past the notice window, not exempt from it. RescheduleScreen has
        // always blocked that case, so the lower bound that used to sit here
        // just moved the stop from this popup to that screen.
        if (hoursUntil < policy.rescheduleNoticeHours) {
          setCooldownMessage(tr('clientBooking.detail.rescheduleNotice', { provider: booking.providerName, notice: formatNoticeWindow(policy.rescheduleNoticeHours) }));
          setShowCooldownModal(true);
          return;
        }
      }
    }
    // Same measurement request_reschedule_own_booking stamps on the request,
    // which only covers bookings made since the rule went live.
    const noticeHrs = cancellationNoticeHrs || (await metadataRef.current)?.cancellationNoticeHours || 0;
    if (noticeHrs > 0 && booking.lateRescheduleRuleApplies && !booking.lateRescheduleFrom && booking.bookingDate && booking.bookingTime) {
      const start = createBookingDateTime(booking.bookingDate, booking.bookingTime);
      if ((start.getTime() - Date.now()) / 3_600_000 < noticeHrs) {
        setLateRescheduleNoticeHrs(noticeHrs);
        return;
      }
    }
    navigation.navigate('Reschedule', { bookingId: booking.id, knownPolicy: policy ?? undefined });
  }, [booking, canReschedule, reschedulePolicy, cancellationNoticeHrs, navigation]);

  /**
   * Add a past booking's service back to the cart, revalidated against live data.
   *
   * This previously copied the booking's snapshot in with a synthetic id
   * (`rebook_<timestamp>`) and the ORIGINAL price — so a client could re-book a
   * service the provider had deleted, or at a stale price, with no real
   * service_id attached to the cart item. Now the service is re-resolved and the
   * rebook is refused if the provider is no longer live or the service is gone.
   */
  const addRebookToCart = useCallback(async (b: ConfirmedBooking, includeAddOns: boolean) => {
    setRebookBusy(true);
    try {
      const providerDbId =
        b.providerId ?? (await getProviderIdByDisplayName(b.providerName).catch(() => null)) ?? undefined;

      let live: Awaited<ReturnType<typeof getRebookableService>> = null;
      if (providerDbId) {
        try {
          live = await getRebookableService(providerDbId, b.serviceName, b.serviceId);
        } catch (error) {
          // A failed lookup isn't a missing service — don't tell the client it's gone.
          logger.error('[BookingDetail] rebook lookup failed', error);
          setSuccessMessage(tr('clientBooking.rebook.checkFailed'));
          setSuccessIcon('⚠️');
          setShowSuccessModal(true);
          return;
        }
      }

      if (!live || !providerDbId) {
        setSuccessMessage(
          tr('clientBooking.rebook.noLongerOffered', { provider: b.providerName, service: b.serviceName }),
        );
        setSuccessIcon('⚠️');
        setShowSuccessModal(true);
        return;
      }

      const { item, notes } = buildRebookCartItem(b, live, providerDbId, includeAddOns);
      addToCart(item);

      setSuccessMessage(
        notes.length > 0
          ? tr('clientBooking.rebook.addedWithNotes', { service: live.name, notes: notes.join(' ') })
          : tr('clientBooking.rebook.added', { service: live.name }),
      );
      setSuccessIcon('✓');
      setShowSuccessModal(true);
      setShouldNavigateToCart(true);
    } finally {
      setRebookBusy(false);
    }
  }, [addToCart]);

  const handleRebook = useCallback((b: ConfirmedBooking) => {
    // No "already in cart" gate — a client can have more than one booking
    // with the same provider (even the same service) in a single checkout,
    // each with its own date/time. addRebookToCart always adds a new,
    // independently-schedulable cart instance rather than merging into an
    // existing one.
    if (b.addOns && b.addOns.length > 0) {
      setShowRebookAddOnsModal(true);
    } else {
      addRebookToCart(b, false);
    }
  }, [addRebookToCart]);

  const confirmRebook = useCallback((selection: 'with' | 'without') => {
    if (!booking) return;
    setShowRebookAddOnsModal(false);
    addRebookToCart(booking, selection === 'with');
  }, [booking, addRebookToCart]);

  const handleRatingSubmit = useCallback(async () => {
    if (!booking || rating === 0) { Alert.alert(tr('clientBooking.rating.requiredTitle'), tr('clientBooking.rating.requiredShort')); return; }
    if (!user?.id) { Alert.alert(tr('common.error'), tr('clientBooking.mustBeLoggedIn')); return; }
    setIsLoading(true);
    try {
      const providerId = booking.providerId ?? await getProviderIdByDisplayName(booking.providerName);
      if (!providerId) {
        throw new Error('Provider record is unavailable');
      }
      const alreadyReviewed = await hasReviewedBooking(booking.id);
      if (!alreadyReviewed) {
        await submitReview({ booking_id: booking.id, provider_id: providerId, service_id: null, user_id: user.id, rating, is_anonymous: reviewAnonymous, ...(reviewText.trim() ? { comment: reviewText.trim() } : {}) });
      }
      setRatedBookings(prev => new Set(prev).add(booking.id));
      setHasRated(true);
      const ratedStars = rating;
      setTimeout(() => {
        setShowRatingModal(false); setRating(0); setReviewText(''); setReviewAnonymous(false);
        recommendAfterRating.offer(providerId, booking.providerName, ratedStars);
      }, 2000);
    } catch (err) { logger.error('[BookingDetail] submit rating failed:', err); Alert.alert(tr('clientBooking.detail.ratingNotSavedTitle'), toUserMessageAllowingDbGuard(err, 'Please try again in a moment.', 'BookingDetailScreen.submitRating')); }
    finally { setIsLoading(false); }
  }, [booking, rating, reviewText, reviewAnonymous, user, recommendAfterRating]);

  /**
   * Record a tip. This previously only set local component state, so the tip was
   * discarded on unmount and the provider never saw it — while the UI said
   * "Thank you for tipping".
   *
   * A tip is its own Stripe payment and payout ledger entry. The webhook is
   * authoritative; the explicit confirmation only makes the usual app path
   * update immediately.
   */
  const handleTipSubmit = useCallback(async () => {
    if (!booking || tipAmount <= 0) { Alert.alert(tr('clientBooking.tip.chooseTitle'), tr('clientBooking.tip.choose')); return; }
    setIsLoading(true);
    try {
      const sheet = await startBookingTipPayment(booking.id, Math.round(tipAmount * 100));
      const { error: initError } = await initPaymentSheet({
        merchantDisplayName: 'Cerviced', returnURL: 'cerviced://stripe-redirect',
        customerId: sheet.customerId, customerEphemeralKeySecret: sheet.ephemeralKeySecret,
        paymentIntentClientSecret: sheet.clientSecret,
        appearance: buildPaymentSheetAppearance(C, C.text),
      });
      if (initError) throw new Error(initError.message || 'Could not open tip payment.');
      const { error: paymentError } = await presentPaymentSheet();
      if (paymentError) {
        if (paymentError.code === 'Canceled') return;
        throw new Error(paymentError.message || 'Your tip did not go through.');
      }
      const tipStatus = await confirmBookingTipPayment(sheet.tipId);
      if (tipStatus === 'succeeded') setTippedBookings(prev => new Set(prev).add(booking.id));
      setShowTipModal(false);
      setSuccessMessage(tipStatus === 'succeeded'
        ? `Your £${tipAmount.toFixed(2)} tip has been sent to ${booking.providerName}.`
        : `Your £${tipAmount.toFixed(2)} tip for ${booking.providerName} is processing. It'll show as tipped once it's through.`);
      setSuccessIcon('✓');
      setShowSuccessModal(true);
      setTimeout(() => setTipAmount(0), 2000);
    } catch (err) {
      logger.error('[BookingDetail] save tip failed:', err);
      Alert.alert('Tip not sent', tr('clientBooking.detail.tryAgainMoment'));
    } finally {
      setIsLoading(false);
    }
  }, [booking, tipAmount, initPaymentSheet, presentPaymentSheet, C]);

  /**
   * Open the real chat thread with this provider.
   *
   * This used to fall back to a local-only composer when providerId was missing:
   * the client typed a message, saw it appear in the thread, and it was never
   * sent anywhere — no DB write, no notification. Now a missing id is resolved
   * from the provider name, and if even that fails we say so instead of
   * pretending the message went through.
   */
  // A request the provider hasn't accepted yet isn't a booking with them, so
  // it opens the same general enquiries chat as Get In Touch on their profile.
  const openProviderChat = useCallback(async (b: ConfirmedBooking) => {
    let providerDbId = b.providerId;
    if (!providerDbId) {
      providerDbId = (await getProviderIdByDisplayName(b.providerName).catch(() => null)) ?? undefined;
    }
    if (!providerDbId) {
      Alert.alert(
        tr('clientBooking.list.chatUnavailableTitle'),
        tr('clientBooking.chatFailed', { name: b.providerName }),
      );
      return;
    }
    navigation.navigate('ProviderChat', {
      providerId: providerDbId,
      providerDbId,
      providerName: b.providerName,
      promptMode: b.status === BookingStatus.PENDING ? 'enquiry' : 'conversation',
    });
  }, [navigation]);

  if (!booking) {
    return (
      <ThemedBackground>
        <SafeAreaView style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }} edges={['bottom', 'left', 'right']}>
          <Text style={{ color: C.sub, fontSize: 16 }}>{tr('clientBooking.detail.notFound')}</Text>
          <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); navigation.goBack(); }} style={{ marginTop: 16 }}>
            <Text style={{ color: C.accent, fontSize: 16 }}>{tr('clientBooking.detail.goBack')}</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </ThemedBackground>
    );
  }

  const payment = calculateBookingPaymentBreakdown(booking);
  const hasBeenRated = ratedBookings.has(booking.id);
  const hasBeenTipped = tippedBookings.has(booking.id);
  // Tipping closes 48 hours after the appointment (the server enforces it too).
  const tipClosed = !hasBeenTipped && !isTipWindowOpen(booking.bookingDate, booking.endTime || booking.bookingTime);
  const isUpcoming = booking.status === BookingStatus.UPCOMING && !booking.isPendingReschedule;
  const isCompleted = booking.status === BookingStatus.COMPLETED;
  const isPending = booking.status === BookingStatus.PENDING;
  // A booking with nothing left to act on: it's reached a terminal state
  // (completed / cancelled / either side's no-show) or its appointment time
  // has already gone by. The TO DO section (intake form, info packs) only
  // makes sense before the appointment, so it's hidden once a booking is past.
  const isPast =
    isCompleted ||
    booking.status === BookingStatus.CANCELLED ||
    booking.status === BookingStatus.NO_SHOW ||
    booking.status === BookingStatus.PROVIDER_NO_SHOW ||
    (!!booking.bookingDate && !!booking.bookingTime &&
      createBookingDateTime(booking.bookingDate, booking.bookingTime).getTime() < Date.now());

  return (
    <ThemedBackground>
      <SafeAreaView style={{ flex: 1 }} edges={['bottom', 'left', 'right']}>
        <ScrollView
          contentContainerStyle={st.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={st.header}>
            {(typeof booking.providerImage === 'string' ? booking.providerImage : booking.providerImage?.uri) ? (
              <ProviderLogoCircle
                providerId={booking.providerId}
                uri={typeof booking.providerImage === 'string' ? booking.providerImage : booking.providerImage.uri}
                style={st.providerImg}
              />
            ) : booking.providerImage ? (
              <Image source={booking.providerImage} style={st.providerImg} contentFit="cover" />
            ) : (
              <View style={[st.providerImg, { backgroundColor: C.accent, alignItems: 'center', justifyContent: 'center' }]}>
                <Text style={{ color: C.onAccent, fontSize: 22, fontWeight: '800' }}>
                  {booking.providerName?.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase() || 'P'}
                </Text>
              </View>
            )}
            <Text style={[st.providerName, { color: C.text }]}>{booking.providerName}</Text>
            <View style={[st.typeBadge, { backgroundColor: C.accent + '22' }]}>
              <Text style={[st.typeText, { color: C.accent }]}>{booking.providerService.toUpperCase()}</Text>
            </View>
          </View>

          <BookingFeeCard
            bookingId={booking.id}
            role="client"
            otherName={booking.providerName}
            refreshKey={String(booking.status)}
            colors={{ card: C.card, text: C.text, sub: C.sub, border: C.border, accent: C.accent, onAccent: C.onAccent }}
            showConfirm={(title, message, buttons) => Alert.alert(title, message, buttons)}
            showAlert={(title, message) => Alert.alert(title, message)}
          />

          {/* Appointment Details */}
          <View style={st.section}>
            <Text style={[st.sectionTitle, { color: C.sub }]}>{tr('clientBooking.detail.section.appointment')}</Text>
            <View style={[st.card, { backgroundColor: C.card, borderColor: C.border }]}>
              {[
                ['Service', booking.serviceName],
                ['Date', formatBookingDisplayDate(booking.bookingDate)],
                ['Time', booking.bookingTime],
                // mapDbBookingToConfirmed derives `duration` from
                // end_time − booking_time, and leaves it '' for the legacy
                // rows written before end_time was required — which rendered
                // as a labelled row with nothing beside it.
                ['Duration', booking.duration || '—'],
              ].map(([label, value]) => (
                <View key={label} style={[st.row, { borderBottomColor: C.border }]}>
                  <Text style={[st.rowLabel, { color: C.sub }]}>{label}</Text>
                  <Text style={[st.rowValue, { color: C.text }]} numberOfLines={2}>{value}</Text>
                </View>
              ))}
              <View style={[st.row, { borderBottomColor: C.border }]}>
                <Text style={[st.rowLabel, { color: C.sub }]}>{tr('clientBooking.detail.row.status')}</Text>
                <View style={[st.statusBadge, { backgroundColor: getStatusColor(booking.status, booking.isPendingReschedule) }]}>
                  <Text style={st.statusText}>
                    {booking.isPendingReschedule
                      ? (booking.rescheduleRequest?.providerAvailableDates ? 'RESCHEDULE OFFERED' : 'RESCHEDULE PENDING')
                      : isDeclinedRequest(booking)
                        ? 'DECLINED'
                        : booking.status.replace('_', ' ').toUpperCase()}
                  </Text>
                </View>
              </View>
              <View style={[st.row, { borderBottomWidth: 0 }]}>
                <Text style={[st.rowLabel, { color: C.sub }]}>{tr('clientBooking.detail.row.price')}</Text>
                <Text style={[st.rowValue, { color: C.text, fontWeight: '700' }]}>£{booking.price.toFixed(2)}</Text>
              </View>
            </View>
          </View>

          {/* Pending confirmation callout */}
          {isPending && (
            <View style={st.section}>
              <View style={{ backgroundColor: 'rgba(255,149,0,0.10)', borderColor: 'rgba(255,149,0,0.30)', borderWidth: 1, borderRadius: 12, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <Ionicons name="time-outline" size={18} color="#FF9500" />
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 13, fontWeight: '600', color: '#FF9500' }}>{tr('clientBooking.detail.awaitingTitle')}</Text>
                  <Text style={{ fontSize: 12, color: C.sub, marginTop: 2, lineHeight: 17 }}>
                    {clientRequestNote(
                      booking.providerName,
                      requestAnswerDeadline(new Date(booking.createdAt), createBookingDateTime(booking.bookingDate, booking.bookingTime)),
                      undefined,
                      booking.paymentStatus === PaymentStatus.AUTHORISED,
                    )}
                  </Text>
                </View>
              </View>
            </View>
          )}

          {/* To-do: nothing shows until the forms and info packs have loaded,
              because most bookings have neither and a loader then promised a
              section that never came. It fades in if there's something to do.
              The intake
              form row stays visible after completion (dimmed, "Completed"
              badge) instead of disappearing — it used to only render while
              status === 'pending', so once submitted there was no way back
              into ClientIntakeFormScreen to see the answers you'd just filled in. */}
          {!isPast && todoLoaded && (todoLoadError || patchTestLoadError) && (
            <View style={st.section}>
              <View style={[st.card, { backgroundColor: C.card, borderColor: C.border, padding: 14, flexDirection: 'row', alignItems: 'center' }]}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: C.text, fontSize: 13, fontWeight: '700' }}>{tr('clientBooking.detail.todo.errorTitle')}</Text>
                  <Text style={{ color: C.sub, fontSize: 12, marginTop: 3 }}>{tr('clientBooking.detail.todo.errorBody')}</Text>
                </View>
                <TouchableOpacity
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setTodoRetryNonce(value => value + 1); }}
                  style={{ marginLeft: 12, paddingHorizontal: 12, paddingVertical: 8 }}
                  activeOpacity={0.7}
                >
                  <Text style={{ color: C.accentText, fontSize: 13, fontWeight: '700' }}>{tr('common.retry')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
          {!isPast && todoLoaded && (bookingIntakeForms.length > 0 || bookingInfoPacks.length > 0 || patchTestBookingId === booking.id) && (
            <View style={st.section}>
              <Text style={[st.sectionTitle, { color: C.sub }]}>{tr('clientBooking.detail.todo.title')}</Text>
              {/* Every form, not just the newest. A provider can send two (Terms
                  & Conditions plus a consultation form); showing only the latest
                  left the other one asked for in the Activity Centre with no way
                  to reach it. Still-to-do forms come first. */}
              {formsToDoFirst(bookingIntakeForms).map(form => {
                const completed = form.status === 'completed';
                return (
                  <TouchableOpacity key={form.id} style={[st.todoCard, { backgroundColor: C.card, borderColor: C.border, opacity: completed ? 0.72 : 1 }]} activeOpacity={0.8}
                    onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); navigation.navigate('ClientIntakeForm', { formId: form.id, bookingId: form.bookingId, serviceName: booking.serviceName }); }}>
                    <Text style={{ fontSize: 20 }}>📋</Text>
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={[{ fontSize: 14, fontWeight: '700', color: C.text }]}>{form.title}</Text>
                      <Text style={[{ fontSize: 12, color: C.sub, marginTop: 2 }]}>
                        {completed ? tr('clientBooking.detail.todo.formSubmitted')
                          : dueByLabel(form.dueAt) ? `Please fill in by ${dueByLabel(form.dueAt)}` : 'Your provider needs this before your appointment'}
                      </Text>
                    </View>
                    <View style={[st.todoBadge, { backgroundColor: completed ? '#34C759' : C.accent }]}>
                      <Text style={[st.todoBadgeText, { color: completed ? '#FFF' : C.onAccent }]}>{completed ? tr('clientBooking.status.completed') : tr('common.required')}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
              {bookingInfoPacks.map(pack => (
                <TouchableOpacity key={pack.id} style={[st.todoCard, { backgroundColor: C.card, borderColor: C.border, opacity: pack.viewedAt ? 0.72 : 1 }]} activeOpacity={0.8}
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                    setViewingPack(pack);
                    if (!pack.viewedAt) {
                      markInfoPackViewed(pack.id).catch(error => logger.error('[BookingDetail] mark info pack read failed:', error));
                      setBookingInfoPacks(prev => prev.map(p => p.id === pack.id ? { ...p, viewedAt: new Date().toISOString() } : p));
                    }
                  }}>
                  <Text style={{ fontSize: 20 }}>📄</Text>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[{ fontSize: 14, fontWeight: '700', color: C.text }]}>{pack.title}</Text>
                    <Text style={[{ fontSize: 12, color: C.sub, marginTop: 2 }]}>{tr('clientBooking.detail.todo.infoPack')}</Text>
                  </View>
                  {!pack.viewedAt && <View style={[st.todoBadge, { backgroundColor: '#34C759' }]}><Text style={st.todoBadgeText}>{tr('common.new')}</Text></View>}
                </TouchableOpacity>
              ))}
              {patchTestBookingId === booking.id && (
                <TouchableOpacity style={[st.todoCard, { backgroundColor: C.card, borderColor: C.border }]} activeOpacity={0.8}
                  accessibilityRole="button"
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); openProviderChat(booking).catch(error => logger.error('[BookingDetail] open chat for patch test failed:', error)); }}>
                  <Text style={{ fontSize: 20 }}>🧪</Text>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={[{ fontSize: 14, fontWeight: '700', color: C.text }]}>{tr('clientBooking.detail.todo.patchTestTitle')}</Text>
                    <Text style={[{ fontSize: 12, color: C.sub, marginTop: 2 }]}>{tr('clientBooking.detail.todo.patchTestBody', { provider: booking.providerName })}</Text>
                  </View>
                </TouchableOpacity>
              )}
            </View>
          )}

          {/* Add-ons */}
          {(booking.addOns?.length ?? 0) > 0 && (
            <View style={st.section}>
              <Text style={[st.sectionTitle, { color: C.sub }]}>ADD-ONS ({booking.addOns!.length})</Text>
              <View style={[st.card, { backgroundColor: C.card, borderColor: C.border }]}>
                {booking.addOns!.map((a, i) => (
                  <View key={i} style={[st.row, { borderBottomColor: C.border, borderBottomWidth: i < booking.addOns!.length - 1 ? StyleSheet.hairlineWidth : 0 }]}>
                    <Text style={[st.rowLabel, st.addOnLabel, { color: C.sub }]}>{a.name}</Text>
                    <Text style={[st.rowValue, st.addOnValue, { color: C.text }]}>+£{a.price.toFixed(2)}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Payment */}
          <View style={st.section}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <Text style={[st.sectionTitle, { color: C.sub }]}>{tr('clientBooking.detail.section.payment')}</Text>
              {/* A dotted-outline pill so it reads as a button, not a stray
                  coloured word beside the heading. */}
              <TouchableOpacity
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowReceipt(v => !v); }}
                activeOpacity={0.5}
                accessibilityRole="button"
                accessibilityLabel={tr(showReceipt ? 'clientBooking.detail.hideReceiptA11y' : 'clientBooking.detail.viewReceiptA11y')}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                style={[st.receiptButton, { borderColor: C.accent }]}
              >
                <Text style={{ color: C.accentText, fontSize: 13, fontWeight: '600' }}>{showReceipt ? tr('clientBooking.detail.hideReceipt') : tr('clientBooking.detail.viewReceipt')}</Text>
              </TouchableOpacity>
            </View>
            {/* What came back or was kept after a cancellation — at the top so
                it reads before the original totals, in both the summary and
                the full-receipt view. */}
            {refundOutcome && (
              <View style={[st.refundNotice, { backgroundColor: C.card, borderColor: C.border }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <Ionicons name={refundOutcome.title === 'Refund pending' ? 'time-outline' : refundOutcome.title === 'Refunded' ? 'checkmark-circle-outline' : 'shield-checkmark-outline'} size={15} color={refundOutcome.title === 'Refund pending' ? '#FF9500' : refundOutcome.title === 'Refunded' ? '#34C759' : C.accentText} />
                  <Text style={{ color: C.text, fontWeight: '700', fontSize: 14 }}>{refundOutcome.title}</Text>
                </View>
                <Text style={{ color: C.sub, fontSize: 13, lineHeight: 18 }}>{refundOutcome.message}</Text>
                {refundOutcome.rows.map(r => (
                  <View key={r.label} style={st.rcptRow}>
                    <Text style={{ color: C.sub, fontSize: 13 }}>{r.label}</Text>
                    <Text style={{ color: C.text, fontSize: 13, fontWeight: '600' }}>{r.amount < 0 ? '−' : ''}£{Math.abs(r.amount).toFixed(2)}</Text>
                  </View>
                ))}
              </View>
            )}
            {refundTimeline && (
              <View style={[st.refundNotice, { backgroundColor: C.card, borderColor: C.border }]}>
                <Text style={{ color: C.text, fontWeight: '700', fontSize: 14, marginBottom: 4 }}>{tr('clientBooking.detail.refundRequest')}</Text>
                <RefundRequestSteps steps={refundTimeline} colors={C} />
              </View>
            )}
            {!showReceipt ? (
              <View style={[st.card, { backgroundColor: C.card, borderColor: C.border }]}>
                <View style={st.row}><Text style={[st.rowLabel, { color: C.sub }]}>{tr('clientBooking.sheet.total')}</Text><Text style={[st.rowValue, { color: C.text }]}>£{payment.total.toFixed(2)}</Text></View>
                <View style={st.row}><Text style={[st.rowLabel, { color: C.sub }]}>{payment.paidLabel}</Text><Text style={[st.rowValue, { color: payment.paidAmount > 0 ? '#34C759' : C.sub }]}>£{payment.paidAmount.toFixed(2)}</Text></View>
                {/* Three rows: Total, Paid (what left the card, fee included)
                    and Due at Appointment. Paid + Due = Total. */}
                <View style={[st.row, { borderBottomWidth: 0 }]}><Text style={[st.rowLabel, { color: C.sub }]}>{tr('clientBooking.detail.dueAtAppointment')}</Text><Text style={[st.rowValue, { color: payment.remainingBalance > 0 ? '#FF9500' : C.sub }]}>£{payment.remainingBalance.toFixed(2)}</Text></View>
              </View>
            ) : (
              <View style={[st.receiptContainer, { backgroundColor: C.surface }]}>
                <View style={[st.receiptPaper, { backgroundColor: C.card, borderColor: C.border }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 12, position: 'relative' }}>
                    <Text style={{ fontSize: 16, fontWeight: '700', letterSpacing: 1, color: C.text, textAlign: 'center' }}>{tr('clientBooking.detail.receiptTitle')}</Text>
                    <TouchableOpacity
                      onPress={async () => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        try {
                          const shared = await shareReceipt(booking);
                          if (!shared) Alert.alert(tr('clientBooking.detail.shareUnavailableTitle'), tr('clientBooking.detail.shareUnavailable'));
                        } catch (err) {
                          logger.error('[BookingDetail] share receipt failed:', err);
                          Alert.alert(tr('clientBooking.detail.receiptUnavailableTitle'), tr('clientBooking.detail.receiptUnavailable'));
                        }
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      style={{ position: 'absolute', right: 0, width: 32, height: 32, borderRadius: 16, backgroundColor: C.iconBg, alignItems: 'center', justifyContent: 'center' }}
                    >
                      <Ionicons name="share-outline" size={16} color={C.text} />
                    </TouchableOpacity>
                  </View>

                  <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginVertical: 8 }} />

                  {/* Booking */}
                  {[['Service', booking.serviceName], ['Date', booking.bookingDate ? formatBookingDisplayDate(booking.bookingDate) : booking.bookingDate], ['Time', booking.bookingTime]].map(([l, v]) => (
                    <View key={l} style={st.rcptRow}>
                      <Text style={{ color: C.sub, fontSize: 13 }}>{l}</Text>
                      <Text style={{ color: C.text, fontSize: 13, flexShrink: 1, textAlign: 'right', marginLeft: 12 }} numberOfLines={2}>{v}</Text>
                    </View>
                  ))}

                  <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginVertical: 8 }} />

                  {/* Itemised breakdown: the service by name, its add-ons
                      indented under it (then a Subtotal, only when there are
                      add-ons), and the platform fee in lighter text. Nothing
                      above Total is a payment — the deposit sits below it,
                      with Paid. */}
                  <View style={st.rcptRow}>
                    <Text style={{ color: C.text, fontSize: 13, fontWeight: '600', flexShrink: 1, marginRight: 12 }} numberOfLines={2}>{booking.serviceName || 'Service'}</Text>
                    <Text style={{ color: C.text, fontSize: 13, fontWeight: '600' }}>£{payment.listPrice.toFixed(2)}</Text>
                  </View>
                  {(booking.addOns ?? []).map((a, i) => (
                    <View key={`ao-${i}`} style={[st.rcptRow, st.rcptAddOnRow]}>
                      <Text style={{ color: C.sub, fontSize: 13, flexShrink: 1, marginRight: 12 }}>+ {a.name}</Text>
                      <Text style={{ color: C.sub, fontSize: 13 }}>£{a.price.toFixed(2)}</Text>
                    </View>
                  ))}
                  {payment.promoDiscount > 0 && (
                    <View style={st.rcptRow}>
                      <Text style={{ color: C.sub, fontSize: 13 }}>{tr('cart.promoDiscount')}</Text>
                      <Text style={{ color: C.sub, fontSize: 13 }}>−£{payment.promoDiscount.toFixed(2)}</Text>
                    </View>
                  )}
                  {payment.loyaltyDiscount > 0 && (
                    <View style={st.rcptRow}>
                      <Text style={{ color: C.sub, fontSize: 13 }}>{tr('cart.loyaltyReward')}</Text>
                      <Text style={{ color: C.sub, fontSize: 13 }}>−£{payment.loyaltyDiscount.toFixed(2)}</Text>
                    </View>
                  )}
                  {payment.addOnsTotal > 0 && (
                    <View style={st.rcptRow}>
                      <Text style={{ color: C.text, fontSize: 13 }}>{tr('clientBooking.detail.receipt.subtotal')}</Text>
                      <Text style={{ color: C.text, fontSize: 13 }}>£{payment.subtotal.toFixed(2)}</Text>
                    </View>
                  )}
                  {payment.serviceCharge > 0 && (
                    <View style={st.rcptRow}>
                      <Text style={{ color: C.sub, fontSize: 12 }}>{tr('clientBooking.detail.platformFee')}</Text>
                      <Text style={{ color: C.sub, fontSize: 12 }}>£{payment.serviceCharge.toFixed(2)}</Text>
                    </View>
                  )}

                  <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginVertical: 8 }} />

                  {/* Totals */}
                  <View style={st.rcptRow}>
                    <Text style={{ color: C.text, fontWeight: '700', fontSize: 15 }}>{tr('clientBooking.sheet.total')}</Text>
                    <Text style={{ color: C.text, fontWeight: '700', fontSize: 15 }}>£{payment.total.toFixed(2)}</Text>
                  </View>

                  <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginVertical: 8 }} />

                  {/* The deposit is part of the price, so it's listed here
                      with what was paid, never added above Total. Paid says
                      it includes the fee whenever a deposit line sits next to
                      it, so the two figures don't look like they disagree. */}
                  {payment.depositPaid > 0 && (
                    <View style={st.rcptRow}>
                      <Text style={{ color: C.sub, fontSize: 13 }}>{tr('clientBooking.detail.depositPaid')}</Text>
                      <Text style={{ color: C.text, fontSize: 13, fontWeight: '600' }}>£{payment.depositPaid.toFixed(2)}</Text>
                    </View>
                  )}
                  <View style={st.rcptRow}>
                    <Text style={{ color: C.sub, fontSize: 13 }}>{payment.depositPaid > 0 && !payment.isHeld ? tr('clientBooking.detail.paidInclFee') : payment.paidLabel}</Text>
                    <Text style={{ color: payment.paidAmount > 0 ? '#34C759' : C.sub, fontSize: 13, fontWeight: '600' }}>£{payment.paidAmount.toFixed(2)}</Text>
                  </View>
                  <View style={st.rcptRow}>
                    <Text style={{ color: C.sub, fontSize: 13 }}>{tr('clientBooking.detail.dueAtAppointment')}</Text>
                    <Text style={{ color: payment.remainingBalance > 0 ? '#FF9500' : C.sub, fontSize: 13, fontWeight: '600' }}>£{payment.remainingBalance.toFixed(2)}</Text>
                  </View>
                  <View style={st.rcptRow}>
                    <Text style={{ color: C.sub, fontSize: 13 }}>{tr('clientBooking.detail.receipt.paymentMethod')}</Text>
                    <Text style={{ color: C.text, fontSize: 13, fontWeight: '600' }}>
                      {paymentMethodLabel(booking)}
                    </Text>
                  </View>

                  {payment.isPaidInFull && (
                    <View style={st.receiptFullyPaidBadge}>
                      <Text style={st.receiptFullyPaidText}>{tr('clientBooking.detail.receipt.paidInFull')}</Text>
                    </View>
                  )}
                  {/* A booking the provider added for you never went through
                      checkout, so there is nothing paid to receipt yet —
                      say so plainly rather than leaving a £0.00 "paid" line
                      to be read as an error. */}
                  {payment.isUnpaid && payment.remainingBalance > 0 && (
                    <Text style={{ color: C.sub, fontSize: 11, textAlign: 'center', marginTop: 10, lineHeight: 16 }}>
                      No payment has been taken through CERVICED for this booking.
                      Payment is arranged directly with {booking.providerName}.
                    </Text>
                  )}

                  <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginVertical: 8 }} />

                  <View style={{ alignItems: 'center' }}>
                    <Text style={{ color: C.sub, fontSize: 10, marginBottom: 2 }}>REF: {formatBookingRef(booking)}</Text>
                    <Text style={{ color: C.sub, fontSize: 10 }}>
                      {formatShortDate(new Date(booking.createdAt))}, {formatTime12(new Date(booking.createdAt))}
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </View>

          {/* The client's own notes — nothing else is folded in here (the
              provider's booking_instructions moved down to their policy
              card, and health data is never copied in; see CartScreen). */}
          {booking.notes && (
            <View style={st.section}>
              <Text style={[st.sectionTitle, { color: C.sub }]}>{tr('clientBooking.detail.section.notes')}</Text>
              <View style={[st.card, { backgroundColor: C.card, borderColor: C.border }]}>
                <Text style={{ color: C.text, fontSize: 14, lineHeight: 20, padding: 16 }}>{booking.notes}</Text>
              </View>
            </View>
          )}

          {/* Provider's cancellation/booking policy — the exact terms this
              client agreed to at checkout (policySnapshot), or the
              provider's current policy as a fallback for bookings made
              before that was captured. Hidden on past bookings (like the
              policy image below): the policy only matters while there are
              still actions to take on the booking. */}
          {!isPast && policyRows.length > 0 && (
            <View style={st.section}>
              <Text style={[st.sectionTitle, { color: C.sub }]}>
                {booking.providerName}'S POLICY
              </Text>
              <View style={[st.card, { backgroundColor: C.card, borderColor: C.border }]}>
                {policyRows.map((row, i) => (
                  <View
                    key={row.label}
                    style={[st.row, i === policyRows.length - 1 && { borderBottomWidth: 0 }]}
                  >
                    <Text style={[st.rowLabel, { color: C.sub, flex: 0.35 }]}>{row.label}</Text>
                    <View style={{ flex: 0.65 }}>
                      <Text style={[st.rowValue, { color: C.text, flex: undefined }]}>
                        {row.value}{row.tag ? `  ·  ${row.tag}` : ''}
                      </Text>
                      {row.notes?.map(note => (
                        <Text key={note} style={[st.rowValue, { color: C.sub, flex: undefined, fontSize: 12, fontWeight: '400', marginTop: 3 }]}>
                          {note}
                        </Text>
                      ))}
                    </View>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* The provider's optional "Detailed Policy Image" — the same
              reference document shown as a pop-up on their profile, surfaced
              here for an upcoming booking so the client can re-read the full
              policy without going back to the profile. Live (not snapshotted):
              it's a document to read, not a term frozen at checkout. Hidden on
              past bookings, which have nothing left to act on. */}
          {!isPast && policyPages.length > 0 && (
            <View style={st.section}>
              <Text style={[st.sectionTitle, { color: C.sub }]}>
                {booking.providerName}'S FULL POLICY
              </Text>
              <TouchableOpacity
                style={[st.card, { backgroundColor: C.card, borderColor: C.border, flexDirection: 'row', alignItems: 'center', padding: 14 }]}
                activeOpacity={0.8}
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowPolicyImage(true); }}
                accessibilityRole="button"
                accessibilityLabel={tr('clientBooking.detail.viewFullPolicy')}
              >
                <Ionicons name="document-text-outline" size={20} color={C.accent} />
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={{ fontSize: 14, fontWeight: '700', color: C.text }}>{tr('clientBooking.detail.viewFullPolicy')}</Text>
                  <Text style={{ fontSize: 12, color: C.sub, marginTop: 2 }}>{booking.providerName} shared a detailed policy document</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={C.sub} />
              </TouchableOpacity>
            </View>
          )}

          {/* The provider's own written T&Cs, exactly as shown when this
              client ticked "I agree" — frozen at booking time, so a provider
              editing their terms afterwards cannot change what this booking
              says was agreed. Absent on bookings made before 2026-08-26 and
              on any where the provider had written no terms. Hidden on past
              bookings, like the policy above: the record stays on the
              booking, it just isn't shown once nothing is left to act on. */}
          {!isPast && agreedTerms && (
            <View style={st.section}>
              <Text style={[st.sectionTitle, { color: C.sub }]}>TERMS YOU AGREED TO</Text>
              <View style={[st.card, { backgroundColor: C.card, borderColor: C.border }]}>
                <Text style={{ color: C.text, fontSize: 14, fontWeight: '700', paddingHorizontal: 16, paddingTop: 16 }}>
                  {agreedTerms.title}
                </Text>
                <Text style={{ color: C.text, fontSize: 14, lineHeight: 20, padding: 16 }}>
                  {agreedTerms.body}
                </Text>
              </View>
            </View>
          )}

          {/* The provider's own instructions — its own section, not folded
              into the policy card above and not into the client's notes
              above that. It sits next to the policy because both come from
              the provider, but it isn't a term the client agreed to at
              checkout, which is all the policy card is. */}
          {!!booking.bookingInstructions && (
            <View style={st.section}>
              <Text style={[st.sectionTitle, { color: C.sub }]}>
                {booking.providerName}'S INSTRUCTIONS
              </Text>
              <View style={[st.card, { backgroundColor: C.card, borderColor: C.border }]}>
                <Text style={{ color: C.text, fontSize: 14, lineHeight: 20, padding: 16 }}>{booking.bookingInstructions}</Text>
              </View>
            </View>
          )}

          {/* Contact & Location */}
          {booking.status !== BookingStatus.COMPLETED && booking.status !== BookingStatus.CANCELLED && (
            <View style={st.section}>
              <Text style={[st.sectionTitle, { color: C.sub }]}>{tr('clientBooking.detail.section.contact')}</Text>
              <View style={[st.card, { backgroundColor: C.card, borderColor: C.border }]}>
                <View style={[st.row, { borderBottomColor: C.border }]}>
                  <Text style={[st.rowLabel, { color: C.sub }]}>{tr('clientBooking.detail.contactProvider')}</Text>
                  <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); (booking.status === BookingStatus.PENDING ? void openProviderChat(booking) : void openContactSheet(booking)); }} style={[st.actionChip, { backgroundColor: C.accent, flexDirection: 'row', alignItems: 'center', gap: 5 }]} activeOpacity={0.7}>
                    <Ionicons name="chatbubble-ellipses-outline" size={14} color={C.onAccent} />
                    <Text style={{ color: C.onAccent, fontSize: 12, fontWeight: '600' }}>{tr('clientBooking.list.contact')}</Text>
                  </TouchableOpacity>
                </View>
                <View style={[st.row, { borderBottomWidth: 0 }]}>
                  <Text style={[st.rowLabel, { color: C.sub }]}>{isMobile ? tr('clientBooking.detail.yourAddress') : tr('clientBooking.detail.location')}</Text>
                  {isMobile ? (
                    booking.clientAddress ? (
                      <Text style={[st.rowValue, { color: C.text }]}>{booking.clientAddress}</Text>
                    ) : (
                      // Mobile, but the client never gave an address — they
                      // send it through Messages. Never the release countdown:
                      // the provider's address isn't what's missing here.
                      <Text style={[st.rowValue, { color: C.sub, fontStyle: 'italic' }]}>
                        {tr('clientBooking.detail.sendAddress', { provider: booking.providerName })}
                      </Text>
                    )
                  ) : isPending ? (
                    // A request isn't a booking yet, so there's no location
                    // to go to until the provider accepts it.
                    <Text style={[st.rowValue, { color: C.sub, fontStyle: 'italic' }]}>TBA</Text>
                  ) : hasDirectionsDestination(booking) ? (
                    <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); openInMaps(booking); }} activeOpacity={0.7} style={{ flex: 0.6 }}>
                      <Text style={[st.rowValue, { color: C.accent, flex: undefined }]}>{booking.address}</Text>
                    </TouchableOpacity>
                  ) : (
                    <Text style={[st.rowValue, { color: C.sub, fontStyle: 'italic' }]}>
                      {addrCountdown ? tr('clientBooking.detail.availableIn', { time: addrCountdown }) : tr('clientBooking.list.addressTbc')}
                    </Text>
                  )}
                </View>
                {!isMobile && !isPending && !!booking.howToGetThere && !isAddressPending(booking.address) && (
                  <View style={[st.row, { borderBottomWidth: 0, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: C.border, alignItems: 'flex-start' }]}>
                    <Text style={[st.rowLabel, { color: C.sub }]}>{tr('clientBooking.detail.arrivalDetails')}</Text>
                    <Text style={[st.rowValue, { color: C.text }]}>{booking.howToGetThere}</Text>
                  </View>
                )}
              </View>
            </View>
          )}

          {/* Reschedule status banner */}
          {booking.isPendingReschedule && (
            <View style={st.section}>
              <View style={[st.rescheduleBanner, { backgroundColor: C.card, borderColor: C.accent }]}>
                <Text style={[{ fontSize: 14, fontWeight: '700', color: C.accent, marginBottom: 4 }]}>
                  {booking.rescheduleRequest?.providerAvailableDates
                    ? (booking.rescheduleRequest.requestedBy === 'provider' ? 'New Time Offered' : 'Available Times Received')
                    : tr('clientBooking.detail.reschedule.requested')}
                </Text>
                <Text style={{ fontSize: 13, color: C.sub }}>
                  {booking.rescheduleRequest?.providerAvailableDates
                    ? (booking.rescheduleRequest.requestedBy === 'provider'
                        ? `${booking.providerName} has offered a new available time for this booking. Tap Reschedule Now to confirm the new date.`
                        : `${booking.providerName} has responded with available times. Tap Reschedule Now to confirm.`)
                    : tr('clientBooking.reschedule.waitingFor', { name: booking.providerName })}
                </Text>
                {/* Until when. The client's window starts when the provider
                    offers times (updated_at); the provider's when the client
                    asked. Same anchors the expiry cron uses. */}
                {(() => {
                  const offered = !!booking.rescheduleRequest?.providerAvailableDates;
                  const by = rescheduleReplyBy(offered ? booking.rescheduleRequest?.providerRespondedAt : booking.rescheduleRequest?.requestedAt);
                  if (!by) return null;
                  return (
                    <Text style={{ fontSize: 13, color: C.text, fontWeight: '600', marginTop: 6 }}>
                      {offered
                        ? tr('clientBooking.reschedule.youHaveUntil', { time: by })
                        : tr('clientBooking.reschedule.theyHaveUntil', { provider: booking.providerName, time: by })}
                    </Text>
                  );
                })()}
                {booking.rescheduleRequest?.providerAvailableDates && !!booking.rescheduleRequest.providerNote && (
                  <Text style={{ fontSize: 13, color: C.text, marginTop: 8, lineHeight: 19 }}>
                    {tr('clientBooking.reschedule.noteFrom', { name: booking.providerName, note: booking.rescheduleRequest.providerNote ?? '' })}
                  </Text>
                )}
                {booking.rescheduleRequest?.providerAvailableDates && (
                  <Text style={{ fontSize: 12, color: C.sub, marginTop: 6 }}>
                    {booking.rescheduleRequest.cancelIfDeclined
                      ? 'If you decline, this booking will be cancelled and any payment refunded in full.'
                      : tr('clientBooking.reschedule.declineKeepsOn', { date: formatBookingDisplayDate(booking.bookingDate) })}
                  </Text>
                )}
                {/* Show what was actually requested — previously not surfaced
                    anywhere after submission (requestedDates/requestedTimes
                    come from booking_reschedule_requests via
                    applyRescheduleRequestRow() in bookingService.ts). */}
                {!(booking as any).rescheduleRequest?.providerAvailableDates &&
                  !!(booking as any).rescheduleRequest?.requestedDates?.length && (
                  <View style={{ marginTop: 8 }}>
                    {((booking as any).rescheduleRequest.requestedDates as string[]).map((d: string, i: number) => {
                      const t = (booking as any).rescheduleRequest.requestedTimes?.[i];
                      return (
                        <Text key={`${d}-${i}`} style={{ fontSize: 12, color: C.text, fontWeight: '600', marginTop: 2 }}>
                          {formatTime12Safe(t) ? tr('clientBooking.reschedule.youRequestedAt', { date: formatBookingDisplayDate(d), time: formatTime12Safe(t) ?? '' }) : tr('clientBooking.reschedule.youRequestedDate', { date: formatBookingDisplayDate(d) })}
                        </Text>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>
          )}

          {/* Action Buttons */}
          <View style={st.actions}>
            {isPending && (
              <TouchableOpacity style={[st.cancelBtn, { borderColor: C.border }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowCancelModal(true); }} activeOpacity={0.7}>
                <Text style={[st.cancelBtnText, { color: '#F44336' }]}>{tr('clientBooking.detail.declineRequest')}</Text>
              </TouchableOpacity>
            )}
            {isUpcoming && (
              <View style={{ flexDirection: 'row', gap: 12 }}>
                {!hasStarted && (
                  <TouchableOpacity style={[st.cancelBtn, { borderColor: C.border, flex: 1 }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowCancelModal(true); }} activeOpacity={0.7}>
                    <Text style={[st.cancelBtnText, { color: '#F44336' }]}>{tr('common.cancel')}</Text>
                  </TouchableOpacity>
                )}
                {/* After the start time, same day: in Cancel's place. The
                    RPC re-checks the same day and time in UK time. */}
                {canMarkProviderNoShow && (
                  <TouchableOpacity
                    style={[st.cancelBtn, { borderColor: C.border, flex: 1 }]}
                    onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowProviderNoShowModal(true); }}
                    disabled={isLoading}
                    activeOpacity={0.7}
                  >
                    <Text style={[st.cancelBtnText, { color: '#FF9800' }]}>{tr('clientBooking.detail.providerNoShow')}</Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity style={[st.primaryBtn, { flex: 1, backgroundColor: C.accent }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); void handleReschedulePress(); }} activeOpacity={0.7}>
                  <Text style={[st.primaryBtnText, { color: C.onAccent }]}>{tr('clientBooking.detail.reschedule')}</Text>
                </TouchableOpacity>
              </View>
            )}
            {booking.isPendingReschedule && (
              <View style={{ flexDirection: 'row', gap: 12 }}>
                <TouchableOpacity style={[st.cancelBtn, { borderColor: C.border, flex: 1 }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowCancelModal(true); }} activeOpacity={0.7}>
                  <Text style={[st.cancelBtnText, { color: '#F44336' }]}>{tr('clientBooking.detail.cancelBooking')}</Text>
                </TouchableOpacity>
                {(booking as any).rescheduleRequest?.providerAvailableDates && (
                  <TouchableOpacity style={[st.primaryBtn, { flex: 1, backgroundColor: C.accent }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); navigation.navigate('Reschedule', { bookingId: booking.id }); }} activeOpacity={0.7}>
                    <Text style={[st.primaryBtnText, { color: C.onAccent }]}>{tr('clientBooking.detail.rescheduleNow')}</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
            {/* Rate / Tip / Book Again — same treatment as the identical trio
                on the map screen's appointment cards (BookingsScreen): a
                tinted fill with a matching solid border per action, rather
                than three solid accent-filled blocks that read as one
                undifferentiated bar. Colours are BookingsScreen's exact
                values; only the type scales up, since this row is
                full-width here and 9pt would be unreadable at this size. */}
            {isCompleted && (
              <View style={{ flexDirection: 'row', gap: 8 }}>
                <TouchableOpacity
                  style={[st.mapActionBtn, { backgroundColor: C.accentDim, borderColor: C.accent }, hasBeenRated && st.mapActionBtnDisabled, hasBeenRated && { backgroundColor: isDarkMode ? '#48484A' : '#E0E0E0' }]}
                  disabled={hasBeenRated}
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowRatingModal(true); }}
                  activeOpacity={0.7}
                >
                  <Text style={[st.mapActionBtnText, { color: C.text }]}>{hasBeenRated ? tr('clientBooking.list.rated') : tr('clientBooking.list.rate')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[st.mapActionBtn, { backgroundColor: '#4CAF5050', borderColor: '#2b6a2eff' }, (hasBeenTipped || tipClosed) && st.mapActionBtnDisabled, (hasBeenTipped || tipClosed) && { backgroundColor: isDarkMode ? '#48484A' : '#E0E0E0' }]}
                  disabled={hasBeenTipped || tipClosed}
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowTipModal(true); }}
                  activeOpacity={0.7}
                >
                  <Text style={[st.mapActionBtnText, { color: C.text }]}>{hasBeenTipped ? tr('clientBooking.list.tipped') : tipClosed ? 'Tip closed' : 'Tip'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[st.mapActionBtn, { backgroundColor: '#f28f0c58', borderColor: '#b9550dff' }, rebookBusy && st.mapActionBtnDisabled]}
                  disabled={rebookBusy}
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); handleRebook(booking); }}
                  activeOpacity={0.7}
                >
                  {rebookBusy ? <ActivityIndicator size="small" color={C.text} /> : <Text style={[st.mapActionBtnText, { color: C.text }]}>{tr('clientBooking.list.bookAgain')}</Text>}
                </TouchableOpacity>
              </View>
            )}
            {isCompleted && (
              <RecommendBookingButton
                userId={user?.id ?? null}
                providerId={booking.providerId}
                providerName={booking.providerName}
                refreshKey={recommendRefresh}
                textColour={C.text}
                borderColour={C.border}
                onError={showRecommendError}
              />
            )}
            {/* A no-show recorded against this client. The status itself is
                terminal and stays exactly as it is — disputing does not undo
                it. What it does is stop the no-show hardening into a
                permanent reliability count against them, tell the provider,
                and put it in front of a human at support. */}
            {canDispute && (
              <TouchableOpacity
                style={[st.cancelBtn, { borderColor: C.border, marginTop: 12 }]}
                onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowDisputeModal(true); }}
                activeOpacity={0.7}
              >
                <Text style={[st.cancelBtnText, { color: '#FF9800' }]}>{tr('clientBooking.detail.disputeNoShow')}</Text>
              </TouchableOpacity>
            )}
            {!!booking.noShowDisputedAt && (
              <Text style={{ marginTop: 12, fontSize: 13, color: C.sub, textAlign: 'center' }}>
                You disputed this no-show. {booking.providerName} has been told and support has a copy.
              </Text>
            )}
          </View>

          <View style={{ height: 40 }} />
        </ScrollView>

        {/* ─── Policy Image ─── the provider's detailed policy document,
            scrollable when it's long; the same viewer as their profile. */}
        <FullImageViewer uris={policyPages} visible={showPolicyImage} onClose={() => setShowPolicyImage(false)} label={tr('clientBooking.policyDocument')} />

        {/* ─── Cancel Modal ───────────────────────────────────────────────
            Same modal handles both states: the normal "are you sure" ask,
            and — when isPastCancellationWindow is true — a heads-up that
            cancelling inside the provider's notice window may be subject to
            their policy. Either way the Cancel button calls handleCancelBooking
            and the cancel goes through: cancel_own_booking() no longer blocks
            on the notice window (it only records a late cancel against the
            client's reliability). Its catch still surfaces the guards that do
            genuinely stop a cancel ("can no longer be cancelled"). */}
        <Modal visible={showCancelModal} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => setShowCancelModal(false)}>
          <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
            <View style={st.overlay}>
              <View style={[st.sheetContent, { backgroundColor: C.surfaceRaised }]}>
                {cancelConfirm.warning ? (
                  <Text style={{ fontSize: 40, textAlign: 'center', marginBottom: 12 }}>⚠️</Text>
                ) : null}
                <Text style={[st.sheetTitle, { color: C.text }, cancelConfirm.warning && { textAlign: 'center' }]}>{cancelConfirm.title}</Text>
                <Text
                  style={[
                    st.sheetSub,
                    { color: cancelConfirm.emphasiseBody ? C.text : C.sub },
                    cancelConfirm.warning && { textAlign: 'center' },
                    cancelConfirm.emphasiseBody && { fontWeight: '600' },
                  ]}
                >
                  {cancelConfirm.body}
                </Text>
                <View style={[st.sheetBtns, cancelConfirm.warning && { marginTop: 16 }]}>
                  <TouchableOpacity style={[st.sheetBtn, { backgroundColor: C.card, borderColor: C.border }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowCancelModal(false); }} disabled={isLoading} activeOpacity={0.7}>
                    <Text style={{ color: C.text, fontWeight: '600', textAlign: 'center' }}>{cancelConfirm.keepLabel}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[st.sheetBtn, { backgroundColor: '#F44336' }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}); handleCancelBooking(); }} disabled={isLoading} activeOpacity={0.7}>
                    {isLoading ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={{ color: '#FFF', fontWeight: '600', textAlign: 'center' }}>{cancelConfirm.confirmLabel}</Text>}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          </TouchableWithoutFeedback>
        </Modal>

        {/* ─── Success Modal ─── */}
        <Modal visible={showSuccessModal} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent
          onRequestClose={() => { setShowSuccessModal(false); if (shouldNavigateToCart) { setShouldNavigateToCart(false); navigation.getParent()?.navigate('Cart'); } }}>
          <View style={st.overlay}>
            <View style={[st.sheetContent, { backgroundColor: C.surfaceRaised }]}>
              <Text style={{ fontSize: 40, textAlign: 'center', marginBottom: 12 }}>{successIcon}</Text>
              <Text style={[st.sheetTitle, { color: C.text }]}>{successIcon === '✓' ? tr('clientBooking.notice.success') : tr('clientBooking.notice.notice')}</Text>
              <Text style={[st.sheetSub, { color: C.sub }]}>{successMessage}</Text>
              {/* sheetBtn is `flex:1`, meant to share a sheetBtns row with a
                  sibling — used alone (even with alignSelf:'stretch') it has
                  no row to fill and Yoga collapses it, so the button barely
                  rendered / wasn't reliably tappable. Wrapping it in the row
                  gives flex:1 something to fill again. */}
              <View style={[st.sheetBtns, { marginTop: 16 }]}>
                <TouchableOpacity style={[st.sheetBtn, { backgroundColor: C.accent }]}
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowSuccessModal(false); if (shouldNavigateToCart) { setShouldNavigateToCart(false); navigation.getParent()?.navigate('Cart'); } }} activeOpacity={0.7}>
                  <Text style={{ color: C.onAccent, fontWeight: '600', textAlign: 'center' }}>{tr('common.gotIt')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ─── Cooldown Modal ─── */}
        <Modal visible={showCooldownModal} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => setShowCooldownModal(false)}>
          <View style={st.overlay}>
            <View style={[st.sheetContent, { backgroundColor: C.surfaceRaised }]}>
              <Text style={{ fontSize: 40, textAlign: 'center', marginBottom: 12 }}>⚠️</Text>
              <Text style={[st.sheetTitle, { color: C.text }]}>{tr('clientBooking.detail.cannotReschedule')}</Text>
              <Text style={[st.sheetSub, { color: C.sub }]}>{cooldownMessage}</Text>
              <View style={[st.sheetBtns, { marginTop: 16 }]}>
                <TouchableOpacity style={[st.sheetBtn, { backgroundColor: C.accent }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowCooldownModal(false); }} activeOpacity={0.7}>
                  <Text style={{ color: C.onAccent, fontWeight: '600', textAlign: 'center' }}>{tr('common.gotIt')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ─── Late Reschedule Modal ───
            Shown before the Reschedule screen when the client is already
            inside the cancellation window. Rescheduling stays allowed; this
            only says what it keeps in place. */}
        <Modal visible={lateRescheduleNoticeHrs != null} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => setLateRescheduleNoticeHrs(null)}>
          <View style={st.overlay}>
            <View style={[st.sheetContent, { backgroundColor: C.surfaceRaised }]}>
              <Text style={{ fontSize: 40, textAlign: 'center', marginBottom: 12 }}>⚠️</Text>
              <Text style={[st.sheetTitle, { color: C.text, textAlign: 'center' }]}>Inside the Cancellation Window</Text>
              <Text style={[st.sheetSub, { color: C.sub, textAlign: 'center' }]}>
                {booking.providerName} asks for {formatNoticeWindow(lateRescheduleNoticeHrs ?? 0)} notice to cancel, and that has already started. You can still ask to reschedule, but if you later cancel the new date, their cancellation policy will apply as if you'd cancelled now.
              </Text>
              <View style={[st.sheetBtns, { marginTop: 16 }]}>
                <TouchableOpacity style={[st.sheetBtn, { backgroundColor: C.card, borderColor: C.border }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setLateRescheduleNoticeHrs(null); }} activeOpacity={0.7}>
                  <Text style={{ color: C.text, fontWeight: '600', textAlign: 'center' }}>{tr('clientBooking.detail.keepBooking')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[st.sheetBtn, { backgroundColor: C.accent }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setLateRescheduleNoticeHrs(null); navigation.navigate('Reschedule', { bookingId: booking.id }); }} activeOpacity={0.7}>
                  <Text style={{ color: C.onAccent, fontWeight: '600', textAlign: 'center' }}>{tr('clientBooking.detail.reschedule')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ─── Provider No-Show Modal ─────────────────────────────────────
            Same in-app sheet as Cancel/Cooldown above, deliberately NOT a
            system Alert: this is a consequential, irreversible accusation and
            it should look like the app making it, not the OS. Copy mirrors
            the provider's own no-show confirmation (see
            ProviderBookingDetailScreen.handleStatusChange) — the accused
            party isn't here to answer, and the status is terminal
            (TERMINAL_BOOKING_STATUSES; the RPC refuses to write over it). */}
        <Modal visible={showProviderNoShowModal} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => setShowProviderNoShowModal(false)}>
          <View style={st.overlay}>
            <View style={[st.sheetContent, { backgroundColor: C.surfaceRaised }]}>
              <Text style={{ fontSize: 40, textAlign: 'center', marginBottom: 12 }}>⚠️</Text>
              <Text style={[st.sheetTitle, { color: C.text }]}>{tr('clientBooking.detail.providerNoShowTitle')}</Text>
              <Text style={[st.sheetSub, { color: C.sub }]}>
                {refundScope === 'in_app'
                  ? tr('clientBooking.detail.providerNoShowSubRefund', { provider: booking.providerName || 'Your provider' })
                  : tr('clientBooking.detail.providerNoShowSub', { provider: booking.providerName || 'Your provider' })}
              </Text>
              <View style={st.sheetBtns}>
                <TouchableOpacity style={[st.sheetBtn, { backgroundColor: C.card, borderColor: C.border }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowProviderNoShowModal(false); }} disabled={isLoading} activeOpacity={0.7}>
                  <Text style={{ color: C.text, fontWeight: '600', textAlign: 'center' }}>{tr('clientBooking.detail.goBack')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[st.sheetBtn, { backgroundColor: '#FF9800' }]}
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}); setShowProviderNoShowModal(false); handleMarkProviderNoShow(); }}
                  disabled={isLoading}
                  activeOpacity={0.7}
                >
                  {isLoading ? <ActivityIndicator size="small" color="#FFF" /> : <Text style={{ color: '#FFF', fontWeight: '600', textAlign: 'center' }}>{tr('common.confirm')}</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ─── Dispute Modal ──────────────────────────────────────────────
            A reason is required and is not optional politeness: it is the
            entire content of the support ticket, and a dispute that says
            nothing gives whoever reads it nothing to act on. */}
        <Modal visible={showDisputeModal} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => setShowDisputeModal(false)}>
          <KeyboardDismissView style={st.overlay} dismissOnTap>
            <View style={[st.sheetContent, { backgroundColor: C.surfaceRaised }]}>
              <Text style={[st.sheetTitle, { color: C.text }]}>{tr('clientBooking.detail.disputeTitle')}</Text>
              <Text style={[st.sheetSub, { color: C.sub }]}>
                {booking.providerName} marked this appointment as missed. Tell us what actually happened — they'll see it, and so will Cerviced support.
              </Text>
              <TextInput
                style={[st.disputeInput, { backgroundColor: C.card, borderColor: C.border, color: C.text }]}
                placeholder={tr('clientBooking.fee.disputePlaceholder')}
                placeholderTextColor={C.sub}
                value={disputeReason}
                onChangeText={setDisputeReason}
                multiline
                maxLength={1000}
                editable={!disputeBusy}
              />
              <View style={st.sheetBtns}>
                <TouchableOpacity
                  style={[st.sheetBtn, { backgroundColor: C.card, borderColor: C.border }]}
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowDisputeModal(false); setDisputeReason(''); }}
                  disabled={disputeBusy}
                  activeOpacity={0.7}
                >
                  <Text style={{ color: C.text, fontWeight: '600', textAlign: 'center' }}>{tr('common.cancel')}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[st.sheetBtn, { backgroundColor: C.accent }, !disputeReason.trim() && { opacity: 0.5 }]}
                  onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}); handleSubmitDispute(); }}
                  disabled={disputeBusy || !disputeReason.trim()}
                  activeOpacity={0.7}
                >
                  {disputeBusy
                    ? <ActivityIndicator size="small" color={C.onAccent} />
                    : <Text style={{ color: C.onAccent, fontWeight: '600', textAlign: 'center' }}>{tr('clientBooking.detail.sendDispute')}</Text>}
                </TouchableOpacity>
              </View>
            </View>
          </KeyboardDismissView>
        </Modal>

        {/* ─── More (⋯) menu ───
            The refund request is offered unless a refund already happened:
            an off-app booking opens to an explanation that it's between them
            and the provider, rather than hiding the option with no reason. */}
        <FloatingActionSheet
          visible={showMoreMenu}
          onClose={() => setShowMoreMenu(false)}
          actions={[
            ...(refundScope !== 'settled' && !hasOpenRefundRequest ? [{
              key: 'refund',
              icon: 'arrow-undo-outline' as const,
              title: tr('clientBooking.detail.requestRefund'),
              subtitle: refundScope === 'closed'
                ? tr('clientBooking.detail.closedAfter', { date: formatShortDayDate(refundRequestLastDay(booking.bookingDate)) })
                : tr('clientBooking.detail.requestRefundSub', { provider: booking.providerName }),
              onPress: () => openSupportForm('refund'),
            }] : []),
            {
              key: 'complaint',
              icon: 'flag-outline' as const,
              title: tr('clientBooking.detail.complaint'),
              subtitle: tr('clientBooking.detail.complaintSub'),
              onPress: () => openSupportForm('complaint'),
            },
          ]}
        />

        {/* ─── Refund request / complaint sheet ───────────────────────────
            A bottom sheet, same shape as the provider's Issue Refund sheet.
            The reason leads the support ticket; the note is the detail and is
            only required for "Something else". The copy promises a review,
            never a refund. A refund request goes to the provider (note
            included) as well as support, so it says so; a complaint goes to
            support only. */}
        <Modal visible={supportKind !== null} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => { if (!supportBusy) setSupportKind(null); }}>
          {/* Keep the form above the keyboard; the body scrolls to its focused
              note without hiding it behind the keyboard. */}
          <KeyboardAvoidingView
            style={{ flex: 1 }}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          >
          <View style={{ flex: 1, justifyContent: 'flex-end' }}>
            <Pressable
              style={[st.supportOverlay, StyleSheet.absoluteFill]}
              onPress={() => { if (!supportBusy) setSupportKind(null); }}
            />
            <View style={[st.supportSheet, { backgroundColor: C.surfaceRaised, paddingBottom: Math.max(insets.bottom, 16) }]}>
              <View style={[st.supportHandle, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.14)' }]} />
              <ScrollView ref={supportFormScrollRef} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 12 }}>
                <View style={st.supportHead}>
                  <View style={[st.contactIcon, { backgroundColor: C.accent + '22' }]}>
                    <Ionicons name={supportKind === 'refund' ? 'arrow-undo-outline' : 'flag-outline'} size={20} color={C.accentText} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[st.supportTitle, { color: C.text }]}>{supportKind === 'refund' ? tr('clientBooking.detail.requestRefund') : tr('clientBooking.detail.complaint')}</Text>
                    <Text style={{ color: C.sub, fontSize: 13 }} numberOfLines={1}>
                      {booking.providerName} · {booking.serviceName}
                    </Text>
                  </View>
                </View>

                {supportKind === 'refund' && refundScope === 'in_app' && (
                  <View style={[st.supportCard, { backgroundColor: C.card, borderColor: C.border }]}>
                    <View style={st.supportRowBetween}>
                      <Text style={{ color: C.text, fontWeight: '600', fontSize: 14 }}>
                        {booking.paymentStatus === PaymentStatus.DEPOSIT_PAID ? tr('clientBooking.detail.depositPaidInApp') : tr('clientBooking.detail.paidInApp')}
                      </Text>
                      <Text style={{ color: C.text, fontWeight: '700', fontSize: 16 }}>£{Number(booking.amountPaid || 0).toFixed(2)}</Text>
                    </View>
                    <Text style={{ color: C.sub, fontSize: 12, marginTop: 2 }}>
                      {formatBookingDisplayDate(booking.bookingDate)} · {formatTime12Safe(booking.bookingTime)} · {formatBookingRef(booking)}
                    </Text>
                  </View>
                )}

                {supportKind === 'refund' && refundScopeCopy && (
                  <View style={[st.supportNext, { backgroundColor: C.accent + '14', marginTop: 12 }]}>
                    <Ionicons name={refundScope === 'off_app' ? 'cash-outline' : refundScope === 'closed' ? 'time-outline' : 'shield-checkmark-outline'} size={16} color={C.accentText} style={{ marginTop: 1 }} />
                    <View style={{ flex: 1, gap: 6 }}>
                      <Text style={{ color: C.text, fontSize: 13, fontWeight: '700' }}>{refundScopeCopy.title}</Text>
                      {refundScopeCopy.lines.map(line => (
                        <Text key={line} style={{ color: C.text, fontSize: 13, lineHeight: 18 }}>{line}</Text>
                      ))}
                    </View>
                  </View>
                )}

                {!isOffAppRefund && !isClosedRefund && (<>
                <Text style={[st.supportHeading, { color: C.sub }]}>{supportKind === 'refund' ? tr('clientBooking.detail.support.refundFor') : tr('clientBooking.detail.support.whatWentWrong')}</Text>
                <View style={{ gap: 8 }}>
                  {(supportKind ? SUPPORT_REASONS[supportKind] : []).map(r => {
                    const selected = supportReason === r;
                    return (
                      <TouchableOpacity
                        key={r}
                        activeOpacity={0.7}
                        disabled={supportBusy}
                        onPress={() => { Haptics.selectionAsync().catch(() => {}); setSupportReason(r); }}
                        style={[st.supportReasonRow, { backgroundColor: C.card, borderColor: selected ? C.accent : C.border }]}
                      >
                        <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={18} color={selected ? C.accentText : C.sub} />
                        <Text style={{ color: C.text, fontSize: 14, fontWeight: selected ? '600' : '400', flex: 1 }}>{r}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                <TextInput
                  style={[st.disputeInput, { backgroundColor: C.card, borderColor: C.border, color: C.text, marginTop: 14 }]}
                  placeholder={supportReason === OTHER_SUPPORT_REASON ? tr('clientBooking.detail.support.noteRequired') : tr('clientBooking.detail.support.noteOptional')}
                  placeholderTextColor={C.sub}
                  value={supportMessage}
                  onChangeText={setSupportMessage}
                  onFocus={() => setTimeout(() => supportFormScrollRef.current?.scrollToEnd({ animated: true }), 120)}
                  multiline
                  maxLength={1000}
                  editable={!supportBusy}
                />

                <View style={[st.supportNext, { backgroundColor: C.accent + '14' }]}>
                  <Ionicons name="information-circle-outline" size={16} color={C.accentText} style={{ marginTop: 1 }} />
                  <Text style={{ color: C.text, fontSize: 13, lineHeight: 18, flex: 1 }}>
                    {supportKind === 'refund'
                      ? `This is a request, not a refund. ${booking.providerName} will see it, including your note, and can refund you. If they don't, Cerviced support reviews it against their policy.`
                      : tr('clientBooking.detail.support.complaintNext')}
                  </Text>
                </View>
                </>)}
              </ScrollView>

              <View style={{ paddingHorizontal: 20, paddingTop: 8 }}>
                {isOffAppRefund ? (
                  <View style={{ gap: 8 }}>
                    <TouchableOpacity
                      style={[st.supportSend, { backgroundColor: C.accent }]}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        setSupportKind(null);
                        // Let this sheet's fade finish before the contact sheet mounts.
                        setTimeout(() => (booking.status === BookingStatus.PENDING ? void openProviderChat(booking) : void openContactSheet(booking)), 260);
                      }}
                      activeOpacity={0.7}
                    >
                      <Text style={{ color: C.onAccent, fontWeight: '700', fontSize: 15 }}>{tr('clientBooking.list.contact')} {booking.providerName}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={{ paddingVertical: 10, alignItems: 'center' }} onPress={() => setSupportKind(null)} activeOpacity={0.7}>
                      <Text style={{ color: C.sub, fontWeight: '600', fontSize: 14 }}>{tr('common.close')}</Text>
                    </TouchableOpacity>
                  </View>
                ) : isClosedRefund ? (
                  <TouchableOpacity style={{ paddingVertical: 10, alignItems: 'center' }} onPress={() => setSupportKind(null)} activeOpacity={0.7}>
                    <Text style={{ color: C.sub, fontWeight: '600', fontSize: 14 }}>{tr('common.close')}</Text>
                  </TouchableOpacity>
                ) : (() => {
                  const ready = isSupportRequestReady(supportReason, supportMessage);
                  return (
                    <TouchableOpacity
                      style={[st.supportSend, { backgroundColor: C.accent }, !ready && { opacity: 0.5 }]}
                      onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); handleSubmitSupport(); }}
                      disabled={supportBusy || !ready}
                      activeOpacity={0.7}
                    >
                      {supportBusy
                        ? <ActivityIndicator size="small" color={C.onAccent} />
                        : <Text style={{ color: C.onAccent, fontWeight: '700', fontSize: 15 }}>{supportKind === 'refund' ? tr('clientBooking.detail.support.sendRefund') : tr('clientBooking.detail.support.sendComplaint')}</Text>}
                    </TouchableOpacity>
                  );
                })()}
              </View>
            </View>
          </View>
          </KeyboardAvoidingView>
        </Modal>

        {/* ─── Rating Modal ─── */}
        <Modal visible={showRatingModal} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => { setShowRatingModal(false); setRating(0); setReviewText(''); setReviewAnonymous(false); }}>
          <KeyboardDismissView style={st.overlay} dismissOnTap>
              <View style={[st.sheetContent, { backgroundColor: C.surfaceRaised }]}>
                {!hasRated ? (
                  <>
                    <Text style={[st.sheetTitle, { color: C.text }]}>{tr('clientBooking.rating.title')}</Text>
                    <Text style={[st.sheetSub, { color: C.sub }]}>{tr('clientBooking.rating.howWas', { name: booking.providerName })}</Text>
                    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginVertical: 16 }}>
                      {[1,2,3,4,5].map(s => (
                        <TouchableOpacity key={s} onPress={() => { Haptics.selectionAsync().catch(() => {}); setRating(s); }}>
                          <Text style={{ fontSize: 32, color: s <= rating ? '#FFD700' : (isDarkMode ? '#555' : '#CCC') }}>★</Text>
                        </TouchableOpacity>
                      ))}
                    </View>
                    <TextInput
                      style={[st.reviewInput, { backgroundColor: C.surface, color: C.text, borderColor: C.border }]}
                      multiline numberOfLines={3} placeholder={tr('clientBooking.rating.placeholder')}
                      placeholderTextColor={C.sub} value={reviewText} onChangeText={setReviewText} maxLength={500}
                    />
                    <AnonymousReviewToggle
                      value={reviewAnonymous}
                      onValueChange={setReviewAnonymous}
                      palette={{ text: C.text, sub: C.sub, accent: C.accent, border: C.border }}
                      disabled={isLoading}
                    />
                    <View style={st.sheetBtns}>
                      <TouchableOpacity style={[st.sheetBtn, { backgroundColor: C.card, borderColor: C.border }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowRatingModal(false); setRating(0); setReviewText(''); setReviewAnonymous(false); }} activeOpacity={0.7}>
                        <Text style={{ color: C.text }}>{tr('common.skip')}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity style={[st.sheetBtn, { backgroundColor: rating === 0 ? C.border : C.accent }]} disabled={rating === 0 || isLoading} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}); handleRatingSubmit(); }} activeOpacity={0.7}>
                        {isLoading ? <ActivityIndicator size="small" color={rating === 0 ? C.text : C.onAccent} /> : <Text style={{ color: rating === 0 ? C.text : C.onAccent, fontWeight: '600' }}>{tr('common.submit')}</Text>}
                      </TouchableOpacity>
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={{ fontSize: 40, textAlign: 'center', marginBottom: 12 }}>✓</Text>
                    <Text style={[st.sheetTitle, { color: C.text }]}>{tr('clientBooking.rating.thanks')}</Text>
                    <Text style={[st.sheetSub, { color: C.sub }]}>{tr('clientBooking.rating.thanksBody')}</Text>
                  </>
                )}
              </View>
          </KeyboardDismissView>
        </Modal>

        {/* ─── Tip Modal ─── */}
        <Modal visible={showTipModal} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => { setShowTipModal(false); setTipAmount(0); }}>
          <KeyboardDismissView style={st.overlay} dismissOnTap>
              <View style={[st.sheetContent, { backgroundColor: C.surfaceRaised }]}>
                <Text style={[st.sheetTitle, { color: C.text }]}>Leave a tip</Text>
                <Text style={[st.sheetSub, { color: C.sub }]}>Show your appreciation for {booking.providerName}. You can tip for 48 hours after your appointment. Tips can't be refunded.</Text>
                <View style={{ flexDirection: 'row', gap: 8, marginVertical: 16 }}>
                  {[5, 10, 15, 20].map(amt => (
                    <TouchableOpacity key={amt} style={[st.tipChip, { backgroundColor: tipAmount === amt ? C.accent : C.card, borderColor: tipAmount === amt ? C.accent : C.border }]} onPress={() => { Haptics.selectionAsync().catch(() => {}); setTipAmount(amt); }} activeOpacity={0.7}>
                      <Text style={{ color: tipAmount === amt ? C.onAccent : C.text, fontWeight: '600' }}>£{amt}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: C.surface, borderRadius: 10, paddingHorizontal: 12, marginBottom: 16 }}>
                  <Text style={{ color: C.text, fontSize: 16 }}>£</Text>
                  <TextInput style={{ flex: 1, color: C.text, fontSize: 16, paddingVertical: 10 }} keyboardType="decimal-pad" placeholder={tr('clientBooking.tip.custom')} placeholderTextColor={C.sub}
                    value={tipAmount > 0 ? tipAmount.toString() : ''} onChangeText={t => setTipAmount(isNaN(parseFloat(t)) ? 0 : parseFloat(t))} />
                </View>
                <View style={st.sheetBtns}>
                  <TouchableOpacity style={[st.sheetBtn, { backgroundColor: C.card, borderColor: C.border }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setShowTipModal(false); setTipAmount(0); }} activeOpacity={0.7}>
                    <Text style={{ color: C.text }}>{tr('common.skip')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={[st.sheetBtn, { backgroundColor: tipAmount <= 0 ? C.border : C.accent }]} disabled={tipAmount <= 0} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => {}); handleTipSubmit(); }} activeOpacity={0.7}>
                    <Text style={{ color: tipAmount <= 0 ? C.text : C.onAccent, fontWeight: '600' }}>Send tip</Text>
                  </TouchableOpacity>
                </View>
              </View>
          </KeyboardDismissView>
        </Modal>

        {/* ─── Rebook Add-ons Modal ─── */}
        <Modal visible={showRebookAddOnsModal} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => setShowRebookAddOnsModal(false)}>
          <View style={st.overlay}>
            <View style={[st.sheetContent, { backgroundColor: C.surfaceRaised }]}>
              <Text style={[st.sheetTitle, { color: C.text }]}>{tr('clientBooking.rebook.includeAddOnsTitle')}</Text>
              <Text style={[st.sheetSub, { color: C.sub }]}>{tr('clientBooking.rebook.includeAddOns')}</Text>
              {booking.addOns?.map((a, i) => (
                <View key={i} style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 }}>
                  <Text style={{ color: C.text, flex: 1, marginRight: 12 }}>• {a.name}</Text>
                  <Text style={{ color: C.sub }}>+£{a.price.toFixed(2)}</Text>
                </View>
              ))}
              <View style={[st.sheetBtns, { marginTop: 16 }]}>
                <TouchableOpacity style={[st.sheetBtn, { backgroundColor: C.card, borderColor: C.border }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); confirmRebook('without'); }} activeOpacity={0.7}>
                  <Text style={{ color: C.text }}>{tr('clientBooking.rebook.withoutAddOns')}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[st.sheetBtn, { backgroundColor: C.accent }]} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); confirmRebook('with'); }} activeOpacity={0.7}>
                  <Text style={{ color: C.onAccent, fontWeight: '600' }}>{tr('clientBooking.rebook.withAddOns')}</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* ─── Contact Sheet ─── */}
        <Modal visible={contactSheetVisible} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => setContactSheetVisible(false)}>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={() => setContactSheetVisible(false)}>
            <Pressable style={[st.contactSheet, { backgroundColor: C.surfaceRaised }]} onPress={e => e.stopPropagation()}>
              <View style={{ width: 38, height: 4, borderRadius: 2, backgroundColor: isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.14)', alignSelf: 'center', marginBottom: 16 }} />
              <Text style={[st.sheetTitle, { color: C.text }]}>{tr('clientBooking.list.contact')} {booking.providerName}</Text>
              {contactSheetLoading ? <ActivityIndicator color={C.accent} style={{ marginVertical: 24 }} /> : (
                <View style={{ gap: 8, marginTop: 8 }}>
                  <TouchableOpacity style={[st.contactOption, { backgroundColor: C.card, borderColor: C.border }]} activeOpacity={0.7}
                    onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setContactSheetVisible(false); openProviderChat(booking); }}>
                    <View style={[st.contactIcon, { backgroundColor: '#5B1E32' }]}><Ionicons name="chatbubble-ellipses-outline" size={20} color="#fff" /></View>
                    <View style={{ flex: 1 }}><Text style={[{ fontWeight: '600', color: C.text }]}>{tr('clientBooking.contact.inApp')}</Text><Text style={{ color: C.sub, fontSize: 12 }}>{tr('clientBooking.contact.inAppDesc')}</Text></View>
                    <Text style={{ color: C.sub, fontSize: 20 }}>›</Text>
                  </TouchableOpacity>
                  {contactSheetInfo?.preferred_contact_methods?.includes('email') && contactSheetInfo.email && (
                    <TouchableOpacity style={[st.contactOption, { backgroundColor: C.card, borderColor: C.border }]} activeOpacity={0.7} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setContactSheetVisible(false); Linking.openURL(`mailto:${contactSheetInfo!.email}`); }}>
                      <View style={[st.contactIcon, { backgroundColor: '#1C3A5B' }]}><Ionicons name="mail-outline" size={20} color="#fff" /></View>
                      <View style={{ flex: 1 }}><Text style={[{ fontWeight: '600', color: C.text }]}>{tr('clientBooking.contact.email')}</Text><Text style={{ color: C.sub, fontSize: 12 }} numberOfLines={1}>{contactSheetInfo.email}</Text></View>
                      <Text style={{ color: C.sub, fontSize: 20 }}>›</Text>
                    </TouchableOpacity>
                  )}
                  {contactSheetInfo?.preferred_contact_methods?.includes('whatsapp') && contactSheetInfo.whatsapp_number && (
                    <TouchableOpacity style={[st.contactOption, { backgroundColor: C.card, borderColor: C.border }]} activeOpacity={0.7} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setContactSheetVisible(false); Linking.openURL(`https://wa.me/${contactSheetInfo!.whatsapp_number!.replace(/\D/g, '')}`); }}>
                      <View style={[st.contactIcon, { backgroundColor: '#1A3D2B' }]}><Ionicons name="logo-whatsapp" size={20} color="#fff" /></View>
                      <View style={{ flex: 1 }}><Text style={[{ fontWeight: '600', color: C.text }]}>WhatsApp</Text><Text style={{ color: C.sub, fontSize: 12 }}>{contactSheetInfo.whatsapp_number}</Text></View>
                      <Text style={{ color: C.sub, fontSize: 20 }}>›</Text>
                    </TouchableOpacity>
                  )}
                  {contactSheetInfo?.preferred_contact_methods?.includes('phone') && contactSheetInfo.phone && (
                    <TouchableOpacity style={[st.contactOption, { backgroundColor: C.card, borderColor: C.border }]} activeOpacity={0.7} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setContactSheetVisible(false); Linking.openURL(`tel:${contactSheetInfo!.phone}`); }}>
                      <View style={[st.contactIcon, { backgroundColor: '#2B2B1A' }]}><Ionicons name="call-outline" size={20} color="#fff" /></View>
                      <View style={{ flex: 1 }}><Text style={[{ fontWeight: '600', color: C.text }]}>{tr('clientBooking.contact.phone')}</Text><Text style={{ color: C.sub, fontSize: 12 }}>{contactSheetInfo.phone}</Text></View>
                      <Text style={{ color: C.sub, fontSize: 20 }}>›</Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}
              <View style={{ height: 30 }} />
            </Pressable>
          </Pressable>
        </Modal>

        {/* The local-only "in-app message" fallback modal was removed: it wrote
            to component state only, so every message a client sent from here was
            silently discarded. Contact → In-app message now opens the real
            ProviderChat thread (provider_messages + realtime) via
            openProviderChat, which resolves the provider id or reports failure. */}

        {/* ─── Info Pack Full-Screen Reader — long packs only. Short ones get
            the compact popup below instead of taking over the whole screen. */}
        <Modal visible={!!viewingPack && isLongBookingInfoPack(viewingPack)} animationType="fade" transparent={false} statusBarTranslucent navigationBarTranslucent onRequestClose={() => setViewingPack(null)}>
          {/* Insets come from context: a <SafeAreaView> inside a Modal applies
              none, which put the back button under the status bar. */}
          <View style={{ flex: 1, backgroundColor: C.bg, paddingTop: insets.top, paddingLeft: insets.left, paddingRight: insets.right }}>
              {/* Header */}
              <View style={{
                flexDirection: 'row', alignItems: 'center',
                paddingHorizontal: 16, paddingVertical: 12,
                borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border,
              }}>
                <TouchableOpacity onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setViewingPack(null); }} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }} activeOpacity={0.7}>
                  <Ionicons name="chevron-back" size={26} color={C.accent} />
                </TouchableOpacity>
                <View style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={{ fontSize: 13, fontWeight: '700', letterSpacing: 0.5, color: C.sub }}>
                    FROM {booking.providerName?.toUpperCase()}
                  </Text>
                </View>
                <View style={{ width: 26 }} />
              </View>

              {viewingPack && (
                <ScrollView
                  contentContainerStyle={{ paddingHorizontal: 22, paddingTop: 28, paddingBottom: 60 + insets.bottom }}
                  showsVerticalScrollIndicator={false}
                >
                  {/* Service pill */}
                  <View style={{
                    alignSelf: 'flex-start', backgroundColor: C.accent + '22',
                    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4, marginBottom: 14,
                  }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 1, color: C.accent }}>
                      {viewingPack.service?.toUpperCase()}
                    </Text>
                  </View>

                  {/* Title */}
                  <Text style={{
                    fontSize: 26, fontWeight: '800', letterSpacing: -0.5,
                    color: C.text,
                    marginBottom: 24, lineHeight: 32,
                  }}>
                    {viewingPack.title}
                  </Text>

                  <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: C.border, marginBottom: 24 }} />

                  {/* Body */}
                  <Text style={{ fontSize: 16, lineHeight: 26, color: C.sub }}>
                    {viewingPack.content}
                  </Text>
                </ScrollView>
              )}
          </View>
        </Modal>

        {/* ─── Info Pack Popup — short packs, as a small sheet instead of a
            takeover screen ─── */}
        <Modal visible={!!viewingPack && !isLongBookingInfoPack(viewingPack)} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={() => setViewingPack(null)}>
          <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', alignItems: 'center', padding: 28 }} onPress={() => setViewingPack(null)}>
            <Pressable style={{ width: '100%', maxWidth: 420, borderRadius: 20, padding: 22, backgroundColor: C.surfaceRaised }} onPress={e => e.stopPropagation()}>
              {viewingPack && (
                <>
                  <View style={{
                    alignSelf: 'flex-start', backgroundColor: C.accent + '22',
                    borderRadius: 20, paddingHorizontal: 12, paddingVertical: 4, marginBottom: 12,
                  }}>
                    <Text style={{ fontSize: 11, fontWeight: '700', letterSpacing: 1, color: C.accent }}>
                      {viewingPack.service?.toUpperCase()}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 19, fontWeight: '800', letterSpacing: -0.3, color: C.text, marginBottom: 10 }}>
                    {viewingPack.title}
                  </Text>
                  <Text style={{ fontSize: 15, lineHeight: 22, color: C.sub }}>
                    {viewingPack.content}
                  </Text>
                  <TouchableOpacity
                    onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); setViewingPack(null); }}
                    activeOpacity={0.8}
                    style={{ marginTop: 18, alignSelf: 'flex-end', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10, backgroundColor: C.accent }}
                  >
                    <Text style={{ color: C.onAccent, fontWeight: '700', fontSize: 13 }}>{tr('common.gotIt')}</Text>
                  </TouchableOpacity>
                </>
              )}
            </Pressable>
          </Pressable>
        </Modal>
      </SafeAreaView>
      <RecommendAfterRatingBar {...recommendAfterRating.bar} P={C} />
    </ThemedBackground>
  );
}

// ── Styles ─────────────────────────────────────────────────────────────────────
const st = StyleSheet.create({
  scroll: { paddingHorizontal: 16, paddingTop: 8, paddingBottom: 40 },
  header: { alignItems: 'center', paddingVertical: 20 },
  providerImg: { width: 80, height: 80, borderRadius: 40, marginBottom: 12 },
  providerName: { fontSize: 20, fontWeight: '800', letterSpacing: -0.3, marginBottom: 6 },
  typeBadge: { borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  typeText: { fontSize: 11, fontWeight: '700', letterSpacing: 1 },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 11, fontWeight: '700', letterSpacing: 1.5, marginBottom: 8 },
  card: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  rowLabel: { fontSize: 13, flex: 0.4 },
  rowValue: { fontSize: 13, fontWeight: '500', flex: 0.6, textAlign: 'right' },
  // An add-on's price is short and its name can be long, so the name gets the room.
  addOnLabel: { flex: 1, marginRight: 12 },
  addOnValue: { flex: 0 },
  statusBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  statusText: { color: '#FFF', fontSize: 10, fontWeight: '700', letterSpacing: 0.5 },
  todoCard: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginBottom: 8 },
  todoBadge: { borderRadius: 8, paddingHorizontal: 8, paddingVertical: 3 },
  todoBadgeText: { color: '#FFF', fontSize: 10, fontWeight: '700' },
  receiptButton: { borderWidth: 1.5, borderStyle: 'dotted', borderRadius: 100, paddingHorizontal: 14, paddingVertical: 6 },
  receiptContainer: { borderRadius: 8, padding: 12 },
  receiptPaper: { padding: 16, borderRadius: 6, borderWidth: 1, borderStyle: 'dashed' },
  receiptFullyPaidBadge: { backgroundColor: 'rgba(52,199,89,0.15)', paddingVertical: 6, paddingHorizontal: 12, borderRadius: 12, marginTop: 10, alignSelf: 'center' },
  receiptFullyPaidText: { color: '#34C759', fontSize: 12, fontWeight: '700' },
  rcptAddOnRow: { paddingLeft: 12 },
  rcptRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  actions: { marginTop: 8, marginBottom: 8, gap: 12 },
  cancelBtn: { borderWidth: 1, borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  cancelBtnText: { fontSize: 15, fontWeight: '600' },
  primaryBtn: { borderRadius: 14, paddingVertical: 14, alignItems: 'center' },
  primaryBtnText: { color: '#FFF', fontSize: 15, fontWeight: '700' },
  rescheduleBanner: { borderRadius: 14, borderWidth: 1, padding: 16 },
  actionChip: { borderRadius: 10, paddingHorizontal: 12, paddingVertical: 6 },
  // Mirrors BookingsScreen's rateButton/tipButton/bookAgainButton shape —
  // the per-action fill and border colours are applied inline, since they
  // differ per button and two of the three are palette-derived.
  mapActionBtn: {
    flex: 1,
    borderWidth: 1,
    borderStyle: 'solid',
    borderRadius: 10,
    paddingHorizontal: 8,
    paddingVertical: 10,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mapActionBtnText: { fontFamily: 'BakbakOne-Regular', fontSize: 13, fontWeight: 'bold' },
  mapActionBtnDisabled: { opacity: 0.5 },
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  sheetContent: { borderRadius: 20, padding: 24, width: '100%', maxWidth: 400 },
  sheetTitle: { fontSize: 18, fontWeight: '800', textAlign: 'center', marginBottom: 8 },
  sheetSub: { fontSize: 14, textAlign: 'center', lineHeight: 20, marginBottom: 16 },
  // width: '100%' matters here — a lone flex:1 button (Success/Cooldown
  // modals only ever have one) has no sibling to size against in an
  // unconstrained row, and Yoga can collapse it to zero width so it never
  // renders/taps. Two-button rows fill 100% either way, so this is a no-op there.
  sheetBtns: { flexDirection: 'row', width: '100%', gap: 12, marginTop: 4 },
  refundNotice: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 12, gap: 6, marginBottom: 10 },
  disputeInput: {
    width: '100%', minHeight: 96, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12, paddingTop: 10, paddingBottom: 10, fontSize: 14,
    textAlignVertical: 'top', marginBottom: 12,
  },
  sheetBtn: { flex: 1, borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: StyleSheet.hairlineWidth },
  reviewInput: { borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, padding: 12, minHeight: 80, fontSize: 14, marginBottom: 16 },
  tipChip: { flex: 1, borderRadius: 10, paddingVertical: 12, alignItems: 'center', borderWidth: StyleSheet.hairlineWidth },
  contactSheet: { maxHeight: '75%', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 22, paddingBottom: 40 },
  contactOption: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 12 },
  contactIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  supportOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  // Full-width bottom modal; its backdrop sits behind it so the top rounding
  // is not obscured by a separate overlay edge.
  supportSheet: { ...readableSheet, maxHeight: '88%', borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden', paddingTop: 10 },
  supportHandle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 14 },
  supportHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 16 },
  supportTitle: { fontSize: 18, fontWeight: '800' },
  supportCard: { borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 14 },
  supportRowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  supportHeading: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginTop: 18, marginBottom: 8 },
  supportReasonRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12 },
  supportNext: { flexDirection: 'row', gap: 8, borderRadius: 12, padding: 12 },
  supportSend: { borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  msgInput: { borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, fontSize: 15, maxHeight: 100 },
  sendBtn: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
});
