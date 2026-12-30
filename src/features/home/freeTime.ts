// When a provider in Available this week is next free (owner, 2026-12-30:
// "can't see the day and time under Available this week"). The server sends
// the time on the UK clock as 'YYYY-MM-DDTHH:MM:SS' (no zone), so it is read
// as written, never through the phone's own timezone.
import { tr } from '../../i18n/translate';
import { localeForLanguage } from '../../i18n/languageStore';
import { formatTime12Safe } from '../../utils/dateUtils';
import { addDaysYmd } from '../../utils/ukDays';
import type { FreeWindow } from './MixLists';

const WALL_TIME = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/;

/**
 * "2:30pm" on the Today and Tomorrow tabs, where the day is already the tab's;
 * "Today 2:30pm", "Tomorrow 09:00am" or "Fri 10:00am" on This week.
 * Null when there's no time to show.
 */
export function freeTimeLabel(window: FreeWindow, wallTime: string | null | undefined, todayYmd: string): string | null {
  const match = wallTime ? WALL_TIME.exec(wallTime) : null;
  if (!match) return null;
  const [, ymd, hhmm] = match as unknown as [string, string, string];
  const time = formatTime12Safe(hhmm);
  if (!time) return null;
  if (window !== 'week') return time;
  let day: string;
  if (ymd === todayYmd) day = tr('discover.home.free.today');
  else if (ymd === addDaysYmd(todayYmd, 1)) day = tr('discover.home.free.tomorrow');
  else {
    const [y, m, d] = ymd.split('-').map(Number) as [number, number, number];
    day = new Date(Date.UTC(y, m - 1, d)).toLocaleDateString(localeForLanguage(), { weekday: 'short', timeZone: 'UTC' });
  }
  return `${day} ${time}`;
}
