// When a provider in Available this week is next free: up to three times, in
// square boxes under their name (owner, 2026-12-30). The server sends each
// time on the UK clock as 'YYYY-MM-DDTHH:MM:SS' (no zone), so it is read as
// written, never through the phone's own timezone.
import { tr } from '../../i18n/translate';
import { localeForLanguage } from '../../i18n/languageStore';
import { formatTime12Safe } from '../../utils/dateUtils';
import { addDaysYmd } from '../../utils/ukDays';
import type { FreeWindow } from './MixLists';

const WALL_TIME = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/;

/** Boxes under one name at most. */
export const FREE_TIMES_SHOWN = 3;

/** One box: the time, and on This week the day above it. */
export interface FreeSlot {
  key: string;
  /** "Today", "Tomorrow", "Fri"; null on the Today and Tomorrow tabs, where the tab says the day. */
  day: string | null;
  /** "2:30pm" */
  time: string;
}

function dayWord(ymd: string, todayYmd: string): string {
  if (ymd === todayYmd) return tr('discover.home.free.today');
  if (ymd === addDaysYmd(todayYmd, 1)) return tr('discover.home.free.tomorrow');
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
    const time = formatTime12Safe(hhmm);
    if (!time) continue;
    slots.push({ key: wallTime, day: window === 'week' ? dayWord(ymd, todayYmd) : null, time });
    if (slots.length === FREE_TIMES_SHOWN) break;
  }
  return slots;
}
