/**
 * How many lines a name may take: up to `most`, but never more than it has
 * words. iOS counts a name broken in the middle of a word as one that fits, so
 * a long one-word name given two lines came out "REESLASHE / SS" instead of a
 * size smaller. Held to one line, it shrinks (adjustsFontSizeToFit).
 */
export function nameLines(name: string, most: number): number {
  const words = name.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.min(most, words));
}
