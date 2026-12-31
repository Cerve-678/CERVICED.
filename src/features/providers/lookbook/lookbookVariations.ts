/**
 * Branding → Get ideas: every page style (template) shown as it comes, then
 * five looks built from what that template does best (owner, 2026-12-31:
 * "everything should be different, very personal to the strengths of the
 * templates", "different section orders etc that complement"). A template
 * with a strong photo layout gets a look that leads with the work, one with
 * a cut-out top gets one with a cut-out, one that shows a photo behind the
 * page gets a photo picked for its colours, and so on. Colours are worked
 * out from the template's own (lookbookColours.ts), the fonts follow its own
 * lettering, and each look puts the sections in an order that suits it.
 *
 * It is all worked out from the style itself, so a new style gets its looks
 * without anyone writing them. Templates with a look of their own worth
 * more than the rules can say are hand-tuned in TEMPLATE_TUNING.
 */
import { DEFAULT_POLICY_PICTURE_LOOK, PAGE_STYLES, heroPhotoPickLimit, type PageStyle, type PageStyleKey, type StyleColourPick, type StyleColours } from '../../../constants/pageStyles';
import { DEFAULT_PROVIDER_FONT, PROVIDER_FONTS, type FontCollectionKey } from '../../../constants/providerFonts';
import { DEFAULT_CARD_SHAPE, DEFAULT_HERO_FINISH, DEFAULT_HERO_MOTION, HERO_FINISHES, HERO_MOTIONS, encodeCustomTheme, encodeThemeKey, isDarkColor, type HeroFinish, type HeroMotion } from '../../../constants/providerThemes';
import { DEFAULT_PAGE_INTRO, DEFAULT_PAGE_REVEAL } from '../../../constants/pageMotion';
import { finishShowsOnStyle } from '../ProfileHeroBackdrop';
import type { NameCase } from '../../../constants/nameCase';
import { styleBlockOrder, type PageBlockKey } from '../page/sectionOrder';
import { LOOKBOOK_BACKGROUNDS, type LookbookBackground } from './lookbookBackgrounds';
import { HAND_TUNED_LOOKS, type TunedLook } from './lookbookHandTuned';
import { analogousOf, colourName, contrastOf, dayOf, hexToHsl, nightOf } from './lookbookColours';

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
  /** How the colours are drawn behind the top: a pattern ("Pattern behind")
   *  or DEFAULT_HERO_FINISH. */
  finish: HeroFinish;
  /** False draws the top without their photos ("Name in focus", on the
   *  styles whose top picks photos). */
  topPhotos: boolean;
}

export interface LookbookVariation {
  id: string;
  /** True for the style as it comes, before any look. */
  asItComes: boolean;
  /** What the look is about ("Your work first"), or "As it comes". */
  label: string;
  /** What it's made of, in a few words ("Deep teal · Bodoni Moda · work first"). */
  detail: string;
  look: LookbookLook;
  /** Picks the example's close-ups (closeUpsFor), different for every way
   *  of every style, so no two pages side by side open on the same photo. */
  photoSeed: number;
  /** Draws the example's cut-out on the templates that stand one in their
   *  top (Glaze, Zine, Billboard). Shown only: taking the look doesn't add
   *  a cut-out, which is the provider's own photo. */
  showsCutout: boolean;
}

/** Colour sets for the templates without colours of their own; each look
 *  then works its colours out from the template's set. */
