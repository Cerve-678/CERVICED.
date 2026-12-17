// src/features/providers/page/sectionTitles.ts
//
// A provider's own names for the sections of their page (owner, 2026-12-11:
// "own-words section titles"). Set in Branding → Layout → Order of your page,
// with the ✎ on each row. Stored in providers.section_titles; an empty name
// keeps the page style's own heading. The name shows exactly as typed, in every
// app language, and each style still letters it its own way.
// Spec: docs/superpowers/specs/2026-12-11-own-section-names-design.md.

import { PAGE_SECTION_TITLES, type PageSectionKey } from '../../../constants/pageStyles';
import type { TranslationKey } from '../../../i18n';
import type { SectionRowKey } from './sectionOrder';

/** The most characters a section's own name takes. */
export const SECTION_TITLE_MAX_LENGTH = 30;

/** The sections a provider can rename. Key Information, FAQs, Aftercare, the
 *  Disclaimer and their own sections can't: their own sections already carry
 *  the name they gave them. */
export type RenamableSection =
  | 'about' | 'policies' | 'services' | 'reviews' | 'hours' | 'contact'
  | 'portfolio' | 'info' | 'policyPages';

export const RENAMABLE_SECTIONS: readonly RenamableSection[] = [
  'about', 'policies', 'services', 'reviews', 'hours', 'contact', 'portfolio', 'info', 'policyPages',
];

const RENAMABLE_SET: ReadonlySet<string> = new Set(RENAMABLE_SECTIONS);

export function isRenamableSection(value: unknown): value is RenamableSection {
  return typeof value === 'string' && RENAMABLE_SET.has(value);
}

/** Each renamed section's name. A section left out keeps the style's heading. */
export type SectionTitles = Partial<Record<RenamableSection, string>>;

/** Characters that would garble a heading: controls, and the invisible marks
 *  that flip text direction. The database refuses them too. */
const UNSAFE_CHARACTERS = /[\p{Cc}\u202A-\u202E\u2066-\u2069]/gu;

/** A typed name made safe to keep: one line, no spaces at either end, at most
 *  30 characters (counted as the eye sees them, so an emoji is one). */
export function cleanSectionTitle(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const oneLine = raw.replace(/\s+/g, ' ').replace(UNSAFE_CHARACTERS, '').trim();
  return Array.from(oneLine).slice(0, SECTION_TITLE_MAX_LENGTH).join('').trim();
}

/** The names as read from the database: anything unusable is left out, and
 *  no names at all is null. */
export function normalizeSectionTitles(raw: unknown): SectionTitles | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const titles: SectionTitles = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!isRenamableSection(key)) continue;
    const name = cleanSectionTitle(value);
    if (name) titles[key] = name;
  }
  return Object.keys(titles).length > 0 ? titles : null;
}

/** The names with one section's changed: an empty name takes it back to the
 *  style's heading. */
export function withSectionTitle(
  titles: SectionTitles | null | undefined,
  section: RenamableSection,
  raw: string,
): SectionTitles | null {
  const next: SectionTitles = { ...(titles ?? {}) };
  const name = cleanSectionTitle(raw);
  if (name) next[section] = name;
  else delete next[section];
  return Object.keys(next).length > 0 ? next : null;
}

/** The provider's own name for a section on the page, or null for the style's
 *  heading. On a link-only page the Services place holds Specialities, so the
 *  Services name heads it. */
export function ownSectionTitle(
  titles: SectionTitles | null | undefined,
  section: PageSectionKey,
): string | null {
  if (!titles) return null;
  const key = section === 'specialities' ? 'services' : section;
  if (!isRenamableSection(key)) return null;
  return titles[key] ?? null;
}

/** The plain name of a section, the provider's own if they gave one: for menu
 *  bars, jump bars and what screen readers hear. */
export function sectionLabel(
  titles: SectionTitles | null | undefined,
  section: PageSectionKey,
): string {
  return ownSectionTitle(titles, section) ?? PAGE_SECTION_TITLES[section];
}

/** The sections a row of "Order of your page" can rename, in the order its
 *  boxes show. Two for a row that holds two sections. */
export function rowSections(row: SectionRowKey): RenamableSection[] {
  switch (row) {
    case 'about': return ['about'];
    case 'policies': return ['policies'];
    case 'aboutPolicies': return ['about', 'policies'];
    case 'services': return ['services'];
    case 'policyPictures': return ['policyPages'];
    case 'reviews': return ['reviews'];
    case 'hoursContact': return ['hours', 'contact'];
    case 'photos': return ['portfolio'];
    case 'additionalInfo': return ['info'];
    case 'ownSections': return [];
  }
}

/** The box's label in the naming sheet. */
export const SECTION_NAME_LABELS: Record<RenamableSection, TranslationKey> = {
  about: 'providerProfile.sectionTitles.section.about',
  policies: 'providerProfile.sectionTitles.section.policies',
  services: 'providerProfile.sectionTitles.section.services',
  reviews: 'providerProfile.sectionTitles.section.reviews',
  hours: 'providerProfile.sectionTitles.section.hours',
  contact: 'providerProfile.sectionTitles.section.contact',
  portfolio: 'providerProfile.sectionTitles.section.portfolio',
  info: 'providerProfile.sectionTitles.section.info',
  policyPages: 'providerProfile.sectionTitles.section.policyPages',
};

/** The ready-made names under each box, to tap if they're stuck. */
export const SECTION_NAME_SUGGESTIONS: Record<RenamableSection, readonly TranslationKey[]> = {
  about: [
    'providerProfile.sectionTitles.ready.about.meetTheArtist',
    'providerProfile.sectionTitles.ready.about.myStory',
    'providerProfile.sectionTitles.ready.about.hello',
  ],
  services: [
    'providerProfile.sectionTitles.ready.services.theMenu',
    'providerProfile.sectionTitles.ready.services.treatments',
    'providerProfile.sectionTitles.ready.services.whatIDo',
  ],
  policies: [
    'providerProfile.sectionTitles.ready.policies.beforeYouBook',
    'providerProfile.sectionTitles.ready.policies.houseRules',
    'providerProfile.sectionTitles.ready.policies.theDetails',
  ],
  reviews: [
    'providerProfile.sectionTitles.ready.reviews.kindWords',
    'providerProfile.sectionTitles.ready.reviews.whatClientsSay',
    'providerProfile.sectionTitles.ready.reviews.loveNotes',
  ],
  hours: [
    'providerProfile.sectionTitles.ready.hours.studioHours',
    'providerProfile.sectionTitles.ready.hours.whenImIn',
    'providerProfile.sectionTitles.ready.hours.hours',
  ],
  contact: [
    'providerProfile.sectionTitles.ready.contact.getInTouch',
    'providerProfile.sectionTitles.ready.contact.sayHello',
    'providerProfile.sectionTitles.ready.contact.findMe',
  ],
  portfolio: [
    'providerProfile.sectionTitles.ready.portfolio.myWork',
    'providerProfile.sectionTitles.ready.portfolio.theLooks',
    'providerProfile.sectionTitles.ready.portfolio.lookbook',
  ],
  info: [
    'providerProfile.sectionTitles.ready.info.goodToKnow',
    'providerProfile.sectionTitles.ready.info.worthKnowing',
    'providerProfile.sectionTitles.ready.info.theSmallPrint',
  ],
  policyPages: [
    'providerProfile.sectionTitles.ready.policyPages.theFullPolicy',
    'providerProfile.sectionTitles.ready.policyPages.readBeforeBooking',
  ],
};
