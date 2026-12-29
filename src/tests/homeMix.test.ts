import {
  MIX_KIDS,
  MIX_LATE_WINDOW,
  MIX_MALE,
  MIX_MALE_KIDS_GAP,
  MIX_PROFILE,
  MIX_PROFILE_NOT_BEFORE,
  keepMixOrder,
  orderHomeMix,
} from '../features/home/homeMix';

// The mockup's sections, less Male, Kids and the Beauty Profile.
const BASE = [
  'available', 'nearYou', 'rails', 'popular', 'artists', 'topRated', 'london',
  'bookAgain', 'yourProviders', 'collections', 'recentlyViewed', 'browse',
];
const ALL = [...BASE, MIX_MALE, MIX_KIDS, MIX_PROFILE];

function run(seed: number, maleRelevant = false, kidsRelevant = false, keys: readonly string[] = ALL) {
  return orderHomeMix({ keys, maleRelevant, kidsRelevant, seed });
}

describe('orderHomeMix', () => {
  it('keeps every section exactly once', () => {
    for (let seed = 0; seed < 200; seed++) {
      const order = run(seed);
      expect(order.slice().sort()).toEqual(ALL.slice().sort());
    }
  });

  it('gives the same order for the same seed, and different orders across seeds', () => {
    expect(run(42)).toEqual(run(42));
    const distinct = new Set(Array.from({ length: 20 }, (_, seed) => run(seed).join('|')));
    expect(distinct.size).toBeGreaterThan(15);
  });

  it('never puts Male and Kids services close together', () => {
    for (const [male, kids] of [[false, false], [true, false], [false, true], [true, true]] as const) {
      for (let seed = 0; seed < 300; seed++) {
        const order = run(seed, male, kids);
        expect(Math.abs(order.indexOf(MIX_MALE) - order.indexOf(MIX_KIDS))).toBeGreaterThanOrEqual(MIX_MALE_KIDS_GAP);
      }
    }
  });

  it('brings a section aimed at the client into the first third, and sends one that is not to the foot', () => {
    for (let seed = 0; seed < 300; seed++) {
      const order = run(seed, true, false);
      expect(order.indexOf(MIX_MALE)).toBeLessThan(Math.ceil(ALL.length / 3));
      expect(order.indexOf(MIX_KIDS)).toBeGreaterThanOrEqual(ALL.length - MIX_LATE_WINDOW);
    }
  });

  it('never opens with the Beauty Profile', () => {
    for (let seed = 0; seed < 300; seed++) {
      expect(run(seed).indexOf(MIX_PROFILE)).toBeGreaterThanOrEqual(MIX_PROFILE_NOT_BEFORE);
    }
  });

  it('copes with only a few sections', () => {
    expect(run(1, false, false, [MIX_MALE, MIX_KIDS]).sort()).toEqual([MIX_KIDS, MIX_MALE]);
    expect(run(1, true, true, [MIX_PROFILE])).toEqual([MIX_PROFILE]);
    expect(run(1, false, false, [])).toEqual([]);
  });
});

describe('keepMixOrder', () => {
  it('keeps the sections on screen where they are and fits a late one in', () => {
    expect(keepMixOrder(['a', 'b', 'c'], ['c', 'x', 'a', 'b'])).toEqual(['a', 'x', 'b', 'c']);
  });

  it('drops a section that has gone', () => {
    expect(keepMixOrder(['a', 'b', 'c'], ['c', 'a'])).toEqual(['a', 'c']);
  });

  it('is the fresh order when nothing was on screen', () => {
    expect(keepMixOrder([], ['c', 'a', 'b'])).toEqual(['c', 'a', 'b']);
  });
});