export const LOOKBOOK_PALETTES: ReadonlyArray<{ name: string; colours: StyleColours }> = [
  { name: 'Black and gold', colours: { backdrop: '#0E0D0C', card: '#FAF7F2', accent: '#A8834F', sheet: '#F3ECE2' } },
  { name: 'Ivory and gold', colours: { backdrop: '#F4EEE2', card: '#FFFDF8', accent: '#A8834F', sheet: '#F8F3EA' } },
  { name: 'Black and silver', colours: { backdrop: '#111214', card: '#F7F7F8', accent: '#8C8F96', sheet: '#EEEFF1' } },
  { name: 'Blush', colours: { backdrop: '#F2D4DE', card: '#FDF5F7', accent: '#C4577D', sheet: '#F8ECF0' } },
  { name: 'Peony', colours: { backdrop: '#F7C6D4', card: '#FFF6F9', accent: '#D0466F', sheet: '#FBE7EE' } },
  { name: 'Petal and cream', colours: { backdrop: '#F6E6E1', card: '#FFFBF9', accent: '#B86A78', sheet: '#FAF1EE' } },
  { name: 'Milk and chrome', colours: { backdrop: '#E6E6E9', card: '#FFFFFF', accent: '#5F616B', sheet: '#FFFFFF' } },
  { name: 'Bone', colours: { backdrop: '#ECE7DF', card: '#FFFFFF', accent: '#6E675C', sheet: '#FAF8F4' } },
  { name: 'Cloud blue', colours: { backdrop: '#DDE5EE', card: '#FFFFFF', accent: '#4F6A86', sheet: '#F5F8FB' } },
  { name: 'Sage', colours: { backdrop: '#C9D6C3', card: '#F7F9F5', accent: '#55704F', sheet: '#EEF3EC' } },
  { name: 'Pistachio', colours: { backdrop: '#DCE8C8', card: '#FAFCF5', accent: '#6B8A3A', sheet: '#F1F6E8' } },
  { name: 'Lavender field', colours: { backdrop: '#DCD6EA', card: '#FBFAFD', accent: '#6E5F99', sheet: '#F2EFF8' } },
  { name: 'Midnight', colours: { backdrop: '#141A2E', card: '#F6F6F9', accent: '#4A5BA8', sheet: '#EEF1F4' } },
  { name: 'Deep teal', colours: { backdrop: '#0F2A2B', card: '#F4F8F7', accent: '#3B8C86', sheet: '#EAF2F1' } },
  { name: 'Aubergine', colours: { backdrop: '#2B1A33', card: '#F9F5FA', accent: '#9A5CB0', sheet: '#F1EAF4' } },
  { name: 'Wine', colours: { backdrop: '#5A1F2C', card: '#FBF6F4', accent: '#9C3B50', sheet: '#F7EFE9' } },
  { name: 'Cherry and cream', colours: { backdrop: '#F3D9DA', card: '#FFF9F8', accent: '#A1283A', sheet: '#FAEDEE' } },
  { name: 'Black cherry', colours: { backdrop: '#2A0E14', card: '#FBF5F6', accent: '#B0344E', sheet: '#F4E9EB' } },
  { name: 'Butter', colours: { backdrop: '#F6E7B4', card: '#FFFDF5', accent: '#9A6E1C', sheet: '#FBF6E7' } },
  { name: 'Lemon sorbet', colours: { backdrop: '#F4F1B8', card: '#FFFFF5', accent: '#8A8420', sheet: '#FAF9E6' } },
  { name: 'Apricot', colours: { backdrop: '#F8D9B8', card: '#FFFAF4', accent: '#B5652A', sheet: '#FCEEE0' } },
  { name: 'Cocoa', colours: { backdrop: '#4A2C20', card: '#FFF9F4', accent: '#8A5A44', sheet: '#F3ECE2' } },
  { name: 'Latte', colours: { backdrop: '#E9DCCD', card: '#FFFCF8', accent: '#8A6A4F', sheet: '#F6F0E8' } },
  { name: 'Toffee', colours: { backdrop: '#C99A6E', card: '#FFF8F1', accent: '#7A4A26', sheet: '#F5EADF' } },
  { name: 'Lilac and chrome', colours: { backdrop: '#CFC8E6', card: '#FAF9FD', accent: '#6C5FA8', sheet: '#F1EEF9' } },
  { name: 'Ice', colours: { backdrop: '#D6E6EC', card: '#FCFEFF', accent: '#4D7F93', sheet: '#EEF6F9' } },
  { name: 'Pearl pink', colours: { backdrop: '#EDDDE3', card: '#FFFBFC', accent: '#A25A78', sheet: '#F8EEF2' } },
  { name: 'Sea glass', colours: { backdrop: '#CFE3E0', card: '#FAFDFC', accent: '#3E7A73', sheet: '#EDF5F3' } },
  { name: 'Sand', colours: { backdrop: '#EEE3CF', card: '#FFFCF6', accent: '#9A7A45', sheet: '#F8F2E6' } },
  { name: 'Coastal blue', colours: { backdrop: '#CFDDEB', card: '#FAFCFE', accent: '#3F6E9A', sheet: '#EEF3F9' } },
  { name: 'Tomato and cream', colours: { backdrop: '#B8322A', card: '#FFF8F1', accent: '#B8322A', sheet: '#FBEFE6' } },
  { name: 'Red and pink', colours: { backdrop: '#F6C9CF', card: '#FFF6F7', accent: '#C8102E', sheet: '#FBE6EA' } },
  { name: 'Scarlet and black', colours: { backdrop: '#141012', card: '#FFF7F5', accent: '#D2232A', sheet: '#F5E9E7' } },
  { name: 'Sorbet', colours: { backdrop: '#FBD3C4', card: '#FFF9F6', accent: '#E0607E', sheet: '#FDEDE6' } },
  { name: 'Bubblegum', colours: { backdrop: '#F9C6E0', card: '#FFF5FA', accent: '#D4458F', sheet: '#FDE9F3' } },
  { name: 'Mint choc', colours: { backdrop: '#CDEBDD', card: '#FAFFFC', accent: '#3E8A66', sheet: '#EDF7F2' } },
  { name: 'Ballet pink', colours: { backdrop: '#EBD9D3', card: '#FFFBFA', accent: '#9E6B6E', sheet: '#F7EEEB' } },
  { name: 'Tutu', colours: { backdrop: '#F3E1EA', card: '#FFFAFC', accent: '#B0708C', sheet: '#FAF0F5' } },
  { name: 'Satin cream', colours: { backdrop: '#F1E9DD', card: '#FFFDF9', accent: '#9C7B5B', sheet: '#F9F4EC' } },
  { name: 'Ink and stone', colours: { backdrop: '#D8D2C8', card: '#FBFAF7', accent: '#1F1E1C', sheet: '#F2EFEA' } },
  { name: 'Chalk', colours: { backdrop: '#EFEEEA', card: '#FFFFFF', accent: '#2E2E2E', sheet: '#F7F7F5' } },
  { name: 'Clay', colours: { backdrop: '#D9B8A3', card: '#FFF9F5', accent: '#7A3E26', sheet: '#F2E6DE' } },
  { name: 'Plum', colours: { backdrop: '#3B1F3A', card: '#FBF6FA', accent: '#A0528F', sheet: '#F4EAF1' } },
  { name: 'Orchid', colours: { backdrop: '#E8D3E6', card: '#FEFAFE', accent: '#9C4A8F', sheet: '#F6ECF5' } },
  { name: 'Violet night', colours: { backdrop: '#231A3B', card: '#F8F6FC', accent: '#7D63C9', sheet: '#EFEBF8' } },
  { name: 'Steel', colours: { backdrop: '#2B2D31', card: '#F5F5F6', accent: '#8C9099', sheet: '#ECEDEF' } },
  { name: 'Concrete', colours: { backdrop: '#D9D9D6', card: '#FFFFFF', accent: '#55575C', sheet: '#F3F3F2' } },
  { name: 'Graphite', colours: { backdrop: '#3A3D42', card: '#F6F6F7', accent: '#A3A8B0', sheet: '#EDEEF0' } },
];

