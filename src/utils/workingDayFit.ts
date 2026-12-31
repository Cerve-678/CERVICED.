/**
 * Does an appointment fit a provider's working day?
 *
 * Normally it has to sit inside one stretch of their hours. A day can have
 * several stretches with a break between them (10:30–13:45 and 15:00–17:30).
 * A service longer than every stretch that day could then never be booked, so
 * it may start inside a stretch and run on into the break. It still never runs
 * past the day's last end. (Owner, 2026-12-31: CuratedByCilva's 3h30 cornrows
 * were "Fully booked" for good against two stretches of 3h15 and 2h30.)
 *
 * The server is the real gate: enforce_booking_bookability,
 * get_services_open_within and get_providers_availability apply exactly this
 * rule (migration 20261231120000). AvailabilityService uses these helpers so
 * the picker never offers a time the database then refuses.
 *
 * Everything is in minutes from midnight. A window's end is exclusive for a
 * start (nobody starts at closing time) and inclusive for an end.
 */

export type MinuteWindow = { start: number; end: number };

/** The longest single stretch of the day, in minutes. 0 for none. */
export function longestStretch(windows: readonly MinuteWindow[]): number {
  return windows.reduce((longest, w) => Math.max(longest, w.end - w.start), 0);
}

/**
 * True when an appointment from `start` to `end` fits the day: inside one
 * stretch, or, when it is longer than every stretch, starting inside one and
 * ending by the day's last end.
 */
export function fitsWorkingDay(windows: readonly MinuteWindow[], start: number, end: number): boolean {
  if (end <= start) return false;
  if (windows.some(w => start >= w.start && end <= w.end)) return true;
  return runsIntoBreak(windows, start, end);
}

/**
 * True only for the case the rule adds: longer than every stretch, starting
 * inside one, ending by the day's last end.
 */
export function runsIntoBreak(windows: readonly MinuteWindow[], start: number, end: number): boolean {
  if (windows.length < 2 || end <= start) return false;
  if (end - start <= longestStretch(windows)) return false;
  const lastEnd = Math.max(...windows.map(w => w.end));
  return end <= lastEnd && windows.some(w => start >= w.start && start < w.end);
}

/**
 * Whether a service of `lengthMinutes` only fits a day with these stretches
 * by running into a break: longer than every stretch, but no longer than
 * the first start to the last end. Drives the provider's note in Scheduling.
 */
export function serviceRunsIntoBreak(windows: readonly MinuteWindow[], lengthMinutes: number): boolean {
  if (windows.length < 2 || lengthMinutes <= longestStretch(windows)) return false;
  const firstStart = Math.min(...windows.map(w => w.start));
  const lastEnd = Math.max(...windows.map(w => w.end));
  return lengthMinutes <= lastEnd - firstStart;
}

/**
 * The services that, on at least one working day, only fit by running into a
 * break, in the order given. `week` is each working day's stretches.
 */
export function servicesRunningIntoBreak<T extends { durationMinutes: number }>(
  services: readonly T[],
  week: readonly (readonly MinuteWindow[])[],
): T[] {
  return services.filter(service =>
    service.durationMinutes > 0 && week.some(day => serviceRunsIntoBreak(day, service.durationMinutes)),
  );
}
