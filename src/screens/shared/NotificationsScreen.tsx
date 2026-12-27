import React, { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  RefreshControl,
  Modal,
  ScrollView,
  Animated,
  ActivityIndicator,
} from 'react-native';
import { FocusAwareStatusBar } from '../../components/FocusAwareStatusBar';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from '../../components/SafeArea';
import { useFont } from '../../contexts/FontContext';
import { BellIcon } from '../../components/IconLibrary';
import {
  getMyNotifications,
  getUnreadNotificationCount,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification as dbDeleteNotification,
  getBookingWithAddOnsById,
  getProviderBasicById,
  subscribeToNotificationChanges,
  forgetCachedReads,
} from '../../services/databaseService';
import type { DbNotification } from '../../types/database';
import Swipeable, { type SwipeableMethods } from 'react-native-gesture-handler/ReanimatedSwipeable';
import AnimatedReanimated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
// react-native's own TouchableOpacity runs its own touch responder
// independently of Swipeable's PanGestureHandler, so a swipe attempt that
// hasn't yet crossed the pan threshold can still register as a press on this
// row — this gesture-handler-native version arbitrates through the same
// gesture system Swipeable uses, so a swipe reliably wins over a tap.
import { TouchableOpacity as GestureTouchableOpacity } from 'react-native-gesture-handler';

import { HomeScreenProps } from '../../navigation/types';
import { navigateNested, navigateTab, navigateAfterDismiss } from '../../navigation/rootNavigate';
import { useTheme } from '../../contexts/ThemeContext';
import { ThemedBackground } from '../../components/ThemedBackground';
import SlidingTabs from '../../components/SlidingTabs';
import { useAuth } from '../../contexts/AuthContext';
import { CommonActions } from '@react-navigation/native';
import * as Notifications from 'expo-notifications';
import * as Haptics from 'expo-haptics';
import { dimensions, fonts, spacing } from '../../constants/PlatformDimensions';
import { opensDirections } from '../../features/notifications/dayOfDirections';
import { logger, reportError } from '../../utils/logger';
import { toUserMessage } from '../../utils/userFacingError';
import { dateToYMD } from '../../utils/dateUtils';
import {
  isCertificateNotification,
  isScheduleAutoClosedNotification,
  notificationAmount,
  notificationDayHeadings,
  notificationKindLabel,
  REVIEW_PROMPT_TYPES,
} from '../../features/notifications/notificationPresentation';
import { useTranslation, tr, localeForLanguage } from '../../i18n';
import type { TranslationKey } from '../../i18n';

interface Notification {
  id: string;
  type: 'booking_pending'   | 'booking_confirmed'   | 'booking_declined'
      | 'booking_cancelled'  | 'booking_reminder'    | 'booking_in_progress'
      | 'no_show'            | 'provider_no_show'    | 'no_show_disputed'
      | 'cancellation_settled'
      | 'fee_charged'        | 'fee_disputed'        | 'fee_dispute_resolved'
      | 'fee_payment_requested' | 'fee_paid_by_client' | 'fee_payment_lapsed' | 'tip_received'
      | 'payout_debt_recorded' | 'payout_debt_recovered'
      | 'refund_requested' | 'refund_request_updated' | 'payment_refunded' | 'payout_failed'
      | 'terms_updated'      | 'welcome'
      | 'payment_success'     | 'payment_not_completed' | 'new_provider'
      | 'reschedule_request' | 'reschedule_provider_response'
      | 'reschedule_confirmed'| 'reschedule_declined' | 'reschedule_expired'
      | 'cancel_window_closing'
      | 'review_request'    | 'review_received'
      | 'promotion'          | 'intake_form_reminder' | 'provider_message'
      | 'new_message'         | 'pending_booking_reminder'
      | 'announcement'       | 'intake_form_received' | 'waitlist_slot_available'
      | 'info_pack_received' | 'intake_form_completed' | 'address_released'
      | 'birthday_greeting'  | 'post_appt_check_in'   | 'rebooking_nudge' | 'daily_recap'
      | 'schedule_fully_booked' | 'points_earned' | 'loyalty_stamp'
      | 'maintenance_due'    | 'aftercare_available'
      | 'provider_saved'     | 'follow_request'     | 'waitlist_joined'
      | 'address_release_reminder' | 'address_not_sent';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  priority: 'high' | 'medium' | 'low';
  actionable: boolean;
  bookingId?: string | undefined;
  status?: string | undefined;
  providerId?: string | undefined; // For new_provider notifications
  /** Beauty Maintenance: which item a maintenance_due row is about. */
  maintenanceItemId?: string | undefined;
  /** metadata.action: 'directions' on the on-the-day reminder whose address is out. */
  action?: string | undefined;
  /** A whole month fully booked, the only kind that earns a certificate. */
  certificate: boolean;
  scheduleAutoClosed?: boolean;
}

// ── Skeleton Notification Row ───────────────────────────────────
// Needs React, useRef, useEffect, Animated, View, StyleSheet from RN (already imported)
function SkeletonNotifRow({ isDarkMode }: { isDarkMode: boolean }) {
  const shimmer = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(shimmer, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(shimmer, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [shimmer]);
  const opacity = shimmer.interpolate({ inputRange: [0, 1], outputRange: [0.3, 0.65] });
  const base = isDarkMode ? '#3A3A3C' : '#E5E5EA';
  const bg = isDarkMode ? 'rgba(28,28,30,0.95)' : '#fff';
  return (
    <View style={[notifSkeletonStyles.row, { backgroundColor: bg }]}>
      <Animated.View style={[notifSkeletonStyles.icon, { backgroundColor: base, opacity }]} />
      <View style={notifSkeletonStyles.content}>
        <Animated.View style={[notifSkeletonStyles.line, { width: '60%', backgroundColor: base, opacity }]} />
        <Animated.View style={[notifSkeletonStyles.line, { width: '80%', backgroundColor: base, opacity }]} />
        <Animated.View style={[notifSkeletonStyles.line, { width: '30%', backgroundColor: base, opacity }]} />
      </View>
    </View>
  );
}
const notifSkeletonStyles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    marginHorizontal: 16,
    shadowColor: '#000',
    shadowOpacity: 0.05,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
    elevation: 1,
  },
  icon: { width: 44, height: 44, borderRadius: 22 },
  content: { flex: 1, marginLeft: 12, gap: 8 },
  line: { height: 12, borderRadius: 6 },
});

function DeleteSwipeAction({
  progress,
  notificationId,
  onDelete,
}: {
  progress: SharedValue<number>;
  notificationId: string;
  onDelete: (id: string) => void;
}) {
  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{
      scale: interpolate(
        progress.value,
        [0, 0.5, 0.7, 1],
        [0.4, 1.15, 0.92, 1],
        Extrapolation.CLAMP,
      ),
    }],
  }));

  return (
    <View style={styles.deleteAction}>
      <AnimatedReanimated.View style={animatedStyle}>
        <TouchableOpacity
          style={styles.deleteBubble}
          onPress={() => { hapticMedium(); onDelete(notificationId); }}
          activeOpacity={0.75}
        >
          <Ionicons name="trash" size={22} color="#FFF" />
        </TouchableOpacity>
      </AnimatedReanimated.View>
    </View>
  );
}

// Role separation is server-authoritative: every notification row carries a
// `recipient_role` ('provider' | 'client') set at creation time, and both the
// initial fetch (getMyNotifications) and the realtime subscription filter by it.
// The client therefore never second-guesses the audience by notification type —
// that legacy approach (hardcoded PROVIDER_ONLY/CLIENT_ONLY lists) drifted out of
// sync with the DB and hid valid rows (e.g. a client's own booking_pending
// "request sent" notification). Adding a new notification type now requires zero
// changes here: just set recipient_role correctly where the row is inserted.

// Types whose whole point is "go and look at this booking" — the row shows the
// action itself. Every row opens the full message when tapped.
const INLINE_ACTION_TYPES: ReadonlySet<string> = new Set(['booking_reminder', 'booking_pending', 'follow_request']);

/**
 * Whether a notification offers its button. A follow request keeps it after
 * the request is answered. A provider's confirmed booking is also viewable:
 * the database marks it non-actionable because it needs no response, but the
 * booking detail is still the destination of its View Booking button.
 */
const opensSomewhere = (n: { type: string; actionable: boolean; bookingId?: string | undefined }, isProvider: boolean): boolean =>
  // A Terms change and a welcome are only notices: their pop-ups have no button.
  n.type === 'terms_updated' || n.type === 'welcome' ? false :
  n.actionable || n.type === 'follow_request' ||
  (isProvider && n.type === 'booking_confirmed' && !!n.bookingId);
// Providers need a direct route to act on an incoming booking and to inspect a
// cancellation. Clients keep their existing notification treatment, because a
// provider cancellation is informative rather than a client-side action.
const PROVIDER_INLINE_BOOKING_ACTION_TYPES: ReadonlySet<string> = new Set([
  'booking_pending',
  'booking_confirmed',
  'booking_cancelled',
]);

