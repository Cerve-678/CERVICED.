// src/features/providers/page/sectionOrder.ts
//
// The order of the sections on a provider's page (owner, 2026-12-07): the
// style's own order, unless the provider has dragged them into theirs in
// Branding → Layout. A saved order is kept across page styles. The top of the
// page, the jump bar, Latte's Book bar and Outline's selfie sign-off never
// move. Spec: docs/superpowers/specs/2026-12-07-page-section-order-design.md.

import type { PageSectionKey, PageStyle, policyPicturePlacement } from '../../../constants/pageStyles';

export type PolicyPicturePlacement = ReturnType<typeof policyPicturePlacement>;

/** A block: one or more sections that move together. */
export type PageBlockKey =
  | 'about' | 'policies' | 'services' | 'policyPictures' | 'reviews'
  | 'hoursContact' | 'photos' | 'additionalInfo' | 'ownSections';

/** Every block, in the order a plain style shows them. */
export const PAGE_BLOCK_KEYS: readonly PageBlockKey[] = [
  'about', 'policies', 'services', 'policyPictures', 'reviews',
  'hoursContact', 'photos', 'additionalInfo', 'ownSections',
];

/** The sections each block draws, top to bottom. */
export const BLOCK_SECTIONS: Record<PageBlockKey, readonly PageSectionKey[]> = {
  about: ['about'],
  policies: ['policies'],
  services: ['services'],
  policyPictures: ['policyPages'],
  reviews: ['reviews'],
  hoursContact: ['contact', 'hours'],
  photos: ['portfolio'],
  additionalInfo: ['info'],
  ownSections: ['keyInfo', 'faq', 'aftercare', 'custom', 'disclaimer'],
};

const BLOCK_KEY_SET: ReadonlySet<string> = new Set(PAGE_BLOCK_KEYS);

function isBlockKey(value: unknown): value is PageBlockKey {
  return typeof value === 'string' && BLOCK_KEY_SET.has(value);
}

/** Classic: About and Policies are one card with a switch, so they move as one. */
export function isClassicCombined(style: PageStyle): boolean {
  return !style.separateAboutAndPolicies;
}

