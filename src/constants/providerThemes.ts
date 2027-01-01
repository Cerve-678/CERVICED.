// ── Provider profile themes ──────────────────────────────────────────────────
// Each theme is a curated 3-colour set: accent + card colour + backdrop colour.
// The backdrop colour drives the hero gradient behind the profile top; the
// content sheet defaults to beige (SHEET_BG) and can be changed in Branding.
// Cards and accents adapt per theme.
//
// The provider picks a set (or builds a custom one) in Branding & Style; the
// key is stored in providers.profile_theme.
//
// Custom sets are stored in the same column, colon-encoded:
//   custom:#RRGGBB:#RRGGBB:#RRGGBB   (backdrop : card : accent)
//
// The whole stored value is  base[|#sheet[|finish[|shape[|pageStyle[|policyLook]]]]]  — the content-area colour
// and the hero finish ride along as suffixes (see encodeThemeKey), so neither
// needs a column of its own. Builds that predate the finish read only the
// first two parts and show the plain blend.


import {
  cleanMonogramLetters,
  takesMonogramLetters,
  DEFAULT_PAGE_STYLE,
  DEFAULT_POLICY_PICTURE_LOOK,
  isPageStyleKey,
  isPolicyPictureLook,
  type PageStyleKey,
  type PolicyPictureLook,
} from './pageStyles';
import { DEFAULT_CUSTOM_CHOICES, encodeCustomChoices, parseCustomChoices, type CustomChoices } from './customPageStyle';
import { isNameCase, type NameCase } from './nameCase';
import { DEFAULT_PAGE_INTRO, DEFAULT_PAGE_REVEAL, isPageIntro, isPageReveal, type PageIntro, type PageReveal } from './pageMotion';
// Default beige content backdrop — matches the app background.
import type { TranslationKey } from '../i18n/types';
import { tr } from '../i18n/translate';

export const SHEET_BG = '#F5F1EC';

// Shared neutral card tone. Content cards (About / Services / Reviews) use this
// pale near-white on EVERY theme — only the hero gradient and accent carry the
// colour, so the content area never looks tinted or "off" against a bold hero.
export const NEUTRAL_CARD = '#FCFBFA';

// Content-area (sheet) choices. Stored as a `|#RRGGBB` suffix on the theme key
// when not the default beige. Page text adapts to the sheet's brightness.
export const SHEET_OPTIONS: { key: string; name: string; color: string }[] = [
  { key: 'beige',    name: 'Beige',     color: SHEET_BG },
  { key: 'blush',    name: 'Blush',     color: '#F8ECF0' },
  { key: 'ivory',    name: 'Ivory',     color: '#FBF6EC' },
  { key: 'mist',     name: 'Mist',      color: '#EEF1F4' },
  { key: 'sagemist', name: 'Sage Mist', color: '#EEF3EC' },
  { key: 'oat',      name: 'Oat',       color: '#F3ECE2' },
  { key: 'shell',    name: 'Shell',     color: '#F9EEEA' },
  { key: 'butter',   name: 'Butter',    color: '#FBF6E7' },
  { key: 'milk',      name: 'Milk',      color: '#FFFFFF' },
  { key: 'champagne', name: 'Champagne', color: '#F7EFE0' },
  // A true neutral grey (Mist leans blue) for the black and ink sets.
  { key: 'dove',      name: 'Dove',      color: '#EBEBEA' },
  // A deeper grey beside Dove: the cards' grey text still reads at about
  // 4.3:1 on it.
  { key: 'smoke',     name: 'Smoke',     color: '#CFCFCE' },
  { key: 'black',     name: 'Black',     color: '#000000' },
  // 2026-12-01, owner: a deep espresso brown, like the bylaideldn page
  // Velvet was drawn from. Dark like Black, so the page inks itself light.
  { key: 'brown',     name: 'Brown',     color: '#2B1A11' },
  // 2026-12-02, owner: a dark red. Deep enough that the page inks itself
  // light and both its main and quieter text clear 4.5:1 (see
  // contentAreaReadability.test.ts), like Brown and Black.
  { key: 'wine',      name: 'Wine',      color: '#3B0D14' },
  // 2026-11-19, for Poster, Hibiscus and Storefront (the owner's pink
  // reference boards): two pinks deeper than Blush, still pale enough for
  // the dark text.
  { key: 'petal',     name: 'Petal',     color: '#F7E1E6' },
  { key: 'candy',     name: 'Candy',     color: '#FBD9EA' },
];

// ── Hero finish ───────────────────────────────────────────────────────────────
// How the two hero colours are drawn behind the top of the profile. Only
// matters without a background photo. Picked in Branding & Style (owner's
// call, 2026-11-03). Drawn by features/providers/ProfileHeroBackdrop.

// 2026-12-05, owner's picks from the options page (.claude/mockups/hero-finishes.html):
// thirteen more, from Bloom to Duo. 2026-12-06: Mirror out, Pebble and Into
// the Page in (owner: "i dont want mirror i want pebble and into the page").
export type HeroFinish =
  | 'blend' | 'solid' | 'glow' | 'split' | 'sheen'
  | 'bloom' | 'wave' | 'horizon' | 'pebble'
  | 'satin' | 'pearl' | 'grain' | 'pinstripe' | 'gingham' | 'dots'
  | 'shaderange' | 'swatches' | 'duo' | 'intopage';

export const DEFAULT_HERO_FINISH: HeroFinish = 'blend';

export const HERO_FINISHES: { key: HeroFinish; name: string; description: string }[] = [
  { key: 'blend', name: 'Blend', get description() { return tr('providerProfile.ui.oneColourMeltingIntoTheOther'); } },
  { key: 'solid', name: 'Solid', get description() { return tr('providerProfile.ui.justTheFirstColour'); } },
  { key: 'glow',  name: 'Glow',  get description() { return tr('providerProfile.ui.theSecondColourGlowingFromThe'); } },
  { key: 'split', name: 'Split', get description() { return tr('providerProfile.ui.bothColoursSideBySideOn'); } },
  { key: 'sheen', name: 'Sheen', get description() { return tr('providerProfile.ui.aSoftBandOfLightAcross'); } },
  { key: 'bloom',      name: 'Bloom',       get description() { return tr('providerProfile.ui.heroFinishBloom'); } },
  { key: 'wave',       name: 'Wave',        get description() { return tr('providerProfile.ui.heroFinishWave'); } },
  { key: 'horizon',    name: 'Horizon',     get description() { return tr('providerProfile.ui.heroFinishHorizon'); } },
  { key: 'pebble',     name: 'Pebble',      get description() { return tr('providerProfile.ui.heroFinishPebble'); } },
  { key: 'satin',      name: 'Satin',       get description() { return tr('providerProfile.ui.heroFinishSatin'); } },
  { key: 'pearl',      name: 'Pearl',       get description() { return tr('providerProfile.ui.heroFinishPearl'); } },
  { key: 'grain',      name: 'Grain',       get description() { return tr('providerProfile.ui.heroFinishGrain'); } },
  { key: 'pinstripe',  name: 'Pinstripe',   get description() { return tr('providerProfile.ui.heroFinishPinstripe'); } },
  { key: 'gingham',    name: 'Gingham',     get description() { return tr('providerProfile.ui.heroFinishGingham'); } },
  { key: 'dots',       name: 'Dots',        get description() { return tr('providerProfile.ui.heroFinishDots'); } },
  { key: 'shaderange', name: 'Shade Range', get description() { return tr('providerProfile.ui.heroFinishShadeRange'); } },
  { key: 'swatches',   name: 'Swatches',    get description() { return tr('providerProfile.ui.heroFinishSwatches'); } },
  { key: 'duo',        name: 'Duo',         get description() { return tr('providerProfile.ui.heroFinishDuo'); } },
  { key: 'intopage',   name: 'Into the Page', get description() { return tr('providerProfile.ui.heroFinishIntoPage'); } },
];

/** Picking a background in Branding switches the finish to Sheen (owner's
 *  call, 2026-12-01); the provider can still pick another finish after. Once
 *  they have picked one themselves, a later background keeps it rather than
 *  going back to Sheen (owner, 2026-12-01). A link-only pro keeps their
 *  finish: Blend is the only one open to them. */
export function heroFinishAfterBackgroundChange(current: HeroFinish, limited: boolean, pickedByHand = false): HeroFinish {
  return limited || pickedByHand ? current : 'sheen';
}

function isHeroFinish(value: string | undefined): value is HeroFinish {
  return HERO_FINISHES.some(f => f.key === value);
}

