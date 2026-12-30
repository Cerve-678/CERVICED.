import { HOME_RING_SECTIONS } from '../features/home/ProfileUpkeepPair';
import { CATEGORY_ORDER } from '../utils/beautyProfileStats';

describe("Home's Beauty Profile card", () => {
  it('draws a small ring only for the five look sections, not all nine', () => {
    expect(HOME_RING_SECTIONS).toEqual(['skin', 'hair', 'nails', 'lashesBrows', 'makeup']);
    expect(HOME_RING_SECTIONS.length).toBeLessThan(CATEGORY_ORDER.length);
    for (const key of HOME_RING_SECTIONS) expect(CATEGORY_ORDER).toContain(key);
  });
});
