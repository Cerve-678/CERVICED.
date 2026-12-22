import { tr } from '../../i18n';
import { formatShortDate, formatTime12 } from '../../utils/dateUtils';
import type { TranslationKey } from '../../i18n/types';
import type { OwnRule } from './waitlist';

const QUESTIONS: Record<OwnRule, { title: TranslationKey; one: TranslationKey; some: TranslationKey }> = {
  hours: {
    title: 'providerBookings.waitlist.outsideHoursTitle',
    one: 'providerBookings.waitlist.outsideHours',
    some: 'providerBookings.detail.reschedule.someOutsideHours',
  },
  window: {
    title: 'providerBookings.detail.reschedule.pastWindowTitle',
    one: 'providerBookings.detail.reschedule.pastWindow',
    some: 'providerBookings.detail.reschedule.somePastWindow',
  },
  notice: {
    title: 'providerBookings.detail.reschedule.insideNoticeTitle',
    one: 'providerBookings.detail.reschedule.insideNotice',
    some: 'providerBookings.detail.reschedule.someInsideNotice',
  },
};

/**
 * What a provider is asked before new times that one of their own diary rules
 * would refuse go to the client: their hours, their booking window or their
 * minimum notice. The database refuses the whole offer without saying which
 * time it stopped at, so only an offer of one time names it.
 */
export function offerAnywayQuestion(
  rule: OwnRule,
  slots: { date: string; times: string[] }[],
  name: string,
): { title: string; message: string } {
  const all = slots.flatMap(slot => slot.times.map(time => ({ date: slot.date, time })));
  const only = all.length === 1 ? all[0] : undefined;
  const q = QUESTIONS[rule];
  return {
    title: tr(q.title),
    message: only
      ? tr(q.one, { date: formatShortDate(only.date), time: formatTime12(only.time), name })
      : tr(q.some, { name }),
  };
}
