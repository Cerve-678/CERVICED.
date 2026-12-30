// The order of Home's sections below Choose a service (owner, 2026-12-29:
// "the mix"; order picked 2026-12-30).
//
// The owner's order comes first, in HOME_ORDER. For a man (or a client who
// picked Men's services), Men moves up to second, straight under Your
// providers. Browse by provider is always last. Everything else comes between,
// in a new order each time Home opens. A section with nothing to show for this
// client is skipped and the next one moves up.
//
// Men and Kids never sit next to each other (owner, 2026-12-29): if the
// sections between them are all empty, Men moves one further down.
//
// Pure and seeded, so the same seed and sections always give the same order:
// Home keeps one seed per visit and draws a new one when it's covered.

export const MIX_MALE = 'male';
export const MIX_KIDS = 'kids';
export const MIX_PROFILE = 'profile';
export const MIX_OCCASION = 'occasion';
export const MORE_OCCASIONS = 'moreOccasions';

/** The owner's order (2026-12-30), top first. */
export const HOME_ORDER: readonly string[] = [
  'yourProviders',
  // The soonest occasion panel (New Year's Eve), under Your providers (owner,
  // 2026-12-30: it used to sit above them).
  MIX_OCCASION,
  'popular',
  // Artists who take bookings in the app, before the listings (owner, 2026-12-30).
  'onCerviced',
  'artists',
  'recentlyViewed',
  // The client's own city when it isn't London (Around Manchester).
  'around',
  MIX_KIDS,
  // A second occasion panel on at the same time as the top one (Back to
  // school beside New Year's Eve): here, apart from it (owner, 2026-12-30).
  MORE_OCCASIONS,
  'recommended',
  // Beauty Profile & maintenance, then Collections straight under it (owner,
  // 2026-12-30). Home draws the two as one section when the pair shows; this
  // spot is for Collections on its own, so it never joins the shuffle.
  MIX_PROFILE,
  'collections',
  'nearYou',
  // Around London, for everyone, under Near you (owner, 2026-12-30).
  'aroundLondon',
  MIX_MALE,
];
/** Always last, in this order. */
export const HOME_LAST_SECTIONS: readonly string[] = ['browse'];
/** For a man, Men goes straight under this one (first when it isn't there). */
export const MALE_SPOT_AFTER = 'yourProviders';

export interface HomeMixInput {
  /** Every section with something to show, in any order. */
  keys: readonly string[];
  /** Whether Men's services are aimed at this client. */
  maleRelevant: boolean;
  seed: number;
}

/** A small seeded random number generator (mulberry32), 0 ≤ n < 1. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

export function orderHomeMix({ keys, maleRelevant, seed }: HomeMixInput): string[] {
  const unique = Array.from(new Set(keys));
  const present = new Set(unique);
  const top = HOME_ORDER.filter(key => present.has(key));
  const last = HOME_LAST_SECTIONS.filter(key => present.has(key));
  const fixed = new Set([...top, ...last]);
  const middle = shuffled(unique.filter(key => !fixed.has(key)), seededRandom(seed));
  const out = [...top, ...middle, ...last];

  const move = (to: number) => {
    out.splice(out.indexOf(MIX_MALE), 1);
    // Never below Browse by provider.
    out.splice(Math.min(to, out.length - last.length), 0, MIX_MALE);
  };
  if (maleRelevant && present.has(MIX_MALE)) move(present.has(MALE_SPOT_AFTER) ? out.indexOf(MALE_SPOT_AFTER) + 1 : 0);
  if (present.has(MIX_MALE) && present.has(MIX_KIDS) && Math.abs(out.indexOf(MIX_MALE) - out.indexOf(MIX_KIDS)) < 2) {
    // Next to each other: Men goes one past Kids.
    const kids = out.indexOf(MIX_KIDS);
    const male = out.indexOf(MIX_MALE);
    move(male < kids ? kids + 1 : kids + 2);
  }
  // The second occasion panel never sits straight under the first: that's
  // what it's kept apart from.
  const more = out.indexOf(MORE_OCCASIONS);
  if (more > 0 && out[more - 1] === MIX_OCCASION && out.length - last.length > more + 1) {
    out.splice(more, 1);
    out.splice(Math.min(more + 2, out.length - last.length), 0, MORE_OCCASIONS);
  }
  return out;
}

/** A fresh seed for a new visit. */
export function newMixSeed(): number {
  return Math.floor(Math.random() * 4294967296);
}

/**
 * Within one visit, sections already on screen keep their places when another
 * one arrives late (Recently viewed, say): the newcomer goes where the fresh
 * order would put it, and nothing else moves.
 */
export function keepMixOrder(previous: readonly string[], fresh: readonly string[]): string[] {
  const present = new Set(fresh);
  const out = previous.filter(key => present.has(key));
  const kept = new Set(out);
  fresh.forEach((key, index) => {
    if (kept.has(key)) return;
    out.splice(Math.min(index, out.length), 0, key);
    kept.add(key);
  });
  return out;
}
