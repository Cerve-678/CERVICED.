// Where Search's own search bar sits on screen, so Home's search icon can
// grow into exactly that spot before Search opens (SearchGrowOverlay).
//
// Search reports the bar's real position the first time it lays out; until
// then (the very first open after launch) the spot is worked out from the
// header the bar sits under. A remembered spot is only trusted while the
// window is the width it was measured at, so turning the phone can't send
// the grow somewhere stale.

export interface ScreenRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// Matches SearchScreen's styles: searchWrap pads 16 each side and 12 on
// top, and the bar is about 40pt tall (10pt padding round a 15pt line).
const SIDE_INSET = 16;
const GAP_UNDER_HEADER = 12;
const BAR_HEIGHT_GUESS = 40;
// The native stack header's own height under the status bar.
const HEADER_HEIGHT = { ios: 44, other: 56 } as const;

let remembered: ScreenRect | null = null;

export function rememberSearchBarRect(rect: ScreenRect): void {
  if (rect.width > 0 && rect.height > 0) remembered = rect;
}

export function forgetSearchBarRect(): void {
  remembered = null;
}

export function searchBarRectGuess(windowWidth: number, topInset: number, os: string): ScreenRect {
  const header = os === 'ios' ? HEADER_HEIGHT.ios : HEADER_HEIGHT.other;
  return {
    x: SIDE_INSET,
    y: topInset + header + GAP_UNDER_HEADER,
    width: windowWidth - SIDE_INSET * 2,
    height: BAR_HEIGHT_GUESS,
  };
}

export function searchBarTarget(windowWidth: number, topInset: number, os: string): ScreenRect {
  if (remembered && Math.abs(remembered.width - (windowWidth - SIDE_INSET * 2)) < 1) return remembered;
  return searchBarRectGuess(windowWidth, topInset, os);
}
