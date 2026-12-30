// How Search's provider cards fade up into place (owner, 2026-12-30: "I like
// the little fade up thing it had"). They used to wait 55 ms per card down
// the list and take 340 ms, so the tenth card landed almost a second after
// the grid showed ("the cards take too long to show up in search"). Now a
// row's cards rise together, the first few rows a beat apart, and quicker.

export const CARD_RISE_MS = 300;
export const CARD_RISE_FROM = 20;
const CARD_ROW_STEP_MS = 45;
const CARD_STAGGERED_ROWS = 4;

/**
 * How long a card waits before rising, from its row's place in the results.
 * Rows on the first screen rise one after another; rows further down
 * (reached by scrolling) rise straight away.
 */
export function cardRiseDelay(rowIndex: number): number {
  return rowIndex >= 0 && rowIndex < CARD_STAGGERED_ROWS ? rowIndex * CARD_ROW_STEP_MS : 0;
}
