import { Platform } from 'react-native';

/** An oval glow's centre and reach, as shares of the shape it fills (0 to 1). */
export interface Oval { cx: number; cy: number; rx: number; ry: number }

/**
 * The props for a RadialGradient that's wider than it is tall (or the other
 * way). The phone takes a separate width and height; a browser has no such
 * thing and silently drew a half-size circle instead, so a Glow top came out
 * as a narrow beam with a hard edge on the website (owner, 2026-12-19). There
 * the same oval is a circle of 1, stretched and moved into place.
 */
export function ovalGradient({ cx, cy, rx, ry }: Oval) {
  if (Platform.OS === 'web') {
    return { cx: 0, cy: 0, r: 1, fx: 0, fy: 0, gradientTransform: `translate(${cx} ${cy}) scale(${rx} ${ry})` };
  }
  const share = (n: number) => `${n * 100}%`;
  return { cx: share(cx), cy: share(cy), rx: share(rx), ry: share(ry), fx: share(cx), fy: share(cy) };
}
