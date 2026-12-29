// The top of Home (owner's pick, 2026-12-29: "the mix" mockup): today's date
// in small capitals, then a big greeting by the time of day, with the
// client's first name when the account has one.

import { dayName, monthName } from '../../utils/dateUtils';
import { getLanguage } from '../../i18n/languageStore';
import { tr } from '../../i18n/translate';

export type DayPart = 'morning' | 'afternoon' | 'evening';

/** Morning until noon, afternoon until six, evening after. */
export function dayPartOf(date: Date): DayPart {
  const hour = date.getHours();
  if (hour < 12) return 'morning';
  if (hour < 18) return 'afternoon';
  return 'evening';
}

/** "MONDAY 29 DECEMBER" in the app's language. */
export function homeDateLine(date: Date): string {
  const day = getLanguage() === 'de' ? `${date.getDate()}.` : String(date.getDate());
  return `${dayName(date.getDay(), 'full')} ${day} ${monthName(date.getMonth(), 'full')}`.toUpperCase();
}

/** The first word of the account's name, or null when there isn't one. */
export function greetingName(fullName: string | null | undefined): string | null {
  const first = (fullName ?? '').trim().split(/\s+/)[0];
  return first ? first : null;
}

/** "Afternoon, Amara", or "Good afternoon" with no name to use. */
export function homeGreeting(date: Date, fullName: string | null | undefined): string {
  const part = dayPartOf(date);
  const name = greetingName(fullName);
  if (part === 'morning') return name ? tr('discover.home.greeting.morning', { name }) : tr('discover.home.greeting.morningPlain');
  if (part === 'afternoon') return name ? tr('discover.home.greeting.afternoon', { name }) : tr('discover.home.greeting.afternoonPlain');
  return name ? tr('discover.home.greeting.evening', { name }) : tr('discover.home.greeting.eveningPlain');
}
