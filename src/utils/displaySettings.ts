// Display preferences that live on-device (AsyncStorage via DisplaySettingsContext):
// the text-size scale, the body font, and the user's chosen language + region.
//
// This file is the single source of the option lists and the pure helpers that
// operate on them, so the screen, the context, and any future global-apply
// layer all agree on the same values. No React and no I/O here — just data and
// pure functions, so it's trivially testable.

// ── Text size ────────────────────────────────────────────────────────────────

/** Discrete text-size steps. The scale is a plain multiplier on a base size. */
export type TextSizeKey = 'small' | 'default' | 'large' | 'larger';

export interface TextScaleStep {
  readonly key: TextSizeKey;
  readonly value: number;
  readonly label: string;
}

// Kept deliberately close together: each step is roughly one point on body
// text, because the old 1.15/1.3 steps broke the layouts (2026-11-13).
// On 2026-12-01 all four moved one step smaller, Default included, so the app
// reads smaller for everyone. Large is now the size the screens were drawn at.
// The choice is saved by key, not by number, so moving the numbers again never
// moves anyone to a different size name.
export const TEXT_SCALE_STEPS: readonly TextScaleStep[] = [
  { key: 'small', value: 0.85, label: 'Small' },
  { key: 'default', value: 0.94, label: 'Default' },
  { key: 'large', value: 1.0, label: 'Large' },
  { key: 'larger', value: 1.06, label: 'Larger' },
] as const;

export const DEFAULT_TEXT_SCALE = 0.94;

// What the four sizes were before 2026-12-01, when the choice was saved as its
// number. A saved number is matched against these to find which size it was.
const PRE_KEY_TEXT_SCALE_VALUES: readonly number[] = [0.92, 1.0, 1.06, 1.12];

const MIN_TEXT_SCALE = TEXT_SCALE_STEPS[0]!.value;
const MAX_TEXT_SCALE = TEXT_SCALE_STEPS[TEXT_SCALE_STEPS.length - 1]!.value;

/**
 * Clamp any incoming number to the supported range. A non-finite input (NaN
 * from a corrupt stored value, undefined coerced to NaN, etc.) falls back to
 * the default rather than propagating a bad multiplier into rendering.
 */
export function clampTextScale(scale: number): number {
  if (!Number.isFinite(scale)) return DEFAULT_TEXT_SCALE;
  if (scale < MIN_TEXT_SCALE) return MIN_TEXT_SCALE;
  if (scale > MAX_TEXT_SCALE) return MAX_TEXT_SCALE;
  return scale;
}

/** Snap an arbitrary scale to the nearest discrete step's value. */
export function snapTextScaleToStep(scale: number): number {
  const clamped = clampTextScale(scale);
  let nearest = TEXT_SCALE_STEPS[0]!;
  for (const step of TEXT_SCALE_STEPS) {
    if (Math.abs(step.value - clamped) < Math.abs(nearest.value - clamped)) {
      nearest = step;
    }
  }
  return nearest.value;
}

/** The saved key for a scale value (nearest step). */
export function textSizeKeyForScale(scale: number): TextSizeKey {
  const snapped = snapTextScaleToStep(scale);
  return TEXT_SCALE_STEPS.find((s) => s.value === snapped)?.key ?? 'default';
}

/**
 * The scale for a saved text-size value. Saved keys read directly. An older
 * saved number (anything before 2026-12-01, including the original 1.15/1.3
 * steps) keeps its size name: it is matched to the nearest old step and read
 * as that same size today. Anything else is the default.
 */
export function textScaleFromStored(raw: string): number {
  const byKey = TEXT_SCALE_STEPS.find((s) => s.key === raw);
  if (byKey) return byKey.value;
  const n = Number(raw);
  if (raw.trim() === '' || !Number.isFinite(n)) return DEFAULT_TEXT_SCALE;
  let nearest = 0;
  PRE_KEY_TEXT_SCALE_VALUES.forEach((v, i) => {
    if (Math.abs(v - n) < Math.abs(PRE_KEY_TEXT_SCALE_VALUES[nearest]! - n)) nearest = i;
  });
  return TEXT_SCALE_STEPS[nearest]!.value;
}

/** Human label for a scale value (nearest step). */
export function labelForTextScale(scale: number): string {
  const snapped = snapTextScaleToStep(scale);
  return TEXT_SCALE_STEPS.find((s) => s.value === snapped)?.label ?? 'Default';
}

// ── Body font ──────────────────────────────────────────────────────────────

export type FontChoiceKey = 'system' | 'jura' | 'prata' | 'bakbak';

export interface FontOption {
  readonly key: FontChoiceKey;
  readonly label: string;
  /**
   * The RN fontFamily to apply, or undefined for the platform default.
   * Only fonts actually bundled + loaded in App.tsx appear here.
   */
  readonly family: string | undefined;
  readonly note: string;
}

