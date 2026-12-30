/**
 * Branding → Get ideas: every page style (template) shown several ways, each
 * way changing one thing from how the style comes (owner, 2026-12-30: "Glaze
 * could have the cut-outs or not, the order of sections can be different, or
 * the font or background"). Seeing one template dressed up differently shows
 * a provider who doesn't design how much is theirs to change.
 *
 * Every variation is worked out here from the style itself, so a new style
 * gets its variations without anyone writing them. A cut-out variation needs
 * a sample cut-out photo CERVICED has the rights to; there isn't one yet.
 */
import { PAGE_STYLES, type PageStyle, type PageStyleKey, type StyleColourPick, type StyleColours } from '../../../constants/pageStyles';
import { DEFAULT_PROVIDER_FONT, PROVIDER_FONTS } from '../../../constants/providerFonts';
import { DEFAULT_HERO_MOTION, HERO_MOTIONS, encodeCustomTheme, encodeThemeKey, isDarkColor, type HeroMotion } from '../../../constants/providerThemes';
import type { NameCase } from '../../../constants/nameCase';
import { motionShowsOnStyle } from '../ProfileHeroBackdrop';
import { styleBlockOrder, type PageBlockKey } from '../page/sectionOrder';
import { LOOKBOOK_BACKGROUNDS, type LookbookBackground } from './lookbookBackgrounds';

/** Everything "Use this look" takes: never their photos, words or services. */
export interface LookbookLook {
  pageStyle: PageStyleKey;
  colours: StyleColours;
  /** The name font; DEFAULT_PROVIDER_FONT keeps the style's own lettering. */
  brandFont: string;
  nameCase: NameCase | null;
  motion: HeroMotion;
  /** Null follows the style's own order. */
  sectionOrder: readonly PageBlockKey[] | null;
  /** A photo behind the page, or null for the colours alone. */
  background: LookbookBackground | null;
}

export type LookbookChange = 'asItComes' | 'colours' | 'background' | 'font' | 'sections' | 'motion';

export interface LookbookVariation {
  id: string;
  change: LookbookChange;
  /** What's different from how the style comes, in a few words. */
  label: string;
  look: LookbookLook;
}

/** Colour sets for the styles without colours of their own, and for each
 *  style's "different colours" way. Dark backdrops and pale ones both, so
 *  every style can be shown in the opposite of how it comes. */
export const LOOKBOOK_PALETTES: ReadonlyArray<{ name: string; colours: StyleColours }> = [
  { name: 'Blush', colours: { backdrop: '#F2D4DE', card: '#FDF5F7', accent: '#C4577D', sheet: '#F8ECF0' } },
  { name: 'Black and gold', colours: { backdrop: '#0E0D0C', card: '#FAF7F2', accent: '#A8834F', sheet: '#F3ECE2' } },
  { name: 'Sage', colours: { backdrop: '#C9D6C3', card: '#F7F9F5', accent: '#55704F', sheet: '#EEF3EC' } },
  { name: 'Cocoa', colours: { backdrop: '#4A2C20', card: '#FFF9F4', accent: '#8A5A44', sheet: '#F3ECE2' } },
  { name: 'Butter', colours: { backdrop: '#F6E7B4', card: '#FFFDF5', accent: '#9A6E1C', sheet: '#FBF6E7' } },
  { name: 'Wine', colours: { backdrop: '#5A1F2C', card: '#FBF6F4', accent: '#9C3B50', sheet: '#F7EFE9' } },
  { name: 'Milk and chrome', colours: { backdrop: '#E6E6E9', card: '#FFFFFF', accent: '#5F616B', sheet: '#FFFFFF' } },
  { name: 'Midnight', colours: { backdrop: '#141A2E', card: '#F6F6F9', accent: '#4A5BA8', sheet: '#EEF1F4' } },
];

/** Name fonts to show a style with, each with the lettering that suits it. */
const LOOKBOOK_FONTS: ReadonlyArray<{ key: string; nameCase: NameCase | null }> = [
  { key: 'great-vibes', nameCase: null },
  { key: 'bodoni-moda', nameCase: 'upper' },
  { key: 'syne', nameCase: 'lower' },
  { key: 'italiana', nameCase: 'upper' },
  { key: 'pinyon-script', nameCase: null },
  { key: 'bebas-neue', nameCase: 'upper' },
  { key: 'cormorant-italic', nameCase: null },
  { key: 'archivo', nameCase: 'upper' },
  { key: 'parisienne', nameCase: null },
  { key: 'tenor-sans', nameCase: 'upper' },
];

/** Moving backgrounds to show a style with. */
const LOOKBOOK_MOTIONS: readonly HeroMotion[] = ['sparkle', 'bokeh', 'butterfly', 'bubbles', 'lava'];

