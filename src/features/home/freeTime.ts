// When a provider in Available this week is next free, in square boxes under
// their name (owner, 2026-12-30): up to three times on Today and Tomorrow, and
// on This week one box per day, up to five different days. The server sends each
// time on the UK clock as 'YYYY-MM-DDTHH:MM:SS' (no zone), so it is read as
// written, never through the phone's own timezone.
import { tr } from '../../i18n/translate';
import { localeForLanguage } from '../../i18n/languageStore';
import type { FreeWindow } from './MixLists';

const WALL_TIME = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/;

/** Boxes under one name at most: three times on a day's tab, five days on This week. */
export const FREE_TIMES_SHOWN: Record<FreeWindow, number> = { today: 3, tomorrow: 3, week: 5 };

/** One box: the time, and on This week the day above it. */
export interface FreeSlot {
  key: string;
  /** "Today", "Thu", "Fri"; null on the Today and Tomorrow tabs, where the tab says the day. */
  day: string | null;
  /** "9am", "2:30pm" */
  time: string;
}

/** "9am", "2:30pm", "12pm": short enough for five boxes in a row. */
export function boxTime(hhmm: string): string | null {
  const match = /^(\d{1,2}):(\d{2})/.exec(hhmm);
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (hours > 23 || minutes > 59) return null;
  const hour12 = hours % 12 === 0 ? 12 : hours % 12;
  return `${hour12}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''}${hours >= 12 ? 'pm' : 'am'}`;
}

/** "Today", then the short day name: five boxes leave no room for "Tomorrow". */
function dayWord(ymd: string, todayYmd: string): string {
  if (ymd === todayYmd) return tr('discover.home.free.today');
  const [y, m, d] = ymd.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(localeForLanguage(), { weekday: 'short', timeZone: 'UTC' });
}

/** The boxes for one provider in one tab, earliest first; unreadable times are left out. */
export function freeSlots(window: FreeWindow, wallTimes: readonly string[] | null | undefined, todayYmd: string): FreeSlot[] {
  const slots: FreeSlot[] = [];
  for (const wallTime of wallTimes ?? []) {
    const match = WALL_TIME.exec(wallTime);
    if (!match) continue;
    const [, ymd, hhmm] = match as unknown as [string, string, string];
    const time = boxTime(hhmm);
    if (!time) continue;
    slots.push({ key: wallTime, day: window === 'week' ? dayWord(ymd, todayYmd) : null, time });
    if (slots.length === FREE_TIMES_SHOWN[window]) break;
  }
  return slots;
}
