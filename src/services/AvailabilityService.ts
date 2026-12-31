// src/services/AvailabilityService.ts
// Manages provider availability and prevents double-booking

import {
  getAvailabilityDateBundle,
  getAvailabilityEmergencyPolicyRow,
  getAvailabilityDateExceptions,
  getAvailabilityNoticeSettings,
  getAvailabilityProviderCore,
  getAvailabilityServiceBufferRows,
  getBookableServiceIds,
  getMyUpcomingBookedSpans,
  getAvailabilityWeeklyScheduleRows,
  getProviderBusySpans,
  getProviderBookingHorizon,
  getServicesOpenWithin,
  resolveActiveProviderIdByDisplayName,
} from './databaseService';
import type { ClientBookedSpan } from './databaseService';
import type { BookingConflictResult } from '../types/booking';
import { logger } from '../utils/logger';
import { bookableDayCount, isBeyondHorizon, type BookingHorizonSettings } from '../utils/bookingHorizon';
import { formatTime12, formatShortDate } from '../utils/dateUtils';
import { formatLatestStart, latestStartMinutes, startsTooLate } from '../utils/latestStart';
import { fitsWorkingDay, type MinuteWindow } from '../utils/workingDayFit';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Cache provider UUID lookups for the session so we don't query on every slot
const _providerIdCache = new Map<string, string | null>();

/**
 * Why a slot is offered only as a request rather than an ordinary booking.
 * Each value maps 1:1 to one providers.allow_*_requests opt-in and to one
 * rejection in enforce_booking_bookability() — see
 * supabase/migrations/20260821143821_emergency_booking_requests.sql.
 */
export type EmergencyReason =
  | 'outside_hours'
  | 'blocked_date'
  | 'short_notice'
  | 'beyond_window';

export interface TimeSlot {
  time: string;
  isBooked: boolean;
  bookingId?: string | undefined;
  /** True when this provider's own scheduling rules exclude this time and
   *  they've opted into being asked anyway. The slot is bookable, but it
   *  always lands as a request the provider has to accept — never
   *  auto-confirmed, whatever their auto_accept_bookings setting says. */
  isByRequest?: boolean | undefined;
  /** Every rule this time breaks, so the confirmation can name the actual
   *  reason ("outside their working hours") rather than a generic warning.
   *  Non-empty exactly when isByRequest is true. */
  requestReasons?: EmergencyReason[] | undefined;
  /** Why this time cannot be booked at all, for the pickers that show the
   *  day's whole shape rather than only what's left of it. Only ever set
   *  when getAvailableSlots was called with `includeUnbookable` — every
   *  other caller still receives bookable times only, so nothing that books
   *  has to learn to skip these.
   *
   *  'tight' is deliberately separate from `isBooked`: the time itself is
   *  free, but this service can't fit between the bookings around it (its
   *  length, or the cleanup buffers either side, run into one). Collapsing
   *  the two made the picker cross out a time nobody had taken, which reads
   *  as "another client has this" rather than "their day is too tight". */
  unbookable?: 'past' | 'notice' | 'tight' | undefined;
}

/** A provider's emergency-request opt-ins, as stored on their row.
 *
 *  There is deliberately no bound on WHICH hours a request may reach. The
 *  provider's working hours are what the client is shown as bookable;
 *  everything outside them is requestable once the provider opts in, and the
 *  provider answers each one. An earlier version bounded requests to the
 *  provider's own weekly envelope widened by a fixed extension — which banned
 *  a 4am bridal call, the single most common genuine out-of-hours booking in
 *  this industry, because the bound was inferred from hours that describe a
 *  NORMAL week. An emergency request is by definition not that. */
export interface EmergencyRequestPolicy {
  outsideHours: boolean;
  blockedDates: boolean;
  shortNotice: boolean;
  beyondWindow: boolean;
  /** How far before that day's opening / after that day's closing a request
   *  may be offered, in minutes. `null` means any time and is the default —
   *  it is a real answer, not a missing one, and must never be substituted
   *  with a number. Provider-stated, measured from the DAY's own hours, and
   *  not enforced server-side: the provider approves every request anyway. */
  beforeMins: number | null;
  afterMins: number | null;
}

/** Nothing allowed — the shape every provider starts on, and the safe answer
 *  whenever the policy can't be read. */
const NO_EMERGENCY_REQUESTS: EmergencyRequestPolicy = {
  outsideHours: false,
  blockedDates: false,
  shortNotice: false,
  beyondWindow: false,
  beforeMins: null,
  afterMins: null,
};

export const readEmergencyPolicy = (row: Record<string, unknown> | null): EmergencyRequestPolicy => ({
  outsideHours: row?.['allow_out_of_hours_requests'] === true,
  blockedDates: row?.['allow_blocked_date_requests'] === true,
  shortNotice:  row?.['allow_short_notice_requests'] === true,
  beyondWindow: row?.['allow_beyond_window_requests'] === true,
  // NULL means "any time", and is the default — see
  // providers.request_window_before_mins.
  beforeMins: toWindowMins(row?.['request_window_before_mins']),
  afterMins:  toWindowMins(row?.['request_window_after_mins']),
});

export const takesEmergencyRequests = (policy: EmergencyRequestPolicy): boolean =>
  policy.outsideHours || policy.blockedDates || policy.shortNotice || policy.beyondWindow;

/** A request-window bound in minutes, or null for "any time". Anything
 *  unparseable is null rather than 0: guessing a ceiling of zero would
 *  silently switch out-of-hours requests off for that provider. */
export const toWindowMins = (value: unknown): number | null => {
  if (value === null || value === undefined) return null;
  const mins = Number(value);
  return Number.isFinite(mins) && mins >= 0 ? mins : null;
};

/** One by-request time, with its start pre-parsed to minutes since midnight. */
export interface RequestCandidate {
  time: string;
  reasons: EmergencyReason[];
  mins: number;
}

export type SnapResult =
  | { kind: 'snapped'; slot: RequestCandidate }
  | { kind: 'none' }
  | { kind: 'out-of-range'; earliest: RequestCandidate; latest: RequestCandidate };

/**
 * Resolve a freely-picked time to the nearest time the provider actually
 * offers. `candidates` must be sorted by `mins`.
 *
 * Snapping exists because offers sit on the provider's slot grid and a wheel
 * doesn't — 4:07 is never a candidate, 4:00 is. The snap cannot smuggle
 * anything past the client: EmergencyBookingPrompt restates the resolved time
 * and won't proceed without an explicit tick.
 *
 * Outside the offered range is REFUSED rather than snapped to whichever end is
 * nearest. A client asking for 4am when the provider's stated request window
 * starts at 8am must be told that, not silently handed 8am — the whole point
 * of asking for a specific time is that the specific time is what they need.
 */
export const snapToRequestable = (pickedMins: number, candidates: RequestCandidate[]): SnapResult => {
  const earliest = candidates[0];
  const latest = candidates[candidates.length - 1];
  if (!earliest || !latest) return { kind: 'none' };
  if (pickedMins < earliest.mins || pickedMins > latest.mins) {
    return { kind: 'out-of-range', earliest, latest };
  }
  let best = earliest;
  for (const candidate of candidates) {
    if (Math.abs(candidate.mins - pickedMins) < Math.abs(best.mins - pickedMins)) best = candidate;
  }
  return { kind: 'snapped', slot: best };
};

/**
 * Whether one candidate start is offerable, and under what reasons.
 * Returns null when it must not be offered at all.
 *
 * `reasons` is what the DATE and the working hours already established
 * (blocked / beyond-window / outside-hours). This adds the two time-relative
 * rules on top:
 *
 *   - a start already in the past is never offered — no opt-in reaches past
 *     that, and the trigger rejects an elapsed same-day time unconditionally;
 *   - a start inside the provider's minimum notice is offered only if they
 *     take short-notice requests, and then only AS one.
 *
 * Exported for its own test: the ordering here is easy to get subtly wrong,
 * and getting it wrong means offering a time the database then rejects.
 */
export const resolveSlotOffer = (
  reasons: EmergencyReason[],
  startMs: number,
  nowMs: number,
  earliestStartMs: number,
  allowShortNotice: boolean,
): EmergencyReason[] | null => {
  if (startMs < nowMs) return null;
  if (startMs >= earliestStartMs) return reasons;
  return allowShortNotice ? [...reasons, 'short_notice'] : null;
};

/** Human-readable reason, for the client-facing confirmation. */
export const describeEmergencyReason = (reason: EmergencyReason, providerName: string): string => {
  switch (reason) {
    case 'outside_hours': return `outside ${providerName}'s working hours`;
    case 'blocked_date':  return `on a date ${providerName} has marked unavailable`;
    case 'short_notice':  return `at shorter notice than ${providerName} normally accepts`;
    case 'beyond_window': return `further ahead than ${providerName} normally takes bookings`;
  }
};

export interface BookingConflict {
  hasConflict: boolean;
  conflictingBookingId?: string;
  message?: string;
}

/** Per-day state for the 7-day availability strip. */
export type AvailabilityDayState = 'open' | 'closed' | 'blocked' | 'full';

/**
 * Today's headline state. Mirrors AvailabilityDayState plus `unpublished`,
 * which has no per-day equivalent: it describes the provider as a whole
 * having no schedule at all rather than any one day being shut.
 */
export type AvailabilityState = AvailabilityDayState | 'unpublished';

export interface AvailabilityDay {
  date: string;      // 'YYYY-MM-DD'
  dayOfWeek: number; // 0=Sun
  label: string;     // single-letter strip label
  state: AvailabilityDayState;
  /** Last closing time that day, already 12h-formatted; null when not open. */
  closesAt: string | null;
}

export interface AvailabilitySummary {
  state: AvailabilityState;
  /** Primary line, e.g. "Open today until 6pm". */
  headline: string;
  /** Secondary line, e.g. "Next free Thu 2pm"; null when nothing to add. */
  detail: string | null;
  /** Seven days starting today; empty when the provider has no schedule. */
  days: AvailabilityDay[];
  nextFree: { date: string; time: string } | null;
}

/** One row of a provider's recurring weekly opening-hours listing. */
export interface WeeklyOpeningHoursDay {
  dayOfWeek: number; // 0=Sun..6=Sat
  label: string;      // full day name, e.g. "Monday"
  isOpen: boolean;
  /** 12h-formatted overall span, e.g. "9:00am - 6:00pm"; null when closed.
   *  A day with a split shift (e.g. a lunch break) collapses to its earliest
   *  start and latest end — this is an opening-hours listing, not a booking
   *  picker, so the gap in between isn't shown as a "break". */
  hours: string | null;
}

interface LegacyAvailabilityRow {
  day_of_week: number;
  open_time: string;
  close_time: string;
  is_closed: boolean;
}

interface AvailabilityWindowRow {
  day_of_week: number;
  start_time: string;
  end_time: string;
}

interface WeeklyScheduleRows {
  legacyRows: LegacyAvailabilityRow[];
  windowRows: AvailabilityWindowRow[];
}

const DAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
// Sun-indexed full names + Mon→Sun reading order — same convention as
// ProviderScheduleScreen's DAY_FULL/DISPLAY_ORDER, kept in sync deliberately
// so the client-facing weekly listing and the provider's own editor agree.
const DAY_FULL_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WEEK_DISPLAY_ORDER = [1, 2, 3, 4, 5, 6, 0];
const weeklyScheduleRequests = new Map<string, Promise<WeeklyScheduleRows>>();

const fetchWeeklyScheduleRows = async (
  providerId: string,
): Promise<WeeklyScheduleRows> => {
  const inFlight = weeklyScheduleRequests.get(providerId);
  if (inFlight) return inFlight;

  const request = (async (): Promise<WeeklyScheduleRows> => {
    return await getAvailabilityWeeklyScheduleRows(providerId);
  })();

  weeklyScheduleRequests.set(providerId, request);
  try {
    return await request;
  } finally {
    if (weeklyScheduleRequests.get(providerId) === request) {
      weeklyScheduleRequests.delete(providerId);
    }
  }
};

// Parse time string to minutes for comparison
export const parseTimeToMinutes = (timeStr: string): number => {
  const cleanTime = timeStr.trim().toUpperCase();
  const isPM = cleanTime.includes('PM');
  const isAM = cleanTime.includes('AM');

  const timeOnly = cleanTime.replace(/\s*(AM|PM)/gi, '').trim();
  const parts = timeOnly.split(':');

  if (parts.length !== 2) return 0;

  let hours = parseInt(parts[0] || '0');
  const minutes = parseInt(parts[1] || '0');

  if (isNaN(hours) || isNaN(minutes)) return 0;

  if (isPM && hours !== 12) hours += 12;
  else if (isAM && hours === 12) hours = 0;

  return hours * 60 + minutes;
};

/**
 * The earliest wall-clock instant a slot may start, as epoch ms.
 *
 * `now` is the floor even when the provider sets NO minimum notice — 0 is the
 * default every provider starts on (SchedulingScreen seeds '0' = "No
 * minimum"), and the old `noticeHrs > 0 ? cutoff : null` shape skipped the
 * filter entirely in that case. That meant today's already-past times stayed
 * in the picker: at 3pm the calendar still offered 9:00 AM, the auto-resolve
 * "earliest available slot" handed one straight to the client, and the
 * booking was only rejected later by checkNoticeWindow at checkout (or by the
 * enforce_booking_bookability trigger), with no way for them to tell why.
 */
export const earliestBookableStartMs = (noticeHrs: number | null | undefined): number =>
  Date.now() + Math.max(0, noticeHrs ?? 0) * 60 * 60 * 1000;

/** Epoch ms for a 'YYYY-MM-DD' + minutes-from-midnight pair. Built from local
 *  midnight then offset, the same construction the slot generators use —
 *  parsing "HH:MM AM/PM" into a Date directly isn't reliable across platforms. */
export const slotStartMs = (date: string, minutesFromMidnight: number): number => {
  const d = new Date(date + 'T00:00:00');
  d.setMinutes(minutesFromMidnight);
  return d.getTime();
};

// Parse duration string to minutes
// Sums EVERY component, not just the first: formatDuration() emits "1h 30min"
// for 90 minutes, and a first-match-only parse read that as 60 — silently
// dropping the minutes off every compound duration, so chained services were
// scheduled a flat hour apart regardless of how long they actually take.
export const parseDurationToMinutes = (duration: string): number => {
  const matches = [...duration.matchAll(/(\d+(?:\.\d+)?)\s*(hours|hour|hrs|hr|h|minutes|minute|mins|min|m)/gi)];
  if (matches.length === 0) return 60; // Default 1 hour

  const total = matches.reduce((sum, match) => {
    const amount = parseFloat(match[1] || '1');
    if (Number.isNaN(amount)) return sum;
    const unit = (match[2] || 'h').toLowerCase();
    return sum + (unit.startsWith('h') ? amount * 60 : amount);
  }, 0);

  return total > 0 ? Math.round(total) : 60;
};

// Check if two time ranges overlap
const doTimesOverlap = (
  start1: number,
  end1: number,
  start2: number,
  end2: number
): boolean => {
  return start1 < end2 && start2 < end1;
};

/**
 * Is this start time itself inside someone else's appointment?
 *
 * Deliberately narrower than "overlaps a busy span". A 2pm slot for a
 * 90-minute service runs into a 3pm appointment, but 2pm is not taken — the
 * service simply doesn't fit before it. The picker crosses out taken times,
 * and a strike-through is a claim that another client has that time, so only
 * this test may set it. Everything else that clashes is 'tight': greyed, but
 * not attributed to anyone.
 *
 * Spans arrive already padded with each booking's own buffers, so a start
 * that lands inside another booking's cleanup gap counts as taken. That is
 * the right way round: the provider is genuinely occupied then.
 */
export const isStartTaken = (
  busySpans: readonly { start: number; end: number }[],
  startMins: number,
): boolean => busySpans.some(span => span.start <= startMins && startMins < span.end);

// Parse "HH:MM" or "HH:MM:SS" 24-hour time to minutes
const parse24HTimeToMinutes = (timeStr: string): number => {
  const parts = timeStr.split(':');
  const h = parseInt(parts[0] ?? '0', 10);
  const m = parseInt(parts[1] ?? '0', 10);
  return (isNaN(h) ? 0 : h) * 60 + (isNaN(m) ? 0 : m);
};

// A day's stretches in minutes, for the working-day fit rule
// (utils/workingDayFit): one stretch normally, or a longer service running
// on into a break when it is longer than every stretch.
const toMinuteWindows = (windows: readonly WorkingWindow[]): MinuteWindow[] =>
  windows.map(w => ({ start: parse24HTimeToMinutes(w.start_time), end: parse24HTimeToMinutes(w.end_time) }));

const buildWeeklyOpeningHours = ({
  windowRows,
  legacyRows,
}: WeeklyScheduleRows): WeeklyOpeningHoursDay[] | null => {
  if (windowRows.length === 0 && legacyRows.length === 0) return null;

  const windowsByDow = new Map<number, AvailabilityWindowRow[]>();
  for (const row of windowRows) {
    const list = windowsByDow.get(row.day_of_week) ?? [];
    list.push(row);
    windowsByDow.set(row.day_of_week, list);
  }
  const legacyByDow = new Map<number, LegacyAvailabilityRow>();
  for (const row of legacyRows) legacyByDow.set(row.day_of_week, row);

  return WEEK_DISPLAY_ORDER.map((dow) => {
    const windows = windowsByDow.get(dow);
    if (windows && windows.length > 0) {
      const earliest = windows.reduce((left, right) =>
        parse24HTimeToMinutes(left.start_time) <= parse24HTimeToMinutes(right.start_time)
          ? left
          : right,
      );
      const latest = windows.reduce((left, right) =>
        parse24HTimeToMinutes(left.end_time) >= parse24HTimeToMinutes(right.end_time)
          ? left
          : right,
      );
      return {
        dayOfWeek: dow,
        label: DAY_FULL_NAMES[dow] ?? '',
        isOpen: true,
        hours: `${formatTime12(earliest.start_time)} - ${formatTime12(latest.end_time)}`,
      };
    }
    const legacy = legacyByDow.get(dow);
    if (legacy && !legacy.is_closed) {
      return {
        dayOfWeek: dow,
        label: DAY_FULL_NAMES[dow] ?? '',
        isOpen: true,
        hours: `${formatTime12(legacy.open_time)} - ${formatTime12(legacy.close_time)}`,
      };
    }
    return {
      dayOfWeek: dow,
      label: DAY_FULL_NAMES[dow] ?? '',
      isOpen: false,
      hours: null,
    };
  });
};

