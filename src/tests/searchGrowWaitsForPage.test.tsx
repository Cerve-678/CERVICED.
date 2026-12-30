// Home's search icon only starts growing once Search's page has been built
// (owner, 2026-12-30: building Search partway through the grow held the bar
// "in the middle for a sec before taking it to its position"). Search is
// opened straight away, so it can be built while the icon's pop finishes.
import React from 'react';
import { act, render } from '@testing-library/react-native';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 34, left: 0, right: 0 }),
}));
jest.mock('../features/search/searchBarCover', () => ({ searchBarCovered: { value: 0 }, searchGrowProgress: { value: 0 } }));

import { SearchGrowLayer, growSearchFromIcon, searchPageMounted } from '../features/search/SearchGrowOverlay';
import { searchBarCovered } from '../features/search/searchBarCover';

const colours = { iconBg: '#eee', card: '#fff', sub: '#888' };

function fakeIcon() {
  const icon = {
    measureInWindow: (cb: (x: number, y: number, w: number, h: number) => void) => cb(320, 60, 40, 40),
  };
  return { current: icon } as unknown as React.RefObject<never>;
}

describe("Home's search grow waits for Search's page", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('opens Search at once, hides its bar, and grows only once the page is built', () => {
    const tree = render(<SearchGrowLayer />);
    const open = jest.fn();
    act(() => growSearchFromIcon(fakeIcon(), colours, 'Search', open));

    expect(open).toHaveBeenCalledTimes(1);
    expect(searchBarCovered.value).toBe(1);
    expect(tree.queryByPlaceholderText('Search', { includeHiddenElements: true })).toBeNull();

    act(() => searchPageMounted());
    expect(tree.queryByPlaceholderText('Search', { includeHiddenElements: true })).not.toBeNull();
    tree.unmount();
  });

  it('grows anyway if Search never says it is built', () => {
    const tree = render(<SearchGrowLayer />);
    act(() => growSearchFromIcon(fakeIcon(), colours, 'Search', jest.fn()));
    act(() => { jest.advanceTimersByTime(249); });
    expect(tree.queryByPlaceholderText('Search', { includeHiddenElements: true })).toBeNull();
    act(() => { jest.advanceTimersByTime(1); });
    expect(tree.queryByPlaceholderText('Search', { includeHiddenElements: true })).not.toBeNull();
    tree.unmount();
  });

  it('does nothing when Search was opened some other way', () => {
    searchBarCovered.value = 0;
    expect(() => searchPageMounted()).not.toThrow();
    expect(searchBarCovered.value).toBe(0);
  });
});
