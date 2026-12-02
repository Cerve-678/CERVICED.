/** A day and the times on it ("HH:MM", 24-hour) offered to a client to move to. */
export interface RescheduleSlotDay {
  date: string;
  times: string[];
}

const MAX_DAYS = 5;
const MAX_TIMES_PER_DAY = 6;

/**
 * Becca hands the times she found to the provider's reschedule sheet as a
 * navigation param, so they're checked on arrival: anything malformed is
 * dropped, duplicates are removed and the list is kept short. An empty result
 * means the sheet opens empty, as it always did.
 */
export function parseSuggestedSlots(value: unknown): RescheduleSlotDay[] {
  if (!Array.isArray(value)) return [];
  const days: RescheduleSlotDay[] = [];
  for (const entry of value.slice(0, MAX_DAYS)) {
    if (!entry || typeof entry !== 'object') continue;
    const { date, times } = entry as { date?: unknown; times?: unknown };
    if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !Array.isArray(times)) continue;
    const valid = [...new Set(times.filter((t): t is string => typeof t === 'string' && /^\d{2}:\d{2}$/.test(t)))]
      .slice(0, MAX_TIMES_PER_DAY);
    if (valid.length > 0) days.push({ date, times: valid });
  }
  return days;
}

/**
 * Up to `count` of a day's free times, spread from first to last, so the
 * client gets a morning, a middle and a late option rather than three
 * back-to-back slots.
 */
export function spreadTimes(times: string[], count: number): string[] {
  if (count <= 0) return [];
  if (times.length <= count) return times;
  if (count === 1) return times.slice(0, 1);
  const picked: string[] = [];
  for (let i = 0; i < count; i++) {
    picked.push(times[Math.round((i * (times.length - 1)) / (count - 1))]!);
  }
  return [...new Set(picked)];
}
