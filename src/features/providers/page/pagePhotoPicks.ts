// src/features/providers/page/pagePhotoPicks.ts
//
// Which of their photos fill the photo spots further down a page (owner,
// 2026-12-19: "wherever an image shows up I should be able to pick it"). The
// top's photos are picked in Your Photos (heroPhotos.ts); these are the rest:
// the "Tag me" photos at the foot, After Dark's and Linen's About photos,
// After Dark's policies photo,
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
  // After Dark's two taped photos; Linen's two above its About (owner,
  // 2026-12-24: "I also need to be able to pick image above about").
  if (style.afterDarkPage || style.linenPage) spots.push({ spot: 'about', count: 2 });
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

/** Every photo spot's photos, as the page draws them. */
export interface PageSpotPhotoSet {
  /** Their work photos with a picture, in the portfolio's order. */
  work: string[];
  /** The "Tag me" foot on every style that has one: two. */
  tagMe: string[];
  /** After Dark's two taped photos by the About. */
  about: string[];
  /** Just the photos picked for the About: Linen's big photo is their own
   *  photo until one is picked. */
  aboutPicks: string[];
  /** The photo behind After Dark's policies. */
  policies: string | undefined;
  /** Just the photos picked for beside Glaze's menu. */
  menuPicks: string[];
  /** The phone beside Glaze's menu: the picks, then their work from the second on. */
  menu: string[];
  /** Glaze's "Tag me" photo: picked, or the seventh. */
  glazeTagMe: string | undefined;
}

/**
 * Which photo fills each spot, worked out once for the page and for
 * Branding's Preview, so a photo picked in Options shows in both. Each spot
 * takes the picks first, then the first two work photos, as every spot did
 * before it could be picked.
 */
export function pageSpotPhotoSet(
  items: readonly { id: string; image_url?: string | null }[],
  picks: PagePhotoPicks | null | undefined,
): PageSpotPhotoSet {
  const work = items.map(item => item.image_url).filter((uri): uri is string => !!uri);
  const firstTwo = work.slice(0, 2);
  const menuPicks = pickedSpotPhotos(items, picks, 'menu');
  return {
    work,
    tagMe: spotPhotos(items, picks, 'tagMe', firstTwo).slice(0, 2),
    about: spotPhotos(items, picks, 'about', firstTwo).slice(0, 2),
    aboutPicks: pickedSpotPhotos(items, picks, 'about').slice(0, 2),
    policies: pickedSpotPhotos(items, picks, 'policies')[0] ?? firstTwo[1] ?? firstTwo[0],
    menuPicks,
    menu: menuPicks.length > 0 ? [...new Set([...menuPicks, ...work.slice(1)])] : work.slice(1),
    glazeTagMe: pickedSpotPhotos(items, picks, 'tagMe')[0] ?? work[6] ?? work[0],
  };
}

/** The photo for a Glaze menu category with none of its own: one picked for
 *  beside the menu, taking turns, or else one of their work photos. */
export function glazeCategoryStandIn(set: PageSpotPhotoSet, index: number): string | null {
  if (set.work.length === 0) return null;
  return set.menuPicks.length > 0
    ? set.menuPicks[index % set.menuPicks.length] ?? null
    : set.work[(index + 3) % set.work.length] ?? null;
}
