import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";
import {
  getMaintenanceItems,
  getMyBookings,
  getMyExternalBookings,
  getProviderUpcomingBookings,
  getUpcomingMaintenanceCoverage,
} from "../services/databaseService";
import { groupMaintenanceItems } from "../features/maintenance/presentation";
import { dateToYMD } from "../utils/dateUtils";
import { logger } from "../utils/logger";
import {
  buildProviderTodayTimeline,
  buildRemindersTimeline,
  buildUpcomingTimeline,
  PROVIDER_SIGNED_OUT,
  REMINDERS_SIGNED_OUT,
  UPCOMING_SIGNED_OUT,
  type DueItem,
  type UpcomingCandidate,
  type WidgetEntry,
} from "./widgetProps";
/* eslint-disable @typescript-eslint/no-require-imports -- Widget factories must load only when ExpoWidgets native module exists. */
const isNative = Platform.OS === "ios" || Platform.OS === "android";
let clientVersion = 0;
let providerVersion = 0;

/** A provider's day plus tomorrow's first few, enough for the midnight entry. */
const PROVIDER_WIDGET_LIMIT = 40;

function widgets() {
  // Expo Go has no widget native module. Defer requiring the widget factories
  // so opening the ordinary app there still works.
  if (!isNative || !requireOptionalNativeModule("ExpoWidgets")) return null;
  return {
    upcoming: require("./UpcomingBooking")
      .default as typeof import("./UpcomingBooking").default,
    reminders: require("./BeautyReminders")
      .default as typeof import("./BeautyReminders").default,
    today: require("./ProviderToday")
      .default as typeof import("./ProviderToday").default,
  };
}

type Publishable<P> = {
  updateSnapshot(props: P): void;
  updateTimeline(entries: WidgetEntry<P>[]): void;
};

/** iOS runs the whole timeline by itself; Android shows the first entry until the app next opens. */
function publish<P>(widget: Publishable<P>, entries: WidgetEntry<P>[]): void {
  // The native store can refuse (iOS throws if the widget's layout isn't
  // registered yet). A widget hiccup must never take the app down with it.
  try {
    if (Platform.OS === "ios") widget.updateTimeline(entries);
    else if (entries[0]) widget.updateSnapshot(entries[0].props);
  } catch (error) {
    logger.warn("[Widgets] couldn't update a widget:", error);
  }
}

// Clearing goes through publish() too: on iOS a one-entry timeline replaces
// every entry already queued, so an old account's later entries can't return.
export function clearClientWidgets(): void {
  const widget = widgets();
  if (!widget) return;
  clientVersion += 1;
  const now = new Date();
  publish(widget.upcoming, [{ date: now, props: UPCOMING_SIGNED_OUT }]);
  publish(widget.reminders, [{ date: now, props: REMINDERS_SIGNED_OUT }]);
}

export function clearProviderWidgets(): void {
  const widget = widgets();
  if (!widget) return;
  providerVersion += 1;
  publish(widget.today, [{ date: new Date(), props: PROVIDER_SIGNED_OUT }]);
}

/** Publish only display fields to the OS widget store. Addresses, notes and payment data stay in-app. */
export async function syncClientWidgets(): Promise<void> {
  const widget = widgets();
  if (!widget) return;
  const version = ++clientVersion;
  const now = new Date();

  // Keep each widget independent: a maintenance read failure must not hide a valid booking.
  try {
    const [bookings, external] = await Promise.all([
      getMyBookings(),
      getMyExternalBookings(),
    ]);
    const candidates: UpcomingCandidate[] = [
      ...bookings
        .filter((b) =>
          ["pending", "confirmed", "upcoming", "in_progress"].includes(String(b.status)),
        )
        .map((b) => ({
          date: b.booking_date,
          time: b.booking_time,
          service: b.service_name_snapshot,
          provider: b.provider_name_snapshot,
          status: b.status === "pending" ? "requested" : "confirmed",
        })),
      ...external.map((b) => ({
        date: b.booking_date,
        time: b.start_time,
        service: b.service_label || "Appointment",
        provider: b.provider?.display_name || "your artist",
        status: "added by you",
      })),
    ];
    if (version !== clientVersion) return;
    publish(widget.upcoming, buildUpcomingTimeline(candidates, now));
  } catch (error) {
    logger.warn("[Widgets] booking refresh failed:", error);
  }

  try {
    const [items, coverage] = await Promise.all([
      getMaintenanceItems(),
      getUpcomingMaintenanceCoverage(),
    ]);
    const groups = groupMaintenanceItems(items, dateToYMD(now), {
      serviceIds: new Set(coverage.serviceIds),
      providerIds: new Set(coverage.providerIds),
    });
    const due: DueItem[] = [
      ...groups.needsAttention,
      ...groups.events.filter(
        (p) =>
          p.view.state === "overdue" ||
          p.view.state === "due_today" ||
          p.view.state === "due_soon",
      ),
    ]
      .filter((p) => !!p.item.dueOn)
      .map((p) => ({ title: p.item.title, dueOn: p.item.dueOn!, who: p.item.providerName }));
    if (version !== clientVersion) return;
    publish(widget.reminders, buildRemindersTimeline(due, now));
  } catch (error) {
    logger.warn("[Widgets] reminder refresh failed:", error);
  }
}

/**
 * The provider's own diary: today and the start of tomorrow. Only first
 * names, times and services leave the app; iOS greys the service out while
 * the phone is locked (see ProviderToday.ios.tsx).
 */
export async function syncProviderWidgets(providerId: string): Promise<void> {
  const widget = widgets();
  if (!widget) return;
  const version = ++providerVersion;
  const now = new Date();
  try {
    const bookings = await getProviderUpcomingBookings(providerId, dateToYMD(now), PROVIDER_WIDGET_LIMIT);
    if (version !== providerVersion) return;
    publish(widget.today, buildProviderTodayTimeline(bookings, now));
  } catch (error) {
    logger.warn("[Widgets] provider day refresh failed:", error);
  }
}
