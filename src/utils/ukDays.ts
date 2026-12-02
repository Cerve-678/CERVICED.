// src/utils/ukDays.ts
// UK calendar days as 'YYYY-MM-DD', whatever timezone the phone is set to:
// bookings are stored on the UK clock. (Moved here from calendarBusyBlocks
// when calendar busy-time sync was removed on 2026-12-02.)
import { ukOffsetMinutes } from './bookingHorizon';

const MINUTE_MS = 60_000;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

function ymdFromWallMs(wallMs: number): string {
  const d = new Date(wallMs);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** Today's date in the UK, 'YYYY-MM-DD'. */
export function ukTodayYmd(now: Date = new Date()): string {
  return ymdFromWallMs(now.getTime() + ukOffsetMinutes(now) * MINUTE_MS);
}

/** The UK date `days` after `ymd`. */
export function addDaysYmd(ymd: string, days: number): string {
  const [y, m, d] = ymd.split('-').map(Number) as [number, number, number];
  return ymdFromWallMs(Date.UTC(y, m - 1, d + days));
}
