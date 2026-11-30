// CERVICED Wrapped: one year of completed appointments, counted up.
//
// Pure — no React, no Supabase — so the numbers are tested on their own
// (src/tests/wrappedSummary.test.ts). The rows come from
// getMyWrappedBookings (a client's own appointments) or
// getMyProviderWrappedBookings (everything a provider did); the same summary
// serves both, and WrappedScreen picks which figures each side sees.
import type { WrappedBookingRow } from '../../services/databaseService';

export interface WrappedTop {
  name: string;
  count: number;
}

export interface WrappedSummary {
  year: number;
  /** Completed appointments in the year. */
  appointments: number;
  /** Total booked time across them, in minutes. */
  minutes: number;
  topService: WrappedTop | null;
  /** Stored category id (HAIR, NAILS, …) — translate the label at render. */
  topCategory: WrappedTop | null;
  /** 0 = January. */
  busiestMonth: { month: number; count: number } | null;
  /** 0 = Sunday, as Date.getDay(). */
  busiestWeekday: { day: number; count: number } | null;
  // Client side
  providers: number;
  topProvider: WrappedTop | null;
  // Provider side
  clients: number;
  /** Clients seen two or more times in the year. */
  returningClients: number;
}

/** 'HH:MM[:SS]' → minutes since midnight, or null if it doesn't parse. */
function toMinutes(time: string | null | undefined): number | null {
  if (!time) return null;
  const match = /^(\d{1,2}):(\d{2})/.exec(time);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

/** Highest count wins; a tie goes to the name that sorts first, so the
 *  answer never depends on the order the rows happened to arrive in. */
function topOf(counts: Map<string, number>): WrappedTop | null {
  let best: WrappedTop | null = null;
  counts.forEach((count, name) => {
    if (!best || count > best.count || (count === best.count && name.localeCompare(best.name) < 0)) {
      best = { name, count };
    }
  });
  return best;
}

/** Same rule for numbered buckets (months, weekdays): earliest wins a tie. */
function topIndex(counts: number[]): { index: number; count: number } | null {
  let best: { index: number; count: number } | null = null;
  counts.forEach((count, index) => {
    if (count > 0 && (!best || count > best.count)) best = { index, count };
  });
  return best;
}

function bump(map: Map<string, number>, key: string | null | undefined): void {
  const name = key?.trim();
  if (name) map.set(name, (map.get(name) ?? 0) + 1);
}

export function buildWrapped(rows: readonly WrappedBookingRow[], year: number): WrappedSummary {
  const prefix = `${year}-`;
  const services = new Map<string, number>();
  const categories = new Map<string, number>();
  const providerVisits = new Map<string, number>();
  const providerNames = new Map<string, string>();
  const clientVisits = new Map<string, number>();
  const months = new Array<number>(12).fill(0);
  const weekdays = new Array<number>(7).fill(0);
  let appointments = 0;
  let minutes = 0;

  for (const row of rows) {
    if (!row.booking_date?.startsWith(prefix)) continue;
    appointments += 1;

    bump(services, row.service_name_snapshot);
    bump(categories, row.service_category_snapshot);
    if (row.user_id) clientVisits.set(row.user_id, (clientVisits.get(row.user_id) ?? 0) + 1);
    if (row.provider_id) {
      providerVisits.set(row.provider_id, (providerVisits.get(row.provider_id) ?? 0) + 1);
      const name = row.provider_name_snapshot?.trim();
      if (name) providerNames.set(row.provider_id, name);
    }

    // booking_date is a plain calendar date; read it as one, not as UTC
    // midnight, or the weekday shifts for anyone west of Greenwich.
    const [y = NaN, m = NaN, d = NaN] = row.booking_date.split('-').map(Number);
    const date = new Date(y, m - 1, d);
    if (!Number.isNaN(date.getTime())) {
      months[date.getMonth()] = (months[date.getMonth()] ?? 0) + 1;
      weekdays[date.getDay()] = (weekdays[date.getDay()] ?? 0) + 1;
    }

    const start = toMinutes(row.booking_time);
    const end = toMinutes(row.end_time);
    if (start !== null && end !== null && end > start) minutes += end - start;
  }

  // The provider with the most visits, named by their latest snapshot. Keyed
  // by id, not name, so a rename mid-year doesn't split one provider in two.
  const providerByName = new Map<string, number>();
  providerVisits.forEach((count, id) => {
    const name = providerNames.get(id);
    if (name) providerByName.set(name, Math.max(providerByName.get(name) ?? 0, count));
  });

  const month = topIndex(months);
  const weekday = topIndex(weekdays);
  let returningClients = 0;
  clientVisits.forEach((count) => { if (count >= 2) returningClients += 1; });

  return {
    year,
    appointments,
    minutes,
    topService: topOf(services),
    topCategory: topOf(categories),
    busiestMonth: month ? { month: month.index, count: month.count } : null,
    busiestWeekday: weekday ? { day: weekday.index, count: weekday.count } : null,
    providers: providerVisits.size,
    topProvider: topOf(providerByName),
    clients: clientVisits.size,
    returningClients,
  };
}

/** Whole hours for the headline; anything under an hour still reads as 1. */
export function wrappedHours(minutes: number): number {
  if (minutes <= 0) return 0;
  return Math.max(1, Math.round(minutes / 60));
}
