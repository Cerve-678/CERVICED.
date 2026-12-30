// Where the growing search bar is at each point of Home's search grow
// (SearchGrowOverlay), as plain maths so it can be tested.
//
// The icon pops first (PopPressable on Home), then grows straight into the
// bar: every edge moves at once from the icon to Search's bar, with no drop
// (owner, 2026-12-30: "still drops when tapped instead of pop or bounce").

import type { ScreenRect } from './searchBarRect';

export interface GrowFrame {
  left: number;
  top: number;
  width: number;
  height: number;
  // 0 while it's still the icon's circle, 1 once it's the full bar.
  open: number;
}

function clamp01(n: number): number {
  'worklet';
  return n < 0 ? 0 : n > 1 ? 1 : n;
}

export function searchGrowFrame(from: ScreenRect, to: ScreenRect, progress: number): GrowFrame {
  'worklet';
  const open = clamp01(progress);
  return {
    left: from.x + (to.x - from.x) * open,
    top: from.y + (to.y - from.y) * open,
    width: from.width + (to.width - from.width) * open,
    height: from.height + (to.height - from.height) * open,
    open,
  };
}