/** How many looks each template is shown in, after how it comes. */
export const LOOKS_PER_STYLE = 5;

/** Every template the lookbook shows: each page style but Make your own. */
export const LOOKBOOK_TEMPLATES: readonly PageStyle[] = PAGE_STYLES.filter(s => s.key !== 'custom');

function fontName(key: string): string {
  return PROVIDER_FONTS.find(f => f.key === key)?.name ?? key;
}

function motionName(key: HeroMotion): string {
  return HERO_MOTIONS.find(m => m.key === key)?.name ?? key;
}

/** The colours a template comes in: its own, or a set its description
 *  names ("black", "pink", "cream"…), or one picked by its place in the list. */
export function comesInColours(style: PageStyle, index: number): StyleColours {
  if (style.ownColours) return style.ownColours;
  const words = style.description.toLowerCase();
  const named = LOOKBOOK_PALETTES.filter(p => p.name.toLowerCase().split(/ and | /).some(w => w.length > 3 && words.includes(w)));
  return (named.length ? named[index % named.length]! : LOOKBOOK_PALETTES[index % LOOKBOOK_PALETTES.length]!).colours;
}

/** Whether a photo behind the page actually shows on a style. Bare pages lay
 *  an 86% wash of their colour over it (Serenade alone keeps it clear),
 *  Haze blurs the top photo instead, curtain and satin pages hang their own
 *  cloth over it, and some tops paint a wall over the whole backdrop. On
 *  those the photo adds nothing (owner, 2026-12-30: "choose ones that add
 *  something to it"). Exported for the test. */
