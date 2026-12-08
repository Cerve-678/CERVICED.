import fs from 'fs';
import path from 'path';
import { readDatabaseLayer } from './databaseLayerSource';

const root = path.join(__dirname, '..', '..');
const read = (...p: string[]): string =>
  fs.readFileSync(path.join(root, ...p), 'utf8');

const notificationsScreen = () =>
  read('src', 'screens', 'shared', 'NotificationsScreen.tsx');
const tapHandler = () => read('src', 'services', 'notificationTapHandler.ts');
const edgeFunction = () =>
  read('supabase', 'functions', 'send-push-notification', 'index.ts');
const pushService = () => read('src', 'services', 'pushNotificationService.ts');
const databaseService = () => readDatabaseLayer();
const providerProfileLink = () =>
  read('src', 'navigation', 'openProviderProfileLink.ts');

/**
 * These are source contracts rather than behavioural tests because the code
 * under test is either a Deno edge function or navigation glue that only means
 * anything against a live navigator. Each assertion below corresponds to a bug
 * that actually shipped — the point is to make the specific regression loud.
 */

describe('notification routing — post-dismiss navigation', () => {
  // THE BUG: NotificationsScreen dismissed itself, then scheduled the onward
  // navigation on a timer it owned. Its own unmount cleanup cleared that timer,
  // so the navigation never fired. Symptom: "Open Chat" / "Open Inbox" / every
  // provider booking deep-link did nothing at all, in both hats.
  it('schedules onward navigation outside the dismissing screen lifecycle', () => {
    const source = notificationsScreen();
    const fn = source.slice(
      source.indexOf('const dismissThenNavigate'),
      source.indexOf('const dismissOnly'),
    );

    expect(fn).toContain('navigateAfterDismiss(navigateFn, 500)');
    // defer() is this screen's own timer store — cancelled by the very dismiss
    // the navigation is waiting on.
    expect(fn).not.toContain('defer(navigateFn');
  });

  it('never navigates through the screen navigation prop after dismissing', () => {
    // `navigation` is dead once the screen unmounts, so every deferred
    // destination must go through navigationRef via navigateNested().
    expect(notificationsScreen()).not.toContain('CommonActions.navigate(');
  });

  it('routes every client deep-link through the Home tab explicitly', () => {
    // Notifications is registered in EVERY tab's stack, so StackActions.replace()
    // landed the destination in whichever tab Notifications was opened from —
    // open it from Cart and the client's bookings appeared in the Cart stack.
    // The provider side already targeted ProviderHome for this exact reason.
    const source = notificationsScreen();

    expect(source).not.toContain('StackActions');
    expect(source).toContain("navigateNested('Home', 'Bookings'");
    expect(source).toContain("navigateNested('Home', 'ProviderProfile'");
    expect(source).toContain("navigateNested('ProviderHome', screen, params)");
  });

  it('keeps one shared copy of the nested-navigate helper', () => {
    // Both entry points (push tap, in-app tap) route the same notification
    // types; two private copies of this helper is how they drifted apart.
    // Assert the shared module is the source, not the exact named-import list —
    // that list grows, and a test that breaks on growth teaches nothing.
    expect(tapHandler()).toContain("from '../navigation/rootNavigate'");
    expect(tapHandler()).toContain('navigateNested');
    expect(tapHandler()).not.toContain('function navigateNested');
    expect(notificationsScreen()).toContain(
      "from '../../navigation/rootNavigate'",
    );
  });

  it('gives providers a direct booking action for new and cancelled bookings', () => {
    const source = notificationsScreen();

    expect(source).toContain('PROVIDER_INLINE_BOOKING_ACTION_TYPES');
    expect(source).toContain("'booking_pending'");
    expect(source).toContain("'booking_cancelled'");
    expect(source).toContain("return isProvider ? t('shared.notifications.action.viewBooking') : t('shared.notifications.action.viewPastBookings')");
    expect(source).toContain('PROVIDER_INLINE_BOOKING_ACTION_TYPES.has(item.type)');
    expect(source).toContain("navigateProviderHome('BookingDetail'");
  });
});

