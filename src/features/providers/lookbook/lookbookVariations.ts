/**
 * Branding → Get ideas: every page style (template) shown as a few whole,
 * designed looks (owner, 2026-12-30: the first cut, one change per swipe
 * from the same short lists, was "basic ... reusing the same ideas"). Each
 * look sets the colours, the name's font and lettering, what moves behind the
 * top, a photo behind the page, the order of the sections and the photos
 * together, so a swipe shows a page someone designed rather than a setting
 * flipped.
 *
 * The looks are worked out here from the style itself, so a new style gets
 * its own without anyone writing them, and neighbouring styles are given
 * different looks so the lookbook doesn't repeat itself style after style.
 */
import { PAGE_STYLES, type PageStyle, type PageStyleKey, type StyleColourPick, type StyleColours } from '../../../constants/pageStyles';
import { DEFAULT_PROVIDER_FONT, PROVIDER_FONTS } from '../../../constants/providerFonts';
import { DEFAULT_HERO_MOTION, HERO_MOTIONS, encodeCustomTheme, encodeThemeKey, type HeroMotion } from '../../../constants/providerThemes';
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

export interface LookbookVariation {
  id: string;
  /** True for the style as it comes, before any look. */
  asItComes: boolean;
  /** The look's name ("Black tie"), or "As it comes". */
  label: string;
  /** What the look is made of, in a few words ("Black and gold · Bodoni Moda · sparkle"). */
  detail: string;
  look: LookbookLook;
  /** The example's photos for the page's top, work and menu. Shown only: a
   *  provider's own photos are never replaced by taking a look. */
  photos: readonly LookbookBackground[];
}

const bg = (key: string): LookbookBackground => {
  const found = LOOKBOOK_BACKGROUNDS.find(b => b.key === key);
  if (!found) throw new Error(`No lookbook background "${key}"`);
  return found;
};

/** One designed look: everything set together, to suit one feeling. */
interface LookRecipe {
  key: string;
  name: string;
  colourName: string;
  colours: StyleColours;
  font: string;
  nameCase: NameCase | null;
  motion: HeroMotion;
  /** The photo behind the page, when the look has one: always one of its
   *  own tone (pinks behind pinks, neutrals behind pale greys and creams,
   *  darks behind darks), so it adds to the colours rather than fighting
   *  them (owner, 2026-12-30). Null where no photo suits the colours. */
  background: string | null;
  /** The section the page opens with. */
  lead: PageBlockKey;
  /** The example photos, top first. */
  photos: readonly string[];
}