/** The style's own order, exactly as the page has always drawn it. */
export function styleBlockOrder(style: PageStyle): PageBlockKey[] {
  if (style.tonalPage) {
    // Tonal, as its mockup: the menu, the looks, About, the policies, and the
    // foot card of hours and ways in last.
    const head: PageBlockKey[] = ['services', 'photos', 'about', 'policies'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key) && key !== 'hoursContact'), 'hoursContact'];
  }
  if (style.glazePage) {
    // Glaze, as its mockup: the menu rail, About with its tiles, the
    // moodboard, the reviews with Tag me and the band, the policies, and the
    // Contact foot with the name huge last.
    const head: PageBlockKey[] = ['services', 'about', 'photos', 'reviews', 'policies'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key) && key !== 'hoursContact'), 'hoursContact'];
  }
  if (style.maisonPage) {
    // Maison, as its mockup: the looks, the facts and the menu, About, the
    // policies, and the dark foot of ways in and hours last.
    const head: PageBlockKey[] = ['photos', 'services', 'about', 'policies'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key) && key !== 'hoursContact'), 'hoursContact'];
  }
  if (style.blushPage) {
    // Blush, as the page it's after: the policies straight under the top,
    // then the services, then the rest.
    const head: PageBlockKey[] = ['policies', 'services'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key))];
  }
  if (style.bulletinPage) {
    // Bulletin, as the page it's after: the hours and contact, the policies,
    // their own short lists, the services, then the facts to know.
    const head: PageBlockKey[] = ['about', 'hoursContact', 'policies', 'ownSections', 'services', 'additionalInfo'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key))];
  }
  if (style.zinePage) {
    // Zine, as its mockup: their words, the menu, the rules, what's good to
    // know, their own lists, the hours and contact, the work, then the rest.
    const head: PageBlockKey[] = ['about', 'services', 'policies', 'additionalInfo', 'ownSections', 'hoursContact', 'photos'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key))];
  }
  if (style.brandBoardPage) {
    // Brand board, as its mockup: About, the photos, the services, the
    // policies, then the rest, with Hours and Find me last over its Book.
    const head: PageBlockKey[] = ['about', 'photos', 'services', 'policies', 'reviews', 'ownSections', 'additionalInfo', 'policyPictures'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key) && key !== 'hoursContact'), 'hoursContact'];
  }
  if (style.linenPage) {
    // Linen, as its mockup: the services on their band, About, the reviews,
    // the work on its band, the policies, their own lists ("Questions"), the
    // facts, and the hours and contact last, over the closing card.
    const head: PageBlockKey[] = ['services', 'about', 'reviews', 'photos', 'policies', 'ownSections', 'additionalInfo', 'policyPictures'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key) && key !== 'hoursContact'), 'hoursContact'];
  }
  if (style.salonPage) {
    // Salon, as its mockup: About, the services on their band, the work, the
    // policies, the rest, and the dark foot of hours and Find me last.
    const head: PageBlockKey[] = ['about', 'services', 'photos', 'policies'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key) && key !== 'hoursContact'), 'hoursContact'];
  }
  if (style.teahousePage) {
    // Teahouse, as its mockup: About on its pink panel, the services on the
    // brown one, the policies, the work, then the rest, with the hours and
    // contact last, over the Book pill.
    const head: PageBlockKey[] = ['about', 'services', 'policies', 'photos'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key) && key !== 'hoursContact'), 'hoursContact'];
  }
  if (style.parlourPage) {
    // Parlour, as its mockup: About, the services, the policies, their own
    // lists ("Before your appointment", "Questions"), the hours and contact,
    // the work, then the rest.
    const head: PageBlockKey[] = ['about', 'services', 'policies', 'ownSections', 'hoursContact', 'photos'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key))];
  }
  if (style.pinstripePage) {
    // Pinstripe, as its mockup (a page that asks to be read before booking):
    // the policies first, the band of what's good to know, their own lists,
    // the services, the About, the work, the hours and contact, then the rest.
    const head: PageBlockKey[] = ['policies', 'additionalInfo', 'ownSections', 'services', 'about', 'photos', 'hoursContact'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key))];
  }
  if (style.afterglowPage) {
    // Afterglow, as its mockup: About, the services, the work, the policies,
    // the hours and contact, then the rest.
    const head: PageBlockKey[] = ['about', 'services', 'photos', 'policies', 'hoursContact'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key))];
  }
  if (style.billboardPage) {
    // Billboard, as its mockup: Meet your artist, the services, the photo
    // strip, the policies, "Before your appointment", Stay connected, then
    // the rest.
    const head: PageBlockKey[] = ['about', 'services', 'photos', 'policies', 'ownSections', 'hoursContact'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key))];
  }
  if (style.zebraPage) {
    // Zebra, as its mockup: About, the hours and contact boxes, the
    // policies, their own lists and questions, the services, then the rest.
    const head: PageBlockKey[] = ['about', 'hoursContact', 'policies', 'ownSections', 'services'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key))];
  }
  if (style.afterDarkPage) {
    // After Dark, as its mockup: About, the hours and contact, the policies
    // over their photo, the services, then the rest.
    const head: PageBlockKey[] = ['about', 'hoursContact', 'policies', 'services'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key))];
  }
  if (style.plushPage) {
    // Plush, as its mockup: About, the hours and contact, the services, the
    // policies, their own short lists ("Before your appointment"), the
    // reviews, then the rest.
    const head: PageBlockKey[] = ['about', 'hoursContact', 'services', 'policies', 'ownSections', 'reviews'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key))];
  }
  if (style.reelPage) {
    // Reel, as its mockup: About, the hours and contact boxes, the
    // policies, the services, the work on its strip of film, then their own
    // short lists ("Before your appointment").
    const head: PageBlockKey[] = ['about', 'hoursContact', 'policies', 'services', 'photos', 'ownSections'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key))];
  }
  if (style.cocoaPage) {
    // Cocoa, as the page it's after: the hours and contact boxes, the
    // policies, then the treatments, on the cocoa band.
    const head: PageBlockKey[] = ['about', 'hoursContact', 'policies', 'services'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key))];
  }
  if (style.mosaicPage) {
    // Mosaic, as the page it's after: the policies, then the hours and the
    // contact under titles of their own, then the services.
    const head: PageBlockKey[] = ['about', 'policies', 'hoursContact', 'services'];
    return [...head, ...PAGE_BLOCK_KEYS.filter(key => !head.includes(key))];
  }
  if (style.portfolioFirst && !isClassicCombined(style)) {
    return ['photos', ...PAGE_BLOCK_KEYS.filter(key => key !== 'photos')];
  }
  return [...PAGE_BLOCK_KEYS];
}

