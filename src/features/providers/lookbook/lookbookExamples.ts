/**
 * Branding → Get ideas: example pages made with CERVICED's own page styles,
 * so a provider who doesn't think of themselves as a designer can see what
 * their page could become before they pick anything (owner, 2026-12-30:
 * "a lot of them don't know what or how to design").
 *
 * Every artist here is made up and every page is labelled as an example in
 * the lookbook. None of them is a real business, and none should be renamed
 * to look like one. Photos are optional: an example without them draws the
 * page's own sample photo shapes, and `photos` can be filled in later with
 * images CERVICED owns or has written permission to use.
 */
import type { ImageSourcePropType } from 'react-native';
import { DEFAULT_PROVIDER_FONT } from '../../../constants/providerFonts';
import { getPageStyle, type PageStyle, type PageStyleKey, type StyleColourPick, type StyleColours } from '../../../constants/pageStyles';
import type { NameCase } from '../../../constants/nameCase';
import type { PreviewContent, PreviewService } from '../ProfileStylePreview';

/** The trades the lookbook filters by, in the order the chips show. */
export const LOOKBOOK_TRADES = ['lashes', 'nails', 'hair', 'brows', 'skin', 'makeup'] as const;
export type LookbookTrade = typeof LOOKBOOK_TRADES[number];

export const LOOKBOOK_TRADE_LABEL: Record<LookbookTrade, string> = {
  lashes: 'Lashes',
  nails: 'Nails',
  hair: 'Hair',
  brows: 'Brows',
  skin: 'Skin',
  makeup: 'Makeup',
};

/** What "Use this look" takes: never their photos, words or services. */
export interface LookbookLook {
  pageStyle: PageStyleKey;
  /** The name font; DEFAULT_PROVIDER_FONT keeps the style's own lettering. */
  brandFont: string;
  nameCase: NameCase | null;
  colours: StyleColours;
}

export interface LookbookExample {
  id: string;
  trade: LookbookTrade;
  name: string;
  /** The small line under the name ("LASHES · BROWS"). */
  kicker: string;
  location: string;
  about: string;
  /** Menu categories, each with its services, in the order the page shows them. */
  menu: ReadonlyArray<{ category: string; services: readonly PreviewService[] }>;
  rating: string;
  look: LookbookLook;
  /** Hero photos, filled in once there are images to use. */
  photos?: readonly ImageSourcePropType[];
}

/** The look as written below: a style with its own colours takes them
 *  unless the example names others. */
function look(pageStyle: PageStyleKey, extra: Partial<Omit<LookbookLook, 'pageStyle'>> = {}): LookbookLook {
  const own = getPageStyle(pageStyle).ownColours;
  const colours = extra.colours ?? own;
  if (!colours) throw new Error(`Lookbook: ${pageStyle} has no colours of its own; give the example some.`);
  return {
    pageStyle,
    brandFont: extra.brandFont ?? DEFAULT_PROVIDER_FONT,
    nameCase: extra.nameCase ?? null,
    colours,
  };
}

const svc = (name: string, minutes: number, price: number): PreviewService => ({ name, minutes, price });

