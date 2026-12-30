// The reanimated mock doesn't keep values, so a plain holder stands in.
jest.mock('../features/search/searchBarCover', () => ({ searchBarCovered: { value: 0 }, searchGrowProgress: { value: 0 } }));

import { growLanded, onSearchGrowChange, searchPageShown } from '../features/search/SearchGrowOverlay';
import { searchBarCovered } from '../features/search/searchBarCover';

// Search's own bar stays hidden (covered = 1) until the grown bar has landed
// AND Search has finished fading in, so the header and results can arrive
// while the bar is still growing without two bars ever showing.
describe("handing Home's growing bar over to Search's own", () => {
  beforeEach(() => {
    jest.useFakeTimers();
    searchBarCovered.value = 1;
  });
  afterEach(() => jest.useRealTimers());

  it('waits for the fade when the bar lands first', () => {
    growLanded();
    expect(searchBarCovered.value).toBe(1);
    searchPageShown();
    expect(searchBarCovered.value).toBe(0);
  });

  it('waits for the bar when the fade finishes first', () => {
    searchPageShown();
    expect(searchBarCovered.value).toBe(1);
    growLanded();
    expect(searchBarCovered.value).toBe(0);
  });

  it("shows Search's bar anyway if the fade never reports in", () => {
    growLanded();
    jest.advanceTimersByTime(299);
    expect(searchBarCovered.value).toBe(1);
    jest.advanceTimersByTime(1);
    expect(searchBarCovered.value).toBe(0);
  });

  it("tells Home's soft blur to go once the bars have swapped", () => {
    const heard: boolean[] = [];
    const stop = onSearchGrowChange((growing) => heard.push(growing));
    growLanded();
    expect(heard).toEqual([]);
    searchPageShown();
    expect(heard).toEqual([false]);
    stop();
  });
});
