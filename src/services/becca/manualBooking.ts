import { dateToYMD } from "../../utils/dateUtils";
import { resolveDate } from "./entityResolver";
import { askChip, navChip } from "./capabilities/shared";
import type { ChatSuggestion } from "./types";

export type Collection = "full" | "partial" | "none";
export type ManualBookingDraft = { date?: string; time?: string; collection?: Collection };

export function bookingReply(message: string, now: Date, prior?: ManualBookingDraft) {
  const draft = { ...prior };
  const input = message.trim().toLowerCase();
  const day = resolveDate(input, now)?.value;
  const numeric = input.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/);
  const iso = input.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0];
  const ymd = numeric ? `${numeric[3]}-${numeric[2]!.padStart(2, "0")}-${numeric[1]!.padStart(2, "0")}`
    : iso ?? (day?.ymd === day?.endYmd ? day?.ymd : undefined);
  if (ymd) {
    if (dateToYMD(new Date(ymd + "T12:00:00")) === ymd && ymd >= dateToYMD(now)) draft.date = ymd;
    else delete draft.date;
  }
  const clock = input.match(/\b(\d{1,2})(?::([0-5]\d))?\s*(am|pm)\b/) ?? input.match(/\b([01]?\d|2[0-3]):([0-5]\d)\b/);
  if (clock) {
    const hour = Number(clock[1]);
    if (!clock[3] || (hour >= 1 && hour <= 12)) {
      const h = clock[3] ? hour % 12 + (clock[3] === "pm" ? 12 : 0) : hour;
      draft.time = `${String(h).padStart(2, "0")}:${clock[2] ?? "00"}`;
    }
  }
  const payment = /\b(?:not paid|unpaid|not collected|no payment|nothing collected|not yet)\b/.test(input) ? "none"
    : /\b(?:deposit paid|deposit only|partial|part paid|partly paid|partially paid)\b/.test(input) ? "partial"
    : /\b(?:paid in full|fully paid|full payment collected)\b/.test(input) ? "full"
    : prior?.date && prior.time && /^(yes|no)[.!]?$/.test(input) ? input.startsWith("y") ? "full" : "none"
    : undefined;
  if (payment) draft.collection = payment;
  if (prior && !payment && !clock && !ymd && !day && !/^\d{1,2}$/.test(input)) return undefined;
  if (draft.date && draft.time && new Date(`${draft.date}T${draft.time}:00`) <= now) delete draft.time;

  const suggestions: ChatSuggestion[] = [];
  let text: string;
  if (!draft.date || !draft.time) {
    text = !draft.date && !draft.time ? "What date and time should I put in Add Booking? Try “tomorrow at 2 pm” or “24/12/2026 at 14:00”."
      : !draft.date ? `What date is the ${draft.time} appointment? Try “tomorrow” or DD/MM/YYYY.`
      : `What time on ${draft.date}? Choose a future time, like 2 pm or 14:30.`;
  } else if (!draft.collection) {
    text = `For ${draft.date} at ${draft.time}, have you already collected payment?`;
    suggestions.push(askChip("full", "Yes, in full", "Paid in full"), askChip("part", "Part payment", "Part paid"), askChip("none", "Not yet", "Not yet"));
  } else {
    text = `${draft.date} at ${draft.time}. I’ll carry your payment answer into Add Booking. Choose the client and service there, then check availability and confirm. Nothing’s booked yet.`;
  }
  if (!prior && /\bwalk[ -]?ins?\b/.test(input)) {
    text += " You can also turn on **Walk-ins welcome** in your settings.";
    suggestions.push(navChip("walk-ins", "Walk-ins setting", "bookingRules"));
  }
  const open = navChip("addBooking", "Open Add Booking", "addBooking", draft);
  if (draft.collection || !draft.date || !draft.time) suggestions.unshift(open);
  return { text, suggestions, draft };
}
