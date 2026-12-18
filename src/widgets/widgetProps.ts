import { dateToYMD, formatTime12Safe, toLocalDate } from "../utils/dateUtils";

/**
 * What each home-screen widget shows, worked out ahead of time.
 *
 * Widgets can't fetch or sign in, so the app hands them finished text. iOS
 * also takes a timeline: a list of (moment, text) pairs it switches between
 * on its own. Each builder here returns those entries, so "next appointment",
 * "you're due in 4 days" and "next client" stay true while the app is closed.
 * Android takes only the first entry and refreshes when the app next opens.
 *
 * Pure: no Supabase, no native modules, so it's unit-tested directly.
 */

export type WidgetEntry<P> = { date: Date; props: P };

/** iOS caps how many entries a timeline should hold; keep well under it. */
const MAX_ENTRIES = 24;

const WEEKDAYS = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];

/** A booking's start as a local Date, or null when its date/time won't parse. */
export function startOf(date: string, time: string | null | undefined): Date | null {
  const day = toLocalDate(date);
  if (Number.isNaN(day.getTime())) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(time ?? "");
  if (match) day.setHours(Number(match[1]), Number(match[2]), 0, 0);
  return day;
}

function nextMidnight(from: Date, plusDays = 1): Date {
  const d = new Date(from);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + plusDays);
  return d;
}

