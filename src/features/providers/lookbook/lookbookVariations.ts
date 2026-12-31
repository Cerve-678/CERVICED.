/**
 * Branding → Get ideas: every page style (template) shown as a few whole,
 * designed looks (owner, 2026-12-30: the first cut, one change per swipe
 * from the same short lists, was "basic ... reusing the same ideas"). Each
 * look sets the colours, the name's font and lettering, what moves behind the
 * top, a photo behind the page and the order of the sections together, so a swipe shows a page someone designed rather than a setting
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
  /** Picks the example's close-ups (closeUpsFor), different for every way
   *  of every style, so no two pages side by side open on the same photo. */
  photoSeed: number;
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
  /** Colour sets that suit the look, each with the photo behind it. Each
   *  style takes a different one, so a look isn't the same colours on every
   *  style it's shown on (owner, 2026-12-31: "after hours blue is used
   *  constantly and the brown as well"). */
  sets: readonly LookColourSet[];
  /** Name fonts that suit the look. Each style takes a different one, so the
   *  same look on two styles has two fonts (owner, 2026-12-31: "a lot use
   *  the same fonts"). */
  fonts: readonly string[];
  nameCase: NameCase | null;
  motion: HeroMotion;
  /** The section the page opens with. */
  lead: PageBlockKey;
}

/** One colour set of a look. */
interface LookColourSet {
  name: string;
  colours: StyleColours;
  /** The photo behind the page: always one of the set's own tone (pinks
   *  behind pinks, neutrals behind pale greys and creams, darks behind
   *  darks), so it adds to the colours rather than fighting them (owner,
   *  2026-12-30). Null where no photo suits them. */
  background: string | null;
}

