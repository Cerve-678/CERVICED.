// How Search's provider cards fade up into place: one at a time, each a beat
// after the one before (owner, 2026-12-30: "they can load individually at
// first, like a sequence rise in, like before"). This is the timing the cards
// had before #1529 took it out to make them show sooner.

export const CARD_RISE_MS = 340;
export const CARD_RISE_FROM = 24;
const CARD_STEP_MS = 55;
// The sequence starts again every ten cards, so cards reached by scrolling
// never wait long.
const CARD_SEQUENCE = 10;

/** How long a card waits before rising, from its place among the provider cards. */
export function cardRiseDelay(cardIndex: number): number {
  return cardIndex >= 0 ? (cardIndex % CARD_SEQUENCE) * CARD_STEP_MS : 0;
}
