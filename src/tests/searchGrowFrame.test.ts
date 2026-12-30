import { DROP_ENDS, OPEN_STARTS, searchGrowFrame } from '../features/search/searchGrowFrame';

// Home's 40pt search icon, first of the three header buttons, growing into
// Search's full-width bar on a 390pt-wide phone.
const icon = { x: 222, y: 55, width: 40, height: 40 };
const bar = { x: 16, y: 103, width: 358, height: 41 };

describe("Home's search icon growing into Search's bar", () => {
  it('starts exactly on the icon and ends exactly on the bar', () => {
    expect(searchGrowFrame(icon, bar, 0)).toEqual({ left: 222, top: 55, width: 40, height: 40, open: 0 });
    expect(searchGrowFrame(icon, bar, 1)).toEqual({ left: 16, top: 103, width: 358, height: 41, open: 1 });
  });

  it('falls straight down without moving sideways', () => {
    for (let p = 0; p <= OPEN_STARTS; p += 0.05) {
      const frame = searchGrowFrame(icon, bar, p);
      expect(frame.left).toBe(icon.x);
      expect(frame.width).toBe(icon.width);
    }
    expect(searchGrowFrame(icon, bar, DROP_ENDS).top).toBe(bar.y);
  });

  it('opens out both ways from where it landed', () => {
    let last = searchGrowFrame(icon, bar, DROP_ENDS);
    for (let p = DROP_ENDS + 0.05; p <= 1; p += 0.05) {
      const frame = searchGrowFrame(icon, bar, p);
      expect(frame.left).toBeLessThanOrEqual(last.left);
      expect(frame.left + frame.width).toBeGreaterThanOrEqual(last.left + last.width);
      expect(frame.top).toBe(bar.y);
      last = frame;
    }
  });
});
