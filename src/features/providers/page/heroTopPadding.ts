/** Where every page's top starts where nothing sits over it, and the least
 *  it ever starts at: clear of the status bar on most phones. */
export const HERO_TOP_PADDING = 100;

/** How far under the back, bookmark and share buttons a page's top starts. */
export const HERO_GAP_UNDER_BUTTONS = 16;

/**
 * How far down the screen the top of a provider's page starts.
 *
 * `headerBottom` is where the app's back, bookmark and share buttons end,
 * measured from the top of the screen; leave it out where nothing sits over
 * the page (the website, Branding's preview, the owner's own preview).
 *
 * Every page starts under the buttons, whatever its top (user, 2026-12-09:
 * the pages blocked the buttons). Until then only the tops that ran out to
 * the sides moved, and a centred logo or name sat between the buttons, which
 * still covered them on the taller iPhones. A small-notch phone keeps the
 * usual start.
 */
export function heroTopPadding(headerBottom: number | undefined): number {
  if (headerBottom === undefined) return HERO_TOP_PADDING;
  return Math.max(HERO_TOP_PADDING, headerBottom + HERO_GAP_UNDER_BUTTONS);
}
