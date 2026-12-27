import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import {
  BOOKING_BUNDLE_TYPES,
  BUNDLE_WINDOW_MINUTES,
  buzzedEarlier,
  isBundleCandidate,
  type SiblingNotification,
} from '../_shared/bookingPushBundle.ts';
import { serveWithReporting } from '../_shared/serveWithReporting.ts';
import { flushReports, reportError } from '../_shared/reportError.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface NotificationPayload {
  // Supabase DB webhook sends the full row under "record"
  type: 'INSERT';
  table: string;
  record: {
    id: string;
    user_id: string;
    title: string;
    message: string;
    booking_id: string | null;
    provider_id: string | null;
    type: string;
    priority: string;
    recipient_role: 'provider' | 'client';
    metadata?: Record<string, unknown> | null;
  };
  schema: string;
}

const EXPO_RECEIPTS_URL = 'https://exp.host/--/api/v2/push/getReceipts';

// If "Enhanced Security for Push" is enabled on the Expo account, both /send and
// /getReceipts must be authenticated. Set the EXPO_ACCESS_TOKEN function secret to
// supply it; the header is simply omitted (and everything works) when it's not set.
function expoHeaders(): Record<string, string> {
  const token = Deno.env.get('EXPO_ACCESS_TOKEN');
  return {
    Accept: 'application/json',
    'Accept-Encoding': 'gzip, deflate',
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

// Poll the Expo receipt endpoint until the receipt for `ticketId` is available
// (or we exhaust our attempts). THIS is what surfaces the real APNs/FCM error
// — e.g. InvalidProviderToken, DeviceNotRegistered — which the push /send
// ticket ("ok") never reveals. Everything is logged so it shows up in the
// Edge Function logs instead of failing silently.
async function pollReceiptAndLog(
  supabase: ReturnType<typeof createClient>,
  ticketId: string,
  userId: string,
  pushToken: string,
) {
  const maxAttempts = 8;
  const delayMs = 3000; // ~24s total; receipts are usually ready within seconds
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await new Promise((r) => setTimeout(r, delayMs));
    try {
      const res = await fetch(EXPO_RECEIPTS_URL, {
        method: 'POST',
        headers: expoHeaders(),
        body: JSON.stringify({ ids: [ticketId] }),
      });
      const json = await res.json();
      const receipt = json?.data?.[ticketId];
      if (!receipt) continue; // not ready yet — try again

      if (receipt.status === 'ok') {
        console.log(`[push] receipt ok ticket=${ticketId} user=${userId}`);
      } else {
        // status === 'error' — the previously-invisible delivery failure
        const line =
          `[push] receipt ERROR ticket=${ticketId} user=${userId} ` +
          `apns=${receipt?.details?.error ?? 'unknown'} msg=${receipt?.message ?? ''}`;
        // DeviceNotRegistered is expected (the app was removed): handlePushError
        // clears the token, so it's a log line, not a failure to report.
        if (receipt?.details?.error === 'DeviceNotRegistered') console.warn(line);
        else reportError(line);
        await handlePushError(supabase, userId, pushToken, receipt?.details?.error);
      }
      return;
    } catch (e) {
      reportError(`[push] receipt poll attempt ${attempt} failed: ${String(e)}`);
    }
  }
  console.warn(
    `[push] receipt for ticket=${ticketId} not available after ${maxAttempts} attempts`,
  );
}

// React to well-known Expo error codes. DeviceNotRegistered => the token is
// dead (app uninstalled / a new build minted a new token) and Expo says stop
// sending to it, so we null it out to prevent silent repeat failures.
// InvalidProviderToken / MismatchSenderId are project-level credential problems
// (APNs key not bound / revoked) — nothing to fix per-row, but now logged above.
async function handlePushError(
  supabase: ReturnType<typeof createClient>,
  userId: string,
  pushToken: string,
  errorCode?: string,
) {
  if (errorCode === 'DeviceNotRegistered') {
    const { error } = await supabase
      .from('users')
      .update({ push_token: null })
      .eq('id', userId)
      .eq('push_token', pushToken);
    if (error) {
      reportError(`[push] failed clearing dead token user=${userId}: ${error.message}`);
    } else {
      console.warn(`[push] cleared DeviceNotRegistered token user=${userId}`);
    }
  }
}

/**
 * Which notification-settings toggle governs which notification type, per
 * recipient hat. Mirrors NotificationPreferences / ProviderNotificationPreferences
 * in databaseService.ts and the rows on each hat's settings screen.
 *
 * Scope is deliberately narrow, and the narrowness is the safety property:
 *  - Only the PUSH is gated. The notifications row is always written, so the
 *    in-app list stays a complete record and a toggle can never destroy
 *    information the user may need later.
 *  - Each hat is gated only by its own map and its own keys, so a dual-hat
 *    account switching something off as a client never mutes it as a provider.
 *  - Any type absent from a map always sends. Fail-open is the correct
 *    default for a delivery gate: a missing mapping should mean "not covered
 *    by a toggle", never "silently suppressed". The provider's "Needs your
 *    answer" types (booking requests, reschedule requests, refund requests,
 *    disputes) are left out on purpose so they can't be muted. So are
 *    payout_debt_recorded / payout_debt_recovered: money a provider owes, and
 *    money taken from their payouts to pay it, always reaches them.
 */
const CLIENT_PREF_KEY_BY_TYPE: Record<string, string> = {
  // "Booking Confirmed — Instant confirmation alerts"
  booking_pending: 'bookingConfirm',
  booking_confirmed: 'bookingConfirm',
  payment_success: 'bookingConfirm',
  // "Appointment Reminders — 24h and 1h before"
  booking_reminder: 'bookingReminder',
  pending_booking_reminder: 'bookingReminder',
  rebooking_nudge: 'bookingReminder',
  address_not_sent: 'bookingReminder',
  // "Booking Updates — Changes, cancellations"
  booking_declined: 'bookingUpdates',
  booking_cancelled: 'bookingUpdates',
  booking_in_progress: 'bookingUpdates',
  no_show: 'bookingUpdates',
  provider_no_show: 'bookingUpdates',
  no_show_disputed: 'bookingUpdates',
  address_released: 'bookingUpdates',
  reschedule_request: 'bookingUpdates',
  reschedule_provider_response: 'bookingUpdates',
  reschedule_confirmed: 'bookingUpdates',
  reschedule_declined: 'bookingUpdates',
  // "Offers & Promotions — Deals from your saved providers"
  promotion: 'promotions',
  announcement: 'promotions',
  birthday_greeting: 'promotions',
  post_appt_check_in: 'promotions',
  // "New Providers — Professionals near you"
  new_provider: 'newProviders',
  // "Maintenance Reminders" — opt-in. The DB already writes no maintenance
  // notification while this is off; gating the push too is defence in depth.
  maintenance_due: 'maintenanceReminders',
  aftercare_available: 'maintenanceReminders',
};

// Provider hat. Rows on ProviderNotificationSettingsScreen.
const PROVIDER_PREF_KEY_BY_TYPE: Record<string, string> = {
  // "New Bookings"
  booking_confirmed: 'providerNewBookings',
  // "Changes & Cancellations"
  booking_cancelled: 'providerBookingChanges',
  reschedule_confirmed: 'providerBookingChanges',
  reschedule_declined: 'providerBookingChanges',
  reschedule_expired: 'providerBookingChanges',
  reschedule_provider_response: 'providerBookingChanges',
  // "Appointment Reminders — the day before, and forms not sent yet"
  booking_reminder: 'providerReminders',
  intake_form_reminder: 'providerReminders',
  address_release_reminder: 'providerReminders',
  // "Client Forms"
  intake_form_completed: 'providerForms',
  intake_form_received: 'providerForms',
  // "Messages"
  new_message: 'providerMessages',
  provider_message: 'providerMessages',
  // "Payment Updates"
  payment_success: 'providerPayments',
  cancellation_settled: 'providerPayments',
  refund_request_updated: 'providerPayments',
  fee_charged: 'providerPayments',
  fee_paid_by_client: 'providerPayments',
  tip_received: 'providerPayments',
  fee_payment_lapsed: 'providerPayments',
  fee_dispute_resolved: 'providerPayments',
  // "Your Business"
  review_received: 'providerReviews',
  daily_recap: 'providerDailyRecap',
  schedule_fully_booked: 'providerFullyBooked',
  provider_saved: 'providerSaves',
  // "Waitlist"
  waitlist_joined: 'providerWaitlist',
};

// Must match DEFAULT_NOTIF_PREFS and DEFAULT_PROVIDER_NOTIF_PREFS in databaseService.ts.
const DEFAULT_PREFS: Record<string, boolean> = {
  bookingConfirm: true,
  bookingReminder: true,
  bookingUpdates: true,
  promotions: false,
  newProviders: true,
  weeklySummary: false,
  maintenanceReminders: false,
  providerNewBookings: true,
  providerBookingChanges: true,
  providerReminders: true,
  providerForms: true,
  providerMessages: true,
  providerPayments: true,
  providerReviews: true,
  providerDailyRecap: true,
  providerFullyBooked: true,
  providerSaves: true,
  providerWaitlist: true,
};

/**
 * A few notification titles are written for the in-app list row, where there's
 * room, but read better as a short headline on a lock screen. Only the PUSH
 * copy is swapped — the notifications row keeps its original title as the
 * canonical record, so the in-app list is unchanged. Keyed on the exact title
 * the DB trigger writes; anything not listed is pushed as-is.
 */
const PUSH_TITLE_OVERRIDES: Record<string, string> = {
  'Booking Request — Outside Your Hours': 'Outside Hours Request',
};

/**
 * What a provider's bell covers: everything that provider sends — "has space
 * again", their monthly release, promotions and announcements. Tapping the
 * bell for one provider is a yes for that provider, so these push even when
 * "Offers & Promotions" (off by default) is off; turning the bell off is how
 * to stop them (it deletes the follow).
 */
const BELL_COVERED_TYPES = new Set(['announcement', 'promotion']);

/**
 * Sent only to people who saved the provider or have their bell on, so they
 * push like the bell does, even with "Offers & Promotions" off: "Sasha is back
 * from holiday" (process_schedule_reopen_alerts, 20261124200000).
 */
const CHOSEN_PROVIDER_KINDS = new Set(['schedule_reopened']);

/** True when this notification may be pushed to this user. */
function pushAllowedByPrefs(
  type: string | undefined,
  recipientRole: string | undefined,
  prefs: Record<string, boolean> | null,
  belled = false,
): boolean {
  if (belled && type && BELL_COVERED_TYPES.has(type)) return true;
  const map = recipientRole === 'client' ? CLIENT_PREF_KEY_BY_TYPE
    : recipientRole === 'provider' ? PROVIDER_PREF_KEY_BY_TYPE
    : null;
  if (!map) return true;
  const key = type ? map[type] : undefined;
  if (!key) return true;
  const effective = { ...DEFAULT_PREFS, ...(prefs ?? {}) };
  return effective[key] !== false;
}

/**
 * Whether another alert for this booking, or for any booking in the same
 * checkout, already buzzed. Any lookup failure sends the push: a duplicate
 * buzz is better than a booking the person never heard about.
 */
async function alreadyBuzzedForBooking(
  supabase: ReturnType<typeof createClient>,
  record: NotificationPayload['record'],
  allowed: (type: string) => boolean,
): Promise<boolean> {
  try {
    const [mineRes, bookingRes] = await Promise.all([
      supabase.from('notifications').select('push_delivery_claimed_at').eq('id', record.id).single(),
      supabase.from('bookings').select('hold_batch_id').eq('id', record.booking_id!).maybeSingle(),
    ]);
    if (mineRes.error) throw mineRes.error;
    if (bookingRes.error) throw bookingRes.error;
    const claimedAt = mineRes.data?.push_delivery_claimed_at as string | null;
    if (!claimedAt) return false;

    let bookingIds: string[] = [record.booking_id!];
    const batchId = bookingRes.data?.hold_batch_id as string | null | undefined;
    if (batchId) {
      const { data, error } = await supabase
        .from('bookings')
        .select('id')
        .eq('hold_batch_id', batchId)
        .limit(50);
      if (error) throw error;
      bookingIds = Array.from(new Set([record.booking_id!, ...(data ?? []).map((b: { id: string }) => b.id)]));
    }

    const since = new Date(Date.parse(claimedAt) - BUNDLE_WINDOW_MINUTES * 60 * 1000).toISOString();
    const { data: rows, error } = await supabase
      .from('notifications')
      .select('id, type, push_delivery_claimed_at')
      .eq('user_id', record.user_id)
      .eq('recipient_role', 'client')
      .in('type', [...BOOKING_BUNDLE_TYPES])
      .in('booking_id', bookingIds)
      .neq('id', record.id)
      .gte('push_delivery_claimed_at', since)
      .limit(50);
    if (error) throw error;

    const siblings: SiblingNotification[] = (rows ?? []).map(
      (r: { id: string; type: string; push_delivery_claimed_at: string }) => ({
        id: r.id,
        type: r.type,
        claimedAt: r.push_delivery_claimed_at,
      }),
    );
    return buzzedEarlier({ id: record.id, claimedAt }, siblings, allowed);
  } catch (e) {
    reportError(`[push] booking bundle check failed notification=${record.id}: ${String(e)}`);
    return false;
  }
}

serveWithReporting('send-push-notification', async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const payload: NotificationPayload = await req.json();

    // Only act on INSERT events to the notifications table
    if (payload.type !== 'INSERT' || payload.table !== 'notifications') {
      return new Response(JSON.stringify({ skipped: true }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { user_id, title, message } = payload.record;

    if (!payload.record.id) {
      return new Response(JSON.stringify({ error: 'missing_notification_id' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Use service role to read the user's push_token (bypasses RLS)
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    );

    // Database webhooks are at-least-once delivery. Atomically claim this row
    // before calling Expo so a retry/concurrent webhook cannot show the same
    // notification twice. Keep the claim even if the downstream outcome is
    // uncertain: retrying an accepted-but-unacknowledged Expo request is the
    // exact failure mode that produces duplicate visible alerts.
    const { data: claimed, error: claimError } = await supabase.rpc(
      'claim_notification_push',
      { p_notification_id: payload.record.id },
    );

    if (claimError) {
      reportError(
        `[push] claim failed notification=${payload.record.id}: ${claimError.message}`,
      );
      return new Response(JSON.stringify({ error: 'claim_failed' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    if (!claimed) {
      console.log(`[push] duplicate skipped notification=${payload.record.id}`);
      return new Response(JSON.stringify({ sent: false, reason: 'duplicate' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Preferences come back in the SAME row read as the token — they gate the
    // send, so fetching them separately would be a second round trip per push.
    const { data: userRow, error } = await supabase
      .from('users')
      .select('push_token, notification_preferences')
      .eq('id', user_id)
      .single();

    if (error || !userRow?.push_token) {
      // User has no push token — they haven't granted permission or never logged in on a device
      return new Response(JSON.stringify({ sent: false, reason: 'no_token' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // The user switched this category off in Notification Settings. Until now
    // nothing on the send path read these toggles at all, so every switch on
    // that screen was decorative. The notifications row itself is already
    // written and untouched — only the push is suppressed.
    // Only looked up for the two types the bell can override, so every other
    // push keeps its single round trip.
    const kind = payload.record.metadata?.['kind'];
    let belled = typeof kind === 'string' && CHOSEN_PROVIDER_KINDS.has(kind);
    if (!belled && BELL_COVERED_TYPES.has(payload.record.type) && payload.record.provider_id) {
      const { data: follow } = await supabase
        .from('provider_follows')
        .select('id')
        .eq('user_id', user_id)
        .eq('provider_id', payload.record.provider_id)
        .eq('notify_enabled', true)
        .maybeSingle();
      belled = !!follow;
    }

    if (
      !pushAllowedByPrefs(
        payload.record.type,
        payload.record.recipient_role,
        userRow.notification_preferences as Record<string, boolean> | null,
        belled,
      )
    ) {
      console.log(
        `[push] suppressed by user preference notification=${payload.record.id} type=${payload.record.type}`,
      );
      return new Response(JSON.stringify({ sent: false, reason: 'preference_off' }), {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // One buzz per booking: a sibling alert for the same booking or checkout
    // already buzzed in the last few minutes, so this one goes in quietly.
    // The row is in the Notifications list either way.
    if (isBundleCandidate(payload.record)) {
      const prefs = userRow.notification_preferences as Record<string, boolean> | null;
      const quiet = await alreadyBuzzedForBooking(supabase, payload.record, (type) =>
        pushAllowedByPrefs(type, 'client', prefs),
      );
      if (quiet) {
        console.log(`[push] bundled with an earlier booking alert notification=${payload.record.id}`);
        return new Response(JSON.stringify({ sent: false, reason: 'bundled' }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
    }

    const pushToken = userRow.push_token;

    // Send to Expo Push Service. The notification title is sent as-is (bar the
    // per-title push headline swaps above) — provider vs client is already
    // clear from the title/message, and prefixing the business name clipped
    // long titles like "You have a new booking".
    const pushTitle = PUSH_TITLE_OVERRIDES[title] ?? title;
    const expoPushRes = await fetch('https://exp.host/--/api/v2/push/send', {
      method: 'POST',
      headers: expoHeaders(),
      body: JSON.stringify({
        to: pushToken,
        title: pushTitle,
        body: message,
        sound: 'default',
        channelId: 'default', // matches the Android channel created in the app
        priority: payload.record.priority === 'high' ? 'high' : 'normal',
        data: {
          booking_id: payload.record.booking_id,
          // Without this, every notification whose destination is a provider
          // rather than a booking (chat, provider profiles, broadcasts) could
          // only dump the user on the notifications list to tap a second time.
          provider_id: payload.record.provider_id,
          notification_id: payload.record.id,
          type: payload.record.type,
          recipient_role: payload.record.recipient_role,
          // Maintenance pushes are deliberately generic on the lock screen;
          // the tap opens the item itself, so its id rides in the payload.
          maintenance_item_id:
            typeof payload.record.metadata?.['maintenance_item_id'] === 'string'
              ? payload.record.metadata['maintenance_item_id']
              : undefined,
          // The on-the-day reminder's tap goes straight on to Maps.
          action:
            typeof payload.record.metadata?.['action'] === 'string'
              ? payload.record.metadata['action']
              : undefined,
        },
      }),
    });

    const result = await expoPushRes.json();
    const ticket = result?.data;

    // --- Surface the delivery outcome instead of failing silently ---
    if (ticket?.status === 'error') {
      // Rejected at the /send stage (e.g. malformed token, DeviceNotRegistered)
      const line =
        `[push] send ERROR user=${user_id} ` +
        `err=${ticket?.details?.error ?? 'unknown'} msg=${ticket?.message ?? ''}`;
      if (ticket?.details?.error === 'DeviceNotRegistered') console.warn(line);
      else reportError(line);
      await handlePushError(supabase, user_id, pushToken, ticket?.details?.error);
    } else if (ticket?.id) {
      console.log(`[push] send ok user=${user_id} ticket=${ticket.id} — polling receipt`);
      // Poll the receipt so APNs/FCM errors reach the logs. Use waitUntil so it
      // runs after the response and isn't cut off by the pg_net 5s caller timeout.
      // It runs after the response, so it sends its own reports when it ends.
      const receiptWork = pollReceiptAndLog(supabase, ticket.id, user_id, pushToken).finally(flushReports);
      // @ts-ignore  EdgeRuntime is provided by the Supabase Edge runtime
      if (typeof EdgeRuntime !== 'undefined' && EdgeRuntime?.waitUntil) {
        // @ts-ignore
        EdgeRuntime.waitUntil(receiptWork);
      } else {
        await receiptWork;
      }
    }

    return new Response(JSON.stringify({ sent: true, expo_response: result }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    reportError(`[push] fatal: ${String(err)}`);
    return new Response(JSON.stringify({ error: String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