describe('notification routing — deep-link payload', () => {
  it('sends provider_id in the push payload', () => {
    // Without provider_id, every provider-destination notification (chat,
    // profiles, broadcasts) could only dump the user on the notification list.
    expect(edgeFunction()).toContain('provider_id: payload.record.provider_id');
  });

  it('mirrors the same payload fields in the Expo Go bridge', () => {
    // A field present in production push but missing here fails only in dev,
    // which is the most expensive place to lose an hour.
    const bridge = pushService();
    for (const field of ['booking_id', 'provider_id', 'notification_id', 'type', 'recipient_role']) {
      expect(bridge).toContain(`${field}: row.${field === 'notification_id' ? 'id' : field}`);
    }
  });

  it('deep-links a client chat push straight into the chat', () => {
    const source = tapHandler();
    expect(source).toContain("navigateNested('Home', 'ProviderChat'");
    expect(source).toContain('getProviderBasicById(provider_id)');
  });

  it('opens slug QR links directly and keeps a UUID fallback for printed legacy QR codes', () => {
    const source = providerProfileLink();
    expect(source).toContain('isProviderProfileUuid(providerKey)');
    expect(source).toContain('getProviderBasicById(providerKey)');
    expect(source).toContain("const params = { providerId: providerSlug, source: 'profile_qr' }");
  });

  it('routes review_request to the rating form, not just the booking', () => {
    // "Rate Now" landed on BookingDetail, leaving the client to find the
    // rating control themselves.
    expect(tapHandler()).toContain('openReview: REVIEW_PROMPT_TYPES.has(type)');
    expect(notificationsScreen()).toContain(
      'const openReview = REVIEW_PROMPT_TYPES.has(notification.type)',
    );
    expect(read('src', 'screens', 'client', 'BookingsScreen.tsx')).toContain(
      'setShowRatingModal(true)',
    );
  });

  it("opens a provider's day-after check-in on that booking's review, not their profile", () => {
    // The check-in invites the client to reply about the appointment; landing
    // on the provider's profile gave them nothing to do there (and, before the
    // UUID lookup fix below, showed "Provider not found").
    const { REVIEW_PROMPT_TYPES } = require('../features/notifications/notificationPresentation');
    expect(REVIEW_PROMPT_TYPES.has('post_appt_check_in')).toBe(true);
    expect(REVIEW_PROMPT_TYPES.has('review_request')).toBe(true);

    const tap = tapHandler();
    const bookingTypes = tap.slice(tap.indexOf('const BOOKING_TYPES'), tap.indexOf(']);', tap.indexOf('const BOOKING_TYPES')));
    expect(bookingTypes).toContain("'post_appt_check_in'");
    expect(tap).not.toContain("type === 'post_appt_check_in'");
    expect(notificationsScreen()).not.toMatch(/birthday_greeting' \|\|\s*notification\.type === 'post_appt_check_in'/);

    // An already-reviewed booking opens as itself, not a second rating form.
    expect(read('src', 'screens', 'client', 'BookingsScreen.tsx')).toContain(
      'alreadyReviewed = await hasReviewedBooking(booking.id)',
    );
  });

  it('opens a provider profile from either its slug or its UUID', () => {
    // Notifications and bookings only carry provider_id (a UUID), but both
    // profile lookups matched on slug alone, so every notification that
    // opened a provider's profile showed "Provider not found".
    const source = databaseService();
    expect(source).toContain('isProviderProfileUuid(key) ? "id" : "slug"');
    expect(source).not.toContain('.eq("slug", normalizedSlug)');
    expect(source.match(/\.eq\(providerProfileKeyColumn\(normalizedSlug\), normalizedSlug\)/g)).toHaveLength(2);
  });

  it('sends a fully booked provider to their profile, where the certificate shows', () => {
    const tap = tapHandler();
    expect(tap).toContain("if (type === 'schedule_fully_booked')");
    const screen = notificationsScreen();
    const branch = screen.slice(screen.indexOf("notification.type === 'schedule_fully_booked'"));
    expect(branch.slice(0, 400)).toContain("navigateTab('MyServices')");
  });

  it('sends a received review to the provider profile, not the booking', () => {
    // "View Review" landed on BookingDetail, which shows no review at all. The
    // Reviews card lives on the provider's own profile — the root of the
    // MyServices tab, so it needs navigateTab, not navigateNested.
    const tap = tapHandler();
    expect(tap).toContain("if (type === 'review_received')");
    expect(tap).toContain("navigateTab('MyServices')");
    // Must no longer be treated as a booking deep-link by either entry point.
    const bookingTypes = tap.slice(tap.indexOf('const BOOKING_TYPES'), tap.indexOf(']);'));
    expect(bookingTypes).not.toContain('review_received');

    const screen = notificationsScreen();
    expect(screen).toContain("} else if (notification.type === 'review_received') {");
    expect(screen).toContain("navigateTab('MyServices')");
  });

  it('opens the Rewards screen from a points_earned notification, in both entry points', () => {
    // THE BUG: points_earned was routed by neither handler, so tapping the
    // "You earned points" notification (in-app action button OR push tap) just
    // dumped the client on the notifications list. Points lives at 'Points' in
    // the client Profile tab's stack.
    const tap = tapHandler();
    // A loyalty card stamp (loyalty_stamp) lands in the same place.
    expect(tap).toContain("if (type === 'points_earned' || type === 'loyalty_stamp')");
    expect(tap).toContain("navigateNested('Profile', 'Points')");

    const screen = notificationsScreen();
    expect(screen).toContain("} else if (notification.type === 'points_earned' || notification.type === 'loyalty_stamp') {");
    expect(screen).toContain("navigateNested('Profile', 'Points')");
    // Client-only, so a provider tap must not leak into the client navigator.
    const clientOnly = screen.slice(
      screen.indexOf('const CLIENT_ONLY_TYPES'),
      screen.indexOf(']);', screen.indexOf('const CLIENT_ONLY_TYPES')),
    );
    expect(clientOnly).toContain('points_earned');
  });

  it('marks a notification read when its push is tapped', () => {
    // The in-app list marked on tap; a push deep-linked past the list, so those
    // stayed unread forever and the badge kept counting them.
    const source = tapHandler();
    expect(source).toContain('markNotificationRead(notification_id)');
    // Must never block or fail the navigation that follows it.
    expect(source).toContain('.catch(err =>');
  });
});

describe('notification preferences gate the push', () => {
  const prefKeys = ['bookingConfirm', 'bookingReminder', 'bookingUpdates', 'promotions', 'newProviders', 'weeklySummary', 'maintenanceReminders'];
  const providerPrefKeys = [
    'providerNewBookings', 'providerBookingChanges', 'providerReminders', 'providerForms',
    'providerMessages', 'providerPayments', 'providerReviews', 'providerDailyRecap', 'providerFullyBooked', 'providerSaves', 'providerWaitlist',
  ];

  it('reads preferences on the send path', () => {
    // Every toggle on NotificationsSettingsScreen was decorative: the column
    // was written by the app and read by nothing that sends.
    const source = edgeFunction();
    expect(source).toContain("select('push_token, notification_preferences')");
    expect(source).toContain('pushAllowedByPrefs(');
    expect(source).toContain("reason: 'preference_off'");
  });

  it('reads preferences in the same round trip as the token', () => {
    const source = edgeFunction();
    const userQueries = source.match(/\.from\('users'\)\s*\n\s*\.select\(/g) ?? [];
    expect(userQueries.length).toBe(1);
  });

  it('gates each hat by its own map, only known types, and fails open', () => {
    const source = edgeFunction();
    const fn = source.slice(
      source.indexOf('function pushAllowedByPrefs'),
      source.indexOf('serve(async (req)'),
    );

    // A client switch never mutes a provider alert, and the reverse.
    expect(fn).toContain("recipientRole === 'client' ? CLIENT_PREF_KEY_BY_TYPE");
    expect(fn).toContain("recipientRole === 'provider' ? PROVIDER_PREF_KEY_BY_TYPE");
    expect(fn).toContain('if (!map) return true');
    // An unmapped type means "no toggle covers this", never "suppress it".
    expect(fn).toContain('if (!key) return true');
    // Only an explicit false suppresses — a malformed/partial prefs object
    // falls back to the defaults rather than blocking delivery.
    expect(fn).toContain('!== false');
  });

  it('keeps the edge function defaults in step with the app defaults', () => {
    // Two copies of the same defaults, one in TS and one in Deno. If they
    // diverge, a user sees one thing on the settings screen and gets another.
    const appDefaults = databaseService().slice(
      databaseService().indexOf('const DEFAULT_NOTIF_PREFS'),
      databaseService().indexOf('/** The signed-in user\'s whole stored preferences object'),
    );
    const edgeDefaults = edgeFunction().slice(
      edgeFunction().indexOf('const DEFAULT_PREFS'),
      edgeFunction().indexOf('/** True when this notification may be pushed'),
    );

    for (const key of [...prefKeys, ...providerPrefKeys]) {
      const app = new RegExp(`${key}:\\s*(true|false)`).exec(appDefaults)?.[1];
      const edge = new RegExp(`${key}:\\s*(true|false)`).exec(edgeDefaults)?.[1];
      expect(app).toBeDefined();
      expect(edge).toBe(app);
    }
  });

  const mapEntries = (name: string, end: string) => {
    const source = edgeFunction();
    const map = source.slice(source.indexOf(`const ${name}`), source.indexOf(end));
    return [...map.matchAll(/^\s*(\w+): '(\w+)',$/gm)].map(([, type, key]) => ({ type, key }));
  };
  const clientMap = () => mapEntries('CLIENT_PREF_KEY_BY_TYPE', 'const PROVIDER_PREF_KEY_BY_TYPE');
  const providerMap = () => mapEntries('PROVIDER_PREF_KEY_BY_TYPE', 'const DEFAULT_PREFS');

  it('maps every gated type to a real preference key of its own hat', () => {
    expect(clientMap().length).toBeGreaterThan(0);
    for (const { key } of clientMap()) expect(prefKeys).toContain(key);
    expect(providerMap().length).toBeGreaterThan(0);
    for (const { key } of providerMap()) expect(providerPrefKeys).toContain(key);
  });

  it('gives every provider switch at least one notification it mutes', () => {
    // A row with nothing mapped to it would be a switch that does nothing.
    const screen = read('src', 'screens', 'provider', 'ProviderNotificationSettingsScreen.tsx');
    const mappedKeys = new Set(providerMap().map(entry => entry.key));
    for (const key of providerPrefKeys) {
      expect(screen).toContain(`key: '${key}'`);
      expect(mappedKeys).toContain(key);
    }
  });

  it('never lets a provider mute what needs their answer', () => {
    const muted = new Set(providerMap().map(entry => entry.type));
    for (const type of ['booking_pending', 'pending_booking_reminder', 'reschedule_request', 'refund_requested', 'fee_disputed', 'no_show_disputed', 'payout_failed']) {
      expect(muted).not.toContain(type);
    }
  });

  it('never lets a provider mute money they owe or money taken to pay it', () => {
    // Muting "Payment Updates" must not hide a debt or a deduction from payouts.
    const muted = new Set(providerMap().map(entry => entry.type));
    for (const type of ['payout_debt_recorded', 'payout_debt_recovered']) {
      expect(muted).not.toContain(type);
      // Written by DB triggers, so the CHECK constraint must allow them or every
      // insert fails while tsc and jest stay green.
      expect(read('supabase', 'migrations', '20261029120000_provider_debt_notices_and_fee_recovery.sql')).toContain(`'${type}'`);
      expect(tapHandler()).toContain(`'${type}'`);
    }
  });

  it('always delivers a Terms change, as a notice that opens nothing', () => {
    const muted = new Set([...clientMap(), ...providerMap()].map(entry => entry.type));
    expect(muted).not.toContain('terms_updated');
    expect(read('supabase', 'migrations', '20261101130200_terms_updated_notice.sql')).toContain("ARRAY['terms_updated']");
    expect(tapHandler()).toMatch(/type === 'terms_updated'\) \{\s+openNotifications\(\)/);
    expect(tapHandler()).not.toContain('openLegalPage');
  });

  it('welcomes each new hat once, as a notice that opens nothing', () => {
    const muted = new Set([...clientMap(), ...providerMap()].map(entry => entry.type));
    expect(muted).not.toContain('welcome');
    const sql = read('supabase', 'migrations', '20261202200000_welcome_notifications.sql');
    // Written by DB triggers, so the CHECK must allow it or every insert fails.
    expect(sql).toContain("ARRAY['welcome']");
    // New sign-ups only: triggers, never a backfill over existing accounts.
    expect(sql).toContain('AFTER INSERT OR UPDATE OF has_client_profile ON public.users');
    expect(sql).toContain('AFTER INSERT OR UPDATE OF user_id ON public.providers');
    expect(sql).not.toMatch(/INSERT INTO public\.notifications[\s\S]*SELECT[\s\S]*FROM public\.users/);
    // Once per user per hat, and a failure never blocks the sign-up.
    expect(sql).toContain("n.type = 'welcome' AND n.recipient_role = p_role");
    expect(sql).toContain('EXCEPTION WHEN OTHERS THEN');
    expect(read('src', 'types', 'database.ts')).toContain('| "welcome"');
    expect(notificationsScreen()).toContain("n.type === 'welcome' ? false");
    expect(tapHandler()).toMatch(/type === 'welcome'\) \{\s+openNotifications\(\)/);
  });

  it('saves each hat without overwriting the other hat\'s keys', () => {
    const service = databaseService();
    const section = service.slice(
      service.indexOf('async function mergeNotificationPreferences'),
      service.indexOf('/** Turn Beauty Maintenance pushes on or off'),
    );
    expect(section).toContain('notification_preferences: toJson({ ...stored, ...patch })');
    expect(section).toContain('mergeNotificationPreferences(pickPreferences(DEFAULT_NOTIF_PREFS');
    expect(section).toContain('mergeNotificationPreferences(pickPreferences(DEFAULT_PROVIDER_NOTIF_PREFS');
  });

  it('opens the provider settings from the Account tab, not the list', () => {
    const account = read('src', 'screens', 'provider', 'ProviderAccountScreen.tsx');
    expect(account).toContain("navigation.navigate('NotificationSettings')");
    expect(account).not.toContain("navigation.navigate('Notifications')");
  });
});

describe('notification routing — Beauty Maintenance', () => {
  const migration = () =>
    read('supabase', 'migrations', '20261018180000_beauty_maintenance.sql');
  const types = ['maintenance_due', 'aftercare_available'];

  it('declares both types everywhere a notification type has to exist', () => {
    // Memory: new-notification-type-is-four-places. tsc and jest were green
    // while the DB CHECK rejected every insert of a type missing from it.
    const union = read('src', 'types', 'database.ts');
    const check = migration().slice(migration().indexOf('ADD CONSTRAINT notifications_type_check'));
    for (const type of types) {
      expect(union).toContain(`| "${type}"`);
      expect(notificationsScreen()).toContain(`'${type}'`);
      expect(tapHandler()).toContain(`'${type}'`);
      expect(check).toContain(`'${type}'::text`);
    }
  });

  it('opens the Maintenance view from both entry points, never a booking', () => {
    const route = "navigateNested('Profile', 'BeautyProfile', { openMaintenance: true, focusItemId })";
    expect(tapHandler()).toContain(route);
    expect(notificationsScreen()).toContain(route);
    const bookingTypes = tapHandler().slice(
      tapHandler().indexOf('const BOOKING_TYPES'),
      tapHandler().indexOf(']);', tapHandler().indexOf('const BOOKING_TYPES')),
    );
    for (const type of types) expect(bookingTypes).not.toContain(`'${type}'`);
  });

  it('keeps both types client-only in the in-app list', () => {
    const source = notificationsScreen();
    const clientOnly = source.slice(
      source.indexOf('const CLIENT_ONLY_TYPES'),
      source.indexOf(']);', source.indexOf('const CLIENT_ONLY_TYPES')),
    );
    for (const type of types) expect(clientOnly).toContain(`'${type}'`);
  });

  it('carries the item id, not item detail, in the push payload', () => {
    expect(edgeFunction()).toContain("payload.record.metadata?.['maintenance_item_id']");
    expect(pushService()).toContain("row.metadata?.['maintenance_item_id']");
  });

  it('gates both pushes behind the opt-in maintenance toggle, off by default', () => {
    expect(edgeFunction()).toContain("maintenance_due: 'maintenanceReminders'");
    expect(edgeFunction()).toContain("aftercare_available: 'maintenanceReminders'");
    expect(databaseService()).toMatch(/maintenanceReminders: false,\n};/);
  });
});

describe('notification routing — daily saves count', () => {
  // A new type is four places, and only the DB CHECK rejects a miss: tsc and
  // jest stay green while every insert fails (memory: new-notification-type-
  // is-four-places).
  it('declares provider_saved in the DB check, both type unions and the push map', () => {
    const migration = read('supabase', 'migrations', '20261020150000_provider_saved_digest.sql');
    expect(migration).toMatch(/notifications_type_check[\s\S]*'provider_saved'/);
    expect(read('src', 'types', 'database.ts')).toContain('| "provider_saved"');
    expect(read('src', 'screens', 'shared', 'NotificationsScreen.tsx')).toContain("| 'provider_saved'");
    expect(edgeFunction()).toContain("provider_saved: 'providerSaves'");
  });

  it('never names who saved the provider', () => {
    const migration = read('supabase', 'migrations', '20261020150000_provider_saved_digest.sql');
    const insert = migration.slice(migration.indexOf('insert into public.notifications'));
    expect(insert).not.toMatch(/users\b|\.name\b|display_name/);
  });

  it('sends a link-only pro to their own analytics', () => {
    const source = read('src', 'screens', 'shared', 'NotificationsScreen.tsx');
    expect(source).toContain("navigateProviderHome('LinkOnlyAnalytics')");
  });
});

describe('notification routing — tip received', () => {
  const migration = () => read('supabase', 'migrations', '20261025145000_tip_received_notification.sql');

  it('declares tip_received in the DB check, both type unions, the tap handler and the push map', () => {
    expect(migration()).toMatch(/notifications_type_check[\s\S]*'tip_received'/);
    expect(read('src', 'types', 'database.ts')).toContain('| "tip_received"');
    expect(read('src', 'screens', 'shared', 'NotificationsScreen.tsx')).toContain("| 'tip_received'");
    expect(read('src', 'services', 'notificationTapHandler.ts')).toContain("'tip_received'");
    expect(edgeFunction()).toContain("tip_received: 'providerPayments'");
  });

  it('keeps every type the previous check allowed', () => {
    const list = (sql: string) => {
      const check = sql.slice(sql.indexOf('ADD CONSTRAINT notifications_type_check'));
      return new Set([...check.slice(0, check.indexOf(']));')).matchAll(/'(\w+)'/g)].map(m => m[1]));
    };
    const before = list(read('supabase', 'migrations', '20261020150000_provider_saved_digest.sql'));
    const after = list(migration());
    for (const type of before) expect(after).toContain(type);
  });

  it('never lets a failed notification undo recording the tip', () => {
    expect(migration()).toMatch(/EXCEPTION WHEN OTHERS THEN\s+RAISE WARNING/);
  });

  it('fires once, when the tip is paid, and tells the provider it is all theirs', () => {
    expect(migration()).toMatch(/AFTER UPDATE OF status[\s\S]*NEW\.status = 'succeeded' AND OLD\.status IS DISTINCT FROM 'succeeded'/);
    expect(migration()).toContain("'It''s all yours. '");
    const insert = migration().slice(migration().indexOf('INSERT INTO public.notifications'));
    expect(insert.slice(0, insert.indexOf('EXCEPTION'))).not.toMatch(/fee/i);
  });

  it('never names Stripe to the provider', () => {
    const insert = migration().slice(migration().indexOf('INSERT INTO public.notifications'));
    expect(insert.slice(0, insert.indexOf('EXCEPTION'))).not.toMatch(/stripe/i);
  });
});

describe('notification routing — follow request', () => {
  const migration = () => read('supabase', 'migrations', '20261109190000_follow_request_notification.sql');

  it('declares follow_request everywhere a notification type has to exist', () => {
    // Memory: new-notification-type-is-four-places.
    const check = migration().slice(migration().indexOf('ADD CONSTRAINT notifications_type_check'));
    expect(check).toContain("'follow_request'");
    expect(read('src', 'types', 'database.ts')).toContain('| "follow_request"');
    expect(notificationsScreen()).toContain("'follow_request'");
    expect(tapHandler()).toContain("'follow_request'");
  });

  it('keeps every live type when it widens the CHECK', () => {
    const check = migration().slice(migration().indexOf('ADD CONSTRAINT notifications_type_check'));
    for (const type of ['tip_received', 'provider_saved', 'terms_updated', 'payout_failed', 'payment_refunded', 'maintenance_due']) {
      expect(check).toContain(`'${type}'`);
    }
  });

  it('opens Your circle from both entry points, client-only', () => {
    expect(tapHandler()).toContain("navigateNested('Profile', 'Circle')");
    expect(notificationsScreen()).toContain("navigateNested('Profile', 'Circle')");
    const source = notificationsScreen();
    const clientOnly = source.slice(
      source.indexOf('const CLIENT_ONLY_TYPES'),
      source.indexOf(']);', source.indexOf('const CLIENT_ONLY_TYPES')),
    );
    expect(clientOnly).toContain("'follow_request'");
  });

  it('still opens Your circle after the request is answered', () => {
    // The trigger clears is_actionable once answered; the button must not go with it.
    const screen = notificationsScreen();
    expect(screen).toMatch(/const opensSomewhere = [\s\S]*n\.actionable \|\| n\.type === 'follow_request'/);
    expect(screen).not.toContain('selectedNotification.actionable &&');
    expect(screen).toContain("'Open Your Circle'");
  });

  it('never outlives the request: answered marks it read, cancelled deletes it', () => {
    const sql = migration();
    expect(sql).toContain('AFTER INSERT OR UPDATE OF status OR DELETE ON public.client_follows');
    expect(sql).toMatch(/OLD\.status = 'pending'[\s\S]*DELETE FROM public\.notifications/);
    expect(sql).toMatch(/SET is_read = true, is_actionable = false/);
  });
});

describe('notification routing — someone joined the waitlist', () => {
  const migration = () => read('supabase', 'migrations', '20261118220000_waitlist_joined_notification.sql');
  const check = () => {
    const sql = migration();
    const from = sql.slice(sql.indexOf('ADD CONSTRAINT notifications_type_check'));
    return new Set([...from.slice(0, from.indexOf(']::text[]')).matchAll(/'(\w+)'/g)].map(m => m[1]));
  };

  it('declares waitlist_joined everywhere a notification type has to exist', () => {
    // Memory: new-notification-type-is-four-places.
    expect(check()).toContain('waitlist_joined');
    expect(read('src', 'types', 'database.ts')).toContain('| "waitlist_joined"');
    expect(notificationsScreen()).toContain("'waitlist_joined'");
    expect(tapHandler()).toContain("'waitlist_joined'");
    expect(edgeFunction()).toContain("waitlist_joined: 'providerWaitlist'");
  });

  it('keeps every type the previous check allowed', () => {
    const sql = read('supabase', 'migrations', '20261109190000_follow_request_notification.sql');
    const from = sql.slice(sql.indexOf('ADD CONSTRAINT notifications_type_check'));
    const before = [...from.slice(0, from.indexOf(']')).matchAll(/'(\w+)'/g)].map(m => m[1]);
    expect(before.length).toBeGreaterThan(50);
    for (const type of before) expect(check()).toContain(type);
  });

  it('never stops the client joining when the notification fails', () => {
    expect(migration()).toMatch(/EXCEPTION WHEN OTHERS THEN\s+--[^\n]*\n\s+RAISE WARNING/);
    expect(migration()).toContain('AFTER INSERT ON public.provider_waitlist');
  });

  it('leads with the service and their place in line, as the app words it', () => {
    // User's pick 2026-11-18: "Mini Manicure · 3rd in line" / "Faith joined your waitlist."
    expect(migration()).toContain("' in line'");
    expect(migration()).toContain("v_who || ' joined your waitlist.'");
  });

  it('tells the provider once a day about the same person rejoining', () => {
    expect(migration()).toContain("n.created_at > now() - interval '24 hours'");
  });

  it('opens the provider’s To Do tab, where their waitlist is', () => {
    expect(tapHandler()).toMatch(/waitlist_joined[\s\S]{0,200}'BookingHistory', \{ initialTab: 'todo' \}/);
    expect(notificationsScreen()).toMatch(/waitlist_joined[\s\S]{0,200}'BookingHistory', \{ initialTab: 'todo' \}/);
  });

  it('has a switch in the provider’s notification settings', () => {
    expect(read('src', 'screens', 'provider', 'ProviderNotificationSettingsScreen.tsx')).toContain("key: 'providerWaitlist'");
  });
});

describe('notification type check — provider_no_show', () => {
  it('allows the type handle_booking_status_change writes when a client reports a missed appointment', () => {
    const sql = read('supabase', 'migrations', '20261118220000_waitlist_joined_notification.sql');
    const check = sql.slice(sql.indexOf('ADD CONSTRAINT notifications_type_check'));
    expect(check.slice(0, check.indexOf(']'))).toContain("'provider_no_show'");
  });
});

describe('notification routing — address not sent yet (Manual release)', () => {
  const migration = () => read('supabase', 'migrations', '20261126100000_address_release_reminder.sql');

  it('declares address_release_reminder everywhere a notification type has to exist', () => {
    expect(migration()).toContain("ARRAY['address_release_reminder']");
    expect(read('src', 'types', 'database.ts')).toContain('| "address_release_reminder"');
    expect(notificationsScreen()).toContain("notification.type === 'address_release_reminder'");
    expect(tapHandler()).toContain("'address_release_reminder'");
    // Muted by the same switch as the provider's other appointment reminders.
    expect(edgeFunction()).toContain("address_release_reminder: 'providerReminders'");
  });

  it('rebuilds the type check from live rather than from a copied list', () => {
    expect(migration()).toContain('pg_get_constraintdef(oid)');
    expect(migration()).toMatch(/< 50 THEN\s+RAISE EXCEPTION/);
  });

  it('reminds every provider on Manual whose address is still unsent, mobile included', () => {
    const sql = migration();
    expect(sql).toContain("p.address_release_policy = 'manual'");
    expect(sql).not.toContain('business_type');
    expect(sql).toContain('b.address_released_at IS NULL');
    expect(sql).toContain("b.status = 'confirmed'");
  });

  it('reminds 3 days, 1 day and 4 hours before, once each, in UK time', () => {
    const sql = migration();
    expect(sql).toContain("interval '72 hours'");
    expect(sql).toContain("interval '24 hours'");
    expect(sql).toContain("interval '4 hours'");
    expect(sql).toContain("AT TIME ZONE 'Europe/London'");
    expect(sql).toContain("n.metadata->>'stage' = s.stage");
    // A point that passed before the booking was confirmed is skipped, except the last.
    expect(sql).toContain("s.stage = '4h' OR COALESCE(b.confirmed_at, b.created_at) <= t.starts_at - s.lead");
  });

  it('runs on a cron that nobody but the database can call', () => {
    expect(migration()).toContain('REVOKE ALL ON FUNCTION public.process_address_release_reminders() FROM PUBLIC, anon, authenticated');
    expect(migration()).toContain("cron.schedule('address-release-reminders'");
  });
});

describe('notification routing — address still not sent: home-based only, and the client is told', () => {
  const migration = () => read('supabase', 'migrations', '20261126110000_address_reminder_home_based_and_client_notice.sql');

  it('reminds home-based providers only again', () => {
    // User 2026-11-26: a mobile provider's address never shows on the client's booking screen.
    expect(migration()).toContain("AND p.business_type = 'home_based'");
  });

  it('rebuilds the reminder function from live, guarded', () => {
    expect(migration()).toMatch(/md5\(pg_get_functiondef\('public\.process_address_release_reminders\(\)'::regprocedure\)\)\)\s+<> '[0-9a-f]{32}'/);
  });

  it('declares address_not_sent everywhere a notification type has to exist', () => {
    expect(migration()).toContain("ARRAY['address_not_sent']");
    expect(read('src', 'types', 'database.ts')).toContain('| "address_not_sent"');
    expect(notificationsScreen()).toContain("notification.type === 'address_not_sent'");
    expect(tapHandler()).toContain("type === 'address_not_sent'");
    expect(edgeFunction()).toContain("address_not_sent: 'bookingReminder'");
  });

  it('tells the client an hour after the provider’s last reminder, once, and asks them to message', () => {
    const sql = migration();
    expect(sql).toContain("r.metadata->>'stage' = '4h'");
    expect(sql).toContain("r.created_at <= now() - interval '1 hour'");
    expect(sql).toContain("n.type = 'address_not_sent'");
    expect(sql).toContain("'. Message them to ask for it.'");
    expect(sql).toContain("'client'");
  });

  it('opens the client’s chat with that provider', () => {
    expect(tapHandler()).toMatch(/type === 'address_not_sent'\) \{[\s\S]{0,900}'ProviderChat'/);
    expect(notificationsScreen()).toMatch(/notification\.type === 'address_not_sent'\) \{[\s\S]{0,1400}'ProviderChat'/);
  });
});
