import {
  HOME_ORDER,
  MIX_KIDS,
  MIX_MALE,
  MIX_OCCASION,
  MIX_PROFILE,
  MORE_OCCASIONS,
  keepMixOrder,
  orderHomeMix,
} from '../features/home/homeMix';

// Every section Home can show.
const SHUFFLED = ['available', 'rails', 'topRated', 'bookAgain', 'offers'];
const ALL = [...HOME_ORDER, ...SHUFFLED, 'browse'];

function run(seed: number, maleRelevant = false, keys: readonly string[] = ALL) {
  return orderHomeMix({ keys, maleRelevant, seed });
}

describe('orderHomeMix', () => {
  it('keeps every section exactly once', () => {
    for (let seed = 0; seed < 200; seed++) {
      for (const male of [false, true]) {
        expect(run(seed, male).slice().sort()).toEqual(ALL.slice().sort());
      }
    }
  });

  it('follows the owner\'s order (2026-12-30), then the shuffled rest, with Browse by provider last', () => {
    for (let seed = 0; seed < 200; seed++) {
      const order = run(seed);
      expect(order.slice(0, HOME_ORDER.length)).toEqual([
        'yourProviders', MIX_OCCASION, 'popular', 'onCerviced', 'artists', 'recentlyViewed', 'around',
        MIX_KIDS, 'moreOccasions', 'recommended', MIX_PROFILE, 'collections', 'nearYou', 'aroundLondon', MIX_MALE,
      ]);
      expect(order.slice(HOME_ORDER.length, -1).sort()).toEqual(SHUFFLED.slice().sort());
      expect(order[order.length - 1]).toBe('browse');
    }
  });

  it('shuffles the rest with the seed: the same seed gives the same order', () => {
    expect(run(42)).toEqual(run(42));
    const distinct = new Set(Array.from({ length: 20 }, (_, seed) => run(seed).join('|')));
    expect(distinct.size).toBeGreaterThan(10);
  });

  it('moves Men up to second for a man', () => {
    const order = run(3, true);
    expect(order.slice(0, 3)).toEqual(['yourProviders', MIX_MALE, MIX_OCCASION]);
    expect(run(3).slice(0, 3)).toEqual(['yourProviders', MIX_OCCASION, 'popular']);
    expect(run(3, true, ALL.filter(key => key !== 'yourProviders'))[0]).toBe(MIX_MALE);
  });

  it('skips a section with nothing to show and moves the next one up', () => {
    const keys = ALL.filter(key => !['yourProviders', MIX_OCCASION, 'artists', 'browse'].includes(key));
    const order = run(7, false, keys);
    expect(order.slice(0, 3)).toEqual(['popular', 'onCerviced', 'recentlyViewed']);
  });

  it('never puts Men and Kids next to each other', () => {
    const lists = [
      ALL,
      ALL.filter(key => !['recommended', MIX_PROFILE, 'nearYou'].includes(key)),
      [MIX_KIDS, MIX_MALE, 'available', 'browse'],
      ['yourProviders', 'popular', 'artists', 'recentlyViewed', 'around', MIX_KIDS, MIX_MALE, 'available', 'browse'],
    ];
    for (const keys of lists) {
      for (const male of [false, true]) {
        for (let seed = 0; seed < 50; seed++) {
          const order = run(seed, male, keys);
          expect(Math.abs(order.indexOf(MIX_MALE) - order.indexOf(MIX_KIDS))).toBeGreaterThanOrEqual(2);
          expect(order[order.length - 1]).toBe('browse');
        }
      }
    }
  });

  it('never puts a second occasion panel straight under the top one (owner, 2026-12-30)', () => {
    for (let seed = 0; seed < 50; seed++) {
      const order = run(seed, false, [MIX_OCCASION, MORE_OCCASIONS, 'available', 'topRated', 'browse']);
      expect(order.indexOf(MORE_OCCASIONS)).not.toBe(order.indexOf(MIX_OCCASION) + 1);
    }
    expect(run(1, false, [MIX_OCCASION, MORE_OCCASIONS, 'browse'])).toEqual([MIX_OCCASION, MORE_OCCASIONS, 'browse']);
    expect(run(1, false, ALL).indexOf(MORE_OCCASIONS)).toBe(HOME_ORDER.indexOf(MORE_OCCASIONS));
  });

  it('keeps Collections under Beauty Profile and Around London under Near you, never shuffled (owner, 2026-12-30)', () => {
    for (let seed = 0; seed < 50; seed++) {
      const order = run(seed);
      expect(order.indexOf('collections')).toBe(order.indexOf(MIX_PROFILE) + 1);
      expect(order.indexOf('aroundLondon')).toBe(order.indexOf('nearYou') + 1);
      // Without the profile pair, Collections still takes its spot.
      const noProfile = run(seed, false, ALL.filter(key => key !== MIX_PROFILE));
      expect(noProfile.indexOf('collections')).toBe(noProfile.indexOf('recommended') + 1);
    }
  });

  it('copes with only a few sections', () => {
    expect(run(1, false, [MIX_MALE, MIX_KIDS]).sort()).toEqual([MIX_KIDS, MIX_MALE]);
    expect(run(1, true, [MIX_PROFILE])).toEqual([MIX_PROFILE]);
    expect(run(1, false, [])).toEqual([]);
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
    expect(keepMixOrder([], ['b', 'a'])).toEqual(['b', 'a']);
  });
});