/** The looks, each one different in every part from the one beside it. */
export const LOOK_RECIPES: readonly LookRecipe[] = [
  { key: 'black-tie', name: 'Black tie', colourName: 'Black and gold',
    colours: { backdrop: '#0E0D0C', card: '#FAF7F2', accent: '#A8834F', sheet: '#F3ECE2' },
    font: 'bodoni-moda', nameCase: 'upper', motion: 'sparkle', background: 'olive-wave', lead: 'photos',
    photos: ['foil', 'silk', 'brushed-steel', 'stone-steps'] },
  { key: 'first-blush', name: 'First blush', colourName: 'Blush',
    colours: { backdrop: '#F2D4DE', card: '#FDF5F7', accent: '#C4577D', sheet: '#F8ECF0' },
    font: 'great-vibes', nameCase: null, motion: 'butterfly', background: 'rose-quartz', lead: 'about',
    photos: ['rose-quartz', 'blossom', 'orchid', 'silk'] },
  { key: 'clean-slate', name: 'Clean slate', colourName: 'Milk and chrome',
    colours: { backdrop: '#E6E6E9', card: '#FFFFFF', accent: '#5F616B', sheet: '#FFFFFF' },
    font: 'tenor-sans', nameCase: 'upper', motion: 'none', background: 'foil', lead: 'services',
    photos: ['silk', 'white-cliffs', 'foil', 'brushed-steel'] },
  { key: 'garden-party', name: 'Garden party', colourName: 'Sage',
    colours: { backdrop: '#C9D6C3', card: '#F7F9F5', accent: '#55704F', sheet: '#EEF3EC' },
    font: 'parisienne', nameCase: null, motion: 'bee', background: null, lead: 'photos',
    photos: ['olive-wave', 'blossom', 'spotted-lily', 'stone-steps'] },
  { key: 'after-hours', name: 'After hours', colourName: 'Midnight',
    colours: { backdrop: '#141A2E', card: '#F6F6F9', accent: '#4A5BA8', sheet: '#EEF1F4' },
    font: 'limelight', nameCase: 'upper', motion: 'bokeh', background: 'spotted-lily', lead: 'reviews',
    photos: ['cliff-at-dusk', 'foil', 'orchid', 'brushed-steel'] },
  { key: 'cherry-cola', name: 'Cherry cola', colourName: 'Wine',
    colours: { backdrop: '#5A1F2C', card: '#FBF6F4', accent: '#9C3B50', sheet: '#F7EFE9' },
    font: 'playfair-display', nameCase: 'normal', motion: 'lava', background: null, lead: 'services',
    photos: ['berry-cream', 'orchid', 'silk', 'rose-quartz'] },
  { key: 'butter', name: 'Butter', colourName: 'Butter',
    colours: { backdrop: '#F6E7B4', card: '#FFFDF5', accent: '#9A6E1C', sheet: '#FBF6E7' },
    font: 'fraunces-soft', nameCase: 'lower', motion: 'bubbles', background: 'blossom', lead: 'photos',
    photos: ['blossom', 'stone-steps', 'white-cliffs', 'silk'] },
  { key: 'cocoa-butter', name: 'Cocoa butter', colourName: 'Cocoa',
    colours: { backdrop: '#4A2C20', card: '#FFF9F4', accent: '#8A5A44', sheet: '#F3ECE2' },
    font: 'cormorant-italic', nameCase: null, motion: 'flow', background: 'cliff-at-dusk', lead: 'about',
    photos: ['stone-steps', 'silk', 'olive-wave', 'berry-cream'] },
  { key: 'chrome-heart', name: 'Chrome heart', colourName: 'Lilac and chrome',
    colours: { backdrop: '#CFC8E6', card: '#FAF9FD', accent: '#6C5FA8', sheet: '#F1EEF9' },
    font: 'bruno-ace-sc', nameCase: 'upper', motion: 'sparkle', background: 'silk', lead: 'services',
    photos: ['foil', 'brushed-steel', 'orchid', 'rose-quartz'] },
  { key: 'seaside', name: 'Seaside', colourName: 'Sea glass',
    colours: { backdrop: '#CFE3E0', card: '#FAFDFC', accent: '#3E7A73', sheet: '#EDF5F3' },
    font: 'josefin-sans', nameCase: 'lower', motion: 'bird', background: 'white-cliffs', lead: 'photos',
    photos: ['white-cliffs', 'cliff-at-dusk', 'stone-steps', 'olive-wave'] },
  { key: 'red-carpet', name: 'Red carpet', colourName: 'Tomato and cream',
    colours: { backdrop: '#B8322A', card: '#FFF8F1', accent: '#B8322A', sheet: '#FBEFE6' },
    font: 'bebas-neue', nameCase: 'upper', motion: 'none', background: null, lead: 'reviews',
    photos: ['berry-cream', 'foil', 'orchid', 'spotted-lily'] },
  { key: 'sweet-tooth', name: 'Sweet tooth', colourName: 'Sorbet',
    colours: { backdrop: '#FBD3C4', card: '#FFF9F6', accent: '#E0607E', sheet: '#FDEDE6' },
    font: 'cherry-bomb-one', nameCase: 'lower', motion: 'puff', background: 'orchid', lead: 'services',
    photos: ['blossom', 'rose-quartz', 'berry-cream', 'spotted-lily'] },
  { key: 'pointe', name: 'Pointe', colourName: 'Ballet pink',
    colours: { backdrop: '#EBD9D3', card: '#FFFBFA', accent: '#9E6B6E', sheet: '#F7EEEB' },
    font: 'ballet', nameCase: null, motion: 'butterfly', background: 'berry-cream', lead: 'about',
    photos: ['silk', 'blossom', 'white-cliffs', 'rose-quartz'] },
  { key: 'gallery', name: 'Gallery', colourName: 'Ink and stone',
    colours: { backdrop: '#D8D2C8', card: '#FBFAF7', accent: '#1F1E1C', sheet: '#F2EFEA' },
    font: 'kalnia', nameCase: 'upper', motion: 'none', background: 'stone-steps', lead: 'photos',
    photos: ['stone-steps', 'brushed-steel', 'white-cliffs', 'olive-wave'] },
  { key: 'orchid-house', name: 'Orchid house', colourName: 'Plum',
    colours: { backdrop: '#3B1F3A', card: '#FBF6FA', accent: '#A0528F', sheet: '#F4EAF1' },
    font: 'mea-culpa', nameCase: null, motion: 'sparkle', background: 'spotted-lily', lead: 'photos',
    photos: ['orchid', 'spotted-lily', 'berry-cream', 'cliff-at-dusk'] },
  { key: 'studio', name: 'Studio', colourName: 'Steel',
    colours: { backdrop: '#2B2D31', card: '#F5F5F6', accent: '#8C9099', sheet: '#ECEDEF' },
    font: 'syne', nameCase: 'lower', motion: 'flow', background: 'brushed-steel', lead: 'services',
    photos: ['brushed-steel', 'foil', 'stone-steps', 'cliff-at-dusk'] },
];