export function photoShowsOnStyle(style: PageStyle): boolean {
  if (style.barePage && style.key !== 'serenade') return false;
  return !style.hazePage && !style.curtainPage && !style.satinPage && !style.topHidesMotion;
}

/** The templates built around a photo showing through: a glass veil laid
 *  over it. Every other template shows "Photo behind" now and then rather
 *  than as a matter of course (owner, 2026-12-31: "some design dont need to
 *  have an image as one of the options. get really creative here"). */
function photoIsTheIdea(style: PageStyle): boolean {
  return !!style.veilPage && photoShowsOnStyle(style);
}

/** Whether a pattern behind the top shows on a style: not where a solid top
 *  paints its own wall, a curtain hangs over the page, Zebra lays its own
 *  print, or Spotlight and Haze keep their page plain. Exported for the test. */
export function patternShowsOnStyle(style: PageStyle): boolean {
  if (style.topHidesMotion || style.curtainPage || style.zebraPage || style.satinPage || style.hazePage) return false;
  return LOOK_PATTERNS.signature.every(f => finishShowsOnStyle(f, style));
}

/** The templates whose top stands a cut-out of the provider in it. */
export function showsCutoutOn(style: PageStyle): boolean {
  return !!(style.glazePage || style.zinePage || style.billboardPage);
}

// ── What a template does best ─────────────────────────────────────────

/** One thing a look is built around. */
export type LookIdea = 'cutout' | 'work' | 'menu' | 'story' | 'reviews' | 'photo' | 'pattern' | 'motion' | 'name';

const IDEA_LABELS: Record<LookIdea, string> = {
  cutout: 'With a cut-out of you',
  work: 'Your work first',
  menu: 'Menu up front',
  story: 'Your story first',
  reviews: 'Reviews up front',
  photo: 'Photo behind',
  pattern: 'Pattern behind',
  motion: 'Something moving',
  name: 'Name in focus',
};

/** The order each idea puts the sections in, first to last; the rest keep
 *  the template's own order after them. */
const IDEA_ORDER: Record<LookIdea, readonly PageBlockKey[]> = {
  cutout: ['services', 'photos', 'reviews'],
  work: ['photos', 'reviews', 'services'],
  menu: ['services', 'photos', 'reviews'],
  story: ['about', 'photos', 'services'],
  reviews: ['reviews', 'services', 'photos'],
  photo: ['photos', 'services', 'about'],
  pattern: ['services', 'reviews', 'photos'],
  motion: ['services', 'about', 'photos'],
  name: ['about', 'reviews', 'services'],
};

const SECTION_WORDS: Partial<Record<PageBlockKey, string>> = {
  photos: 'work',
  services: 'menu',
  about: 'about',
  reviews: 'reviews',
  policies: 'policies',
  hoursContact: 'hours',
};

/** What a new order changes, in a couple of words: "work first" when it
 *  opens with something else, "reviews sooner" when only a later section moves. */
function orderWords(style: PageStyle, order: readonly PageBlockKey[]): string {
  const own = styleBlockOrder(style);
  if (order[0] !== own[0]) return `${SECTION_WORDS[order[0]!] ?? 'sections'} first`;
  const moved = order.find((k, i) => k !== own[i]);
  return moved ? `${SECTION_WORDS[moved] ?? 'sections'} sooner` : '';
}

/** What a template does best, strongest first. Read from its settings and
 *  from what its description says it shows. Exported for the test. */