// Minutes-since-midnight -> "09:00am", the display format every slot/time
// string in this file already uses (see parseTimeToMinutes for the inverse).
const formatMinutesTo12h = (mins: number): string => {
  const h = Math.floor(mins / 60) % 24;
  const m = mins % 60;
  return formatTime12(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
};

// Generate time slots between open_time and close_time at a configurable interval
const generateSlotsFromRange = (openTime: string, closeTime: string, intervalMins = 60): string[] => {
  const openMins = parse24HTimeToMinutes(openTime);
  const closeMins = parse24HTimeToMinutes(closeTime);
  const step = [15, 30, 60].includes(intervalMins) ? intervalMins : 60;
  const slots: string[] = [];
  for (let mins = openMins; mins < closeMins; mins += step) {
    slots.push(formatMinutesTo12h(mins));
  }
  return slots;
};

// Local YYYY-MM-DD — date.toISOString() converts to UTC first, which shifts
// the calendar date by one for any non-zero UTC offset near midnight (e.g.
// UK BST is UTC+1, so local midnight is still "yesterday" in UTC). That
// wrong date then misses the actual day's bookings/overrides/blocked-date
// rows, which are keyed by local calendar date.
const toLocalDateStr = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export type WorkingWindow = { start_time: string; end_time: string };

/** A taken interval, in minutes since midnight, already buffer-padded. */
type BusySpan = { date: string; start: number; end: number };

/**
 * Every taken interval for a provider across a date range, buffer-padding
 * included.
 *
 * Goes through the get_provider_busy_spans RPC rather than reading `bookings`
 * directly. RLS grants SELECT on `bookings` only to the booking's own client
 * and to the owning provider, so a direct read from a client session browsing
 * someone else's provider returns ZERO rows — silently identical to "nothing
 * is booked". That is what made the slot picker offer already-taken slots as
 * free until checkout rejected them. The RPC is SECURITY DEFINER and returns
 * only date/start/end — no booking id, client or service.
 *
 * The spans are pre-padded from each booking's own stored
 * effective_start/effective_end, so callers must NOT re-apply a per-service
 * buffer on top; doing so would double-count the gap.
 *
 * Throws if the RPC is missing (i.e. provider_busy_spans_rpc.sql hasn't been
 * deployed) — callers decide whether to degrade. Failing loudly is deliberate:
 * silently treating an error as "no bookings" is exactly the bug being fixed.
 */
const fetchBusySpans = async (
  providerId: string,
  fromDate: string,
  toDate: string,
): Promise<BusySpan[]> => {
  const rows = await getProviderBusySpans(providerId, fromDate, toDate);
  return rows.map(r => ({
    date: r.booking_date,
    start: parse24HTimeToMinutes(r.busy_start),
    end: parse24HTimeToMinutes(r.busy_end),
  }));
};

/** Group busy spans by their date, for the multi-day callers. */
const groupBusyByDate = (spans: BusySpan[]): Map<string, BusySpan[]> => {
  const map = new Map<string, BusySpan[]>();
  for (const s of spans) {
    const list = map.get(s.date) ?? [];
    list.push(s);
    map.set(s.date, list);
  }
  return map;
};

/**
 * Date overrides replace the normal weekly hours. A closed override wins over
 * every other record; otherwise one or more override periods are the working
 * day. If a provider has not migrated yet we safely fall back to their legacy
 * single daily availability row.
 *
 * Exported because this precedence is the app's single definition of "when is
 * this provider actually working" — ProviderHomeScreen's schedule-issue check
 * resolves windows through this same function rather than re-deriving opening
 * hours from the legacy table, which would disagree with it for any provider
 * on multi-window days or date overrides.
 */
export const resolveWorkingWindows = (
  recurring: WorkingWindow[],
  overrideRows: { is_closed: boolean; start_time: string | null; end_time: string | null }[],
  legacy: { open_time: string; close_time: string; is_closed: boolean } | null,
): WorkingWindow[] => {
  if (overrideRows.some(row => row.is_closed)) return [];
  const overrides = overrideRows
    .filter((row): row is { is_closed: boolean; start_time: string; end_time: string } => !row.is_closed && !!row.start_time && !!row.end_time)
    .map(row => ({ start_time: row.start_time, end_time: row.end_time }));
  if (overrides.length > 0) return overrides;
  if (recurring.length > 0) return recurring;
  return legacy && !legacy.is_closed ? [{ start_time: legacy.open_time, end_time: legacy.close_time }] : [];
};

// Effective blocked span of a booking: [start - buffer_before, end + buffer_after).
// A service's own buffer overrides the provider's global buffer_mins; NULL on
// the service means "no override" (before -> 0, after -> providerBufferMins).
type ServiceBuffer = { before: number; after: number };

const bufferFromRow = (
  row: { buffer_before_mins: number | null; buffer_after_mins: number | null } | null | undefined,
  providerBufferMins: number
): ServiceBuffer => ({
  before: row?.buffer_before_mins ?? 0,
  after: row?.buffer_after_mins ?? providerBufferMins,
});

// Fetch buffer overrides for every distinct service_id among a set of bookings
const fetchBufferByServiceId = async (
  serviceIds: (string | null | undefined)[],
  providerBufferMins: number
): Promise<Map<string, ServiceBuffer>> => {
  const distinct = Array.from(new Set(serviceIds.filter((id): id is string => !!id)));
  const map = new Map<string, ServiceBuffer>();
  if (distinct.length === 0) return map;
  const data = await getAvailabilityServiceBufferRows(distinct);
  for (const row of data) {
    map.set(row.id, bufferFromRow(row, providerBufferMins));
  }
  return map;
};

// Each service's latest start in minutes (null = none). Same cached rows as
// fetchBufferByServiceId, so asking for both costs one query, not two.
const fetchLatestStartByServiceId = async (
  serviceIds: (string | null | undefined)[],
): Promise<Map<string, number | null>> => {
  const distinct = Array.from(new Set(serviceIds.filter((id): id is string => !!id)));
  const map = new Map<string, number | null>();
  if (distinct.length === 0) return map;
  const data = await getAvailabilityServiceBufferRows(distinct);
  for (const row of data) map.set(row.id, latestStartMinutes(row.latest_start_time));
  return map;
};

// Resolve a provider identifier to its UUID. Callers may pass either the
// real provider UUID (used as-is, no lookup) or a display name (looked up
// by exact case-insensitive match) — every entry point below accepts both,
// so callers holding a stable ID never have to round-trip through a name
// that can drift out of sync with the DB (see providerName vs
// providerDisplayName on cart items).
const resolveProviderId = async (providerIdOrName: string): Promise<string | null> => {
  if (UUID_RE.test(providerIdOrName)) return providerIdOrName;
  if (_providerIdCache.has(providerIdOrName)) return _providerIdCache.get(providerIdOrName) ?? null;
  const id = await resolveActiveProviderIdByDisplayName(providerIdOrName);
  _providerIdCache.set(providerIdOrName, id);
  return id;
};

/**
 * Has this slot simply gone? Nothing about the provider is involved — only
 * the date, the time and the clock — so this deliberately needs no lookup,
 * and callers run it BEFORE resolving a provider or reading their schedule.
 *
 * That ordering is the point. When this ran behind those reads, a cart item
 * sat on overnight was answered by whichever of them failed first, and the
 * client was told the provider wasn't taking bookings or didn't work that
 * day — claims about the provider, both usually false, for a problem that
 * was only ever the clock.
 *
 * Returns a BookingConflict to surface, or null when the time is still ahead.
 */
const checkElapsed = (date: string, time: string): BookingConflict | null => {
  // Same construction as the slot generators above: midnight on the date,
  // then offset by the slot's minutes-from-midnight. Parsing "HH:MM AM/PM"
  // into a Date directly isn't reliable across platforms.
  const slotStart = new Date(date + 'T00:00:00');
  if (Number.isNaN(slotStart.getTime())) return null;
  slotStart.setMinutes(parseTimeToMinutes(time));

  if (slotStart.getTime() < Date.now()) {
    return {
      hasConflict: true,
      message: 'That time has already passed — please pick a new slot.',
    };
  }
  return null;
};

/**
 * Re-checks the one time-relative rule a slot can fail purely because the
 * clock moved and the provider has a say in: it has fallen inside their
 * minimum-notice window. The other one — the time having passed outright —
 * is checkElapsed above, which runs first and needs no provider at all.
 *
 * getAvailableSlots() applies both when generating the picker, but only at
 * selection time — a cart item sat on overnight can name a slot that was
 * valid when picked. Without re-checking at checkout it sails through and is
 * only rejected by the enforce_booking_bookability trigger mid-hold, with no
 * way for the client to tell which appointment was at fault.
 *
 * Returns a BookingConflict to surface, or null when the slot is still fine.
 */
const checkNoticeWindow = async (
  providerId: string,
  date: string,
  time: string,
  // The client accepted an explicit short-notice request for this exact slot
  // and the provider takes them.
  allowShortNotice = false,
): Promise<BookingConflict | null> => {
  const slotStart = new Date(date + 'T00:00:00');
  if (Number.isNaN(slotStart.getTime())) return null;
  slotStart.setMinutes(parseTimeToMinutes(time));

  // display_name comes along on the read we're already doing — the message
  // below names the provider rather than saying "this provider", which reads
  // as a generic system error in a flow where the client knows exactly who
  // they're booking with.
  let row: Awaited<ReturnType<typeof getAvailabilityNoticeSettings>>;
  try {
    row = await getAvailabilityNoticeSettings(providerId);
  } catch (error) {
    logger.error('checkNoticeWindow: provider lookup failed', error);
    return null;
  }

  // Fails open by design — the server-side enforce_booking_bookability
  // trigger is the real gate, and blocking checkout on a transient read
  // would be worse than letting the trigger reject it. But log it: a
  // persistent failure here silently disables every provider's notice window
  // at the point where the client could still be given a clear message.
  const noticeHrs = row?.min_booking_notice_hrs ?? 0;
  if (noticeHrs <= 0 || allowShortNotice) return null;

  if (slotStart.getTime() < Date.now() + noticeHrs * 60 * 60 * 1000) {
    const who = row?.display_name?.trim() || 'This provider';
    return {
      hasConflict: true,
      message: `${who} needs at least ${noticeHrs}h notice — please pick a later slot.`,
    };
  }
  return null;
};

export type BackToBackSlot = { serviceId: string; time: string; endTime: string };

// Try to fit an ORDERED list of services back-to-back for one provider on
// one day — each service scheduled immediately after the previous one
// (respecting each service's own buffer, same rule as everywhere else in
// this file), so a client booking several services with the same provider
// doesn't have to individually pick non-conflicting times and hope they
// work. Returns null if the whole chain doesn't fit anywhere in the day's
// working hours without clashing with an existing booking.
// When `collectAll` is set it instead returns EVERY start time the chain fits
// at (for a picker), rather than returning at the first one.
async function findBackToBackSlotsForDate(
  providerId: string,
  services: { serviceId: string; duration?: string }[],
  date: string,
  collectAll?: false,
): Promise<BackToBackSlot[] | null>;
async function findBackToBackSlotsForDate(
  providerId: string,
  services: { serviceId: string; duration?: string }[],
  date: string,
  collectAll: true,
): Promise<BackToBackSlot[][] | null>;
async function findBackToBackSlotsForDate(
  providerId: string,
  services: { serviceId: string; duration?: string }[],
  date: string,
  collectAll = false,
): Promise<BackToBackSlot[] | BackToBackSlot[][] | null> {
  const allSchedules: BackToBackSlot[][] = [];
  const dateObj = new Date(date + 'T12:00:00');
  const dayOfWeek = dateObj.getDay();
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (dateObj < today) return null;

  const bundle = await getAvailabilityDateBundle(providerId, date);
  if (bundle.isBlocked) return null;

  const settings = bundle.settings;

  if (isBeyondHorizon(settings, date)) return null;

  const intervalMins = settings?.slot_interval_mins ?? 60;
  const bufferMins = settings?.buffer_mins ?? 0;
  // The single-service generators have always applied this; the chain-fit
  // path never did, so MultiBookingSheet's group picker offered today's
  // already-past starts AND starts inside the provider's notice window even
  // for a provider with a 24h minimum. Every one of those was rejected later
  // by the checkout hold, not at the point the client picked it.
  const earliestStart = earliestBookableStartMs(settings?.min_booking_notice_hrs);

  const windows = resolveWorkingWindows(
    bundle.windowRows.filter(row => row.day_of_week === dayOfWeek),
    bundle.overrides,
    bundle.legacyRows.find(row => row.day_of_week === dayOfWeek) ?? null,
  );
  if (windows.length === 0) return null;

  // Taken intervals via the RPC (already buffer-padded per booking). The
  // buffer lookup below is still needed, but only for the NEW chain's own
  // services — the existing bookings' padding is baked into their spans.
  const busySpans = await fetchBusySpans(providerId, date, date);

  const [bufferByServiceId, latestByServiceId] = await Promise.all([
    fetchBufferByServiceId(services.map(s => s.serviceId), bufferMins),
    fetchLatestStartByServiceId(services.map(s => s.serviceId)),
  ]);

  const chainDurations = services.map(s => (s.duration ? parseDurationToMinutes(s.duration) : 60));
  const chainBuffers = services.map(s => bufferByServiceId.get(s.serviceId) ?? { before: 0, after: bufferMins });
  const chainLatest = services.map(s => latestByServiceId.get(s.serviceId) ?? null);

  const dayWindows = toMinuteWindows(windows);
  for (const window of windows) {
    const candidateStarts = generateSlotsFromRange(window.start_time, window.end_time, intervalMins)
      .map(t => parseTimeToMinutes(t))
      .filter(mins => slotStartMs(date, mins) >= earliestStart);

    for (const start0 of candidateStarts) {
      const chain: { start: number; end: number }[] = [];
      let cursor = start0;
      let fits = true;
      for (let i = 0; i < services.length; i++) {
        const start = i === 0 ? cursor : cursor + chainBuffers[i - 1]!.after + chainBuffers[i]!.before;
        const end = start + chainDurations[i]!;
        // Inside a stretch, or into a break for a service longer than every
        // stretch: the same rule the bookability trigger checks per booking.
        if (!fitsWorkingDay(dayWindows, start, end)) { fits = false; break; }
        // Each service in the chain answers to its own latest start, so a
        // colour that must start by 2pm can't be pushed past it by the
        // service booked before it.
        if (startsTooLate(start, chainLatest[i]!)) { fits = false; break; }
        chain.push({ start, end });
        cursor = end;
      }
      if (!fits) continue;

      // The whole chain (buffer-padded at both ends) is treated as one solid
      // busy block — the provider is occupied for the gaps between chained
      // services too (cleanup/travel), so another client's booking can't
      // land in those gaps any more than it could inside a single service.
      const envelopeStart = chain[0]!.start - chainBuffers[0]!.before;
      const envelopeEnd = chain[chain.length - 1]!.end + chainBuffers[chainBuffers.length - 1]!.after;

      const conflict = busySpans.some(span =>
        doTimesOverlap(envelopeStart, envelopeEnd, span.start, span.end),
      );
      if (conflict) continue;

      const schedule = services.map((s, i) => ({
        serviceId: s.serviceId,
        time: formatMinutesTo12h(chain[i]!.start),
        endTime: formatMinutesTo12h(chain[i]!.end),
      }));
      if (!collectAll) return schedule;
      allSchedules.push(schedule);
    }
  }
  return collectAll ? (allSchedules.length > 0 ? allSchedules : null) : null;
}

/**
 * Every start time on `date` where the whole ordered chain fits, not just the
 * earliest one. Powers the cart's "reschedule this group to a new day" picker,
 * where the client chooses the start time rather than being handed the first
 * slot that happens to work. Returns null if nothing fits that day.
 */
const findAllBackToBackSlotsForDate = async (
  providerId: string,
  services: { serviceId: string; duration?: string }[],
  date: string,
): Promise<BackToBackSlot[][] | null> =>
  findBackToBackSlotsForDate(providerId, services, date, true) as Promise<BackToBackSlot[][] | null>;

export const AvailabilityService = {
  /**
   * Resolve a provider identifier (UUID or display name) to its real UUID,
   * or null if no matching active provider exists. Exposed so callers can
   * distinguish "this provider has no open hours today" (a real, resolved
   * provider with all-closed days) from "we couldn't find this provider at
   * all" (bad/stale name, inactive provider) — both currently look
   * identical downstream (an empty slot list) without this check.
   */
  async resolveProvider(providerIdOrName: string): Promise<string | null> {
    return resolveProviderId(providerIdOrName);
  },

  /**
   * How far ahead this provider can be booked (rolling window or monthly
   * release) — the inputs to utils/bookingHorizon, so a picker can say WHY
   * dates past the edge are empty and, for a monthly release, when they open.
   * Read from the same cached settings row the slot lookups use. Null when
   * the provider can't be resolved or read; callers just show nothing extra.
   */
  async getBookingHorizon(providerIdOrName: string): Promise<BookingHorizonSettings | null> {
    const providerId = providerIdOrName ? await resolveProviderId(providerIdOrName) : null;
    if (!providerId) return null;
    try {
      const settings = (await getAvailabilityProviderCore(providerId)).settings;
      return settings
        ? {
            booking_window_days: settings.booking_window_days,
            schedule_release_day: settings.schedule_release_day,
            schedule_release_time: settings.schedule_release_time,
          }
        : null;
    } catch (error) {
      logger.error('Error reading booking horizon:', error);
      return null;
    }
  },

  /**
   * A provider's emergency-request opt-ins. Exposed separately from
   * getAvailableSlots because callers that gate a DATE rather than a time
   * need it on its own — ModernBeautyCalendar, for one, refuses dates past
   * its maxDate before it ever asks for slots, so without this a provider
   * who allows beyond-window requests would still have those dates greyed
   * out in the picker.
   *
   * Fails closed: an unreadable policy is NO_EMERGENCY_REQUESTS, never a
   * permissive default.
   */
  async getEmergencyRequestPolicy(providerIdOrName: string): Promise<EmergencyRequestPolicy> {
    const providerId = providerIdOrName ? await resolveProviderId(providerIdOrName) : null;
    if (!providerId) return NO_EMERGENCY_REQUESTS;
    try {
      return readEmergencyPolicy(await getAvailabilityEmergencyPolicyRow(providerId));
    } catch (error) {
      logger.error('Error reading emergency-request policy:', error);
      return NO_EMERGENCY_REQUESTS;
    }
  },

  /**
   * Get available time slots for a provider on a specific date.
   * Reads the provider's real schedule from Supabase (provider_availability),
   * applies booking window / min notice / slot interval / buffer settings,
   * and conflict-checks against confirmed/pending Supabase bookings.
   * providerName accepts either the provider's UUID or their display name.
   *
   * Slots the provider's own rules exclude are normally not returned at all.
   * When the provider has opted into emergency requests (see
   * EmergencyRequestPolicy) those times come back instead with
   * isByRequest: true and the rules they break in requestReasons — bookable,
   * but only ever as a request the provider accepts.
   *
   * The provider's WORKING HOURS are the only thing that decides what is
   * ordinarily bookable. Everything outside them — the rest of the day, in
   * either direction — is requestable once they opt in, with no further
   * bound on the time of day. That is deliberate: any bound the app derives
   * is derived from hours describing a normal week, and would rule out the
   * 4am bridal call this feature exists to make possible. The provider
   * answers each request; that IS the filter.
   *
   * Two rules still hold regardless of any opt-in, and mirror
   * enforce_booking_bookability() exactly so the picker never offers a time
   * the database would then reject:
   *
   *   - a shut day (blocked, or a one-off closed override) answers to the
   *     blocked-date opt-in, not the out-of-hours one;
   *   - a time that has already passed is never offered.
   */
  async getAvailableSlots(
    providerName: string,
    date: string,
    serviceDuration?: string,
    serviceId?: string,
    /** Return the day's whole grid, with times that can no longer be booked
     *  marked `unbookable` instead of omitted. Off by default: a caller that
     *  BOOKS must never be handed one of these by accident. The client
     *  picker turns it on so a day that's over reads as "these were the
     *  times, they've gone" rather than as an empty screen. */
    includeUnbookable = false,
  ): Promise<TimeSlot[]> {
    try {
      // T12:00:00 keeps the weekday stable across timezones (bare YYYY-MM-DD
      // parses as UTC midnight — the previous day west of Greenwich)
      const dateObj = new Date(date + 'T12:00:00');
      const dayOfWeek = dateObj.getDay();

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (dateObj < today) return [];

      const durationMinutes = serviceDuration ? parseDurationToMinutes(serviceDuration) : 60;

      // ── Supabase path ──────────────────────────────────────────
      const providerId = providerName ? await resolveProviderId(providerName) : null;

      // No Supabase provider match — nothing to safely show. Falling back to
      // a generic schedule here would offer slots with zero conflict
      // protection, since there's no booking store left to check against.
      if (!providerId) return [];

      // Fetch scheduling settings + blocked date + day schedule + this
      // service's own buffer override in parallel. The two schedule reads
      // deliberately fetch the WHOLE week rather than just this weekday:
      // the working-hours resolution below needs the whole week's rows, and
      // at 7-14 rows that's cheaper than a second round trip.
      const bundle = await getAvailabilityDateBundle(providerId, date, serviceId);
      const settings = bundle.settings;
      const policy = readEmergencyPolicy(settings as unknown as Record<string, unknown> | null);

      // Rules this DATE already breaks, before any individual time is
      // considered. Each is either a hard stop or — with the matching
      // opt-in — a reason every slot on the day comes back as a request.
      const dateReasons: EmergencyReason[] = [];

      const overrideRows = bundle.overrides;
      const dayIsShut = bundle.isBlocked || overrideRows.some(row => row.is_closed);
      if (dayIsShut) {
        if (!policy.blockedDates) return [];
        dateReasons.push('blocked_date');
      }

      // Enforce booking window (rolling, or what a monthly release has
      // opened so far) — reject dates too far ahead
      if (isBeyondHorizon(settings, date)) {
        if (!policy.beyondWindow) return [];
        dateReasons.push('beyond_window');
      }

      const intervalMins = settings?.slot_interval_mins ?? 60;
      const step = [15, 30, 60].includes(intervalMins) ? intervalMins : 60;
      const bufferMins = settings?.buffer_mins ?? 0;
      const newBuffer = bufferFromRow(bundle.serviceBuffer, bufferMins);
      // The service's own latest start. A hard stop like the trigger's: a
      // later start is never offered, not even as a request.
      const latestStart = latestStartMinutes(bundle.serviceBuffer?.latest_start_time);

      // Enforce minimum notice — a slot starting sooner than this from now
      // isn't offered at all (matches the server-side enforce_booking_bookability
      // trigger, so the calendar never shows a time the DB will then reject),
      // unless the provider takes short-notice requests, in which case it's
      // offered as one. Floors at "now" regardless of the notice setting; see
      // earliestBookableStartMs for why that matters on the 0-notice default.
      const earliestStart = earliestBookableStartMs(settings?.min_booking_notice_hrs);
      const nowMs = Date.now();

      const allWindowRows = bundle.windowRows;
      const allLegacyRows = bundle.legacyRows;

      const windows = dayIsShut ? [] : resolveWorkingWindows(
        allWindowRows.filter(row => row.day_of_week === dayOfWeek),
        overrideRows,
        allLegacyRows.find(row => row.day_of_week === dayOfWeek) ?? null,
      );

      // start-minute -> the rules that start breaks. An empty array means an
      // ordinary, unconditional slot.
      const candidates = new Map<number, EmergencyReason[]>();
      const offer = (startMins: number, reasons: EmergencyReason[]) => {
        if (startsTooLate(startMins, latestStart)) return;
        // Later callers never widen an existing entry: normal working hours
        // are generated first and must stay unconditional even where the
        // out-of-hours pass would also reach them.
        if (!candidates.has(startMins)) candidates.set(startMins, reasons);
      };

      // Every start inside a stretch where the service fits the day: within
      // that stretch, or on into a break when it's longer than every stretch.
      const dayWindows = toMinuteWindows(windows);
      for (const window of dayWindows) {
        for (let mins = window.start; mins < window.end; mins += step) {
          if (fitsWorkingDay(dayWindows, mins, mins + durationMinutes)) {
            offer(mins, [...dateReasons]);
          }
        }
      }

      // Request slots: the whole rest of the day, either side of whatever the
      // working windows above already cover. On a shut day that's all 24
      // hours, since the day has no windows of its own. Gated exactly as the
      // trigger gates them — the out-of-hours opt-in normally, the
      // blocked-date opt-in on a day with no hours of its own.
      //
      // Generated on the same grid as the real slots (midnight + step), so an
      // opened-up day reads 6:00/7:00/8:00 rather than an offset sequence.
      if (dayIsShut ? policy.blockedDates : policy.outsideHours) {
        // The provider's chosen window, measured from THIS day's own opening
        // and closing time. A day with no hours (shut, or a weekday they
        // never work) has nothing to measure from, so the whole day is
        // offered — the opt-in covering that day is what gates it.
        const dayOpen = windows.length > 0
          ? Math.min(...windows.map(w => parse24HTimeToMinutes(w.start_time)))
          : null;
        const dayClose = windows.length > 0
          ? Math.max(...windows.map(w => parse24HTimeToMinutes(w.end_time)))
          : null;

        const from = dayOpen !== null && policy.beforeMins !== null
          ? Math.max(0, dayOpen - policy.beforeMins)
          : 0;
        const to = dayClose !== null && policy.afterMins !== null
          ? Math.min(24 * 60, dayClose + policy.afterMins)
          : 24 * 60;

        // Aligned to the same grid as the real slots (midnight + step) so an
        // opened-up day reads 6:00/7:00/8:00 rather than an offset sequence.
        for (let mins = 0; mins + durationMinutes <= 24 * 60; mins += step) {
          if (mins < from || mins + durationMinutes > to) continue;
          offer(mins, dayIsShut ? [...dateReasons] : [...dateReasons, 'outside_hours']);
        }
      }

      if (candidates.size === 0) {
        if (!includeUnbookable) return [];
        // A day the provider does not work at all stays empty, even when a
        // booking sits on it. A manual squeeze-in
        // (provider_create_manual_booking bypasses the working-hours check)
        // or an accepted out-of-hours request can put one on a day that was
        // never offered — surfacing it here would make the picker say "Fully
        // booked", blaming other clients for hours the provider never opened.
        // "They don't work this day" is the honest answer, and the one the
        // provider's own schedule is telling us.
        if (windows.length === 0) return [];
        // The day IS worked, but this service doesn't fit what's left of it
        // (longer than the window). Surface whatever is booked so the day
        // reads as having activity on it rather than as one the provider
        // never works, which is what an empty result signals.
        const taken = await fetchBusySpans(providerId, date, date);
        return taken
          .slice()
          .sort((a, b) => a.start - b.start)
          .map((span): TimeSlot => ({ time: formatMinutesTo12h(span.start), isBooked: true }));
      }

      // Taken intervals via the RPC — each already padded by ITS OWN
      // service's buffer (a 3-hour colour's cleanup gap still applies even
      // if the new request is a quick blowout), so no per-service buffer
      // lookup is needed here and none must be re-applied.
      const busySpans = await fetchBusySpans(providerId, date, date);

      return Array.from(candidates.entries())
        .sort(([a], [b]) => a - b)
        .flatMap(([startMins, reasons]): TimeSlot[] => {
          const startMs = slotStartMs(date, startMins);
          const slotEnd = startMins + durationMinutes;
          const newEffStart = startMins - newBuffer.before;
          const newEffEnd = slotEnd + newBuffer.after;
          const conflict = busySpans.find(span =>
            doTimesOverlap(newEffStart, newEffEnd, span.start, span.end),
          );

          // A slot that was actually booked stays booked even once its start
          // time has gone by — the appointment happened (or is happening); it
          // doesn't retroactively read as merely "the time went by" just
          // because nobody would try to book it now. Checked BEFORE the
          // past/notice gate below, which otherwise wins first and masks a
          // real booking as plain lateness — the exact bug that made a fully
          // booked day's earlier times quietly stop showing as booked once
          // the day moved on.
          //
          // But "overlaps a booking" is not the same claim as "someone has
          // this time". A 2pm slot for a 90-minute service clashes with a 3pm
          // appointment; 2pm itself is still free, the service just doesn't
          // fit before it. Only a slot whose own start falls inside a busy
          // span is genuinely taken — the rest are 'tight', shown greyed but
          // never crossed out, because a strike-through tells the client
          // another client claimed the time.
          if (conflict) {
            if (isStartTaken(busySpans, startMins)) {
              return [{
                time: formatMinutesTo12h(startMins),
                isBooked: true,
                isByRequest: reasons.length > 0,
                requestReasons: reasons.length > 0 ? reasons : undefined,
              }];
            }
            // Free in itself, unbookable in practice. Callers that only want
            // offerable times get nothing, exactly as before — they already
            // filtered these out on `isBooked`.
            if (!includeUnbookable) return [];
            return [{
              time: formatMinutesTo12h(startMins),
              isBooked: false,
              unbookable: 'tight',
            }];
          }

          const allReasons = resolveSlotOffer(
            reasons, startMs, nowMs, earliestStart, policy.shortNotice,
          );
          if (allReasons === null) {
            if (!includeUnbookable) return [];
            // The two ways resolveSlotOffer refuses, kept apart because they
            // want different words: one has been and gone, the other is still
            // to come but too soon for this provider's notice.
            return [{
              time: formatMinutesTo12h(startMins),
              isBooked: false,
              unbookable: startMs < nowMs ? 'past' : 'notice',
            }];
          }

          return [{
            time: formatMinutesTo12h(startMins),
            isBooked: false,
            isByRequest: allReasons.length > 0,
            requestReasons: allReasons.length > 0 ? allReasons : undefined,
          }];
        });
    } catch (error) {
      logger.error('Error getting available slots:', error);
      return [];
    }
  },

  /** Bounded UI projection of available slots as 24-hour HH:MM strings. */
  async getAvailableSlotTimes(
    providerIdOrName: string,
    date: string,
    serviceDurationMinutes?: number,
    serviceId?: string,
  ): Promise<string[]> {
    const slots = await this.getAvailableSlots(
      providerIdOrName,
      date,
      serviceDurationMinutes != null ? `${serviceDurationMinutes} min` : undefined,
      serviceId,
    );
    return slots
      .filter(slot => !slot.isBooked && !slot.isByRequest)
      .map(slot => {
        const match = slot.time.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
        if (!match) return slot.time;
        let hour = Number(match[1]);
        const period = match[3]?.toUpperCase();
        if (period === 'PM' && hour !== 12) hour += 12;
        if (period === 'AM' && hour === 12) hour = 0;
        return `${String(hour).padStart(2, '0')}:${match[2]}`;
      });
  },

  /**
   * Check if a specific time slot is available for booking.
   * Queries Supabase directly so conflicts from other users are visible.
   * Fails closed (hasConflict: true) if the provider can't be resolved —
   * providerName accepts either the provider's UUID or their display name.
   */
  /**
   * `isEmergencyRequest` marks a slot the client deliberately asked for
   * outside this provider's rules, having accepted the confirmation. Without
   * it the cart re-checks the booking against the very rules it was accepted
   * under and flags it as a conflict — the client is told their own approved
   * request is unavailable, with no way to proceed.
   *
   * It does NOT simply skip the checks. Each one is waived only under the
   * matching provider opt-in, read from the same row the bookability trigger
   * reads, so a request accepted before the provider switched the toggle off
   * is still caught here — in the cart, where it can be explained — rather
   * than at the insert.
   */
  async isSlotAvailable(
    providerName: string,
    date: string,
    time: string,
    serviceDuration: string,
    serviceId?: string,
    isEmergencyRequest = false,
  ): Promise<BookingConflict> {
    try {
      const newStartMinutes = parseTimeToMinutes(time);
      const newDurationMinutes = parseDurationToMinutes(serviceDuration);
      const newEndMinutes = newStartMinutes + newDurationMinutes;

      // Before any lookup: a time that has gone is gone regardless of who the
      // provider is, whether they can still be resolved, and whether they have
      // since blocked that date. Answering this first is what stops a stale
      // cart item being reported as the provider not taking bookings.
      const elapsed = checkElapsed(date, time);
      if (elapsed) return elapsed;

      const providerId = await resolveProviderId(providerName);

      if (providerId) {
        const bundle = await getAvailabilityDateBundle(providerId, date, serviceId);
        const policy = isEmergencyRequest
          ? readEmergencyPolicy(bundle.settings as unknown as Record<string, unknown> | null)
          : NO_EMERGENCY_REQUESTS;

        if (bundle.isBlocked && !policy.blockedDates) {
          return { hasConflict: true, message: 'Provider is not available on this date.' };
        }

        // The other half of the staleness check (the elapsed one ran above,
        // before this provider was even resolved): a cart item sat on
        // overnight can name a time that has fallen inside this provider's
        // minimum-notice window. getAvailableSlots() applies the same rule
        // when generating the picker, but only at selection time; without
        // re-checking here a stale item sails through checkout and is only
        // rejected by the enforce_booking_bookability trigger, mid-hold, with
        // no way for the client to tell which appointment was at fault.
        const noticeConflict = await checkNoticeWindow(providerId, date, time, policy.shortNotice);
        if (noticeConflict) return noticeConflict;

        // The service's own latest start — no opt-in waives it, so it's
        // checked whatever kind of booking this is. Same words as the
        // trigger, which would refuse it at the hold anyway.
        if (serviceId && startsTooLate(newStartMinutes, latestStartMinutes(bundle.serviceBuffer?.latest_start_time))) {
          return {
            hasConflict: true,
            message: `This service has to start by ${formatLatestStart(bundle.serviceBuffer?.latest_start_time)}.`,
          };
        }

        // Check the slot falls within the provider's working hours
        const dayOfWeek = new Date(date + 'T12:00:00').getDay();
        const windows = resolveWorkingWindows(
          bundle.windowRows.filter(row => row.day_of_week === dayOfWeek),
          bundle.overrides,
          bundle.legacyRows.find(row => row.day_of_week === dayOfWeek) ?? null,
        );
        const fitsWorkingPeriod = fitsWorkingDay(toMinuteWindows(windows), newStartMinutes, newEndMinutes);
        // Same precedence as the bookability trigger: a day with no hours of
        // its own answers to the blocked-date opt-in, anything else to the
        // out-of-hours one.
        const dayIsShut = bundle.isBlocked || bundle.overrides.some(row => row.is_closed);
        const outOfHoursAllowed = dayIsShut ? policy.blockedDates : policy.outsideHours;
        if (!fitsWorkingPeriod && !outOfHoursAllowed) {
          return { hasConflict: true, message: 'This time is outside the provider\'s working hours.' };
        }

        // Provider's global buffer (fallback for services with no override)
        const providerBufferMins = bundle.settings?.buffer_mins ?? 0;

        const newBuffer = serviceId
          ? bufferFromRow(bundle.serviceBuffer, providerBufferMins)
          : { before: 0, after: providerBufferMins };
        const newEffStart = newStartMinutes - newBuffer.before;
        const newEffEnd = newEndMinutes + newBuffer.after;

        // Taken intervals via the RPC — already buffer-padded per booking.
        const busySpans = await fetchBusySpans(providerId, date, date);
        const conflict = busySpans.find(span =>
          doTimesOverlap(newEffStart, newEffEnd, span.start, span.end),
        );

        if (conflict) {
          return { hasConflict: true, message: 'This time slot is no longer available.' };
        }
        return { hasConflict: false };
      }

      // Provider not found in Supabase — fail closed rather than book
      // against a schedule we can't actually verify.
      return { hasConflict: true, message: "This provider isn't set up for booking yet." };
    } catch (error) {
      logger.error('Error checking slot availability:', error);
      // User-facing copy stays booking-flavoured even though the cause here
      // is usually a network/server hiccup — "network error" reads as scary
      // and technical for something the client can just retry.
      return {
        hasConflict: true,
        message: "That time isn't available — please pick another.",
      };
    }
  },

  /**
   * Whether any time a provider is about to offer runs outside their own
   * hours, or past the service's latest start: what they're asked about before
   * it goes to the client. The same rules as enforce_booking_bookability(),
   * which refuses most of these itself, but never sees a time overlapping the
   * booking being moved, because that time isn't held.
   *
   * A day they've blocked or closed isn't a question of hours: the offer
   * itself refuses that, so it's false here. Throws if the schedule can't be read.
   */
  async offersTimeOutsideHours(
    providerId: string,
    slots: { date: string; times: string[] }[],
    lengthMinutes: number,
    serviceId?: string,
  ): Promise<boolean> {
    const days = await Promise.all(slots.map(async ({ date, times }) => {
      const bundle = await getAvailabilityDateBundle(providerId, date, serviceId);
      if (bundle.isBlocked || bundle.overrides.some(row => row.is_closed)) return false;
      const dayOfWeek = new Date(date + 'T12:00:00').getDay();
      const windows = resolveWorkingWindows(
        bundle.windowRows.filter(row => row.day_of_week === dayOfWeek),
        bundle.overrides,
        bundle.legacyRows.find(row => row.day_of_week === dayOfWeek) ?? null,
      );
      const latestStart = latestStartMinutes(bundle.serviceBuffer?.latest_start_time);
      const dayWindows = toMinuteWindows(windows);
      return times.some(time => {
        const start = parseTimeToMinutes(time);
        return startsTooLate(start, latestStart) || !fitsWorkingDay(dayWindows, start, start + lengthMinutes);
      });
    }));
    return days.some(Boolean);
  },

  /**
   * Validate multiple bookings don't conflict with each other or existing bookings
   * Used when checking out a cart with multiple items
   */
  async validateCartBookings(
    bookings: {
      providerName: string;
      date: string;
      time: string;
      duration: string;
      cartItemId: string;
      serviceId?: string | undefined;
      /** See isSlotAvailable — set from CartItem.emergencyRequest. */
      isEmergencyRequest?: boolean | undefined;
      /** A waitlist slot already held for this client (CartItem.waitlistHold).
       *  Its own hold makes the slot read as taken, so the "is it free" check
       *  is skipped; prepare_checkout confirms the hold is theirs. The clash
       *  checks against the client's diary and the rest of the cart still run. */
      heldForClient?: boolean | undefined;
    }[]
  ): Promise<BookingConflictResult> {
    const conflicts: BookingConflictResult['conflicts'] = [];

    // Does every item still point at something bookable? A cart persists
    // across sessions, so an item can outlive the service it was added from —
    // deleted, withdrawn, or its provider unpublished. Nothing downstream
    // catches that kindly: hold_cart_booking_slots hits
    // bookings_service_id_fkey and fails the WHOLE batch with a raw 23503,
    // which the checkout error path can only report as "please try again" —
    // advice that can never work, for an item the client can't identify.
    // Checked here so the stale item is named and flagged like any other
    // cart problem, in one batched query rather than per row.
    const idsToCheck = Array.from(new Set(
      bookings.map(b => b.serviceId).filter((id): id is string => !!id && UUID_RE.test(id))
    ));
    let bookableIds: Set<string> | null = null;
    try {
      bookableIds = await getBookableServiceIds(idsToCheck);
    } catch (error) {
      // Fail OPEN on a lookup failure: a network hiccup must not flag every
      // service in the cart as withdrawn. The FK is still the real backstop.
      logger.error('validateCartBookings: service existence check failed', error);
    }
    const staleItemIds = new Set<string>();
    if (bookableIds) {
      for (const booking of bookings) {
        const id = booking.serviceId;
        if (!id || !UUID_RE.test(id) || bookableIds.has(id)) continue;
        staleItemIds.add(booking.cartItemId);
        conflicts.push({
          cartItemId: booking.cartItemId,
          message: 'This service is no longer available from this provider. Please remove it to continue.',
        });
      }
    }

    // The client's own diary, fetched ONCE for the whole cart rather than per
    // item — one query bounded to the days the cart actually touches, not a
    // per-row lookup inside the loop below.
    const cartDates = bookings.map(b => b.date).filter(Boolean).sort();
    let bookedSpans: ClientBookedSpan[] = [];
    if (cartDates.length > 0) {
      try {
        // ?? [] because the catch below only covers a REJECTION. A resolved
        // null/undefined sails straight past it and blows up the loop with
        // "cannot read properties of undefined", taking the whole checkout
        // validation down over a check that is meant to fail open.
        bookedSpans =
          (await getMyUpcomingBookedSpans(cartDates[0]!, cartDates[cartDates.length - 1]!)) ?? [];
      } catch (error) {
        // Fail OPEN, like the service-existence check above: a network hiccup
        // must not invent a clash and block a legitimate checkout. Unlike that
        // one there is no DB backstop here — bookings_no_overlap keys on
        // provider_id and will never catch a client double-booking — so a
        // failure genuinely means this check did not happen.
        logger.error('validateCartBookings: client self-overlap check failed', error);
      }
    }

    // Slot availability is the only per-item network round trip left in this
    // loop. Running the whole batch concurrently, instead of one booking at a
    // time, turns an N-item cart's checkout check from N sequential round
    // trips into one wave of N — the difference is most visible on a
    // multi-service, same-provider booking.
    const nonStaleBookings = bookings.filter(b => !staleItemIds.has(b.cartItemId) && !b.heldForClient);
    const slotChecks = await Promise.all(
      nonStaleBookings.map(booking =>
        this.isSlotAvailable(
          booking.providerName,
          booking.date,
          booking.time,
          booking.duration,
          booking.serviceId,
          booking.isEmergencyRequest ?? false,
        ),
      ),
    );
    const slotConflictByCartItemId = new Map(
      nonStaleBookings.map((booking, i) => [booking.cartItemId, slotChecks[i]!]),
    );

    for (const booking of bookings) {
      // Already reported as unbookable — a slot check on a service that no
      // longer exists would only add a second, less useful reason.
      if (staleItemIds.has(booking.cartItemId)) continue;

      // Check against existing bookings in storage
      const existingConflict = slotConflictByCartItemId.get(booking.cartItemId);

      if (existingConflict?.hasConflict) {
        conflicts.push({
          cartItemId: booking.cartItemId,
          message: existingConflict.message || 'Time slot is no longer available',
        });
        continue;
      }

      // Check against other items in the same cart.
      //
      // This deliberately does NOT filter on provider. It used to bail out on
      // `other.providerName !== booking.providerName`, which meant the only
      // double-booking it could see was one the DB would have caught anyway:
      // bookings_no_overlap already rejects two overlapping rows for the same
      // provider. The case nothing anywhere caught was the CLIENT being booked
      // twice at once with two DIFFERENT providers — legal to every layer, and
      // impossible in real life.
      const cartConflicts = bookings.filter(other => {
        if (other.cartItemId === booking.cartItemId) return false;
        if (other.date !== booking.date) return false;

        const thisStart = parseTimeToMinutes(booking.time);
        const thisEnd = thisStart + parseDurationToMinutes(booking.duration);
        const otherStart = parseTimeToMinutes(other.time);
        const otherEnd = otherStart + parseDurationToMinutes(other.duration);

        return doTimesOverlap(thisStart, thisEnd, otherStart, otherEnd);
      });

      if (cartConflicts.length > 0) {
        const elsewhere = cartConflicts.find(c => c.providerName !== booking.providerName);
        conflicts.push({
          cartItemId: booking.cartItemId,
          // Named, because the cart collapses by provider: "conflicts with
          // another service" is unactionable when the other service is behind
          // a collapsed section belonging to a different provider.
          message: elsewhere
            ? `This overlaps your ${elsewhere.providerName} appointment in this cart — you can't be in both places at once.`
            : `This time slot conflicts with another service in your cart`,
          // The provider name is baked into the message above, so CartScreen
          // can't string-match it into a short card label the way it does
          // for the fixed same-provider wording — same reason clientClash
          // carries a code instead of relying on toCartIssue().
          ...(elsewhere ? { code: 'cartCrossProviderClash' as const } : {}),
        });
        continue;
      }

      // Check against appointments the client ALREADY has, with anyone.
      const clash = bookedSpans.find(span => {
        if (span.booking_date !== booking.date) return false;
        const thisStart = parseTimeToMinutes(booking.time);
        const thisEnd = thisStart + parseDurationToMinutes(booking.duration);
        // parse24HTimeToMinutes, NOT parseTimeToMinutes: these two come
        // straight off a Postgres `time` column as "HH:MM:SS", and
        // parseTimeToMinutes bails to 0 on anything that isn't exactly two
        // colon-separated parts. That collapsed every existing appointment to
        // the zero-length span [0, 0) at midnight, which overlaps nothing — so
        // this check silently passed on every real clash while its unit test
        // (which mocked "14:00") kept going green.
        const otherStart = parse24HTimeToMinutes(span.booking_time);
        const otherEnd = span.end_time
          ? parse24HTimeToMinutes(span.end_time)
          : otherStart + 60;
        return doTimesOverlap(thisStart, thisEnd, otherStart, otherEnd);
      });

      if (clash) {
        // "an upcoming <service> appointment", NOT "an <service> upcoming
        // appointment": the article is fixed text but the service name is
        // whatever the provider typed, so "an Balayage" is one consonant away
        // at all times. Putting "upcoming" between them keeps "an" correct for
        // every name. Each half is dropped rather than defaulted when its
        // snapshot is null, so a missing one reads as a shorter sentence
        // instead of "an upcoming an appointment appointment".
        const clashService = clash.service_name_snapshot?.trim();
        const clashProvider = clash.provider_name_snapshot?.trim();
        conflicts.push({
          cartItemId: booking.cartItemId,
          // Tagged: this sentence names a provider and a service, so the cart
          // can't recognise it by its text the way it recognises the fixed
          // ones. The card wants a short label, the dialog wants this.
          code: 'clientClash',
          message:
            `You already have an upcoming ${clashService ? `${clashService} ` : ''}appointment` +
            `${clashProvider ? ` with ${clashProvider}` : ''} at this time.`,
        });
      }
    }

    return {
      isValid: conflicts.length === 0,
      conflicts,
    };
  },

  /**
   * Whether each service has ANY free slot within the next `withinDays` days
   * (never past what the provider has opened). Asked of the server's
   * get_services_open_within — the same check the bell's "has space again"
   * alert and Search's 7-day badge use, so the profile's "Fully Booked" can't
   * disagree with them. Used to gate "fully booked" UI (e.g. a waitlist
   * button) so it only appears when there's genuinely nothing to book.
   *
   * `secondaryWithinDays`, when passed, answers a second (smaller) horizon
   * from the same call — derived from each service's earliest free day — as
   * `result.secondary`; `undefined` when the param is omitted.
   */
  async hasNearTermAvailabilityForServices(
    services: { serviceId: string }[],
    withinDays = 14,
    secondaryWithinDays?: number
  ): Promise<Map<string, boolean> & { secondary?: Map<string, boolean> }> {
    // Fail open — don't show "fully booked" waitlist UI off the back of a
    // network hiccup or a service the server didn't answer for; that's a
    // misleading, high-consequence guess.
    const failOpen: Map<string, boolean> & { secondary?: Map<string, boolean> } = new Map<string, boolean>();
    for (const s of services) failOpen.set(s.serviceId, true);
    if (secondaryWithinDays !== undefined) failOpen.secondary = new Map(failOpen);
    if (services.length === 0) return failOpen;

    try {
      const rows = await getServicesOpenWithin(
        services.map(s => s.serviceId),
        Math.max(withinDays, secondaryWithinDays ?? 0),
      );
      const byId = new Map(rows.map(row => [row.service_id, row]));
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const result: Map<string, boolean> & { secondary?: Map<string, boolean> } = new Map<string, boolean>();
      const secondary = secondaryWithinDays !== undefined ? new Map<string, boolean>() : undefined;
      for (const { serviceId } of services) {
        const row = byId.get(serviceId);
        if (!row) {
          result.set(serviceId, true);
          secondary?.set(serviceId, true);
          continue;
        }
        result.set(serviceId, row.has_slot);
        if (secondary) {
          const daysAway = row.next_available
            ? Math.round((new Date(`${row.next_available}T00:00:00`).getTime() - today.getTime()) / 86_400_000)
            : null;
          secondary.set(serviceId, daysAway !== null && daysAway < (secondaryWithinDays as number));
        }
      }
      if (secondary) result.secondary = secondary;
      return result;
    } catch (error) {
      logger.error('Error checking service availability:', error);
      return failOpen;
    }
  },

  /**
   * Earliest date (YYYY-MM-DD) with at least one open, non-conflicting slot
   * within the provider's booking window (capped at `searchDays`), or null if
   * nothing opens up in that horizon. Same one-batched-fetch shape as
   * hasNearTermAvailabilityForServices, so a calendar that wants to jump
   * straight to the next open day isn't paying for a query per day it has
   * to look through — used to skip a client past a stretch of fully-booked
   * days instead of making them page forward manually.
   */
  async findNextAvailableDate(
    providerIdOrName: string,
    serviceDuration?: string,
    serviceId?: string,
    searchDays = 60
  ): Promise<string | null> {
    try {
      const providerId = await resolveProviderId(providerIdOrName);
      if (!providerId) return null;

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const core = await getAvailabilityProviderCore(providerId);
      const settings = core.settings;
      // Same "now" floor as getAvailableSlots — without it this returns TODAY
      // for a 0-notice provider on the strength of times that already passed,
      // and resolveNextAvailableSlot then hands the client a slot in the past.
      const earliestStart = earliestBookableStartMs(settings?.min_booking_notice_hrs);

      const openDays = bookableDayCount(settings);
      const horizon = openDays !== null ? Math.min(searchDays, openDays) : searchDays;
      if (horizon <= 0) return null;

      const endDate = new Date(today);
      endDate.setDate(endDate.getDate() + horizon);
      const startStr = toLocalDateStr(today);
      const endStr = toLocalDateStr(endDate);

      const [exceptions, busySpans] = await Promise.all([
        getAvailabilityDateExceptions(providerId, startStr, endStr),
        fetchBusySpans(providerId, startStr, endStr),
      ]);

      const blockedDates = new Set(exceptions.blockedDates);
      const availByDow = new Map<number, { open_time: string; close_time: string; is_closed: boolean }>();
      for (const row of core.legacyRows) availByDow.set(row.day_of_week, row);
      const windowsByDow = new Map<number, WorkingWindow[]>();
      for (const row of core.windowRows) {
        const list = windowsByDow.get(row.day_of_week) ?? [];
        list.push(row);
        windowsByDow.set(row.day_of_week, list);
      }
      const overridesByDate = new Map<string, { is_closed: boolean; start_time: string | null; end_time: string | null }[]>();
      for (const row of exceptions.overrides) {
        const list = overridesByDate.get(row.availability_date) ?? [];
        list.push(row);
        overridesByDate.set(row.availability_date, list);
      }
      const busyByDate = groupBusyByDate(busySpans);

      const bufferMins = settings?.buffer_mins ?? 0;
      const intervalMins = settings?.slot_interval_mins ?? 60;
      const durationMinutes = serviceDuration ? parseDurationToMinutes(serviceDuration) : 60;

      // Only the new service's own buffer — existing spans arrive padded.
      const [bufferByServiceId, latestByServiceId] = await Promise.all([
        fetchBufferByServiceId(serviceId ? [serviceId] : [], bufferMins),
        fetchLatestStartByServiceId(serviceId ? [serviceId] : []),
      ]);
      const latestStart = serviceId ? latestByServiceId.get(serviceId) ?? null : null;
      const newBuffer = serviceId
        ? bufferByServiceId.get(serviceId) ?? { before: 0, after: bufferMins }
        : { before: 0, after: bufferMins };

      for (let i = 0; i < horizon; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() + i);
        const dateStr = toLocalDateStr(d);
        if (blockedDates.has(dateStr)) continue;

        const windows = resolveWorkingWindows(
          windowsByDow.get(d.getDay()) ?? [],
          overridesByDate.get(dateStr) ?? [],
          availByDow.get(d.getDay()) ?? null,
        );
        if (windows.length === 0) continue;

        const dayWindows = toMinuteWindows(windows);
        const daySlots = windows.flatMap(window =>
          generateSlotsFromRange(window.start_time, window.end_time, intervalMins)
            .filter(t => fitsWorkingDay(dayWindows, parseTimeToMinutes(t), parseTimeToMinutes(t) + durationMinutes))
            .filter(t => !startsTooLate(parseTimeToMinutes(t), latestStart))
            .filter(t => slotStartMs(dateStr, parseTimeToMinutes(t)) >= earliestStart),
        );
        if (daySlots.length === 0) continue;

        const dayBusy = busyByDate.get(dateStr) ?? [];
        const hasOpenSlot = daySlots.some(t => {
          const slotStart = parseTimeToMinutes(t);
          const slotEnd = slotStart + durationMinutes;
          const newEffStart = slotStart - newBuffer.before;
          const newEffEnd = slotEnd + newBuffer.after;
          return !dayBusy.some(span => doTimesOverlap(newEffStart, newEffEnd, span.start, span.end));
        });
        if (hasOpenSlot) return dateStr;
      }
      return null;
    } catch (error) {
      logger.error('Error finding next available date:', error);
      return null;
    }
  },

  /**
   * Earliest bookable (date, time) pair — used by the "Next Available"
   * one-tap shortcut on the provider profile. Composes findNextAvailableDate
   * (fast, batched) with getAvailableSlots (the per-day source of truth
   * CartScreen's calendar already trusts) rather than trusting either alone:
   * findNextAvailableDate jumps close to the right day, then getAvailableSlots
   * confirms an actual open time on it. If that exact day turns out empty
   * (rare edge-case drift between the two checks), a few subsequent days are
   * tried directly before giving up. Returns null rather than throwing when
   * nothing opens up — callers should fall back gracefully, not treat "no
   * availability" as an error.
   */
  async resolveNextAvailableSlot(
    providerIdOrName: string,
    serviceDuration?: string,
    serviceId?: string,
    searchDays = 60
  ): Promise<{ date: string; time: string } | null> {
    try {
      const firstDate = await this.findNextAvailableDate(providerIdOrName, serviceDuration, serviceId, searchDays);
      if (!firstDate) return null;

      const candidateDates = [firstDate];
      const cursor = new Date(firstDate + 'T00:00:00');
      for (let i = 0; i < 3; i++) {
        cursor.setDate(cursor.getDate() + 1);
        candidateDates.push(toLocalDateStr(cursor));
      }

      // Never auto-resolves onto a by-request time: this picks FOR the client,
      // and quietly handing them a slot that needs the provider's acceptance
      // — without the confirmation that explains it — would misrepresent what
      // they're booking.
      const firstOpen = (slots: TimeSlot[]) => slots.find(s => !s.isBooked && !s.isByRequest);

      // findNextAvailableDate has already done the hard part, and it is right
      // about the day almost every time — so confirm THAT day on its own and
      // return. The extra days exist only for the rare drift between the two
      // checks, and fetching them up front made the common case pay for a
      // rescue it doesn't need. They go together when they're needed at all.
      const head = candidateDates[0]!;
      const headOpen = firstOpen(await this.getAvailableSlots(providerIdOrName, head, serviceDuration, serviceId));
      if (headOpen) return { date: head, time: headOpen.time };

      const rest = candidateDates.slice(1);
      const restSlots = await Promise.all(
        rest.map(date => this.getAvailableSlots(providerIdOrName, date, serviceDuration, serviceId)),
      );
      for (let i = 0; i < rest.length; i++) {
        const openSlot = firstOpen(restSlots[i] ?? []);
        if (openSlot) return { date: rest[i]!, time: openSlot.time };
      }
      return null;
    } catch (error) {
      logger.error('Error resolving next available slot:', error);
      return null;
    }
  },

  /**
   * Try to schedule multiple services with the SAME provider back-to-back
   * on ONE specific day, instead of the client picking a time for each
   * service individually and hoping they don't clash. Order of `services`
   * is the order they'll be scheduled in. Returns null if the whole chain
   * doesn't fit anywhere in that day's working hours.
   */
  async findBackToBackSlots(
    providerIdOrName: string,
    services: { serviceId: string; duration?: string }[],
    date: string,
  ): Promise<BackToBackSlot[] | null> {
    if (services.length === 0) return null;
    try {
      const providerId = await resolveProviderId(providerIdOrName);
      if (!providerId) return null;
      return await findBackToBackSlotsForDate(providerId, services, date);
    } catch (error) {
      logger.error('Error finding back-to-back slots:', error);
      return null;
    }
  },

  /**
   * Same as findBackToBackSlots but returns EVERY start time the chain fits
   * at that day, so a picker can offer real choices instead of committing the
   * client to the earliest one. Ordered earliest-first.
   */
  async findAllBackToBackSlots(
    providerIdOrName: string,
    services: { serviceId: string; duration?: string }[],
    date: string,
  ): Promise<BackToBackSlot[][] | null> {
    if (services.length === 0) return null;
    try {
      const providerId = await resolveProviderId(providerIdOrName);
      if (!providerId) return null;
      return await findAllBackToBackSlotsForDate(providerId, services, date);
    } catch (error) {
      logger.error('Error finding all back-to-back slots:', error);
      return null;
    }
  },

  /**
   * Same as findBackToBackSlots but walks forward from today looking for
   * the FIRST day the whole chain fits, up to `withinDays` (bounded by what
   * the provider has opened — utils/bookingHorizon — same horizon rule as
   * hasNearTermAvailabilityForServices). Powers a "schedule these together"
   * action from the cart: a client shouldn't have to guess which day even
   * has room for every service before finding out slot-by-slot that the
   * times they picked don't fit.
   */
  async findNextBackToBackDay(
    providerIdOrName: string,
    services: { serviceId: string; duration?: string }[],
    withinDays = 14,
  ): Promise<{ date: string; schedule: BackToBackSlot[] } | null> {
    if (services.length === 0) return null;
    try {
      const providerId = await resolveProviderId(providerIdOrName);
      if (!providerId) return null;

      const openDays = bookableDayCount(await getProviderBookingHorizon(providerId));
      const horizon = openDays !== null ? Math.min(withinDays, openDays) : withinDays;

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      for (let i = 0; i < horizon; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() + i);
        const dateStr = toLocalDateStr(d);
        const schedule = await findBackToBackSlotsForDate(providerId, services, dateStr);
        if (schedule) return { date: dateStr, schedule };
      }
      return null;
    } catch (error) {
      logger.error('Error finding next back-to-back day:', error);
      return null;
    }
  },

  /**
   * The live availability summary shown on both profile screens, replacing the
   * hand-typed `slots_text` free-text field that never reflected reality.
   *
   * Everything here is derived from the same records that actually govern
   * booking (weekly windows, date overrides, blocked dates, existing
   * bookings), resolved through the same `resolveWorkingWindows` precedence
   * the booking RPC enforces — so the line can't claim a provider is open on a
   * day they'd be rejected for.
   *
   * `unpublished` is deliberately distinct from `closed`: a provider who has
   * never set hours is not bookable at all (the booking RPC rejects them
   * outright), which is a different message from one who is simply shut
   * today. Callers must render the two differently.
   *
   * Booking density comes from the get_provider_busy_spans RPC, not a direct
   * `bookings` read — RLS would hand a browsing client zero rows, which is
   * indistinguishable from "nobody is booked" and would render a confidently
   * wrong "open all week" strip. See fetchBusySpans.
   *
   * No has_gone_live/is_active gate here — both call sites are pre-gated
   * (getProviderBySlug for clients, the provider's own id for their own
   * profile). A new caller must do its own gating; this is not self-gating.
   *
   * One batched fetch for the whole 7-day strip, not a query per day.
   * Returns null only on unexpected failure — a provider with no
   * availability is a valid `unpublished` result, not an error.
   */
  async getAvailabilitySummary(
    providerIdOrName: string,
    options: { searchDays?: number; includeExtendedSearch?: boolean } = {},
  ): Promise<AvailabilitySummary | null> {
    const { searchDays = 60, includeExtendedSearch = true } = options;
    try {
      const providerId = await resolveProviderId(providerIdOrName);
      if (!providerId) return null;

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const todayStr = toLocalDateStr(today);

      const stripEnd = new Date(today);
      stripEnd.setDate(stripEnd.getDate() + 6);
      const stripEndStr = toLocalDateStr(stripEnd);

      const [weeklyRows, exceptions, busySpans] = await Promise.all([
        fetchWeeklyScheduleRows(providerId),
        getAvailabilityDateExceptions(providerId, todayStr, stripEndStr),
        fetchBusySpans(providerId, todayStr, stripEndStr),
      ]);

      const availRows = weeklyRows.legacyRows;
      const windowRows = weeklyRows.windowRows;

      // No schedule of any kind published — the booking RPC would reject every
      // booking, so this is "not bookable yet", not "closed today".
      if (availRows.length === 0 && windowRows.length === 0) {
        return {
          state: 'unpublished',
          headline: 'No schedule published',
          detail: null,
          days: [],
          nextFree: null,
        };
      }

      const availByDow = new Map<number, { open_time: string; close_time: string; is_closed: boolean }>();
      for (const row of availRows) availByDow.set(row.day_of_week, row);
      const windowsByDow = new Map<number, WorkingWindow[]>();
      for (const row of windowRows) {
        const list = windowsByDow.get(row.day_of_week) ?? [];
        list.push({ start_time: row.start_time, end_time: row.end_time });
        windowsByDow.set(row.day_of_week, list);
      }
      const overridesByDate = new Map<string, { is_closed: boolean; start_time: string | null; end_time: string | null }[]>();
      for (const row of exceptions.overrides) {
        const list = overridesByDate.get(row.availability_date) ?? [];
        list.push(row);
        overridesByDate.set(row.availability_date, list);
      }
      const blockedDates = new Set(exceptions.blockedDates);
      const bookedSpansByDate = groupBusyByDate(busySpans);
      const bookedMinutesByDate = new Map<string, number>();
      for (const [date, spans] of bookedSpansByDate) {
        bookedMinutesByDate.set(
          date,
          spans.reduce((sum, s) => sum + Math.max(0, s.end - s.start), 0),
        );
      }

      // Seven days starting today. A day counts as `full` only when its
      // booked minutes cover its whole working span — an approximation used
      // for the strip's at-a-glance dot, never to gate an actual booking.
      const days: AvailabilityDay[] = [];
      for (let i = 0; i < 7; i++) {
        const d = new Date(today);
        d.setDate(d.getDate() + i);
        const dateStr = toLocalDateStr(d);
        const windows = resolveWorkingWindows(
          windowsByDow.get(d.getDay()) ?? [],
          overridesByDate.get(dateStr) ?? [],
          availByDow.get(d.getDay()) ?? null,
        );

        let state: AvailabilityDayState;
        if (blockedDates.has(dateStr)) state = 'blocked';
        else if (windows.length === 0) state = 'closed';
        else {
          const openMinutes = windows.reduce(
            (sum, w) => sum + Math.max(0, parse24HTimeToMinutes(w.end_time) - parse24HTimeToMinutes(w.start_time)),
            0,
          );
          state = (bookedMinutesByDate.get(dateStr) ?? 0) >= openMinutes ? 'full' : 'open';
        }

        days.push({
          date: dateStr,
          dayOfWeek: d.getDay(),
          label: DAY_INITIALS[d.getDay()] ?? '',
          state,
          closesAt: windows.length > 0 ? formatTime12(windows[windows.length - 1]!.end_time) : null,
        });
      }

      // "Next free" from the data already in hand — no extra queries. The
      // authoritative resolver (resolveNextAvailableSlot) costs its own
      // batched fetch plus a per-candidate-day slot check, which is far too
      // much for one line of text on the client's hottest screen. It is used
      // only as a fallback when nothing opens up inside the 7-day strip.
      //
      // Deliberately coarse: the earliest working-window start that isn't
      // already covered by a known booking, in whole slot-interval steps.
      // It can therefore differ slightly from the booking picker's own
      // answer, so it is presented as guidance ("Next free …"), never used
      // to gate a booking — the server-side enforce_booking_bookability
      // trigger remains the only authority.
      const SLOT_STEP = 30;
      let nextFree: { date: string; time: string } | null = null;
      for (const day of days) {
        if (day.state !== 'open') continue;
        const windows = resolveWorkingWindows(
          windowsByDow.get(day.dayOfWeek) ?? [],
          overridesByDate.get(day.date) ?? [],
          availByDow.get(day.dayOfWeek) ?? null,
        );
        const spans = bookedSpansByDate.get(day.date) ?? [];
        const isToday = day.date === todayStr;
        const nowMins = isToday ? new Date().getHours() * 60 + new Date().getMinutes() : -1;

        for (const w of windows) {
          const openM = parse24HTimeToMinutes(w.start_time);
          const closeM = parse24HTimeToMinutes(w.end_time);
          for (let m = openM; m < closeM; m += SLOT_STEP) {
            if (isToday && m <= nowMins) continue;
            const taken = spans.some(s => m < s.end && s.start < m + SLOT_STEP);
            if (!taken) {
              nextFree = { date: day.date, time: formatMinutesTo12h(m) };
              break;
            }
          }
          if (nextFree) break;
        }
        if (nextFree) break;
      }

      // Nothing inside the strip — only now pay for the wider search.
      if (!nextFree && includeExtendedSearch) {
        nextFree = await this.resolveNextAvailableSlot(providerId, undefined, undefined, searchDays);
      }

      const todayDay = days[0]!;
      let state: AvailabilityState;
      let headline: string;
      if (todayDay.state === 'open') {
        state = 'open';
        headline = todayDay.closesAt ? `Open today until ${todayDay.closesAt}` : 'Open today';
      } else if (todayDay.state === 'full') {
        state = 'full';
        headline = 'Open today';
      } else if (todayDay.state === 'blocked') {
        state = 'blocked';
        headline = 'Away today';
      } else {
        state = 'closed';
        headline = 'Closed today';
      }

      let detail: string | null;
      if (nextFree) {
        detail = nextFree.date === todayStr
          ? `Next free ${nextFree.time}`
          : `Next free ${formatShortDate(nextFree.date)} ${nextFree.time}`;
      } else if (includeExtendedSearch) {
        detail = 'No availability in the next few weeks';
      } else {
        detail = null;
      }

      return { state, headline, detail, days, nextFree };
    } catch (error) {
      logger.error('Error building availability summary:', error);
      return null;
    }
  },

  /**
   * The provider's recurring weekly schedule, Monday → Sunday, for a plain
   * "Opening Hours" listing — distinct from getAvailabilitySummary's rolling
   * 7-day booking-status strip, which mixes in blocked/fully-booked state and
   * isn't fixed to calendar weekdays. Not gated by has_gone_live here (see
   * getAvailabilitySummary's doc comment) — callers query on an id already
   * resolved through a gated path.
   *
   * Same source-of-truth precedence as ProviderScheduleScreen's own editor:
   * provider_availability_windows (current schema, supports multiple periods
   * per day) wins when present; provider_availability (legacy single
   * open/close row) is the fallback for providers who haven't migrated.
   * Date-specific overrides/blocked-dates are deliberately NOT applied here —
   * those describe a single date, not the recurring week this listing shows.
   */
  async getWeeklyOpeningHours(providerIdOrName: string): Promise<WeeklyOpeningHoursDay[] | null> {
    try {
      const providerId = await resolveProviderId(providerIdOrName);
      if (!providerId) return null;
      return buildWeeklyOpeningHours(await fetchWeeklyScheduleRows(providerId));
    } catch (error) {
      logger.error('Error building weekly opening hours:', error);
      return null;
    }
  },

};

export default AvailabilityService;