/** How many designed looks each style is shown in, after how it comes. */
export const LOOKS_PER_STYLE = 5;

/** The colours for the styles without colours of their own. */
export const LOOKBOOK_PALETTES: ReadonlyArray<{ name: string; colours: StyleColours }> =
  LOOK_RECIPES.map(r => ({ name: r.colourName, colours: r.colours }));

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

/** The example photos a style shows as it comes. */
function comesInPhotos(index: number): LookbookBackground[] {
  const n = LOOKBOOK_BACKGROUNDS.length;
  return [0, 1, 2, 3].map(k => LOOKBOOK_BACKGROUNDS[(index + k * 3) % n]!);
}

/** The looks a style is shown in: a different run of them for each style
 *  (stepping by a number that shares nothing with the count, so one style
 *  never gets the same look twice and the next style starts somewhere else). */
export function looksForStyle(index: number): LookRecipe[] {
  const n = LOOK_RECIPES.length;
  return Array.from({ length: Math.min(LOOKS_PER_STYLE, n) }, (_, k) => LOOK_RECIPES[(index * 7 + k * 3) % n]!);
}

/** Whether a photo behind the page actually shows on a style. Bare pages lay
 *  an 86% wash of their colour over it (Serenade alone keeps it clear),
 *  Haze blurs the top photo instead, curtain and satin pages hang their own
 *  cloth over it, and some tops paint a wall over the whole backdrop. On
 *  those the photo adds nothing, so the look shows its moving background
 *  instead (owner, 2026-12-30: "choose ones that add something to it").
 *  Exported for the test. */
export function photoShowsOnStyle(style: PageStyle): boolean {
  if (style.barePage && style.key !== 'serenade') return false;
  return !style.hazePage && !style.curtainPage && !style.satinPage && !style.topHidesMotion;
}

/** The style's own order, opening with the given section. */
function orderLeadingWith(style: PageStyle, lead: PageBlockKey): readonly PageBlockKey[] | null {
  const own = styleBlockOrder(style);
  if (own[0] === lead || !own.includes(lead)) return null;
  return [lead, ...own.filter(k => k !== lead)];
}

const LEAD_WORDS: Partial<Record<PageBlockKey, string>> = {
  photos: 'work first',
  services: 'menu first',
  about: 'about first',
  reviews: 'reviews first',
};

/** The style as it comes, then each of its designed looks. */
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
  const ways: LookbookVariation[] = [{
    id: `${style.key}:asItComes`,
    asItComes: true,
    label: 'As it comes',
    detail: `${style.name} with nothing changed`,
    look: base,
    photos: comesInPhotos(index),
  }];

  for (const recipe of looksForStyle(index)) {
    // A photo behind the page where it shows; otherwise the moving
    // background, which the page doesn't draw over a photo at all.
    const background = recipe.background && photoShowsOnStyle(style) ? bg(recipe.background) : null;
    const motion = !background && motionShowsOnStyle(recipe.motion, style) ? recipe.motion : 'none';
    const sectionOrder = orderLeadingWith(style, recipe.lead);
    const parts = [recipe.colourName, fontName(recipe.font)];
    if (background) parts.push(`${background.name.toLowerCase()} behind`);
    if (motion !== 'none') parts.push(motionName(motion).toLowerCase());
    if (sectionOrder) parts.push(LEAD_WORDS[recipe.lead] ?? '');
    ways.push({
      id: `${style.key}:${recipe.key}`,
      asItComes: false,
      label: recipe.name,
      detail: parts.filter(Boolean).join(' · '),
      look: {
        pageStyle: style.key,
        colours: recipe.colours,
        brandFont: recipe.font,
        nameCase: recipe.nameCase,
        motion,
        sectionOrder,
        background,
      },
      photos: recipe.photos.map(bg),
    });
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
