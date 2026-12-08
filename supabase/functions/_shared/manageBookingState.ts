// What the website's booking page may do with a booking, worked out on the
// server by manage-booking. Mirrors the app's BookingDetailScreen, so a client
// gets the same buttons and the same warnings on either:
//  • a request the provider hasn't answered can be withdrawn before its time;
//  • a confirmed booking can be cancelled until it starts;
//  • inside the provider's notice window, or after moving the booking once the
//    window had started, the provider's cancellation policy applies.
// cancel_own_booking() and apply-cancellation-refund remain the rules that
// decide what actually happens; this only decides what to offer and say.

export interface ManageBookingRow {
  status: string;
  payment_status: string | null;
  deposit_amount: number | string | null;
  late_reschedule_from: string | null;
  policy_snapshot: Record<string, unknown> | null;
  late_cancel_fee_pence: number | null;
}

export interface ManageBookingCancel {
  /** Which button to show, if any: 'withdraw' a pending request, 'cancel' a confirmed booking. */
  action: 'withdraw' | 'cancel' | null;
  /** Inside the provider's notice window right now. */
  isPastWindow: boolean;
  /** The provider's cancellation policy applies to cancelling now. */
  policyApplies: boolean;
  /** The booking's notice window in hours; 0 when there isn't one. */
  noticeHours: number;
  /** The frozen policy makes the deposit non-refundable. */
  depositNonRefundable: boolean;
  /** What the provider could charge on top of a kept deposit if cancelled late. */
  lateCancelFeePence: number | null;
}

/** Mirror of cancel_notice_hours() (SQL): an explicit column value wins, else
 *  the policy's cancelNotice, else no window. */
export function providerNoticeHours(column: unknown, policies: Record<string, unknown> | null): number {
  const hours = Number(column);
  if (Number.isFinite(hours) && hours > 0) return hours;
  switch (policies?.['cancelNotice']) {
    case '24h': return 24;
    case '48h': return 48;
    case '72h': return 72;
    default: return 0;
  }
}

/** A link opens its booking until the end of the appointment day (UK). */
export function manageLinkStillOpen(bookingDate: string, londonToday: string): boolean {
  return bookingDate >= londonToday;
}

export function manageBookingCancel(
  row: ManageBookingRow,
  opts: { noticeHours: number; appointmentMs: number; nowMs: number },
): ManageBookingCancel {
  const notice = opts.noticeHours > 0 ? opts.noticeHours : 0;
  // Nothing once the appointment time has come, request or not: the app
  // shows no Cancel then, and a withdrawn request after its time is no answer.
  const ahead = opts.appointmentMs > opts.nowMs;
  const action = !ahead ? null : row.status === 'pending' ? 'withdraw' : row.status === 'confirmed' ? 'cancel' : null;
  const isPastWindow = row.status === 'confirmed' && notice > 0
    && Number.isFinite(opts.appointmentMs)
    && (opts.appointmentMs - opts.nowMs) / 3_600_000 < notice;
  const policyApplies = isPastWindow || (!!row.late_reschedule_from && notice > 0);
  const depositNonRefundable = row.policy_snapshot?.['depositNonRefundable'] === true
    && (row.payment_status === 'deposit_paid' || Number(row.deposit_amount ?? 0) > 0);
  const fee = Number(row.late_cancel_fee_pence ?? 0);
  const lateCancelFeePence = action && row.payment_status === 'deposit_paid' && fee > 0 ? fee : null;
  return { action, isPastWindow, policyApplies, noticeHours: notice, depositNonRefundable, lateCancelFeePence };
}

// ── Moving it ───────────────────────────────────────────────────────────────
// The same flow as the app's RescheduleScreen: the client asks for a new time,
// the provider offers times back (or offers them first, when they need to
// move it), and the client picks one or turns them down. The reschedule
// functions underneath decide what is allowed; this only decides what the
// page shows.

/** One day the provider offered, as booking_reschedule_requests stores it. */
export interface OfferedDay {
  date: string;
  times: string[];
}

export interface ManageBookingRescheduleRequest {
  status: string;
  requested_by: string | null;
  requested_dates: string[] | null;
  requested_times: (string | null)[] | null;
  provider_available_slots: unknown;
  response_note: string | null;
  cancel_if_declined: boolean | null;
  group_reschedule_batch_id: string | null;
}

