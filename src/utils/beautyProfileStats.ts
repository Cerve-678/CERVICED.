// src/utils/beautyProfileStats.ts
//
// Pure derivation of the Beauty Profile's completeness stats. Every number the
// screen displays comes from here — nothing is stored, nothing is estimated,
// and nothing is invented. Kept out of the screen component so the same counts
// (per-category %, fields set, selection totals) can be read from several
// places in one render without recomputing, and so the rules below are
// testable in isolation.
//
// Two counting rules are deliberate product decisions, not implementation
// details — changing either changes what the headline number means:
//
//  1. A multi-select field counts as "set" once it has >= 1 selection. It is
//     NOT weighted by how many options were picked: requiring every allergen
//     to be ticked to reach 100% would make the headline number unreachable
//     and read as punitive rather than as progress.
//  2. Every category contributes exactly 1/9 of the overall score, regardless
//     of how many fields it holds. NAILS (2 fields) therefore counts the same
//     as SKIN (4). This is slightly generous to small categories, and is the
//     price of a headline number a user can predict as they fill it in.

import type { BeautyData, CategoryKey } from '../types/beautyProfile';
import type { TranslationKey } from '../i18n/types';

/** A single category's derived completeness. */
export interface CategoryStats {
  key: CategoryKey;
  /** Fields in this category that hold at least one value. */
  fieldsSet: number;
  /** Total fields defined for this category. */
  fieldsTotal: number;
  /** fieldsSet / fieldsTotal, 0–100, rounded. */
  percent: number;
  /** Individual values chosen across this category (multi-selects count each). */
  selections: number;
  /** True once any field in the category holds a value. */
  started: boolean;
  /** True once every field in the category holds a value. */
  complete: boolean;
}

/** Everything the screen renders, derived in one pass. */
export interface BeautyProfileStats {
  /** Mean of the nine category percentages, 0–100, rounded. */
  overallPercent: number;
  /** Categories with at least one field set. */
  categoriesStarted: number;
  /** Always 9 — surfaced so the view never hardcodes a denominator. */
  categoriesTotal: number;
  /** Per-category stats, keyed for direct lookup. */
  byCategory: Record<CategoryKey, CategoryStats>;
  /** True when the profile holds no data whatsoever — drives the empty state. */
  isEmpty: boolean;
}

/**
 * A field is either a single-select string or a multi-select array. Booleans are
 * deliberately excluded from field counting: `photographyConsent` and `has_kids`
 * always hold a value (they default to true/false), so counting them would mean
 * CONSENT could never read as anything but complete, and PERSONALISATION would
 * start at a misleading non-zero.
 */
type FieldValue = string | readonly (string | number)[];

function isSet(value: FieldValue): boolean {
  return typeof value === 'string' ? value.trim().length > 0 : value.length > 0;
}

/** A lash map counts as one answer, not one per zone. */
function countSelections(value: FieldValue): number {
  if (typeof value === 'string') return value.trim().length > 0 ? 1 : 0;
  return value.length > 0 && typeof value[0] === 'number' ? 1 : value.length;
}

/**
 * The fields belonging to each category, in the order the screen shows them.
 * This is the single source of truth for every denominator on the screen — the
 * view must never hardcode "4 fields", it reads `fieldsTotal` from here.
 */
const CATEGORY_FIELDS: Record<CategoryKey, readonly (keyof BeautyData)[]> = {
  health:          ['allergies', 'medicalNotes'],
  skin:            ['skinType', 'skinTone', 'skinUndertone', 'skinConcerns', 'sensitiveAreas'],
  hair:            ['hairType', 'hairPorosity', 'hairThickness', 'scalpCondition', 'treatmentHistory', 'hairGoals'],
  nails:           ['nailCondition', 'nailService', 'nailLength', 'nailShape', 'nailStyle', 'nailColours'],
  lashesBrows:     ['eyeShape', 'lashStatus', 'lashStyle', 'lashCurl', 'lashMap', 'browCondition', 'browStyle'],
  makeup:          ['faceShape', 'eyeColour', 'makeupCoverage', 'makeupFinish', 'makeupEyes', 'blushStyle', 'makeupLips'],
  general:         ['styleVibe', 'styleAesthetics', 'styleOccasions', 'styleRoutine', 'personalityType', 'beautyEra', 'beautyMeaning', 'musicTaste', 'serviceInterests'],
  personalisation: ['gender'],
  consent:         [],
};

