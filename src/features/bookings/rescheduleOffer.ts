import { tr } from '../../i18n';
import { formatShortDate, formatTime12 } from '../../utils/dateUtils';

/**
 * What a provider is asked before new times outside their own hours go to the
 * client. The database refuses the whole offer without saying which time it
 * stopped at, so only an offer of one time names it.
 */
export function outsideHoursQuestion(slots: { date: string; times: string[] }[], name: string): string {
  const all = slots.flatMap(slot => slot.times.map(time => ({ date: slot.date, time })));
  const only = all.length === 1 ? all[0] : undefined;
  return only
    ? tr('providerBookings.waitlist.outsideHours', { date: formatShortDate(only.date), time: formatTime12(only.time), name })
    : tr('providerBookings.detail.reschedule.someOutsideHours', { name });
}