export const FONT_OPTIONS: readonly FontOption[] = [
  { key: 'system', label: 'Default', family: undefined, note: 'System font' },
  { key: 'jura', label: 'Jura', family: 'Jura-VariableFont_wght', note: 'Clean and geometric' },
  { key: 'prata', label: 'Prata', family: 'Prata-Regular', note: 'Elegant serif' },
  { key: 'bakbak', label: 'Bakbak One', family: 'BakbakOne-Regular', note: 'Bold display' },
] as const;

export const DEFAULT_FONT_CHOICE: FontChoiceKey = 'system';

export function fontFamilyForChoice(key: FontChoiceKey): string | undefined {
  return FONT_OPTIONS.find((f) => f.key === key)?.family;
}

export function isFontChoiceKey(value: string): value is FontChoiceKey {
  return FONT_OPTIONS.some((f) => f.key === value);
}

// ── Language ─────────────────────────────────────────────────────────────────

export interface LanguageOption {
  readonly code: string;
  readonly label: string;
  readonly native: string;
}

// The chosen code drives the app's UI translation via the i18n layer
// (src/i18n/), which reads this same persisted `language`. English is always
// the fallback for any untranslated key, and legal/health copy is held in
// English regardless (see the i18n DO_NOT_TRANSLATE guard).
export const LANGUAGE_OPTIONS: readonly LanguageOption[] = [
  { code: 'en', label: 'English', native: 'English' },
  { code: 'es', label: 'Spanish', native: 'Español' },
  { code: 'fr', label: 'French', native: 'Français' },
  { code: 'pl', label: 'Polish', native: 'Polski' },
  { code: 'de', label: 'German', native: 'Deutsch' },
] as const;

export const DEFAULT_LANGUAGE = 'en';

export function isLanguageCode(value: string): boolean {
  return LANGUAGE_OPTIONS.some((l) => l.code === value);
}

// ── Region ───────────────────────────────────────────────────────────────────

export interface RegionOption {
  readonly code: string;
  readonly label: string;
  readonly currencySymbol: string;
  readonly dateOrder: 'DMY' | 'MDY';
}

// Region is stored but not yet threaded into currency/date formatting (£ and
// dateUtils are still fixed to UK). The metadata here is what a future wiring
// would read — see the report accompanying this change.
export const REGION_OPTIONS: readonly RegionOption[] = [
  { code: 'GB', label: 'United Kingdom', currencySymbol: '£', dateOrder: 'DMY' },
  { code: 'IE', label: 'Ireland', currencySymbol: '€', dateOrder: 'DMY' },
  { code: 'US', label: 'United States', currencySymbol: '$', dateOrder: 'MDY' },
  { code: 'AU', label: 'Australia', currencySymbol: '$', dateOrder: 'DMY' },
  { code: 'CA', label: 'Canada', currencySymbol: '$', dateOrder: 'DMY' },
] as const;

export const DEFAULT_REGION = 'GB';

export function isRegionCode(value: string): boolean {
  return REGION_OPTIONS.some((r) => r.code === value);
}

// ── Per-account storage ──────────────────────────────────────────────────────

// Every display setting belongs to the signed-in account, so each is stored
// under that account's id. These were once device-wide keys, which made one
// person's choice every account's choice on a shared phone; the old keys are
// kept here only so an existing choice can be handed over once.

export type DisplaySettingField = 'textScale' | 'fontChoice' | 'language' | 'region';

export const DISPLAY_SETTING_FIELDS: readonly DisplaySettingField[] = [
  'textScale',
  'fontChoice',
  'language',
  'region',
] as const;

export const LEGACY_DISPLAY_SETTING_KEYS: Readonly<Record<DisplaySettingField, string>> = {
  textScale: '@cerviced_text_scale',
  fontChoice: '@cerviced_font_choice',
  language: '@cerviced_language',
  region: '@cerviced_region',
};

export function displaySettingStorageKey(field: DisplaySettingField, userId: string): string {
  return `${LEGACY_DISPLAY_SETTING_KEYS[field]}:${userId}`;
}

export interface DisplaySettingsValues {
  readonly textScale: number;
  readonly fontChoice: FontChoiceKey;
  readonly language: string;
  readonly region: string;
}

export const DEFAULT_DISPLAY_SETTINGS: DisplaySettingsValues = {
  textScale: DEFAULT_TEXT_SCALE,
  fontChoice: DEFAULT_FONT_CHOICE,
  language: DEFAULT_LANGUAGE,
  region: DEFAULT_REGION,
};

/** Missing, corrupt or retired stored values read as the defaults. */
export function resolveStoredDisplaySettings(
  raw: Readonly<Record<DisplaySettingField, string | null>>,
): DisplaySettingsValues {
  const font = raw.fontChoice;
  const language = raw.language;
  const region = raw.region;
  return {
    textScale: raw.textScale !== null ? textScaleFromStored(raw.textScale) : DEFAULT_TEXT_SCALE,
    fontChoice: font !== null && isFontChoiceKey(font) ? font : DEFAULT_FONT_CHOICE,
    language: language !== null && isLanguageCode(language) ? language : DEFAULT_LANGUAGE,
    region: region !== null && isRegionCode(region) ? region : DEFAULT_REGION,
  };
}