// ── Moving background ─────────────────────────────────────────────────────────
// Something moving gently behind the top of the profile, over the hero
// finish, while the name, buttons and services stay still. Picked in Branding
// & Style, still to start with (owner's picks, 2026-12-06, from
// .claude/mockups/hero-motion.html), then seven little cartoons (2026-12-07,
// from .claude/mockups/hero-cartoons.html). Drawn by
// features/providers/ProfileHeroMotion and features/providers/ProfileHeroCartoons.

export type HeroMotion =
  | 'none' | 'lava' | 'bokeh' | 'bubbles' | 'butterfly' | 'sparkle' | 'flow'
  | 'polish' | 'puff' | 'cat' | 'bee' | 'bird' | 'snail' | 'doodles';

export const DEFAULT_HERO_MOTION: HeroMotion = 'none';

export const HERO_MOTIONS: { key: HeroMotion; name: string; description: string }[] = [
  { key: 'none',      name: 'Still',          get description() { return tr('providerProfile.ui.heroMotionNone'); } },
  { key: 'lava',      name: 'Lava',           get description() { return tr('providerProfile.ui.heroMotionLava'); } },
  { key: 'bokeh',     name: 'Bokeh',          get description() { return tr('providerProfile.ui.heroMotionBokeh'); } },
  { key: 'bubbles',   name: 'Bubbles',        get description() { return tr('providerProfile.ui.heroMotionBubbles'); } },
  { key: 'butterfly', name: 'Butterfly',      get description() { return tr('providerProfile.ui.heroMotionButterfly'); } },
  { key: 'sparkle',   name: 'Sparkle',        get description() { return tr('providerProfile.ui.heroMotionSparkle'); } },
  { key: 'flow',      name: 'Flowing Finish', get description() { return tr('providerProfile.ui.heroMotionFlow'); } },
  { key: 'polish',    name: 'Polish',         get description() { return tr('providerProfile.ui.heroMotionPolish'); } },
  { key: 'puff',      name: 'Powder Puff',    get description() { return tr('providerProfile.ui.heroMotionPuff'); } },
  { key: 'cat',       name: 'Sleepy Cat',     get description() { return tr('providerProfile.ui.heroMotionCat'); } },
  { key: 'bee',       name: 'Bee',            get description() { return tr('providerProfile.ui.heroMotionBee'); } },
  { key: 'bird',      name: 'Bird',           get description() { return tr('providerProfile.ui.heroMotionBird'); } },
  { key: 'snail',     name: 'Snail',          get description() { return tr('providerProfile.ui.heroMotionSnail'); } },
  { key: 'doodles',   name: 'Doodles',        get description() { return tr('providerProfile.ui.heroMotionDoodles'); } },
];

function isHeroMotion(value: string | undefined): value is HeroMotion {
  return HERO_MOTIONS.some(m => m.key === value);
}

// ── Card shape ────────────────────────────────────────────────────────────────
// The corners of the service cards and category pills on the public profile,
// where the service info sits: the rounded look the profile has always had,
// or square. Picked in Branding & Style (owner's call, 2026-11-09).

export type CardShape = 'rounded' | 'square';

export const DEFAULT_CARD_SHAPE: CardShape = 'rounded';

export const CARD_SHAPES: { key: CardShape; name: string; description: string }[] = [
  { key: 'rounded', name: 'Rounded', get description() { return tr('providerProfile.ui.softRoundedCorners'); } },
  { key: 'square',  name: 'Square',  get description() { return tr('providerProfile.ui.straightSquareCorners'); } },
];

function isCardShape(value: string | undefined): value is CardShape {
  return CARD_SHAPES.some(s => s.key === value);
}

// ── Collections ───────────────────────────────────────────────────────────────
// The picker shows the sets in these groups, in this order. The five named
// collections came from the owner's picks on 2026-11-03
// (https://claude.ai/artifact/FDEnSYwWeAyUhw7v9dvcT2); Clean Girl and Gilded
// came from a second round the same day
// (https://claude.ai/artifact/KJsBTxUenQgKsYeS9pa9Fw). Classics holds the
// sets that were here before them.

export type ThemeCollectionKey = 'board' | 'luxe' | 'atelier' | 'sorbet' | 'terra' | 'afterdark' | 'statement' | 'clean' | 'gilded' | 'classics';

export const THEME_COLLECTIONS: { key: ThemeCollectionKey; name: string; description: string }[] = [
  // 2026-12-01: the owner's palette pins (Pinterest board the-world-of-cerviced,
  // section colour-palettes) and beauty-brand palettes found beside them.
  { key: 'board', name: 'Palette Board', get description() { return tr('providerProfile.ui.colourPairsFromThePaletteBoard'); } },
  { key: 'luxe', name: 'Quiet Luxury', get description() { return tr('providerProfile.ui.richMoodyPalettesFromBeautyBrands'); } },
  { key: 'atelier',   name: 'Atelier',    get description() { return tr('providerProfile.ui.quietTailoredNeutrals'); } },
  { key: 'sorbet',    name: 'Sorbet',     get description() { return tr('providerProfile.ui.softPastelsWithAContrastingAccent'); } },
  { key: 'terra',     name: 'Terra',      get description() { return tr('providerProfile.ui.warmSunBakedEarthTones'); } },
  { key: 'afterdark', name: 'After Dark', get description() { return tr('providerProfile.ui.deepJewelTonesWithALight'); } },
  { key: 'statement', name: 'Statement',  get description() { return tr('providerProfile.ui.boldColourClashes'); } },
  { key: 'clean',     name: 'Clean Girl', get description() { return tr('providerProfile.ui.milkyWhitesAndSoftNeutrals'); } },
  { key: 'gilded',    name: 'Gilded',     get description() { return tr('providerProfile.ui.goldsFromWhiteAndGoldTo'); } },
  { key: 'classics',  name: 'Classics',   get description() { return tr('providerProfile.ui.theOriginalCervicedSets'); } },
];

/**
 * What a link-only provider (booking_mode 'external') can pick in Branding:
 * four colour sets (App, Blush, Grey, Charcoal) and the Blend finish. Every
 * other set, Make your own and the other finishes show locked, as part of the
 * full CERVICED experience (owner's call, 2026-11-03). The content area isn't
 * limited. Only the picker enforces this, so a set saved before the limit
 * keeps showing on the profile.
 */
export const LINK_ONLY_THEMES: readonly string[] = ['app', 'blush', 'grey', 'charcoal'];
export const LINK_ONLY_HERO_FINISHES: readonly HeroFinish[] = ['blend'];
/** A link-only page stays still: the moving backgrounds are part of the full
 *  CERVICED experience, like the other finishes. */
export const LINK_ONLY_HERO_MOTIONS: readonly HeroMotion[] = ['none'];

export interface ProviderThemeTokens {
  bg: string;      // chosen content sheet, defaulting to SHEET_BG
  hero: string;    // backdrop colour behind the profile top (gradient start)
  surface: string;
  card: string;
  accent: string;  // fallback accent — providers.accent_color still wins when set
  text: string;
  sub: string;
  border: string;
  sep: string;
  isDark: boolean; // derived from the card tone (drives blur tint etc.)
  /** Two-tone backdrop gradient. Presets that define one use it as-is (a real
   *  colour-to-colour blend, not a fade to the content sheet); presets that
   *  don't fall back to [hero, bg] like before. */
  gradient: [string, string];
}

export interface ProviderThemePreset {
  key: string;
  name: string;
  description: string;
  tokens: ProviderThemeTokens;
  /** Content-backdrop colour (a SHEET_OPTIONS key) that best complements this
   *  palette — used to default the sheet picker when a provider selects this
   *  theme, without overriding a sheet colour they already chose manually. */
  suggestedSheet: string;
  collection: ThemeCollectionKey;
}

// ── Colour helpers ────────────────────────────────────────────────────────────

function hexChannels(hex: string): [number, number, number] {
  // Page cards use rgba fills for their frosted surface. Soft Focus blends
  // its policy tiles with that fill, so read the RGB channels before blending
  // or checking ink contrast (the alpha is handled by the rendered surface).
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})(?:\s*,\s*[\d.]+)?\s*\)$/i.exec(hex);
  if (rgb) return [Number(rgb[1]), Number(rgb[2]), Number(rgb[3])];
  const h = hex.replace('#', '');
  return [
    parseInt(h.substring(0, 2), 16),
    parseInt(h.substring(2, 4), 16),
    parseInt(h.substring(4, 6), 16),
  ];
}

