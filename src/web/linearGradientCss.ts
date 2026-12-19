// The website's version of the phone's linear gradient, as CSS.
//
// expo-linear-gradient's web build only keeps the DIRECTION from `start` to
// `end`: the colours always run the whole length of the box. On a phone they
// run from `start` to `end` and hold their end colours past them. So a top's
// finish laid out over the part of the page that shows (Sheen's band of
// light, Split's edge, Satin, Pearl) was stretched down the whole page on the
// website, and the band landed behind the content (owner, 2026-12-19: the top
// "isn't like how it is on the app").

type Point = readonly [number, number];

/**
 * @param colors CSS colours, first to last
 * @param locations where each colour sits from start (0) to end (1); spaced evenly when left out
 * @param start, end as shares of the box, the way the phone takes them
 */
export function linearGradientCss(
  colors: readonly string[],
  locations: readonly number[] | null | undefined,
  start: Point | null | undefined,
  end: Point | null | undefined,
  width: number,
  height: number,
): string {
  const [x1, y1] = [(start?.[0] ?? 0.5) * width, (start?.[1] ?? 0) * height];
  const [x2, y2] = [(end?.[0] ?? 0.5) * width, (end?.[1] ?? 1) * height];
  const [dx, dy] = [x2 - x1, y2 - y1];
  const run = Math.hypot(dx, dy);
  // Start and end on the same spot: the phone fills with the last colour.
  if (run === 0) return `linear-gradient(${colors[colors.length - 1]}, ${colors[colors.length - 1]})`;
  const angle = 90 + (Math.atan2(dy, dx) * 180) / Math.PI;
  // CSS draws its line through the middle of the box, this long.
  const line = (Math.abs(dx) * width + Math.abs(dy) * height) / run;
  const startsAt = 0.5 + ((x1 - width / 2) * dx + (y1 - height / 2) * dy) / (run * line);
  const stops = colors.map((color, i) => {
    const at = locations?.[i] ?? (colors.length > 1 ? i / (colors.length - 1) : 0);
    const share = startsAt + (Math.max(0, Math.min(1, at)) * run) / line;
    return `${color} ${Number((share * 100).toFixed(3))}%`;
  });
  return `linear-gradient(${Number(angle.toFixed(3))}deg, ${stops.join(', ')})`;
}
