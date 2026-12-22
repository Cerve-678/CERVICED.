import { dayName, formatDurationMinutes, formatTime12Safe, monthName } from '../../../utils/dateUtils';
import type { ListingMenuService } from '../../../services/directoryListingService';

/**
 * The read-only page for a directory listing ("Not on CERVICED yet") comes
 * in three designs, shown at random, one per listing:
 *   - notHereYet: a card in the accent colour that asks the client to nudge
 *     them to join, then what they do, a short look at their menu, their
 *     words and their hours.
 *   - tabs: the band and badge, then Menu / About / Info.
 *   (both picked by the product owner on 2026-12-17)
 *   - ticket: the listing is a ticket card with a tear-off stub holding the
 *     buttons, and the menu is printed like a receipt, dotted lines running
 *     to the prices (picked 2026-12-22).
 * The pick comes from the listing's id, so one listing always looks the same.
 */
export type ListingPageDesign = 'notHereYet' | 'tabs' | 'ticket';

const LISTING_PAGE_DESIGNS: readonly ListingPageDesign[] = ['notHereYet', 'tabs', 'ticket'];

export function listingPageDesign(listingId: string): ListingPageDesign {
  let hash = 0;
  for (let i = 0; i < listingId.length; i++) hash = (hash * 31 + listingId.charCodeAt(i)) | 0;
  return LISTING_PAGE_DESIGNS[Math.abs(hash % LISTING_PAGE_DESIGNS.length)] ?? 'notHereYet';
}

export interface ListingMenuSection {
  /** The page's own section name; null for services listed under none. */
  title: string | null;
  services: ListingMenuService[];
}

/** The menu in its sections, in the order the page first shows each. */
export function listingMenuSections(services: ListingMenuService[]): ListingMenuSection[] {
  const sections: ListingMenuSection[] = [];
  const byTitle = new Map<string, ListingMenuSection>();
  for (const service of services) {
    const title = service.section?.trim() || null;
    const key = title?.toLowerCase() ?? '';
    let section = byTitle.get(key);
    if (!section) {
      section = { title, services: [] };
      byTitle.set(key, section);
      sections.push(section);
    }
    section.services.push(service);
  }
  return sections;
}

/** "£105", "£12.50", "€40"; the page's own words when it gives no number
 *  ("Varies"); null when there's no price at all. */
export function listingServicePrice(service: ListingMenuService, currency: 'GBP' | 'EUR'): string | null {
  if (service.price != null) {
    const symbol = currency === 'EUR' ? '€' : '£';
    const amount = Number.isInteger(service.price) ? String(service.price) : service.price.toFixed(2);
    return `${symbol}${amount}`;
  }
  return service.priceText?.trim() || null;
}

/** "45 min", "2 hr 30 min" in the app's words; null when unknown. */
export function listingServiceDuration(minutes: number | null): string | null {
  if (!minutes || minutes <= 0) return null;
  return formatDurationMinutes(minutes) || null;
}

/** When the menu was read, for "Prices from their booking page on …":
 *  "17 Dec", with the year once it isn't this year's. */
export function listingMenuReadDate(readAt: string, now: Date = new Date()): string {
  const date = new Date(readAt);
  if (Number.isNaN(date.getTime())) return '';
  const dayMonth = `${date.getDate()} ${monthName(date.getMonth(), 'short')}`;
  return date.getFullYear() === now.getFullYear() ? dayMonth : `${dayMonth} ${date.getFullYear()}`;
}

const WEEKDAYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
/** Monday first, as a UK week reads. */
const WEEK_ORDER = [1, 2, 3, 4, 5, 6, 0];

export interface ListingHoursRow {
  /** "Mon", or a run of days with the same hours: "Mon – Fri". */
  days: string;
  /** "09:00am – 6:00pm". */
  times: string;
}

/**
 * Opening hours as stored ("Monday 09:00-18:00", one line per opening; a day
 * can have two), as rows for the page: Monday first, days with the same
 * hours next to each other run together. Lines it can't read are left out.
 */
export function listingOpeningHoursRows(lines: string[]): ListingHoursRow[] {
  const byDay = new Map<number, string[]>();
  for (const line of lines) {
    const match = /^(\w+)\s+(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})$/.exec(line.trim());
    if (!match) continue;
    const day = WEEKDAYS.indexOf(match[1]!.toLowerCase());
    const open = formatTime12Safe(match[2]!);
    const close = formatTime12Safe(match[3]!);
    if (day < 0 || !open || !close) continue;
    byDay.set(day, [...(byDay.get(day) ?? []), `${open} – ${close}`]);
  }
  const rows: ListingHoursRow[] = [];
  let run: { first: number; last: number; times: string } | null = null;
  const flush = () => {
    if (!run) return;
    const first = dayName(run.first, 'short');
    rows.push({ days: run.first === run.last ? first : `${first} – ${dayName(run.last, 'short')}`, times: run.times });
    run = null;
  };
  for (const day of WEEK_ORDER) {
    const times = byDay.get(day)?.join(', ');
    if (!times) { flush(); continue; }
    if (run && run.times === times) run.last = day;
    else { flush(); run = { first: day, last: day, times }; }
  }
  flush();
  return rows;
}

/** A listing's hours: day rows when either source is in "Monday 09:00-17:00"
 *  form (their menu page wins), otherwise their own words as they wrote them
 *  ("Mon–Sat 10am–6pm"), one per line and never reworded. */
export function listingHours(menuLines: string[], ownLines: string[]): { rows: ListingHoursRow[]; ownWords: string[] } {
  const fromMenu = listingOpeningHoursRows(menuLines);
  if (fromMenu.length > 0) return { rows: fromMenu, ownWords: [] };
  const fromOwn = listingOpeningHoursRows(ownLines);
  if (fromOwn.length > 0) return { rows: fromOwn, ownWords: [] };
  const seen = new Set<string>();
  const ownWords: string[] = [];
  for (const line of ownLines) {
    const text = line.trim();
    if (!text || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    ownWords.push(text);
  }
  return { rows: [], ownWords };
}

/** The area and its postcode district ("Edmonton, North London · N18"),
 *  without naming the district twice when the area already has it. */
export function listingPlaceLine(locationText: string | null | undefined, district: string | null | undefined): string | null {
  const area = locationText?.trim() || null;
  const code = district?.trim().toUpperCase() || null;
  if (!code) return area;
  if (!area) return code;
  const named = new RegExp(`(^|[^A-Z0-9])${code}([^A-Z0-9]|$)`).test(area.toUpperCase());
  return named ? area : `${area} · ${code}`;
}

/** Category, kind of work and area in one line, without repeating a part
 *  ("Hair · Wigs · Croydon", never "Nails · Nails"). */
export function listingSummaryLine(parts: (string | null | undefined)[]): string {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of parts) {
    const text = part?.trim();
    if (!text || seen.has(text.toLowerCase())) continue;
    seen.add(text.toLowerCase());
    out.push(text);
  }
  return out.join(' · ');
}

/** The business's own words: from their booking page when it has some,
 *  otherwise what the listing was imported with. */
export function listingAboutText(menuAbout: string | null | undefined, importedAbout: string | null | undefined): string | null {
  return menuAbout?.trim() || importedAbout?.trim() || null;
}
