/**
 * Handles push notification taps from background and killed states.
 * Called from RootNavigation — outside any screen context — so it uses
 * navigationRef directly instead of React Navigation's useNavigation hook.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { navigationRef } from '../navigation/navigationRef';
import { navigateNested, navigateTab } from '../navigation/rootNavigate';
import { requestMode } from '../navigation/modeController';
import { STORAGE_KEYS } from '../utils/storageKeys';
import { markNotificationRead, getProviderBasicById } from './databaseService';
import { logger } from '../utils/logger';
import { REVIEW_PROMPT_TYPES } from '../features/notifications/notificationPresentation';
import { opensDirections } from '../features/notifications/dayOfDirections';

export interface NotificationTapData {
  type?: string;
  booking_id?: string;
  /** Present since the push payload started carrying it — without it, every
   *  notification whose destination is a PROVIDER rather than a booking (chat,
   *  provider profiles, provider broadcasts) could only ever dump the user on
   *  the notifications list. */
  provider_id?: string;
  notification_id?: string;
  [key: string]: unknown;
}

// Types that always link to a booking detail
const BOOKING_TYPES = new Set([
  'booking_pending',
  'booking_confirmed',
  'booking_declined',
  'booking_in_progress',
  'no_show',
  'provider_no_show',
  'no_show_disputed',
  'cancellation_settled',
  'fee_charged',
  'fee_disputed',
  'fee_dispute_resolved',
  'fee_payment_requested',
  'fee_paid_by_client',
  // A client tipped after the appointment: opens that booking, where the
  // provider sees the tip and when it's paid out.
  'tip_received',
  'fee_payment_lapsed',
  'payout_debt_recorded',
  'payout_debt_recovered',
  'refund_requested',
  'refund_request_updated',
  // Any refund the client got back, whoever issued it: opens that booking.
  'payment_refunded',
  'booking_reminder',
  'booking_cancelled',
  'payment_success',
  'review_request',
  // The provider's automated "how are you getting on?" the day after. Opens
  // that appointment with the review form ready (BookingsScreen skips the
  // form if it's already been reviewed), which is something the client can
  // actually do from here — the provider's profile wasn't.
  'post_appt_check_in',
  'reschedule_request',
  'reschedule_response',
  'reschedule_provider_response',
  'reschedule_confirmed',
  'reschedule_declined',
  // Deep-links to the booking, NOT into the reschedule flow: the request this
  // refers to is already closed, so openReschedule below deliberately excludes
  // it. The booking itself is unchanged and is what the reader needs to see.
  'reschedule_expired',
  // The useful destination is the booking, where Cancel lives — NOT the
  // reschedule flow, which is exactly what has gone unanswered.
  'cancel_window_closing',
  'pending_booking_reminder',
  'intake_form_received',
  'info_pack_received',
  'address_released',
  // A provider on Manual release hasn't sent their address yet:
  // the booking is where "Send address to client" is.
  'address_release_reminder',
  // Carries the hold's booking_id when a slot is held for the client. Bookings
  // shows a held slot at the top, or "this slot has gone" if the hold has
  // ended since (20261113210000). Notices with no booking are routed above.
  'waitlist_slot_available',
]);