/** '#RRGGBB' + opacity → 'rgba(...)': used to tint frosted cards per theme. */
export function withAlpha(hex: string, alpha: number): string {
  const [r, g, b] = hexChannels(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** WCAG relative luminance (0-1) of a single sRGB channel value (0-255). */
function channelLuminance(c: number): number {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

/** WCAG relative luminance (0-1) of a '#RRGGBB' colour. */
function relativeLuminance(hex: string): number {
  const [r, g, b] = hexChannels(hex);
  return 0.2126 * channelLuminance(r) + 0.7152 * channelLuminance(g) + 0.0722 * channelLuminance(b);
}

/** WCAG contrast ratio (1-21) between two '#RRGGBB' colours. */
export function contrastRatio(hexA: string, hexB: string): number {
  const lA = relativeLuminance(hexA);
  const lB = relativeLuminance(hexB);
  const lighter = Math.max(lA, lB);
  const darker = Math.min(lA, lB);
  return (lighter + 0.05) / (darker + 0.05);
}

/** Whether foreground content (text/icons) drawn on this background should be
 *  light-coloured rather than dark. A single luminance threshold isn't a real
 *  contrast check — a background can sit just on the "light" side of a cutoff
 *  and still contrast better with white than with navy (or vice versa). This
 *  picks whichever of white (#fff) or the app's navy (#1B2740) actually wins
 *  more contrast against the given background, so every text-on-accent call
 *  site gets a real WCAG comparison instead of a coarse guess. */
export function isDarkColor(hex: string): boolean {
  const whiteContrast = contrastRatio(hex, '#FFFFFF');
  const navyContrast = contrastRatio(hex, '#1B2740');
  return whiteContrast >= navyContrast;
}

/** How much colour a hex has, 0 (grey) to 1 (fully saturated). */
export function saturation(hex: string): number {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  if (max === min) return 0;
  const light = (max + min) / 2;
  return (max - min) / (1 - Math.abs(2 * light - 1));
}

/** A colour as hue, saturation and lightness, each 0–1. */
export function toHsl(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

/** Hue, saturation and lightness (each 0–1) back to #RRGGBB. */
export function fromHsl(h: number, s: number, l: number): string {
  const channel = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

/** Their colour at another lightness, its hue and strength kept, so a pink
 *  deepens into a stronger pink rather than greying towards brown. */
export function atLightness(hex: string, l: number): string {
  const [h, s] = toHsl(hex);
  return fromHsl(h, s, Math.max(0, Math.min(1, l)));
}

/** Their colour moved lighter or darker, a step at a time, until `ok`. */
export function stepLightness(hex: string, direction: 1 | -1, ok: (colour: string) => boolean): string {
  let l = toHsl(hex)[2];
  let colour = hex;
  for (let step = 0; step < 40 && !ok(colour); step++) {
    l += direction * 0.02;
    colour = atLightness(hex, l);
  }
  return colour;
}

/** Blend hex colour toward a target by t (0..1), returning a solid hex. */
export function blend(hex: string, target: string, t: number): string {
  const a = hexChannels(hex);
  const b = hexChannels(target);
  const mix = a.map((c, i) => Math.round(c + ((b[i] ?? 0) - c) * t));
  return `#${mix.map(c => c.toString(16).padStart(2, '0')).join('')}`;
}

/** Keep accent-coloured links and selected controls visible on the page itself.
 * Card content keeps the original accent against the card's own surface. */
export function accentOnSheet(accent: string, sheet: string, minContrast = 4.5): string {
  if (contrastRatio(accent, sheet) >= minContrast) return accent;
  const target = isDarkColor(sheet) ? '#FFFFFF' : '#000000';
  for (let step = 1; step <= 10; step++) {
    const candidate = blend(accent, target, step / 10);
    if (contrastRatio(candidate, sheet) >= minContrast) return candidate;
  }
  return target;
}

/** The accent for words and marks drawn straight on the top of the page.
 *  On a dark top it used to be lifted a fixed way toward white and never
 *  measured, so a brown accent on a red top (Terracotta) stayed about 2:1
 *  (user, 2026-12-04: "brown accents dont show too well with redish
 *  backgrounds"). It now starts from that look and keeps moving the same
 *  way until it reads at 3:1 on the top colour and on the top a third of
 *  the way into its fade to the page, where names and lines sit; one that
 *  already reads is left as it is. When the top isn't that colour (a
 *  background photo under a pale colour) there is nothing to measure, so
 *  the old lift stays. */
export function accentOnHero(accent: string, heroColour: string, pageColour: string, heroIsDark: boolean, lift = 0.55): string {
  const lifted = heroIsDark ? blend(accent, '#FFFFFF', lift) : accent;
  const solid = /^#[0-9a-f]{6}$/i;
  if (!solid.test(accent) || !solid.test(heroColour) || isDarkColor(heroColour) !== heroIsDark) return lifted;
  const grounds = solid.test(pageColour) ? [heroColour, blend(heroColour, pageColour, 0.35)] : [heroColour];
  const target = heroIsDark ? '#FFFFFF' : '#000000';
  for (let step = 0; step <= 10; step++) {
    const candidate = blend(lifted, target, step / 10);
    if (grounds.every(ground => contrastRatio(candidate, ground) >= 3)) return step === 0 ? lifted : candidate;
  }
  return target;
}

/** A dark accent needs lifting when both the page and its cards are dark.
 * Seven-to-one against the page also leaves room for dark ink on filled controls. */
export function readableProfileAccent(accent: string, sheet: string, card: string): string {
  return isDarkColor(sheet) && isDarkColor(card)
    ? accentOnSheet(accent, sheet, 7)
    : accent;
}

/** A white or pale accent sinks into light cards and a light page (user,
 *  2026-12-02, provider My Profile: "isn't adapting to white or light
 *  accents"). Deepened just enough to stand out, 3:1, against each light
 *  surface it sits on; an accent that already shows is left as picked. */
export function accentOnLightSurfaces(accent: string, sheet: string, card: string): string {
  let readable = readableProfileAccent(accent, sheet, card);
  if (!isDarkColor(card)) readable = accentOnSheet(readable, card, 3);
  if (!isDarkColor(sheet)) readable = accentOnSheet(readable, sheet, 3);
  return readable;
}

/** Derive a full token set from a 3-colour choice (backdrop, card, accent) and
 *  an optional content-area colour (defaults to the beige). Text tones follow
 *  the card's brightness so preset and custom sets always stay readable.
 *  `gradient` overrides the default hero→sheet fade with a real two-tone blend. */
export function buildThemeTokens(
  backdrop: string,
  card: string,
  accent: string,
  sheet: string = SHEET_BG,
  gradient?: [string, string]
): ProviderThemeTokens {
  const dark = isDarkColor(card);
  return {
    bg: sheet,
    hero: backdrop,
    card,
    accent,
    surface: blend(sheet, '#000000', 0.05),
    text: dark ? '#F2EDEA' : '#26201E',
    sub: dark ? '#C0B4AF' : '#655A57',
    border: dark ? 'rgba(255,255,255,0.22)' : 'rgba(60,40,40,0.14)',
    sep: dark ? 'rgba(255,255,255,0.14)' : 'rgba(60,40,40,0.08)',
    isDark: dark,
    gradient: gradient ?? [backdrop, sheet],
  };
}

/** Derive a full set from ONE main colour: the backdrop IS the colour, the
 *  accent is a deeper shade of the same hue, and the content cards stay a
 *  shared pale neutral (NEUTRAL_CARD) rather than a tint of the hue — so the
 *  colour lives in the hero, and About/Services/Reviews cards read the same
 *  clean off-white on every theme. */
export function buildMonochromeTheme(mainColor: string, sheet: string = SHEET_BG, gradient?: [string, string]): ProviderThemeTokens {
  const accent = blend(mainColor, '#000000', 0.22);
  return buildThemeTokens(mainColor, NEUTRAL_CARD, accent, sheet, gradient);
}

// ── Presets — accent + card + backdrop sets that complement each other ───────
// (The old 'blushbeige' pink-on-pink preset was removed — 'blush' below
// still covers pink for anyone who wants it.)

const PRESET_DEFS: { key: string; name: string; description: string; backdrop: string; card: string; accent: string; gradient?: [string, string]; suggestedSheet: string }[] = [
  { key: 'app',        name: 'App',         get description() { return tr('providerProfile.ui.matchesTheCervicedAppLook'); },        backdrop: '#4A2C20', card: '#FFFFFF', accent: '#4A2C1E', suggestedSheet: 'beige' },
  { key: 'blush',      name: 'Blush',       get description() { return tr('providerProfile.ui.softPinkCardsAndBackdrop'); },         backdrop: '#F2D4DE', card: '#FDF5F7', accent: '#E9799F', suggestedSheet: 'blush' },
  { key: 'grey',       name: 'Grey',        get description() { return tr('providerProfile.ui.cleanNeutralGrey'); },                   backdrop: '#D6D6DA', card: '#F7F7F8', accent: '#5F6068', suggestedSheet: 'mist' },
  // Charcoal keeps its dark hero but uses the shared neutral card like every
  // other theme, so About/Services/Reviews read the same clean off-white.
  { key: 'charcoal',   name: 'Charcoal',    get description() { return tr('providerProfile.ui.nearBlackHeroOverCleanNeutral'); }, backdrop: '#26262B', card: NEUTRAL_CARD, accent: '#4A4A52', suggestedSheet: 'mist' },
  // Black is the only preset meant to read as genuinely black: without its own
  // gradient it would fall back to [backdrop, sheet] and fade straight out to
  // the pale content colour, leaving a mostly-grey hero. The near-black second
  // stop keeps depth without lifting it off black.
  { key: 'black',      name: 'Black',        get description() { return tr('providerProfile.ui.trueBlackHeroOverCleanNeutral'); }, backdrop: '#000000', card: NEUTRAL_CARD, accent: '#000000', gradient: ['#000000', '#0B0B0D'], suggestedSheet: 'mist' },
  { key: 'pinkolive',  name: 'Pink & Olive', get description() { return tr('providerProfile.ui.softPinkBackdropWithAnOlive'); }, backdrop: '#F9D1D9', card: '#FDF6F7', accent: '#838F58', suggestedSheet: 'blush' },
  // Burgundy carries its own wine-into-wine blend for the same reason Black
  // does: the default [backdrop, sheet] fade would wash a deep hero out to
  // the pale content colour. Blue accent is dark enough to hold white label
  // text on the pale cards (WCAG ~6.8:1) while reading as a true blue, not navy.
  { key: 'burgundyblue', name: 'Burgundy & Blue', get description() { return tr('providerProfile.ui.deepBurgundyHeroWithATrue'); }, backdrop: '#6B2737', card: NEUTRAL_CARD, accent: '#2C5AA0', gradient: ['#5A1F2C', '#7E3644'], suggestedSheet: 'mist' },
];

// Monochrome sets — ONE main colour drives the backdrop and accent; the
// content cards stay the shared pale neutral (NEUTRAL_CARD) like every other
// theme, so only the hero carries the hue. e.g. Emerald gives a rich green
// hero with a deep green accent over clean neutral cards.
const MONOCHROME_DEFS: { key: string; name: string; description: string; main: string; suggestedSheet: string }[] = [
  { key: 'ocean',   name: 'Ocean Blue', get description() { return tr('providerProfile.ui.trueBlueHeroOverCleanNeutral'); },      main: '#2E6F9E', suggestedSheet: 'beige' },
  { key: 'berry',   name: 'Berry',      get description() { return tr('providerProfile.ui.deepWineHeroOverCleanNeutral'); },      main: '#8E3B6B', suggestedSheet: 'beige' },
];

// Gradient sets — muted, "in-between" tones that sit just off the obvious
// colour name (off-plum, smoked mauve, dusty clay) rather than hitting a hue
// straight on. Each gradient blends two adjacent desaturated shades so the
// backdrop reads as one refined, hard-to-name colour story. The card stays
// the shared neutral; only the hero and accent carry the tone.
const GRADIENT_DEFS: { key: string; name: string; description: string; from: string; to: string; accent?: string; suggestedSheet: string }[] = [
  { key: 'clay',      name: 'Clay',       get description() { return tr('providerProfile.ui.mutedTerracottaIntoWarmGreyedSand'); },    from: '#9E6B57', to: '#CBAF98', suggestedSheet: 'beige' },
  { key: 'thyme',     name: 'Thyme',      get description() { return tr('providerProfile.ui.greyedSageIntoSoftOlive'); },               from: '#6C7A63', to: '#A8AE8E', suggestedSheet: 'beige' },
  { key: 'harbour',   name: 'Harbour',    get description() { return tr('providerProfile.ui.dustySlateBlueIntoMutedTeal'); },     from: '#4F6672', to: '#8FA6A8', suggestedSheet: 'beige' },
  { key: 'garnet',    name: 'Garnet',     get description() { return tr('providerProfile.ui.deepMutedRedIntoSoftBrick'); },       from: '#8E3A34', to: '#C07E6E', suggestedSheet: 'beige' },
  { key: 'fig',       name: 'Fig',        get description() { return tr('providerProfile.ui.dustyAubergineIntoGreyedMauve'); },         from: '#5B4457', to: '#9B8090', suggestedSheet: 'beige' },
  { key: 'fern',      name: 'Fern',       get description() { return tr('providerProfile.ui.deepForestGreenIntoMutedMoss'); },         from: '#3E5541', to: '#8AA07E', suggestedSheet: 'beige' },
  { key: 'greypink',  name: 'Grey & Pink', get description() { return tr('providerProfile.ui.coolGreyFadingIntoSoftPink'); },          from: '#B9B9C0', to: '#F3D3DE', accent: '#9C6B7A', suggestedSheet: 'blush' },
];

// The collections — two-tone heroes, each with an accent chosen to complement
// it rather than a deeper shade of the same hue, and a content area to match.
// Every accent holds at least 3:1 against the pale cards, where it's used for
// small text as well as buttons. Sapphire & Blush, Plum & Champagne and
// Cobalt & Blush were darkened to about 5:1 at the owner's request
// (2026-11-03); their first, lighter accents sat near 2:1.
// A set with its own card (Teahouse) boxes its sections in that colour; the
// rest keep the shared pale card (NEUTRAL_CARD).
const COLLECTION_DEFS: { key: string; name: string; description: string; from: string; to: string; card?: string; accent: string; suggestedSheet: string; collection: ThemeCollectionKey }[] = [
  // 2026-12-20, owner: periwinkle, olive and chocolate as the base, first on
  // the board so they show without swiping. The pink
  // (#FACBDA) and sky blue (#CAE7F7) are deepened to #CC5683 and #5590B5 so
  // they hold 3:1 as small text on the cards and content area, which keeps
  // the paler colour (Candy, Mist). The olive (#7A8450) is 8% deeper so white
  // writing on it holds 4.5:1.
  { key: 'periwinklewine', name: 'Periwinkle & Wine', get description() { return tr('providerProfile.ui.periwinkleBlueWithADeepWine'); }, from: '#9FB1F5', to: '#C3CEF8', accent: '#480B2D', suggestedSheet: 'mist', collection: 'board' },
  { key: 'olivepink', name: 'Olive & Pink', get description() { return tr('providerProfile.ui.oliveGreenWithASoftPink'); }, from: '#70794A', to: '#626A40', accent: '#CC5683', suggestedSheet: 'candy', collection: 'board' },
  { key: 'chocolatesky', name: 'Chocolate & Sky', get description() { return tr('providerProfile.ui.darkChocolateWithASkyBlue'); }, from: '#48261D', to: '#5E3528', accent: '#5590B5', suggestedSheet: 'mist', collection: 'board' },
  // 2026-12-01, the owner's palette board (hex codes from the pins; the
  // matcha, soft gloss, amber and dusty rose accents are darkened to stay 3:1
  // on the pale cards) and the Quiet Luxury palettes found on Pinterest.
  { key: 'matchahoney', name: 'Matcha & Honey', get description() { return tr('providerProfile.ui.whiskedMatchaIntoMilkyHoney'); }, from: '#9CA764', to: '#F1E8C7', accent: '#66713A', suggestedSheet: 'butter', collection: 'board' },
  { key: 'silkrose', name: 'Silk & Kiss Rose', get description() { return tr('providerProfile.ui.silkMilkWithAKissOfRose'); }, from: '#EBD9D8', to: '#F4ECEB', accent: '#B76E79', suggestedSheet: 'shell', collection: 'board' },
  { key: 'milkoat', name: 'Milk & Oat', get description() { return tr('providerProfile.ui.warmOatIntoMilkWithCocoa'); }, from: '#DED8CC', to: '#F8F6EE', accent: '#7A5F5F', suggestedSheet: 'oat', collection: 'board' },
  { key: 'roseobsidian', name: 'Rose & Obsidian', get description() { return tr('providerProfile.ui.obsidianBlackOverAPaleRose'); }, from: '#1A0A0F', to: '#3A1A24', accent: '#4A2030', suggestedSheet: 'blush', collection: 'board' },
  { key: 'slatelilac', name: 'Slate & Lilac', get description() { return tr('providerProfile.ui.softLilacWithADeepSlate'); }, from: '#D4BCC8', to: '#EADDE3', accent: '#17191D', suggestedSheet: 'blush', collection: 'board' },
  { key: 'blushnavy', name: 'Blush & Navy', get description() { return tr('providerProfile.ui.blushPinkWithAMidnightNavy'); }, from: '#DCB1C2', to: '#EFD6DF', accent: '#201B31', suggestedSheet: 'petal', collection: 'board' },
  { key: 'parchmentmauve', name: 'Parchment & Mauve', get description() { return tr('providerProfile.ui.blackCherryBarkWithSmokedMauve'); }, from: '#271118', to: '#3E2029', accent: '#68525C', suggestedSheet: 'oat', collection: 'board' },
  { key: 'plumombre', name: 'Plum Ombre', get description() { return tr('providerProfile.ui.darkMulberryIntoDustyRosePlum'); }, from: '#5A2638', to: '#8C4A60', accent: '#8C4A60', suggestedSheet: 'petal', collection: 'board' },
  { key: 'skincrimson', name: 'Skin & Crimson', get description() { return tr('providerProfile.ui.beautySkinNudeWithACrimsonBrown'); }, from: '#DDB9A2', to: '#EFD9CB', accent: '#652B29', suggestedSheet: 'shell', collection: 'luxe' },
  { key: 'champagnemocha', name: 'Champagne & Mocha', get description() { return tr('providerProfile.ui.champagneIntoWarmIvoryWithMocha'); }, from: '#D8C5A5', to: '#F4EFE7', accent: '#7E675A', suggestedSheet: 'ivory', collection: 'luxe' },
  { key: 'cashmerevelvet', name: 'Cashmere & Velvet', get description() { return tr('providerProfile.ui.afterHoursBrownIntoCrimsonVelvet'); }, from: '#220D0C', to: '#54140A', accent: '#7D6155', suggestedSheet: 'oat', collection: 'luxe' },
  { key: 'burgundyblush', name: 'Burgundy & Blush', get description() { return tr('providerProfile.ui.burgundyIntoCherryOnBlush'); }, from: '#5C1A25', to: '#8E2433', accent: '#4A3028', suggestedSheet: 'shell', collection: 'luxe' },
  { key: 'emeraldcognac', name: 'Emerald & Cognac', get description() { return tr('providerProfile.ui.deepEmeraldWithACognacAmber'); }, from: '#1C3934', to: '#2C4F47', accent: '#A55C2C', suggestedSheet: 'champagne', collection: 'luxe' },
  { key: 'merlotpetal', name: 'Merlot & Petal', get description() { return tr('providerProfile.ui.oxbloodIntoMerlotOnPetal'); }, from: '#38021E', to: '#60132C', accent: '#60132C', suggestedSheet: 'petal', collection: 'luxe' },
  { key: 'petrolrose', name: 'Petrol & Rose', get description() { return tr('providerProfile.ui.petrolGreenWithADustyRose'); }, from: '#134E4A', to: '#1F635E', accent: '#A15E62', suggestedSheet: 'blush', collection: 'luxe' },
  { key: 'oatmilk',       name: 'Oat Milk',          get description() { return tr('providerProfile.ui.toastedOatIntoSteamedMilkWith'); }, from: '#D8C6AF', to: '#EFE3D3', accent: '#7A5A43', suggestedSheet: 'ivory',    collection: 'atelier' },
  { key: 'cashmere',      name: 'Cashmere',          get description() { return tr('providerProfile.ui.warmGreigeIntoSoftCamelWith'); },      from: '#C9B2A3', to: '#E9DCD1', accent: '#8C5647', suggestedSheet: 'shell',    collection: 'atelier' },
  { key: 'linenink',      name: 'Linen & Ink',       get description() { return tr('providerProfile.ui.paleLinenWithANearBlack'); },                  from: '#E4DED3', to: '#F3EFE8', accent: '#23262E', suggestedSheet: 'beige',    collection: 'atelier' },
  // 2026-12-20, owner: Vanilla Dust, #FFF1EB cream as the base with #FFCADA
  // pink; first on the Palette Board, then moved here between Linen & Ink
  // and Mushroom (2026-12-21). The pink is too pale for text (1.4:1 on the
  // cards), so the accent is the same hue deepened to #CB4D73 (4.2:1).
  { key: 'vanilladust',   name: 'Vanilla Dust',      get description() { return tr('providerProfile.ui.vanillaCreamWithADustyPink'); },        from: '#FFF1EB', to: '#FFF8F4', accent: '#CB4D73', suggestedSheet: 'blush',    collection: 'atelier' },
  { key: 'mushroom',      name: 'Mushroom',          get description() { return tr('providerProfile.ui.earthyTaupeIntoStoneWithA'); },         from: '#9C8F84', to: '#CFC5BA', accent: '#4A403A', suggestedSheet: 'oat',      collection: 'atelier' },
  { key: 'ivoryoxblood',   name: 'Ivory & Oxblood',  get description() { return tr('providerProfile.ui.warmIvoryWithARichOxblood'); },                 from: '#EDE3D9', to: '#F9F4EC', accent: '#772F3D', suggestedSheet: 'ivory',    collection: 'atelier' },
  { key: 'cocoacream',     name: 'Cocoa & Cream',    get description() { return tr('providerProfile.ui.deepCocoaAboveAWarmCream'); },           from: '#3C302D', to: '#6A514A', accent: '#79543B', suggestedSheet: 'ivory',    collection: 'atelier' },
  // Grey & Black (#993), moved into Atelier at the owner's ask: a soft grey
  // hero with a true black accent for the buttons and small text (21:1 on the
  // pale cards). Same key, so anyone who picked it keeps it.
  { key: 'greyblack',     name: 'Grey & Black',      get description() { return tr('providerProfile.ui.softGreyWithABlackAccent'); },          from: '#BDBDC3', to: '#DEDEE2', accent: '#000000', suggestedSheet: 'mist',     collection: 'atelier' },
  // 2026-12-20, owner: added on the Palette Board, then moved here the same day.
  { key: 'creamteal', name: 'Cream & Teal', get description() { return tr('providerProfile.ui.warmCreamWithADeepTeal'); }, from: '#F0EDE5', to: '#F8F6F1', accent: '#004643', suggestedSheet: 'ivory', collection: 'atelier' },
  { key: 'blushcocoa',    name: 'Blush & Cocoa',     get description() { return tr('providerProfile.ui.softBlushPinkWithARich'); }, from: '#F2C9D5', to: '#FBE6EC', accent: '#6B3A2E', suggestedSheet: 'milk',     collection: 'sorbet' },
  { key: 'rosesage',      name: 'Rose & Sage',       get description() { return tr('providerProfile.ui.dustyRoseWithASoftSage'); },                       from: '#E6B3B9', to: '#F2D9D9', accent: '#66805F', suggestedSheet: 'blush',    collection: 'sorbet' },
  { key: 'powderapricot', name: 'Powder & Apricot',  get description() { return tr('providerProfile.ui.powderBlueIntoApricotWithA'); },      from: '#B9CFE3', to: '#F4D6BF', accent: '#B9643F', suggestedSheet: 'mist',     collection: 'sorbet' },
  // Cocoa & Lavender, off the Palette Board at the owner's ask (2026-12-24:
  // "cocoa and lavender should be in sorbet"). Same key, so anyone who picked it keeps it.
  { key: 'cocoalavender', name: 'Cocoa & Lavender', get description() { return tr('providerProfile.ui.lavenderMistWithADarkCocoa'); }, from: '#D8C7DE', to: '#EDE4F0', accent: '#352928', suggestedSheet: 'milk', collection: 'sorbet' },
  { key: 'desertrose',    name: 'Desert Rose',       get description() { return tr('providerProfile.ui.sandstonePinkWithADarkRosewood'); },               from: '#B4807A', to: '#DFBDB1', accent: '#6A3D3A', suggestedSheet: 'shell',    collection: 'terra' },
  // 2026-12-02, owner: more Terra. Each hero holds its ink at 4.5:1 on both
  // stops and each accent at least 3:1 on the pale cards.
  { key: 'terracotta',    name: 'Terracotta',        get description() { return tr('providerProfile.ui.firedTerracottaWithADeepClay'); },               from: '#A04A2E', to: '#AE5A3B', accent: '#5C2E1E', suggestedSheet: 'oat',       collection: 'terra' },
  { key: 'saffronclay',   name: 'Saffron & Clay',    get description() { return tr('providerProfile.ui.warmSaffronIntoSandWithBakedClay'); },          from: '#D9A25A', to: '#EBCB98', accent: '#7A4320', suggestedSheet: 'butter',    collection: 'terra' },
  { key: 'rustolive',     name: 'Rust & Olive',      get description() { return tr('providerProfile.ui.burntRustWithAnOliveAccent'); },                from: '#7E3420', to: '#9E4A2C', accent: '#5E6B34', suggestedSheet: 'oat',       collection: 'terra' },
  { key: 'ochreumber',    name: 'Ochre & Umber',     get description() { return tr('providerProfile.ui.goldenOchreWithADarkUmber'); },                 from: '#C99A45', to: '#E3C68A', accent: '#4E3524', suggestedSheet: 'champagne', collection: 'terra' },
  { key: 'cinnamonsage',  name: 'Cinnamon & Sage',   get description() { return tr('providerProfile.ui.deepCinnamonWithASoftSage'); },                 from: '#6E3A26', to: '#8E5034', accent: '#5D7556', suggestedSheet: 'sagemist',  collection: 'terra' },
  // 2026-12-23, owner: a black and pink pair, black as the base. Moved off
  // the Palette Board to the front of After Dark on 2026-12-24 (owner: "black
  // and pink colour should be in after dark"). The pink is deep enough to
  // hold 3:1 as small text on the Blush content area and the cards.
  // 2026-12-30, owner: the Teahouse page style's colours, kept as a set when
  // the style was removed: near-black brown into its brown panel, the cards
  // the panel's brown, a soft pink and a brown content area. First in After
  // Dark, so it shows without swiping.
  { key: 'teahouse', name: 'Teahouse', get description() { return tr('providerProfile.ui.nearBlackBrownWithASoftPink'); }, from: '#231509', to: '#482B2B', card: '#482B2B', accent: '#E7C4C5', suggestedSheet: 'brown', collection: 'afterdark' },
  { key: 'blackpink', name: 'Black & Pink', get description() { return tr('providerProfile.ui.jetBlackWithAHotPink'); }, from: '#0D0D0D', to: '#221E20', accent: '#E0458F', suggestedSheet: 'blush', collection: 'afterdark' },
  { key: 'emeraldgold',   name: 'Emerald & Gold',    get description() { return tr('providerProfile.ui.bottleGreenWithAnAntiqueGold'); },                 from: '#1D4A3C', to: '#2E6A54', accent: '#A98235', suggestedSheet: 'ivory',    collection: 'afterdark' },
  { key: 'sapphireblush', name: 'Sapphire & Blush',  get description() { return tr('providerProfile.ui.midnightSapphireWithADeepRose'); },                from: '#1D2C52', to: '#3A4B78', accent: '#B04A68', suggestedSheet: 'blush',    collection: 'afterdark' },
  { key: 'plumchampagne', name: 'Plum & Champagne',  get description() { return tr('providerProfile.ui.velvetPlumWithAnAntiqueBronze'); },                from: '#3C1F3E', to: '#683C64', accent: '#8A6438', suggestedSheet: 'ivory',    collection: 'afterdark' },
  { key: 'hibiscus',      name: 'Hibiscus',          get description() { return tr('providerProfile.ui.deepHibiscusWineWithARaspberry'); },          from: '#4A1426', to: '#7A2A45', accent: '#A63A62', suggestedSheet: 'petal',    collection: 'afterdark' },
  { key: 'tealcoral',     name: 'Deep Teal & Coral', get description() { return tr('providerProfile.ui.inkyTealWithAWarmCoral'); },                       from: '#113A41', to: '#1E5B62', accent: '#D9714F', suggestedSheet: 'mist',     collection: 'afterdark' },
  { key: 'cobaltblush',   name: 'Cobalt & Blush',    get description() { return tr('providerProfile.ui.electricCobaltWithARaspberryPink'); },             from: '#2747A0', to: '#4A68BE', accent: '#B8436A', suggestedSheet: 'blush',    collection: 'statement' },
  { key: 'cherrycocoa',   name: 'Cherry & Cocoa',    get description() { return tr('providerProfile.ui.glossyCherryWithADarkCocoa'); },                   from: '#A92536', to: '#D95A66', accent: '#3A211C', suggestedSheet: 'shell',    collection: 'statement' },
  { key: 'cocoapink',     name: 'Cocoa & Pink',      get description() { return tr('providerProfile.ui.darkChocolateWithAHotPink'); },      from: '#2B0B0A', to: '#4A1720', accent: '#B23A76', suggestedSheet: 'candy',    collection: 'statement' },
  // 2026-12-20, owner: swapped places with Matcha & Ink. Their pink (#FE9DCD)
  // is deepened to #E8619F so it holds 3:1 as small text on the pale cards.
  { key: 'forestpink', name: 'Forest & Pink', get description() { return tr('providerProfile.ui.deepForestGreenWithABrightPink'); }, from: '#224F26', to: '#2E6434', accent: '#E8619F', suggestedSheet: 'milk', collection: 'statement' },
  { key: 'tangerinenavy', name: 'Tangerine & Navy',  get description() { return tr('providerProfile.ui.juicyTangerineWithACrispNavy'); },                 from: '#D9703A', to: '#EFA772', accent: '#1E2A4A', suggestedSheet: 'butter',   collection: 'statement' },
  { key: 'royalyellow',    name: 'Royal Blue & Yellow', get description() { return tr('providerProfile.ui.royalBlueWithAGoldenYellow'); },              from: '#2446A6', to: '#4167BC', accent: '#AA7600', suggestedSheet: 'butter',   collection: 'statement' },
  { key: 'violetlime',     name: 'Violet & Lime',     get description() { return tr('providerProfile.ui.electricVioletWithAFreshLime'); },                from: '#55339B', to: '#7851B0', accent: '#647A16', suggestedSheet: 'sagemist', collection: 'statement' },
  // 2026-12-20, owner: added on the Palette Board, then moved here the same day.
  { key: 'marigoldblack', name: 'Marigold & Black', get description() { return tr('providerProfile.ui.marigoldYellowWithASoftBlack'); }, from: '#FFBE0B', to: '#FFD45E', accent: '#101010', suggestedSheet: 'butter', collection: 'statement' },
  { key: 'matchaink',     name: 'Matcha & Ink',      get description() { return tr('providerProfile.ui.whiskedMatchaWithADeepInk'); },              from: '#7F9A6E', to: '#C3D0AE', accent: '#2C3527', suggestedSheet: 'sagemist', collection: 'statement' },
  { key: 'milkglaze',     name: 'Milk Glaze',        get description() { return tr('providerProfile.ui.barelyThereOatIntoPureWhite'); }, from: '#F3EFEA', to: '#FFFFFF', accent: '#8A7766', suggestedSheet: 'milk',      collection: 'clean' },
  { key: 'glazedrose',    name: 'Glazed Rose',       get description() { return tr('providerProfile.ui.aSheerPinkGlazeOverWhite'); },    from: '#F1E4DE', to: '#FFFFFF', accent: '#9E6A66', suggestedSheet: 'shell',     collection: 'clean' },
  { key: 'coconutink',    name: 'Coconut & Ink',     get description() { return tr('providerProfile.ui.allWhiteWithANearBlack'); },                         from: '#FFFFFF', to: '#F1EEEA', accent: '#22201E', suggestedSheet: 'milk',      collection: 'clean' },
  { key: 'almondsilk',    name: 'Almond Silk',       get description() { return tr('providerProfile.ui.almondIntoSilkWithAToasted'); },             from: '#E6D8C6', to: '#F5EEE4', accent: '#7A664C', suggestedSheet: 'beige',     collection: 'clean' },
  { key: 'cloud',         name: 'Cloud',             get description() { return tr('providerProfile.ui.softCloudGreyIntoWhiteWith'); },            from: '#E8E9EB', to: '#FFFFFF', accent: '#3E4859', suggestedSheet: 'milk',      collection: 'clean' },
  { key: 'sagemilk',      name: 'Sage & Milk',       get description() { return tr('providerProfile.ui.paleSageIntoMilkyWhiteWith'); },      from: '#E8EEE6', to: '#FBFCFA', accent: '#4E6A55', suggestedSheet: 'sagemist', collection: 'clean' },
  { key: 'bluelinen',     name: 'Blue & Linen',     get description() { return tr('providerProfile.ui.blueMistIntoWarmLinenWith'); },       from: '#E5EEF1', to: '#FBF8F2', accent: '#3D6174', suggestedSheet: 'mist',     collection: 'clean' },
  { key: 'whitegold',     name: 'White & Gold',      get description() { return tr('providerProfile.ui.cleanWhiteWarmingIntoGoldWith'); }, from: '#FFFFFF', to: '#F2E7D2', accent: '#9C7633', suggestedSheet: 'milk',      collection: 'gilded' },
  { key: 'blackgold',     name: 'Black & Gold',      get description() { return tr('providerProfile.ui.nearBlackWithAnAntiqueGold'); },                     from: '#0D0C0A', to: '#2A2418', accent: '#98742D', suggestedSheet: 'dove',      collection: 'gilded' },
  { key: 'antiquebronze', name: 'Antique Bronze',    get description() { return tr('providerProfile.ui.darkBronzeIntoBurnishedGoldWith'); },      from: '#5E4424', to: '#8E6C3E', accent: '#7A5A2B', suggestedSheet: 'champagne', collection: 'gilded' },
];

export const PROVIDER_THEMES: ProviderThemePreset[] = [
  ...COLLECTION_DEFS.map(d => ({
    key: d.key,
    name: d.name,
    description: d.description,
    tokens: buildThemeTokens(d.from, d.card ?? NEUTRAL_CARD, d.accent, SHEET_BG, [d.from, d.to]),
    suggestedSheet: d.suggestedSheet,
    collection: d.collection,
  })),
  ...PRESET_DEFS.map(d => ({
    key: d.key,
    name: d.name,
    description: d.description,
    tokens: buildThemeTokens(d.backdrop, d.card, d.accent, SHEET_BG, d.gradient),
    suggestedSheet: d.suggestedSheet,
    collection: 'classics' as const,
  })),
  ...MONOCHROME_DEFS.map(d => ({
    key: d.key,
    name: d.name,
    description: d.description,
    tokens: buildMonochromeTheme(d.main),
    suggestedSheet: d.suggestedSheet,
    collection: 'classics' as const,
  })),
  ...GRADIENT_DEFS.map(d => ({
    key: d.key,
    name: d.name,
    description: d.description,
    // Card stays the shared neutral (NEUTRAL_CARD) regardless of the theme —
    // only the backdrop gradient and accent carry the colour. Accent is the
    // richer "from" end, deepened slightly for contrast on the pale card.
    tokens: buildThemeTokens(d.from, NEUTRAL_CARD, d.accent ?? blend(d.from, '#000000', 0.12), SHEET_BG, [d.from, d.to]),
    suggestedSheet: d.suggestedSheet,
    collection: 'classics' as const,
  })),
];

export const DEFAULT_PROVIDER_THEME = 'app';

// ── Custom set encoding ───────────────────────────────────────────────────────

export const CUSTOM_THEME_PREFIX = 'custom:';

export function encodeCustomTheme(backdrop: string, card: string, accent: string): string {
  return `${CUSTOM_THEME_PREFIX}${backdrop}:${card}:${accent}`;
}

export function decodeCustomTheme(key: string | null | undefined): { backdrop: string; card: string; accent: string } | null {
  if (!key || !key.startsWith(CUSTOM_THEME_PREFIX)) return null;
  const [backdrop, card, accent] = key.slice(CUSTOM_THEME_PREFIX.length).split(':');
  const valid = (c?: string) => /^#[0-9a-fA-F]{6}$/.test(c ?? '');
  if (!valid(backdrop) || !valid(card) || !valid(accent)) return null;
  return { backdrop: backdrop!, card: card!, accent: accent! };
}

// ── Full key encoding (base theme + optional content-area suffix) ────────────

/** Compose the stored profile_theme value from a base key, a sheet colour, a
 *  hero finish, a card shape and a page style (constants/pageStyles). Every part before a non-default one is
 *  written out, so the parts never shift position. */
/** The seventh theme part, on the styles that have one on/off extra of their
 *  own, when it's switched on: Typeset's section titles in script. Any other
 *  style ignores it. */
export const STYLE_EXTRA_PART: Partial<Record<PageStyleKey, string>> = {
  typeset: 'script',
};

/** The ninth theme part when the selfie sign-off is on, on any style. */
const SELFIES_PART = 'selfies';
/** Written after every other part when the provider turns their photos off
 *  at the top (Branding → Your Photos, owner 2026-12-30). */
const NO_TOP_PHOTOS_PART = 'notopphotos';
/** Written after every other part when the provider blurs the photo behind
 *  their page (Branding → Background image, owner 2026-12-31). */
const BLUR_BACKGROUND_PART = 'blurbg';

/** How strongly a blurred background photo is softened, wherever it's drawn.
 *  Was 20 until 2027-01-01 (owner: "reduce blur a bit"). */
export const BACKGROUND_PHOTO_BLUR_RADIUS = 14;

/** The blur for the photo behind a page: none unless the provider switched it on. */
export function backgroundPhotoBlur(key: string | null | undefined): number {
  return parseThemeKey(key).blurBackground ? BACKGROUND_PHOTO_BLUR_RADIUS : 0;
}

export function encodeThemeKey(
  base: string,
  sheet?: string,
  finish: HeroFinish = DEFAULT_HERO_FINISH,
  shape: CardShape = DEFAULT_CARD_SHAPE,
  pageStyle: PageStyleKey = DEFAULT_PAGE_STYLE,
  policyLook: PolicyPictureLook = DEFAULT_POLICY_PICTURE_LOOK,
  /** Branding → Custom's picks, written only while the page style is Custom. */
  custom: CustomChoices = DEFAULT_CUSTOM_CHOICES,
  /** Branding → Name's monogram letters, written only while the page style is Monogram. */
  monogram = '',
  /** The style's own on/off extra (STYLE_EXTRA_PART), written only on the styles that have one. */
  styleExtra = false,
  /** Branding → Colours' moving background. Written as an eighth part, after
   *  the seventh (left empty when nothing else uses it), so a build from
   *  before it reads every other part exactly as before and stays still. */
  motion: HeroMotion = DEFAULT_HERO_MOTION,
  /** Branding → Name's lettering for the name (AA, Ab, aa). Written as a
   *  ninth part, after every other, so an older build reads the rest exactly
   *  as before and keeps the style's own lettering. Null writes nothing. */
  nameCase: NameCase | null = null,
  /** Branding → Layout's selfie sign-off at the foot of the page, on any
   *  style. Written as a tenth part (the ninth left empty when there's no
   *  lettering), so an older build reads every other part as before. */
  selfies = false,
  /** Branding → Layout's page intro (constants/pageMotion). Written as an
   *  eleventh part, the ninth and tenth left empty when unused, so an older
   *  build reads every other part as before and opens the page still. */
  intro: PageIntro = DEFAULT_PAGE_INTRO,
  /** Branding → Layout's rest-of-the-page reveal, a twelfth part after the intro. */
  reveal: PageReveal = DEFAULT_PAGE_REVEAL,
  /** Branding → Your Photos: the style's top shows their photos (the default).
   *  Off writes a thirteenth part, after the intro and reveal, which an older
   *  build skips, so it reads every other part as before and shows the photos. */
  topPhotos = true,
  /** Branding → Background image: the photo behind the page is blurred. On
   *  writes a part after every other, which an older build skips, so it reads
   *  every other part as before and shows the photo sharp. */
  blurBackground = false,
): string {
  const moving = intro !== DEFAULT_PAGE_INTRO || reveal !== DEFAULT_PAGE_REVEAL || !topPhotos || blurBackground;
  if (motion !== DEFAULT_HERO_MOTION || nameCase || selfies || moving) {
    const seventh = pageStyle === 'custom'
      ? encodeCustomChoices(custom)
      : takesMonogramLetters(pageStyle)
        ? cleanMonogramLetters(monogram)
        : styleExtra ? STYLE_EXTRA_PART[pageStyle] ?? '' : '';
    const eight = `${base}|${sheet || SHEET_BG}|${finish}|${shape}|${pageStyle}|${policyLook}|${seventh}|${motion}`;
    if (moving) {
      const eleven = `${eight}|${nameCase ?? ''}|${selfies ? SELFIES_PART : ''}|${intro}`;
      const after = [!topPhotos && NO_TOP_PHOTOS_PART, blurBackground && BLUR_BACKGROUND_PART].filter((part): part is string => !!part);
      if (after.length > 0) return `${eleven}|${reveal}|${after.join('|')}`;
      return reveal !== DEFAULT_PAGE_REVEAL ? `${eleven}|${reveal}` : eleven;
    }
    if (selfies) return `${eight}|${nameCase ?? ''}|${SELFIES_PART}`;
    return nameCase ? `${eight}|${nameCase}` : eight;
  }
  if (pageStyle === 'custom') {
    return `${base}|${sheet || SHEET_BG}|${finish}|${shape}|${pageStyle}|${policyLook}|${encodeCustomChoices(custom)}`;
  }
  const letters = takesMonogramLetters(pageStyle) ? cleanMonogramLetters(monogram) : '';
  if (letters) return `${base}|${sheet || SHEET_BG}|${finish}|${shape}|${pageStyle}|${policyLook}|${letters}`;
  const extra = styleExtra ? STYLE_EXTRA_PART[pageStyle] : undefined;
  if (extra) return `${base}|${sheet || SHEET_BG}|${finish}|${shape}|${pageStyle}|${policyLook}|${extra}`;
  if (policyLook !== DEFAULT_POLICY_PICTURE_LOOK) {
    return `${base}|${sheet || SHEET_BG}|${finish}|${shape}|${pageStyle}|${policyLook}`;
  }
  if (pageStyle !== DEFAULT_PAGE_STYLE) return `${base}|${sheet || SHEET_BG}|${finish}|${shape}|${pageStyle}`;
  if (shape !== DEFAULT_CARD_SHAPE) return `${base}|${sheet || SHEET_BG}|${finish}|${shape}`;
  if (finish !== DEFAULT_HERO_FINISH) return `${base}|${sheet || SHEET_BG}|${finish}`;
  return sheet && sheet !== SHEET_BG ? `${base}|${sheet}` : base;
}

/** Split a stored profile_theme value into base key, sheet colour, hero finish,
 *  card shape, page style, policy pictures and Custom's picks. Anything unreadable falls back to the default for that part. */
export function parseThemeKey(key: string | null | undefined): {
  base: string | null;
  sheet: string;
  finish: HeroFinish;
  shape: CardShape;
  pageStyle: PageStyleKey;
  policyLook: PolicyPictureLook;
  custom: CustomChoices;
  /** Monogram's letters, '' when none were typed (or the style isn't Monogram). */
  monogram: string;
  /** The style's own on/off extra is on (STYLE_EXTRA_PART): Typeset's script titles. */
  styleExtra: boolean;
  /** The moving background behind the top, 'none' when it's still. */
  motion: HeroMotion;
  /** Branding → Name's lettering for the name; null keeps the style's own. */
  nameCase: NameCase | null;
  /** The selfie sign-off at the foot of the page is on. */
  selfies: boolean;
  /** The intro that plays when a client opens the page. */
  intro: PageIntro;
  /** How the rest of the page arrives as the client scrolls. */
  reveal: PageReveal;
  /** The style's top shows their photos; false when they turned them off. */
  topPhotos: boolean;
  /** The photo behind the page is blurred. */
  blurBackground: boolean;
} {
  if (!key) {
    return {
      base: null, sheet: SHEET_BG, finish: DEFAULT_HERO_FINISH, shape: DEFAULT_CARD_SHAPE,
      pageStyle: DEFAULT_PAGE_STYLE, policyLook: DEFAULT_POLICY_PICTURE_LOOK, custom: DEFAULT_CUSTOM_CHOICES,
      monogram: '', styleExtra: false, motion: DEFAULT_HERO_MOTION, nameCase: null, selfies: false,
      intro: DEFAULT_PAGE_INTRO, reveal: DEFAULT_PAGE_REVEAL, topPhotos: true, blurBackground: false,
    };
  }
  const parts = key.split('|');
  const [base, sheet, finish, shape, pageStyle, policyLook, custom, motion, nameCase, tenth] = parts;
  // The intro and reveal are written as parts 11 and 12, but read from any
  // part after the tenth, so a part slotted in ahead of them later can't
  // lose them.
  const later = parts.slice(10);
  const intro = later.find(isPageIntro);
  const reveal = later.find(isPageReveal);
  const validSheet = /^#[0-9a-fA-F]{6}$/.test(sheet ?? '') ? sheet! : SHEET_BG;
  const validPageStyle = isPageStyleKey(pageStyle) ? pageStyle : DEFAULT_PAGE_STYLE;
  return {
    base: base ?? null,
    sheet: validSheet,
    finish: isHeroFinish(finish) ? finish : DEFAULT_HERO_FINISH,
    shape: isCardShape(shape) ? shape : DEFAULT_CARD_SHAPE,
    pageStyle: isPageStyleKey(pageStyle) ? pageStyle : DEFAULT_PAGE_STYLE,
    policyLook: isPolicyPictureLook(policyLook) ? policyLook : DEFAULT_POLICY_PICTURE_LOOK,
    custom: parseCustomChoices(custom),
    // The seventh part is Custom's picks on Custom, the letters on Monogram,
    // and the style's own extra word (STYLE_EXTRA_PART) when it's switched on.
    monogram: takesMonogramLetters(validPageStyle) ? cleanMonogramLetters(custom) : '',
    styleExtra: !!STYLE_EXTRA_PART[validPageStyle] && custom === STYLE_EXTRA_PART[validPageStyle],
    motion: isHeroMotion(motion) ? motion : DEFAULT_HERO_MOTION,
    nameCase: isNameCase(nameCase) ? nameCase : null,
    // Outline had the sign-off as its seventh part on 2026-12-08, before it
    // went to every style; a page saved then still has it on.
    selfies: tenth === SELFIES_PART || (validPageStyle === 'outline' && custom === SELFIES_PART),
    intro: isPageIntro(intro) ? intro : DEFAULT_PAGE_INTRO,
    reveal: isPageReveal(reveal) ? reveal : DEFAULT_PAGE_REVEAL,
    topPhotos: !later.includes(NO_TOP_PHOTOS_PART),
    blurBackground: later.includes(BLUR_BACKGROUND_PART),
  };
}

/** Resolve a stored theme key (preset or custom-encoded, with optional sheet
 *  suffix) to concrete tokens. Unknown/missing keys fall back to 'app'. */
export function resolveProviderTheme(key: string | null | undefined): ProviderThemeTokens {
  const { base, sheet } = parseThemeKey(key);
  const custom = decodeCustomTheme(base);
  if (custom) return buildThemeTokens(custom.backdrop, custom.card, custom.accent, sheet);
  // By name, not position: the collections are listed ahead of the default.
  const preset = PROVIDER_THEMES.find(t => t.key === base)
    ?? PROVIDER_THEMES.find(t => t.key === DEFAULT_PROVIDER_THEME)!;
  const d = preset.tokens;
  return sheet === SHEET_BG ? d : buildThemeTokens(d.hero, d.card, d.accent, sheet, d.gradient);
}

/** The hero gradient and accent a theme key puts on the profile — the same
 *  pair a Branding save writes for it. Sign-up, the booking-link import and
 *  the profile loader start from this, so a provider who never opens Branding
 *  shows clients exactly the colours Branding shows them, rather than a
 *  placeholder gradient that nobody chose. */
export function themeBrandingColours(key: string | null | undefined): {
  gradient: [string, string];
  accentColor: string;
} {
  const tokens = resolveProviderTheme(key);
  return { gradient: [...tokens.gradient], accentColor: tokens.accent };
}

// ── Display names ───────────────────────────────────────────────────────────
// Theme and sheet keys are what's stored; `name` above is the English label.
// Pickers show names through themeDisplayName / sheetDisplayName so they
// follow the app language. Descriptions are never shown, so stay English.
const THEME_NAME_KEYS: Readonly<Record<string, TranslationKey>> = {
  "app": 'providerProfile.theme.app',
  "blush": 'providerProfile.theme.blush',
  "grey": 'providerProfile.theme.grey',
  "charcoal": 'providerProfile.theme.charcoal',
  "black": 'providerProfile.theme.black',
  "pinkolive": 'providerProfile.theme.pinkolive',
  "burgundyblue": 'providerProfile.theme.burgundyblue',
  "ocean": 'providerProfile.theme.ocean',
  "berry": 'providerProfile.theme.berry',
  "clay": 'providerProfile.theme.clay',
  "thyme": 'providerProfile.theme.thyme',
  "harbour": 'providerProfile.theme.harbour',
  "garnet": 'providerProfile.theme.garnet',
  "fig": 'providerProfile.theme.fig',
  "fern": 'providerProfile.theme.fern',
  "greypink": 'providerProfile.theme.greypink',
};
const SHEET_NAME_KEYS: Readonly<Record<string, TranslationKey>> = {
  "beige": 'providerProfile.sheet.beige',
  "blush": 'providerProfile.sheet.blush',
  "ivory": 'providerProfile.sheet.ivory',
  "mist": 'providerProfile.sheet.mist',
  "sagemist": 'providerProfile.sheet.sagemist',
};
export function themeDisplayName(key: string, fallback: string, translate: (key: TranslationKey) => string): string {
  const k = THEME_NAME_KEYS[key];
  return k ? translate(k) : fallback;
}
export function sheetDisplayName(key: string, fallback: string, translate: (key: TranslationKey) => string): string {
  const k = SHEET_NAME_KEYS[key];
  return k ? translate(k) : fallback;
}
