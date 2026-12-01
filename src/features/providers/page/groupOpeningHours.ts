// src/features/providers/page/groupOpeningHours.ts
//
// Opening hours folded into runs of days with the same hours ("Tuesday –
// Friday 10:00am - 7:00pm"), for the page styles that show them as a short
// card rather than a row a day (Collage, from the nikahairlab page).

import type { WeeklyOpeningHoursDay } from "../../../services/AvailabilityService";

export interface OpeningHoursRun {
  /** "Tuesday – Friday", or one day's name. */
  label: string;
  isOpen: boolean;
  /** The run's hours; null when closed. */
  hours: string | null;
}

/** Folds days in the order given into runs of neighbours with the same hours. */
export function groupOpeningHours(days: readonly WeeklyOpeningHoursDay[]): OpeningHoursRun[] {
  const runs: { first: string; last: string; isOpen: boolean; hours: string | null }[] = [];
  for (const day of days) {
    const hours = day.isOpen ? day.hours : null;
    const previous = runs[runs.length - 1];
    if (previous && previous.isOpen === day.isOpen && previous.hours === hours) {
      previous.last = day.label;
    } else {
      runs.push({ first: day.label, last: day.label, isOpen: day.isOpen, hours });
    }
  }
  return runs.map(run => ({
    label: run.first === run.last ? run.first : `${run.first} – ${run.last}`,
    isOpen: run.isOpen,
    hours: run.hours,
  }));
}