export const LOOKBOOK_EXAMPLES: readonly LookbookExample[] = [
  {
    id: 'noor-lashes',
    trade: 'lashes',
    name: 'Noor Lashes',
    kicker: 'LASHES',
    location: 'Hackney, London',
    about: 'Soft, wispy sets that still look like you. Every set is mapped to your eye shape, and I keep notes on what you had so your infill matches.',
    menu: [
      { category: 'Full sets', services: [svc('Classic full set', 120, 55), svc('Hybrid full set', 135, 65), svc('Russian volume', 150, 75)] },
      { category: 'Infills', services: [svc('Classic infill', 60, 35), svc('Volume infill', 75, 45)] },
    ],
    rating: '4.9',
    look: look('afterDark'),
  },
  {
    id: 'polished-by-tia',
    trade: 'nails',
    name: 'Polished by Tia',
    kicker: 'NAILS',
    location: 'Peckham, London',
    about: 'BIAB, gel and hand-painted art. Bring a picture, or let me freestyle: I love chrome, tiny florals and anything glazed.',
    menu: [
      { category: 'BIAB', services: [svc('BIAB overlay', 60, 35), svc('BIAB with art', 90, 48)] },
      { category: 'Gel', services: [svc('Gel manicure', 45, 28), svc('Gel toes', 45, 30)] },
    ],
    rating: '5.0',
    look: look('glaze'),
  },
  {
    id: 'coco-braids',
    trade: 'hair',
    name: 'Coco Braids',
    kicker: 'BRAIDS · LOCS',
    location: 'Croydon, London',
    about: 'Knotless, boho and stitch braids that are neat at the root and kind to your edges. Hair included on every style unless it says otherwise.',
    menu: [
      { category: 'Knotless', services: [svc('Medium knotless', 300, 120), svc('Small knotless', 420, 160)] },
      { category: 'Boho', services: [svc('Boho knotless', 360, 150)] },
    ],
    rating: '4.9',
    look: look('billboard'),
  },
  {
    id: 'sage-skin',
    trade: 'skin',
    name: 'Sage Skin Studio',
    kicker: 'SKIN',
    location: 'Clifton, Bristol',
    about: 'Facials built around your skin on the day. We start with a consultation, and your skin notes are kept for next time.',
    menu: [
      { category: 'Facials', services: [svc('Signature facial', 60, 65), svc('Express glow', 30, 40)] },
      { category: 'Peels', services: [svc('Lactic peel', 45, 70)] },
    ],
    rating: '4.8',
    look: look('tonal'),
  },
  {
    id: 'the-brow-room',
    trade: 'brows',
    name: 'The Brow Room',
    kicker: 'BROWS',
    location: 'Headingley, Leeds',
    about: 'Lamination, shaping and tint in a quiet little room. I shape to your face, not to a trend.',
    menu: [
      { category: 'Brows', services: [svc('Brow lamination', 45, 40), svc('Wax and tint', 30, 22), svc('Lami, wax and tint', 60, 48)] },
    ],
    rating: '4.9',
    look: look('linen'),
  },
  {
    id: 'amara-hair',
    trade: 'hair',
    name: 'Amara Hair',
    kicker: 'HAIR',
    location: 'Moseley, Birmingham',
    about: 'Silk presses, trims and treatments for natural hair. Healthy first, then the bounce.',
    menu: [
      { category: 'Silk press', services: [svc('Silk press', 120, 75), svc('Silk press and trim', 150, 90)] },
      { category: 'Treatments', services: [svc('Steam treatment', 45, 35)] },
    ],
    rating: '5.0',
    look: look('cocoa'),
  },
  {
    id: 'faces-by-ines',
    trade: 'makeup',
    name: 'Faces by Ines',
    kicker: 'MAKEUP',
    location: 'Ancoats, Manchester',
    about: 'Bridal and occasion makeup that photographs well and still feels like your face. Trials are booked separately.',
    menu: [
      { category: 'Occasion', services: [svc('Occasion makeup', 75, 70), svc('Soft glam', 60, 60)] },
      { category: 'Bridal', services: [svc('Bridal trial', 90, 85)] },
    ],
    rating: '4.9',
    look: look('maison'),
  },
  {
    id: 'lash-lounge-kemi',
    trade: 'lashes',
    name: 'Lash Lounge',
    kicker: 'LASHES · BROWS',
    location: 'Lewisham, London',
    about: 'Fluffy volume and lash lifts in a pink little lounge. Wear your comfiest clothes, most people fall asleep.',
    menu: [
      { category: 'Lashes', services: [svc('Wispy volume', 150, 70), svc('Lash lift and tint', 60, 45)] },
      { category: 'Brows', services: [svc('Brow lamination', 45, 38)] },
    ],
    rating: '4.8',
    look: look('plush'),
  },
  {
    id: 'clinic-nine',
    trade: 'skin',
    name: 'Studio Nine',
    kicker: 'SKIN · BROWS',
    location: 'Marylebone, London',
    about: 'Considered treatments with a proper consultation first. Please read the policies before you book.',
    menu: [
      { category: 'Skin', services: [svc('Hydrating facial', 60, 85), svc('Dermaplaning', 45, 60)] },
      { category: 'Brows', services: [svc('Brow shape and tint', 30, 30)] },
    ],
    rating: '4.9',
    look: look('pinstripe'),
  },
  {
    id: 'set-by-sade',
    trade: 'nails',
    name: 'Set by Sade',
    kicker: 'NAILS',
    location: 'Deptford, London',
    about: 'Long acrylics, freestyle sets and full-on character nails. Send your inspo when you book.',
    menu: [
      { category: 'Acrylic', services: [svc('Acrylic full set', 120, 50), svc('Freestyle set', 150, 65)] },
      { category: 'Infills', services: [svc('Acrylic infill', 90, 38)] },
    ],
    rating: '5.0',
    look: look('zebra'),
  },
];

/** The examples for a trade, or every example for null. */
export function examplesFor(trade: LookbookTrade | null): readonly LookbookExample[] {
  return trade ? LOOKBOOK_EXAMPLES.filter(e => e.trade === trade) : LOOKBOOK_EXAMPLES;
}

// What a provider's own line under their name ("LASHES · BROWS") says they do,
// matched to a lookbook trade so it opens on theirs.
const KICKER_WORDS: ReadonlyArray<[LookbookTrade, RegExp]> = [
  ['lashes', /\blash/i],
  ['nails', /\bnail/i],
  ['brows', /\bbrow/i],
  ['hair', /\b(hair|braid|loc|barber|wig)/i],
  ['skin', /\b(skin|facial|aesthetic)/i],
  ['makeup', /\b(make ?up|mua)\b/i],
];

/** The trade the lookbook opens on: the first one the provider's own line names, or null for All. */
export function tradeFromKicker(kicker: string | null | undefined): LookbookTrade | null {
  if (!kicker) return null;
  const found = KICKER_WORDS.find(([, re]) => re.test(kicker));
  return found ? found[0] : null;
}

/** What the example page shows below its top: the About and the menu. */
export function examplePreviewContent(example: LookbookExample): PreviewContent {
  const categories = example.menu.map(m => m.category);
  const servicesByCategory: Record<string, readonly PreviewService[]> = {};
  for (const m of example.menu) servicesByCategory[m.category] = m.services;
  return {
    about: example.about,
    categories,
    services: example.menu[0]?.services ?? [],
    servicesByCategory,
  };
}

/** Branding's colour picks for an example's colours. */
export function lookColourPick(example: LookbookExample): StyleColourPick {
  const c = example.look.colours;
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
