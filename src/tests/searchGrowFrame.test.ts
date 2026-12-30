import { searchGrowFrame } from '../features/search/searchGrowFrame';

// Home's 40pt search icon, first of the three header buttons, growing into
// Search's full-width bar on a 390pt-wide phone.
const icon = { x: 222, y: 55, width: 40, height: 40 };
const bar = { x: 16, y: 103, width: 358, height: 41 };

describe("Home's search icon growing into Search's bar", () => {
  it('starts exactly on the icon and ends exactly on the bar', () => {
    expect(searchGrowFrame(icon, bar, 0)).toEqual({ left: 222, top: 55, width: 40, height: 40, open: 0 });
    expect(searchGrowFrame(icon, bar, 1)).toEqual({ left: 16, top: 103, width: 358, height: 41, open: 1 });
  });

  it('grows straight there with no drop first: it is already widening as it moves down', () => {
    const early = searchGrowFrame(icon, bar, 0.2);
    expect(early.width).toBeGreaterThan(icon.width);
    expect(early.top).toBeLessThan(bar.y);
    expect(early.top).toBeGreaterThan(icon.y);
  });

  it('never overshoots either end', () => {
    expect(searchGrowFrame(icon, bar, -0.5).open).toBe(0);
    expect(searchGrowFrame(icon, bar, 1.5).open).toBe(1);
  });
});
