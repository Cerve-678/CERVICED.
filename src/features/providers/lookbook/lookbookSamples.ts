/**
 * Branding → Get ideas: the made-up artist whose page fills every template's
 * variations, one per trade, so a nail tech sees nail services on every
 * example. None is a real business, every page is labelled as an example,
 * and none should be renamed to look like one.
 */
import type { PreviewContent, PreviewService } from '../ProfileStylePreview';
import type { DbPortfolioItem } from '../../../types/database';

export const LOOKBOOK_TRADES = ['lashes', 'nails', 'hair', 'brows', 'skin', 'makeup'] as const;
export type LookbookTrade = typeof LOOKBOOK_TRADES[number];

export interface LookbookSample {
  trade: LookbookTrade;
  name: string;
  /** The small line under the name ("LASHES"). */
  kicker: string;
  location: string;
  about: string;
  /** Menu categories, each with its services, in the order the page shows them. */
  menu: ReadonlyArray<{ category: string; services: readonly PreviewService[] }>;
  rating: string;
}

const svc = (name: string, minutes: number, price: number): PreviewService => ({ name, minutes, price });

export const LOOKBOOK_SAMPLES: Record<LookbookTrade, LookbookSample> = {
  lashes: {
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
  },
  nails: {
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
  },
  hair: {
    trade: 'hair',
    name: 'Coco Braids',
    kicker: 'BRAIDS · LOCS',
    location: 'Croydon, London',
    about: 'Knotless, boho and stitch braids that are neat at the root and kind to your edges.',
    menu: [
      { category: 'Knotless', services: [svc('Medium knotless', 300, 120), svc('Small knotless', 420, 160)] },
      { category: 'Boho', services: [svc('Boho knotless', 360, 150)] },
    ],
    rating: '4.9',
  },
  brows: {
    trade: 'brows',
    name: 'The Brow Room',
    kicker: 'BROWS',
    location: 'Headingley, Leeds',
    about: 'Lamination, shaping and tint in a quiet little room. I shape to your face, not to a trend.',
    menu: [
      { category: 'Brows', services: [svc('Brow lamination', 45, 40), svc('Wax and tint', 30, 22), svc('Lami, wax and tint', 60, 48)] },
    ],
    rating: '4.9',
  },
  skin: {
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
  },
  makeup: {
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
  },
};

// What a provider's own line under their name ("LASHES · BROWS") says they do,
// matched to a trade so the examples show their kind of services.
const KICKER_WORDS: ReadonlyArray<[LookbookTrade, RegExp]> = [
  ['lashes', /\blash/i],
  ['nails', /\bnail/i],
  ['brows', /\bbrow/i],
  ['hair', /\b(hair|braid|loc|barber|wig)/i],
  ['skin', /\b(skin|facial|aesthetic)/i],
  ['makeup', /\b(make ?up|mua)\b/i],
];

/** The first trade the provider's own line names, or null when it can't tell. */
export function tradeFromKicker(kicker: string | null | undefined): LookbookTrade | null {
  if (!kicker) return null;
  const found = KICKER_WORDS.find(([, re]) => re.test(kicker));
  return found ? found[0] : null;
}

/** The sample artist for a provider: their own trade's, or lashes when it can't tell. */
export function sampleFor(kicker: string | null | undefined): LookbookSample {
  return LOOKBOOK_SAMPLES[tradeFromKicker(kicker) ?? 'lashes'];
}

/** What the example page shows below its top: the About and the menu, each
 *  service with one of the example's photos when there are some. */
export function samplePreviewContent(sample: LookbookSample, photoUris: readonly string[] = []): PreviewContent {
  const servicesByCategory: Record<string, readonly PreviewService[]> = {};
  let at = 0;
  const withPhoto = (s: PreviewService): PreviewService =>
    photoUris.length ? { ...s, imageUri: photoUris[at++ % photoUris.length] ?? null } : s;
  const menu = sample.menu.map(m => ({ category: m.category, services: m.services.map(withPhoto) }));
  for (const m of menu) servicesByCategory[m.category] = m.services;
  return {
    about: sample.about,
    categories: sample.menu.map(m => m.category),
    services: menu[0]?.services ?? [],
    servicesByCategory,
  };
}

/** The example's photos as a page's work, for the sections that show it. */
export function samplePortfolio(photoUris: readonly string[]): DbPortfolioItem[] {
  return photoUris.map((uri, i) => ({
    id: `example-${i}`,
    provider_id: 'example',
    service_id: null,
    image_url: uri,
    caption: null,
    category: null,
    tags: null,
    price: null,
    aspect_ratio: 1,
    is_featured: i === 0,
    hero_frame: null,
    created_at: '2026-01-01T00:00:00Z',
    vibe_tags: null,
    occasion_tags: null,
    trend_names: null,
    hair_type_shown: null,
    skin_tone_shown: null,
  }));
}
