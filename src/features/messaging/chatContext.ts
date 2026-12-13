/**
 * What a chat already knows, so neither side has to ask: the next appointment
 * between the two of them, and the provider's own answers (their FAQs,
 * Key Information, Aftercare, Custom sections and policy) to the questions
 * the client's prompt chips would otherwise send.
 *
 * Pure, so the client and provider chats read it the same way and the tests
 * can pin it. Every answer is the provider's own words or the same policy
 * line their profile shows (buildPolicyDisplayRows): nothing here writes a
 * rule on their behalf.
 */
import type { ChatBooking } from '../../services/databaseService';
import type { PolicyDisplayRow } from '../../utils/policyDisplay';
import { OWN_SECTION_LABELS, type OwnSections } from '../providers/ownSections';
import { formatServiceDuration } from '../providers/profilePresentation';

const ACTIVE_STATUSES: ReadonlySet<ChatBooking['status']> = new Set(['pending', 'confirmed', 'in_progress']);

function startsAt(booking: Pick<ChatBooking, 'booking_date' | 'booking_time'>): number {
  return new Date(`${booking.booking_date}T${booking.booking_time.slice(0, 8)}`).getTime();
}

/** The soonest appointment still to come (or under way) between the two of
 *  them. An appointment that started up to `graceHours` ago still counts, so
 *  "I've arrived" and "Running late" keep the booking in view. */
export function nextChatBooking(
  bookings: readonly ChatBooking[],
  now: Date = new Date(),
  graceHours = 3,
): ChatBooking | null {
  const from = now.getTime() - graceHours * 60 * 60 * 1000;
  let best: ChatBooking | null = null;
  for (const booking of bookings) {
    if (!ACTIVE_STATUSES.has(booking.status)) continue;
    const at = startsAt(booking);
    if (!Number.isFinite(at) || at < from) continue;
    if (!best || at < startsAt(best)) best = booking;
  }
  return best;
}

/** The chips that can be answered from what the provider has already written. */
export type AnswerableChip =
  | 'patchTest'
  | 'aftercare'
  | 'locationAccess'
  | 'addressAccess'
  | 'travelArea'
  | 'payment'
  | 'cancelBooking'
  | 'reschedule'
  | 'pricePackages'
  | 'beforeBook';

export interface ChatAnswer {
  /** Where it came from, as the profile titles it: the FAQ's own question,
   *  a Custom section's name, "Aftercare", or a policy row's label. */
  heading: string;
  text: string;
}

// Words a provider's FAQ question or Custom section title would use for each
// chip. Lower case, matched as substrings.
const KEYWORDS: Record<AnswerableChip, readonly string[]> = {
  patchTest: ['patch'],
  aftercare: ['aftercare', 'after care', 'afterwards'],
  locationAccess: ['parking', 'access', 'location', 'find you', 'directions', 'where are you', 'where is'],
  addressAccess: ['parking', 'access', 'address', 'directions'],
  travelArea: ['travel', 'area', 'cover', 'come to you', 'mobile'],
  payment: ['payment', 'paying', 'deposit', 'card', 'cash'],
  cancelBooking: ['cancel'],
  reschedule: ['reschedul', 'move my', 'change my'],
  pricePackages: ['price', 'cost', 'package', 'how much'],
  beforeBook: ['before i book', 'before booking', 'before my appointment', 'prepare', 'arrive'],
};

// A policy row that answers the chip, by the row's label.
const POLICY_LABELS: Partial<Record<AnswerableChip, readonly string[]>> = {
  payment: ['Deposit'],
  cancelBooking: ['Cancellation', 'Refunds'],
  reschedule: ['Reschedule'],
  travelArea: ['Travel'],
};

function mentions(text: string, words: readonly string[]): boolean {
  const lower = text.toLowerCase();
  return words.some((word) => lower.includes(word));
}

function policyText(row: PolicyDisplayRow): string {
  return [row.value, ...(row.notes ?? [])].filter(Boolean).join('\n');
}

/**
 * Every answer the provider has already given to what this chip would ask,
 * most specific first: their FAQs, then a Custom section named for it, then
 * the matching policy lines and named sections. Empty when they haven't
 * covered it, and the chip drafts the question as before.
 */
export function chatAnswersFor(
  chip: AnswerableChip,
  sections: OwnSections,
  policyRows: readonly PolicyDisplayRow[],
): ChatAnswer[] {
  const words = KEYWORDS[chip];
  const answers: ChatAnswer[] = [];

  for (const item of sections.faq ?? []) {
    if (mentions(item.question, words)) answers.push({ heading: item.question, text: item.answer });
  }
  for (const section of sections.custom ?? []) {
    if (mentions(section.title, words)) answers.push({ heading: section.title, text: section.body });
  }
  const labels = POLICY_LABELS[chip];
  if (labels) {
    for (const row of policyRows) {
      if (labels.includes(row.label)) answers.push({ heading: row.label, text: policyText(row) });
    }
  }
  if (chip === 'aftercare' && sections.aftercare?.trim()) {
    answers.push({ heading: OWN_SECTION_LABELS.aftercare, text: sections.aftercare.trim() });
  }
  if (chip === 'beforeBook' && sections.keyInfo?.trim()) {
    answers.push({ heading: OWN_SECTION_LABELS.keyInfo, text: sections.keyInfo.trim() });
  }
  return answers.slice(0, 4);
}

/** Whether the provider has written anything the info card can show. */
export function hasChatInfo(sections: OwnSections, policyRows: readonly PolicyDisplayRow[]): boolean {
  return Boolean(
    sections.keyInfo?.trim() ||
      sections.aftercare?.trim() ||
      (sections.faq ?? []).length > 0 ||
      (sections.custom ?? []).length > 0 ||
      policyRows.length > 0,
  );
}

/** £45, £45.50 */
export function pounds(amount: number): string {
  return `£${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}

/** A service card's line: "£45 · 1 hr", or "£45–£60 · 1 hr" for a range. */
export function servicePriceLine(price: number | null, priceMax: number | null, minutes: number | null): string {
  const parts: string[] = [];
  if (price !== null && price > 0) {
    parts.push(priceMax !== null && priceMax > price ? `${pounds(price)}–${pounds(priceMax)}` : pounds(price));
  }
  if (minutes !== null && minutes > 0) parts.push(formatServiceDuration(minutes));
  return parts.join(' · ');
}