/** Every template the lookbook shows: each page style but Make your own. */
export const LOOKBOOK_TEMPLATES: readonly PageStyle[] = PAGE_STYLES.filter(s => s.key !== 'custom');

function fontName(key: string): string {
  return PROVIDER_FONTS.find(f => f.key === key)?.name ?? key;
}

function motionName(key: HeroMotion): string {
  return HERO_MOTIONS.find(m => m.key === key)?.name ?? key;
}

/** The colours a style comes in: its own, or a palette picked by its place in the list. */
export function comesInColours(style: PageStyle, index: number): StyleColours {
  return style.ownColours ?? LOOKBOOK_PALETTES[index % LOOKBOOK_PALETTES.length]!.colours;
}

/** The style one way after another: how it comes, then a way for each thing
 *  a provider can change, each changing only that. */
export function styleVariations(style: PageStyle): LookbookVariation[] {
  const index = Math.max(0, LOOKBOOK_TEMPLATES.findIndex(s => s.key === style.key));
  const base: LookbookLook = {
    pageStyle: style.key,
    colours: comesInColours(style, index),
    brandFont: DEFAULT_PROVIDER_FONT,
    nameCase: null,
    motion: DEFAULT_HERO_MOTION,
    sectionOrder: null,
    background: null,
  };
  const ways: LookbookVariation[] = [
    { id: `${style.key}:asItComes`, change: 'asItComes', label: 'As it comes', look: base },
  ];

  // Colours: the opposite of how it comes, dark for pale and pale for dark.
  const comesDark = isDarkColor(base.colours.backdrop);
  const opposite = LOOKBOOK_PALETTES.filter(p => isDarkColor(p.colours.backdrop) !== comesDark);
  const palette = opposite[index % opposite.length];
  if (palette) {
    ways.push({ id: `${style.key}:colours`, change: 'colours', label: `${palette.name} colours`, look: { ...base, colours: palette.colours } });
  }

  // A photo behind the page in place of the colours.
  const photo = LOOKBOOK_BACKGROUNDS[index % LOOKBOOK_BACKGROUNDS.length];
  if (photo) {
    ways.push({ id: `${style.key}:background`, change: 'background', label: `${photo.name} photo behind`, look: { ...base, background: photo } });
  }

  // The name in another font.
  const font = LOOKBOOK_FONTS[index % LOOKBOOK_FONTS.length]!;
  ways.push({ id: `${style.key}:font`, change: 'font', label: `Name in ${fontName(font.key)}`, look: { ...base, brandFont: font.key, nameCase: font.nameCase } });

  // The sections in another order: their work first, or the menu first when
  // the style already opens with their work.
  const own = styleBlockOrder(style);
  const lead: PageBlockKey = own[0] === 'photos' ? 'services' : 'photos';
  const order = [lead, ...own.filter(k => k !== lead)];
  ways.push({
    id: `${style.key}:sections`,
    change: 'sections',
    label: lead === 'photos' ? 'Your work first' : 'Services first',
    look: { ...base, sectionOrder: order },
  });

  // Something moving behind the top, where the style shows it.
  const motion = LOOKBOOK_MOTIONS[index % LOOKBOOK_MOTIONS.length]!;
  if (motionShowsOnStyle(motion, style)) {
    ways.push({ id: `${style.key}:motion`, change: 'motion', label: `${motionName(motion)} moving behind`, look: { ...base, motion } });
  }
  return ways;
}

/** The profile_theme a look's page is drawn with. */
export function lookThemeKey(look: LookbookLook): string {
  const c = look.colours;
  return encodeThemeKey(
    encodeCustomTheme(c.backdrop, c.card, c.accent),
    c.sheet,
    undefined,
    undefined,
    look.pageStyle,
    undefined,
    undefined,
    undefined,
    undefined,
    look.motion,
    look.nameCase,
  );
}

/** Branding's colour picks for a look's colours. */
export function lookColourPick(look: LookbookLook): StyleColourPick {
  const c = look.colours;
  return { themeChoice: 'custom', customBackdrop: c.backdrop, customCard: c.card, customAccent: c.accent, sheetColor: c.sheet };
}

/** True when the provider made their own colours (Make your own, not just the
 *  current style's own set left as it was). "Use this look" asks before
 *  replacing those, the same rule as switching style (coloursOnStyleSwitch). */
export function madeOwnColours(pick: StyleColourPick, current: PageStyle): boolean {
  if (pick.themeChoice !== 'custom') return false;
  const own = current.ownColours;
  if (!own) return true;
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  return !(same(pick.customBackdrop, own.backdrop) && same(pick.customCard, own.card)
    && same(pick.customAccent, own.accent) && same(pick.sheetColor, own.sheet));
}
