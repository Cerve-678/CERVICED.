import { providerRequestNote, requestAnswerDeadline } from '../../features/bookings/requestWindow';
import { parseSuggestedSlots } from '../../features/bookings/suggestedRescheduleSlots';
import { offerAnywayQuestion } from '../../features/bookings/rescheduleOffer';
import { firstNameOf, ownRuleRefused, providerOfferRefusalMessage, type OwnRule } from '../../features/bookings/waitlist';
import React, { useMemo, useCallback, useState, useEffect, useRef } from 'react';
import * as Haptics from 'expo-haptics';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Linking,
  Platform,
  ActivityIndicator,
  Modal,
  TextInput,
  Alert,
  KeyboardAvoidingView,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { SafeAreaView } from '../../components/SafeArea';
import { BlurView } from 'expo-blur';
import { Ionicons } from '@expo/vector-icons';
import { SlideUpOnMount } from '../../components/SlideUpOnMount';
import DateTimePicker from '@react-native-community/datetimepicker';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { useTheme } from '../../contexts/ThemeContext';
import { useAuth } from '../../contexts/AuthContext';
import { KeyboardDismissView } from '../../components/KeyboardDismissView';
import { SheetBackdrop } from '../../components/SheetBackdrop';
import { BookingStatus, ConfirmedBooking, createBookingDateTime, mapDbBookingStatus } from '../../contexts/BookingContext';
import { canDisputeNoShow, PaymentStatus, type RefundRequest } from '../../types/booking';
import { composePassOnReason, PASS_ON_REASONS, passRefundRequestOn, type PassOnReason } from '../../features/bookings/bookingSupportRequest';
import { isRefundRequestOpen } from '../../features/bookings/refundRequestTimeline';
import { fileNoShowDispute } from '../../features/bookings/noShowDispute';
import BookingFeeCard from '../../features/bookings/BookingFeeCard';
import { dueByLabel, isOverdue } from '../../features/intake-forms/formDeadline';
import { SUPPORT_EMAIL } from '../../constants/support';
import { ProviderHomeScreenProps } from '../../navigation/types';
import { useHideTabBar } from '../../navigation/useHideTabBar';
import { mapDbBookingToConfirmed } from '../../services/bookingService';
import { ModernBeautyCalendar } from '../../features/bookings/ModernBeautyCalendar';
import { useAppDialog } from '../../components/AppDialog';
import { BookingLoyaltyCard } from '../../features/loyalty/BookingLoyaltyCard';
import { getRescheduleBlock, getStaleRequestBlock, PROVIDER_STARTED_BLOCK } from '../../utils/rescheduleBlockedReason';
import { AvailabilityService, BackToBackSlot, parseDurationToMinutes, parseTimeToMinutes } from '../../services/AvailabilityService';
import {
  getActiveRescheduleRequest,
  respondToRescheduleRequest,
  rejectRescheduleRequest,
  upsertProviderRescheduleRequest,
  providerOfferRescheduleOutsideHours,
  getClientBeautyProfileForBooking,
  getClientBookingHistory,
  getIntakeFormsByBooking,
  getInfoPacksByBooking,
  getProviderFormLibrary,
  sendLibraryFormToClient,
  getProviderAddressPolicy,
  releaseBookingAddress,
  getMyProviderFullAddress,
  getBookingAddressReleasedAt,
  getBookingWithAddOnsById,
  getGroupBookingSiblings,
  getBookingUserId,
  updateBookingStatus as dbUpdateBookingStatus,
  providerCancelOwnBooking,
  updateGroupBookingStatus,
  providerCancelGroupBooking,
  providerInitiateGroupReschedule,
  getOrCreateConversation,
  getProviderInfoPacksByUserId,
  attachInfoPackToBooking,
  getServiceDurationsByIds,
  getRefundRequestsForBooking,
  getHeldPayoutPence,
  subscribeToProviderBookingDetailChanges,
  ClientBeautyProfile,
  IntakeForm,
  LibraryForm,
  BookingInfoPack,
  ProviderInfoPackRow,
  ProviderAddressPolicy,
  getProviderBookingTip,
  getManualBookingCollection,
} from '../../services/databaseService';
import { formatTipAmount, providerTipNote, type ProviderBookingTip } from '../../features/provider-bookings/tipPresentation';
import type { DbBooking, DbBookingRescheduleRequest } from '../../types/database';
import { isAddressReleasedByPolicy } from '../../utils/addressRelease';
import { formatTime12, formatTime12Safe, dateToYMD, formatDurationMinutes, formatShortDayDate, formatDayOrdinalShortMonth } from '../../utils/dateUtils';
import { logger } from '../../utils/logger';
import { toUserMessage, toUserMessageAllowingDbGuard } from '../../utils/userFacingError';
import { bookingIsoToDate, dateToBookingIso, formatBookingDisplayDate } from '../../features/bookings/datePresentation';
import { BOOKING_STATUS_COLORS, BOOKING_STATUS_LABELS, PROVIDER_BOOKING_DB_STATUS, isDeclinedRequest } from '../../features/bookings/statusPresentation';
import { describeRefundOutcome } from '../../features/bookings/paymentPresentation';
import IssueRefundSheet, { REFUND_GREEN, REFUND_KEEP, type RefundIssued } from '../../features/provider-bookings/IssueRefundSheet';
import { formatBookingRef } from '../../features/bookings/presentation';
import { formsNotYetSent, packsNotYetSent } from '../../features/info-packs/infoPackLogic';
import { A4_PRINT_SIZE, buildProviderInvoiceHTML } from '../../features/bookings/receipt';
import { MULTI_SERVICE_BOOKING_ENABLED, EMERGENCY_BOOKINGS_ENABLED } from '../../constants/featureFlags';
import { supportMailtoUrl } from '../../constants/support';
import { RESCHEDULE_REPLY_MINUTES } from '../../constants/reschedule';
import { rescheduleReplyBy } from '../../utils/rescheduleReplyBy';
import { closeWithinTab } from '../../navigation/closeWithinTab';
import { ClientBeautyProfileDetails } from '../../features/beauty-profile/ClientBeautyProfileDetails';
import { readableDialog, readableSheet } from '../../constants/readableWidth';
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';

type Props = ProviderHomeScreenProps<'BookingDetail'>;

// ─── Brand palette ────────────────────────────────────────────────────────────
const LIGHT = {
  bg:      '#F5F1EC',
  surface: '#EDE8E2',
  card:    '#FFFFFF',
  accent:  '#5C4033', onAccent: '#FFFFFF',
  ice:     '#FFFFFF',
  text:    '#000000',
  sub:     '#7E6667',
  border:  'rgba(126,102,103,0.14)',
  sep:     'rgba(126,102,103,0.08)',
  iconBg:  'rgba(92,64,51,0.12)',
};
const DARK = {
  bg:      '#1A1815',
  surface: '#201D1A',
  card:    '#252220',
  accent:  '#AF9197', onAccent: '#1A1815',
  ice:     '#FFFFFF',
  text:    '#F0ECE7',
  sub:     '#7E6667',
  border:  'rgba(126,102,103,0.18)',
  sep:     'rgba(126,102,103,0.10)',
  iconBg:  'rgba(175,145,151,0.10)',
};
const PROVIDER_IN_PROGRESS_PURPLE = '#7B2FBE';

/** What a client is still waiting on, for the timed release policies. Says
 *  when it WILL happen rather than offering a tap, because the server does it
 *  on schedule with no involvement from this screen. 'manual' and 'always'
 *  aren't here on purpose — neither is a pending timer. */
const PENDING_RELEASE_COPY: Record<string, string> = {
  on_confirmation:   'Sends when you confirm',
  day_before:        'Sends 24 hours before',
  two_days_before:   'Sends 48 hours before',
  three_days_before: 'Sends 72 hours before',
  five_days_before:  'Sends 5 days before',
  week_before:       'Sends 1 week before',
};


/** The ? drop-down's "How payment works" steps, in order. */
const HOW_PAYMENT_WORKS_KEYS = [
  'providerBookings.detail.help.howPaid',
  'providerBookings.detail.help.howHeld',
  'providerBookings.detail.help.howStripe',
  'providerBookings.detail.help.howPayday',
  'providerBookings.detail.help.howOften',
] as const;
/** And where the booking's reference is, which support asks for. */
const REF_KEYS = [
  'providerBookings.detail.help.refWhere',
  'providerBookings.detail.help.refSupport',
] as const;

/** One bullet in the ? drop-down: an accent dot, then the step. */
function HelpBullet({ text, dot, ink }: { text: string; dot: string; ink: string }) {
  return (
    <View style={styles.helpDropdownBullet}>
      <Text style={[styles.helpDropdownBody, { color: dot }]}>•</Text>
      <Text style={[styles.helpDropdownBody, styles.helpDropdownBulletText, { color: ink }]}>{text}</Text>
    </View>
  );
}

