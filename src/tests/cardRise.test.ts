import { cardRiseDelay } from '../features/search/cardRise';

describe("Search cards' rise in", () => {
  it('brings the cards in one after another, starting again every ten', () => {
    expect([0, 1, 2, 9, 10, 11].map(cardRiseDelay)).toEqual([0, 55, 110, 495, 0, 55]);
  });
});
