// Home's maintenance pills (owner's pick, 2026-12-22: option D of the
// "Maintenance pill on Home" canvas, one pill per reminder, side by side,
// under Your Providers). Turns the items useMaintenanceSummary picked into
// what each pill says.

import { countdownFor, needsAttention, type PresentedItem } from '../maintenance/presentation';
import { formatShortDayDate } from '../../utils/dateUtils';
import { tr } from '../../i18n/translate';
import { initialsFor } from '../social/presentation';

export interface MaintenancePillCard {
  id: string;
  /** "Lash infill" */
  title: string;
  /** Who it's with, when the item is linked to an artist. */
  providerName: string | null;
  /** Two letters for the round badge: the artist's, else the item's. */
  initials: string;
  /** "Sat 26 Dec", "Today", "2 days over" or "Book now" (an event). */
  when: string;
  /** Needs the client now (overdue, today or within the week): drawn solid. */
  urgent: boolean;
  /** How far through its gap it is, 0–100, for Home's Due soon bar; null
   *  when there's no gap to measure (an event, or no date). */
  progressPercent: number | null;
}

function whenText(p: PresentedItem): string {
  const c = countdownFor(p);
  switch (c.unit) {
    case 'daysOver': return `${c.value ?? ''} ${tr('maintenance.countdown.daysOver')}`.trim();
    case 'dayOver': return `${c.value ?? ''} ${tr('maintenance.countdown.dayOver')}`.trim();
    case 'today': return tr('maintenance.countdown.today');
    case 'bookNow': return tr('maintenance.countdown.bookNow');
    default: return p.item.dueOn ? formatShortDayDate(p.item.dueOn) : '';
  }
}

export function maintenancePillCards(upNext: readonly PresentedItem[]): MaintenancePillCard[] {
  return upNext.map(p => ({
    id: p.item.id,
    title: p.item.title,
    providerName: p.item.providerName,
    initials: initialsFor(p.item.providerName ?? p.item.title),
    when: whenText(p),
    urgent: needsAttention(p.view.state),
    progressPercent: p.view.progressPercent,
  }));
}