// Haptic tiers per DESIGN_SYSTEM.md — fire-and-forget, never block a tap.
/** The maintenance item a maintenance_due row points at, if it carries one. */
function maintenanceItemIdOf(metadata: unknown): string | undefined {
  if (!metadata || typeof metadata !== 'object' || Array.isArray(metadata)) return undefined;
  const id = (metadata as Record<string, unknown>)['maintenance_item_id'];
  return typeof id === 'string' ? id : undefined;
}

// Empty-state copy per filter tab. Keyed by the filter's stable `key`, which
// is never shown — interpolating it into a sentence only worked in English.
const EMPTY_FILTER_KEYS: Readonly<Record<string, TranslationKey>> = {
  unread: 'shared.notifications.empty.filter.unread',
  bookings: 'shared.notifications.empty.filter.bookings',
  reviews: 'shared.notifications.empty.filter.reviews',
  promotions: 'shared.notifications.empty.filter.promotions',
};

const hapticLight = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); };
const hapticMedium = () => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {}); };
const hapticSelection = () => { Haptics.selectionAsync().catch(() => {}); };

/** One page of notifications; older pages load as you scroll. */
const NOTIFICATION_PAGE_SIZE = 50;

export default function NotificationsScreen({ navigation }: HomeScreenProps<'Notifications'>) {
  const { theme, isDarkMode, palette: P } = useTheme();
  const { t } = useTranslation();
  const { textStyles } = useFont();
  const { user, hatState, myBookingMode } = useAuth();
  const activeMode = hatState.active;
  const isProvider = activeMode === 'provider';
  const isProviderRef = useRef(false);
  isProviderRef.current = isProvider;
  const myBookingModeRef = useRef(myBookingMode);
  myBookingModeRef.current = myBookingMode;

  const [refreshing, setRefreshing] = useState(false);
  const [selectedFilter, setSelectedFilter] = useState('all');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showMessagePopup, setShowMessagePopup] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<Notification | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Mark-read and delete update the list optimistically so the UI stays snappy.
  // That's only honest if a failed write puts the row back — otherwise the
  // screen shows a read/deleted state the server never accepted, and the row
  // reappears unexplained on the next load.
  const [actionError, setActionError] = useState<string | null>(null);
  const [notificationsLoading, setNotificationsLoading] = useState(true);
  // Older pages load as you scroll, so every unread notification the bell
  // counts can actually be reached and read here.
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  // Unread rows on the server that aren't in the loaded pages yet. The header
  // number is loaded unread + this, so it agrees with the bell even before
  // you've scrolled back to them.
  const [olderUnread, setOlderUnread] = useState(0);
  // Bumped on every fresh load (and hat switch) so a page that arrives late
  // for the old list is dropped instead of appended.
  const loadGenerationRef = useRef(0);
  // Unread count for the hat the user is NOT currently in, so an empty list can
  // say where the missing notifications actually are. Only meaningful for
  // dual-hat accounts — stays 0 otherwise, and the empty state falls back to
  // the plain "all caught up" copy.
  const [otherHatUnread, setOtherHatUnread] = useState(0);
  const hasOtherHat = isProvider
    ? hatState.owned.client
    : hatState.owned.provider;

  // Every navigation path below is "dismiss this formSheet, then navigate", which
  // means a deferred callback can fire after the sheet is already gone — the user
  // can swipe a formSheet away mid-timer, or tap twice. Without cleanup those
  // callbacks still run and call goBack() on an already-popped navigator, which is
  // the "GO_BACK was not handled by any navigator" warning. Track every timer so
  // unmount cancels them, and bail out of any callback that outlived the screen.
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const isMountedRef = useRef(true);

  // Mirror of `notifications` for the optimistic handlers below. They need the
  // pre-change row — its read flag, its position in the list — to roll back to,
  // and capturing that inside a setState updater would make the updater impure
  // (it runs twice under StrictMode).
  const notificationsRef = useRef<Notification[]>([]);
  useEffect(() => { notificationsRef.current = notifications; }, [notifications]);

  // Only one row's delete bubble should be open at a time (iOS Mail
  // behaviour) — closing whichever row is currently open when another one
  // starts to open, rather than letting several sit open simultaneously.
  const rowSwipeablesRef = useRef<Map<string, SwipeableMethods>>(new Map());
  const openRowIdRef = useRef<string | null>(null);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      timersRef.current.forEach(clearTimeout);
      timersRef.current = [];
    };
  }, []);

  const defer = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(() => {
      if (!isMountedRef.current) return;
      fn();
    }, ms);
    timersRef.current.push(id);
  }, []);

  // Dismiss the sheet, then navigate once it's actually gone. `canGoBack()` is the
  // guard that makes this safe to call from any stack: Notifications is registered
  // in every navigator, so it is not always guaranteed to have a route beneath it.
  const dismissThenNavigate = useCallback((navigateFn: () => void) => {
    if (navigation.canGoBack()) {
      navigation.dispatch(CommonActions.goBack() as any);
      // NOT defer(): that timer is owned by THIS screen, and the goBack() above
      // unmounts it — the unmount cleanup clears the timer before it can ever
      // fire, so the onward navigation silently never happened. That was the
      // bug behind "Open Chat does nothing", and it hit every path routed
      // through here (Open Inbox, provider booking deep-links, provider
      // profiles) in both hats. navigateAfterDismiss() is module-scoped and
      // navigates via navigationRef, both of which outlive this screen — so
      // `navigateFn` must use navigateNested(), never the captured
      // `navigation` prop, which is dead once this screen is gone.
      navigateAfterDismiss(navigateFn, 500);
    } else {
      // Nothing to dismiss — we're already at the stack root, so navigate directly
      // rather than firing a goBack() that no navigator can handle.
      navigateFn();
    }
  }, [navigation]);

  // Dismiss with no onward navigation (the notification has nowhere specific to go).
  const dismissOnly = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
  }, [navigation]);

  // Map Supabase DbNotification → local Notification shape
  const mapDbNotification = (db: DbNotification): Notification => ({
    id: db.id,
    type: db.type as Notification['type'],
    title: db.title,
    message: db.message,
    timestamp: db.created_at,
    read: db.is_read,
    priority: db.priority as Notification['priority'],
    actionable: db.is_actionable,
    bookingId: db.booking_id ?? undefined,
    maintenanceItemId: maintenanceItemIdOf(db.metadata),
    action: db.metadata && typeof db.metadata === 'object' && !Array.isArray(db.metadata)
      && typeof (db.metadata as Record<string, unknown>)['action'] === 'string'
      ? (db.metadata as Record<string, unknown>)['action'] as string
      : undefined,
    certificate: isCertificateNotification(db.type, db.metadata),
    scheduleAutoClosed: isScheduleAutoClosedNotification(db.type, db.metadata),
    providerId: db.provider_id ?? undefined,
  });

  const loadNotifications = useCallback(async () => {
    const generation = ++loadGenerationRef.current;
    try {
      setNotificationsLoading(true);
      setLoadError(null);
      const role = isProvider ? 'provider' : 'client';
      const [rowsResult, countResult] = await Promise.allSettled([
        getMyNotifications(role, NOTIFICATION_PAGE_SIZE),
        getUnreadNotificationCount(role),
      ]);
      if (generation !== loadGenerationRef.current) return;
      if (rowsResult.status === 'rejected') throw rowsResult.reason;
      const rows = rowsResult.value.map(mapDbNotification);
      setNotifications(rows);
      setHasMore(rowsResult.value.length === NOTIFICATION_PAGE_SIZE);
      if (countResult.status === 'fulfilled') {
        const loadedUnread = rows.filter(n => !n.read).length;
        setOlderUnread(Math.max(0, countResult.value - loadedUnread));
      } else {
        // The list still works; the header just counts what's loaded.
        logger.error('Failed to load unread notification count:', countResult.reason);
        setOlderUnread(0);
      }
    } catch (error) {
      if (generation !== loadGenerationRef.current) return;
      logger.error('Failed to load notifications:', error);
      setLoadError(tr('shared.notifications.loadFailed'));
    } finally {
      if (generation === loadGenerationRef.current) setNotificationsLoading(false);
    }
  }, [isProvider]);

  const loadMore = useCallback(async () => {
    if (!hasMore || loadingMore || notificationsLoading) return;
    const last = notificationsRef.current[notificationsRef.current.length - 1];
    if (!last) return;
    const generation = loadGenerationRef.current;
    setLoadingMore(true);
    try {
      const role = isProvider ? 'provider' : 'client';
      const dbRows = await getMyNotifications(role, NOTIFICATION_PAGE_SIZE, {
        createdAt: last.timestamp,
        id: last.id,
      });
      if (generation !== loadGenerationRef.current) return;
      const known = new Set(notificationsRef.current.map(n => n.id));
      const page = dbRows.map(mapDbNotification).filter(n => !known.has(n.id));
      setNotifications(prev => [...prev, ...page]);
      setHasMore(dbRows.length === NOTIFICATION_PAGE_SIZE);
      const pageUnread = page.filter(n => !n.read).length;
      setOlderUnread(prev => Math.max(0, prev - pageUnread));
    } catch (error) {
      // Leave hasMore set so the next scroll to the bottom tries again.
      logger.error('Failed to load older notifications:', error);
    } finally {
      if (generation === loadGenerationRef.current) setLoadingMore(false);
    }
  }, [hasMore, loadingMore, notificationsLoading, isProvider]);

  // Reload and re-subscribe whenever the active role changes so the list
  // switches cleanly between provider and client notifications.
  useEffect(() => {
    // Never show the previous hat's private notifications while the new role
    // is loading. The lightweight loading state below gives immediate feedback
    // without a full-screen spinner.
    setNotifications([]);
    setHasMore(false);
    setLoadingMore(false);
    setOlderUnread(0);
    loadNotifications();
    Notifications.setBadgeCountAsync(0).catch(() => {});

    const role = isProvider ? 'provider' : 'client';
    if (!user?.id) return;
    return subscribeToNotificationChanges(
      user.id,
      (row) => {
        if (row.recipient_role === role) {
          // No cap: older pages you've scrolled to stay put, and the list is
          // only as long as you've chosen to scroll.
          setNotifications(prev =>
            prev.some(n => n.id === row.id) ? prev : [mapDbNotification(row), ...prev]);
        }
      },
      (row) => {
        if (row.recipient_role !== role) return;
        const updated = mapDbNotification(row);
        setNotifications(prev => prev.map(n => n.id === updated.id ? updated : n));
      },
    );
  }, [isProvider, loadNotifications, user?.id]);

  // Reset active filter tab whenever the user switches between provider/client mode
  useEffect(() => {
    setSelectedFilter('all');
  }, [activeMode]);

  useEffect(() => {
    if (!hasOtherHat) { setOtherHatUnread(0); return; }
    let cancelled = false;
    getUnreadNotificationCount(isProvider ? 'client' : 'provider')
      .then(count => { if (!cancelled) setOtherHatUnread(count); })
      .catch(() => { if (!cancelled) setOtherHatUnread(0); });
    return () => { cancelled = true; };
  }, [hasOtherHat, isProvider]);

  // ✅ Filter notifications based on selected filter
  const filteredNotifications = useMemo(() => {
    // `notifications` is already scoped to the active role by the DB query and
    // realtime filter (recipient_role), so no per-type mode stripping is needed.
    const modeFiltered = notifications;

    switch (selectedFilter) {
      case 'unread':
        return modeFiltered.filter(n => !n.read);
      case 'bookings':
        return modeFiltered.filter(n =>
          ['booking_pending', 'booking_confirmed', 'booking_reminder',
           'booking_cancelled', 'booking_declined',
           'booking_in_progress', 'no_show', 'provider_no_show', 'no_show_disputed', 'cancellation_settled', 'fee_charged', 'fee_disputed', 'fee_dispute_resolved', 'fee_payment_requested', 'fee_paid_by_client', 'fee_payment_lapsed', 'tip_received', 'payout_debt_recorded', 'payout_debt_recovered', 'refund_requested', 'refund_request_updated', 'payment_refunded', 'payment_success', 'payment_not_completed',
           'reschedule_request', 'reschedule_provider_response',
           'reschedule_confirmed', 'reschedule_declined', 'reschedule_expired',
           'cancel_window_closing',
           'rebooking_nudge', 'daily_recap'].includes(n.type)
        );
      case 'reviews':
        return modeFiltered.filter(n =>
          ['review_received', 'review_request'].includes(n.type)
        );
      case 'promotions':
        return modeFiltered.filter(n =>
          ['promotion', 'new_provider'].includes(n.type)
        );
      default:
        return modeFiltered;
    }
  }, [notifications, selectedFilter]);

  const dayHeadings = useMemo(() => notificationDayHeadings(filteredNotifications), [filteredNotifications]);

  // ✅ Mark single notification as read — optimistic, rolled back on failure
  const markAsRead = useCallback(async (notificationId: string) => {
    const before = notificationsRef.current.find(n => n.id === notificationId);
    if (!before || before.read) return;

    setNotifications(prev =>
      prev.map(n => n.id === notificationId ? { ...n, read: true } : n)
    );

    try {
      await markNotificationRead(notificationId);
    } catch (error) {
      if (!isMountedRef.current) {
        reportError(error, '[NotificationsScreen] mark read failed');
        return;
      }
      // Put the unread state back rather than leaving the row looking read
      // when the server still has it unread — the badge count would disagree
      // with the list on the next load.
      setNotifications(prev =>
        prev.map(n => n.id === notificationId ? { ...n, read: false } : n)
      );
      setActionError(
        toUserMessage(
          error,
          tr('shared.notifications.markReadFailed'),
          '[NotificationsScreen] mark read failed',
        ),
      );
    }
  }, []);

  // ✅ Mark all as read
  const markAllAsRead = useCallback(async () => {
    // Only the rows we actually flipped get rolled back, so anything that
    // arrives over realtime mid-request isn't clobbered by a stale snapshot.
    const flippedIds = notificationsRef.current.filter(n => !n.read).map(n => n.id);
    const olderBefore = olderUnread;
    if (flippedIds.length === 0 && olderBefore === 0) return;

    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    // The server marks every unread row, including pages not loaded yet.
    setOlderUnread(0);

    try {
      await markAllNotificationsRead(isProvider ? 'provider' : 'client');
    } catch (error) {
      if (!isMountedRef.current) {
        reportError(error, '[NotificationsScreen] mark all read failed');
        return;
      }
      const flipped = new Set(flippedIds);
      setNotifications(prev =>
        prev.map(n => flipped.has(n.id) ? { ...n, read: false } : n)
      );
      setOlderUnread(olderBefore);
      setActionError(
        toUserMessage(
          error,
          tr('shared.notifications.markAllReadFailed'),
          '[NotificationsScreen] mark all read failed',
        ),
      );
    }
  }, [olderUnread, isProvider]);

  // ✅ Delete notification (no confirmation for swipe)
  //
  // dbDeleteNotification goes through the delete_own_notification RPC, not a
  // raw .delete() — notifications has no client-side DELETE policy, so a plain
  // delete would match zero rows and resolve successfully, and this handler
  // would never learn the row is still there. The RPC is what makes a failure
  // here reportable at all.
  const deleteNotification = useCallback(async (notificationId: string) => {
    const index = notificationsRef.current.findIndex(n => n.id === notificationId);
    const removed = notificationsRef.current[index];
    if (index === -1 || !removed) return;

    setNotifications(prev => prev.filter(n => n.id !== notificationId));

    try {
      await dbDeleteNotification(notificationId);
    } catch (error) {
      if (!isMountedRef.current) {
        reportError(error, '[NotificationsScreen] delete failed');
        return;
      }
      // Restore at its original position so the list doesn't reshuffle.
      setNotifications(prev => {
        if (prev.some(n => n.id === notificationId)) return prev;
        const next = [...prev];
        next.splice(Math.min(index, next.length), 0, removed);
        return next;
      });
      setActionError(
        toUserMessage(
          error,
          tr('shared.notifications.deleteFailed'),
          '[NotificationsScreen] delete failed',
        ),
      );
    }
  }, []);

  // ✅ Show full message popup
  const showFullMessage = useCallback((notification: Notification) => {
    setSelectedNotification(notification);
    setShowMessagePopup(true);
    markAsRead(notification.id);
  }, [markAsRead]);

  const closeMessagePopup = useCallback(() => {
    setShowMessagePopup(false);
    setSelectedNotification(null);
  }, []);

  // Notifications, BookingDetail, ProviderIntakeForm, and ProviderInbox are all
  // registered independently in BOTH the ProviderHome (Calendar) stack and the
  // ProviderAccount (Profile Settings) stack. A bare goBack()+navigate() lands
  // wherever Notifications happened to be opened FROM — so opening Notifications
  // from Profile Settings and tapping a booking/reschedule notification pushed
  // BookingDetail onto the Profile Settings stack instead of Calendar, stranding
  // the provider there with no way back to the Profile Settings root screen.
  // Explicitly targeting the ProviderHome tab (like the background push-tap
  // handler already does) guarantees the destination stack regardless of where
  // Notifications was opened from.
  const navigateProviderHome = useCallback((screen: string, params?: Record<string, unknown>) => {
    dismissThenNavigate(() => navigateNested('ProviderHome', screen, params));
  }, [dismissThenNavigate]);

  // ✅ Handle notification action (View Booking, Reschedule, etc.)
  const handleNotificationAction = useCallback((notification: Notification) => {
    logger.log('[NotificationsScreen] handleNotificationAction called');
    logger.log('Notification type:', notification.type);
    logger.log('Booking ID:', notification.bookingId);

    // Close modal immediately so the user gets instant feedback
    setShowMessagePopup(false);
    setSelectedNotification(null);

    // A provider must never be deep-linked into a client-only screen. Routes like
    // ProviderProfile / Home / Bookings / ProviderChat don't exist in the provider
    // stack, so navigating to them bubbles up and mounts the CLIENT navigator —
    // leaving a provider staring at a client screen. For client-only notification
    // types, stay on the (provider) notifications list instead of leaking across.
    const CLIENT_ONLY_TYPES = new Set([
      'waitlist_slot_available',
      'new_provider',
      'promotion',
      'announcement',
      'birthday_greeting',
      'post_appt_check_in',
      'rebooking_nudge',
      'points_earned',
      'loyalty_stamp',
      'maintenance_due',
      'aftercare_available',
      'follow_request',
    ]);
    if (isProviderRef.current && CLIENT_ONLY_TYPES.has(notification.type)) {
      logger.log('[NotificationsScreen] Ignoring client-only notification in provider mode:', notification.type);
      return;
    }

    // Navigate based on notification type
    if (notification.type === 'booking_pending' ||
        notification.type === 'booking_confirmed' ||
        notification.type === 'booking_declined' ||
        notification.type === 'booking_in_progress' ||
        notification.type === 'no_show' ||
        notification.type === 'provider_no_show' ||
        notification.type === 'no_show_disputed' ||
        notification.type === 'cancellation_settled' ||
        notification.type === 'fee_charged' ||
        notification.type === 'fee_disputed' ||
        notification.type === 'fee_dispute_resolved' ||
        notification.type === 'fee_payment_requested' ||
        notification.type === 'fee_paid_by_client' ||
        notification.type === 'tip_received' ||
        notification.type === 'fee_payment_lapsed' ||
        notification.type === 'payout_debt_recorded' ||
        notification.type === 'payout_debt_recovered' ||
        notification.type === 'refund_requested' ||
        notification.type === 'refund_request_updated' ||
        notification.type === 'payment_refunded' ||
        notification.type === 'booking_reminder' ||
        notification.type === 'booking_cancelled' ||
        notification.type === 'payment_success' ||
        notification.type === 'review_request' ||
        notification.type === 'post_appt_check_in' ||
        notification.type === 'reschedule_request' ||
        notification.type === 'reschedule_provider_response' ||
        notification.type === 'reschedule_confirmed' ||
        notification.type === 'reschedule_declined' ||
        notification.type === 'reschedule_expired' ||
        notification.type === 'cancel_window_closing' ||
        notification.type === 'intake_form_received' ||
        notification.type === 'info_pack_received' ||
        notification.type === 'address_released' ||
        notification.type === 'address_release_reminder' ||
        notification.type === 'pending_booking_reminder' ||
        notification.type === 'rebooking_nudge' ||
        notification.type === 'daily_recap') {

      const openReschedule = notification.type === 'reschedule_request' ||
                            notification.type === 'reschedule_provider_response';
      // "Rate Now" has to land on the rating form. Without this it fell through
      // to the generic booking deep-link and opened BookingDetail, leaving the
      // client to go and find the rate control themselves — the button promised
      // an action the destination didn't offer.
      const openReview = REVIEW_PROMPT_TYPES.has(notification.type);

      defer(() => {
        if (isProviderRef.current) {
          // Provider: always land in the Calendar (ProviderHome) stack, not
          // wherever Notifications happened to be opened from.
          if (notification.type === 'daily_recap') {
            // The day's recap ("Today's Schedule") summarizes every booking
            // that day rather than pointing at one, so it never carries a
            // bookingId. It lands on today's calendar in list view — the same
            // list-shaped answer the recap itself gave.
            navigateProviderHome('ProviderHomeMain', { jumpToDate: dateToYMD(new Date()), viewMode: 'list' });
            logger.log('Provider — daily_recap, navigating to ProviderHome list view');
          } else if (notification.bookingId) {
            const bookingId = notification.bookingId;
            navigateProviderHome('BookingDetail', { bookingId, openReschedule: openReschedule || undefined, fromRescheduleRequest: openReschedule || undefined });
            logger.log('Provider — navigating to BookingDetail:', bookingId);
          } else {
            // No specific booking to open (shouldn't normally happen for
            // these types, but tapping the action button must never be a
            // silent no-op) — fall back to the Schedule screen.
            navigateProviderHome('ProviderSchedule');
            logger.log('Provider — no bookingId, falling back to ProviderSchedule');
          }
        } else {
          // Client: dismiss the sheet first, then navigate — replacing straight
          // from a modal-presented route to a card-presented one fights the
          // native dismiss/push transitions and hangs the screen.
          //
          // Explicitly through the Home tab, for the same reason the provider
          // side targets ProviderHome above: Notifications is registered in
          // EVERY tab's stack, so a replace() landed Bookings in whichever tab
          // Notifications happened to be opened from — open it from Cart and
          // the client's bookings appeared inside the Cart stack.
          const bookingsParams = notification.bookingId
            ? { openBookingId: notification.bookingId, openReschedule, openReview, highlightBookingId: notification.bookingId, openDirections: opensDirections(notification) }
            : {};
          logger.log('Client — navigating to Bookings:', bookingsParams);
          dismissThenNavigate(() => navigateNested('Home', 'Bookings', bookingsParams));
        }
      }, 300);
    } else if (notification.type === 'waitlist_slot_available') {
      // A held slot (waitlist_holds.sql) carries a real booking_id — send the
      // client straight to it so they can confirm/decline (BookingDetailScreen's
      // on_hold branch), same pattern as the other booking-linked types above.
      // Older-style waitlist notifications (or the provider's manual "Schedule
      // & Invite", which books outright rather than holding) have no booking_id
      // — fall back to the provider profile so there's still somewhere to go.
      if (notification.bookingId && notification.providerId) {
        // A slot held for the client (only a client's carries the hold): their ticket with its countdown opens on
        // the provider's page, where Confirm & pay sends it to the Cart.
        const bookingId = notification.bookingId;
        const providerId = notification.providerId;
        defer(() => {
          dismissThenNavigate(() =>
            navigateNested('Home', 'ProviderProfile', { providerId, source: 'notification', openWaitlistHoldId: bookingId })
          );
        }, 300);
      } else if (notification.bookingId) {
        const bookingId = notification.bookingId;
        defer(() => {
          dismissThenNavigate(() =>
            navigateNested('Home', 'Bookings', { openBookingId: bookingId, highlightBookingId: bookingId })
          );
        }, 300);
      } else if (notification.providerId) {
        const providerId = notification.providerId;
        defer(() => {
          dismissThenNavigate(() =>
            navigateNested('Home', 'ProviderProfile', { providerId, source: 'notification' })
          );
        }, 300);
      }
    } else if (notification.type === 'new_provider') {
      logger.log('Navigating to ProviderProfile');
      logger.log('Provider ID:', notification.providerId);

      if (!notification.providerId) {
        logger.error('No providerId found in notification');
        return;
      }
      const providerId = notification.providerId;

      defer(() => {
        logger.log('Navigation to ProviderProfile executed with ID:', providerId);
        dismissThenNavigate(() =>
          navigateNested('Home', 'ProviderProfile', { providerId, source: 'notification' })
        );
      }, 300);
    } else if (notification.type === 'promotion') {
      // A promotion has no specific destination — dismissing the sheet returns the
      // user to whatever they were on. (This previously logged "Navigating to Home"
      // but only ever called goBack(); it reached Home by coincidence of Home being
      // underneath, and warned when it wasn't.)
      logger.log('Promotion — dismissing notifications');
      defer(dismissOnly, 300);
    } else if (notification.type === 'announcement' ||
               notification.type === 'birthday_greeting') {
      // Provider broadcast (or an automated birthday message from them) —
      // open that provider's profile if we know them
      if (notification.providerId) {
        const providerId = notification.providerId;
        defer(() => {
          dismissThenNavigate(() =>
            navigateNested('Home', 'ProviderProfile', { providerId, source: 'notification' })
          );
        }, 300);
      } else {
        defer(dismissOnly, 300);
      }
    } else if (notification.type === 'intake_form_reminder' || notification.type === 'intake_form_completed') {
      // reminder → open the send-a-form flow; completed → open responses readonly
      const viewResponses = notification.type === 'intake_form_completed';
      if (!notification.bookingId) return;
      const bookingId = notification.bookingId;
      defer(async () => {
        const booking = await getBookingWithAddOnsById(bookingId);
        // Re-check liveness: the await means the sheet may already be dismissed.
        if (!booking || !isMountedRef.current) return;
        navigateProviderHome('ProviderIntakeForm', {
          bookingId,
          clientUserId: booking.user_id,
          serviceName: booking.service_name_snapshot,
          ...(viewResponses ? { formId: 'view' } : {}),
        });
        logger.log('Provider — navigating to ProviderIntakeForm:', bookingId);
      }, 300);
    } else if (notification.type === 'review_received') {
      // A review lands on the provider's own profile, where the Reviews card
      // actually lives — not on the booking it came from. The booking is not
      // what "View Review" is promising, and BookingDetail shows no review at
      // all. The profile is the ROOT of the MyServices tab, hence navigateTab.
      defer(() => {
        dismissThenNavigate(() => navigateTab('MyServices'));
      }, 300);
    } else if (notification.type === 'provider_message') {
      logger.log('Navigating to ProviderInbox (Messages)');
      defer(() => {
        navigateProviderHome('ProviderInbox', { initialFilter: 'unread' });
      }, 300);
    } else if (notification.type === 'new_message' || notification.type === 'address_not_sent') {
      // address_not_sent asks the client to message their provider, so it
      // opens the same chat.
      // Chat message — providers open the inbox section with unread messages; clients open
      // the chat with that provider (slug + name looked up from provider_id)
      if (isProviderRef.current) {
        defer(() => {
          navigateProviderHome('ProviderInbox', { initialFilter: 'unread' });
        }, 300);
      } else {
        if (!notification.providerId) return;
        const providerDbId = notification.providerId;
        defer(async () => {
          const prov = await getProviderBasicById(providerDbId);
          // This await gives the user ample time to dismiss the sheet themselves,
          // so re-check liveness before touching the navigator.
          if (!prov || !isMountedRef.current) return;
          dismissThenNavigate(() =>
            navigateNested('Home', 'ProviderChat', {
              providerId: prov.slug,
              providerDbId,
              providerName: prov.display_name,
            })
          );
        }, 300);
      }
    } else if (notification.type === 'points_earned' || notification.type === 'loyalty_stamp') {
      // Client-only reward. Lands on the Points screen (in the Profile tab's
      // stack), where the balance and rewards live — not on the booking the
      // award came from, which is why it's not treated as a booking deep-link.
      defer(() => {
        dismissThenNavigate(() => navigateNested('Profile', 'Points'));
      }, 300);
    } else if (notification.type === 'maintenance_due' || notification.type === 'aftercare_available') {
      // Beauty Maintenance. The notification is generic by design (nothing
      // health-adjacent on a lock screen), so the detail is the destination:
      // the Maintenance view, scrolled to the item when we know which one.
      // Client-only, guarded above via CLIENT_ONLY_TYPES.
      const focusItemId = notification.maintenanceItemId;
      defer(() => {
        dismissThenNavigate(() =>
          navigateNested('Profile', 'BeautyProfile', { openMaintenance: true, focusItemId }),
        );
      }, 300);
    } else if (notification.type === 'follow_request') {
      // Accept / Decline live in Your circle (Profile tab). Client-only,
      // guarded above via CLIENT_ONLY_TYPES.
      defer(() => {
        dismissThenNavigate(() => navigateNested('Profile', 'Circle'));
      }, 300);
    } else if (notification.type === 'payout_failed') {
      // Provider-only. The fix (Stripe account or bank details) lives on
      // Payments, not on the booking the payout was for.
      defer(() => {
        navigateProviderHome('Payments');
      }, 300);
    } else if (notification.scheduleAutoClosed) {
      // It closed by itself, so this goes where they can reopen it.
      defer(() => {
        dismissThenNavigate(() => navigateProviderHome('ProviderSchedule'));
      }, 300);
    } else if (notification.type === 'schedule_fully_booked') {
      // Provider-only. The certificate shows on their own profile, the root of
      // the MyServices tab, hence navigateTab.
      defer(() => {
        dismissThenNavigate(() => navigateTab('MyServices'));
      }, 300);
    } else if (notification.type === 'waitlist_joined') {
      // Provider-only. Their waitlist lives on the To Do tab of Bookings.
      defer(() => {
        navigateProviderHome('BookingHistory', { initialTab: 'todo' });
      }, 300);
    } else if (notification.type === 'provider_saved') {
      // The daily saves count. Both analytics screens show saves; a link-only
      // pro's lives on Home, a full provider's on the Profile tab.
      defer(() => {
        if (myBookingModeRef.current === 'external') {
          navigateProviderHome('LinkOnlyAnalytics');
        } else {
          dismissThenNavigate(() => navigateNested('Profile', 'Analytics'));
        }
      }, 300);
    }
  }, [navigateProviderHome, defer, dismissThenNavigate, dismissOnly]);

  // ✅ Format timestamp (relative time)
  const formatTimestamp = (timestamp: string) => {
    if (!timestamp) return '';
    const date = new Date(timestamp);
    if (isNaN(date.getTime())) return '';
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffInMinutes = Math.floor(diffMs / (1000 * 60));
    const diffInHours = Math.floor(diffMs / (1000 * 60 * 60));
    const diffInDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffInMinutes < 1) return t('common.time.justNow');
    if (diffInMinutes < 60) return t('common.time.minutesAgo', { count: diffInMinutes });
    if (diffInHours < 24) return t('common.time.hoursAgo', { count: diffInHours });
    if (diffInDays === 1) return t('common.date.yesterday');
    if (diffInDays < 7) return t('common.time.daysAgo', { count: diffInDays });
    return date.toLocaleDateString(localeForLanguage(), { day: 'numeric', month: 'short' });
  };

  // Loaded unread plus the ones further back, so this matches the bell.
  const unreadCount = notifications.filter(n => !n.read).length + olderUnread;

  // ✅ Refresh control
  const onRefresh = useCallback(async () => {
    // Pull-to-refresh asks for the latest, not the short read cache.
    forgetCachedReads();
    hapticLight();
    setRefreshing(true);
    await loadNotifications();
    setRefreshing(false);
  }, [loadNotifications]);

  if (notificationsLoading) {
    return (
      <ThemedBackground style={{ flex: 1 }}>
        <SafeAreaView style={styles.safeArea}>
          <View style={{ paddingTop: 16 }}>
            {[1, 2, 3, 4, 5, 6].map(k => (
              <SkeletonNotifRow key={k} isDarkMode={isDarkMode} />
            ))}
          </View>
        </SafeAreaView>
      </ThemedBackground>
    );
  }

  // ✅ Bell color logic based on notification type
  const getBellColor = (type: string) => {
    if (['booking_cancelled', 'booking_declined', 'no_show', 'provider_no_show', 'reschedule_declined'].includes(type)) return '#FF1744';
    // Amber, not the red the no-show itself uses: nothing was decided here.
    // The booking is untouched and the disagreement is open, which is
    // exactly what amber means everywhere else on this screen.
    if (type === 'no_show_disputed') return '#FF9500';
    // Money already settled by the provider's own policy — informational.
    if (type === 'cancellation_settled') return P.accentText;
    // A fee charged or disputed is money that needs the reader's attention;
    // an answered dispute is informational.
    if (type === 'fee_charged' || type === 'fee_disputed' || type === 'fee_payment_requested') return '#FF9500';
    if (type === 'fee_dispute_resolved' || type === 'fee_payment_lapsed') return P.accentText;
    if (type === 'fee_paid_by_client' || type === 'tip_received') return '#4CAF50';
    // Money owed needs attention; money taken towards it is a receipt.
    if (type === 'payout_debt_recorded') return '#FF9500';
    if (type === 'payout_debt_recovered') return P.accentText;
    // Amber: a request someone still has to act on or decide.
    if (type === 'refund_requested') return '#FF9500';
    if (type === 'refund_request_updated') return P.accentText;
    // Money coming back to the client: good news, same green as a payment.
    if (type === 'payment_refunded') return '#4CAF50';
    // A checkout that didn't book: nothing was taken, or it was all refunded.
    if (type === 'payment_not_completed') return '#FF9500';
    // Money that didn't reach the provider: they need to act.
    if (type === 'payout_failed') return '#FF9500';
    if (type === 'terms_updated' || type === 'welcome') return P.accentText;
    if (['booking_confirmed', 'payment_success', 'reschedule_confirmed', 'booking_in_progress', 'intake_form_completed', 'address_released'].includes(type)) return '#4CAF50';
    // Amber, not the red used by _declined/_cancelled: nothing was decided and
    // the booking itself is untouched, so red would read as "your appointment
    // is off" when the appointment is exactly as it was.
    if (['booking_pending', 'reschedule_request', 'reschedule_provider_response', 'reschedule_expired', 'cancel_window_closing', 'intake_form_reminder', 'intake_form_received', 'info_pack_received', 'pending_booking_reminder', 'booking_reminder', 'rebooking_nudge', 'daily_recap', 'schedule_fully_booked', 'waitlist_slot_available', 'waitlist_joined', 'address_release_reminder', 'address_not_sent'].includes(type)) return '#FF9500';
    if (['review_received', 'review_request'].includes(type)) return '#FFD700';
    if (['promotion', 'new_provider', 'provider_message', 'new_message', 'announcement', 'birthday_greeting', 'post_appt_check_in', 'maintenance_due', 'aftercare_available', 'provider_saved', 'follow_request'].includes(type)) return P.accentText;
    return '#FF9800';
  };

  // ✅ Get action button text based on notification type
  const getActionButtonText = (type: string) => {
    switch (type) {
      case 'booking_pending':
        return t('shared.notifications.action.viewBooking');
      // The reminder is a heads-up about one appointment; the button is how
      // the client gets to everything else about it.
      case 'booking_reminder':
        return t('shared.notifications.action.viewFullDetails');
      case 'daily_recap':
        return t('shared.notifications.action.viewSchedule');
      case 'booking_confirmed':
      case 'booking_in_progress':
      case 'rebooking_nudge':
        return t('shared.notifications.action.viewBooking');
      case 'booking_declined':
      case 'booking_cancelled':
        return isProvider ? t('shared.notifications.action.viewBooking') : t('shared.notifications.action.viewPastBookings');
      case 'no_show':
      case 'provider_no_show':
      case 'no_show_disputed':
      case 'cancellation_settled':
      case 'fee_charged':
      case 'fee_disputed':
      case 'fee_dispute_resolved':
      case 'fee_paid_by_client':
      case 'tip_received':
      case 'fee_payment_lapsed':
      case 'payout_debt_recorded':
      case 'payout_debt_recovered':
      case 'refund_requested':
      case 'refund_request_updated':
      case 'payment_refunded':
        return 'View Booking';
      case 'reschedule_declined':
      // The request is closed and the booking is unchanged, so the only useful
      // destination is the booking itself — not "Reschedule Now", which would
      // point at a flow the provider's notice window may now refuse.
      case 'reschedule_expired':
        return t('shared.notifications.action.viewBooking');
      // The point of this one is that cancelling is still possible, but not
      // for much longer — the booking is where that decision gets made.
      case 'cancel_window_closing':
        return t('shared.notifications.action.viewBooking');
      case 'pending_booking_reminder':
        return t('shared.notifications.action.respondNow');
      case 'payment_success':
        return t('shared.notifications.action.viewBooking');
      case 'fee_payment_requested':
        return t('shared.notifications.action.payFee');
      case 'reschedule_request':
      case 'reschedule_provider_response':
        return t('shared.notifications.action.rescheduleNow');
      case 'reschedule_confirmed':
        return t('shared.notifications.action.viewBooking');
      case 'new_provider':
        return t('shared.notifications.action.viewProvider');
      case 'promotion':
        return t('shared.notifications.action.shopNow');
      case 'review_request':
        return t('shared.notifications.action.rateNow');
      case 'review_received':
        return t('shared.notifications.action.viewReview');
      case 'intake_form_reminder':
        return t('shared.notifications.action.sendForm');
      case 'intake_form_received':
        return t('shared.notifications.action.fillInForm');
      case 'intake_form_completed':
        return t('shared.notifications.action.viewResponses');
      case 'info_pack_received':
        return t('shared.notifications.action.readInfo');
      case 'announcement':
      case 'birthday_greeting':
        return 'View Provider';
      case 'post_appt_check_in':
        return 'Rate Visit';
      case 'provider_message':
        return t('shared.notifications.action.openInbox');
      case 'new_message':
        return t('shared.notifications.action.openChat');
      case 'address_released':
        return t('shared.notifications.action.viewAddress');
      // The booking is where "Send address to client" is.
      case 'address_release_reminder':
        return t('shared.notifications.action.viewBooking');
      // Asks the client to message their provider for the address.
      case 'address_not_sent':
        return t('shared.notifications.action.openChat');
      case 'schedule_fully_booked':
        return 'View Certificate';
      case 'payout_failed':
        return 'Open Payments';
      case 'provider_saved':
        return 'View Analytics';
      case 'waitlist_joined':
        return 'View Waitlist';
      case 'points_earned':
      case 'loyalty_stamp':
        return t('shared.notifications.action.viewPoints');
      case 'maintenance_due':
        return t('shared.notifications.action.viewMaintenance');
      case 'aftercare_available':
        return 'Read Aftercare';
      case 'follow_request':
        return 'See Request';
      default:
        return t('shared.notifications.action.view');
    }
  };

  // A shorter fully booked run has no certificate to view, only the profile.
  const actionLabelFor = (item: Notification) =>
    item.type === 'schedule_fully_booked' && !item.certificate
      ? 'Open My Profile'
      // Answered already: nothing to accept, but Your circle is still the place.
      : item.type === 'follow_request' && !item.actionable
        ? 'Open Your Circle'
        : getActionButtonText(item.type);

  // Warm shadow on an unread row; read rows have none.
  const liftedShadow = {
    shadowColor: isDarkMode ? '#000000' : isProvider ? '#26201E' : '#3F1E36',
    shadowOpacity: isDarkMode ? 0.4 : 0.14,
  };
  // The provider dark sub fails contrast on small text, so it uses accentText there.
  const quietText = isDarkMode && isProvider ? P.accentText : P.sub;

  // ✅ Render swipe-to-delete action — Apple Mail-style: a round red "bubble"
  // pinned to the trailing edge (Swipeable already positions this container
  // as the row is dragged, so no extra translateX here) that pops in with a
  // spring overshoot as it crosses the reveal threshold, rather than a flat
  // rectangular bar.
  // ✅ Render individual notification card
  const renderNotification = ({ item }: { item: Notification }) => {
    const heading = dayHeadings.get(item.id);
    const amount = notificationAmount(item.type, item.title, item.message);
    const showInlineAction = opensSomewhere(item, isProvider) && (
      INLINE_ACTION_TYPES.has(item.type)
      || (isProvider && PROVIDER_INLINE_BOOKING_ACTION_TYPES.has(item.type))
    );
    return (
      <>
        {!!heading && (
          <View style={styles.dayHeading}>
            <Text style={[styles.dayHeadingText, { color: quietText }]}>{heading}</Text>
            <View style={[styles.dayHeadingRule, { backgroundColor: P.sep }]} />
          </View>
        )}
        <Swipeable
          ref={(ref) => {
            if (ref) rowSwipeablesRef.current.set(item.id, ref);
            else rowSwipeablesRef.current.delete(item.id);
          }}
          renderRightActions={(progress) => (
            <DeleteSwipeAction
              progress={progress}
              notificationId={item.id}
              onDelete={deleteNotification}
            />
          )}
          overshootRight={false}
          onSwipeableWillOpen={() => {
            if (openRowIdRef.current && openRowIdRef.current !== item.id) {
              rowSwipeablesRef.current.get(openRowIdRef.current)?.close();
            }
            openRowIdRef.current = item.id;
          }}
          onSwipeableClose={() => {
            if (openRowIdRef.current === item.id) openRowIdRef.current = null;
          }}
        >
          {/* The side and bottom padding sit inside Swipeable because it clips
              to its own bounds, which would cut off the unread row's shadow. */}
          <GestureTouchableOpacity
            activeOpacity={0.8}
            onPress={() => { hapticLight(); showFullMessage(item); }}
            style={styles.notificationItem}
          >
            <View
              style={[
                styles.notificationCard,
                item.read
                  ? { backgroundColor: P.surface, borderColor: 'transparent' }
                  : [styles.notificationLifted, liftedShadow, { backgroundColor: P.card, borderColor: P.border }],
              ]}
            >
              {item.certificate ? (
                <View style={[styles.seal, { borderColor: P.accentText }]}>
                  <View style={[styles.sealInner, { borderColor: P.accentText }]} />
                  <Ionicons name="star-outline" size={22} color={P.accentText} />
                </View>
              ) : (
                <View style={[
                  styles.iconContainer,
                  { backgroundColor: `${getBellColor(item.type)}${item.read ? '0D' : '15'}` },
                  item.read && styles.iconSettled,
                ]}>
                  <BellIcon size={20} color={getBellColor(item.type)} />
                </View>
              )}

              <View style={styles.notificationContent}>
                <View style={styles.notificationTitleRow}>
                  {item.certificate ? (
                    <Text style={[styles.certificateTitle, { color: P.text }]}>{item.title}</Text>
                  ) : (
                    <Text style={[
                      textStyles.button,
                      styles.notificationTitle,
                      styles.notificationTitleBold,
                      { color: item.read ? quietText : P.text },
                      !item.read && styles.unreadTitle
                    ]} numberOfLines={1}>
                      {item.title}
                    </Text>
                  )}
                  {!item.read && <View style={[styles.unreadDot, { backgroundColor: P.accent }]} />}
                </View>

                <Text style={[textStyles.body, styles.notificationMessage, { color: quietText }]} numberOfLines={2}>
                  {item.message}
                </Text>

                <View style={styles.notificationFooter}>
                  <Text style={[textStyles.caption, styles.notificationTime, { color: quietText }]}>
                    {formatTimestamp(item.timestamp)}
                  </Text>

                  {/* Provider booking requests and cancellations have a direct
                      destination, so surface the action in the row. The client
                      keeps its existing reminder/request treatment. */}
                  {showInlineAction ? (
                    <TouchableOpacity
                      style={[styles.inlineActionButton, { backgroundColor: P.accent, borderColor: P.accent }]}
                      onPress={() => {
                        hapticMedium();
                        markAsRead(item.id);
                        handleNotificationAction(item);
                      }}
                      activeOpacity={0.8}
                    >
                      <Text style={[styles.inlineActionText, { color: P.onAccent }]}>{actionLabelFor(item)}</Text>
                    </TouchableOpacity>
                  ) : amount ? (
                    <Text style={[styles.rowAmount, { color: P.accentText }]}>{amount}</Text>
                  ) : item.type === 'tip_received' ? (
                    <Text style={[styles.viewTip, { color: P.accentText }]}>{t('shared.notifications.viewTip')}</Text>
                  ) : null}
                </View>
              </View>
            </View>
          </GestureTouchableOpacity>
        </Swipeable>
      </>
    );
  };

  return (
    <ThemedBackground>
      <SafeAreaView style={styles.safeArea}>
        <FocusAwareStatusBar barStyle={theme.statusBar} />

        {/* Pull-down indicator bar */}
        <View style={styles.pullBarContainer}>
          <View style={[styles.pullBar, { backgroundColor: P.border }]} />
        </View>

        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerCenter}>
            <Text
              style={[styles.headerTitle, { color: P.text }]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.75}
            >
              {isProvider ? t('shared.notifications.title.business') : t('shared.notifications.title.client')}
            </Text>
            {unreadCount > 0 && (
              <View style={[styles.unreadBadge, { backgroundColor: P.accent }]}>
                <Text style={[styles.unreadBadgeText, { color: P.onAccent }]}>{unreadCount}</Text>
              </View>
            )}
          </View>

          {unreadCount > 0 && (
            <TouchableOpacity
              style={[styles.markAllButton, { backgroundColor: P.accentDim, borderColor: P.border }]}
              onPress={() => { hapticMedium(); markAllAsRead(); }}
              activeOpacity={0.7}
            >
              <Text style={[styles.markAllText, { color: P.accentText }]}>{t('shared.notifications.markAllRead')}</Text>
            </TouchableOpacity>
          )}
        </View>

        {/* ✅ Filter Tabs */}
        <View style={styles.filterContainer}>
          <SlidingTabs
            tabs={(isProvider && myBookingMode === 'external'
              // Link-only: no CERVICED bookings and no reviews, so those two
              // tabs would always be empty.
              ? [
                  { key: 'all', label: t('common.all') },
                  { key: 'unread', label: t('shared.notifications.filter.unread'), count: unreadCount },
                ]
              : isProvider
              ? [
                  { key: 'all', label: t('shared.notifications.filter.all') },
                  { key: 'unread', label: t('shared.notifications.filter.unread'), count: unreadCount },
                  { key: 'bookings', label: t('shared.notifications.filter.bookings') },
                  { key: 'reviews', label: t('shared.notifications.filter.reviews') },
                ]
              : [
                  { key: 'all', label: t('shared.notifications.filter.all') },
                  { key: 'unread', label: t('shared.notifications.filter.unread'), count: unreadCount },
                  { key: 'bookings', label: t('shared.notifications.filter.bookings') },
                  { key: 'promotions', label: t('shared.notifications.filter.offers') },
                ]
            )}
            activeKey={selectedFilter}
            onPress={(key: string) => { hapticSelection(); setSelectedFilter(key); }}
            accentColor={P.accent}
            inactiveTextColor={P.sub}
            activeTextColor={P.onAccent}
          />
        </View>

        {/* Error Banner */}
        {loadError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{loadError}</Text>
            <TouchableOpacity onPress={() => { hapticLight(); loadNotifications(); }}>
              <Text style={styles.errorRetryText}>{t('common.retry')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* A mark-read/delete that didn't take. The row has already been put
            back by the handler, so this explains why it reappeared. */}
        {actionError && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>{actionError}</Text>
            <TouchableOpacity onPress={() => { hapticLight(); setActionError(null); }}>
              <Text style={styles.errorRetryText}>{t('shared.notifications.dismiss')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* ✅ Notifications List */}
        <FlatList
          data={filteredNotifications}
          renderItem={renderNotification}
          keyExtractor={item => item.id}
          refreshControl={
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={onRefresh}
              tintColor={P.accent}
              colors={[P.accent]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <View style={[styles.emptyStateBlur, { borderColor: P.border, backgroundColor: P.accentDim }]}>
                {notificationsLoading ? (
                  <>
                    <BellIcon size={48} color={P.sub} />
                    <Text style={[textStyles.body, styles.emptyStateText, { color: P.sub }]}>{t('shared.notifications.loading')}</Text>
                  </>
                ) : <>
                <BellIcon size={64} color={P.sub} />
                <Text style={[textStyles.h3, styles.emptyStateTitle, { color: P.text }]}>
                  {isProvider ? t('shared.notifications.empty.titleBusiness') : t('shared.notifications.empty.titleBeauty')}
                </Text>
                <Text style={[textStyles.body, styles.emptyStateText, { color: P.sub }]}>
                  {selectedFilter !== 'all'
                    ? t(EMPTY_FILTER_KEYS[selectedFilter] ?? 'shared.notifications.empty.filter.generic')
                    : otherHatUnread > 0
                      // Point at the other hat rather than letting an empty list
                      // read as "nothing happened" when items are waiting there.
                      ? (isProvider
                        ? t('shared.notifications.empty.otherHatClient', { count: otherHatUnread })
                        : t('shared.notifications.empty.otherHatProvider', { count: otherHatUnread }))
                      : t('shared.notifications.empty.caughtUp')}
                </Text>
                </>}
              </View>
            </View>
          }
          onEndReached={loadMore}
          onEndReachedThreshold={0.5}
          ListFooterComponent={
            loadingMore ? <ActivityIndicator style={styles.loadMoreSpinner} color={P.accent} /> : undefined
          }
          contentContainerStyle={styles.notificationsContent}
        />

        {/* ✅ Full Message Popup Modal */}
        <Modal
          visible={showMessagePopup}
          transparent statusBarTranslucent navigationBarTranslucent={true}
          animationType="fade"
          onRequestClose={closeMessagePopup}
        >
          <TouchableOpacity
            style={styles.modalOverlay}
            activeOpacity={1}
            onPress={() => { hapticLight(); closeMessagePopup(); }}
          >
            <View style={styles.modalContainer}>
              <TouchableOpacity activeOpacity={1} onPress={() => {}}>
                {selectedNotification?.certificate ? (
                  // A whole month fully booked: the certificate's framed look.
                  <View style={[styles.certificatePopup, { backgroundColor: P.card, borderColor: P.border }]}>
                    <View style={[styles.certificateFrame, { borderColor: P.accent }]}>
                      <View style={[styles.seal, styles.certificateSeal, { borderColor: P.accentText }]}>
                        <View style={[styles.sealInner, { borderColor: P.accentText }]} />
                        <Ionicons name="star-outline" size={24} color={P.accentText} />
                      </View>
                      <Text style={[styles.popupKicker, { color: quietText }]}>
                        {notificationKindLabel(selectedNotification.type)}
                      </Text>
                      <Text style={[styles.certificatePopupTitle, { color: P.text }]}>{selectedNotification.title}</Text>
                      <View style={[styles.certificateRule, { backgroundColor: P.accent }]} />
                      <Text style={[textStyles.body, styles.certificateMessage, { color: quietText }]}>
                        {selectedNotification.message}
                      </Text>
                      {opensSomewhere(selectedNotification, isProvider) && (
                        <TouchableOpacity
                          style={[styles.popupActionButton, { backgroundColor: P.accent }]}
                          onPress={() => { hapticMedium(); handleNotificationAction(selectedNotification); }}
                          activeOpacity={0.8}
                        >
                          <Text style={[textStyles.button, styles.popupActionText, { color: P.onAccent }]}>
                            {actionLabelFor(selectedNotification)}
                          </Text>
                        </TouchableOpacity>
                      )}
                    </View>
                    <TouchableOpacity
                      style={[styles.closeButton, styles.certificateClose, { backgroundColor: P.surface }]}
                      onPress={() => { hapticLight(); closeMessagePopup(); }}
                      activeOpacity={0.7}
                    >
                      <Text style={[styles.closeButtonText, { color: P.text }]}>×</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={[styles.messagePopup, { backgroundColor: P.card, borderColor: P.border }]}>
                    {selectedNotification && (() => {
                      const amount = notificationAmount(selectedNotification.type, selectedNotification.title, selectedNotification.message);
                      return (
                        <>
                          {/* Accent Rail — the one saturated colour on the card,
                              keyed to the notification type (green/amber/gold/…). */}
                          <View style={[styles.popupAccentRail, { backgroundColor: getBellColor(selectedNotification.type) }]} />

                          <View style={styles.popupHeader}>
                            <View style={styles.popupHeaderLeft}>
                              <View style={[styles.popupIconContainer, { backgroundColor: `${getBellColor(selectedNotification.type)}20` }]}>
                                <BellIcon size={22} color={getBellColor(selectedNotification.type)} />
                              </View>
                              <Text style={[styles.popupKicker, { color: quietText }]} numberOfLines={1}>
                                {notificationKindLabel(selectedNotification.type)}
                              </Text>
                            </View>

                            <TouchableOpacity
                              style={[styles.closeButton, { backgroundColor: P.surface }]}
                              onPress={() => { hapticLight(); closeMessagePopup(); }}
                              activeOpacity={0.7}
                            >
                              <Text style={[styles.closeButtonText, { color: P.text }]}>×</Text>
                            </TouchableOpacity>
                          </View>

                          {!!amount && (
                            <Text style={[styles.popupAmount, { color: P.accentText }]}>{amount}</Text>
                          )}

                          <Text style={[textStyles.h3, styles.popupTitle, { color: P.text }]}>
                            {selectedNotification.title}
                          </Text>

                          <ScrollView style={styles.popupMessageScroll}>
                            <Text style={[textStyles.body, styles.popupMessage, { color: quietText }]}>
                              {selectedNotification.message}
                            </Text>
                          </ScrollView>

                          <View style={styles.popupFooter}>
                            <Text style={[textStyles.caption, styles.popupTime, { color: quietText }]}>
                              {formatTimestamp(selectedNotification.timestamp)}
                            </Text>

                            {opensSomewhere(selectedNotification, isProvider) && (
                              <TouchableOpacity
                                style={[
                                  styles.popupActionButton,
                                  // Colour-outlined rather than solid-filled — quieter,
                                  // so the rail stays the loudest use of the type colour.
                                  { backgroundColor: 'transparent', borderWidth: 1.5, borderColor: getBellColor(selectedNotification.type) },
                                ]}
                                onPress={() => { hapticMedium(); handleNotificationAction(selectedNotification); }}
                                activeOpacity={0.8}
                              >
                                <Text style={[textStyles.button, styles.popupActionText, { color: getBellColor(selectedNotification.type) }]}>
                                  {actionLabelFor(selectedNotification)}
                                </Text>
                              </TouchableOpacity>
                            )}
                          </View>
                        </>
                      );
                    })()}
                  </View>
                )}
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>
      </SafeAreaView>
    </ThemedBackground>
  );
}

// ✅ COMPLETE STYLES WITH GLASSMORPHISM
const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  pullBarContainer: {
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 4,
  },
  pullBar: {
    width: 36,
    height: 5,
    borderRadius: 2.5,
    backgroundColor: 'rgba(126,102,103,0.2)',
  },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center' },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.lg,
    paddingBottom: spacing.lg,
    minHeight: 60,
  },
  headerCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-start',
    gap: 8,
    flex: 1,
    minWidth: 0,
    marginLeft: 14,
    marginTop: 0,
  },
  headerTitle: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: fonts.title.large,
    fontWeight: 'bold',
    letterSpacing: 1,
    flexShrink: 1,
  },
  unreadBadge: {
    // More rounded badge (pill shape)
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: spacing.sm,
    flexShrink: 0,
  },
  unreadBadgeText: {
    fontSize: fonts.body.small,
    fontWeight: 'bold',
    fontFamily: 'BakbakOne-Regular',
  },
  markAllButton: {
    marginLeft: spacing.md,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    flexShrink: 0,
  },
  markAllText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.3,
  },

  // Filter Tabs
  filterContainer: { paddingHorizontal: spacing.lg, marginBottom: spacing.lg },

  // Notifications List
  notificationsContent: { paddingBottom: spacing.xxl },
  dayHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: spacing.lg + 6,
    paddingTop: 6,
    paddingBottom: 6,
  },
  dayHeadingText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 10.5,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
  },
  dayHeadingRule: { flex: 1, height: StyleSheet.hairlineWidth },
  notificationItem: { paddingHorizontal: spacing.lg, paddingTop: 4, paddingBottom: 12 },
  notificationCard: {
    flexDirection: 'row',
    gap: 12,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
  },
  notificationLifted: {
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
    elevation: 2,
  },
  iconContainer: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 18,
  },
  iconSettled: { opacity: 0.7 },
  seal: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sealInner: {
    position: 'absolute',
    top: 3,
    left: 3,
    right: 3,
    bottom: 3,
    borderRadius: 18,
    borderWidth: 1,
    opacity: 0.45,
  },
  notificationContent: { flex: 1, minWidth: 0 },
  notificationTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 4,
  },
  notificationTitle: { flex: 1 },
  certificateTitle: { flex: 1, fontFamily: 'Prata-Regular', fontSize: 17, lineHeight: 22 },
  unreadTitle: { fontWeight: 'bold' },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  notificationMessage: {
    lineHeight: 16,
    marginBottom: 8
  },
  notificationFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    minHeight: 26,
  },
  notificationTime: {},
  inlineActionButton: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  inlineActionText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.3,
  },
  rowAmount: { fontFamily: 'BakbakOne-Regular', fontSize: 16, letterSpacing: 0.3 },
  viewTip: { fontFamily: 'BakbakOne-Regular', fontSize: 11, letterSpacing: 0.4 },

  // Popup Modal
  modalOverlay: { 
    flex: 1, 
    backgroundColor: 'rgba(0,0,0,0.5)', 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  modalContainer: { width: '94%', maxWidth: 460, maxHeight: '80%' },
  messagePopup: {
    borderRadius: 24,
    paddingLeft: 28, // clear the accent rail on the left edge
    paddingRight: 22,
    paddingVertical: 20,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  // Accent Rail — type-coloured stripe flush to the card's left edge. It's a
  // plain square bar that deliberately overshoots the top and bottom edges;
  // the card's overflow:hidden + borderRadius clip it into a clean rounded
  // corner, filling the strip's ends completely rather than leaving a white
  // sliver where a straight bar (or a taper) meets the curve.
  popupAccentRail: {
    position: 'absolute',
    left: 0,
    top: -40,
    bottom: -40,
    width: 6,
  },
  popupHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  popupHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0, marginRight: 12 },
  popupIconContainer: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 20,
  },
  popupKicker: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 10.5,
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    flexShrink: 1,
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeButtonText: { fontSize: 24, fontWeight: 'bold' },
  popupAmount: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 38,
    lineHeight: 42,
    letterSpacing: 0.5,
    marginTop: 18,
  },
  popupTitle: {
    marginTop: 10,
    marginBottom: 6,
    textAlign: 'left',
    fontFamily: 'BakbakOne-Regular',
    // A touch smaller than the shared h3 (24) — local to this popup.
    fontSize: 18,
    lineHeight: 24,
  },
  popupMessageScroll: {
    maxHeight: 200,
    marginBottom: 18,
  },
  popupMessage: {
    lineHeight: 22,
    textAlign: 'left'
  },
  popupFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  popupTime: { flexShrink: 1 },
  popupActionButton: {
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 100,
  },
  popupActionText: { 
    letterSpacing: 0.5,
    fontFamily: 'BakbakOne-Regular',
    fontSize: 12,
  },
  certificatePopup: {
    borderRadius: 24,
    padding: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  certificateFrame: {
    borderWidth: 3,
    borderRadius: 14,
    paddingTop: 30,
    paddingHorizontal: 16,
    paddingBottom: 18,
    alignItems: 'center',
  },
  certificateSeal: { width: 50, height: 50, borderRadius: 25, marginBottom: 12 },
  certificatePopupTitle: {
    fontFamily: 'Prata-Regular',
    fontSize: 28,
    lineHeight: 34,
    textAlign: 'center',
    marginTop: 8,
    marginBottom: 10,
  },
  certificateRule: { width: 36, height: 2, borderRadius: 2, marginBottom: 12 },
  certificateMessage: { lineHeight: 21, textAlign: 'center', marginBottom: 16 },
  certificateClose: { position: 'absolute', top: 24, right: 24 },

  // Empty State
  emptyState: { marginTop: 100, paddingHorizontal: spacing.lg + 20 },
  loadMoreSpinner: { paddingVertical: spacing.lg },
  emptyStateBlur: {
    padding: 40,
    borderRadius: 25,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
  },
  emptyStateTitle: {
    marginTop: 20,
    marginBottom: 10,
    fontFamily: 'BakbakOne-Regular',
  },
  emptyStateText: {
    textAlign: 'center',
    lineHeight: 20
  },

  // Swipe to delete styles
  deleteAction: {
    justifyContent: 'center',
    alignItems: 'center',
    width: 74,
    marginTop: 4,
    marginBottom: 12,
  },
  deleteBubble: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: '#FF3B30',
    justifyContent: 'center',
    alignItems: 'center',
  },

  // Bold notification title
  notificationTitleBold: {
    fontWeight: 'bold',
    fontFamily: 'BakbakOne-Regular',
  },

  // Error banner
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(244, 67, 54, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(244, 67, 54, 0.3)',
    borderRadius: 12,
    marginHorizontal: 20,
    marginBottom: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  errorBannerText: {
    color: '#D32F2F',
    fontSize: 13,
    fontWeight: '500',
    flex: 1,
  },
  errorRetryText: {
    color: '#D32F2F',
    fontSize: 13,
    fontWeight: 'bold',
    marginLeft: 12,
  },
});
