/**
 * Hours worked and the new/returning client split on the provider analytics
 * screen. Pure, so the screen and the tests read the same rules.
 */

/** The booking fields these figures need. */
export interface StatsBooking {
  user_id: string;
  booking_date: string; // 'YYYY-MM-DD'
  booking_time: string; // 'HH:MM' or 'HH:MM:SS'
  end_time: string | null;
}

function toMinutes(time: string): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/**
 * Minutes spent in appointments. Times that overlap on the same day (a group
 * booking is one row per guest at the same time) count once, so this is time
 * the provider actually spent working, not the sum of every row. A legacy row
 * with no end time is left out rather than guessed at.
 */
export function minutesWorked(bookings: readonly StatsBooking[]): number {
  const byDay = new Map<string, [number, number][]>();
  for (const b of bookings) {
    if (!b.end_time) continue;
    const start = toMinutes(b.booking_time);
    const end = toMinutes(b.end_time);
    if (start === null || end === null || end <= start) continue;
    const list = byDay.get(b.booking_date);
    if (list) list.push([start, end]);
    else byDay.set(b.booking_date, [[start, end]]);
  }

  let total = 0;
  for (const spans of byDay.values()) {
    spans.sort((a, b) => a[0] - b[0]);
    let [curStart, curEnd] = spans[0]!;
    for (let i = 1; i < spans.length; i++) {
      const [s, e] = spans[i]!;
      if (s <= curEnd) {
        curEnd = Math.max(curEnd, e);
      } else {
        total += curEnd - curStart;
        curStart = s;
        curEnd = e;
      }
    }
    total += curEnd - curStart;
  }
  return total;
}

/** Hours to one decimal place, for a tile ("12.5"). */
export function hoursFromMinutes(minutes: number): number {
  return Math.round((minutes / 60) * 10) / 10;
}

export interface ClientMix {
  /** Different clients with a completed appointment in the period. */
  served: number;
  /** Clients whose visit in the period is the only one they've had with you. */
  newClients: number;
  /** Clients who have booked with you more than once: earlier than the
   *  period, or more than once inside it. */
  returning: number;
}

/**
 * Splits the clients served in a period into new and returning.
 * `completedInPeriod` is the period's completed bookings; `seenBefore` holds
 * the clients who had a completed booking with this provider before the
 * period started (empty for "all time", where there is no before).
 */
export function clientMix(
  completedInPeriod: readonly Pick<StatsBooking, 'user_id'>[],
  seenBefore: ReadonlySet<string>,
): ClientMix {
  const visits = new Map<string, number>();
  for (const b of completedInPeriod) {
    visits.set(b.user_id, (visits.get(b.user_id) ?? 0) + 1);
  }
  let returning = 0;
  for (const [id, count] of visits) {
    if (count > 1 || seenBefore.has(id)) returning++;
  }
  return { served: visits.size, newClients: visits.size - returning, returning };
}
