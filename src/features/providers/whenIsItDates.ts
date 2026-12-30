// src/features/providers/whenIsItDates.ts
// Pure date and time helpers for the "When is it?" step of DidYouBookSheet:
// the month grid it draws, the times its wheel offers, and the window of days
// client_external_bookings accepts.

/** Times on the wheel, as minutes after midnight: 6:00am to 10:00pm in
 *  quarter hours, so 10:15 and 2:45 bookings can be noted exactly. */
export const WHEEL_START_MINUTES = 6 * 60;
export const WHEEL_END_MINUTES = 22 * 60;
export const WHEEL_STEP_MINUTES = 15;
export const DEFAULT_WHEEL_MINUTES = 10 * 60;

export const WHEEL_MINUTES: readonly number[] = Array.from(
  { length: (WHEEL_END_MINUTES - WHEEL_START_MINUTES) / WHEEL_STEP_MINUTES + 1 },
  (_, index) => WHEEL_START_MINUTES + index * WHEEL_STEP_MINUTES,
);

/** How far back and forward an entry may go. Mirrors the insert policy
 *  client_external_bookings_insert_own (current_date - 365 .. + 730). */
export const ENTRY_DAYS_BACK = 365;
export const ENTRY_DAYS_AHEAD = 730;

export function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}

export function addMonths(month: Date, count: number): Date {
  return new Date(month.getFullYear(), month.getMonth() + count, 1);
}

function addDays(date: Date, count: number): Date {
  const d = startOfDay(date);
  d.setDate(d.getDate() + count);
  return d;
}

export function isSameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** Whether a day can be saved as an entry, counted from `today`. */
export function isInEntryWindow(day: Date, today: Date): boolean {
  const d = startOfDay(day).getTime();
  return d >= addDays(today, -ENTRY_DAYS_BACK).getTime() && d <= addDays(today, ENTRY_DAYS_AHEAD).getTime();
}

/** Whether the month before/after `month` still holds a day in the window. */
export function canShowMonth(month: Date, today: Date): boolean {
  const first = startOfMonth(month);
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  return last.getTime() >= addDays(today, -ENTRY_DAYS_BACK).getTime()
    && first.getTime() <= addDays(today, ENTRY_DAYS_AHEAD).getTime();
}

/** One month laid out Monday first, in whole weeks: null for the blank cells
 *  before the 1st and after the last day. */
export function monthGrid(month: Date): (Date | null)[] {
  const first = startOfMonth(month);
  const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
  // getDay(): 0 = Sunday. Monday-first, so Sunday sits in the 7th column.
  const leading = (first.getDay() + 6) % 7;
  const cells: (Date | null)[] = Array.from({ length: leading }, () => null);
  for (let day = 1; day <= daysInMonth; day += 1) {
    cells.push(new Date(first.getFullYear(), first.getMonth(), day));
  }
  while (cells.length % 7 !== 0) cells.push(null);
  return cells;
}

/** Day indexes (0 = Sunday) in the order the grid's header shows them. */
export const MONDAY_FIRST_DAY_INDEXES: readonly number[] = [1, 2, 3, 4, 5, 6, 0];

/** "HH:MM" for a wheel time. */
export function minutesToHHMM(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/** A wheel time as a Date on `day`, for the 12-hour formatter. */
export function minutesOnDay(day: Date, minutes: number): Date {
  const d = startOfDay(day);
  d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  return d;
}

/** The wheel row nearest a scroll offset, clamped to the list. */
export function wheelIndexForOffset(offsetY: number, rowHeight: number): number {
  const index = Math.round(offsetY / rowHeight);
  return Math.max(0, Math.min(WHEEL_MINUTES.length - 1, index));
}
