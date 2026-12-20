// Booking date/time wording for emails, matching the app's formatLongDate /
// formatTime12 (src/utils/dateUtils.ts). Shared so every email that names an
// appointment words it the same way.

/** "2026-08-26" -> "Wednesday, 26 August 2026", matching the app's formatLongDate. */
export function formatLongDate(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  if (!y || !m || !d) return ymd;
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString('en-GB', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}

/** "14:30:00" -> "2:30pm", matching the app's formatTime12. */
export function formatTime12(value: string): string {
  const [hRaw, minRaw] = value.split(':');
  const h = Number(hRaw);
  if (Number.isNaN(h)) return value;
  const suffix = h >= 12 ? 'pm' : 'am';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  const displayHour = h >= 12 ? String(hour12) : String(hour12).padStart(2, '0');
  return `${displayHour}:${minRaw ?? '00'}${suffix}`;
}

/** A moment as UK wall-clock words: "Tuesday, 5 January 2027 at 2:30pm". Null
 *  when it can't be read. */
export function formatUkMoment(iso: string): string | null {
  const at = new Date(iso);
  if (Number.isNaN(at.getTime())) return null;
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/London' }).format(at);
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).format(at);
  return `${formatLongDate(day)} at ${formatTime12(time)}`;
}

/** Same shape as the app's formatBookingRef: "CRV-" + the stored ref, else
 *  the first 8 hex characters of the id. */
export function formatBookingRef(b: { booking_ref?: string | null; id: string }): string {
  const stored = b.booking_ref?.trim();
  if (stored) return `CRV-${stored.toUpperCase()}`;
  return b.id.replace(/-/g, '').slice(0, 8).toUpperCase();
}