export type ManageBookingReschedule =
  /** Nothing in progress: the client may ask for a new time. */
  | { state: 'can_ask' }
  /** Asked; waiting for the provider. */
  | { state: 'asked'; asked: { date: string; time: string | null }[] }
  /** The provider offered times to pick from. */
  | { state: 'offered'; offered: OfferedDay[]; note: string | null; byProvider: boolean; cancelIfDeclined: boolean }
  /** Not from the website: services booked together, or a booking that isn't
   *  upcoming and confirmed. */
  | { state: 'unavailable' };

/** "14:30:00" / "2:30 PM" / "14:30" → "14:30", or null when it isn't a time. */
export function toHhmm(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const match = /^\s*(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp][Mm])?\s*$/.exec(raw);
  if (!match) return null;
  let hours = Number(match[1]);
  const minutes = Number(match[2]);
  const meridiem = match[3]?.toLowerCase();
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (meridiem === 'pm' ? 12 : 0);
  }
  if (hours > 23 || minutes > 59) return null;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

/** The offered days, cleaned: real dates, times as HH:MM, empty days dropped. */
export function offeredDays(raw: unknown): OfferedDay[] {
  if (!Array.isArray(raw)) return [];
  return raw.flatMap((day) => {
    const date = (day as { date?: unknown })?.date;
    const times = (day as { times?: unknown })?.times;
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(times)) return [];
    const clean = times.map(toHhmm).filter((t): t is string => t !== null);
    return clean.length > 0 ? [{ date, times: clean }] : [];
  });
}

/** Whether date + time is one of the times the provider offered. */
export function isOfferedTime(offered: OfferedDay[], date: string, time: string): boolean {
  const hhmm = toHhmm(time);
  return hhmm !== null && offered.some(day => day.date === date && day.times.includes(hhmm));
}

export function manageBookingReschedule(
  booking: { status: string; group_booking_count: number | null },
  request: ManageBookingRescheduleRequest | null,
  opts: { appointmentMs: number; nowMs: number },
): ManageBookingReschedule {
  const together = (Number(booking.group_booking_count) || 1) > 1 || !!request?.group_reschedule_batch_id;
  if (booking.status !== 'confirmed' || together || !(opts.appointmentMs > opts.nowMs)) {
    return { state: 'unavailable' };
  }
  if (request?.status === 'provider_responded') {
    const offered = offeredDays(request.provider_available_slots);
    if (offered.length > 0) {
      return {
        state: 'offered',
        offered,
        note: request.response_note?.trim() || null,
        byProvider: request.requested_by === 'provider',
        cancelIfDeclined: request.cancel_if_declined === true,
      };
    }
  }
  if (request?.status === 'pending') {
    const dates = request.requested_dates ?? [];
    return {
      state: 'asked',
      asked: dates.map((date, i) => ({ date, time: toHhmm(request.requested_times?.[i] ?? null) })),
    };
  }
  return { state: 'can_ask' };
}

/** The new end time for a booking moved to `newTime`: the same length as now. */
export function movedEndTime(startTime: string, endTime: string | null, newTime: string): string | null {
  const start = toHhmm(startTime);
  const end = endTime ? toHhmm(endTime) : null;
  const next = toHhmm(newTime);
  if (!start || !next) return null;
  const minutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
  const length = end ? minutes(end) - minutes(start) : 60;
  const finish = minutes(next) + (length > 0 ? length : 60);
  // A move may not run past midnight: the booking would end on another day.
  if (finish >= 24 * 60) return null;
  return `${String(Math.floor(finish / 60)).padStart(2, '0')}:${String(finish % 60).padStart(2, '0')}`;
}

/** reschedule_reply_window() as words: "00:45:00" → "45 minutes",
 *  "02:00:00" → "2 hours". Null when it can't be read, so the email says no
 *  deadline rather than a wrong one. */
export function replyWindowWords(interval: string | null): string | null {
  const match = interval ? /^(\d+):(\d{2}):(\d{2})$/.exec(interval.trim()) : null;
  if (!match) return null;
  const minutes = Number(match[1]) * 60 + Number(match[2]);
  if (minutes <= 0) return null;
  if (minutes % 60 === 0) {
    const hours = minutes / 60;
    return `${hours} hour${hours === 1 ? '' : 's'}`;
  }
  return `${minutes} minute${minutes === 1 ? '' : 's'}`;
}
