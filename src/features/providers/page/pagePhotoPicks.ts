// src/features/providers/page/pagePhotoPicks.ts
//
// Which of their photos fill the photo spots further down a page (owner,
// 2026-12-19: "wherever an image shows up I should be able to pick it"). The
// top's photos are picked in Your Photos (heroPhotos.ts); these are the rest:
// the "Tag me" photos at the foot, After Dark's About and policies photos,
// and the phone beside Glaze's menu. Chosen in the Preview's Options drawer,
// stored in providers.page_photo_picks as portfolio ids per spot. A spot
// left unpicked, or a picked photo since deleted, fills the way it always
// has, so no spot is ever empty for a provider with a portfolio.

import type { PageStyle } from '../../../constants/pageStyles';

/** A photo spot below the top of the page. One choice serves every style
 *  that has the spot: "Tag me" is the same pick on Zebra and on Reel. */
export type PagePhotoSpot = 'tagMe' | 'about' | 'policies' | 'menu';

export const PAGE_PHOTO_SPOTS: readonly PagePhotoSpot[] = ['tagMe', 'about', 'policies', 'menu'];

/** The most photos a spot shows on any style; Branding saves no more. The
 *  database holds the same limit. */
export const PAGE_PHOTO_SPOT_MAX: Readonly<Record<PagePhotoSpot, number>> = {
  tagMe: 2,
  about: 2,
  policies: 1,
  menu: 4,
};

/** Each spot's picks: portfolio ids in the order tapped. */
export type PagePhotoPicks = Partial<Record<PagePhotoSpot, string[]>>;

const SPOT_SET: ReadonlySet<string> = new Set(PAGE_PHOTO_SPOTS);
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The picks as read from the database: unknown spots and anything that isn't
 *  a portfolio id are left out, repeats once, each spot to its limit; no picks
 *  at all is null. */
export function normalizePagePhotoPicks(raw: unknown): PagePhotoPicks | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const picks: PagePhotoPicks = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!SPOT_SET.has(key) || !Array.isArray(value)) continue;
    const spot = key as PagePhotoSpot;
    const ids = [...new Set(value.filter((id): id is string => typeof id === 'string' && UUID.test(id)))]
      .slice(0, PAGE_PHOTO_SPOT_MAX[spot]);
    if (ids.length > 0) picks[spot] = ids;
  }
  return Object.keys(picks).length > 0 ? picks : null;
}

/** One spot's picks changed; an empty list takes the spot out, and no picks
 *  left at all is null, as the database keeps it. */
export function withSpotPicks(picks: PagePhotoPicks | null, spot: PagePhotoSpot, ids: readonly string[]): PagePhotoPicks | null {
  const next: PagePhotoPicks = { ...(picks ?? {}) };
  const kept = [...new Set(ids)].slice(0, PAGE_PHOTO_SPOT_MAX[spot]);
  if (kept.length > 0) next[spot] = kept;
  else delete next[spot];
  return Object.keys(next).length > 0 ? next : null;
}

/** The photo spots this style draws, with how many photos each shows here,
 *  in the order they come down the page. `selfies` is the sign-off switch
 *  (Branding → Layout), which adds the "Tag me" foot to any style. */
export function pagePhotoSpots(style: PageStyle, selfies = !!style.selfieSignOff): { spot: PagePhotoSpot; count: number }[] {
  const spots: { spot: PagePhotoSpot; count: number }[] = [];
  if (style.afterDarkPage) spots.push({ spot: 'about', count: 2 });
  if (style.glazePage) spots.push({ spot: 'menu', count: 4 });
  if (style.afterDarkPage) spots.push({ spot: 'policies', count: 1 });
  // The foot: the sign-off, Cocoa and Reel show two; the others one.
  const tagMe = selfies || style.cocoaPage || style.reelPage ? 2
    : style.zebraPage || style.afterDarkPage || style.plushPage || style.glazePage || style.pinstripePage ? 1
      : 0;
  if (tagMe > 0) spots.push({ spot: 'tagMe', count: tagMe });
  return spots;
}

/**
 * A spot's photos on the page: the picks that still exist, in the order
 * tapped, then the spot's usual photos (`fallback`) that weren't picked. The
 * caller cuts it to however many the spot shows.
 */
export function spotPhotos(
  items: readonly { id: string; image_url?: string | null }[],
  picks: PagePhotoPicks | null | undefined,
  spot: PagePhotoSpot,
  fallback: readonly string[],
): string[] {
  const byId = new Map(items.map(item => [item.id, item.image_url]));
  const picked = (picks?.[spot] ?? [])
    .map(id => byId.get(id))
    .filter((uri): uri is string => !!uri);
  return [...new Set([...picked, ...fallback])];
}

/** Just the picked photos that still exist, for spots whose usual photo
 *  isn't simply the next in line (Glaze's "Tag me", the menu tiles). */
export function pickedSpotPhotos(
  items: readonly { id: string; image_url?: string | null }[],
  picks: PagePhotoPicks | null | undefined,
  spot: PagePhotoSpot,
): string[] {
  return spotPhotos(items, picks, spot, []);
}