/** The looks, each one different in every part from the one beside it. */
export const LOOK_RECIPES: readonly LookRecipe[] = [
  { key: 'black-tie', name: 'Black tie',
    sets: [
      { name: 'Black and gold', colours: { backdrop: '#0E0D0C', card: '#FAF7F2', accent: '#A8834F', sheet: '#F3ECE2' }, background: 'spotted-lily' },
      { name: 'Ivory and gold', colours: { backdrop: '#F4EEE2', card: '#FFFDF8', accent: '#A8834F', sheet: '#F8F3EA' }, background: 'foil' },
      { name: 'Black and silver', colours: { backdrop: '#111214', card: '#F7F7F8', accent: '#8C8F96', sheet: '#EEEFF1' }, background: null },
    ],
    fonts: ['bodoni-moda', 'italiana', 'kalnia', 'playfair-display', 'poiret-one'], nameCase: 'upper', motion: 'sparkle', lead: 'photos' },
  { key: 'first-blush', name: 'First blush',
    sets: [
      { name: 'Blush', colours: { backdrop: '#F2D4DE', card: '#FDF5F7', accent: '#C4577D', sheet: '#F8ECF0' }, background: 'rose-quartz' },
      { name: 'Peony', colours: { backdrop: '#F7C6D4', card: '#FFF6F9', accent: '#D0466F', sheet: '#FBE7EE' }, background: 'orchid' },
      { name: 'Petal and cream', colours: { backdrop: '#F6E6E1', card: '#FFFBF9', accent: '#B86A78', sheet: '#FAF1EE' }, background: 'silk' },
    ],
    fonts: ['great-vibes', 'allura', 'parisienne', 'lavishly-yours', 'dancing-script'], nameCase: null, motion: 'butterfly', lead: 'about' },
  { key: 'clean-slate', name: 'Clean slate',
    sets: [
      { name: 'Milk and chrome', colours: { backdrop: '#E6E6E9', card: '#FFFFFF', accent: '#5F616B', sheet: '#FFFFFF' }, background: 'foil' },
      { name: 'Bone', colours: { backdrop: '#ECE7DF', card: '#FFFFFF', accent: '#6E675C', sheet: '#FAF8F4' }, background: 'blossom' },
      { name: 'Cloud blue', colours: { backdrop: '#DDE5EE', card: '#FFFFFF', accent: '#4F6A86', sheet: '#F5F8FB' }, background: 'foil' },
    ],
    fonts: ['tenor-sans', 'josefin-sans', 'archivo', 'bricolage', 'syne'], nameCase: 'upper', motion: 'none', lead: 'services' },
  { key: 'garden-party', name: 'Garden party',
    sets: [
      { name: 'Sage', colours: { backdrop: '#C9D6C3', card: '#F7F9F5', accent: '#55704F', sheet: '#EEF3EC' }, background: null },
      { name: 'Pistachio', colours: { backdrop: '#DCE8C8', card: '#FAFCF5', accent: '#6B8A3A', sheet: '#F1F6E8' }, background: 'white-cliffs' },
      { name: 'Lavender field', colours: { backdrop: '#DCD6EA', card: '#FBFAFD', accent: '#6E5F99', sheet: '#F2EFF8' }, background: 'blossom' },
    ],
    fonts: ['parisienne', 'sacramento', 'cormorant-italic', 'hurricane', 'pinyon-script'], nameCase: null, motion: 'bee', lead: 'photos' },
  { key: 'after-hours', name: 'After hours',
    sets: [
      { name: 'Midnight', colours: { backdrop: '#141A2E', card: '#F6F6F9', accent: '#4A5BA8', sheet: '#EEF1F4' }, background: 'spotted-lily' },
      { name: 'Deep teal', colours: { backdrop: '#0F2A2B', card: '#F4F8F7', accent: '#3B8C86', sheet: '#EAF2F1' }, background: null },
      { name: 'Aubergine', colours: { backdrop: '#2B1A33', card: '#F9F5FA', accent: '#9A5CB0', sheet: '#F1EAF4' }, background: 'spotted-lily' },
    ],
    fonts: ['limelight', 'poiret-one', 'moirai-one', 'codystar', 'bruno-ace-sc'], nameCase: 'upper', motion: 'bokeh', lead: 'reviews' },
  { key: 'cherry-cola', name: 'Cherry cola',
    sets: [
      { name: 'Wine', colours: { backdrop: '#5A1F2C', card: '#FBF6F4', accent: '#9C3B50', sheet: '#F7EFE9' }, background: null },
      { name: 'Cherry and cream', colours: { backdrop: '#F3D9DA', card: '#FFF9F8', accent: '#A1283A', sheet: '#FAEDEE' }, background: 'berry-cream' },
      { name: 'Black cherry', colours: { backdrop: '#2A0E14', card: '#FBF5F6', accent: '#B0344E', sheet: '#F4E9EB' }, background: null },
    ],
    fonts: ['playfair-display', 'fraunces-soft', 'shrikhand', 'lobster', 'cormorant'], nameCase: 'normal', motion: 'lava', lead: 'services' },
  { key: 'butter', name: 'Butter',
    sets: [
      { name: 'Butter', colours: { backdrop: '#F6E7B4', card: '#FFFDF5', accent: '#9A6E1C', sheet: '#FBF6E7' }, background: 'blossom' },
      { name: 'Lemon sorbet', colours: { backdrop: '#F4F1B8', card: '#FFFFF5', accent: '#8A8420', sheet: '#FAF9E6' }, background: 'white-cliffs' },
      { name: 'Apricot', colours: { backdrop: '#F8D9B8', card: '#FFFAF4', accent: '#B5652A', sheet: '#FCEEE0' }, background: 'blossom' },
    ],
    fonts: ['fraunces-soft', 'comfortaa', 'pacifico', 'sour-gummy', 'varela-round'], nameCase: 'lower', motion: 'bubbles', lead: 'photos' },
  { key: 'cocoa-butter', name: 'Cocoa butter',
    sets: [
      { name: 'Cocoa', colours: { backdrop: '#4A2C20', card: '#FFF9F4', accent: '#8A5A44', sheet: '#F3ECE2' }, background: 'cliff-at-dusk' },
      { name: 'Latte', colours: { backdrop: '#E9DCCD', card: '#FFFCF8', accent: '#8A6A4F', sheet: '#F6F0E8' }, background: 'stone-steps' },
      { name: 'Toffee', colours: { backdrop: '#C99A6E', card: '#FFF8F1', accent: '#7A4A26', sheet: '#F5EADF' }, background: null },
    ],
    fonts: ['cormorant-italic', 'cormorant', 'kalnia', 'splash', 'mea-culpa'], nameCase: null, motion: 'flow', lead: 'about' },
  { key: 'chrome-heart', name: 'Chrome heart',
    sets: [
      { name: 'Lilac and chrome', colours: { backdrop: '#CFC8E6', card: '#FAF9FD', accent: '#6C5FA8', sheet: '#F1EEF9' }, background: 'silk' },
      { name: 'Ice', colours: { backdrop: '#D6E6EC', card: '#FCFEFF', accent: '#4D7F93', sheet: '#EEF6F9' }, background: 'foil' },
      { name: 'Pearl pink', colours: { backdrop: '#EDDDE3', card: '#FFFBFC', accent: '#A25A78', sheet: '#F8EEF2' }, background: 'silk' },
    ],
    fonts: ['bruno-ace-sc', 'codystar', 'righteous', 'moirai-one', 'syne'], nameCase: 'upper', motion: 'sparkle', lead: 'services' },
  { key: 'seaside', name: 'Seaside',
    sets: [
      { name: 'Sea glass', colours: { backdrop: '#CFE3E0', card: '#FAFDFC', accent: '#3E7A73', sheet: '#EDF5F3' }, background: 'white-cliffs' },
      { name: 'Sand', colours: { backdrop: '#EEE3CF', card: '#FFFCF6', accent: '#9A7A45', sheet: '#F8F2E6' }, background: 'stone-steps' },
      { name: 'Coastal blue', colours: { backdrop: '#CFDDEB', card: '#FAFCFE', accent: '#3F6E9A', sheet: '#EEF3F9' }, background: 'white-cliffs' },
    ],
    fonts: ['josefin-sans', 'comfortaa', 'sniglet', 'baloo-2', 'tenor-sans'], nameCase: 'lower', motion: 'bird', lead: 'photos' },
  { key: 'red-carpet', name: 'Red carpet',
    sets: [
      { name: 'Tomato and cream', colours: { backdrop: '#B8322A', card: '#FFF8F1', accent: '#B8322A', sheet: '#FBEFE6' }, background: null },
      { name: 'Red and pink', colours: { backdrop: '#F6C9CF', card: '#FFF6F7', accent: '#C8102E', sheet: '#FBE6EA' }, background: null },
      { name: 'Scarlet and black', colours: { backdrop: '#141012', card: '#FFF7F5', accent: '#D2232A', sheet: '#F5E9E7' }, background: null },
    ],
    fonts: ['bebas-neue', 'gajraj-one', 'climate-crisis', 'bungee', 'asset'], nameCase: 'upper', motion: 'none', lead: 'reviews' },
  { key: 'sweet-tooth', name: 'Sweet tooth',
    sets: [
      { name: 'Sorbet', colours: { backdrop: '#FBD3C4', card: '#FFF9F6', accent: '#E0607E', sheet: '#FDEDE6' }, background: 'orchid' },
      { name: 'Bubblegum', colours: { backdrop: '#F9C6E0', card: '#FFF5FA', accent: '#D4458F', sheet: '#FDE9F3' }, background: 'berry-cream' },
      { name: 'Mint choc', colours: { backdrop: '#CDEBDD', card: '#FAFFFC', accent: '#3E8A66', sheet: '#EDF7F2' }, background: null },
    ],
    fonts: ['cherry-bomb-one', 'hachi-maru-pop', 'fredoka', 'sour-gummy', 'pacifico'], nameCase: 'lower', motion: 'puff', lead: 'services' },
  { key: 'pointe', name: 'Pointe',
    sets: [
      { name: 'Ballet pink', colours: { backdrop: '#EBD9D3', card: '#FFFBFA', accent: '#9E6B6E', sheet: '#F7EEEB' }, background: 'berry-cream' },
      { name: 'Tutu', colours: { backdrop: '#F3E1EA', card: '#FFFAFC', accent: '#B0708C', sheet: '#FAF0F5' }, background: 'silk' },
      { name: 'Satin cream', colours: { backdrop: '#F1E9DD', card: '#FFFDF9', accent: '#9C7B5B', sheet: '#F9F4EC' }, background: 'blossom' },
    ],
    fonts: ['ballet', 'pinyon-script', 'great-vibes', 'lavishly-yours', 'allura'], nameCase: null, motion: 'butterfly', lead: 'about' },
  { key: 'gallery', name: 'Gallery',
    sets: [
      { name: 'Ink and stone', colours: { backdrop: '#D8D2C8', card: '#FBFAF7', accent: '#1F1E1C', sheet: '#F2EFEA' }, background: 'stone-steps' },
      { name: 'Chalk', colours: { backdrop: '#EFEEEA', card: '#FFFFFF', accent: '#2E2E2E', sheet: '#F7F7F5' }, background: 'foil' },
      { name: 'Clay', colours: { backdrop: '#D9B8A3', card: '#FFF9F5', accent: '#7A3E26', sheet: '#F2E6DE' }, background: null },
    ],
    fonts: ['kalnia', 'italiana', 'bodoni-moda', 'archivo', 'tenor-sans'], nameCase: 'upper', motion: 'none', lead: 'photos' },
  { key: 'orchid-house', name: 'Orchid house',
    sets: [
      { name: 'Plum', colours: { backdrop: '#3B1F3A', card: '#FBF6FA', accent: '#A0528F', sheet: '#F4EAF1' }, background: 'spotted-lily' },
      { name: 'Orchid', colours: { backdrop: '#E8D3E6', card: '#FEFAFE', accent: '#9C4A8F', sheet: '#F6ECF5' }, background: 'orchid' },
      { name: 'Violet night', colours: { backdrop: '#231A3B', card: '#F8F6FC', accent: '#7D63C9', sheet: '#EFEBF8' }, background: 'spotted-lily' },
    ],
    fonts: ['mea-culpa', 'hurricane', 'splash', 'ballet', 'sacramento'], nameCase: null, motion: 'sparkle', lead: 'photos' },
  { key: 'studio', name: 'Studio',
    sets: [
      { name: 'Steel', colours: { backdrop: '#2B2D31', card: '#F5F5F6', accent: '#8C9099', sheet: '#ECEDEF' }, background: 'brushed-steel' },
      { name: 'Concrete', colours: { backdrop: '#D9D9D6', card: '#FFFFFF', accent: '#55575C', sheet: '#F3F3F2' }, background: 'foil' },
      { name: 'Graphite', colours: { backdrop: '#3A3D42', card: '#F6F6F7', accent: '#A3A8B0', sheet: '#EDEEF0' }, background: null },
    ],
    fonts: ['syne', 'bricolage', 'archivo', 'bakbak', 'bebas-neue'], nameCase: 'lower', motion: 'flow', lead: 'services' },
];