/** Display order for the tile grid. HEALTH & SAFETY leads deliberately. */
export const CATEGORY_ORDER: readonly CategoryKey[] = [
  'health', 'skin', 'hair', 'nails', 'lashesBrows',
  'makeup', 'general', 'personalisation', 'consent',
] as const;

const CATEGORY_LABEL_KEYS: Record<CategoryKey, TranslationKey> = {
  health:          'beautyProfile.health.title',
  skin:            'clientAccount.category.skin',
  hair:            'clientAccount.category.hair',
  nails:           'clientAccount.category.nails',
  lashesBrows:     'clientAccount.category.lashesBrows',
  makeup:          'clientAccount.category.makeup',
  general:         'clientAccount.category.general',
  personalisation: 'clientAccount.category.personalisation',
  consent:         'clientAccount.category.consent',
};

/** A category's name as written in a sentence ("Lashes & brows"), in the current language. */
export function categoryName(key: CategoryKey, t: (key: TranslationKey) => string): string {
  return t(CATEGORY_LABEL_KEYS[key]);
}

/** A category's tile/heading label, upper-cased, in the current language. */
export function categoryLabel(key: CategoryKey, t: (key: TranslationKey) => string): string {
  return categoryName(key, t).toUpperCase();
}

function computeCategory(key: CategoryKey, data: BeautyData): CategoryStats {
  const fields = CATEGORY_FIELDS[key];

  // CONSENT holds only booleans, which are excluded from field counting (see
  // FieldValue above). It is always "on file" because its switches always carry
  // a real value, so it reports complete rather than dividing by zero.
  if (fields.length === 0) {
    return {
      key,
      fieldsSet: 0,
      fieldsTotal: 0,
      percent: 100,
      selections: 0,
      started: true,
      complete: true,
    };
  }

  let fieldsSet = 0;
  let selections = 0;

  for (const field of fields) {
    const value = data[field] as FieldValue | boolean | null;
    // gender is `string | null`; booleans are excluded by design.
    if (value === null || typeof value === 'boolean') continue;
    if (isSet(value)) fieldsSet += 1;
    selections += countSelections(value);
  }

  const fieldsTotal = fields.length;

  return {
    key,
    fieldsSet,
    fieldsTotal,
    percent: Math.round((fieldsSet / fieldsTotal) * 100),
    selections,
    started: fieldsSet > 0,
    complete: fieldsSet === fieldsTotal,
  };
}

/**
 * Derive every stat the Beauty Profile screen displays.
 *
 * Pure: same input always yields the same output, no I/O, no side effects.
 */
export function computeBeautyProfileStats(data: BeautyData): BeautyProfileStats {
  const ordered = CATEGORY_ORDER.map(key => computeCategory(key, data));

  const byCategory = ordered.reduce((acc, stats) => {
    acc[stats.key] = stats;
    return acc;
  }, {} as Record<CategoryKey, CategoryStats>);

  // CONSENT is excluded from the headline average. It is always 100% (its
  // switches always hold a value), so including it would floor the overall
  // score at ~11% for a user who has genuinely filled in nothing — exactly the
  // misleading non-zero the empty state exists to avoid.
  const scored = ordered.filter(c => c.key !== 'consent');

  const overallPercent = scored.length === 0
    ? 0
    : Math.round(scored.reduce((sum, c) => sum + c.percent, 0) / scored.length);

  const startedCategories = scored.filter(c => c.started);

  return {
    overallPercent,
    categoriesStarted: startedCategories.length,
    categoriesTotal: scored.length,
    byCategory,
    isEmpty: startedCategories.length === 0,
  };
}
