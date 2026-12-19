/** iOS never shrinks a fitted text below this (RCTTextLayoutManager's default). */
export const MIN_FITTED_FONT_SIZE = 4;

/**
 * The largest scale, from 1 down, at which a text fits, found by halving the
 * range the way iOS does. 1 when it already fits.
 */
export function largestFittingScale(fits: (scale: number) => boolean, fontSize: number): number {
  if (!(fontSize > MIN_FITTED_FONT_SIZE) || fits(1)) return 1;
  let fitting = MIN_FITTED_FONT_SIZE / fontSize;
  let tooBig = 1;
  while (tooBig - fitting > 0.005) {
    const middle = (fitting + tooBig) / 2;
    if (fits(middle)) fitting = middle;
    else tooBig = middle;
  }
  return fitting;
}
