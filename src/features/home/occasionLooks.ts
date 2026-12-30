// Which looks Home's occasion panel shows (owner, 2026-12-30; design in
// docs/superpowers/specs/2026-12-30-home-occasion-panel-design.md).
//
// One card per treatment the occasion lists (src/config/occasions.ts), each
// a 2×2 grid of real services a client can book. Drawn fresh each visit from
// Home's per-visit seed, so the same visit keeps the same looks. Within a
// card every artist gets a turn before anyone gets a second, so a card is
// four different artists when there are four, and repeats only when there
// aren't.
//
// A card needs OCCASION_MIN_LOOKS looks to show; the panel needs
// OCCASION_MIN_CARDS cards, or it hides (one, for an occasion with only one
// treatment, like Back to school).

import type { DiscoverServiceWithProvider, ServiceCategory } from '../../types/database';
import { seededRandom } from './homeMix';

/** One read for all of an occasion's treatments, newest first. */
export const OCCASION_SERVICE_LIMIT = 200;
export const OCCASION_LOOKS_PER_CARD = 4;
export const OCCASION_MIN_LOOKS = 2;
export const OCCASION_MIN_CARDS = 2;

export interface OccasionLook {
  serviceId: string;
  photoUri: string;
  price: number;
  artistId: string;
  artistName: string;
  artistSlug: string;
}

export interface OccasionCard {
  category: ServiceCategory;
  looks: OccasionLook[];
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** A service as a look: its first photo by sort order. Null without a photo
 *  or a price (a free consultation or patch test isn't a look). */
export function lookFromService(service: DiscoverServiceWithProvider): OccasionLook | null {
  const cover = service.service_images.reduce<DiscoverServiceWithProvider['service_images'][number] | null>(
    (first, image) => (first === null || image.sort_order < first.sort_order ? image : first),
    null,
  );
  if (!cover?.url || !(service.price > 0)) return null;
  return {
    serviceId: service.id,
    photoUri: cover.url,
    price: service.price,
    artistId: service.provider.id,
    artistName: service.provider.display_name,
    artistSlug: service.provider.slug,
  };
}

/** Up to `count` looks, one per artist per round, in a seeded order. */
function dealByArtist(looks: readonly OccasionLook[], count: number, random: () => number): OccasionLook[] {
  const byArtist = new Map<string, OccasionLook[]>();
  for (const look of looks) {
    const list = byArtist.get(look.artistId);
    if (list) list.push(look);
    else byArtist.set(look.artistId, [look]);
  }
  // Sorted first, so the same seed gives the same looks whatever order the
  // read returned them in.
  const artists = shuffled([...byArtist.keys()].sort(), random);
  const queues = artists.map(id => shuffled(byArtist.get(id)!.slice().sort((a, b) => a.serviceId.localeCompare(b.serviceId)), random));
  const out: OccasionLook[] = [];
  for (let round = 0; out.length < count; round++) {
    let dealt = false;
    for (const queue of queues) {
      const look = queue[round];
      if (!look) continue;
      out.push(look);
      dealt = true;
      if (out.length === count) break;
    }
    if (!dealt) break;
  }
  return out;
}

/**
 * The panel's cards, in the occasion's order, or [] when fewer than
 * OCCASION_MIN_CARDS have enough looks (fewer than one, for an occasion with
 * only one treatment).
 */
export function pickOccasionCards(
  categories: readonly ServiceCategory[],
  services: readonly DiscoverServiceWithProvider[],
  seed: number,
): OccasionCard[] {
  const random = seededRandom(seed);
  const cards: OccasionCard[] = [];
  for (const category of categories) {
    const looks: OccasionLook[] = [];
    for (const service of services) {
      if (service.service_category?.toUpperCase() !== category) continue;
      const look = lookFromService(service);
      if (look) looks.push(look);
    }
    const picked = dealByArtist(looks, OCCASION_LOOKS_PER_CARD, random);
    if (picked.length < OCCASION_MIN_LOOKS) continue;
    cards.push({ category, looks: picked });
  }
  return cards.length >= Math.min(OCCASION_MIN_CARDS, categories.length) ? cards : [];
}
