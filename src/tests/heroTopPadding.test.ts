import {
  HERO_GAP_UNDER_BUTTONS,
  HERO_TOP_PADDING,
  heroTopPadding,
} from '../features/providers/page/heroTopPadding';

// An iPhone with the Dynamic Island: 59pt status bar + 44pt bar.
const ISLAND_HEADER = 59 + 44;

describe('heroTopPadding', () => {
  it('starts every page a gap under the buttons', () => {
    expect(heroTopPadding(ISLAND_HEADER)).toBe(ISLAND_HEADER + HERO_GAP_UNDER_BUTTONS);
  });

  it('never starts higher than usual on a phone with a short header', () => {
    expect(heroTopPadding(20 + 44)).toBe(HERO_TOP_PADDING);
  });

  it('keeps the usual start where nothing sits over the page', () => {
    expect(heroTopPadding(undefined)).toBe(HERO_TOP_PADDING);
  });
});
