// Where the growing search bar is at each point of Home's search grow
// (SearchGrowOverlay), as plain maths so it can be tested.
//
// It drops, then opens (owner, 2026-12-30: "bar drops down"). The circle
// falls straight down from the icon to the bar's row, staying exactly over
// where it started, and only then spreads out both ways into the full bar.
// It must never move sideways while it falls: an earlier version slid its
// right edge over to the screen's edge on the way down, so the circle swept
// diagonally across the bell and Bookings and looked like it was heading
// the wrong way.

import type { ScreenRect } from './searchBarRect';

// Of the whole run (already eased): the drop takes the first part and the
// opening the rest, overlapping a touch so it never stops dead between them.
export const DROP_ENDS = 0.45;
export const OPEN_STARTS = 0.4;

export interface GrowFrame {
  left: number;
  top: number;
  width: number;
  height: number;
  // 0 while it's still a circle falling, 1 once it's the full bar.
  open: number;
}

function clamp01(n: number): number {
  'worklet';
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

export function searchGrowFrame(from: ScreenRect, to: ScreenRect, progress: number): GrowFrame {
  'worklet';
  const drop = clamp01(progress / DROP_ENDS);
  const open = clamp01((progress - OPEN_STARTS) / (1 - OPEN_STARTS));
  const fromRight = from.x + from.width;
  const toRight = to.x + to.width;
  const left = from.x + (to.x - from.x) * open;
  const right = fromRight + (toRight - fromRight) * open;
  return {
    left,
    top: from.y + (to.y - from.y) * drop,
    width: right - left,
    height: from.height + (to.height - from.height) * drop,
    open,
  };
}
