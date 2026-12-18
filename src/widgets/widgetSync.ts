import { Platform } from "react-native";
import { requireOptionalNativeModule } from "expo";
import {
  getMaintenanceItems,
  getMyBookings,
  getMyExternalBookings,
  getUpcomingMaintenanceCoverage,
} from "../services/databaseService";
import { groupMaintenanceItems } from "../features/maintenance/presentation";
import { dateToYMD, toLocalDate } from "../utils/dateUtils";
import { logger } from "../utils/logger";
/* eslint-disable @typescript-eslint/no-require-imports -- Widget factories must load only when ExpoWidgets native module exists. */
const isNative = Platform.OS === "ios" || Platform.OS === "android";
let refreshVersion = 0;

function widgets() {
  // Expo Go has no widget native module. Defer requiring the widget factories
  // so opening the ordinary app there still works.
  if (!isNative || !requireOptionalNativeModule("ExpoWidgets")) return null;
  return {
    upcoming: require("./UpcomingBooking")
      .default as typeof import("./UpcomingBooking").default,
    reminders: require("./BeautyReminders")
      .default as typeof import("./BeautyReminders").default,
  };
}

export function clearHomeWidgets(): void {
  const widget = widgets();
  if (!widget) return;
  refreshVersion += 1;
  widget.upcoming.updateSnapshot({
    day: "—",
    month: "",
    service: "Open CERVICED",
    provider: "Sign in to see bookings",
    time: "",
    status: "",
  });
  widget.reminders.updateSnapshot({
    countdown: "—",
    lead: "Open CERVICED",
    due: "Sign in to see reminders",
    second: "",
  });
}

/** Publish only display fields to the OS widget store. Addresses, notes and payment data stay in-app. */
export async function syncHomeWidgets(): Promise<void> {
  const widget = widgets();
  if (!widget) return;
  const version = ++refreshVersion;
  const now = new Date();
  const today = dateToYMD(now);

  // Keep each widget independent: a maintenance read failure must not hide a valid booking.
  try {
    const [bookings, external] = await Promise.all([
      getMyBookings(),
      getMyExternalBookings(),
    ]);
    const candidates = [
      ...bookings
        .filter((b) =>
          ["pending", "confirmed", "upcoming", "in_progress"].includes(
            String(b.status),
          ),
        )
        .map((b) => ({
          date: b.booking_date,
          time: b.booking_time,
          service: b.service_name_snapshot,
          provider: b.provider_name_snapshot,
          status: b.status === "pending" ? "REQUESTED" : "CONFIRMED",
        })),
      ...external.map((b) => ({
        date: b.booking_date,
        time: b.start_time,
        service: b.service_label || "Appointment",
        provider: b.provider?.display_name || "Booked elsewhere",
        status: "ADDED BY YOU",
      })),
    ]
      .filter(
        (b) =>
          new Date(`${b.date}T${b.time || "00:00:00"}`).getTime() >=
          now.getTime(),
      )
      .sort((a, b) =>
        `${a.date}T${a.time}`.localeCompare(`${b.date}T${b.time}`),
      );
    const next = candidates[0];
    if (version !== refreshVersion) return;
    if (next) {
      const day = toLocalDate(next.date);
      widget.upcoming.updateSnapshot({
        day: String(day.getDate()),
        month: day.toLocaleString("en-GB", { month: "short" }).toUpperCase(),
        service: next.service,
        provider: next.provider,
        time: next.time
          ? new Date(`${next.date}T${next.time}`).toLocaleTimeString("en-GB", {
              hour: "numeric",
              minute: "2-digit",
            })
          : "",
        status: next.status,
      });
    } else {
      widget.upcoming.updateSnapshot({
        day: "—",
        month: "",
        service: "No upcoming bookings",
        provider: "Find your next service",
        time: "",
        status: "",
      });
    }
  } catch (error) {
    logger.warn("[Widgets] booking refresh failed:", error);
  }

  try {
    const [items, coverage] = await Promise.all([
      getMaintenanceItems(),
      getUpcomingMaintenanceCoverage(),
    ]);
    const groups = groupMaintenanceItems(items, today, {
      serviceIds: new Set(coverage.serviceIds),
      providerIds: new Set(coverage.providerIds),
    });
    const attention = [
      ...groups.needsAttention,
      ...groups.events.filter(
        (p) =>
          p.view.state === "overdue" ||
          p.view.state === "due_today" ||
          p.view.state === "due_soon",
      ),
    ].sort((a, b) => (a.item.dueOn ?? "").localeCompare(b.item.dueOn ?? ""));
    const lead = attention[0];
    const second = attention[1];
    if (version !== refreshVersion) return;
    const daysUntil = lead?.item.dueOn
      ? Math.round(
          (toLocalDate(lead.item.dueOn).getTime() -
            toLocalDate(today).getTime()) /
            86400000,
        )
      : null;
    const countdown =
      daysUntil === null
        ? "✓"
        : daysUntil < 0
          ? "OVERDUE"
          : daysUntil === 0
            ? "TODAY"
            : daysUntil === 1
              ? "1 DAY"
              : `${daysUntil} DAYS`;
    widget.reminders.updateSnapshot({
      countdown,
      lead: lead?.item.title ?? "All clear",
      // Absolute dates remain truthful if Android cannot refresh while the app is closed.
      due: lead?.item.dueOn
        ? `Due ${toLocalDate(lead.item.dueOn).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}`
        : "Nothing due soon",
      second: second
        ? `${second.item.title} · ${second.item.dueOn ? toLocalDate(second.item.dueOn).toLocaleDateString("en-GB", { day: "numeric", month: "short" }) : ""}`
        : "",
    });
  } catch (error) {
    logger.warn("[Widgets] reminder refresh failed:", error);
  }
}