export async function handleNotificationTap(data: NotificationTapData): Promise<void> {
  if (!navigationRef.isReady()) return;

  const { type, booking_id, provider_id, notification_id } = data;

  // Opening a notification is what "reading" it means — the in-app list already
  // marks on tap, but a push tap deep-links straight past that list, so these
  // stayed unread forever and the badge count kept counting them. Fire and
  // forget: a failed write must never block or delay the navigation below.
  if (notification_id) {
    markNotificationRead(notification_id).catch(err =>
      logger.warn('[NotificationTap] Failed to mark notification read:', err),
    );
  }

  const savedMode = await AsyncStorage.getItem(STORAGE_KEYS.ACTIVE_MODE).catch(() => null);
  // Route by who the notification is FOR (recipient_role from the push payload),
  // not by whichever hat the app happens to be in. Fall back to the saved mode
  // only when the notification didn't carry a role.
  const role = typeof data['recipient_role'] === 'string' ? data['recipient_role'] : null;
  let isProvider = role ? role === 'provider' : savedMode === 'provider';

  // If the notification is for the OTHER hat, switch into it first so the correct
  // navigator stack is mounted before we deep-link. requestMode → applyMode owns
  // persisting STORAGE_KEYS.ACTIVE_MODE itself (after verifying the account
  // actually holds that hat) — don't also write it here, or an unvalidated value
  // could briefly sit in storage ahead of applyMode's ownership check.
  //
  // Awaiting requestMode() (rather than a fixed sleep) is load-bearing: the
  // hat swap re-renders RootNavigation's MainTabsComponent (ProviderTabNavigation
  // vs ClientTabNavigation) on React's own schedule. A flat timeout that's too
  // short lets navigateNested() below fire while the PREVIOUS hat's navigator
  // is still mounted, so the deep-link lands in the wrong stack — the symptom
  // being the previous hat's screen reappearing on back-navigation instead of
  // staying inside the hat the notification was actually for.
  //
  // requestMode() resolves with whichever mode actually landed, which can
  // differ from targetMode if an overlapping request (another notification
  // tap, or the user's own manual switchMode() toggle) won the race — always
  // re-derive isProvider from the LANDED mode rather than trusting the
  // request, or this deep-link can fire against a navigator that doesn't
  // match the mode this notification was for.
  if (isProvider !== (savedMode === 'provider')) {
    const targetMode = isProvider ? 'provider' : 'client';
    const landed = await requestMode(targetMode);
    isProvider = landed === 'provider';
  }

  // The two hats are different navigators, so the tab hosting the shared
  // screens (Notifications, booking detail) differs between them.
  const homeTab = isProvider ? 'ProviderHome' : 'Home';
  const openNotifications = () => navigateNested(homeTab, 'Notifications');

  if (!type) {
    openNotifications();
    return;
  }

  // ── Waitlist notices with no booking ─────────────────────────────────────────
  // "Your held slot has gone" and "Taken off a waitlist" (client), "X didn't
  // take…" and "Waitlist exhausted" (provider): the hold row is deleted when it
  // ends, so there's no booking to open. Each side's waitlist is where the
  // next step is: Rejoin in Bookings, or offer the slot from the to-do list.
  // A client joined the provider's waitlist: it's on their To Do tab.
  if (type === 'waitlist_joined') {
    if (isProvider) navigateNested('ProviderHome', 'BookingHistory', { initialTab: 'todo' });
    else openNotifications();
    return;
  }

  // A slot held for the client: their ticket with its countdown opens on the
  // provider's page, where Confirm & pay sends it to the Cart.
  if (type === 'waitlist_slot_available' && booking_id && !isProvider && provider_id) {
    navigateNested('Home', 'ProviderProfile', { providerId: provider_id, source: 'notification', openWaitlistHoldId: booking_id });
    return;
  }

  if (type === 'waitlist_slot_available' && !booking_id) {
    if (isProvider) navigateNested('ProviderHome', 'BookingHistory', { initialTab: 'todo' });
    else navigateNested('Home', 'Bookings', {});
    return;
  }

  // ── Booking-related types ───────────────────────────────────────────────────
  if (BOOKING_TYPES.has(type)) {
    const openReschedule =
      type === 'reschedule_request' || type === 'reschedule_provider_response';

    if (!booking_id) {
      openNotifications();
      return;
    }

    if (isProvider) {
      navigateNested('ProviderHome', 'BookingDetail', {
        bookingId: booking_id,
        openReschedule: openReschedule || undefined,
      });
    } else {
      // Client: open the bookings list with the booking pre-opened. Explicitly
      // through the Home tab — the old bare navigate('Bookings') landed in
      // whichever tab was focused, and did nothing at all on Explore.
      navigateNested('Home', 'Bookings', {
        openBookingId: booking_id,
        openReschedule,
        // Matches the in-app list: "Rate Now" must land on the rating form,
        // not on the booking with the rating control left to be found.
        openReview: REVIEW_PROMPT_TYPES.has(type),
        highlightBookingId: booking_id,
        // "Today at … Tap for directions." opens Maps once the booking loads.
        openDirections: opensDirections(data),
      });
    }
    return;
  }

  // ── Terms changed (both hats) ────────────────────────────────────────────────
  // Only a notice: the app doesn't open the Terms; they're on cerviced.co/legal.
  if (type === 'terms_updated') {
    openNotifications();
    return;
  }

  // ── Welcome (both hats) ──────────────────────────────────────────────────────
  // Only a notice, sent once when someone joins.
  if (type === 'welcome') {
    openNotifications();
    return;
  }

  // ── Failed payout (provider-only) ────────────────────────────────────────────
  // The fix is on Payments (Stripe account, bank details), not on the booking.
  if (type === 'payout_failed') {
    if (isProvider) navigateNested('ProviderHome', 'Payments');
    else openNotifications();
    return;
  }

  // ── Intake form types (provider-only) ────────────────────────────────────────
  if (type === 'intake_form_reminder' || type === 'intake_form_completed') {
    if (isProvider && booking_id) {
      navigateNested('ProviderHome', 'BookingDetail', { bookingId: booking_id });
    } else {
      openNotifications();
    }
    return;
  }

  // ── Fully booked (provider) ──────────────────────────────────────────────────
  // The certificate shows on the provider's own profile, the root of the
  // MyServices tab, the next time it opens.
  if (type === 'schedule_fully_booked') {
    if (isProvider) {
      navigateTab('MyServices');
    } else {
      openNotifications();
    }
    return;
  }

  // ── Review received (provider) ───────────────────────────────────────────────
  // Lands on the provider's own profile, where the Reviews card lives — not on
  // the booking the review came from, which shows no review at all. That
  // profile is the ROOT of the MyServices tab, hence navigateTab.
  if (type === 'review_received') {
    if (isProvider) {
      navigateTab('MyServices');
    } else {
      openNotifications();
    }
    return;
  }

  // ── Message types ────────────────────────────────────────────────────────────
  // address_not_sent asks the client to message their provider for the
  // address, so it opens the same chat.
  if (type === 'provider_message' || type === 'new_message' || type === 'address_not_sent') {
    if (isProvider) {
      navigateNested('ProviderHome', 'ProviderInbox', { initialFilter: 'unread' });
      return;
    }
    // Client chat is keyed by the provider's SLUG, not their id, so it needs one
    // lookup before it can navigate. This used to give up and dump the user on
    // the notifications list to tap a second time; the push payload now carries
    // provider_id, so the tap can finish the job.
    if (!provider_id) {
      openNotifications();
      return;
    }
    try {
      const prov = await getProviderBasicById(provider_id);
      if (!prov) {
        openNotifications();
        return;
      }
      navigateNested('Home', 'ProviderChat', {
        providerId: prov.slug,
        providerDbId: provider_id,
        providerName: prov.display_name,
      });
    } catch (err) {
      // A lookup failure must still leave the user somewhere useful.
      logger.warn('[NotificationTap] Provider lookup failed for chat:', err);
      openNotifications();
    }
    return;
  }

  // ── Loyalty points (client-only) ─────────────────────────────────────────────
  // Lands on the Points screen, which lives in the Profile tab's stack. This
  // notification carries a booking_id (the award's source booking) but is
  // deliberately NOT in BOOKING_TYPES: the useful destination is the rewards
  // balance, not the booking the points happened to come from.
  if (type === 'points_earned' || type === 'loyalty_stamp') {
    if (!isProvider) {
      navigateNested('Profile', 'Points');
    } else {
      openNotifications();
    }
    return;
  }

  // ── Beauty Maintenance (client-only) ─────────────────────────────────────────
  // The push is generic on purpose — no service, provider or health detail on
  // a lock screen — so the tap is where the detail lives: the Maintenance view
  // inside Beauty Profile (Profile tab), focused on the item when the payload
  // carries its id. Not a booking deep-link even when booking_id is present.
  if (type === 'maintenance_due' || type === 'aftercare_available') {
    if (isProvider) {
      openNotifications();
      return;
    }
    const focusItemId =
      typeof data['maintenance_item_id'] === 'string' ? data['maintenance_item_id'] : undefined;
    navigateNested('Profile', 'BeautyProfile', { openMaintenance: true, focusItemId });
    return;
  }

  // ── Follow request (client-only) ────────────────────────────────────────────
  // Accept / Decline are in Your circle, in the Profile tab's stack.
  if (type === 'follow_request') {
    if (isProvider) {
      openNotifications();
      return;
    }
    navigateNested('Profile', 'Circle');
    return;
  }

  // ── Provider-destination types ───────────────────────────────────────────────
  // These point at a provider rather than a booking. Client-only: a provider
  // deep-linked into ProviderProfile would land in the client navigator.
  if (
    type === 'new_provider' ||
    type === 'announcement' ||
    type === 'birthday_greeting'
  ) {
    if (!isProvider && provider_id) {
      navigateNested('Home', 'ProviderProfile', { providerId: provider_id, source: 'notification' });
    } else {
      openNotifications();
    }
    return;
  }

  // ── Loyalty points earned (client-only) ─────────────────────────────────────
  // Opens the Rewards screen, which lives in the client Profile tab's stack.
  // Client-only: 'Points' isn't a route in the provider navigator, so a provider
  // tap deep-linking into it would bubble up and mount the client navigator.
  if (type === 'points_earned' || type === 'loyalty_stamp') {
    if (!isProvider) {
      navigateNested('Profile', 'Points');
    } else {
      openNotifications();
    }
    return;
  }

  // ── Everything else → Notifications screen ───────────────────────────────────
  // (promotion, daily_recap, etc.) Either they have no
  // specific destination, or the in-app handler covers them.
  openNotifications();
}