export function templateStrengths(style: PageStyle): LookIdea[] {
  const words = style.description.toLowerCase();
  const out: LookIdea[] = [];
  if (showsCutoutOn(style)) out.push('cutout');
  const work = !!(style.photoLayout || style.portfolioFirst || style.stampPhotos || style.clippedPhotos
    || style.halftonePhotos || style.pagePhotos || style.roundedPhotos || style.tallPortrait || style.plateMarkPhotos)
    || /photo|polaroid|portfolio|print|your work/.test(words);
  const menu = !!(style.serviceLayout || style.numberedServices) || /menu|price|ticket|receipt/.test(words);
  const story = !!(style.aboutOnBand || style.spacedAbout || style.signOff || style.selfieSignOff) || /about|letter|note|story/.test(words);
  const name = !!style.heroNameFont || /name|lettering|script|monogram/.test(words);
  // The section it's built around goes first: whichever its description names first.
  const sections: Array<[LookIdea, boolean, number]> = [
    ['work', work, words.search(/photo|polaroid|portfolio|print|work/)],
    ['menu', menu, words.search(/service|menu|price/)],
    ['story', story, words.search(/about|letter|note|story/)],
  ];
  sections.filter(([, has]) => has).sort((a, b) => (a[2] < 0 ? 999 : a[2]) - (b[2] < 0 ? 999 : b[2])).forEach(([idea]) => out.push(idea));
  if (photoIsTheIdea(style)) out.push('photo');
  // Something behind the name: a pattern on about half the templates it
  // shows on, something moving on the rest, so neither is on every one.
  out.push(behindTheName(style));
  if (name) out.push('name');
  return out;
}

/** A pattern or something moving, whichever this template takes. */
function behindTheName(style: PageStyle): 'pattern' | 'motion' {
  const turn = [...style.key].reduce((sum, ch) => sum + ch.charCodeAt(0), 0);
  return patternShowsOnStyle(style) && turn % 2 === 0 ? 'pattern' : 'motion';
}

/** The template's ideas in the order it's shown them: what it does best
 *  first, then the rest it can show, a different run template after
 *  template. Later ones stand in for any that can't be filled. */
function ideasFor(style: PageStyle, index: number): LookIdea[] {
  const strengths = templateStrengths(style);
  const can = (idea: LookIdea) =>
    idea === 'cutout' ? showsCutoutOn(style)
      : idea === 'photo' ? photoShowsOnStyle(style)
        : idea === 'pattern' ? patternShowsOnStyle(style)
          : true;
  const fill: LookIdea[] = ['reviews', 'name', 'story', 'work', 'menu'];
  // A photo is one of the ideas on one template in four (beside the ones
  // built around it), straight after what the template does best.
  const out = [...strengths];
  if (index % PHOTO_EVERY === 0 && can('photo') && !out.includes('photo')) out.push('photo');
  for (let i = 0; i < fill.length; i++) {
    const idea = fill[(index + i) % fill.length]!;
    if (can(idea) && !out.includes(idea)) out.push(idea);
  }
  // Only when nothing else is left: the other of pattern and motion.
  for (const idea of ['pattern', 'motion', 'photo'] as const) if (can(idea) && !out.includes(idea)) out.push(idea);
  return out;
}

/** "Photo behind" is offered on one template in this many. */
const PHOTO_EVERY = 4;

// ── Colours, fonts and motion, each from the template's own ────────────

/** A template's five sets of colours, all from its own family and each
 *  clearly its own: the template's own with a new accent, a mid tone, two
 *  neighbouring hues and one night (or day) version. At most one dark set on
 *  a pale template and two on a dark one, so dark pages don't take over
 *  (owner, 2026-12-31: "after hours blue is used constantly and the brown as
 *  well"). Where two would go by the same name, the later one's hue moves
 *  on until it reads as a colour of its own. */
function colourSteps(base: StyleColours): StyleColours[] {
  const dark = isDarkColor(base.backdrop);
  const own = hexToHsl(base.backdrop).l;
  const tries: Array<(nudge: number) => StyleColours> = dark
    ? [
        () => contrastOf(base),
        () => dayOf(base),
        n => analogousOf(base, 45 + n, 0.6),
        n => analogousOf(base, -45 - n, 0.94),
        n => analogousOf(base, 70 + n, Math.min(0.3, own + 0.12)),
      ]
    : [
        () => contrastOf(base),
        n => analogousOf(base, n, Math.max(0.5, Math.min(0.62, own - 0.2))),
        n => analogousOf(base, 45 + n, 0.93),
        () => nightOf(base),
        n => analogousOf(base, -50 - n, own > 0.8 ? 0.72 : 0.86),
      ];
  const out: StyleColours[] = [];
  const names = new Set<string>();
  for (const make of tries) {
    let set = make(0);
    for (let nudge = 25; names.has(colourName(set.backdrop)) && nudge <= 150; nudge += 25) set = make(nudge);
    names.add(colourName(set.backdrop));
    out.push(set);
  }
  return out;
}