/** A saved order as read from the database: anything unusable is no order. */
export function normalizeSectionOrder(raw: unknown): PageBlockKey[] | null {
  if (!Array.isArray(raw)) return null;
  const keys: PageBlockKey[] = [];
  for (const item of raw) {
    if (isBlockKey(item) && !keys.includes(item)) keys.push(item);
  }
  return keys.length > 0 ? keys : null;
}

/**
 * The order the page shows: the style's own with no saved order; otherwise
 * the saved one, with anything it doesn't name added in the style's order
 * (so a section added later still shows). On Classic, Policies sits straight
 * after About, as they are one card.
 */
export function resolveBlockOrder(saved: readonly PageBlockKey[] | null, style: PageStyle): PageBlockKey[] {
  const own = styleBlockOrder(style);
  if (!saved) return own;
  const order: PageBlockKey[] = [];
  for (const key of saved) if (isBlockKey(key) && !order.includes(key)) order.push(key);
  for (const key of own) if (!order.includes(key)) order.push(key);
  if (isClassicCombined(style)) {
    const withoutPolicies: PageBlockKey[] = order.filter(key => key !== 'policies');
    withoutPolicies.splice(withoutPolicies.indexOf('about') + 1, 0, 'policies');
    return withoutPolicies;
  }
  return order;
}

/**
 * Blocks that keep their place whatever the order: About on a style that
 * puts it in the top, and the policy pictures when they're the Story circle
 * at the top or, on Classic, a button on the About card.
 */
export function pinnedBlocks(style: PageStyle, policyPlacement: PolicyPicturePlacement): PageBlockKey[] {
  const pinned: PageBlockKey[] = [];
  if (style.aboutInHero) pinned.push('about');
  if (policyPlacement === 'top' || isClassicCombined(style)) pinned.push('policyPictures');
  return pinned;
}

/** A row in Branding's list: a block, or Classic's About and Policies card. */
export type SectionRowKey = PageBlockKey | 'aboutPolicies';

export function toRows(order: readonly PageBlockKey[], style: PageStyle): SectionRowKey[] {
  if (!isClassicCombined(style)) return [...order];
  return order.flatMap<SectionRowKey>(key => (key === 'about' ? ['aboutPolicies'] : key === 'policies' ? [] : [key]));
}

export function fromRows(rows: readonly SectionRowKey[], style: PageStyle): PageBlockKey[] {
  const order = rows.flatMap<PageBlockKey>(row => (row === 'aboutPolicies' ? ['about', 'policies'] : [row]));
  return isClassicCombined(style) ? resolveBlockOrder(order, style) : order;
}

function expand(order: readonly PageBlockKey[], isLinkOnly: boolean): PageSectionKey[] {
  return order.flatMap(key => (key === 'services' && isLinkOnly ? ['specialities' as const] : BLOCK_SECTIONS[key]));
}

/**
 * For styles whose colours step down the page (Latte, Torn Paper, Velvet's
 * tab sides): each section mapped to the section whose place it now holds,
 * so the nth section on the page takes the colour the nth has always had.
 * Undefined when the order is the style's own, so nothing changes.
 */
export function sectionSlots(
  order: readonly PageBlockKey[],
  style: PageStyle,
  isLinkOnly: boolean,
): Partial<Record<PageSectionKey, PageSectionKey>> | undefined {
  const own = styleBlockOrder(style);
  if (order.length === own.length && order.every((key, index) => key === own[index])) return undefined;
  const placed = expand(order, isLinkOnly);
  const places = expand(own, isLinkOnly);
  const slots: Partial<Record<PageSectionKey, PageSectionKey>> = {};
  placed.forEach((section, index) => {
    const place = places[index];
    if (place) slots[section] = place;
  });
  return slots;
}