function shortDate(ymd: string): string {
  return toLocalDate(ymd).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Moments the widget's text changes, soonest first, de-duplicated, capped. */
function moments(now: Date, changes: (Date | null)[]): Date[] {
  const seen = new Set<number>();
  return [now, ...changes]
    .filter((d): d is Date => !!d && d.getTime() >= now.getTime())
    .sort((a, b) => a.getTime() - b.getTime())
    .filter((d) => (seen.has(d.getTime()) ? false : (seen.add(d.getTime()), true)))
    .slice(0, MAX_ENTRIES);
}

// ─── Client: next appointment ────────────────────────────────────────────────

export type UpcomingBookingProps = {
  /** "THU"; "" when nothing is booked (the layout shows its empty state). */
  weekday: string;
  day: string;
  month: string;
  service: string;
  /** "with Amara · 2:30pm" */
  detail: string;
  /** "confirmed", "requested", "added by you" */
  status: string;
};

export type UpcomingCandidate = {
  date: string;
  time: string | null;
  service: string;
  provider: string;
  status: string;
};

export const UPCOMING_EMPTY: UpcomingBookingProps = {
  weekday: "",
  day: "",
  month: "",
  service: "Nothing booked",
  detail: "Your saved looks are waiting",
  status: "",
};

export const UPCOMING_SIGNED_OUT: UpcomingBookingProps = {
  ...UPCOMING_EMPTY,
  service: "Open CERVICED",
  detail: "Sign in to see your next appointment",
};

function upcomingProps(next: UpcomingCandidate | undefined): UpcomingBookingProps {
  if (!next) return UPCOMING_EMPTY;
  const day = toLocalDate(next.date);
  const time = formatTime12Safe(next.time);
  return {
    weekday: day.toLocaleDateString("en-GB", { weekday: "short" }).toUpperCase(),
    day: String(day.getDate()),
    month: day.toLocaleDateString("en-GB", { month: "short" }).toUpperCase(),
    service: next.service,
    detail: `with ${next.provider}${time ? ` · ${time}` : ""}`,
    status: next.status,
  };
}

/** One entry now, then one as each appointment begins, so the next one shows. */
export function buildUpcomingTimeline(
  candidates: UpcomingCandidate[],
  now: Date,
): WidgetEntry<UpcomingBookingProps>[] {
  const timed = candidates
    .map((c) => ({ c, start: startOf(c.date, c.time) }))
    .filter((x): x is { c: UpcomingCandidate; start: Date } => !!x.start && x.start.getTime() >= now.getTime())
    .sort((a, b) => a.start.getTime() - b.start.getTime());
  // A minute after each start that appointment has begun, so the one after it shows.
  const changes = timed.map((x) => new Date(x.start.getTime() + 60_000));
  return moments(now, changes).map((at) => ({
    date: at,
    props: upcomingProps(timed.find((x) => x.start.getTime() >= at.getTime())?.c),
  }));
}

// ─── Client: what's due ──────────────────────────────────────────────────────

export type BeautyRemindersProps = {
  /** "you're due", "you're overdue", "all clear" */
  heading: string;
  /** "4", "today", "" */
  count: string;
  /** "days", "day", "days ago", "" */
  unit: string;
  lead: string;
  /** "22 Dec · Mia", or a hint when nothing is due */
  due: string;
  /** The next thing after the lead, "Brow tint · 3 Jan", or "" */
  second: string;
};

export type DueItem = { title: string; dueOn: string; who?: string | null };

export const REMINDERS_CLEAR: BeautyRemindersProps = {
  heading: "all clear",
  count: "",
  unit: "",
  lead: "Nothing due soon",
  due: "Your Beauty Profile keeps count",
  second: "",
};

export const REMINDERS_SIGNED_OUT: BeautyRemindersProps = {
  ...REMINDERS_CLEAR,
  heading: "",
  lead: "Open CERVICED",
  due: "Sign in to see what's due",
};

function remindersProps(items: DueItem[], on: Date): BeautyRemindersProps {
  const [lead, second] = items;
  if (!lead) return REMINDERS_CLEAR;
  const today = toLocalDate(dateToYMD(on));
  const days = Math.round((toLocalDate(lead.dueOn).getTime() - today.getTime()) / 86400000);
  const when =
    days < 0
      ? { heading: "you're overdue", count: String(-days), unit: days === -1 ? "day ago" : "days ago" }
      : days === 0
        ? { heading: "you're due", count: "today", unit: "" }
        : { heading: "you're due", count: String(days), unit: days === 1 ? "day" : "days" };
  return {
    ...when,
    lead: lead.title,
    due: `${shortDate(lead.dueOn)}${lead.who ? ` · ${lead.who}` : ""}`,
    second: second ? `${second.title} · ${shortDate(second.dueOn)}` : "",
  };
}

/** Items soonest first. One entry now and one each midnight for a week, so the count stays right. */
export function buildRemindersTimeline(items: DueItem[], now: Date): WidgetEntry<BeautyRemindersProps>[] {
  const sorted = [...items].sort((a, b) => a.dueOn.localeCompare(b.dueOn));
  const days = Array.from({ length: 7 }, (_, i) => nextMidnight(now, i + 1));
  return moments(now, days).map((at) => ({ date: at, props: remindersProps(sorted, at) }));
}

// ─── Provider: today ─────────────────────────────────────────────────────────

export type ProviderTodayProps = {
  /** "thursday" */
  dayName: string;
  /** "4 clients", "1 client", "nothing booked" */
  count: string;
  /** The next client still to come today; nextTime "" when the day is done or empty. */
  nextTime: string;
  nextName: string;
  nextService: string;
  /** "requested" when the next one still needs accepting, else "" */
  nextTag: string;
  /** "then 1:30pm, 3:00pm" for the medium size */
  later: string;
  /** Up to three after the next one, for the large size. "" when unused. */
  t1: string; n1: string; s1: string;
  t2: string; n2: string; s2: string;
  t3: string; n3: string; s3: string;
  /** "+2 more" when today runs past what fits */
  more: string;
  url: string;
};

export type ProviderBookingLike = {
  id: string;
  booking_date: string;
  booking_time: string | null;
  customer_name: string | null;
  service_name_snapshot: string | null;
  status: string;
};

export const PROVIDER_TODAY_URL = "cerviced://widget/today";

const NO_ROWS = { t1: "", n1: "", s1: "", t2: "", n2: "", s2: "", t3: "", n3: "", s3: "" };

export const PROVIDER_SIGNED_OUT: ProviderTodayProps = {
  dayName: "today",
  count: "",
  nextTime: "",
  nextName: "Open CERVICED",
  nextService: "Sign in to see your day",
  nextTag: "",
  later: "",
  ...NO_ROWS,
  more: "",
  url: PROVIDER_TODAY_URL,
};

function firstName(full: string | null): string {
  return full?.trim().split(/\s+/)[0] || "A client";
}

function providerTodayProps(bookings: ProviderBookingLike[], at: Date): ProviderTodayProps {
  const ymd = dateToYMD(at);
  const today = bookings
    .filter((b) => b.booking_date === ymd)
    .map((b) => ({ b, start: startOf(b.booking_date, b.booking_time) }))
    .sort((a, b) => (a.start?.getTime() ?? 0) - (b.start?.getTime() ?? 0));
  const ahead = today.filter((x) => (x.start?.getTime() ?? 0) >= at.getTime());
  const [next, ...rest] = ahead;
  const time = (b: ProviderBookingLike) => formatTime12Safe(b.booking_time) ?? "";
  const rows = rest.slice(0, 3);
  const row = (i: number) => rows[i]?.b;
  const base = {
    dayName: WEEKDAYS[at.getDay()]!,
    count: today.length === 0 ? "nothing booked" : today.length === 1 ? "1 client" : `${today.length} clients`,
    later: rest.length ? `then ${rest.slice(0, 3).map((x) => time(x.b)).join(", ")}` : "",
    t1: row(0) ? time(row(0)!) : "", n1: row(0) ? firstName(row(0)!.customer_name) : "", s1: row(0)?.service_name_snapshot ?? "",
    t2: row(1) ? time(row(1)!) : "", n2: row(1) ? firstName(row(1)!.customer_name) : "", s2: row(1)?.service_name_snapshot ?? "",
    t3: row(2) ? time(row(2)!) : "", n3: row(2) ? firstName(row(2)!.customer_name) : "", s3: row(2)?.service_name_snapshot ?? "",
    more: rest.length > 3 ? `+${rest.length - 3} more` : "",
  };
  if (!next) {
    return {
      ...base,
      nextTime: "",
      nextName: today.length ? "That's everyone" : "A free day",
      nextService: today.length ? "No one else booked today" : "No clients booked today",
      nextTag: "",
      url: PROVIDER_TODAY_URL,
    };
  }
  return {
    ...base,
    nextTime: time(next.b),
    nextName: firstName(next.b.customer_name),
    nextService: next.b.service_name_snapshot ?? "",
    nextTag: next.b.status === "pending" ? "requested" : "",
    url: `${PROVIDER_TODAY_URL}/${encodeURIComponent(next.b.id)}/${next.b.booking_date}`,
  };
}

/**
 * Bookings from today onwards, soonest first. One entry now, one as each of
 * today's clients starts (so "next" moves on), and one at midnight for
 * tomorrow's day.
 */
export function buildProviderTodayTimeline(
  bookings: ProviderBookingLike[],
  now: Date,
): WidgetEntry<ProviderTodayProps>[] {
  const midnight = nextMidnight(now);
  const changes = bookings
    .map((b) => startOf(b.booking_date, b.booking_time))
    .filter((d): d is Date => !!d && d.getTime() < nextMidnight(now, 2).getTime())
    // A minute after a start, that client counts as begun and the next one shows.
    .map((d) => new Date(d.getTime() + 60_000));
  return moments(now, [midnight, ...changes]).map((at) => ({ date: at, props: providerTodayProps(bookings, at) }));
}