/** The kind of lettering a template's top uses, from its own name font or
 *  what its description says. */
function letteringOf(style: PageStyle): FontCollectionKey {
  const words = `${style.description} ${style.heroNameFont?.fontFamily ?? ''}`.toLowerCase();
  if (/script|handwrit|signature|calligraph|cursive|pinyon|vibes|delafield/.test(words)) return 'signature';
  if (/capital|caps|bold|poster|heavy|neon|billboard|block|anton|stamp/.test(words)) return 'statement';
  if (/rounded|bubbl|soft|playful|sticker|sniglet|puff/.test(words)) return 'soft';
  if (/clean|minimal|modern|sans|grid|simple/.test(words)) return 'modern';
  return 'editorial';
}

/** The lettering that sits well beside each kind, for the looks that change it. */
const PARTNER: Record<FontCollectionKey, FontCollectionKey> = {
  signature: 'editorial',
  editorial: 'signature',
  statement: 'modern',
  modern: 'editorial',
  soft: 'signature',
  classics: 'editorial',
};

/** How each kind of font letters a name. */
const CASE_FOR: Record<FontCollectionKey, NameCase | null> = {
  signature: null,
  editorial: 'normal',
  statement: 'upper',
  modern: 'lower',
  soft: 'lower',
  classics: null,
};

function fontsOf(collection: FontCollectionKey): string[] {
  return PROVIDER_FONTS.filter(f => f.collection === collection).map(f => f.key);
}

/** A font of the kind that no other look on the template has, the one the
 *  lookbook has used least so far (ties go to the template's turn), so the
 *  looks spread over all the fonts rather than a favourite few. */
function pickFont(collection: FontCollectionKey, turn: number, used: ReadonlySet<string>, counts: Map<string, number>): string {
  const fonts = fontsOf(collection);
  const free = fonts.filter(f => !used.has(f));
  const from = free.length ? free : fonts;
  return [...from].sort((a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0)
    || ((fonts.indexOf(a) - turn + 99 * fonts.length) % fonts.length) - ((fonts.indexOf(b) - turn + 99 * fonts.length) % fonts.length))[0]!;
}

/** The lettering a "Name in focus" look tries: a kind the template doesn't
 *  have, a different one template after template. */
const SHOWCASE: readonly FontCollectionKey[] = ['soft', 'statement', 'classics', 'signature', 'modern', 'editorial'];

const MOTIONS: readonly HeroMotion[] = ['sparkle', 'bokeh', 'butterfly', 'bubbles', 'lava', 'flow', 'bee', 'bird', 'polish', 'puff', 'cat'];

/** Something moving that suits the colours:
 *  glints and lights on dark pages, softer things on pale ones. */
function motionFor(colours: StyleColours, turn: number): HeroMotion {
  const suits = isDarkColor(colours.backdrop) ? ['sparkle', 'bokeh', 'lava', 'flow'] : ['butterfly', 'bubbles', 'bee', 'bird', 'puff', 'polish', 'cat', 'sparkle'];
  const pool = MOTIONS.filter(m => suits.includes(m));
  const from = pool.length ? pool : MOTIONS;
  return from[turn % from.length] ?? 'none';
}

/** The patterns that sit well with each kind of lettering: lines, checks
 *  and dots beside bold or clean type, soft sheens and grain beside serifs
 *  and scripts. Never Into the Page, which doesn't show on one-colour pages. */
const LOOK_PATTERNS: Record<FontCollectionKey, readonly HeroFinish[]> = {
  statement: ['pinstripe', 'swatches', 'duo', 'split', 'dots'],
  modern: ['pinstripe', 'gingham', 'shaderange', 'horizon', 'duo'],
  soft: ['dots', 'gingham', 'bloom', 'pebble', 'wave'],
  editorial: ['satin', 'grain', 'horizon', 'pearl', 'shaderange'],
  signature: ['pearl', 'satin', 'bloom', 'wave', 'glow'],
  classics: ['grain', 'pinstripe', 'pearl', 'satin', 'gingham'],
};

/** A pattern for the template's lettering, the one the lookbook has used
 *  least so far (ties go to the template's turn). */
function patternFor(lettering: FontCollectionKey, turn: number, counts: Map<string, number>): HeroFinish {
  const pool = LOOK_PATTERNS[lettering];
  return [...pool].sort((a, b) => (counts.get(a) ?? 0) - (counts.get(b) ?? 0)
    || ((pool.indexOf(a) - turn + 99 * pool.length) % pool.length) - ((pool.indexOf(b) - turn + 99 * pool.length) % pool.length))[0]!;
}