export default function ProviderBookingDetailScreen({ route, navigation }: Props) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { user, hatState } = useAuth();
  const activeMode = hatState.active;
  const { bookingId, booking: passedBooking, groupSiblings: passedGroupSiblings, openReschedule, fromRescheduleRequest, suggestedSlots } = route.params;
  const { isDarkMode } = useTheme();
  const P = isDarkMode ? DARK : LIGHT;
  const insets = useSafeAreaInsets();
  // No bottom nav on a booking, from any tab, as on the client's booking
  // details (owner, 2026-11-24).
  useHideTabBar();
  const { showAlert, showConfirm, DialogHost } = useAppDialog();
  // Deliberately NOT wired to BookingContext: that cache is the client hat's
  // own appointments (getMyBookings filters .eq('user_id', me)), and its rows
  // come from the client_bookings view where the address is masked until
  // release. Reading it here would render a provider their client-side
  // projection of the same booking, and writing to it would rewrite client-hat
  // storage. Provider data comes from the passed booking (sourced from
  // getProviderBookings, scoped .eq('provider_id', mine)) or a direct fetch.
  const passedProviderBooking = passedBooking ?? null;

  const [fetchedBooking, setFetchedBooking] = useState<ConfirmedBooking | null>(null);
  const [fetching, setFetching] = useState(false);
  // Seed from the booking object directly — clientUserId on ConfirmedBooking is the source of truth.
  // The DB fallback below only fires when the field is absent (legacy local-only bookings).
  const [clientUserId, setClientUserId] = useState<string | null>(
    passedProviderBooking?.clientUserId ?? null
  );
  const [clientProfile, setClientProfile] = useState<ClientBeautyProfile | null>(null);
  // A tip the client paid in the app after the appointment (booking_tips).
  const [tip, setTip] = useState<ProviderBookingTip | null>(null);
  // Forms & packs on this booking. 'error' is kept apart from "none sent" so
  // the section never suggests sending something that may already be there.
  const [intakeForms, setIntakeForms] = useState<IntakeForm[]>([]);
  const [formsState, setFormsState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [bookingInfoPacks, setBookingInfoPacks] = useState<BookingInfoPack[]>([]);
  const [packsState, setPacksState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [libraryForms, setLibraryForms] = useState<LibraryForm[]>([]);
  const [libraryState, setLibraryState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [sendingItemId, setSendingItemId] = useState<string | null>(null);
  const [showHelpDropdown, setShowHelpDropdown] = useState(false);
  const [dbReschedule, setDbReschedule] = useState<DbBookingRescheduleRequest | null>(null);
  // Whether the request lookup has come back. An old reschedule notification
  // can only be judged "no longer open" once we know there's genuinely no open
  // request — before that, dbReschedule is null simply because it's loading.
  const [rescheduleLookup, setRescheduleLookup] = useState<'loading' | 'done' | 'failed'>('loading');
  const [collection, setCollection] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setCollection(null);
    if (bookingId) void getManualBookingCollection(bookingId)
      .then(value => { if (active) setCollection(value); })
      .catch(() => {});
    return () => { active = false; };
  }, [bookingId]);
  // `status` is a MAPPED BookingStatus, never a raw DB string — it is merged
  // straight into booking.status, which the screen compares against
  // BookingStatus members. Typed as such so a raw 'confirmed' can't slip in.
  const [liveBookingOverrides, setLiveBookingOverrides] = useState<{ bookingDate?: string; bookingTime?: string; endTime?: string; status?: BookingStatus; paymentStatus?: PaymentStatus } | null>(null);
  const [respondLoading, setRespondLoading] = useState(false);
  const [sendApology, setSendApology] = useState(false);
  const [apologyText, setApologyText] = useState(
    "Sorry, I'm not available on the dates you requested. Here are some alternative dates I can offer:"
  );
  const [pendingConfirm, setPendingConfirm] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => void;
  } | null>(null);

  // A confirm dialog's action fires exactly once. Without this a double-tap
  // on the dialog button ran the RPC twice: the second call arrives after the
  // first has already moved the booking, so the server's state-machine guard
  // rejects it ("Invalid status transition: in_progress -> in_progress") and
  // the provider sees a failure for an action that actually succeeded.
  const confirmInFlight = useRef(false);

  const [showMoreSheet, setShowMoreSheet] = useState(false);
  // Single merged reschedule-proposal modal — the `init*` naming is a holdover
  // from when this only covered the provider-initiated flow; it now also
  // backs "respond to a client's reschedule request" (formerly a separate
  // showRespondModal/outboundSlots implementation, removed). Which mode is
  // active is NOT stored here — it's read live off dbReschedule.status
  // (canRespondToReschedule) at render/submit time, so the same state powers
  // both without a mode flag to keep in sync.
  const [showInitRescheduleModal, setShowInitRescheduleModal] = useState(false);
  const [initRescheduleSlots, setInitRescheduleSlots] = useState<{ date: string; times: string[] }[]>([]);
  const [initSlotDate, setInitSlotDate] = useState(''); // ISO YYYY-MM-DD, set only via the date picker
  const [initSlotDatePickerVisible, setInitSlotDatePickerVisible] = useState(false);
  const [initCustomTimePickerVisible, setInitCustomTimePickerVisible] = useState(false);
  const [initSuggestedTimes, setInitSuggestedTimes] = useState<string[]>([]);
  const [initSelectedTimes, setInitSelectedTimes] = useState<string[]>([]);
  const [initLoadingTimes, setInitLoadingTimes] = useState(false);
  const [initInputError, setInitInputError] = useState('');
  const [initSent, setInitSent] = useState(false);
  const [initLoading, setInitLoading] = useState(false);
  const [cancelIfDeclined, setCancelIfDeclined] = useState(false);
  const [offerNote, setOfferNote] = useState('');

  // Group reschedule-initiate: provider picks ONE new day for the whole
  // group; ModernBeautyCalendar (fed groupSlotResolver below) only offers
  // times where every sibling's chain still fits back-to-back that day —
  // same interaction CartScreen.tsx already uses client-side for the
  // pre-booking group reschedule. groupDateOptions accumulates day+chain
  // proposals the provider has explicitly added (mirrors initRescheduleSlots'
  // "add multiple options" pattern for the single-booking flow) before
  // sending them all via providerInitiateGroupReschedule.
  const [showGroupRescheduleModal, setShowGroupRescheduleModal] = useState(false);
  const [showDisputeModal, setShowDisputeModal] = useState(false);
  const [disputeReason, setDisputeReason] = useState('');
  const [disputeBusy, setDisputeBusy] = useState(false);
  // Refund: the sheet owns its own form state and is mounted only while open.
  const [refundOpen, setRefundOpen] = useState(false);
  // The client's own refund request, if they made one (refund_requests) —
  // distinct from the idempotency key IssueRefundSheet uses for a refund this
  // provider issues. Issuing any refund closes it server-side.
  const [clientRefundRequest, setClientRefundRequest] = useState<RefundRequest | null>(null);
  // The provider's payout for this booking while the request holds it back.
  const [refundHoldPence, setRefundHoldPence] = useState<number | null>(null);
  const [clientRefundNonce, setClientRefundNonce] = useState(0);
  const [showPassOnModal, setShowPassOnModal] = useState(false);
  const [passOnNote, setPassOnNote] = useState('');
  const [passOnReason, setPassOnReason] = useState<PassOnReason | null>(null);
  const passOnText = composePassOnReason(passOnReason, passOnNote);
  const [passOnBusy, setPassOnBusy] = useState(false);
  const [groupRescheduleDate, setGroupRescheduleDate] = useState('');
  const [groupRescheduleTime, setGroupRescheduleTime] = useState('');
  const [groupDateOptions, setGroupDateOptions] = useState<
    { date: string; chain: BackToBackSlot[] }[]
  >([]);
  const [groupRescheduleSending, setGroupRescheduleSending] = useState(false);
  const [groupRescheduleError, setGroupRescheduleError] = useState('');
  const groupChainsByStart = useRef<Map<string, BackToBackSlot[]>>(new Map());

  const [addressSettings, setAddressSettings] = useState<ProviderAddressPolicy | null>(null);
  // Distinct from `addressSettings === null`, which cannot tell "not back yet"
  // from "no policy set". Every branch of the Location row below depends on
  // knowing this provider's business_type, so it has to wait for the answer —
  // see addressKnown.
  const [addressSettingsLoaded, setAddressSettingsLoaded] = useState(false);
  const [addressReleasedAt, setAddressReleasedAt] = useState<string | null>(null);
  const [releasingAddress, setReleasingAddress] = useState(false);

  const [clientHistoryVisible, setClientHistoryVisible] = useState(false);
  const [clientHistoryBookings, setClientHistoryBookings] = useState<DbBooking[]>([]);
  const [clientHistoryLoading, setClientHistoryLoading] = useState(false);
  const [profileExpanded, setProfileExpanded] = useState(false);

  const [providerInfoPacks, setProviderInfoPacks] = useState<ProviderInfoPackRow[]>([]);
  const [providerPacksState, setProviderPacksState] = useState<'loading' | 'ready' | 'error'>('loading');

  // ProviderBookingHistoryScreen already collapses group siblings into one
  // card and passes them here directly (groupSiblings param) — no refetch
  // needed on that path. Anywhere else this screen is opened (a
  // notification tap, a deep link) only has a bookingId, so once the real
  // booking loads and turns out to be part of a group, fetch its siblings
  // (scoped to this provider's own rows — see getGroupBookingSiblings).
  const [fetchedGroupSiblings, setFetchedGroupSiblings] = useState<ConfirmedBooking[] | null>(null);

  // Re-read the live status/date/time and apply it over whatever the screen is
  // showing. Unlike the mount seed below this always wins, because it's called
  // when the screen has just been *proved* stale — the server rejected an
  // action based on the status being rendered.
  const refreshBookingStatus = useCallback(() => {
    if (!bookingId) return;
    getBookingWithAddOnsById(bookingId)
      .then(raw => {
        if (!raw) return;
        const mapped = mapDbBookingToConfirmed(raw);
        setLiveBookingOverrides(prev => ({
          ...prev,
          status: mapped.status,
          bookingDate: mapped.bookingDate,
          bookingTime: mapped.bookingTime,
          endTime: mapped.endTime,
        }));
      })
      .catch(err => logger.error('[ProviderBookingDetail] status refresh failed:', err));
  }, [bookingId]);

  // Always read the live row, even when the caller passed a booking object in.
  // That object is a snapshot of whatever the list had cached when it was
  // rendered, and its status goes stale the moment the booking moves on
  // anywhere else (the other hat, another device, a cron job, this same
  // provider on the bookings list). Acting on a stale status is how "Start
  // Appointment" reached the server as in_progress -> in_progress: the button
  // renders off booking.status, which said 'confirmed' long after the DB said
  // otherwise. The realtime subscription above only catches changes that
  // happen while this screen is open — it can't seed what was already true.
  //
  // The passed object still renders instantly (no spinner when we have
  // something to show); the fetch only corrects it, and only seeds when no
  // newer local truth exists — an override set by an action or a realtime
  // event always wins over a fetch that started before it.
  useEffect(() => {
    if (!bookingId) return;
    if (!passedProviderBooking) setFetching(true);
    getBookingWithAddOnsById(bookingId)
      .then(raw => {
        if (!raw) { setFetching(false); return; }
        const mapped = { ...mapDbBookingToConfirmed(raw), isPendingReschedule: false };
        if (passedProviderBooking) {
          setLiveBookingOverrides(prev => prev ?? {
            status: mapped.status,
            bookingDate: mapped.bookingDate,
            bookingTime: mapped.bookingTime,
            endTime: mapped.endTime,
          });
        } else {
          setFetchedBooking(mapped);
          if ((raw as any).user_id) setClientUserId((raw as any).user_id);
        }
        setFetching(false);
      })
      .catch((err) => { logger.error('[ProviderBookingDetail] booking load failed:', err); setFetching(false); });
  }, [bookingId, passedProviderBooking]);

  useEffect(() => {
    if (!bookingId) return;
    getActiveRescheduleRequest(bookingId)
      .then(r => { setDbReschedule(r); setRescheduleLookup('done'); })
      .catch((err) => { logger.error('[ProviderBookingDetail] reschedule request load failed:', err); setRescheduleLookup('failed'); });
  }, [bookingId]);

  // Realtime: keep reschedule state + booking date/time in sync while screen is open.
  // Without this, if the client confirms a reschedule the provider still sees the old
  // date and the "reschedule pending" UI until they close and reopen the screen.
  useEffect(() => {
    if (!bookingId) return;

    const to12 = (t: string) => formatTime12(t);

    return subscribeToProviderBookingDetailChanges(bookingId, {
        onReschedule: (row) => {
          // A deleted row clears the UI outright. Any other row (including
          // one that just turned confirmed/rejected/cancelled) is still set
          // as-is — hasRescheduleRequest/canRespondToReschedule below only
          // match 'pending'/'provider_responded', so a closed request's
          // banner/actions disappear on the next render without needing a
          // separate branch here.
          if (!row) {
            setDbReschedule(null);
          } else {
            setDbReschedule(row);
          }
        },
        onBookingUpdate: (d) => {
          if (!d) return;
          const rawStart = d.booking_time ? (d.booking_time as string).slice(0, 5) : '';
          const rawEnd = d.end_time ? (d.end_time as string).slice(0, 5) : '';
          setLiveBookingOverrides(prev => ({
            ...prev,
            ...(d.booking_date && { bookingDate: d.booking_date }),
            ...(rawStart && { bookingTime: to12(rawStart) }),
            ...(rawEnd && { endTime: to12(rawEnd) }),
            ...(d.status && { status: mapDbBookingStatus(d.status) }),
          }));
        },
    });
  }, [bookingId]);

  useEffect(() => {
    const providerId = passedProviderBooking?.providerId ?? fetchedBooking?.providerId;
    if (!providerId) return;
    getProviderAddressPolicy(providerId)
      .then(s => { setAddressSettings(s); setAddressSettingsLoaded(true); })
      .catch((err) => {
        logger.error('[ProviderBookingDetail] address policy load failed:', err);
        // Mark it answered anyway, so the row stops waiting. With no settings
        // the Location row shows "—", never an address.
        setAddressSettingsLoaded(true);
      });
  }, [passedProviderBooking?.providerId, fetchedBooking?.providerId]);

  useEffect(() => {
    if (!bookingId) return;
    getBookingAddressReleasedAt(bookingId)
      .then(t => setAddressReleasedAt(t))
      .catch((err) => logger.error('[ProviderBookingDetail] address release time load failed:', err));
  }, [bookingId]);

  // For context-passed bookings we also look up user_id from Supabase
  useEffect(() => {
    if (!bookingId || clientUserId) return;
    getBookingUserId(bookingId)
      .then(uid => { if (uid) setClientUserId(uid); })
      .catch((err) => logger.error('[ProviderBookingDetail] booking user id load failed:', err));
  }, [bookingId, clientUserId]);

  useEffect(() => {
    if (!bookingId) return;
    let active = true;
    getProviderBookingTip(bookingId)
      .then(next => { if (active) setTip(next); })
      // No tip row is the honest fallback; the money is still recorded server-side.
      .catch((err) => logger.error('[ProviderBookingDetail] tip load failed:', err));
    return () => { active = false; };
  }, [bookingId]);

  const loadSentItems = useCallback(() => {
    if (!bookingId) return;
    setFormsState('loading');
    setPacksState('loading');
    getIntakeFormsByBooking(bookingId)
      .then(f => { setIntakeForms(f); setFormsState('ready'); })
      .catch((err) => { logger.error('[ProviderBookingDetail] intake forms load failed:', err); setFormsState('error'); });
    getInfoPacksByBooking(bookingId)
      .then(p => { setBookingInfoPacks(p); setPacksState('ready'); })
      .catch((err) => { logger.error('[ProviderBookingDetail] info packs load failed:', err); setPacksState('error'); });
  }, [bookingId]);

  useEffect(() => { loadSentItems(); }, [loadSentItems]);

  // The provider's own info packs and form library — what this booking could
  // be sent. Independent reads; one failing doesn't hide the rest.
  useEffect(() => {
    if (!user) return;
    let alive = true;
    Promise.allSettled([
      getProviderInfoPacksByUserId(user.id),
      getProviderFormLibrary(),
    ]).then(([packs, forms]) => {
      if (!alive) return;
      if (packs.status === 'fulfilled') { setProviderInfoPacks(packs.value); setProviderPacksState('ready'); }
      else { logger.error('[ProviderBookingDetail] provider info packs load failed:', packs.reason); setProviderPacksState('error'); }
      if (forms.status === 'fulfilled') { setLibraryForms(forms.value); setLibraryState('ready'); }
      else { logger.error('[ProviderBookingDetail] form library load failed:', forms.reason); setLibraryState('error'); }
    });
    return () => { alive = false; };
  }, [user]);

  const baseBooking = passedProviderBooking ?? fetchedBooking;
  // Keep the derived booking reference stable. The action handlers below are
  // intentionally memoized; recreating this object every render invalidated
  // all of them and caused needless re-renders of the detail screen.
  const booking = useMemo(() => {
    if (!baseBooking) return baseBooking;
    return {
      ...baseBooking,
      ...(liveBookingOverrides?.bookingDate !== undefined && { bookingDate: liveBookingOverrides.bookingDate }),
      ...(liveBookingOverrides?.bookingTime !== undefined && { bookingTime: liveBookingOverrides.bookingTime }),
      ...(liveBookingOverrides?.endTime !== undefined && { endTime: liveBookingOverrides.endTime }),
      ...(liveBookingOverrides?.status !== undefined && { status: liveBookingOverrides.status }),
      ...(liveBookingOverrides?.paymentStatus !== undefined && { paymentStatus: liveBookingOverrides.paymentStatus }),
    } as ConfirmedBooking;
  }, [baseBooking, liveBookingOverrides]);

  // Per booking, not per client: the server returns only the fields the
  // booked service's category gets (plus the safety fields), and only once
  // this provider has accepted the booking. Reloads when the status changes,
  // so accepting on this screen brings the profile in, and declining or a
  // cancellation takes it away. null = not shared, not "nothing on file".
  const bookingStatus = booking?.status;
  useEffect(() => {
    if (!clientUserId || !bookingId) return;
    let active = true;
    getClientBeautyProfileForBooking(bookingId)
      .then(p => {
        if (!active) return;
        setClientProfile(p);
        // Auto-expand if allergies or medical notes are present
        if (p && (p.allergies.length > 0 || p.medicalNotes)) {
          setProfileExpanded(true);
        }
      })
      .catch((err) => logger.error('[ProviderBookingDetail] client beauty profile load failed:', err));
    return () => { active = false; };
  }, [clientUserId, bookingId, bookingStatus]);

  // What this booking still hasn't been sent, from the provider's own packs
  // and forms that cover its service (an empty service list = every service).
  const missingPacks = useMemo(
    () => packsNotYetSent(providerInfoPacks, bookingInfoPacks.map(p => p.infoPackId), booking?.serviceName),
    [providerInfoPacks, bookingInfoPacks, booking?.serviceName],
  );
  const missingForms = useMemo(
    () => formsNotYetSent(libraryForms.filter(f => !f.isTerms), intakeForms, booking?.serviceName),
    [libraryForms, intakeForms, booking?.serviceName],
  );
  const hasPackForService = useMemo(
    () => providerInfoPacks.some(p => p.service_names.length === 0 || (!!booking?.serviceName && p.service_names.includes(booking.serviceName))),
    [providerInfoPacks, booking?.serviceName],
  );
  const hasFormForService = useMemo(
    () => libraryForms.some(f => !f.isTerms && (f.serviceNames.length === 0 || (!!booking?.serviceName && f.serviceNames.includes(booking.serviceName)))),
    [libraryForms, booking?.serviceName],
  );

  const sendMissingPack = useCallback(async (pack: ProviderInfoPackRow) => {
    if (!bookingId || sendingItemId) return;
    setSendingItemId(pack.id);
    try {
      await attachInfoPackToBooking(bookingId, pack.id);
      setBookingInfoPacks(await getInfoPacksByBooking(bookingId));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      // Let the DB's own guard through ("This booking was cancelled...").
      Alert.alert(tr('providerBookings.detail.pack.notSentTitle'), toUserMessageAllowingDbGuard(e, 'Could not send that info pack. Please try again.', 'ProviderBookingDetail.attachInfoPack'));
    } finally {
      setSendingItemId(null);
    }
  }, [bookingId, sendingItemId]);

  const sendMissingForm = useCallback(async (form: LibraryForm) => {
    if (!bookingId || !clientUserId || sendingItemId) return;
    setSendingItemId(form.id);
    try {
      const sent = await sendLibraryFormToClient(form.id, bookingId, clientUserId);
      setIntakeForms(prev => [...prev, sent]);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    } catch (e) {
      logger.error('[ProviderBookingDetail] send form failed:', e);
      Alert.alert(tr('providerBookings.detail.formNotSentTitle'), tr('providerBookings.detail.formNotSent'));
    } finally {
      setSendingItemId(null);
    }
  }, [bookingId, clientUserId, sendingItemId]);

  useEffect(() => {
    // Multi-service booking is gated off (MULTI_SERVICE_BOOKING_ENABLED): don't
    // resolve a booking's group siblings, so even a pre-existing group booking
    // opened directly (e.g. from a notification) is treated as a single booking
    // — the group badge, sibling list, and all-or-nothing group RPCs below all
    // key off groupSiblings.length > 1, which stays 1 here. See FUTURE_LOGIC.md.
    if (!MULTI_SERVICE_BOOKING_ENABLED) return;
    if (passedGroupSiblings || !booking?.groupBookingId) return;
    getGroupBookingSiblings(booking.groupBookingId)
      .then(rows => setFetchedGroupSiblings(rows.map(mapDbBookingToConfirmed)))
      .catch((err) => { logger.error('[ProviderBookingDetail] group siblings load failed:', err); setFetchedGroupSiblings([]); });
  }, [passedGroupSiblings, booking?.groupBookingId]);

  // Every other service in this client's group booking that this provider
  // also owns, INCLUDING the currently open one (so "3 services" reads as
  // the whole group, not "2 others"). Empty/single-item when not grouped.
  const groupSiblings = useMemo<ConfirmedBooking[]>(
    () => passedGroupSiblings ?? fetchedGroupSiblings ?? [],
    [passedGroupSiblings, fetchedGroupSiblings],
  );

  // Provider-hat mutations. These call the provider RPCs directly rather than
  // BookingContext's versions, which also rewrite the client's local booking
  // cache — wrong storage for this hat. The DB status-change trigger still owns
  // notifying the client, so there are no app-side inserts here either way.
  // Local status is reflected via liveBookingOverrides so the screen updates
  // without touching client-hat state.
  // The override is merged into `booking.status`, which the whole screen
  // compares against BookingStatus members — so store the MAPPED status, never
  // the raw DB string. They aren't interchangeable: DB 'confirmed' maps to
  // BookingStatus.UPCOMING ('upcoming'), so writing the raw value here would
  // silently match none of the status checks until the screen refetched.
  // Group bookings (groupSiblings.length > 1) route through the atomic group
  // RPCs so ALL of this provider's own sibling services move together — no
  // mixed status where one service confirms and another stays pending. Both
  // RPCs are all-or-nothing server-side (see fix_group_booking_atomic_
  // actions.sql): if any sibling can't legally make the transition, the RPC
  // throws and nothing changes, so the caller's catch block already gets a
  // specific, actionable message — no separate partial-failure UI needed
  // here. A single (non-grouped) booking is unaffected — same RPC as before.
  // Opened with openReschedule (e.g. from Add Booking's conflict warning):
  // open the reschedule modal once the booking has loaded and is actually
  // reschedulable. Guarded to fire once, then clears the param so it doesn't
  // reopen on a re-render or navigation back.
  const openRescheduleHandled = useRef(false);
  useEffect(() => {
    if (!openReschedule || openRescheduleHandled.current || !booking) return;
    // From an old reschedule notification, wait for the request lookup: "no
    // open request" can't be told apart from "not loaded yet" until it returns.
    if (fromRescheduleRequest && rescheduleLookup === 'loading') return;
    openRescheduleHandled.current = true;
    navigation.setParams({ openReschedule: undefined, fromRescheduleRequest: undefined, suggestedSlots: undefined } as never);
    // An old notification can outlive the booking it pointed at, and the
    // request it was about. Say what actually happened — cancelled, finished,
    // date passed, or the request already answered/closed — rather than a
    // generic refusal. getRescheduleBlock owns the booking-level precedence;
    // the request check only applies once the booking itself is fine. Shown in
    // the app's own bottom sheet, not the system alert.
    const block =
      getRescheduleBlock(booking.status, booking.bookingDate, booking.bookingTime) ??
      (fromRescheduleRequest && rescheduleLookup === 'done'
        ? getStaleRequestBlock(
            'provider',
            dbReschedule?.status === 'pending' || dbReschedule?.status === 'provider_responded' ? dbReschedule.status : null,
            booking.customerName ?? 'the client',
          )
        : null);
    if (block) {
      showAlert(block.title, block.message);
      return;
    }
    const openGroup = groupSiblings.length > 1;
    // Free times Becca found for this booking arrive already in the sheet,
    // ready to send or change. A group booking has its own sheet, so they're
    // only used for a single booking.
    const prefill = parseSuggestedSlots(suggestedSlots);
    if (!openGroup && prefill.length > 0) setInitRescheduleSlots(prefill);
    setTimeout(() => (openGroup ? setShowGroupRescheduleModal(true) : setShowInitRescheduleModal(true)), 260);
  }, [openReschedule, fromRescheduleRequest, suggestedSlots, rescheduleLookup, dbReschedule, booking, groupSiblings.length, navigation, showAlert]);

  const updateBookingStatus = useCallback(async (id: string, status: BookingStatus) => {
    const dbStatus = PROVIDER_BOOKING_DB_STATUS[status];
    if (!dbStatus) throw new Error(`Unsupported provider status transition: ${status}`);
    if (groupSiblings.length > 1 && booking?.groupBookingId) {
      await updateGroupBookingStatus(booking.groupBookingId, dbStatus as DbBooking['status']);
    } else {
      await dbUpdateBookingStatus(id, dbStatus as DbBooking['status']);
    }
    setLiveBookingOverrides(prev => ({ ...(prev ?? {}), status }));
  }, [groupSiblings.length, booking?.groupBookingId]);

  const cancelBooking = useCallback(async (id: string) => {
    if (groupSiblings.length > 1 && booking?.groupBookingId) {
      await providerCancelGroupBooking(booking.groupBookingId);
    } else {
      await providerCancelOwnBooking(id);
    }
    setLiveBookingOverrides(prev => ({ ...(prev ?? {}), status: BookingStatus.CANCELLED }));
  }, [groupSiblings.length, booking?.groupBookingId]);

  // Fetch available slots once the provider picks a date in the reschedule modal
  useEffect(() => {
    if (!initSlotDate || !booking?.providerId) { setInitSuggestedTimes([]); setInitSelectedTimes([]); return; }
    let cancelled = false;
    setInitLoadingTimes(true);
    // The booking's service, so its latest start is respected. The client's
    // accept is refused by the server for a time past it anyway.
    AvailabilityService.getAvailableSlotTimes(booking.providerId, initSlotDate, undefined, booking.serviceId || undefined)
      .then(slots => { if (!cancelled) { setInitSuggestedTimes(slots); setInitSelectedTimes([]); } })
      .catch((err) => { logger.error('[ProviderBookingDetail] available slots load failed:', err); if (!cancelled) setInitSuggestedTimes([]); })
      .finally(() => { if (!cancelled) setInitLoadingTimes(false); });
    return () => { cancelled = true; };
  }, [initSlotDate, booking?.providerId, booking?.serviceId]);

  const toggleInitTime = useCallback((time: string) => {
    setInitSelectedTimes(prev => prev.includes(time) ? prev.filter(t => t !== time) : [...prev, time]);
  }, []);

  const handlePickCustomTime = useCallback((d: Date) => {
    const hh = String(d.getHours()).padStart(2, '0');
    const mm = String(d.getMinutes()).padStart(2, '0');
    const time = `${hh}:${mm}`;
    setInitSelectedTimes(prev => prev.includes(time) ? prev : [...prev, time]);
  }, []);

  const handleAddInitSlot = useCallback(() => {
    if (!initSlotDate) { setInitInputError(tr('providerBookings.detail.reschedule.pickDateFirst')); return; }
    if (initSelectedTimes.length === 0) { setInitInputError(tr('providerBookings.detail.reschedule.pickTime')); return; }
    setInitInputError('');
    setInitRescheduleSlots(prev => {
      const existing = prev.find(s => s.date === initSlotDate);
      if (existing) return prev.map(s => s.date === initSlotDate ? { ...s, times: [...new Set([...s.times, ...initSelectedTimes])] } : s);
      return [...prev, { date: initSlotDate, times: initSelectedTimes }];
    });
    setInitSlotDate(''); setInitSuggestedTimes([]); setInitSelectedTimes([]);
  }, [initSlotDate, initSelectedTimes]);

  // Single submit handler for the merged reschedule-proposal modal. The two
  // paths call genuinely different RPCs with different meaning — this is NOT
  // just cosmetic branching:
  //  - Responding to an existing client request (canRespondToReschedule, i.e.
  //    dbReschedule.status === 'pending') calls respondToRescheduleRequest,
  //    which resolves that specific request row and (optionally) carries the
  //    apology text onto response_note.
  //  - Provider-initiating with no pending client request calls
  //    upsertProviderRescheduleRequest, which creates/updates a
  //    provider-initiated request row from scratch.
  // Both are trigger-notified server-side (handle_reschedule_request_change()
  // in supabase/fix_reschedule_flow_completion.sql) — no app-side insert here.
  //
  // `anyway` is the provider's yes to going past one of their own rules: a
  // time outside their hours, a date past their booking window, or a time
  // sooner than their minimum notice. They're asked when the times picked run
  // outside the hours, or when the database refuses the offer over any of the
  // three, as a waitlist offer does for the hours. The app looks at the hours
  // first because the database never checks a time overlapping the booking's
  // own: that one isn't held (owner, 2026-12-20: they should still be told).
  // The window and notice are left to the database: an overlapping time is on
  // the booking's own day, and the client's accept skips both for an offered
  // time.
  const handleInitRescheduleSubmit = useCallback(async () => {
    if (initRescheduleSlots.length === 0) { setInitInputError(tr('providerBookings.detail.reschedule.addSlot')); return; }
    if (!booking) return;
    // Computed here (not from the `canRespondToReschedule` const, which is
    // derived after this component's early-return guards and so isn't in
    // scope for hooks declared above it) directly off dbReschedule state —
    // same condition, same meaning: a still-pending client request.
    const respondingToClientRequest = dbReschedule?.status === 'pending';
    const note = offerNote.trim();
    const startMinutes = parseTimeToMinutes(booking.bookingTime);
    const endMinutes = booking.endTime ? parseTimeToMinutes(booking.endTime) : startMinutes;
    const lengthMinutes = endMinutes > startMinutes ? endMinutes - startMinutes : parseDurationToMinutes(booking.duration ?? '');
    const runsOutsideHours = async (): Promise<boolean> => {
      if (!booking.providerId) return false;
      try {
        return await AvailabilityService.offersTimeOutsideHours(booking.providerId, initRescheduleSlots, lengthMinutes, booking.serviceId || undefined);
      } catch (err) {
        // The offer still goes to the database, which checks the hours itself.
        logger.error('[ProviderBookingDetail] working hours check failed:', err);
        return false;
      }
    };
    // Their own diary, their call. The dialog can't show over this sheet, so
    // the sheet steps aside with everything they entered kept, and comes back
    // however the dialog is closed.
    const askAnyway = (rule: OwnRule) => {
      let offerAnyway = false;
      const question = offerAnywayQuestion(rule, initRescheduleSlots, firstNameOf(booking.customerName) ?? 'them');
      setShowInitRescheduleModal(false);
      setTimeout(() => {
        showConfirm(
          question.title,
          question.message,
          [
            { text: tr('common.cancel'), style: 'cancel' },
            { text: tr('providerBookings.waitlist.offerAnyway'), onPress: () => { offerAnyway = true; } },
          ],
          'sheet',
          () => setTimeout(() => {
            setShowInitRescheduleModal(true);
            if (offerAnyway) void send(true);
          }, 260),
        );
      }, 350);
    };
    const send = async (anyway: boolean): Promise<void> => {
      setInitLoading(true);
      setInitInputError('');
      try {
        if (!anyway && await runsOutsideHours()) {
          askAnyway('hours');
          return;
        }
        if (respondingToClientRequest) {
          const responseNote = [sendApology ? apologyText.trim() : '', note].filter(Boolean).join('\n\n') || undefined;
          if (anyway) {
            await providerOfferRescheduleOutsideHours({ bookingId: booking.id, slots: initRescheduleSlots, note: responseNote ?? null, cancelIfDeclined, answeringRequest: true });
          } else {
            await respondToRescheduleRequest(booking.id, initRescheduleSlots, responseNote, cancelIfDeclined);
          }
          setDbReschedule(prev => prev ? { ...prev, status: 'provider_responded', provider_available_slots: initRescheduleSlots, cancel_if_declined: cancelIfDeclined, response_note: responseNote ?? null } : prev);
        } else {
          if (anyway) {
            await providerOfferRescheduleOutsideHours({ bookingId: booking.id, slots: initRescheduleSlots, note: note || null, cancelIfDeclined, answeringRequest: false });
          } else {
            await upsertProviderRescheduleRequest({
              booking_id: booking.id,
              proposed_slots: initRescheduleSlots,
              cancel_if_declined: cancelIfDeclined,
              note,
            });
          }
          setDbReschedule(prev => prev ? { ...prev, status: 'provider_responded', provider_available_slots: initRescheduleSlots, requested_by: 'provider', cancel_if_declined: cancelIfDeclined, response_note: note || null } : {
            id: '', booking_id: booking.id, requested_by: 'provider', original_date: booking.bookingDate,
            original_time: booking.bookingTime, requested_dates: [], provider_available_slots: initRescheduleSlots,
            status: 'provider_responded', reschedule_count: 0, cancel_if_declined: cancelIfDeclined, response_note: note || null, created_at: new Date().toISOString(), updated_at: new Date().toISOString(),
          });
        }
        setInitSent(true);
      } catch (err) {
        const rule = anyway ? null : ownRuleRefused(err);
        if (rule) {
          askAnyway(rule);
          return;
        }
        logger.error('[ProviderBookingDetail] send reschedule response failed:', err);
        // A DB guard (P0001) is written for the provider, e.g. the appointment
        // started while this sheet was open; show it as it is.
        setInitInputError(err instanceof Error && (err.message.startsWith('Cancel if declined is not available yet') || err.message.startsWith('Reschedule notes are not available yet'))
          ? err.message
          : providerOfferRefusalMessage(err, toUserMessageAllowingDbGuard(
              err,
              respondingToClientRequest ? 'Could not send response. Please try again.' : 'Could not send reschedule request. Please try again.',
              'ProviderBookingDetail.sendReschedule',
            )));
      } finally {
        setInitLoading(false);
      }
    };
    await send(false);
  }, [initRescheduleSlots, booking, dbReschedule?.status, sendApology, apologyText, cancelIfDeclined, offerNote, showConfirm]);

  const closeInitRescheduleModal = useCallback(() => {
    setShowInitRescheduleModal(false);
    setInitRescheduleSlots([]); setInitSlotDate('');
    setInitSuggestedTimes([]); setInitSelectedTimes([]); setInitCustomTimePickerVisible(false);
    setInitInputError(''); setInitSent(false);
    setSendApology(false);
    setCancelIfDeclined(false);
    setOfferNote('');
  }, []);

  // Decline a client's reschedule request outright — no alternative times
  // required. Only meaningful when responding to a real client request
  // (dbReschedule.status === 'pending'); there is nothing to decline when the
  // provider is initiating from scratch, so the caller only wires this up in
  // that mode. Closes the modal itself rather than routing through the
  // "sent" success screen — confirmDeclineRequest (below) already got an
  // explicit confirmation, and the reschedule section on the receipt updates
  // from the dbReschedule state change here regardless of modal visibility.
  const handleDeclineRequest = useCallback(async () => {
    if (!booking) return;
    setRespondLoading(true);
    try {
      await rejectRescheduleRequest(booking.id, sendApology ? apologyText : undefined);
      setDbReschedule(prev => prev ? { ...prev, status: 'rejected' } : prev);
      closeInitRescheduleModal();
    } catch (err) {
      Alert.alert(tr('providerBookings.detail.reschedule.declineFailedTitle'), toUserMessage(err, 'That reschedule request is still open. Please try again.', 'ProviderBookingDetail.declineReschedule'));
    } finally {
      setRespondLoading(false);
    }
  }, [booking, sendApology, apologyText, closeInitRescheduleModal]);

  const confirmDeclineRequest = useCallback(() => {
    setPendingConfirm({
      title: tr('providerBookings.detail.reschedule.declineTitle'),
      message: tr('providerBookings.detail.reschedule.declineBody'),
      confirmLabel: tr('providerBookings.detail.decline'),
      destructive: true,
      onConfirm: handleDeclineRequest,
    });
  }, [handleDeclineRequest]);

  // What counts as a bookable time for the group on a given day: a start
  // where the WHOLE chain (every sibling this provider owns, in original
  // date/time order) fits back-to-back — same rule and same
  // AvailabilityService call CartScreen.tsx's client-side group reschedule
  // already uses. Chains are cached by start time so tapping a calendar
  // time resolves straight back to its full per-sibling schedule without a
  // second round trip.
  const groupSlotResolver = useCallback(
    async (date: string): Promise<string[]> => {
      if (groupSiblings.length < 2 || !booking?.providerId) return [];
      try {
        const orderedSiblings = [...groupSiblings].sort(
          (a, b) => (a.bookingDate + a.bookingTime).localeCompare(b.bookingDate + b.bookingTime)
        );
        const chains = await AvailabilityService.findAllBackToBackSlots(
          booking.providerId,
          orderedSiblings.map(s => ({ serviceId: s.serviceId ?? '', duration: s.duration })),
          date,
        );
        if (!chains) return [];
        chains.forEach(chain => {
          groupChainsByStart.current.set(`${date}|${chain[0]!.time}`, chain);
        });
        return chains.map(chain => chain[0]!.time);
      } catch (err) {
        logger.error('[ProviderBookingDetail] back-to-back slot search failed:', err);
        return [];
      }
    },
    [groupSiblings, booking?.providerId]
  );

  const groupRescheduleChain = useMemo(
    () => (groupRescheduleDate && groupRescheduleTime
      ? groupChainsByStart.current.get(`${groupRescheduleDate}|${groupRescheduleTime}`) ?? null
      : null),
    [groupRescheduleDate, groupRescheduleTime]
  );

  // Add the currently-picked day+chain as one proposed option (the provider
  // can add several candidate days before sending, same "build a list of
  // options" pattern as the single-booking initiate flow above).
  const handleAddGroupDateOption = useCallback(() => {
    if (!groupRescheduleDate || !groupRescheduleChain) {
      setGroupRescheduleError(tr('providerBookings.detail.reschedule.pickDateTimeFirst'));
      return;
    }
    setGroupRescheduleError('');
    setGroupDateOptions(prev => {
      if (prev.some(o => o.date === groupRescheduleDate)) return prev;
      return [...prev, { date: groupRescheduleDate, chain: groupRescheduleChain }];
    });
    setGroupRescheduleDate('');
    setGroupRescheduleTime('');
  }, [groupRescheduleDate, groupRescheduleChain]);

  const handleSendGroupReschedule = useCallback(async () => {
    if (groupDateOptions.length === 0) {
      setGroupRescheduleError(tr('providerBookings.detail.reschedule.addDateOption'));
      return;
    }
    if (!booking?.groupBookingId) return;

    const orderedSiblings = [...groupSiblings].sort(
      (a, b) => (a.bookingDate + a.bookingTime).localeCompare(b.bookingDate + b.bookingTime)
    );

    setGroupRescheduleSending(true);
    setGroupRescheduleError('');
    try {
      // One proposal entry per sibling, each carrying its OWN shifted time
      // across every candidate day — index-aligned with orderedSiblings
      // since every chain in groupDateOptions was resolved against that
      // same ordering (see groupSlotResolver).
      const proposals = orderedSiblings.map((sibling, i) => ({
        booking_id: sibling.id,
        available_slots: groupDateOptions.map(opt => ({
          date: opt.date,
          times: [opt.chain[i]!.time],
        })),
      }));
      await providerInitiateGroupReschedule(booking.groupBookingId, proposals);
      setInitSent(true);
    } catch (err: unknown) {
      // A P0001 guard names the sibling that blocked this all-or-nothing move,
      // so it's shown as-is; any other coded error is backend detail.
      setGroupRescheduleError(
        toUserMessageAllowingDbGuard(err, 'Could not send reschedule request. Please try again.', 'ProviderBookingDetail.groupReschedule')
      );
    } finally {
      setGroupRescheduleSending(false);
    }
  }, [groupDateOptions, booking?.groupBookingId, groupSiblings]);

  const closeGroupRescheduleModal = useCallback(() => {
    setShowGroupRescheduleModal(false);
    setGroupRescheduleDate(''); setGroupRescheduleTime('');
    setGroupDateOptions([]); setGroupRescheduleError(''); setInitSent(false);
    groupChainsByStart.current = new Map();
  }, []);

  const releaseAddressNow = useCallback(async () => {
    if (!booking || releasingAddress) return;
    setReleasingAddress(true);
    try {
      // releaseBookingAddress already sends the client's ONE "Address Now
      // Available" notification — this used to ALSO send its own "Address
      // Released" notification right after, so the client got two for the
      // same event. Don't duplicate it here.
      await releaseBookingAddress(booking.id);
      const now = new Date().toISOString();
      setAddressReleasedAt(now);
    } catch (err) {
      Alert.alert(tr('providerBookings.detail.address.notSentTitle'), toUserMessage(err, 'Could not send your address. Please try again.', 'ProviderBookingDetail.releaseAddress'));
    } finally {
      setReleasingAddress(false);
    }
  }, [booking, releasingAddress]);

  // Sending an address is irreversible — there is no "unsend", and for a
  // mobile or home-studio provider the address in question is their home. So
  // a manual release asks first, every time, rather than firing on one tap.
  const handleReleaseAddress = useCallback(async () => {
    if (!booking || releasingAddress) return;
    // Fetched here rather than held in state: it's a private address, only
    // needed on the rare taps that actually send one, and RLS scopes
    // getMyProviderFullAddress to the caller's own row. A failed read just
    // drops the preview line — it must not block the send.
    const address = await getMyProviderFullAddress().catch((err) => { logger.error('[ProviderBookingDetail] address preview load failed:', err); return null; });
    Alert.alert(
      tr('providerBookings.detail.address.confirmTitle'),
      'Check it\u2019s correct before sending \u2014 this can\u2019t be undone.'
        + (address ? `\n\n${address}` : ''),
      [
        { text: tr('common.cancel'), style: 'cancel' },
        { text: tr('providerBookings.detail.address.send'), onPress: () => { void releaseAddressNow(); } },
      ],
    );
  }, [booking, releasingAddress, releaseAddressNow]);

  // NULL is a real state, not a missing one: it means this provider shares no
  // address at all (the default, and the only default, for mobile). Coercing
  // it to 'manual' put a send button in front of someone who chose not to
  // share. isAddressReleasedByPolicy treats an unknown policy as "not
  // released", so passing null through is safe.
  const addressPolicy = useMemo(
    () => addressSettings?.address_release_policy ?? null,
    [addressSettings]
  );

  const isAddressReleased = useMemo(() => {
    if (!booking) return false;
    const apptMs = booking.bookingDate && booking.bookingTime
      ? createBookingDateTime(booking.bookingDate, booking.bookingTime).getTime()
      : null;
    return isAddressReleasedByPolicy({
      policy: addressPolicy,
      isConfirmed:
        booking.status === BookingStatus.UPCOMING ||
        booking.status === BookingStatus.IN_PROGRESS ||
        booking.status === BookingStatus.COMPLETED,
      appointmentAtMs: apptMs,
      addressReleasedAt,
    });
  }, [booking, addressReleasedAt, addressPolicy]);

  // Read off the provider's OWN business_type (getProviderAddressPolicy), not
  // off the booking — a booking read through the provider path doesn't carry
  // provider_business_type, and isMobileBooking's clientAddress fallback would
  // then answer "mobile?" with "did an address happen to arrive?", which is
  // the very question the Location row is trying to report on.
  const isMobileProvider = addressSettings?.business_type === 'mobile';
  // Until getProviderAddressPolicy answers, this screen does not know whose
  // address the venue is. Rendering anything in the meantime picks the
  // non-mobile branch by default, which flashed the wrong status up as the
  // appointment's Location before the row switched to "Waiting for client's
  // address". Hold the row rather than guess.
  const addressKnown = addressSettingsLoaded;
  const hasClientAddress = !!booking?.clientAddress?.trim();

  // Group-scoped copy for the confirm modal — shown whenever this booking is
  // one of multiple services this provider has in the same client group, so
  // the provider isn't surprised that tapping one button moves every sibling
  // service at once (that's the point — see updateBookingStatus/cancelBooking
  // above, which already route to the atomic group RPC in this case).
  const groupSuffix = groupSiblings.length > 1
    ? ` This applies to all ${groupSiblings.length} of this client's services with you.`
    : '';

  const handleStatusChange = useCallback(
    (newStatus: BookingStatus) => {
      if (!booking) return;
      const label = BOOKING_STATUS_LABELS[newStatus] || newStatus;
      // A no-show is an accusation about someone who isn't in the room to
      // answer it, and it's terminal (TERMINAL_BOOKING_STATUSES — no RPC can
      // move a booking back out of it). So it gets its own copy rather than
      // the neutral "the status will be updated" line every other transition
      // uses: the accused gets a say, and there is no undo.
      const isNoShow = newStatus === BookingStatus.NO_SHOW;
      const clientName = booking.customerName?.trim() || 'The client';
      setPendingConfirm({
        title: isNoShow ? 'Mark as No Show?' : `Mark as ${label}`,
        message: isNoShow
          ? `${clientName} will have a chance to dispute and escalate the no-show if it's false. This can't be undone.${groupSuffix} Are you sure?`
          : `The booking status will be updated to ${label}.${groupSuffix}`,
        confirmLabel: tr('providerBookings.detail.markAsButton', { status: label }),
        destructive: newStatus === BookingStatus.NO_SHOW,
        onConfirm: async () => {
          // The on_booking_status_changed DB trigger notifies the client
          // (in_progress / no_show / review request) — no app-side insert,
          // or the client would be pinged twice.
          await updateBookingStatus(booking.id, newStatus);
          navigation.goBack();
        },
      });
    },
    [booking, updateBookingStatus, navigation, groupSuffix]
  );

  // The mirror image of handleStatusChange's no-show branch: here the
  // provider is the one who was accused (status 'provider_no_show', set by the
  // client via client_mark_provider_no_show). Same rules, same window, same
  // absence of any adjudication — dispute_no_show() decides who may call it.
  const canDispute = useMemo(
    () => !!booking && canDisputeNoShow(booking, BookingStatus.PROVIDER_NO_SHOW),
    [booking],
  );

  const handleSubmitDispute = useCallback(async () => {
    if (!booking || !disputeReason.trim()) return;
    setDisputeBusy(true);
    try {
      const { ticketNumber } = await fileNoShowDispute(booking, disputeReason, 'provider', activeMode);
      setShowDisputeModal(false);
      setDisputeReason('');
      // A null ticket means the dispute is recorded but the support ticket
      // didn't file — don't quote a reference that doesn't exist, and don't
      // call it a failure either (see fileNoShowDispute).
      Alert.alert(
        tr('providerBookings.detail.dispute.sentTitle'),
        ticketNumber
          ? `Your client has been told you dispute this, and support has a copy. Your reference is #${ticketNumber}.`
          : `Your client has been told you dispute this. We couldn't reach support just now — email ${SUPPORT_EMAIL} if you don't hear back.`,
      );
      refreshBookingStatus();
    } catch (err) {
      Alert.alert(
        tr('providerBookings.detail.dispute.failedTitle'),
        toUserMessageAllowingDbGuard(
          err,
          'Please try again in a moment.',
          'ProviderBookingDetail.handleSubmitDispute',
        ),
      );
    } finally {
      setDisputeBusy(false);
    }
  }, [booking, disputeReason, activeMode, refreshBookingStatus]);

  const handleConfirm = useCallback(() => {
    if (!booking) return;
    setPendingConfirm({
      title: tr('providerBookings.history.confirmAlert.title'),
      message: `${tr('providerBookings.confirm.notified')}${groupSuffix}`,
      confirmLabel: tr('providerBookings.history.confirmAlert.title'),
      onConfirm: async () => {
        // pending → confirmed fires the DB trigger, which notifies the client
        await updateBookingStatus(booking.id, BookingStatus.UPCOMING);
        navigation.goBack();
      },
    });
  }, [booking, updateBookingStatus, navigation, groupSuffix]);

  const handleDecline = useCallback(() => {
    if (!booking) return;
    setPendingConfirm({
      title: tr('providerBookings.detail.declineBooking'),
      message: `${tr('providerBookings.detail.notifiedCannotUndo')}${groupSuffix}`,
      confirmLabel: tr('providerBookings.detail.decline'),
      destructive: true,
      onConfirm: async () => {
        // pending → cancelled by the provider: the DB trigger sends the
        // client the "declined" notification and invites the next waitlist
        // entry — no app-side inserts, or both would fire twice.
        await cancelBooking(booking.id);
        navigation.goBack();
      },
    });
  }, [booking, cancelBooking, navigation, groupSuffix]);

  const handleCancel = useCallback(() => {
    if (!booking) return;
    setPendingConfirm({
      title: tr('providerBookings.detail.cancelBooking'),
      message: `${tr('providerBookings.detail.cannotUndoNotified')}${groupSuffix}`,
      confirmLabel: tr('providerBookings.detail.cancelBooking'),
      destructive: true,
      onConfirm: async () => {
        // The DB trigger notifies the client and invites the next waitlist
        // entry on cancellation — no app-side inserts needed.
        await cancelBooking(booking.id);
        navigation.goBack();
      },
    });
  }, [booking, cancelBooking, navigation, groupSuffix]);

  useEffect(() => {
    void clientRefundNonce;
    if (!bookingId) return undefined;
    let active = true;
    // The held payout only matters alongside an open request, but both are
    // one-row reads, so they go together.
    Promise.all([getRefundRequestsForBooking(bookingId), getHeldPayoutPence(bookingId)])
      .then(([rows, heldPence]) => {
        if (!active) return;
        const open = rows.find(isRefundRequestOpen) ?? null;
        setClientRefundRequest(open);
        setRefundHoldPence(open ? heldPence : null);
      })
      // The request is safe server-side and the notification has it; without
      // the card the provider can still refund from the ⋯ sheet.
      .catch(err => logger.error('[ProviderBookingDetail] refund requests failed to load:', err));
    return () => { active = false; };
  }, [bookingId, clientRefundNonce]);

  const submitPassOn = useCallback(async () => {
    if (!booking || !clientRefundRequest || !passOnText || passOnBusy) return;
    setPassOnBusy(true);
    try {
      const { ticketNumber } = await passRefundRequestOn(booking, clientRefundRequest, passOnText, activeMode);
      setShowPassOnModal(false);
      setPassOnNote('');
      setPassOnReason(null);
      setClientRefundNonce(n => n + 1);
      showAlert(
        tr('providerBookings.detail.passOn.sentTitle'),
        ticketNumber
          ? `Cerviced will review it against your policy and let you both know. Your reference is #${ticketNumber}.`
          : `Cerviced will review it against your policy. We couldn't reach support just now, so email ${SUPPORT_EMAIL} if you don't hear back.`,
      );
    } catch (err) {
      logger.error('[ProviderBookingDetail] pass refund request on failed:', err);
      showAlert(
        tr('providerBookings.detail.passOn.failedTitle'),
        // pass_refund_request_to_cerviced()'s guards are written for people.
        toUserMessageAllowingDbGuard(err, 'Please try again in a moment.', 'ProviderBookingDetail.passRefundRequestOn'),
      );
    } finally {
      setPassOnBusy(false);
    }
  }, [booking, clientRefundRequest, passOnText, passOnBusy, activeMode, showAlert]);

  // Issue a refund through the same Stripe-backed path the Payments screen
  // uses (IssueRefundSheet -> refund-payment edge function). This returns the
  // client's money, and can optionally cancel the appointment too.
  const handleRefund = useCallback(() => { if (booking) setRefundOpen(true); }, [booking]);

  const handleRefunded = useCallback(({ completed, isFull, title, message }: RefundIssued) => {
    setLiveBookingOverrides(prev => ({
      ...(prev ?? {}),
      paymentStatus: !completed
        ? PaymentStatus.REFUND_PENDING
        : isFull ? PaymentStatus.REFUNDED : PaymentStatus.PARTIALLY_REFUNDED,
    }));
    setRefundOpen(false);
    // The bookings trigger has closed the client's request, if there was one.
    setClientRefundNonce(n => n + 1);
    showAlert(title, message);
  }, [showAlert]);

  const handleCallClient = useCallback(() => {
    if (!booking?.customerPhone) return;
    Linking.openURL(`tel:${booking.customerPhone}`);
  }, [booking]);

  const handleOpenChat = useCallback(async () => {
    if (!booking?.providerId || !clientUserId) return;
    try {
      const clientName = booking.customerName ?? 'Client';
      const conversationId = await getOrCreateConversation(booking.providerId, clientUserId);
      navigation.navigate('ProviderConversation', { conversationId, clientUserId, clientName });
    } catch (err) {
      Alert.alert(tr('providerBookings.detail.chat.unavailableTitle'), toUserMessage(err, 'Could not open this chat. Please try again.', 'ProviderBookingDetail.openChat'));
    }
  }, [booking, clientUserId, navigation]);

  const handleShare = useCallback(async () => {
    if (!booking) return;
    try {
      const html = buildProviderInvoiceHTML(booking);
      const { uri } = await Print.printToFileAsync({ html, ...A4_PRINT_SIZE });
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: tr('providerBookings.detail.invoice.share'), UTI: 'com.adobe.pdf' });
    } catch (err) {
      Alert.alert(tr('providerBookings.detail.invoice.failedTitle'), toUserMessage(err, 'Could not generate the invoice. Please try again.', 'ProviderBookingDetail.shareInvoice'));
    }
  }, [booking]);

  // Recover the real length of a booking whose row never got an end_time
  // written (see insertDirectBooking / the ProviderHomeScreen counterpart of
  // this fetch) — only fires when this specific booking actually needs it,
  // never a per-list-row fetch.
  const [recoveredServiceDurationMinutes, setRecoveredServiceDurationMinutes] = useState<number | undefined>(undefined);
  useEffect(() => {
    setRecoveredServiceDurationMinutes(undefined);
    if (booking?.duration || !booking?.serviceId) return;
    if (booking.bookingTime && booking.endTime && booking.bookingTime !== booking.endTime) return;
    let cancelled = false;
    getServiceDurationsByIds([booking.serviceId])
      .then(map => { if (!cancelled) setRecoveredServiceDurationMinutes(map.get(booking.serviceId!)); })
      .catch(err => logger.error('[ProviderBookingDetail] service duration lookup failed:', err));
    return () => { cancelled = true; };
  }, [booking?.serviceId, booking?.duration, booking?.bookingTime, booking?.endTime]);

  // Must be above early returns — hooks cannot be called after conditional returns
  const displayDuration = useMemo(() => {
    if (!booking) return '';
    if (booking.duration) return booking.duration;
    if (booking.bookingTime && booking.endTime && booking.bookingTime !== booking.endTime) {
      const parseMin = (t: string) => {
        const clean = t.trim().toUpperCase();
        const isPM = clean.includes('PM');
        const isAM = clean.includes('AM');
        const part = clean.replace(/[AP]M/i, '').trim();
        const [hs, ms] = part.split(':');
        let h = parseInt(hs || '0', 10);
        const m = parseInt(ms || '0', 10);
        if (isAM && h === 12) h = 0;
        if (isPM && h !== 12) h += 12;
        return h * 60 + m;
      };
      const diff = parseMin(booking.endTime) - parseMin(booking.bookingTime);
      if (diff > 0) {
        const h = Math.floor(diff / 60);
        const m = diff % 60;
        if (h > 0 && m > 0) return `${h}h ${m}m`;
        if (h > 0) return `${h}h`;
        return `${m}m`;
      }
    }
    if (recoveredServiceDurationMinutes) return formatDurationMinutes(recoveredServiceDurationMinutes);
    return '';
  }, [booking, recoveredServiceDurationMinutes]);

  if (fetching) {
    return (
      <View style={[styles.root, { backgroundColor: P.bg }]}>
        <SafeAreaView style={styles.container}>
          <View style={styles.emptyState}>
            <ActivityIndicator size="large" color={P.accent} />
          </View>
        </SafeAreaView>
      </View>
    );
  }

  if (!booking) {
    return (
      <View style={[styles.root, { backgroundColor: P.bg }]}>
        <SafeAreaView style={styles.container}>
          <View style={styles.emptyState}>
            <Text style={[styles.emptyText, { color: P.text }]}>{tr('providerBookings.detail.notFound')}</Text>
          </View>
        </SafeAreaView>
      </View>
    );
  }

  // Provider-side in-progress actions use the same purple as Booking History.
  const statusColor = dbReschedule?.status === 'pending' || dbReschedule?.status === 'provider_responded'
    ? '#FF9500'
    : booking.status === BookingStatus.IN_PROGRESS
    ? PROVIDER_IN_PROGRESS_PURPLE
    : BOOKING_STATUS_COLORS[booking.status] || '#007AFF';

  const isActive = booking.status === BookingStatus.UPCOMING || booking.status === BookingStatus.IN_PROGRESS;
  const isPendingConfirmation = booking.status === BookingStatus.PENDING;
  const isPending = booking.isPendingReschedule || dbReschedule?.status === 'pending';
  const hasRescheduleRequest = dbReschedule?.status === 'pending' || dbReschedule?.status === 'provider_responded';
  const canRespondToReschedule = dbReschedule?.status === 'pending';
  const blurTint = isDarkMode ? 'dark' : 'light';

  // ── Time-based action gating ──
  // Start Appointment: only on the appointment day. No Show: only once the
  // start time has passed (you can't no-show someone before they're due).
  // Confirm: not for requests whose date/time has already gone by.
  const apptStart = booking.bookingDate && booking.bookingTime
    ? createBookingDateTime(booking.bookingDate, booking.bookingTime)
    : null;
  const isApptToday = booking.bookingDate === dateToYMD(new Date());
  const apptStartPassed = !!apptStart && apptStart.getTime() < Date.now();
  const pendingExpired = isPendingConfirmation && apptStartPassed;
  // When this request is declined automatically if it isn't answered.
  const requestDeadline = isPendingConfirmation && apptStart && booking.createdAt
    ? requestAnswerDeadline(new Date(booking.createdAt), apptStart)
    : null;

  const totalPrice = (booking.price ?? 0) + (booking.addOns?.reduce((s: number, a: { price: number }) => s + (a.price ?? 0), 0) ?? 0);
  const initials = (booking.customerName || '?').split(' ').map((w: string) => w[0]).join('').toUpperCase().slice(0, 2);
  const perf = isDarkMode ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.10)';
  // One outline for the card edge AND the tear-line notches, so it reads as a
  // single line that dips in at each notch. A separate notch rim showed up as a
  // ring stuck on the card, and the old near-white edge was invisible on the
  // light background, so the cut-outs didn't read at all.
  const cardBorder = isDarkMode ? 'rgba(255,255,255,0.20)' : 'rgba(0,0,0,0.10)';
  const rowDiv = isDarkMode ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.06)';
  const timeRange = booking.bookingTime && booking.endTime && booking.bookingTime !== booking.endTime
    ? `${booking.bookingTime} – ${booking.endTime}`
    : booking.bookingTime || '—';
  // The receipt's headline: "Thursday 3rd Oct · 2:00 PM – 4:00 PM".
  const receiptWhen = booking.bookingDate
    ? `${formatDayOrdinalShortMonth(booking.bookingDate)} · ${timeRange}`
    : timeRange;

  return (
    <View style={[styles.root, { backgroundColor: P.bg }]}>
      <SafeAreaView edges={['top']} style={{ backgroundColor: P.bg }}>
        {/* ── Calendar-style header ── */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => closeWithinTab(navigation)}
            hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            style={[styles.iconBtn, { backgroundColor: P.surface }]}
          >
            <Ionicons name="chevron-back" size={18} color={P.text} />
          </TouchableOpacity>
          <View style={styles.headerTitleWrap}>
            <Text style={[styles.headerTitle, { color: P.text }]} numberOfLines={1}>
              {tr('providerBookings.detail.title')}
            </Text>
          </View>
          <View style={styles.headerRight}>
            <TouchableOpacity
              onPress={() => setShowHelpDropdown(v => !v)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={[styles.iconBtn, { backgroundColor: P.surface }]}
            >
              <Ionicons name="help-circle-outline" size={17} color={P.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={handleShare}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={[styles.iconBtn, { backgroundColor: P.surface }]}
            >
              <Ionicons name="share-outline" size={17} color={P.text} />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowMoreSheet(true)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              style={[styles.iconBtn, { backgroundColor: P.surface }]}
            >
              <Ionicons name="ellipsis-horizontal" size={16} color={P.text} />
            </TouchableOpacity>
          </View>
        </View>
      </SafeAreaView>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >

        {/* ══════════════ THE RECEIPT ══════════════ */}
        <View style={styles.receiptScene}>
          {/* One sheet peeking out from under the card */}
          <View style={[styles.receiptDepthLayer, styles.receiptDepth1, {
            backgroundColor: isDarkMode ? 'rgba(255,255,255,0.09)' : 'rgba(255,255,255,0.75)',
            borderColor: isDarkMode ? 'rgba(255,255,255,0.12)' : 'rgba(240,240,240,0.85)',
          }]} />

          {/* Main receipt card */}
          <View style={styles.receiptOuter}>
          <BlurView intensity={isDarkMode ? 45 : 65} tint={blurTint} style={styles.receiptBlur}>
            <View style={styles.receiptCard}>
              {/* The card's edge, drawn as the first child so the tear-line
                  notches render over it. A border on the card itself sits on
                  top of every child, and ran straight through each notch. */}
              <View pointerEvents="none" style={[styles.receiptBorder, { borderColor: cardBorder }]} />

              {/* Top-edge highlight (light catching the glass) */}
              <View style={[styles.receiptTopHighlight, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.70)' }]} />

              {/* ── Receipt Header ── */}
              <View style={styles.receiptHeader}>
                <Text style={[styles.receiptBrand, { color: P.text }]}>CERVICED</Text>
                <Text style={[styles.receiptSubBrand, { color: P.sub }]}>{tr('providerBookings.detail.receipt')}</Text>
                <Text style={[styles.receiptTime, { color: P.sub }]}>{receiptWhen}</Text>
                <View style={[styles.statusBadge, { backgroundColor: statusColor + '20', borderColor: statusColor + '50' }]}>
                  <View style={[styles.statusDot, { backgroundColor: statusColor }]} />
                  <Text style={[styles.statusBadgeText, { color: statusColor }]}>
                    {isDeclinedRequest(booking) ? tr('providerBookings.status.declined') : BOOKING_STATUS_LABELS[booking.status]}{dbReschedule?.status === 'provider_responded'
                      ? `  ·  ${tr('providerBookings.detail.offerPending')}`
                      : isPending ? '  ·  Reschedule Requested' : ''}
                  </Text>
                </View>
                {/* Money after the fact, in one plain line: "Refund issued ·
                    £85.00" / "Policy enforced · £20.00 kept" / "Refund pending". */}
                {(() => {
                  const outcome = describeRefundOutcome(booking, 0);
                  if (!outcome) return null;
                  const tint = outcome.providerStatus.startsWith('Policy')
                    ? (isDarkMode ? REFUND_KEEP.dark : REFUND_KEEP.light)
                    : outcome.providerStatus === 'Refund pending' ? '#FF9500'
                    : (isDarkMode ? REFUND_GREEN.dark : REFUND_GREEN.light);
                  return (
                    <View style={[styles.statusBadge, { backgroundColor: tint + '20', borderColor: tint + '50', marginTop: 6 }]}>
                      <View style={[styles.statusDot, { backgroundColor: tint }]} />
                      <Text style={[styles.statusBadgeText, { color: tint }]}>{outcome.providerStatus}</Text>
                    </View>
                  );
                })()}
              </View>

              {/* ── Completion banner (completed bookings only) ── */}
              {booking.status === BookingStatus.COMPLETED && (
                <View style={[styles.completionBanner, { backgroundColor: '#34C75912', borderColor: '#34C75940' }]}>
                  <Text style={styles.completionIcon}>✓</Text>
                  <View>
                    <Text style={[styles.completionTitle, { color: '#34C759' }]}>{tr('providerBookings.detail.complete.title')}</Text>
                    <Text style={[styles.completionSub, { color: '#34C75999' }]}>{tr('providerBookings.detail.complete.sub')}</Text>
                  </View>
                </View>
              )}

              {/* ── The client's refund request ── Asked for, not owed: the
                  provider refunds it, or passes it to Cerviced with a reason. */}
              {clientRefundRequest && (() => {
                const withCerviced = clientRefundRequest.status === 'under_review';
                const canRefund = booking.paymentStatus === PaymentStatus.DEPOSIT_PAID
                  || booking.paymentStatus === PaymentStatus.PAID_IN_FULL
                  || booking.paymentStatus === PaymentStatus.PARTIALLY_REFUNDED;
                const asked = formatShortDayDate(new Date(clientRefundRequest.createdAt));
                return (
                  <View style={[styles.refundAskCard, { backgroundColor: P.iconBg, borderColor: P.border }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                      <Ionicons name={withCerviced ? 'shield-checkmark-outline' : 'arrow-undo-outline'} size={16} color={P.accent} />
                      <Text style={{ color: P.text, fontWeight: '700', fontSize: 14, flex: 1 }}>
                        {withCerviced ? tr('providerBookings.detail.refundAsk.withCerviced') : tr('providerBookings.detail.refundAsk.requested')}
                      </Text>
                      <Text style={{ color: P.sub, fontSize: 12 }}>{asked}</Text>
                    </View>
                    <Text style={{ color: P.text, fontSize: 13, fontWeight: '600' }}>{clientRefundRequest.reason}</Text>
                    {!!clientRefundRequest.message && (
                      <Text style={{ color: P.sub, fontSize: 13, lineHeight: 18 }}>“{clientRefundRequest.message}”</Text>
                    )}
                    {refundHoldPence != null && refundHoldPence > 0 && (
                      <Text style={{ color: P.text, fontSize: 12, lineHeight: 17 }}>
                        Your £{(refundHoldPence / 100).toFixed(2)} for this booking is on hold until this is settled.
                      </Text>
                    )}
                    {withCerviced ? (
                      <Text style={{ color: P.sub, fontSize: 12, lineHeight: 17 }}>
                        You passed this to Cerviced. We'll review it against your policy and let you both know.
                      </Text>
                    ) : (
                      <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
                        {canRefund && (
                          <TouchableOpacity
                            style={[styles.refundAskBtn, { backgroundColor: P.accent, borderColor: P.accent }]}
                            onPress={handleRefund}
                            activeOpacity={0.7}
                          >
                            <Text style={[styles.refundAskBtnText, { color: P.onAccent }]}>{tr('providerBookings.detail.issueRefund')}</Text>
                          </TouchableOpacity>
                        )}
                        <TouchableOpacity
                          style={[styles.refundAskBtn, { backgroundColor: P.card, borderColor: P.border }]}
                          onPress={() => { setPassOnNote(''); setPassOnReason(null); setShowPassOnModal(true); }}
                          activeOpacity={0.7}
                        >
                          <Text style={[styles.refundAskBtnText, { color: P.text }]}>{tr('providerBookings.detail.passToCerviced')}</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                );
              })()}

              {/* ── Perforated divider ── */}
              <Perf color={perf} notch={P.bg} edge={cardBorder} />

              {/* ── SERVICE section ── */}
              <View style={styles.section}>
                {!showHelpDropdown && <Text style={[styles.sectionLabel, { color: P.sub }]}>{tr('providerBookings.detail.section.service')}</Text>}
                <Row label={booking.serviceName} value={`£${(booking.price ?? 0).toFixed(2)}`} textColor={P.text} divColor={rowDiv} bold />
                {(booking.addOns ?? []).map((a: { name: string; price: number }, i: number) => (
                  <Row key={i} label={a.name} value={`£${(a.price ?? 0).toFixed(2)}`} textColor={P.text} divColor={rowDiv} indent />
                ))}
                {(booking.addOns ?? []).length > 0 && (
                  <View style={[styles.subtotalRow, { borderTopColor: isDarkMode ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.10)' }]}>
                    <Text style={[styles.subtotalLabel, { color: P.text + '77' }]}>{tr('providerBookings.detail.subtotal')}</Text>
                    <Text style={[styles.subtotalValue, { color: P.text }]}>£{totalPrice.toFixed(2)}</Text>
                  </View>
                )}
              </View>

              {/* ── GROUP BOOKING section — only when this client booked more than
                  one of this provider's services together (see bookingBatchId in
                  CartScreen). Every sibling this provider owns is listed,
                  including the one currently open, so the count reads as the
                  whole group rather than "N others". Tapping a sibling pushes
                  its own detail screen rather than replacing this one, so back
                  returns here. ── */}
              {groupSiblings.length > 1 && (
                <>
                  <Perf color={perf} notch={P.bg} edge={cardBorder} />
                  <View style={styles.section}>
                    <View style={styles.groupSectionHeader}>
                      <Ionicons name="link" size={12} color={P.sub} />
                      <Text style={[styles.sectionLabel, { color: P.sub, marginBottom: 0 }]}>
                        GROUP BOOKING · {groupSiblings.length} SERVICES
                      </Text>
                    </View>
                    {groupSiblings
                      .slice()
                      .sort((a, b) => (a.bookingDate + a.bookingTime).localeCompare(b.bookingDate + b.bookingTime))
                      .map((sib, i, arr) => {
                        const isCurrent = sib.id === booking.id;
                        const rowContent = (
                          <Row
                            label={`${sib.serviceName}${isCurrent ? ' (this one)' : ''}`}
                            value={`${formatBookingDisplayDate(sib.bookingDate)} · ${sib.bookingTime}`}
                            textColor={isCurrent ? P.accent : P.text}
                            divColor={rowDiv}
                            bold={isCurrent}
                            last={i === arr.length - 1}
                          />
                        );
                        return isCurrent ? (
                          <View key={sib.id}>{rowContent}</View>
                        ) : (
                          <TouchableOpacity
                            key={sib.id}
                            activeOpacity={0.6}
                            onPress={() => navigation.push('BookingDetail', {
                              bookingId: sib.id,
                              booking: sib,
                              groupSiblings,
                            })}
                          >
                            {rowContent}
                          </TouchableOpacity>
                        );
                      })}
                  </View>
                </>
              )}

              {/* ── Perforated divider ── */}
              <Perf color={perf} notch={P.bg} edge={cardBorder} />

              {/* ── APPOINTMENT section ── */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: P.sub }]}>{tr('providerBookings.detail.section.appointment')}</Text>
                <Row label={tr('maintenance.menu.date')} value={formatBookingDisplayDate(booking.bookingDate) || '—'} textColor={P.text} divColor={rowDiv} />
                <Row label={tr('providerBookings.home.card.time')} value={timeRange} textColor={P.text} divColor={rowDiv} />
                {displayDuration ? (
                  <Row label={tr('providerBookings.home.card.duration')} value={displayDuration} textColor={P.text} divColor={rowDiv} />
                ) : null}
                {/* A MOBILE provider travels to the client, so the venue is the
                    client's address and the only thing this row can honestly
                    report is whether that address has arrived yet. The
                    provider's own release policy is irrelevant here — their
                    address is their private base, never where this
                    appointment happens (see isMobileBooking in
                    types/booking.ts) — so the release states below are not
                    rendered for mobile at all. The address itself lives in
                    the ADDRESS section further down; this is the status line
                    for it. */}
                {booking.status === BookingStatus.CANCELLED ? (
                  <Row label={tr('providerBookings.detail.row.location')} value="—" textColor={P.sub} divColor={rowDiv} last />
                ) : !addressKnown ? (
                  <Row label={tr('providerBookings.detail.row.location')} value="—" textColor={P.sub} divColor={rowDiv} last />
                ) : isMobileProvider ? (
                  <Row
                    label={tr('providerBookings.detail.row.location')}
                    value={hasClientAddress ? 'Client address received' : 'Waiting for client’s address'}
                    textColor={P.text}
                    {...(hasClientAddress ? { valueColor: '#34C759' } : {})}
                    divColor={rowDiv}
                    last
                  />
                ) : (
                <>
                {/* Three distinct states, where there used to be two.
                    'always' just says it's shared — the provider never sees
                    their own address read back to them here.

                    Only a MANUAL policy gets a button. Every timed policy is
                    a statement of fact, not an action: the server releases it
                    on schedule whether or not this screen is open, so
                    rendering it as a tappable "Address will be confirmed…"
                    invited a provider to press something that did nothing.
                    A null policy means this provider shares no address —
                    mobile's default — so there's nothing to say or do. */}
                {addressPolicy && addressPolicy !== 'always' ? (
                  isAddressReleased ? (
                    <Row
                      label={tr('providerBookings.detail.row.location')}
                      value="Address sent to client"
                      textColor={P.text}
                      valueColor="#34C759"
                      divColor={rowDiv}
                      last
                    />
                  ) : addressPolicy === 'manual' ? (
                    <TouchableOpacity
                      style={styles.row}
                      onPress={() => { void handleReleaseAddress(); }}
                      activeOpacity={0.7}
                      disabled={releasingAddress}
                    >
                      <Text style={[styles.rowLabel, { color: P.text }]} numberOfLines={1}>{tr('providerBookings.detail.row.location')}</Text>
                      {releasingAddress ? (
                        <ActivityIndicator size="small" color={P.accent} />
                      ) : (
                        <Text style={[styles.rowValue, { color: P.accent }]}>{tr('providerBookings.detail.address.sendToClient')}</Text>
                      )}
                    </TouchableOpacity>
                  ) : (
                    <Row
                      label={tr('providerBookings.detail.row.location')}
                      value={PENDING_RELEASE_COPY[addressPolicy] ?? 'Address not sent yet'}
                      textColor={P.text}
                      divColor={rowDiv}
                      last
                    />
                  )
                ) : addressPolicy === 'always' ? (
                  <Row
                    label={tr('providerBookings.detail.row.location')}
                    value="Shared with client automatically"
                    textColor={P.text}
                    valueColor="#34C759"
                    divColor={rowDiv}
                    last
                  />
                ) : (
                  // Never booking.address: on the provider's side that is
                  // their OWN address (provider_address_snapshot), which they
                  // already know, and on a mobile booking it is not where the
                  // appointment happens at all (user, 2026-11-08). The row
                  // only reports what happened to it.
                  <Row label={tr('providerBookings.detail.row.location')} value="—" textColor={P.sub} divColor={rowDiv} last />
                )}
                </>
                )}
              </View>

              {/* ── Perforated divider ── */}
              <Perf color={perf} notch={P.bg} edge={cardBorder} />

              {/* ── ADDRESS section — mobile providers only.
                  This section exists to SHOW the client's address; the
                  Location row above is what reports its status, so the copy
                  here says where the address comes from rather than restating
                  "waiting" a second time. ── */}
              {isMobileProvider && (
                <>
                  <View style={styles.section}>
                    <Text style={[styles.sectionLabel, { color: P.sub }]}>{tr('providerBookings.detail.section.address')}</Text>

                    {hasClientAddress ? (
                      <>
                        <View style={[addrStyles.addressBlock, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.03)', borderColor: rowDiv }]}>
                          <Text style={[addrStyles.addressLabel, { color: P.sub }]}>{tr('providerBookings.detail.address.clientAddress')}</Text>
                          <Text style={[addrStyles.addressText, { color: P.text }]}>{booking.clientAddress}</Text>
                        </View>
                        <View style={[addrStyles.statusRow, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)', borderColor: rowDiv, marginTop: 8 }]}>
                          <View style={[addrStyles.statusDot, { backgroundColor: P.accent }]} />
                          <Text style={[addrStyles.statusText, { color: P.sub }]}>{tr('providerBookings.detail.address.mobile')}</Text>
                        </View>
                      </>
                    ) : (
                      <View style={[addrStyles.statusRow, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)', borderColor: rowDiv }]}>
                        <View style={[addrStyles.statusDot, { backgroundColor: P.accent }]} />
                        <Text style={[addrStyles.statusText, { color: P.sub }]}>{tr('providerBookings.detail.address.clientSendsInMessages')}</Text>
                      </View>
                    )}
                  </View>

                  {/* ── Perforated divider ── */}
                  <Perf color={perf} notch={P.bg} edge={cardBorder} />
                </>
              )}

              {/* ── NOTES section ──
                  The client's note only. `bookingInstructions` is the
                  PROVIDER's own booking instructions (PoliciesScreen /
                  InfoRegScreen) — copy they wrote for clients to read, so
                  quoting it back at them here told them nothing they didn't
                  already know while burying the one note on this screen that
                  came from someone else. It still shows on the client's
                  BookingDetailScreen, which is its audience. */}
              {booking.notes ? (
                <>
                  <View style={styles.section}>
                    <Text style={[styles.sectionLabel, { color: P.sub }]}>{tr('providerBookings.detail.section.notes')}</Text>
                    <View style={[styles.notesBlock, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.04)', borderColor: isDarkMode ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.08)' }]}>
                      <Text style={[styles.notesLabel, { color: P.sub }]}>{tr('providerBookings.detail.clientNote')}</Text>
                      <Text style={[styles.notesText, { color: P.text }]}>{booking.notes}</Text>
                    </View>
                  </View>
                  <Perf color={perf} notch={P.bg} edge={cardBorder} />
                </>
              ) : null}

              {/* ── CLIENT section ── */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: P.sub }]}>{tr('providerBookings.detail.section.client')}</Text>
                <View style={styles.clientHeader}>
                  <View style={[styles.avatar, { backgroundColor: P.iconBg, borderColor: P.border }]}>
                    <Text style={[styles.avatarText, { color: P.accent }]}>{initials}</Text>
                  </View>
                  <Text style={[styles.clientNameLarge, { color: P.text }]}>{booking.customerName || 'Unknown'}</Text>
                  {clientUserId ? (
                    <TouchableOpacity
                      onPress={async () => {
                        setClientHistoryVisible(true);
                        setClientHistoryLoading(true);
                        try {
                          const h = await getClientBookingHistory(clientUserId);
                          setClientHistoryBookings(h);
                        } catch (err) {
                          logger.error('[ProviderBookingDetail] client booking history load failed:', err);
                        }
                        setClientHistoryLoading(false);
                      }}
                      style={[styles.historyBtn, { borderColor: P.border }]}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.historyBtnText, { color: P.accent }]}>{tr('providerBookings.history.tab.history')}</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                {/* ── Client alert strip: allergies + medical notes ── */}
                {clientProfile && (clientProfile.allergies.length > 0 || clientProfile.medicalNotes) && (
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => setProfileExpanded(v => !v)}
                    style={{
                      marginTop: 10,
                      marginBottom: 4,
                      borderRadius: 10,
                      backgroundColor: '#FF3B3012',
                      borderWidth: 1,
                      borderColor: '#FF3B3044',
                      paddingHorizontal: 12,
                      paddingVertical: 9,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 8,
                    }}
                  >
                    <Ionicons name="warning-outline" size={16} color="#FF3B30" />
                    <Text style={{ flex: 1, fontSize: 12, fontWeight: '600', color: '#FF3B30', lineHeight: 17 }}>
                      {[
                        clientProfile.allergies.length > 0 && `Allergic to ${clientProfile.allergies.join(', ')}`,
                        clientProfile.medicalNotes && 'Medical notes on file',
                      ].filter(Boolean).join('  ·  ')}
                    </Text>
                    <Text style={{ fontSize: 11, color: '#FF3B30', opacity: 0.7 }}>
                      {profileExpanded ? tr('providerBookings.detail.hide') : tr('providerBookings.detail.view')}
                    </Text>
                  </TouchableOpacity>
                )}

                {booking.customerPhone ? (
                  <Row label={tr('providerBookings.detail.row.phone')} value={booking.customerPhone} textColor={P.text} divColor={rowDiv} />
                ) : null}
                {booking.customerEmail ? (
                  <Row label={tr('providerBookings.detail.row.email')} value={booking.customerEmail} textColor={P.text} divColor={rowDiv} last />
                ) : null}
                {(booking.customerPhone || booking.customerEmail) && (
                  <View style={styles.contactRow}>
                    <TouchableOpacity
                      style={[styles.contactBtn, { backgroundColor: P.accent, borderColor: P.accent }]}
                      onPress={handleOpenChat}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.contactBtnText, { color: P.onAccent }]}>{tr('providerBookings.detail.message')}</Text>
                    </TouchableOpacity>
                    {booking.customerPhone ? (
                      <TouchableOpacity
                        style={[styles.contactBtn, { borderColor: P.border }]}
                        onPress={handleCallClient}
                        activeOpacity={0.7}
                      >
                        <Text style={[styles.contactBtnText, { color: P.text }]}>{tr('providerBookings.detail.call')}</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                )}
              </View>

              {/* ── Perforated divider ── */}
              <Perf color={perf} notch={P.bg} edge={cardBorder} />

              {/* ── CLIENT PROFILE, not yet shared: a request. The server only
                    shares the profile once the provider accepts, so say that
                    rather than show nothing (or an empty profile, which would
                    read as "no allergies"). ── */}
              {!clientProfile && isPendingConfirmation && (
                <>
                  <View style={styles.section}>
                    <Text style={[styles.sectionLabel, { color: P.sub }]}>{tr('providerBookings.detail.section.clientProfile')}</Text>
                    <Text style={[styles.tipNote, { color: P.sub, marginTop: 0 }]}>
                      Shared with you once you accept this booking, including any allergies or medical notes.
                    </Text>
                  </View>
                  <Perf color={perf} notch={P.bg} edge={cardBorder} />
                </>
              )}

              {/* ── CLIENT PROFILE section ── */}
              {clientProfile && (() => {
                const hasCritical = clientProfile.allergies.length > 0 || !!clientProfile.medicalNotes;
                return (
                  <>
                    <View style={styles.section}>
                      {/* Tappable header with expand/collapse */}
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => setProfileExpanded(v => !v)}
                        style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: profileExpanded ? 10 : 0 }}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Text style={[styles.sectionLabel, { color: P.sub, marginBottom: 0 }]}>{tr('providerBookings.detail.section.clientProfile')}</Text>
                          {hasCritical && (
                            <View style={{ backgroundColor: '#FF3B3018', borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 }}>
                              <Text style={{ fontSize: 10, fontWeight: '700', color: '#FF3B30' }}>
                                {[clientProfile.allergies.length > 0 && '⚠', clientProfile.medicalNotes && '⚕'].filter(Boolean).join(' ')}
                              </Text>
                            </View>
                          )}
                        </View>
                        <Ionicons
                          name={profileExpanded ? 'chevron-up' : 'chevron-down'}
                          size={16}
                          color={P.sub}
                        />
                      </TouchableOpacity>
                      {profileExpanded && (
                        <ClientBeautyProfileDetails
                          profile={clientProfile}
                          clientFirstName={firstNameOf(booking.customerName)}
                          text={P.text}
                          sub={P.sub}
                          surface={P.surface}
                          divider={rowDiv}
                          isDark={isDarkMode}
                        />
                      )}
                    </View>
                    <Perf color={perf} notch={P.bg} edge={cardBorder} />
                  </>
                );
              })()}

              {/* ── FORMS & PACKS — what this booking has been sent, whether the
                    client has done/read it, and anything that covers its service
                    but hasn't gone yet. Forms and packs are written in their own
                    screens; this only sends them. ── */}
              {(() => {
                const status = booking!.status;
                const stillAhead = status === BookingStatus.PENDING || status === BookingStatus.UPCOMING;
                const canSendPacks = !!clientUserId
                  && status !== BookingStatus.CANCELLED
                  && status !== BookingStatus.NO_SHOW
                  && status !== BookingStatus.PROVIDER_NO_SHOW;
                const canSendForms = !!clientUserId && stillAhead;
                const service = booking!.serviceName || 'this service';
                const loading = formsState === 'loading' || packsState === 'loading';
                const nothingAtAll = intakeForms.length === 0 && bookingInfoPacks.length === 0;
                const green = '#34C759';
                const amber = '#FF9500';
                const statusCard = (done: boolean, tone: string) => ({
                  backgroundColor: done ? tone + '12' : P.card,
                  borderColor: done ? tone + '44' : P.border,
                });
                const suggestRow = (key: string, icon: 'clipboard-outline' | 'document-text-outline', title: string, sub: string, action: string, onPress: () => void, busy: boolean) => (
                  <View key={key} style={[styles.suggestRow, { borderColor: P.border }]}>
                    <Ionicons name={icon} size={15} color={P.sub} />
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.intakeFormTitle, { color: P.text }]} numberOfLines={1}>{title}</Text>
                      <Text style={[styles.intakeFormSub, { color: P.sub, marginTop: 1 }]}>{sub}</Text>
                    </View>
                    <TouchableOpacity
                      onPress={onPress}
                      disabled={!!sendingItemId}
                      style={[styles.suggestBtn, { backgroundColor: P.accent + '1A', opacity: sendingItemId && !busy ? 0.5 : 1 }]}
                      activeOpacity={0.75}
                    >
                      {busy
                        ? <ActivityIndicator size="small" color={P.accent} />
                        : <Text style={[styles.suggestBtnText, { color: P.accent }]}>{action}</Text>}
                    </TouchableOpacity>
                  </View>
                );

                return (
                  <View style={styles.section}>
                    <View style={styles.intakeFormHeader}>
                      <Text style={[styles.sectionLabel, { color: P.sub }]}>{tr('providerBookings.detail.section.forms')}</Text>
                    </View>

                    {/* Forms sent, with whether the client has answered */}
                    {intakeForms.map(form => {
                      const done = form.status === 'completed';
                      return (
                        <TouchableOpacity
                          key={form.id}
                          style={[styles.intakeFormCard, statusCard(done, green), { marginBottom: 8 }, !done && { borderColor: amber + '44', backgroundColor: amber + '10' }]}
                          onPress={() => navigation.navigate('ProviderIntakeForm', {
                            bookingId: booking!.id,
                            clientUserId: clientUserId ?? '',
                            serviceName: booking!.serviceName,
                            formId: form.id,
                          })}
                          activeOpacity={0.8}
                        >
                          <View style={styles.intakeFormCardInner}>
                            <View style={styles.packTitleRow}>
                              <Ionicons name="clipboard-outline" size={15} color={P.accent} />
                              <Text style={[styles.intakeFormTitle, { color: P.text }]} numberOfLines={1}>{form.title}</Text>
                            </View>
                            <View style={[styles.intakeFormStatus, { backgroundColor: (done ? green : amber) + '22' }]}>
                              <Text style={[styles.intakeFormStatusText, { color: done ? green : amber }]}>{done ? tr('providerBookings.detail.answered') : tr('providerBookings.detail.waiting')}</Text>
                            </View>
                          </View>
                          <Text style={[styles.intakeFormSub, { color: P.sub }]}>
                            {done
                              ? (form.completedAt ? tr('providerBookings.detail.answeredOn', { date: formatShortDayDate(new Date(form.completedAt)) }) : tr('providerBookings.detail.answeredTap'))
                              : isOverdue(form.dueAt, form.status, Date.now())
                                ? `Sent ${formatShortDayDate(new Date(form.sentAt))} · was due ${dueByLabel(form.dueAt)}`
                                : `Sent ${formatShortDayDate(new Date(form.sentAt))} · ${form.dueAt ? `due ${dueByLabel(form.dueAt)}` : 'not answered yet'}`}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}

                    {/* Packs sent, with read receipts */}
                    {bookingInfoPacks.map(pack => (
                      <View key={pack.id} style={[styles.intakeFormCard, statusCard(!!pack.viewedAt, green), { marginBottom: 8 }]}>
                        <View style={styles.intakeFormCardInner}>
                          <View style={styles.packTitleRow}>
                            <Ionicons name="document-text-outline" size={15} color={P.accent} />
                            <Text style={[styles.intakeFormTitle, { color: P.text }]} numberOfLines={1}>{pack.title}</Text>
                          </View>
                          <View style={[styles.intakeFormStatus, { backgroundColor: pack.viewedAt ? green + '22' : P.sub + '22' }]}>
                            <Text style={[styles.intakeFormStatusText, { color: pack.viewedAt ? green : P.sub }]}>{pack.viewedAt ? tr('providerBookings.detail.pack.read') : tr('providerBookings.detail.pack.notRead')}</Text>
                          </View>
                        </View>
                        <Text style={[styles.intakeFormSub, { color: P.sub }]}>
                          {pack.viewedAt
                            ? tr('providerBookings.detail.packRead', { date: formatShortDayDate(new Date(pack.viewedAt)) })
                            : tr('providerBookings.detail.packSent', { date: formatShortDayDate(new Date(pack.createdAt)) })}
                        </Text>
                      </View>
                    ))}

                    {loading && nothingAtAll && (
                      <ActivityIndicator size="small" color={P.sub} style={{ alignSelf: 'flex-start', marginVertical: 6 }} />
                    )}

                    {(formsState === 'error' || packsState === 'error') && (
                      <TouchableOpacity onPress={loadSentItems} activeOpacity={0.7} style={{ marginBottom: 8 }}>
                        <Text style={[styles.intakeFormEmpty, { color: P.sub }]}>
                          {tr('providerBookings.detail.sentCheckFailed')} <Text style={{ color: P.accent, fontWeight: '700' }}>{tr('common.tryAgain')}</Text>
                        </Text>
                      </TouchableOpacity>
                    )}

                    {/* Not sent yet: forms and packs that cover this service */}
                    {formsState === 'ready' && libraryState === 'ready' && canSendForms && missingForms.map(form =>
                      suggestRow(`form-${form.id}`, 'clipboard-outline', form.title, `Form for ${service} · not sent yet`, 'Send', () => { void sendMissingForm(form); }, sendingItemId === form.id),
                    )}
                    {packsState === 'ready' && providerPacksState === 'ready' && canSendPacks && missingPacks.map(pack =>
                      suggestRow(`pack-${pack.id}`, 'document-text-outline', pack.title, `Info pack for ${service} · not sent yet`, 'Send', () => { void sendMissingPack(pack); }, sendingItemId === pack.id),
                    )}

                    {/* Nothing covers this service at all */}
                    {/* Shown as long as the pack line is (canSendPacks), not only
                        while forms can still be sent: it tells the provider no
                        form covers this service, which stays true after the day. */}
                    {formsState === 'ready' && libraryState === 'ready' && canSendPacks && intakeForms.length === 0 && !hasFormForService && (
                      <View style={[styles.suggestRow, styles.suggestRowEmpty, { borderColor: P.border }]}>
                        <Ionicons name="clipboard-outline" size={15} color={P.sub} />
                        <Text style={[styles.intakeFormSub, { color: P.sub, flex: 1 }]}>{tr('providerBookings.detail.noForm', { service })}</Text>
                        <TouchableOpacity onPress={() => navigation.navigate('ProviderIntakeForm')} activeOpacity={0.7} hitSlop={8}>
                          <Text style={[styles.suggestBtnText, { color: P.accent }]}>{tr('providerBookings.detail.createOne')}</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                    {packsState === 'ready' && providerPacksState === 'ready' && canSendPacks && bookingInfoPacks.length === 0 && !hasPackForService && (
                      <View style={[styles.suggestRow, styles.suggestRowEmpty, { borderColor: P.border }]}>
                        <Ionicons name="document-text-outline" size={15} color={P.sub} />
                        <Text style={[styles.intakeFormSub, { color: P.sub, flex: 1 }]}>{tr('providerBookings.detail.noPack', { service })}</Text>
                        <TouchableOpacity onPress={() => navigation.navigate('InfoPacks')} activeOpacity={0.7} hitSlop={8}>
                          <Text style={[styles.suggestBtnText, { color: P.accent }]}>{tr('providerBookings.detail.createOne')}</Text>
                        </TouchableOpacity>
                      </View>
                    )}

                    {!loading && nothingAtAll && !canSendPacks && (
                      <Text style={[styles.intakeFormEmpty, { color: P.sub }]}>
                        {status === BookingStatus.CANCELLED
                          ? 'Nothing was sent, and nothing more will be. This booking was cancelled.'
                          : !clientUserId
                            ? "This client doesn't have a CERVICED account, so forms and packs can't be sent to them."
                            : 'Nothing was sent for this booking.'}
                      </Text>
                    )}
                  </View>
                );
              })()}

              {/* ── Perforated divider ── */}
              <Perf color={perf} notch={P.bg} edge={cardBorder} />

              {/* ── PAYMENT section ── */}
              <View style={styles.section}>
                <Text style={[styles.sectionLabel, { color: P.sub }]}>{tr('providerBookings.detail.section.payment')}</Text>
                {/* Only show a "paid" row when something was actually paid
                    through the app — a manual booking (provider_create_
                    manual_booking) always inserts amount_paid=0, so showing
                    "Full payment  £0.00" in green here would read as if £0
                    was collected via the app, when really nothing has been
                    collected through the app at all yet. */}
                {/* amount_paid is what left the client's card, which for a
                    card charge includes CERVICED's platform fee on top — the
                    provider is never owed that fee, so this row shows the
                    provider's own cut: the full service price when paid in
                    full, or just the deposit (fee-free at source) otherwise. */}
                {(booking.amountPaid ?? 0) > 0 && booking.paymentStatus !== PaymentStatus.NOT_CHARGED && (
                  <Row
                    label={booking.paymentStatus === PaymentStatus.AUTHORISED
                      // A request's payment is held on the client's card and
                      // only taken when you accept it.
                      ? (booking.paymentType === 'deposit' ? 'Deposit held, taken only if you accept' : 'Payment held, taken only if you accept')
                      : booking.paymentType === 'deposit' ? 'Deposit paid' : 'Full payment'}
                    value={`£${(booking.paymentType === 'deposit' ? (booking.depositAmount ?? 0) : totalPrice).toFixed(2)}`}
                    textColor={P.text}
                    divColor={rowDiv}
                    valueColor={booking.paymentStatus === PaymentStatus.AUTHORISED ? P.sub : '#34C759'}
                    bold
                  />
                )}
                {/* Informational only — collecting and confirming any
                    remaining balance is between the provider and client
                    directly; the app doesn't track or verify it. Label
                    distinguishes "nothing paid through the app yet" (a
                    manual booking) from "a genuine remaining balance after a
                    real deposit" so the two don't read the same. */}
                {collection && (
                  <Row label="Collection at booking (your record)"
                    value={collection === 'full' ? 'Paid in full' : collection === 'partial' ? 'Part paid' : 'Not collected'}
                    textColor={P.text} divColor={rowDiv} />
                )}
                {(!collection || collection === 'none') && (booking.remainingBalance ?? 0) > 0 && (
                  <Row
                    label={(booking.amountPaid ?? 0) > 0 ? tr('providerBookings.detail.payment.balanceDue') : tr('providerBookings.detail.payment.collectInPerson')}
                    value={`£${(booking.remainingBalance ?? 0).toFixed(2)}`}
                    textColor={P.text}
                    divColor={rowDiv}
                    valueColor="#FF9500"
                    bold
                  />
                )}

                {/* Grand total block */}
                <View style={[styles.totalBlock, { borderTopColor: P.text }]}>
                  <Text style={[styles.totalLabel, { color: P.text }]}>{tr('providerBookings.detail.payment.total')}</Text>
                  <Text style={[styles.totalValue, { color: P.text }]}>£{totalPrice.toFixed(2)}</Text>
                </View>

                {/* A tip is its own card payment after the appointment, so it
                    sits under the total rather than being added into it. */}
                {tip && (
                  <View style={styles.tipBlock}>
                    <Row
                      label="Tip from client"
                      value={formatTipAmount(tip)}
                      textColor={P.text}
                      divColor={rowDiv}
                      valueColor="#34C759"
                      bold
                      last
                    />
                    <Text style={[styles.tipNote, { color: P.sub }]}>{providerTipNote(tip)}</Text>
                  </View>
                )}
              </View>

              {/* ── Reschedule section ── */}
              {hasRescheduleRequest && dbReschedule && (
                <>
                  <Perf color={perf} notch={P.bg} edge={cardBorder} />
                  <View style={styles.section}>
                    <Text style={[styles.sectionLabel, { color: '#FF9500' }]}>
                      {dbReschedule.status === 'pending' ? tr('providerBookings.detail.section.rescheduleRequest') : dbReschedule.requested_by === 'provider' ? 'RESCHEDULE OFFER PENDING' : 'RESCHEDULE · RESPONDED'}
                    </Text>
                    <Text style={[styles.rescheduleNote, { color: P.sub }]}>
                      {tr('providerBookings.detail.requestedOn', { date: formatBookingDisplayDate(dbReschedule.created_at.split('T')[0] ?? dbReschedule.created_at) })}
                    </Text>
                    {/* Whose turn it is and until when. updated_at moves when
                        the provider offers times, which is when the client's
                        window starts (same anchor the expiry cron uses). */}
                    {(() => {
                      const by = rescheduleReplyBy(dbReschedule.updated_at);
                      if (!by) return null;
                      return (
                        <Text style={[styles.rescheduleNote, { color: '#FF9500', fontWeight: '600' }]}>
                          {dbReschedule.status === 'pending'
                            ? tr('providerBookings.detail.replyBy', { time: by })
                            : tr('providerBookings.detail.clientHasUntil', { name: booking?.customerName ?? tr('providerBookings.detail.theClient'), time: by })}
                        </Text>
                      );
                    })()}
                    {(dbReschedule.requested_dates ?? []).map((date: string, i: number) => {
                      const requestedTime = dbReschedule.requested_times?.[i];
                      return (
                        <View key={i} style={[styles.slotChip, styles.slotChipRow, { backgroundColor: '#FF9500' + '18', borderColor: '#FF9500' + '44' }]}>
                          <Ionicons name="calendar-outline" size={14} color="#FF9500" />
                          <Text style={[styles.slotChipText, { color: P.text }]}>
                            {formatBookingDisplayDate(date)}{requestedTime ? `  ·  ${formatTime12(requestedTime)}` : ''}
                          </Text>
                        </View>
                      );
                    })}
                    {dbReschedule.status === 'provider_responded' && (dbReschedule.provider_available_slots ?? []).length > 0 && (
                      <View style={{ marginTop: 8 }}>
                        <Text style={[styles.rescheduleNote, { color: P.text + '77', marginBottom: 6 }]}>{tr('providerBookings.detail.reschedule.yourSlots')}</Text>
                        <Text style={[styles.rescheduleNote, { color: P.sub, marginBottom: 6 }]}>
                          {dbReschedule.cancel_if_declined
                            ? 'If the client declines, this booking will be cancelled and any payment refunded in full.'
                            : 'If the client declines, their original booking time stays in place.'}
                        </Text>
                        {!!dbReschedule.response_note && (
                          <Text style={[styles.rescheduleNote, { color: P.text, marginBottom: 8 }]}>{tr('providerBookings.detail.yourNote', { note: dbReschedule.response_note ?? '' })}</Text>
                        )}
                        {(dbReschedule.provider_available_slots ?? []).map((slot, i) => (
                          <View key={i} style={[styles.slotChip, styles.slotChipRow, { backgroundColor: '#34C75915', borderColor: '#34C75944' }]}>
                            <Ionicons name="checkmark-circle" size={14} color="#34C759" />
                            <Text style={[styles.slotChipText, { color: P.text }]}>
                              {formatBookingDisplayDate(slot.date)}  ·  {(slot.times ?? []).map(t => formatTime12Safe(t) ?? t).join(', ')}
                            </Text>
                          </View>
                        ))}
                      </View>
                    )}
                    {canRespondToReschedule && !apptStartPassed && (
                      <TouchableOpacity
                        style={[styles.respondBtn, { backgroundColor: '#FF9500' }]}
                        onPress={() => setShowInitRescheduleModal(true)}
                        activeOpacity={0.8}
                      >
                        <Text style={styles.respondBtnText}>{tr('providerBookings.detail.reschedule.respond')}</Text>
                      </TouchableOpacity>
                    )}
                    {/* After the start the server refuses new times (see
                        PROVIDER_STARTED_BLOCK), so offer the way forward instead. */}
                    {canRespondToReschedule && apptStartPassed && (
                      <View style={{ marginTop: 8 }}>
                        <Text style={[styles.rescheduleNote, { color: P.sub }]}>{PROVIDER_STARTED_BLOCK.message}</Text>
                        {!!clientUserId && (
                          <TouchableOpacity onPress={handleOpenChat} activeOpacity={0.7} style={{ marginTop: 6, alignSelf: 'flex-start' }}>
                            <Text style={[styles.rescheduleNote, { color: P.accent, fontWeight: '600' }]}>{tr('providerBookings.detail.messageClient')}</Text>
                          </TouchableOpacity>
                        )}
                      </View>
                    )}
                  </View>
                </>
              )}

              {/* ── Receipt Footer ── */}
              <View style={[styles.receiptFooter, { borderTopColor: perf }]}>
                <Text style={[styles.footerLabel, { color: P.sub }]}>{tr('providerBookings.detail.reference')}</Text>
                <Text style={[styles.footerText, { color: P.text }]}>
                  {formatBookingRef(booking)}
                </Text>
              </View>

            </View>
          </BlurView>
          </View>{/* receiptOuter */}
        </View>{/* receiptScene */}

        {/* ── Action buttons below the receipt ── */}
        {/* Sits directly above Confirm/Decline on purpose. This booking only
            reached the provider because they opted into being asked, and the
            client was shown a confirmation saying exactly that — the provider
            has to see the same fact before they accept, not discover it when
            the appointment doesn't fit their day. */}
        {isPendingConfirmation && booking.isEmergencyRequest && (
          <View style={[styles.emergencyBanner, { borderColor: '#C2811A' }]}>
            <Text style={[styles.emergencyBannerTitle, { color: '#C2811A' }]}>
              {tr('providerBookings.detail.emergency.title')}
            </Text>
            <Text style={[styles.emergencyBannerText, { color: P.sub }]}>
              {tr('providerBookings.detail.outsideHours', { name: booking.customerName || tr('providerBookings.detail.thisClient') })}
              {/* The opt-in this points at is hidden while EMERGENCY_BOOKINGS_ENABLED
                  is off (SchedulingScreen), so don't send the provider to a screen
                  where the setting no longer appears. */}
              {EMERGENCY_BOOKINGS_ENABLED ? ` ${tr('providerBookings.detail.changeSetting')}` : ''}
            </Text>
          </View>
        )}
        {isPendingConfirmation && (
          <View style={styles.actions}>
            {pendingExpired ? (
              <Text style={{ textAlign: 'center', fontSize: 13, color: '#FF9500', marginBottom: 10 }}>
                {tr('providerBookings.detail.pendingExpired')}
              </Text>
            ) : (
              <>
                {requestDeadline && (
                  <Text
                    style={{
                      textAlign: 'center',
                      fontSize: 13,
                      lineHeight: 18,
                      color: requestDeadline.urgent ? '#FF9500' : P.sub,
                      fontWeight: requestDeadline.urgent ? '600' : '400',
                      marginBottom: 10,
                    }}
                  >
                    {providerRequestNote(requestDeadline, undefined, booking.paymentStatus === PaymentStatus.AUTHORISED)}
                  </Text>
                )}
                <ActionButton color="#34C759" label={tr('providerBookings.history.confirmAlert.title')} onPress={handleConfirm} />
              </>
            )}
            <ActionButton color="#FF3B30" label={tr('providerBookings.detail.declineBooking')} onPress={handleDecline} ghost />
          </View>
        )}
        {isActive && (
          <View style={styles.actions}>
            {booking.status === BookingStatus.UPCOMING && (
              isApptToday ? (
                <ActionButton color={P.accent} label={tr('providerBookings.detail.action.start')} textColor={P.onAccent} onPress={() => handleStatusChange(BookingStatus.IN_PROGRESS)} />
              ) : (
                <Text style={{ textAlign: 'center', fontSize: 13, color: P.sub, marginBottom: 10 }}>
                  {apptStartPassed
                    ? tr('providerBookings.detail.action.dayPassed')
                    : tr('providerBookings.detail.action.startOn', { date: formatBookingDisplayDate(booking.bookingDate) })}
                </Text>
              )
            )}
            {booking.status === BookingStatus.IN_PROGRESS && (
              <ActionButton color={P.accent} label={tr('providerBookings.detail.action.complete')} textColor={P.onAccent} onPress={() => handleStatusChange(BookingStatus.COMPLETED)} />
            )}
            <View style={styles.secondaryActions}>
              {/* Mirrors provider_update_booking_status()'s server-side no_show
                  guard exactly: same calendar day as the appointment (not just
                  "start time has passed" — that alone let a booking from weeks
                  ago still show this button), and never while a reschedule
                  offer the client could still act on is outstanding — resolve
                  that first rather than short-circuiting it with a no_show. */}
              {isApptToday && apptStartPassed && !hasRescheduleRequest && booking.status !== BookingStatus.IN_PROGRESS && (
                <ActionButton color="#FF9500" label={tr('providerBookings.status.noShowTitle')} onPress={() => handleStatusChange(BookingStatus.NO_SHOW)} ghost />
              )}
              {booking.status === BookingStatus.UPCOMING && !isApptToday && !apptStartPassed && !hasRescheduleRequest && (
                <ActionButton
                  color="#FF9500"
                  label={tr('providerBookings.detail.action.reschedule')}
                  onPress={() => (groupSiblings.length > 1 ? setShowGroupRescheduleModal(true) : setShowInitRescheduleModal(true))}
                  ghost
                />
              )}
              <ActionButton color="#FF3B30" label={tr('common.cancel')} onPress={handleCancel} ghost />
            </View>
          </View>
        )}

        {!!(booking.id || bookingId) && (
          <BookingFeeCard
            bookingId={booking.id || bookingId}
            role="provider"
            otherName={booking.customerName?.split(' ')[0]}
            refreshKey={String(booking.status)}
            colors={{ card: P.card, text: P.text, sub: P.sub, border: P.border, accent: P.accent, onAccent: P.ice }}
            showConfirm={showConfirm}
            showAlert={showAlert}
            // Just the charge button here; refunds and disputes are on the
            // booking's payment in Payments & payouts.
            bookingPage
          />
        )}

        {/* Where this client is on her loyalty card, and on a "By you" card
            a stamp for this visit once it has happened. */}
        {!!(booking.id || bookingId) && (
          <BookingLoyaltyCard
            bookingId={booking.id || bookingId}
            clientId={clientUserId}
            refreshKey={String(booking.status)}
            visitHappened={
              (booking.status === BookingStatus.UPCOMING ||
                booking.status === BookingStatus.IN_PROGRESS ||
                booking.status === BookingStatus.COMPLETED) &&
              booking.bookingDate <= dateToYMD(new Date())
            }
            colors={{ card: P.card, text: P.text, sub: P.sub, border: P.border, accent: P.accent, onAccent: P.onAccent }}
            onOpenCard={() => navigation.navigate('LoyaltyCard')}
          />
        )}

        {/* A no-show the CLIENT recorded against this provider. Terminal, so
            it sits outside the isActive action block above — disputing does
            not undo it, it records the disagreement, tells the client, and
            puts it in front of a human at support. */}
        {canDispute && (
          <View style={styles.actions}>
            <ActionButton
              color="#FF9500"
              label={tr('providerBookings.detail.dispute.cta')}
              onPress={() => setShowDisputeModal(true)}
              ghost
            />
          </View>
        )}
        {!!booking.noShowDisputedAt && (
          <Text style={{ textAlign: 'center', fontSize: 13, color: P.sub, paddingHorizontal: 24, marginTop: 8 }}>
            You disputed this. {booking.customerName || 'Your client'} has been told and support has a copy.
          </Text>
        )}

        <View style={{ height: 56 }} />
      </ScrollView>

      {/* ── Client history modal ── */}
      <Modal
        visible={clientHistoryVisible}
        transparent statusBarTranslucent navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setClientHistoryVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.respondModal, { backgroundColor: P.card, maxHeight: '80%', paddingBottom: Math.max(40, insets.bottom + 16) }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
              <Text style={[styles.respondModalTitle, { color: P.text }]}>
                {booking?.customerName ? tr('providerBookings.detail.historyOf', { name: booking.customerName }) : tr('providerBookings.detail.clientHistory')}
              </Text>
              <TouchableOpacity onPress={() => setClientHistoryVisible(false)} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <Ionicons name="close" size={22} color={P.text} />
              </TouchableOpacity>
            </View>
            {clientHistoryLoading ? (
              <ActivityIndicator color={P.accent} style={{ marginVertical: 32 }} />
            ) : clientHistoryBookings.length === 0 ? (
              <Text style={[styles.respondModalSub, { color: P.sub, textAlign: 'center', marginVertical: 24 }]}>
                {tr('providerBookings.detail.noHistory')}
              </Text>
            ) : (
              <ScrollView showsVerticalScrollIndicator={false} style={{ maxHeight: 504 }}>
                {clientHistoryBookings.map((h, i) => {
                  const statusColor =
                    h.status === 'completed' ? '#34C759' :
                    h.status === 'cancelled' ? '#FF3B30' :
                    h.status === 'no_show'   ? '#FF9500' : P.sub;
                  const dateParts = (h.booking_date ?? '').split('-');
                  const displayDate = dateParts.length === 3
                    ? `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}`
                    : h.booking_date ?? '';
                  const amount = (h.base_price ?? 0) + (h.add_ons_total ?? 0);
                  return (
                    <View
                      key={h.id}
                      style={{
                        flexDirection: 'row',
                        alignItems: 'center',
                        paddingVertical: 12,
                        borderBottomWidth: i < clientHistoryBookings.length - 1 ? StyleSheet.hairlineWidth : 0,
                        borderBottomColor: isDarkMode ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.08)',
                        gap: 12,
                      }}
                    >
                      <View style={{ alignItems: 'center', minWidth: 36 }}>
                        <Text style={{ fontSize: 16, fontWeight: '700', color: P.text }}>
                          {dateParts[2] ?? '—'}
                        </Text>
                        <Text style={{ fontSize: 10, color: P.sub, textTransform: 'uppercase' }}>
                          {dateParts[1] ? ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][parseInt(dateParts[1]) - 1] ?? '' : ''}
                        </Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '600', color: P.text }} numberOfLines={1}>
                          {h.service_name_snapshot ?? 'Service'}
                        </Text>
                        <Text style={{ fontSize: 11, color: P.sub, marginTop: 2 }}>
                          {displayDate}
                        </Text>
                      </View>
                      <Text style={{ fontSize: 13, fontWeight: '600', color: P.text }}>
                        £{amount.toFixed(2)}
                      </Text>
                      <View style={{ backgroundColor: statusColor + '20', borderRadius: 6, paddingHorizontal: 7, paddingVertical: 3 }}>
                        <Text style={{ fontSize: 10, fontWeight: '700', color: statusColor, textTransform: 'capitalize' }}>
                          {h.status?.replace('_', ' ') ?? ''}
                        </Text>
                      </View>
                    </View>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>

      {/* ── Reschedule proposal modal — single merged UI for both flows:
          responding to a client's pending reschedule request, and a
          provider-initiated reschedule with no existing request. Which mode
          is active is read live off dbReschedule.status (not captured at
          modal-open time), so it always matches ● the RESCHEDULE REQUEST /
          RESCHEDULE · RESPONDED banner above and ● the group modal's
          equivalent copy. See handleInitRescheduleSubmit for the RPC
          branch. ── */}
      <Modal
        visible={showInitRescheduleModal}
        transparent statusBarTranslucent navigationBarTranslucent
        animationType="fade"
        onRequestClose={closeInitRescheduleModal}
      >
        <KeyboardDismissView style={styles.modalOverlay} dismissOnTap>
          {/* A tap outside keeps what they've entered for when they come back;
              the X and Cancel clear it. */}
          <SheetBackdrop onClose={() => (initSent ? closeInitRescheduleModal() : setShowInitRescheduleModal(false))} disabled={initLoading} />
          <View style={[styles.respondModal, { backgroundColor: P.card, paddingBottom: Math.max(40, insets.bottom + 16) }]}>
            {initSent ? (
              <View style={styles.sentState}>
                <Text style={styles.sentIcon}>{dbReschedule?.status === 'rejected' ? '✕' : '✓'}</Text>
                <Text style={[styles.sentTitle, { color: P.text }]}>
                  {dbReschedule?.status === 'rejected' ? tr('providerBookings.detail.reschedule.declinedTitle') : tr('providerBookings.detail.reschedule.sentTitle')}
                </Text>
                <Text style={[styles.sentSub, { color: P.text + '88' }]}>
                  {dbReschedule?.status === 'rejected'
                    ? tr('providerBookings.detail.reschedule.declinedBody')
                    : tr('providerBookings.detail.offerSent', { name: booking?.customerName ?? tr('providerBookings.detail.theClient'), minutes: RESCHEDULE_REPLY_MINUTES })}
                </Text>
                <View style={{ flexDirection: 'row', width: '100%', marginTop: 20 }}>
                  <TouchableOpacity
                    style={[styles.respondModalBtn, { backgroundColor: '#FF9500' }]}
                    onPress={closeInitRescheduleModal}
                  >
                    <Text style={styles.respondModalBtnText}>{tr('common.done')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                <Text style={[styles.respondModalTitle, { color: P.text, flex: 1 }]}>
                  {canRespondToReschedule ? tr('providerBookings.detail.reschedule.respond') : tr('providerBookings.detail.reschedule.propose')}
                </Text>
                <TouchableOpacity onPress={closeInitRescheduleModal} disabled={initLoading} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel={tr('common.close')}>
                  <Ionicons name="close" size={22} color={P.text} />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Text style={[styles.respondModalSub, { color: P.text + '77', marginBottom: 14 }]}>
                  {canRespondToReschedule
                    ? tr('providerBookings.detail.reschedule.respondSub')
                    : tr('providerBookings.detail.reschedule.proposeSub')}
                </Text>

                {/* Client's requested dates — only present when responding to
                    an actual pending request. Same row treatment (slotChip)
                    as "your proposed times" below, just a different label and
                    accent, so the two don't read as two different UI
                    languages (one styled, one plain text). */}
                {canRespondToReschedule && (dbReschedule?.requested_dates ?? []).length > 0 && (
                  <View style={{ marginBottom: 14 }}>
                    <Text style={[styles.inputLabel, { color: '#FF9500' }]}>{tr('providerBookings.detail.reschedule.clientRequested')}</Text>
                    {(dbReschedule?.requested_dates ?? []).map((d, i) => {
                      const requestedTime = dbReschedule?.requested_times?.[i];
                      return (
                        <View key={i} style={[styles.slotChip, styles.slotChipRow, { backgroundColor: '#FF9500' + '18', borderColor: '#FF9500' + '44' }]}>
                          <Ionicons name="calendar-outline" size={14} color="#FF9500" />
                          <Text style={[styles.slotChipText, { color: P.text }]}>
                            {formatBookingDisplayDate(d)}{requestedTime ? `  ·  ${formatTime12(requestedTime)}` : ''}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                )}

                {/* Apology toggle — only meaningful when responding to a real
                    client request; nothing to apologise for when the
                    provider is initiating from scratch. */}
                {canRespondToReschedule && (
                  <>
                    <TouchableOpacity
                      style={[styles.apologyToggle, {
                        backgroundColor: sendApology
                          ? (isDarkMode ? 'rgba(255,59,48,0.15)' : 'rgba(255,59,48,0.08)')
                          : (isDarkMode ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)'),
                        borderColor: sendApology ? '#FF3B30' + '66' : (isDarkMode ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.10)'),
                      }]}
                      onPress={() => setSendApology(v => !v)}
                      activeOpacity={0.8}
                    >
                      <View style={[styles.apologyCheck, {
                        backgroundColor: sendApology ? '#FF3B30' : 'transparent',
                        borderColor: sendApology ? '#FF3B30' : (isDarkMode ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.25)'),
                      }]}>
                        {sendApology && <Text style={{ color: '#fff', fontSize: 11, fontWeight: '700' }}>x</Text>}
                      </View>
                      <Text style={[styles.apologyToggleText, { color: sendApology ? '#FF3B30' : P.text + 'AA' }]}>
                        {tr('providerBookings.detail.reschedule.apologise')}
                      </Text>
                    </TouchableOpacity>

                    {sendApology && (
                      <TextInput
                        style={[styles.respondInput, styles.apologyInput, { color: P.text, borderColor: '#FF3B30' + '44', backgroundColor: isDarkMode ? 'rgba(255,59,48,0.08)' : 'rgba(255,59,48,0.04)' }]}
                        value={apologyText}
                        onChangeText={setApologyText}
                        multiline
                        numberOfLines={3}
                        placeholderTextColor={P.text + '44'}
                      />
                    )}

                    <View style={[styles.divider, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)' }]} />
                  </>
                )}

                <TouchableOpacity
                  style={[styles.apologyToggle, { backgroundColor: P.card, borderColor: P.border, marginBottom: 14 }]}
                  onPress={() => setCancelIfDeclined(v => !v)}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: cancelIfDeclined }}
                  activeOpacity={0.8}
                >
                  <View style={[styles.apologyCheck, { backgroundColor: cancelIfDeclined ? '#FF3B30' : 'transparent', borderColor: cancelIfDeclined ? '#FF3B30' : P.border }]}>
                    {cancelIfDeclined && <Ionicons name="checkmark" size={12} color="#fff" />}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.apologyToggleText, { color: P.text }]}>Cancel if declined</Text>
                    <Text style={[styles.rescheduleNote, { color: P.sub, marginTop: 4 }]}>If the client declines these times, cancel the original booking and refund any payment in full.</Text>
                  </View>
                </TouchableOpacity>

                <Text style={[styles.inputLabel, { color: P.text + '77' }]}>NOTE TO CLIENT (OPTIONAL)</Text>
                <TextInput
                  style={[styles.respondInput, { color: P.text, borderColor: P.border, backgroundColor: P.card, marginBottom: 14 }]}
                  value={offerNote}
                  onChangeText={setOfferNote}
                  placeholder={tr('providerBookings.detail.notePlaceholder')}
                  placeholderTextColor={P.sub}
                  multiline
                  maxLength={500}
                  accessibilityLabel={tr('providerBookings.detail.noteA11y')}
                />

                {/* Date picker */}
                <Text style={[styles.inputLabel, { color: P.text + '77' }]}>{tr('providerBookings.history.invite.dateHeader')}</Text>
                <TouchableOpacity
                  style={[styles.datePickBtn, { borderColor: isDarkMode ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.12)', backgroundColor: isDarkMode ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)' }]}
                  onPress={() => setInitSlotDatePickerVisible(true)}
                  activeOpacity={0.75}
                >
                  <Ionicons name="calendar-outline" size={16} color="#FF9500" />
                  <Text style={[styles.datePickBtnText, { color: initSlotDate ? P.text : P.text + '66' }]}>
                    {initSlotDate ? formatBookingDisplayDate(initSlotDate) : tr('providerBookings.detail.reschedule.chooseDate')}
                  </Text>
                </TouchableOpacity>
                {initSlotDatePickerVisible && (
                  Platform.OS === 'ios' ? (
                    <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="fade" visible={initSlotDatePickerVisible} onRequestClose={() => setInitSlotDatePickerVisible(false)}>
                      <View style={styles.pickerModalWrap}>
                        <TouchableOpacity style={styles.pickerDismiss} activeOpacity={1} onPress={() => setInitSlotDatePickerVisible(false)} />
                        <View style={[styles.pickerSheet, { backgroundColor: P.card, paddingBottom: Math.max(20, insets.bottom + 16) }]}>
                          <View style={[styles.pickerHeader, { borderBottomColor: P.border }]}>
                            <Text style={[styles.pickerHeaderLabel, { color: P.text }]}>{tr('providerBookings.schedule.picker.selectDate')}</Text>
                            <TouchableOpacity onPress={() => setInitSlotDatePickerVisible(false)}>
                              <Text style={[styles.pickerDoneLabel, { color: '#FF9500' }]}>{tr('common.done')}</Text>
                            </TouchableOpacity>
                          </View>
                          <DateTimePicker
                            mode="date"
                            value={initSlotDate ? bookingIsoToDate(initSlotDate) : new Date()}
                            onChange={(_, d) => { if (d) setInitSlotDate(dateToBookingIso(d)); }}
                            display="spinner"
                            themeVariant={isDarkMode ? 'dark' : 'light'}
                            textColor={P.text}
                            minimumDate={new Date()}
                            style={{ width: '100%' }}
                          />
                        </View>
                      </View>
                    </Modal>
                  ) : (
                    <DateTimePicker
                      mode="date"
                      value={initSlotDate ? bookingIsoToDate(initSlotDate) : new Date()}
                      onChange={(_, d) => { setInitSlotDatePickerVisible(false); if (d) setInitSlotDate(dateToBookingIso(d)); }}
                      display="default"
                      minimumDate={new Date()}
                    />
                  )
                )}

                {/* Time chips: from the provider's real availability, plus any custom time picked below */}
                <Text style={[styles.inputLabel, { color: P.text + '77', marginTop: 8 }]}>{tr('providerBookings.detail.reschedule.timesLabel')}</Text>
                {initLoadingTimes && <ActivityIndicator size="small" color={P.accent} style={{ marginBottom: 8 }} />}
                {(initSuggestedTimes.length > 0 || initSelectedTimes.length > 0) && (
                  <View style={styles.chipsRow}>
                    {[...new Set([...initSuggestedTimes, ...initSelectedTimes])].sort().map(t => (
                      <TouchableOpacity
                        key={t}
                        style={[styles.timeChip, initSelectedTimes.includes(t) && { backgroundColor: P.accent }]}
                        onPress={() => toggleInitTime(t)}
                      >
                        <Text style={[styles.timeChipText, { color: initSelectedTimes.includes(t) ? P.onAccent : P.text }]}>{formatTime12(t)}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Time-row actions. "+ Add custom time" (the escape hatch for a
                    time outside the availability grid) and the commit action sit
                    on ONE row: the commit used to be a full-width solid bar of its
                    own, which read as the modal's primary submit when it only adds
                    a row to the list below. Sized down and moved up beside the time
                    control, it reads as what it is — finishing this one entry. */}
                <View style={styles.addSlotRow}>
                  <TouchableOpacity
                    style={[styles.addSlotBtn, { borderColor: P.accent + '66' }]}
                    onPress={() => { if (!initSlotDate) { setInitInputError(tr('providerBookings.detail.reschedule.pickDateFirst')); return; } setInitInputError(''); setInitCustomTimePickerVisible(true); }}
                  >
                    <Text style={[styles.addSlotBtnText, { color: P.accent }]}>{tr('providerBookings.detail.reschedule.addCustomTime')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.addSlotBtnPrimary, { backgroundColor: '#FF9500' }]}
                    onPress={handleAddInitSlot}
                    activeOpacity={0.85}
                    accessibilityRole="button"
                    accessibilityLabel={tr('providerBookings.detail.reschedule.addSlotA11y')}
                  >
                    <Text style={styles.addSlotBtnPrimaryText}>{tr('providerBookings.detail.reschedule.add')}</Text>
                  </TouchableOpacity>
                </View>
                {initCustomTimePickerVisible && (
                  Platform.OS === 'ios' ? (
                    <Modal transparent statusBarTranslucent navigationBarTranslucent animationType="fade" visible={initCustomTimePickerVisible} onRequestClose={() => setInitCustomTimePickerVisible(false)}>
                      <View style={styles.pickerModalWrap}>
                        <TouchableOpacity style={styles.pickerDismiss} activeOpacity={1} onPress={() => setInitCustomTimePickerVisible(false)} />
                        <View style={[styles.pickerSheet, { backgroundColor: P.card, paddingBottom: Math.max(20, insets.bottom + 16) }]}>
                          <View style={[styles.pickerHeader, { borderBottomColor: P.border }]}>
                            <Text style={[styles.pickerHeaderLabel, { color: P.text }]}>{tr('providerBookings.add.selectTime')}</Text>
                            <TouchableOpacity onPress={() => setInitCustomTimePickerVisible(false)}>
                              <Text style={[styles.pickerDoneLabel, { color: '#FF9500' }]}>{tr('common.done')}</Text>
                            </TouchableOpacity>
                          </View>
                          <DateTimePicker
                            mode="time"
                            value={new Date()}
                            onChange={(_, d) => { if (d) handlePickCustomTime(d); }}
                            display="spinner"
                            themeVariant={isDarkMode ? 'dark' : 'light'}
                            textColor={P.text}
                            minuteInterval={5}
                            style={{ width: '100%' }}
                          />
                        </View>
                      </View>
                    </Modal>
                  ) : (
                    <DateTimePicker
                      mode="time"
                      value={new Date()}
                      onChange={(_, d) => { setInitCustomTimePickerVisible(false); if (d) handlePickCustomTime(d); }}
                      display="default"
                      minuteInterval={5}
                    />
                  )
                )}

                {initInputError ? <Text style={styles.inputErrorText}>{initInputError}</Text> : null}

                {/* Accumulated slots — same slotChip row treatment as "CLIENT
                    REQUESTED" above, just a different label/accent, so
                    requested vs. proposed dates read as one visual language. */}
                {initRescheduleSlots.length > 0 && (
                  <View style={styles.slotsList}>
                    <Text style={[styles.inputLabel, { color: '#FF9500' }]}>
                      {canRespondToReschedule ? (sendApology ? 'ALTERNATIVE DATES' : 'YOUR PROPOSED TIMES') : tr('providerBookings.detail.reschedule.datesSending')}
                    </Text>
                    {initRescheduleSlots.map((slot, i) => (
                      <View key={i} style={[styles.slotChip, styles.slotChipRow, { justifyContent: 'space-between', backgroundColor: isDarkMode ? 'rgba(255,149,0,0.12)' : 'rgba(255,149,0,0.08)', borderColor: '#FF9500' + '44' }]}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                          <Ionicons name="checkmark-circle" size={14} color="#FF9500" />
                          <Text style={[styles.slotChipText, { color: P.text }]}>
                            {formatBookingDisplayDate(slot.date)}  ·  {slot.times.map(t => formatTime12(t)).join(', ')}
                          </Text>
                        </View>
                        <TouchableOpacity onPress={() => setInitRescheduleSlots(prev => prev.filter((_, idx) => idx !== i))} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                          <Ionicons name="close-circle" size={18} color={P.text + '55'} />
                        </TouchableOpacity>
                      </View>
                    ))}
                    {/* Offering a time reserves it. place_reschedule_holds_from_slots
                        (supabase/migrations/20260827120337_reschedule_slot_holds.sql)
                        writes an on_hold row per time, so the slot is still there
                        when the client picks it — an offer that can't be honoured
                        is worse than no offer. The cost lands on this provider's
                        own diary, so it's stated rather than capped: nothing else
                        on this screen would explain why those slots went quiet. */}
                    <Text style={{ color: P.sub, fontSize: 11, lineHeight: 15, marginTop: 8 }}>
                      {(() => {
                        const n = initRescheduleSlots.reduce((sum, s) => sum + s.times.length, 0);
                        return `${n} time${n === 1 ? '' : 's'} held for this client until they answer or the request expires. Nobody else can book ${n === 1 ? 'it' : 'them'} in the meantime.`;
                      })()}
                    </Text>
                  </View>
                )}

                {/* Decline outright — no alternative slots required, unlike
                    the "Apologise" flow above which still needs >=1 slot
                    added before Send Response unlocks. Separate action, not
                    a replacement for it — see reject_reschedule_request in
                    supabase/fix_reschedule_flow_completion.sql. Only shown
                    when responding to a real client request — nothing to
                    decline when the provider is initiating from scratch. */}
                {canRespondToReschedule && (
                  <TouchableOpacity
                    onPress={confirmDeclineRequest}
                    disabled={respondLoading}
                    activeOpacity={0.7}
                    style={{ alignSelf: 'center', marginTop: 14, opacity: respondLoading ? 0.5 : 1 }}
                  >
                    <Text style={{ color: '#FF3B30', fontSize: 13, fontWeight: '600' }}>
                      {tr('providerBookings.detail.reschedule.declineNoAlt')}
                    </Text>
                  </TouchableOpacity>
                )}

                <View style={[styles.respondModalActions, { marginTop: 16 }]}>
                  <TouchableOpacity style={[styles.respondModalBtn, { backgroundColor: 'transparent', borderWidth: 1, borderColor: isDarkMode ? 'rgba(255,255,255,0.2)' : 'rgba(0,0,0,0.15)' }]} onPress={closeInitRescheduleModal}>
                    <Text style={[styles.respondModalBtnText, { color: P.text }]}>{tr('common.cancel')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.respondModalBtn, { backgroundColor: initRescheduleSlots.length > 0 ? '#FF9500' : '#FF950055', opacity: initLoading ? 0.6 : 1 }]}
                    onPress={handleInitRescheduleSubmit}
                    disabled={initLoading || initRescheduleSlots.length === 0}
                  >
                    {initLoading
                      ? <ActivityIndicator size="small" color="#fff" />
                      : <Text style={styles.respondModalBtnText}>{canRespondToReschedule ? tr('providerBookings.detail.reschedule.sendResponse') : tr('providerBookings.detail.reschedule.sendRequest')}</Text>
                    }
                  </TouchableOpacity>
                </View>
              </ScrollView>
              </>
            )}
          </View>
        </KeyboardDismissView>
      </Modal>

      {/* ── Group reschedule-initiate modal — every one of this provider's
          own sibling services in the group moves together to a shared new
          day. Reuses ModernBeautyCalendar with a chain-aware slotResolver,
          same pattern CartScreen.tsx uses client-side pre-booking. ── */}
      <Modal
        visible={showGroupRescheduleModal}
        transparent statusBarTranslucent navigationBarTranslucent
        animationType="fade"
        onRequestClose={closeGroupRescheduleModal}
      >
        <KeyboardDismissView style={styles.modalOverlay} dismissOnTap>
          {/* A tap outside keeps what they've entered for when they come back;
              the X and Cancel clear it. */}
          <SheetBackdrop onClose={() => (initSent ? closeGroupRescheduleModal() : setShowGroupRescheduleModal(false))} disabled={groupRescheduleSending} />
          <View style={[styles.respondModal, { backgroundColor: P.card, paddingBottom: Math.max(40, insets.bottom + 16) }]}>
            {initSent ? (
              <View style={styles.sentState}>
                <Text style={styles.sentIcon}>✓</Text>
                <Text style={[styles.sentTitle, { color: P.text }]}>{tr('providerBookings.detail.reschedule.sentTitle')}</Text>
                <Text style={[styles.sentSub, { color: P.text + '88' }]}>
                  {tr('providerBookings.detail.groupOfferSent', { name: booking?.customerName ?? tr('providerBookings.detail.theClient'), minutes: RESCHEDULE_REPLY_MINUTES, count: groupSiblings.length })}
                </Text>
                <View style={{ flexDirection: 'row', width: '100%', marginTop: 20 }}>
                  <TouchableOpacity
                    style={[styles.respondModalBtn, { backgroundColor: '#FF9500' }]}
                    onPress={closeGroupRescheduleModal}
                  >
                    <Text style={styles.respondModalBtnText}>{tr('common.done')}</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <>
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                <Text style={[styles.respondModalTitle, { color: P.text, flex: 1 }]}>
                  {tr('providerBookings.detail.proposeDay', { count: groupSiblings.length })}
                </Text>
                <TouchableOpacity onPress={closeGroupRescheduleModal} disabled={groupRescheduleSending} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel={tr('common.close')}>
                  <Ionicons name="close" size={22} color={P.text} />
                </TouchableOpacity>
              </View>
              <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
                <Text style={[styles.respondModalSub, { color: P.text + '77', marginBottom: 14 }]}>
                  {tr('providerBookings.detail.groupTimesFit', { count: groupSiblings.length })}
                </Text>

                <ModernBeautyCalendar
                  selectedDate={groupRescheduleDate}
                  onDateSelect={setGroupRescheduleDate}
                  selectedTime={groupRescheduleTime}
                  onTimeSelect={setGroupRescheduleTime}
                  providerName={booking?.providerId ?? ''}
                  slotResolver={groupSlotResolver}
                  accentColor="#FF9500"
                  textColor={P.text}
                  subColor={P.text + '77'}
                  surfaceColor={P.card}
                />

                {groupRescheduleChain && (
                  <View style={{ marginTop: 12, gap: 6 }}>
                    {[...groupSiblings]
                      .sort((a, b) => (a.bookingDate + a.bookingTime).localeCompare(b.bookingDate + b.bookingTime))
                      .map((sib, i) => (
                        <View key={sib.id} style={[styles.row, { borderBottomColor: 'transparent' }]}>
                          <Text style={[styles.rowLabel, { color: P.text }]} numberOfLines={1}>{sib.serviceName}</Text>
                          <Text style={[styles.rowValue, { color: '#FF9500' }]}>
                            {groupRescheduleChain[i]!.time} – {groupRescheduleChain[i]!.endTime}
                          </Text>
                        </View>
                      ))}
                  </View>
                )}

                <TouchableOpacity
                  style={[styles.respondModalBtn, { backgroundColor: groupRescheduleChain ? '#FF9500' : '#FF950055', marginTop: 14 }]}
                  onPress={handleAddGroupDateOption}
                  disabled={!groupRescheduleChain}
                >
                  <Text style={styles.respondModalBtnText}>{tr('providerBookings.detail.groupReschedule.addDay')}</Text>
                </TouchableOpacity>

                {groupDateOptions.length > 0 && (
                  <View style={{ marginTop: 14, gap: 6 }}>
                    <Text style={[styles.inputLabel, { color: P.text + '77' }]}>{tr('providerBookings.detail.groupReschedule.proposedDays')}</Text>
                    {groupDateOptions.map(opt => (
                      <View key={opt.date} style={[styles.row, { borderBottomColor: 'transparent' }]}>
                        <Text style={[styles.rowLabel, { color: P.text }]}>{formatBookingDisplayDate(opt.date)}</Text>
                        <TouchableOpacity onPress={() => setGroupDateOptions(prev => prev.filter(o => o.date !== opt.date))}>
                          <Ionicons name="close-circle" size={18} color={P.text + '55'} />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                )}

                {groupRescheduleError ? (
                  <Text style={{ color: '#FF3B30', fontSize: 13, marginTop: 10 }}>{groupRescheduleError}</Text>
                ) : null}

                <View style={{ flexDirection: 'row', width: '100%', marginTop: 20, gap: 10 }}>
                  <TouchableOpacity
                    style={[styles.respondModalBtn, { backgroundColor: 'transparent', borderWidth: 1, borderColor: P.text + '22' }]}
                    onPress={closeGroupRescheduleModal}
                  >
                    <Text style={[styles.respondModalBtnText, { color: P.text }]}>{tr('common.cancel')}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.respondModalBtn, { backgroundColor: groupDateOptions.length > 0 ? '#FF9500' : '#FF950055', opacity: groupRescheduleSending ? 0.6 : 1 }]}
                    onPress={handleSendGroupReschedule}
                    disabled={groupRescheduleSending || groupDateOptions.length === 0}
                  >
                    {groupRescheduleSending ? <ActivityIndicator size="small" color="#fff" /> : <Text style={styles.respondModalBtnText}>{tr('providerBookings.detail.reschedule.sendRequest')}</Text>}
                  </TouchableOpacity>
                </View>
              </ScrollView>
              </>
            )}
          </View>
        </KeyboardDismissView>
      </Modal>

      {/* ── Help dropdown ── */}
      <Modal
        visible={showHelpDropdown}
        transparent statusBarTranslucent navigationBarTranslucent
        animationType="none"
        onRequestClose={() => setShowHelpDropdown(false)}
      >
        <View style={{ flex: 1 }}>
          <TouchableOpacity
            style={StyleSheet.absoluteFill}
            activeOpacity={1}
            onPress={() => setShowHelpDropdown(false)}
          />
          <View style={[styles.helpDropdownCard, {
            top: insets.top + 62,
            right: 16,
            width: 240,
            backgroundColor: isDarkMode ? '#2C2926' : '#FFFFFF',
            borderColor: isDarkMode ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.10)',
          }]}>
            <View style={styles.helpDropdownContent}>
              {/* How the money moves and where the booking ref is, as short
                  bullet points, one step each (owner, 2026-12-23). */}
              <View style={styles.helpDropdownRow}>
                <Text style={[styles.helpDropdownLabel, { color: P.accent }]}>{tr('providerBookings.detail.help.howLabel')}</Text>
                {HOW_PAYMENT_WORKS_KEYS.map(key => <HelpBullet key={key} text={tr(key)} dot={P.accent} ink={P.text} />)}
              </View>
              <View style={[styles.helpDropdownDivider, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.07)' }]} />
              <View style={styles.helpDropdownRow}>
                <Text style={[styles.helpDropdownLabel, { color: P.accent }]}>{tr('providerBookings.detail.help.refLabel')}</Text>
                {REF_KEYS.map(key => <HelpBullet key={key} text={tr(key)} dot={P.accent} ink={P.text} />)}
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* ── ⋯ sheet ──────────────────────────────────────────────────────
          A floating card, same row shape as the client's ⋯ sheet. Reschedule still lives on its own button in the
          receipt body. */}
      <Modal
        visible={showMoreSheet}
        transparent statusBarTranslucent navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setShowMoreSheet(false)}
      >
        <TouchableOpacity style={styles.moreSheetOverlay} activeOpacity={1} onPress={() => setShowMoreSheet(false)} />
        <SlideUpOnMount style={[styles.moreSheet, { backgroundColor: P.bg, bottom: Math.max(insets.bottom, 10) }]}>
          <View style={[styles.moreSheetHandle, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.13)' }]} />
          <View style={{ gap: 8 }}>
            {/* Issue a refund — only when there's an app-taken payment left to
                return (deposit, full, or partly refunded already). Hidden once
                fully refunded or refund-pending, and when nothing was paid
                through the app. */}
            {booking && (booking.paymentStatus === PaymentStatus.DEPOSIT_PAID || booking.paymentStatus === PaymentStatus.PAID_IN_FULL || booking.paymentStatus === PaymentStatus.PARTIALLY_REFUNDED) && (
              <TouchableOpacity
                style={[styles.moreSheetRow, { backgroundColor: P.card, borderColor: P.border }]}
                onPress={() => {
                  setShowMoreSheet(false);
                  setTimeout(() => handleRefund(), 260);
                }}
                activeOpacity={0.7}
              >
                <View style={[styles.moreSheetIcon, { backgroundColor: P.iconBg }]}>
                  <Ionicons name="arrow-undo-outline" size={20} color={P.accent} />
                </View>
                <View style={styles.moreSheetTextBlock}>
                  <Text style={[styles.moreSheetTitle, { color: P.text }]}>{tr('providerBookings.detail.issueRefund')}</Text>
                  <Text style={[styles.moreSheetSub, { color: P.sub }]}>{tr('providerBookings.detail.more.refundSub')}</Text>
                </View>
                <Ionicons name="chevron-forward" size={16} color={P.sub} />
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={[styles.moreSheetRow, { backgroundColor: P.card, borderColor: P.border }]}
              onPress={() => { setShowMoreSheet(false); Linking.openURL(supportMailtoUrl('Booking Support')); }}
              activeOpacity={0.7}
            >
              <View style={[styles.moreSheetIcon, { backgroundColor: P.iconBg }]}>
                <Ionicons name="headset-outline" size={20} color={P.accent} />
              </View>
              <View style={styles.moreSheetTextBlock}>
                <Text style={[styles.moreSheetTitle, { color: P.text }]}>{tr('providerBookings.detail.more.support')}</Text>
                <Text style={[styles.moreSheetSub, { color: P.sub }]}>{tr('providerBookings.detail.more.supportSub')}</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={P.sub} />
            </TouchableOpacity>
          </View>
        </SlideUpOnMount>
      </Modal>

      {/* ── Dispute dialog ──────────────────────────────────────────────
          Same dialog shell as the confirm/decline one below, with a required
          reason: that text is the entire content of the support ticket, and a
          dispute that says nothing gives whoever reads it nothing to act on. */}
      <Modal
        visible={showDisputeModal}
        transparent statusBarTranslucent navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setShowDisputeModal(false)}
      >
        <TouchableOpacity
          style={styles.dialogOverlay}
          activeOpacity={1}
          onPress={() => { if (!disputeBusy) { setShowDisputeModal(false); setDisputeReason(''); } }}
        />
        <View style={styles.dialogPositioner} pointerEvents="box-none">
          <View style={[styles.dialog, { backgroundColor: P.card }]}>
            <Text style={[styles.dialogTitle, { color: P.text }]}>{tr('providerBookings.detail.dispute.title')}</Text>
            <Text style={[styles.dialogMessage, { color: P.text + '88' }]}>
              {booking.customerName || 'Your client'} reported that you didn't show up. Tell us what actually happened — they'll see it, and so will Cerviced support.
            </Text>
            <View style={{ paddingHorizontal: 16, paddingBottom: 14 }}>
              <TextInput
                style={[styles.respondInput, {
                  color: P.text,
                  borderColor: isDarkMode ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.12)',
                  minHeight: 92,
                  textAlignVertical: 'top',
                }]}
                placeholder={tr('providerBookings.detail.dispute.placeholder')}
                placeholderTextColor={P.text + '44'}
                value={disputeReason}
                onChangeText={setDisputeReason}
                multiline
                maxLength={1000}
                editable={!disputeBusy}
              />
            </View>
            <View style={[styles.dialogDivider, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]} />
            <TouchableOpacity
              style={styles.dialogBtn}
              activeOpacity={0.65}
              disabled={disputeBusy || !disputeReason.trim()}
              onPress={handleSubmitDispute}
            >
              {disputeBusy ? (
                <ActivityIndicator size="small" color="#007AFF" />
              ) : (
                <Text style={[styles.dialogBtnText, { color: '#007AFF', fontWeight: '600', opacity: disputeReason.trim() ? 1 : 0.4 }]}>
                  {tr('providerBookings.detail.dispute.send')}
                </Text>
              )}
            </TouchableOpacity>
            <View style={[styles.dialogDivider, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]} />
            <TouchableOpacity
              style={styles.dialogBtn}
              activeOpacity={0.65}
              disabled={disputeBusy}
              onPress={() => { setShowDisputeModal(false); setDisputeReason(''); }}
            >
              <Text style={[styles.dialogBtnText, { color: P.text + 'AA' }]}>{tr('common.cancel')}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Pass a client's refund request to Cerviced ──────────────────
          Never a final "no" from the provider: Cerviced decides, so a
          reason is required (picked, plus an optional note; 'Other' needs
          the note) and goes to support, not to the client. */}
      <Modal
        visible={showPassOnModal}
        transparent statusBarTranslucent navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => { if (!passOnBusy) setShowPassOnModal(false); }}
      >
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
        <View style={{ flex: 1, justifyContent: 'flex-end' }}>
          <TouchableOpacity
            style={[styles.refundOverlay, StyleSheet.absoluteFill]}
            activeOpacity={1}
            onPress={() => { if (!passOnBusy) setShowPassOnModal(false); }}
          />
          <View style={[styles.refundSheet, { backgroundColor: P.bg, paddingBottom: Math.max(insets.bottom, 16) }]}>
            <View style={[styles.moreSheetHandle, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.13)' }]} />
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 12 }}>
              <View style={styles.refundHead}>
                <View style={[styles.refundHeadIcon, { backgroundColor: P.iconBg }]}>
                  <Ionicons name="shield-checkmark-outline" size={20} color={P.accent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.refundTitle, { color: P.text }]}>{tr('providerBookings.detail.passToCerviced')}</Text>
                  <Text style={{ color: P.sub, fontSize: 13 }} numberOfLines={1}>
                    {booking?.customerName || 'Client'} · {clientRefundRequest?.reason ?? 'Refund request'}
                  </Text>
                </View>
              </View>
              <Text style={{ color: P.text, fontSize: 13, lineHeight: 18 }}>
                Not refunding this? Tell Cerviced why. We'll review it against your policy and let you and the client know. Your reason goes to Cerviced, not to the client.
              </Text>
              <Text style={[styles.passOnHeading, { color: P.sub }]}>WHY YOU'RE NOT REFUNDING</Text>
              <View style={styles.passOnChips}>
                {PASS_ON_REASONS.map(r => {
                  const selected = passOnReason === r;
                  return (
                    <TouchableOpacity
                      key={r}
                      activeOpacity={0.7}
                      disabled={passOnBusy}
                      onPress={() => setPassOnReason(r)}
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      style={[styles.passOnChip, { backgroundColor: selected ? P.iconBg : P.card, borderColor: selected ? P.accent : P.border }]}
                    >
                      <Text style={{ color: P.text, fontSize: 13, fontWeight: selected ? '600' : '400' }}>{r}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <TextInput
                style={[styles.respondInput, {
                  color: P.text,
                  backgroundColor: P.card,
                  borderColor: P.border,
                  minHeight: 80,
                  textAlignVertical: 'top',
                  marginTop: 12,
                }]}
                placeholder={passOnReason === 'Other' ? 'Tell Cerviced why (required)' : 'Anything else Cerviced should know (optional)'}
                placeholderTextColor={P.text + '44'}
                value={passOnNote}
                onChangeText={setPassOnNote}
                multiline
                maxLength={1000}
                editable={!passOnBusy}
              />
            </ScrollView>
            <View style={[styles.refundFoot, { borderTopColor: P.border }]}>
              <TouchableOpacity
                style={[styles.refundCta, { backgroundColor: P.accent }, !passOnText && { opacity: 0.5 }]}
                activeOpacity={0.8}
                disabled={!passOnText || passOnBusy}
                onPress={submitPassOn}
              >
                {passOnBusy
                  ? <ActivityIndicator size="small" color={P.onAccent} />
                  : <Text style={[styles.refundCtaText, { color: P.onAccent }]}>{tr('providerBookings.detail.passToCerviced')}</Text>}
              </TouchableOpacity>
            </View>
          </View>
        </View>
        </KeyboardAvoidingView>
      </Modal>

      {refundOpen && booking && (
        <IssueRefundSheet
          booking={{ id: booking.id, customerName: booking.customerName, serviceName: booking.serviceName }}
          palette={P}
          isDarkMode={isDarkMode}
          onClose={() => setRefundOpen(false)}
          onRefunded={handleRefunded}
          onCancelAppointment={booking.status === BookingStatus.UPCOMING || booking.status === BookingStatus.PENDING ? () => cancelBooking(booking.id) : undefined}
        />
      )}

      {/* ── Confirm/decline dialog ── */}
      <Modal
        visible={!!pendingConfirm}
        transparent statusBarTranslucent navigationBarTranslucent
        animationType="fade"
        onRequestClose={() => setPendingConfirm(null)}
      >
        <TouchableOpacity
          style={styles.dialogOverlay}
          activeOpacity={1}
          onPress={() => setPendingConfirm(null)}
        />
        {pendingConfirm && (
          <View style={styles.dialogPositioner} pointerEvents="box-none">
            <View style={[styles.dialog, { backgroundColor: P.card }]}>
              <Text style={[styles.dialogTitle, { color: P.text }]}>{pendingConfirm.title}</Text>
              <Text style={[styles.dialogMessage, { color: P.text + '88' }]}>{pendingConfirm.message}</Text>
              <View style={[styles.dialogDivider, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]} />
              <TouchableOpacity
                style={styles.dialogBtn}
                activeOpacity={0.65}
                onPress={() => {
                  if (confirmInFlight.current) return;
                  confirmInFlight.current = true;
                  const fn = pendingConfirm.onConfirm;
                  setPendingConfirm(null);
                  Promise.resolve(fn()).catch((err: any) => {
                    // The group RPCs (provider_update_group_booking_status /
                    // provider_cancel_group_booking) are all-or-nothing and
                    // RAISE EXCEPTION with a specific, actionable reason
                    // (e.g. "Booking X is already completed") when even one
                    // sibling can't legally make the transition — surface
                    // that verbatim instead of a generic message so the
                    // provider knows what actually blocked it. A PostgREST/RPC
                    // error is a plain {message, code, details} object, NOT an
                    // `Error` instance, so it's matched on SQLSTATE instead:
                    // only P0001 (our own RAISE EXCEPTION) is copy meant for a
                    // provider to read. Anything else coded — RLS 42501, unique
                    // violation 23505 — is backend detail and gets the generic
                    // message plus a log.
                    const message = toUserMessageAllowingDbGuard(
                      err,
                      'Could not complete this action. Check your connection and try again.',
                      'ProviderBookingDetail.confirmAction',
                    );
                    Alert.alert(tr('providerBookings.detail.actionFailedTitle'), message);
                    // The most common cause of a rejected transition is this
                    // screen acting on a status that has since moved on, so
                    // re-read the row rather than leaving the provider looking
                    // at the same wrong buttons that just failed.
                    if ((err as { code?: string } | null)?.code === 'P0001') refreshBookingStatus();
                  }).finally(() => { confirmInFlight.current = false; });
                }}
              >
                <Text style={[styles.dialogBtnText, { color: pendingConfirm.destructive ? '#FF3B30' : '#007AFF', fontWeight: '600' }]}>
                  {pendingConfirm.confirmLabel}
                </Text>
              </TouchableOpacity>
              <View style={[styles.dialogDivider, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)' }]} />
              <TouchableOpacity
                style={styles.dialogBtn}
                activeOpacity={0.65}
                onPress={() => setPendingConfirm(null)}
              >
                <Text style={[styles.dialogBtnText, { color: P.text + 'AA' }]}>{tr('maintenance.menu.keep')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}
      </Modal>

      <DialogHost />
    </View>
  );
}

// ── Sub-components ──────────────────────────────────────────────────────────

/** Tear line between receipt sections: a dashed rule with a half-circle
 *  notch at each edge. The notches are filled with the screen background,
 *  clipped by the card's rounded overflow, and rimmed in the card's own edge
 *  colour and width, so the outline runs unbroken into each cut-out. */
function Perf({ color, notch, edge }: { color: string; notch: string; edge: string }) {
  return (
    <View style={styles.perfRow}>
      <View style={[styles.perfNotch, styles.perfNotchLeft, { backgroundColor: notch, borderColor: edge }]} />
      <View style={styles.perfDashes}>
        {Array.from({ length: 26 }).map((_, i) => (
          <View key={i} style={[styles.perfDash, { backgroundColor: color }]} />
        ))}
      </View>
      <View style={[styles.perfNotch, styles.perfNotchRight, { backgroundColor: notch, borderColor: edge }]} />
    </View>
  );
}

/** Single label/value row inside the receipt */
function Row({
  label,
  value,
  textColor,
  divColor,
  bold,
  indent,
  last,
  valueColor,
}: {
  label: string;
  value: string;
  textColor: string;
  divColor: string;
  bold?: boolean;
  indent?: boolean;
  last?: boolean;
  valueColor?: string;
}) {
  return (
    <View style={[
      styles.row,
      !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: divColor },
    ]}>
      <Text style={[
        styles.rowLabel,
        // Labels sit back (≈55% of the text colour) so the values carry the row;
        // a bold row is a heading line (the service itself) and stays full strength.
        { color: bold ? textColor : textColor + '8C' },
        bold && styles.rowLabelBold,
        indent && { paddingLeft: 12 },
      ]} numberOfLines={1}>
        {indent ? '+ ' : ''}{label}
      </Text>
      <Text style={[
        styles.rowValue,
        { color: valueColor ?? (indent ? textColor + '88' : textColor) },
        bold && styles.rowValueBold,
      ]}>
        {value}
      </Text>
    </View>
  );
}

function ActionButton({
  color,
  label,
  onPress,
  ghost,
  textColor,
}: {
  color: string;
  label: string;
  onPress: () => void;
  ghost?: boolean;
  /** For a solid fill that white doesn't read on, such as the dark accent. */
  textColor?: string;
}) {
  return (
    <TouchableOpacity
      style={[
        styles.actionBtn,
        ghost
          // actionBtn's elevation/shadow is meant for the solid variant's
          // opaque fill. Left on here, Android still casts the shadow from
          // the button's full rounded-rect silhouette, and with this near-
          // transparent (~8% alpha) fill it shows straight through as a dark
          // band hugging the inside edge — a thick "shadow ring" instead of
          // a normal outline chip. Zero it out for ghost buttons only.
          ? { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: color, elevation: 0, shadowOpacity: 0 }
          : { backgroundColor: color },
      ]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text style={[styles.actionBtnText, !!textColor && { color: textColor }, ghost && { color }]}>{label}</Text>
    </TouchableOpacity>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  emergencyBanner: {
    borderWidth: 1, borderRadius: 14, padding: 14,
    marginHorizontal: 20, marginBottom: 12,
  },
  emergencyBannerTitle: { fontSize: 14, fontWeight: '700', marginBottom: 5 },
  emergencyBannerText: { fontSize: 12, lineHeight: 17 },
  root:      { flex: 1 },
  container: { flex: 1 },
  content:   { paddingHorizontal: 16, paddingBottom: 40 },
  emptyState: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyText: { fontSize: 16 },

  // ── Calendar-style header ──
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 12,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitleWrap: {
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: 17,
    fontWeight: '600',
    letterSpacing: -0.3,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },

  // ── Support dropdown ──
  supportDropdown: {
    position: 'absolute',
    right: 16,
    minWidth: 160,
    borderRadius: 22,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.28,
        shadowRadius: 20,
      },
      // elevation: 0 — overflow:'hidden' + borderRadius + a non-zero
      // elevation clips Android's shadow to the rounded outline instead of
      // letting it fade outward, showing as a dark ring.
      android: { elevation: 0 },
    }),
  },
  supportDropdownBlur: {
    borderRadius: 22,
  },
  supportDropdownInner: {
    borderRadius: 22,
    borderWidth: 1,
    overflow: 'hidden',
  },
  supportDropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  supportDropdownText: {
    fontSize: 14,
    fontWeight: '600',
  },

  // ── Help dropdown ──
  helpDropdownCard: {
    position: 'absolute',
    borderRadius: 18,
    borderWidth: 1,
    overflow: 'hidden',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 8 },
        shadowOpacity: 0.22,
        shadowRadius: 18,
      },
      // elevation: 0 — overflow:'hidden' + borderRadius + a non-zero
      // elevation clips Android's shadow to the rounded outline instead of
      // letting it fade outward, showing as a dark ring.
      android: { elevation: 0 },
    }),
  },
  helpDropdownContent: {
    paddingVertical: 4,
  },
  helpDropdownRow: {
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
  helpDropdownLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  helpDropdownBody: {
    fontSize: 13,
    lineHeight: 18,
  },
  helpDropdownBullet: { flexDirection: 'row', gap: 8, marginTop: 4 },
  helpDropdownBulletText: { flex: 1 },
  helpDropdownDivider: {
    height: StyleSheet.hairlineWidth,
    marginHorizontal: 18,
  },
  // ── Receipt 3D scene ──
  receiptScene: {
    marginBottom: 20,
    // No shadow here on purpose: a shadow follows the card's straight edge,
    // so it runs across each side notch and makes it look filled in rather
    // than cut out of the receipt.
  },

  // Depth layer base
  receiptDepthLayer: {
    position: 'absolute',
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    borderRadius: 22,
    borderWidth: 1,
  },
  receiptDepth1: {
    transform: [{ translateY: 7 }, { scaleX: 0.95 }],
    opacity: 0.85,
  },

  // Main receipt card
  receiptOuter: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  receiptBlur: { borderRadius: 22 },
  receiptCard: {
    borderRadius: 22,
    overflow: 'hidden',
  },
  receiptBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 22,
    borderWidth: 1,
  },

  // Top-edge highlight — simulates light catching the top rim
  receiptTopHighlight: {
    height: 2,
    marginHorizontal: 20,
    marginTop: 10,
    borderRadius: 2,
    marginBottom: -4,
  },

  // ── Receipt header ──
  receiptHeader: {
    alignItems: 'center',
    paddingTop: 28,
    paddingBottom: 22,
    paddingHorizontal: 20,
  },
  receiptHelpBtn: {
    position: 'absolute',
    top: 12,
    left: 12,
    padding: 4,
  },
  receiptBrand: {
    fontSize: 30,
    fontFamily: 'BakbakOne-Regular',
    letterSpacing: 3,
    marginBottom: 4,
  },
  receiptSubBrand: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 14,
  },
  receiptTime: {
    fontSize: 14,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
    marginTop: 2,
    marginBottom: 14,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingVertical: 7,
    paddingHorizontal: 14,
    borderRadius: 20,
    borderWidth: 1,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusBadgeText: {
    fontSize: 13,
    fontWeight: '700',
    letterSpacing: 0.3,
  },

  // ── Perforated divider ──
  perfRow: {
    height: 22,
    justifyContent: 'center',
  },
  perfDashes: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginHorizontal: 18,
  },
  perfDash: {
    width: 6,
    height: 1.5,
    borderRadius: 1,
  },
  perfNotch: {
    position: 'absolute',
    top: 0,
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1,
  },
  perfNotchLeft: { left: -11 },
  perfNotchRight: { right: -11 },

  // ── Section ──
  section: {
    paddingHorizontal: 22,
    paddingVertical: 18,
  },
  sectionLabel: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 2,
    marginBottom: 12,
  },
  groupSectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 12,
  },

  // ── Rows ──
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
  },
  rowLabel: {
    fontSize: 14,
    flex: 1,
    marginRight: 12,
  },
  rowLabelBold: {
    fontWeight: '700',
    fontSize: 15,
  },
  rowValue: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'right',
    fontVariant: ['tabular-nums'],
  },
  rowValueBold: {
    fontWeight: '800',
    fontSize: 15,
  },

  // ── Service subtotal ──
  subtotalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
  },
  subtotalLabel: {
    fontSize: 13,
    fontWeight: '600',
  },
  subtotalValue: {
    fontSize: 15,
    fontWeight: '700',
  },

  // ── Client ──
  clientHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginBottom: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 17,
    fontWeight: '800',
  },
  clientNameLarge: {
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
  },
  contactRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
  },
  contactBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  contactBtnText: {
    fontWeight: '700',
    fontSize: 14,
  },
  historyBtn: {
    marginLeft: 'auto',
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 6,
    paddingHorizontal: 10,
  },
  historyBtnText: {
    fontSize: 12.5,
    fontWeight: '700',
  },

  // ── Payment total block ──
  totalBlock: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1.5,
  },
  totalLabel: {
    fontSize: 20,
    fontFamily: 'BakbakOne-Regular',
    letterSpacing: 1,
  },
  totalValue: {
    fontSize: 28,
    fontFamily: 'BakbakOne-Regular',
  },
  tipBlock: { marginTop: 14 },
  tipNote: { fontSize: 12, lineHeight: 17, marginTop: 4 },

  // ── Completion banner ──
  completionBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginHorizontal: 22,
    marginBottom: 4,
    marginTop: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
    borderRadius: 14,
    borderWidth: 1,
  },
  completionIcon: {
    fontSize: 26,
    color: '#34C759',
    fontWeight: '700',
  },
  completionTitle: {
    fontSize: 15,
    fontWeight: '700',
  },
  completionSub: {
    fontSize: 12,
    marginTop: 2,
  },

  // ── Reschedule ──
  rescheduleNote: {
    fontSize: 13,
    marginBottom: 10,
  },
  // Same chip and heading as IssueRefundSheet's REASON row.
  passOnHeading: { fontSize: 11, fontWeight: '700', letterSpacing: 0.6, marginTop: 16, marginBottom: 8 },
  passOnChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  passOnChip: { borderWidth: 1.5, borderRadius: 999, paddingHorizontal: 11, paddingVertical: 7 },
  slotChip: {
    paddingVertical: 9,
    paddingHorizontal: 13,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 6,
  },
  slotChipRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  slotChipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  respondBtn: {
    marginTop: 14,
    paddingVertical: 13,
    borderRadius: 13,
    alignItems: 'center',
  },
  respondBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },

  // ── Receipt footer ──
  receiptFooter: {
    alignItems: 'center',
    paddingHorizontal: 22,
    paddingVertical: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 4,
  },
  footerLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  footerText: {
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 2,
  },

  // ── Action buttons (below receipt) ──
  actions: {
    gap: 10,
    marginTop: 8,
    paddingHorizontal: 2,
  },
  secondaryActions: {
    flexDirection: 'row',
    gap: 10,
  },
  actionBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 14,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  actionBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.1,
  },

  // ── Respond modal ──
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  respondModal: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    padding: 24,
    paddingBottom: 40,
    maxHeight: '88%',
  },
  respondModalTitle: {
    fontSize: 20,
    fontFamily: 'BakbakOne-Regular',
    marginBottom: 6,
  },
  respondModalSub: {
    fontSize: 13,
    marginBottom: 4,
    lineHeight: 18,
  },
  divider: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 14,
  },
  inputLabel: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  respondInput: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 10,
  },
  refundOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)' },
  // Full-width bottom modal; its backdrop sits behind it so the top rounding
  // is not obscured by a separate overlay edge.
  refundSheet: { maxHeight: '90%', borderTopLeftRadius: 32, borderTopRightRadius: 32, overflow: 'hidden', paddingTop: 8 },
  refundHead: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 6, marginBottom: 14 },
  refundHeadIcon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  refundTitle: { fontFamily: 'BakbakOne-Regular', fontSize: 21 },
  refundFoot: { paddingHorizontal: 18, paddingTop: 10, borderTopWidth: StyleSheet.hairlineWidth, gap: 2 },
  refundCta: { borderRadius: 14, paddingVertical: 15, alignItems: 'center' },
  refundCtaText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
  refundAskCard: { marginHorizontal: 18, marginTop: 12, borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 12, gap: 6 },
  refundAskBtn: { flex: 1, borderRadius: 12, borderWidth: 1, paddingVertical: 10, alignItems: 'center' },
  refundAskBtnText: { fontWeight: '700', fontSize: 13 },
  datePickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
  },
  datePickBtnText: {
    fontSize: 15,
    fontWeight: '500',
  },
  pickerModalWrap: {
    flex: 1,
    flexDirection: 'column',
    justifyContent: 'flex-end',
  },
  pickerDismiss: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  pickerSheet: { ...readableSheet,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    overflow: 'hidden',
    paddingBottom: 20,
  },
  pickerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  pickerHeaderLabel: {
    fontSize: 15,
    fontWeight: '600',
  },
  pickerDoneLabel: {
    fontSize: 15,
    fontWeight: '700',
  },
  chipsLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  chipsLoadingText: {
    fontSize: 13,
  },
  chipsSection: {
    marginBottom: 4,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  timeChip: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  timeChipText: {
    fontSize: 14,
    fontWeight: '500',
  },
  noSlotsText: {
    fontSize: 13,
    marginBottom: 10,
    fontStyle: 'italic',
  },
  // The two time-row actions share this row so they read as one control pair.
  addSlotRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: 8,
    marginTop: 4,
    marginBottom: 16,
  },
  addSlotBtn: {
    // Takes the remaining width so the compact commit button keeps a fixed,
    // deliberately smaller footprint beside it.
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 12,
    paddingVertical: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSlotBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
  // Solid-fill variant of addSlotBtn — the "commit this slot" primary action,
  // deliberately distinct from the outline treatment used everywhere else in
  // the reschedule modal (e.g. "+ Add custom time") so it reads as the one
  // action that actually adds the date, not just another secondary control.
  addSlotBtnPrimary: {
    // Compact: hugs its label instead of spanning the sheet, and the orange
    // glow is gone — at full width with a shadow it out-shouted the modal's
    // real submit button.
    borderRadius: 12,
    paddingVertical: 11,
    paddingHorizontal: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addSlotBtnPrimaryText: {
    color: '#fff',
    fontSize: 14,
    fontWeight: '700',
  },
  slotsList: {
    marginBottom: 4,
    gap: 8,
  },
  slotRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },
  slotRowDate: {
    fontSize: 14,
    fontWeight: '600',
  },
  slotRowTimes: {
    fontSize: 13,
    marginTop: 2,
  },
  respondModalActions: {
    flexDirection: 'row',
    width: '100%',
    gap: 10,
  },
  respondModalBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 13,
    alignItems: 'center',
  },
  respondModalBtnText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '700',
  },
  sentState: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  sentIcon: {
    fontSize: 44,
    color: '#34C759',
    marginBottom: 12,
  },
  sentTitle: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 6,
  },
  sentSub: {
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },

  // Apology toggle
  apologyToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    marginBottom: 10,
  },
  apologyCheck: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  apologyToggleText: {
    fontSize: 14,
    flex: 1,
  },
  apologyInput: {
    minHeight: 72,
    textAlignVertical: 'top',
    marginBottom: 0,
  },
  inputErrorText: {
    color: '#FF3B30',
    fontSize: 13,
    marginBottom: 8,
    marginTop: -4,
  },

  // More options sheet
  moreSheetOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  // Floats: inset from the edges, rounded on all four corners.
  moreSheet: {
    position: 'absolute',
    left: 10,
    right: 10,
    borderRadius: 28,
    paddingBottom: 14,
    paddingTop: 10,
    paddingHorizontal: 14,
  },
  moreSheetHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  moreSheetRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 12,
  },
  moreSheetIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  moreSheetTextBlock: {
    flex: 1,
  },
  moreSheetTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  moreSheetSub: {
    fontSize: 12,
    marginTop: 2,
  },

  // Confirm/decline dialog
  dialogOverlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(0,0,0,0.45)',
  },
  dialogPositioner: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  dialog: { ...readableDialog,
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
  },
  dialogTitle: {
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',
    paddingTop: 20,
    paddingHorizontal: 20,
    marginBottom: 4,
  },
  dialogMessage: {
    fontSize: 13,
    textAlign: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
    lineHeight: 18,
  },
  dialogDivider: {
    height: StyleSheet.hairlineWidth,
  },
  dialogBtn: {
    paddingVertical: 16,
    alignItems: 'center',
  },
  dialogBtnText: {
    fontSize: 17,
    fontWeight: '400',
  },

  // ── Notes section ──
  notesBlock: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  notesLabel: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 5,
    textTransform: 'uppercase',
  },
  notesText: {
    fontSize: 14,
    lineHeight: 20,
  },

  // ── Intake form section ──
  intakeFormHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  intakeFormPlusBtn: {
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  intakeFormPlusBtnText: {
    fontSize: 12,
    fontWeight: '700',
  },
  intakeFormCard: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 14,
  },
  intakeFormCardInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  intakeFormTitle: {
    fontSize: 14,
    fontWeight: '600',
    flex: 1,
    marginRight: 8,
  },
  intakeFormStatus: {
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  intakeFormStatusText: {
    fontSize: 12,
    fontWeight: '700',
  },
  intakeFormSub: {
    fontSize: 12,
  },
  intakeFormEmpty: {
    fontSize: 13,
    fontStyle: 'italic',
  },
  packTitleRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  // A form or pack that covers this service but hasn't been sent: dashed,
  // so it reads as "not here yet" next to the solid sent cards.
  suggestRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  suggestRowEmpty: {
    paddingVertical: 12,
  },
  suggestBtn: {
    minWidth: 64,
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 100,
  },
  suggestBtnText: {
    fontSize: 13,
    fontWeight: '700',
  },
});

// ── Address section styles ────────────────────────────────────────────────────
const addrStyles = StyleSheet.create({
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 9,
    marginBottom: 10,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  addressBlock: {
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginBottom: 8,
  },
  addressLabel: {
    fontSize: 9,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
    opacity: 0.5,
  },
  addressText: {
    fontSize: 14,
    fontWeight: '500',
    lineHeight: 20,
  },
  policyDesc: {
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 10,
    opacity: 0.55,
  },
  releasedAt: {
    fontSize: 10,
    opacity: 0.45,
    textAlign: 'center',
    marginTop: 2,
  },
});
