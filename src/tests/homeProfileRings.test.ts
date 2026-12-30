import { HOME_RING_SECTIONS, profileToDo, profileToDoLine } from '../features/home/ProfileUpkeepPair';
import { CATEGORY_ORDER, computeBeautyProfileStats, type BeautyProfileStats } from '../utils/beautyProfileStats';
import { EMPTY_BEAUTY_DATA } from '../types/beautyProfile';

/** Stats with exactly the given sections filled in. */
function statsWithDone(done: readonly string[]): BeautyProfileStats {
  const stats = computeBeautyProfileStats(EMPTY_BEAUTY_DATA);
  const byCategory = { ...stats.byCategory };
  for (const key of CATEGORY_ORDER) byCategory[key] = { ...byCategory[key], complete: done.includes(key) };
  return { ...stats, byCategory };
}

describe("Home's Beauty Profile card", () => {
  it('draws a small ring only for the five look sections, not all nine', () => {
    expect(HOME_RING_SECTIONS).toEqual(['skin', 'hair', 'nails', 'lashesBrows', 'makeup']);
    expect(HOME_RING_SECTIONS.length).toBeLessThan(CATEGORY_ORDER.length);
    for (const key of HOME_RING_SECTIONS) expect(CATEGORY_ORDER).toContain(key);
  });

  it('says what is still to fill in, in the profile order, naming two and counting the rest (owner, 2026-12-30)', () => {
    const almost = statsWithDone(CATEGORY_ORDER.filter(key => key !== 'nails' && key !== 'makeup'));
    expect(profileToDo(almost)).toEqual(['nails', 'makeup']);
    expect(profileToDoLine(almost)).toBe('Still to do: Nails, Makeup');

    const fresh = statsWithDone([]);
    expect(profileToDoLine(fresh)).toBe('Still to do: Health & safety, Skin and 7 more');

    expect(profileToDoLine(statsWithDone(CATEGORY_ORDER))).toBe('All filled in');
  });
});
