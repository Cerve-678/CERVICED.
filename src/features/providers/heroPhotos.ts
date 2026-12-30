// src/features/providers/heroPhotos.ts
//
// The portfolio photos a page style's hero opens on: Editorial's tilted card
// (1), Bow's photo under the ribbon (1), Snapshot's strip (3) and Hush's
// boxes (3); see pageStyles heroPhotoPickLimit. The provider
// picks them in Branding → Your Photos, stored as portfolio_items.is_featured
// (a column nothing else sets, so no migration). One set of picks serves every style: each takes as many
// as it shows, picks first, then their newest photos fill any slot left, so a
// hero is never empty for a provider who has a portfolio at all. A photo added
// for the top only (in_portfolio = false, owner 2026-12-20) shows when it's
// picked and never fills a slot by itself.

/** The most any hero shows (Moodboard's four prints); Branding saves no more
 *  picks than this. Only the app caps it: is_featured has no limit of its own. */
export const HERO_PHOTO_LIMIT = 4;

/**
 * The photos for the hero, in the order they show: the picks in the order the
 * provider tapped them (hero_order, owner 2026-12-02), then the rest newest
 * first. `items` come newest first (getProviderPortfolio orders featured
 * first, then by date), so a pick saved before hero_order existed keeps that
 * order, after the ordered ones.
 */
export function heroPhotos<T extends { is_featured?: boolean | null; hero_order?: number | null; in_portfolio?: boolean | null | undefined }>(items: readonly T[], limit = HERO_PHOTO_LIMIT): T[] {
  const picked = items
    .map((item, index) => ({ item, index }))
    .filter(({ item }) => item.is_featured)
    .sort((a, b) => (a.item.hero_order ?? Infinity) - (b.item.hero_order ?? Infinity) || a.index - b.index)
    .map(({ item }) => item);
  const rest = items.filter(item => !item.is_featured && item.in_portfolio !== false);
  return [...picked, ...rest].slice(0, limit);
}

/** The photos marked as `picked` (ids in the order tapped), each with its slot,
 *  so heroPhotos shows them in that order. Used while the provider is choosing. */
export function markHeroPicks<T extends { id: string }>(items: readonly T[], picked: readonly string[]): (T & { is_featured: boolean; hero_order: number | null })[] {
  return items.map(item => {
    const slot = picked.indexOf(item.id);
    return { ...item, is_featured: slot >= 0, hero_order: slot >= 0 ? slot + 1 : null };
  });
}

/** The saved picks, in the order they show. */
export function savedHeroPicks<T extends { id: string; is_featured?: boolean | null; hero_order?: number | null; in_portfolio?: boolean | null | undefined }>(items: readonly T[], limit = HERO_PHOTO_LIMIT): string[] {
  return heroPhotos(items, items.length).filter(item => item.is_featured).map(item => item.id).slice(0, limit);
}

/** Picks or un-picks a photo in Branding's picker; one past the limit is refused. */
export function toggleHeroPhotoPick(picked: readonly string[], id: string, limit = HERO_PHOTO_LIMIT): string[] {
  if (picked.includes(id)) return picked.filter(existing => existing !== id);
  if (picked.length >= limit) return [...picked];
  return [...picked, id];
}

/**
 * The photos a provider's page hero actually draws: a style that lets them
 * pick (heroPhotoPickLimit > 0) opens on their picks topped up with the
 * newest; any other style takes the newest three. One rule for the app's
 * profile, its InfoReg preview and the website, so none of them shows a
 * different set. A provider who turned photos off at the top (Branding →
 * Your Photos, `topPhotos` false) gets none on a style that picks them, and
 * the style draws its top without them.
 */
export function heroPhotosForPage<T extends { is_featured?: boolean | null; hero_order?: number | null; in_portfolio?: boolean | null | undefined; image_url?: string | null }>(
  items: readonly T[],
  pickLimit: number,
  topPhotos = true,
): T[] {
  if (pickLimit > 0 && !topPhotos) return [];
  const shown = items.filter(item => item.in_portfolio !== false);
  return (pickLimit > 0 ? heroPhotos(items, pickLimit) : shown.slice(0, 3)).filter(item => !!item.image_url);
}