function finishName(key: HeroFinish): string {
  return HERO_FINISHES.find(f => f.key === key)?.name ?? key;
}

/** The background photos that suit the colours: close in lightness and
 *  hue. None when nothing suits, and then the look isn't offered (owner,
 *  2026-12-31: "u dont need to overly use background if they dont work"). */
function backgroundsFor(colours: StyleColours): LookbookBackground[] {
  const want = hexToHsl(colours.backdrop);
  const score = (b: LookbookBackground) => {
    const t = hexToHsl(b.tone);
    const hue = want.s > 0.12 && t.s > 0.12 ? Math.min(Math.abs(t.h - want.h), 360 - Math.abs(t.h - want.h)) / 180 : 0.15;
    return Math.abs(t.l - want.l) * 2 + hue;
  };
  return LOOKBOOK_BACKGROUNDS.filter(b => score(b) <= BACKGROUND_FIT).sort((a, b) => score(a) - score(b));
}

/** How close a photo has to sit to the colours to be used at all. */
const BACKGROUND_FIT = 0.5;

/** The template's own order with the given sections moved to the front, or
 *  null when that's the order it already has. */
function orderWith(style: PageStyle, front: readonly PageBlockKey[]): readonly PageBlockKey[] | null {
  const own = styleBlockOrder(style);
  const lead = front.filter(k => own.includes(k));
  const order = [...lead, ...own.filter(k => !lead.includes(k))];
  return order.every((k, i) => k === own[i]) ? null : order;
}

/** How often the lookbook has used each font and photo so far, while it's
 *  being planned. */
interface Tally {
  fonts: Map<string, number>;
  backgrounds: Map<string, number>;
  patterns: Map<string, number>;
}

const bump = (m: Map<string, number>, key: string) => m.set(key, (m.get(key) ?? 0) + 1);

/** A template as it comes, then each of its looks. */
function buildVariations(style: PageStyle, index: number, tally: Tally): LookbookVariation[] {
  const own = comesInColours(style, index);
  const base: LookbookLook = {
    pageStyle: style.key,
    colours: own,
    brandFont: DEFAULT_PROVIDER_FONT,
    nameCase: null,
    motion: DEFAULT_HERO_MOTION,
    sectionOrder: null,
    background: null,
    finish: DEFAULT_HERO_FINISH,
    topPhotos: true,
  };
  const ways: LookbookVariation[] = [{
    id: `${style.key}:asItComes`,
    asItComes: true,
    label: 'As it comes',
    detail: `${style.name} with nothing changed`,
    look: base,
    photoSeed: index * (1 + LOOKS_PER_STYLE),
    showsCutout: showsCutoutOn(style),
  }];

  // The standout templates have their looks picked by hand.
  const tuned = HAND_TUNED_LOOKS[style.key];
  if (tuned) return [...ways, ...tuned.map((t, k) => tunedVariation(style, index, t, k, tally))];

  const lettering = letteringOf(style);
  const steps = colourSteps(own);
  const usedFonts = new Set<string>();
  for (const idea of ideasFor(style, index)) {
    if (ways.length > LOOKS_PER_STYLE) break;
    const k = ways.length - 1;
    const colours = steps[(index + k) % steps.length]!;
    // A photo only where one suits these colours: the least used of them.
    const photos = idea === 'photo' ? backgroundsFor(colours) : [];
    if (idea === 'photo' && photos.length === 0) continue;
    const background = photos.length
      ? [...photos].sort((x, y) => (tally.backgrounds.get(x.key) ?? 0) - (tally.backgrounds.get(y.key) ?? 0))[0]!
      : null;
    const kind = idea === 'name'
      ? SHOWCASE.filter(c => c !== lettering && c !== PARTNER[lettering])[index % (SHOWCASE.length - 2)]!
      : idea === 'story' || idea === 'cutout' || k % 2 === 1 ? PARTNER[lettering] : lettering;
    const font = pickFont(kind, index + k, usedFonts, tally.fonts);
    usedFonts.add(font);
    bump(tally.fonts, font);
    if (background) bump(tally.backgrounds, background.key);
    const motion = idea === 'motion' ? motionFor(colours, index + k) : 'none';
    const finish = idea === 'pattern' ? patternFor(lettering, index + k, tally.patterns) : DEFAULT_HERO_FINISH;
    if (finish !== DEFAULT_HERO_FINISH) bump(tally.patterns, finish);
    // On a top that opens on their photos, a pattern takes the photos' place
    // (they'd cover it), and so does the name on the templates without one.
    const picksPhotos = heroPhotoPickLimit(style) > 0;
    const topPhotos = !(picksPhotos && (idea === 'pattern' || (idea === 'name' && behindTheName(style) !== 'pattern')));
    const sectionOrder = orderWith(style, IDEA_ORDER[idea]);
    const parts = [colourName(colours.backdrop), fontName(font)];
    if (background) parts.push(`${background.name.toLowerCase()} behind`);
    if (finish !== DEFAULT_HERO_FINISH) parts.push(finishName(finish).toLowerCase());
    if (!topPhotos) parts.push('no photos up top');
    if (motion !== 'none') parts.push(motionName(motion).toLowerCase());
    if (sectionOrder) parts.push(orderWords(style, sectionOrder));
    ways.push({
      id: `${style.key}:${idea}`,
      asItComes: false,
      label: IDEA_LABELS[idea],
      detail: parts.filter(Boolean).join(' · '),
      look: {
        pageStyle: style.key,
        colours,
        brandFont: font,
        nameCase: CASE_FOR[kind],
        motion,
        sectionOrder,
        background,
        finish,
        topPhotos,
      },
      photoSeed: index * (1 + LOOKS_PER_STYLE) + k + 1,
      showsCutout: idea === 'cutout',
    });
  }
  return ways;
}

