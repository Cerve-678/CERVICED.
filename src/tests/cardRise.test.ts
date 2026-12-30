import { CARD_RISE_MS, cardRiseDelay } from '../features/search/cardRise';

describe("Search cards' fade up", () => {
  it('staggers the first rows a beat apart and the rest not at all', () => {
    expect([0, 1, 2, 3, 4, 9].map(cardRiseDelay)).toEqual([0, 45, 90, 135, 0, 0]);
  });

  it('has the first screen of cards in place well under half a second', () => {
    expect(cardRiseDelay(3) + CARD_RISE_MS).toBeLessThan(500);
  });
});
