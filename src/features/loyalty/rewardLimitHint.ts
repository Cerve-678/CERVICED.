/** The hint under "Most it takes off £" on a % off card, in the artist's own
 *  numbers (owner, 2026-12-23: "Up to £" wasn't clear). */
export function rewardLimitHint(typedPercent: string): string {
  const value = Number(typedPercent);
  const percent = typedPercent.trim() !== '' && Number.isFinite(value) && value > 0 ? `${value}%` : 'the %';
  return `So ${percent} off a pricier visit never takes off more than this. Leave it empty for no limit.`;
}