/** How many designed looks each style is shown in, after how it comes. */
export const LOOKS_PER_STYLE = 5;

/** The colours for the styles without colours of their own. */
export const LOOKBOOK_PALETTES: ReadonlyArray<{ name: string; colours: StyleColours }> =
  LOOK_RECIPES.flatMap(r => r.sets.map(set => ({ name: set.name, colours: set.colours })));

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

/** One of a look's fonts for this style: a different one style after style,
 *  and never one another look on the same style already has. */
function pickFont(fonts: readonly string[], turn: number, used: ReadonlySet<string>): string {
  for (let i = 0; i < fonts.length; i++) {
    const font = fonts[(turn + i) % fonts.length]!;
    if (!used.has(font)) return font;
  }
  return fonts[turn % fonts.length]!;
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
    photoSeed: index * (1 + LOOKS_PER_STYLE),
  }];

  const usedFonts = new Set<string>();
  looksForStyle(index).forEach((recipe, k) => {
    // A photo behind the page where it shows; otherwise the moving
    // background, which the page doesn't draw over a photo at all.
    const set = recipe.sets[(index + k) % recipe.sets.length]!;
    const background = set.background && photoShowsOnStyle(style) ? bg(set.background) : null;
    const motion = !background && motionShowsOnStyle(recipe.motion, style) ? recipe.motion : 'none';
    const sectionOrder = orderLeadingWith(style, recipe.lead);
    const font = pickFont(recipe.fonts, index + k, usedFonts);
    usedFonts.add(font);
    const parts = [set.name, fontName(font)];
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
        colours: set.colours,
        brandFont: font,
        nameCase: recipe.nameCase,
        motion,
        sectionOrder,
        background,
      },
      photoSeed: index * (1 + LOOKS_PER_STYLE) + k + 1,
    });
  });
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
