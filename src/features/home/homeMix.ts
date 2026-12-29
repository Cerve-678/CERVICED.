// The order of Home's sections below Choose a service (owner, 2026-12-29:
// "the mix"). A new order each time Home opens, under a few rules:
//
// - Male and Kids services are never close together: at least
//   MIX_MALE_KIDS_GAP sections apart.
// - A section aimed at this client (Male for a man, Kids for a parent) comes
//   in the first third; one that isn't comes near the foot, never hidden.
// - The Beauty Profile pair is never among the first MIX_PROFILE_NOT_BEFORE.
// - Two area rows (East London, South London...) never sit side by side.
//
// Pure and seeded, so the same seed and sections always give the same order:
// Home keeps one seed per visit and draws a new one when it's covered.

export const MIX_MALE_KIDS_GAP = 4;
export const MIX_PROFILE_NOT_BEFORE = 3;
/** "Near the foot": within this many places of the end. */
export const MIX_LATE_WINDOW = 5;

export const MIX_MALE = 'male';
export const MIX_KIDS = 'kids';
export const MIX_PROFILE = 'profile';
/** Area rows are keyed `area:<key>`. */
export const MIX_AREA_PREFIX = 'area:';

export interface HomeMixInput {
  /** Every section with something to show, in any order. */
  keys: readonly string[];
  /** Whether Male / Kids services are aimed at this client. */
  maleRelevant: boolean;
  kidsRelevant: boolean;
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

function pick(options: readonly number[], random: () => number): number | undefined {
  return options.length === 0 ? undefined : options[Math.floor(random() * options.length)];
}

const isArea = (key: string | undefined): boolean => Boolean(key?.startsWith(MIX_AREA_PREFIX));

function areasTouch(order: readonly string[]): boolean {
  return order.some((key, i) => i > 0 && isArea(key) && isArea(order[i - 1]));
}

/** Where an audience section may go: early, late, or anywhere. */
function allowedSpots(n: number, relevant: boolean, taken: ReadonlySet<number>): number[] {
  const spots: number[] = [];
  const firstThird = Math.max(1, Math.ceil(n / 3));
  const lateFrom = Math.max(0, n - MIX_LATE_WINDOW);
  for (let i = 0; i < n; i++) {
    if (taken.has(i)) continue;
    if (relevant ? i < firstThird : i >= lateFrom) spots.push(i);
  }
  return spots;
}

export function orderHomeMix({ keys, maleRelevant, kidsRelevant, seed }: HomeMixInput): string[] {
  const random = seededRandom(seed);
  const unique = Array.from(new Set(keys));
  const n = unique.length;
  const hasMale = unique.includes(MIX_MALE);
  const hasKids = unique.includes(MIX_KIDS);
  const hasProfile = unique.includes(MIX_PROFILE);
  const free = unique.filter(key => key !== MIX_MALE && key !== MIX_KIDS && key !== MIX_PROFILE);

  // The fixed places first: Male, then Kids at least the gap away from it,
  // then the Beauty Profile.
  const slots: (string | undefined)[] = new Array(n).fill(undefined);
  const taken = new Set<number>();
  let malePos: number | undefined;
  if (hasMale) {
    malePos = pick(allowedSpots(n, maleRelevant, taken), random) ?? 0;
    slots[malePos] = MIX_MALE;
    taken.add(malePos);
  }
  if (hasKids) {
    const farEnough = (i: number) => malePos === undefined || Math.abs(i - malePos) >= MIX_MALE_KIDS_GAP;
    const freeSpots = Array.from({ length: n }, (_, i) => i).filter(i => !taken.has(i));
    // Where it's meant to go; failing that (both near the foot, say), the
    // nearest wider stretch: the first or last third; failing that, anywhere.
    const third = Math.max(1, Math.ceil(n / 3));
    const wider = freeSpots.filter(i => (kidsRelevant ? i < 2 * third : i >= n - third - MIX_LATE_WINDOW));
    let kidsPos =
      pick(allowedSpots(n, kidsRelevant, taken).filter(farEnough), random) ??
      pick(wider.filter(farEnough), random) ??
      pick(freeSpots.filter(farEnough), random);
    if (kidsPos === undefined) {
      // Too few sections to keep the gap where it's meant to go: as far from
      // Male as any free place allows.
      const anyFree = Array.from({ length: n }, (_, i) => i).filter(i => !taken.has(i));
      kidsPos = anyFree.reduce((best, i) => (Math.abs(i - (malePos ?? 0)) > Math.abs(best - (malePos ?? 0)) ? i : best), anyFree[0]!);
    }
    slots[kidsPos] = MIX_KIDS;
    taken.add(kidsPos);
  }
  if (hasProfile) {
    const later = Array.from({ length: n }, (_, i) => i).filter(i => !taken.has(i) && i >= Math.min(MIX_PROFILE_NOT_BEFORE, n - 1));
    const anyFree = Array.from({ length: n }, (_, i) => i).filter(i => !taken.has(i));
    const pos = pick(later, random) ?? anyFree[anyFree.length - 1]!;
    slots[pos] = MIX_PROFILE;
    taken.add(pos);
  }

  // Then everything else, reshuffled a few times if two area rows touch.
  const fill = (order: readonly string[]) => {
    const out = slots.slice();
    let next = 0;
    for (let i = 0; i < n; i++) if (out[i] === undefined) out[i] = order[next++];
    return out as string[];
  };
  let best = fill(shuffled(free, random));
  for (let attempt = 0; attempt < 30 && areasTouch(best); attempt++) best = fill(shuffled(free, random));
  return best;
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
