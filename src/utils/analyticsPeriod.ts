import { dateToYMD, dayName, monthName } from './dateUtils';
import { tr } from '../i18n/translate';

/** The range selector on the provider analytics screen. Each pill covers
 *  exactly what it says, ending today: 7d and 30d have a bar per day, 90d a
 *  bar per week, and "all" a bar per calendar month. */
export type AnalyticsRange = '7d' | '30d' | '90d' | 'all';

/** Inclusive YYYY-MM-DD window. */
export interface PeriodWindow {
  start: string;
  end: string;
}

export interface ChartBucket {
  label: string;
  start: string;
  end: string;
}

// Parsed at noon so a DST change can never roll the calendar day.
function parseYMD(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(y!, m! - 1, d!, 12);
}

export function addDays(ymd: string, n: number): string {
  const d = parseYMD(ymd);
  d.setDate(d.getDate() + n);
  return dateToYMD(d);
}

/** `barCount` calendar months, oldest first, ending on the month `today`
 *  falls in (that last one runs to its real month end). */
function calendarMonthBuckets(barCount: number, today: string): ChartBucket[] {
  const now = parseYMD(today);
  return Array.from({ length: barCount }, (_, i) => {
    const month = new Date(now.getFullYear(), now.getMonth() - (barCount - 1 - i), 1, 12);
    const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 0, 12);
    return {
      label: monthName(month.getMonth(), 'short'),
      start: dateToYMD(month),
      end: dateToYMD(monthEnd),
    };
  });
}

const RANGE_DAYS = { '7d': 7, '30d': 30, '90d': 90 } as const;

/** The current period: the last 7, 30 or 90 days, today included, or `null`
 *  for "all time". Compared as date strings, so the boundary day is never
 *  lost to a time-of-day comparison. */
export function currentWindow(range: AnalyticsRange, today: string): PeriodWindow | null {
  if (range === 'all') return null;
  return { start: addDays(today, -(RANGE_DAYS[range] - 1)), end: today };
}

/** The window of equal length immediately before `currentWindow`. */
export function previousWindow(range: AnalyticsRange, today: string): PeriodWindow | null {
  const current = currentWindow(range, today);
  if (!current) return null;
  return { start: addDays(current.start, -RANGE_DAYS[range as '7d']), end: addDays(current.start, -1) };
}

export function inWindow(date: string, window: PeriodWindow | null): boolean {
  if (!window) return true;
  return date >= window.start && date <= window.end;
}

/** Copy for "vs X" under the hero number. `null` when there's nothing to compare. */
export function previousPeriodLabel(range: AnalyticsRange): string | null {
  switch (range) {
    case '7d': return tr('providerBusiness.analytics.period.7d');
    case '30d': return tr('providerBusiness.analytics.period.30d');
    case '90d': return tr('providerBusiness.analytics.period.90d');
    case 'all': return null;
  }
}

const MIN_MONTH_BARS = 6;
const MAX_MONTH_BARS = 12;

function dayMonthLabel(ymd: string): string {
  const d = parseYMD(ymd);
  return `${d.getDate()} ${monthName(d.getMonth(), 'short')}`;
}

/** Chart bars that tile the selected range exactly, so they always add up to
 *  the headline number: 7d → 7 daily bars, 30d → 30 daily bars, 90d → weekly
 *  bars counted back from today (the oldest one is the 6 days left over), all
 *  time → calendar months (6 to 12 of the most recent). */
export function chartBuckets(
  range: AnalyticsRange,
  today: string,
  earliest?: string | null,
): ChartBucket[] {
  if (range === '7d') {
    return Array.from({ length: 7 }, (_, i) => {
      const day = addDays(today, i - 6);
      return {
        label: dayName(parseYMD(day).getDay(), 'short'),
        start: day,
        end: day,
      };
    });
  }

  if (range === '30d') {
    return Array.from({ length: 30 }, (_, i) => {
      const day = addDays(today, i - 29);
      return { label: dayMonthLabel(day), start: day, end: day };
    });
  }

  if (range === '90d') {
    const windowStart = currentWindow('90d', today)!.start;
    const buckets: ChartBucket[] = [];
    for (let end = today; end >= windowStart; end = addDays(end, -7)) {
      const weekStart = addDays(end, -6);
      const start = weekStart < windowStart ? windowStart : weekStart;
      buckets.unshift({ label: dayMonthLabel(start), start, end });
    }
    return buckets;
  }

  const now = parseYMD(today);
  let count = MIN_MONTH_BARS;
  if (earliest) {
    const from = parseYMD(earliest);
    const span = (now.getFullYear() - from.getFullYear()) * 12 + (now.getMonth() - from.getMonth()) + 1;
    count = Math.min(MAX_MONTH_BARS, Math.max(MIN_MONTH_BARS, span));
  }
  return calendarMonthBuckets(count, today);
}
