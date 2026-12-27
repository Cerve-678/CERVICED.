// src/features/beauty-profile/highlights.ts
//
// Pure derivation of each category's headline answer (the big word on the
// landing card and on its My Profile tile) and the smaller answers under it. The
// completeness numbers still come from src/utils/beautyProfileStats.ts; this file only
// decides which of the client's own answers lead.
//
// Skin tone is deliberately never surfaced here. It is still asked and still
// stored, but the card is the client's at-a-glance summary and the product
// decision is to avoid leading with it (see the Beauty Maintenance spec).

import type { BeautyData, CategoryKey } from '../../types/beautyProfile';
import type { BeautyProfileStats } from '../../utils/beautyProfileStats';
import { GENDER_LABELS, hairTreatmentHistory } from './options';

/** The few display words that aren't stored answers, passed in already
 *  translated so this file stays pure. */
export interface HighlightLabels {
  scalp: (condition: string) => string;
  medicalNote: string;
  photosOn: string;
  photosOff: string;
  /** Display label for a stored answer (options.ts `beautyOptionLabel`).
   *  Omitted, answers show as stored. */
  option?: (value: string) => string;
}

export interface CategoryHighlight {
  key: CategoryKey;
  /** The headline answer, or null when the category holds nothing to show. */
  lead: string | null;
  /** The remaining answers, in field order. */
  details: string[];
}

// "Not sure" and "Let my tech decide" are real answers, but not ones worth
// leading a tile with.
const NOT_HIGHLIGHTS = new Set(['Not sure', 'Let my tech decide']);

const nonEmpty = (values: (string | string[] | null | undefined)[]): string[] =>
  values.flatMap(v => (Array.isArray(v) ? v : v ? [v] : [])).map(v => v.trim()).filter(v => v && !NOT_HIGHLIGHTS.has(v));

/** Answers for a category in priority order: the first becomes the lead. */
function orderedAnswers(key: CategoryKey, d: BeautyData, L: HighlightLabels): string[] {
  // Stored answers go through the display-label map; the already-translated
  // words in `L` (scalp template, medical note, photos) do not.
  const o = (v: string) => (v && L.option ? L.option(v) : v);
  const os = (vs: string[]) => vs.map(o);
  switch (key) {
    case 'hair':        return nonEmpty([d.hairType, d.hairPorosity, d.scalpCondition.map(c => L.scalp(c)), d.hairGoals, hairTreatmentHistory(d.treatmentHistory), d.hairThickness]);
    case 'skin':        return nonEmpty([d.skinType, d.skinConcerns, d.sensitiveAreas, d.skinUndertone]);
    case 'nails':       return nonEmpty([d.nailShape, d.nailLength, d.nailService, d.nailStyle, d.nailColours]);
    case 'lashesBrows': return nonEmpty([d.lashStyle, d.browStyle, d.lashStatus, d.eyeShape, d.lashCurl, d.browCondition]);
    case 'makeup':      return nonEmpty([d.makeupCoverage, d.makeupFinish, d.makeupEyes, d.makeupLips, d.blushStyle, d.faceShape]);
    case 'general':     return nonEmpty([d.styleVibe, d.serviceInterests, d.personalityType, d.beautyEra, d.beautyMeaning, d.musicTaste, d.appointmentListening, d.appointmentDrink, d.appointmentSnack, d.appointmentChat]);
    case 'personalisation': return nonEmpty([d.gender ? GENDER_LABELS[d.gender] : '']);
    case 'health':      return nonEmpty([d.allergies, d.medicalNotes.trim() ? L.medicalNote : '']);
    case 'consent':     return [d.photographyConsent ? L.photosOn : L.photosOff];
  }
}

export function highlightCategory(key: CategoryKey, data: BeautyData, labels: HighlightLabels): CategoryHighlight {
  const [lead = null, ...details] = orderedAnswers(key, data, labels);
  return { key, lead, details };
}

/**
 * The tile that gets the filled colour on My Profile: the started category
 * with the highest completeness, ties broken by display order. Health and
 * Consent never lead (Health has its own strip; Consent is always complete).
 * Null when nothing has been started.
 */
export function leadingCategory(
  stats: BeautyProfileStats,
  order: readonly CategoryKey[],
): CategoryKey | null {
  let best: CategoryKey | null = null;
  for (const key of order) {
    if (key === 'health' || key === 'consent') continue;
    const c = stats.byCategory[key];
    if (!c.started) continue;
    if (best === null || c.percent > stats.byCategory[best].percent) best = key;
  }
  return best;
}
