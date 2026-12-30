import { fitInside } from '../components/TapOutPhotoPage';

describe('fitInside', () => {
  it('fills the page until the photo has loaded', () => {
    expect(fitInside(390, 700, null)).toEqual({ width: 390, height: 700 });
  });

  it('draws a wide photo the full width, leaving room above and below to tap out', () => {
    expect(fitInside(390, 700, 0.5)).toEqual({ width: 390, height: 195 });
  });

  it('draws a tall photo the full height, leaving room either side to tap out', () => {
    expect(fitInside(390, 700, 2)).toEqual({ width: 350, height: 700 });
  });
});