/** One of a standout template's hand-picked looks. */
function tunedVariation(style: PageStyle, index: number, t: TunedLook, k: number, tally: Tally): LookbookVariation {
  bump(tally.fonts, t.font);
  const motion = t.motion ?? 'none';
  const sectionOrder = orderWith(style, t.front);
  const parts = [colourName(t.colours.backdrop), fontName(t.font)];
  if (motion !== 'none') parts.push(motionName(motion).toLowerCase());
  if (sectionOrder) parts.push(orderWords(style, sectionOrder));
  return {
    id: `${style.key}:${t.idea}`,
    asItComes: false,
    label: IDEA_LABELS[t.idea],
    detail: parts.filter(Boolean).join(' · '),
    look: {
      pageStyle: style.key,
      colours: t.colours,
      brandFont: t.font,
      nameCase: t.nameCase,
      motion,
      sectionOrder,
      background: null,
      finish: DEFAULT_HERO_FINISH,
      topPhotos: true,
    },
    photoSeed: index * (1 + LOOKS_PER_STYLE) + k + 1,
    showsCutout: !!t.showsCutout,
  };
}

/** Every template's looks, planned once in the lookbook's order so fonts
 *  and photos are shared out across the whole of it. */
let plan: ReadonlyMap<PageStyleKey, LookbookVariation[]> | null = null;

function lookbookPlan(): ReadonlyMap<PageStyleKey, LookbookVariation[]> {
  if (!plan) {
    const tally: Tally = { fonts: new Map(), backgrounds: new Map(), patterns: new Map() };
    plan = new Map(LOOKBOOK_TEMPLATES.map((style, index) => [style.key, buildVariations(style, index, tally)] as const));
  }
  return plan;
}

/** The style as it comes, then each of its looks. */
export function styleVariations(style: PageStyle): LookbookVariation[] {
  return lookbookPlan().get(style.key) ?? buildVariations(style, 0, { fonts: new Map(), backgrounds: new Map(), patterns: new Map() });
}

/** The profile_theme a look's page is drawn with. */
export function lookThemeKey(look: LookbookLook): string {
  const c = look.colours;
  return encodeThemeKey(
    encodeCustomTheme(c.backdrop, c.card, c.accent),
    c.sheet,
    look.finish,
    DEFAULT_CARD_SHAPE,
    look.pageStyle,
    DEFAULT_POLICY_PICTURE_LOOK,
    undefined,
    undefined,
    undefined,
    look.motion,
    look.nameCase,
    false,
    DEFAULT_PAGE_INTRO,
    DEFAULT_PAGE_REVEAL,
    look.topPhotos,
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
