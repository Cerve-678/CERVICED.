import React from 'react';
import { StyleSheet, Text } from 'react-native';
import type { ReactTestInstance } from 'react-test-renderer';
import { act, render, screen } from '@testing-library/react-native';
import { MasonryGrid, columnWindow, type MasonryPlacedItem } from '../features/explore/MasonryGrid';

jest.mock('../contexts/ThemeContext', () => ({
  useTheme: () => ({ theme: { accent: '#AF9197' } }),
}));

const GAP = 8;

// A column of `count` cards, each `height` tall, stacked the way the packer
// stacks them: every card followed by one gap.
function column(count: number, height: number): { items: MasonryPlacedItem<string>[]; height: number } {
  const items = Array.from({ length: count }, (_, index) => ({
    item: `card-${index}`,
    index,
    top: index * (height + GAP),
    height,
  }));
  return { items, height: count * (height + GAP) };
}

describe('columnWindow', () => {
  it('mounts only the cards touching the range', () => {
    const col = column(10, 100); // tops 0, 108, 216, …
    const shown = columnWindow(col.items, col.height, GAP, 250, 450);
    expect(shown.items.map(placed => placed.item)).toEqual(['card-2', 'card-3', 'card-4']);
  });

  it('stands in for the rest with space that keeps every card where it was', () => {
    const col = column(10, 100);
    const shown = columnWindow(col.items, col.height, GAP, 250, 450);
    expect(shown.before).toBe(216); // card-2's own top
    const mountedHeight = shown.items.reduce((sum, placed) => sum + placed.height + GAP, 0);
    expect(shown.before + mountedHeight + shown.after).toBe(col.height);
  });

  it('keeps the column its full height when no card is in range', () => {
    const col = column(4, 100);
    expect(columnWindow(col.items, col.height, GAP, 5000, 6000)).toEqual({ before: col.height, items: [], after: 0 });
  });

  it('mounts everything when the range covers the column', () => {
    const col = column(4, 100);
    const shown = columnWindow(col.items, col.height, GAP, -1000, 10_000);
    expect(shown).toEqual({ before: 0, items: col.items, after: 0 });
  });
});

describe('MasonryGrid with subscribeToScrollOffset', () => {
  const cards = Array.from({ length: 120 }, (_, i) => `look-${i}`);
  const renderGrid = (subscribe?: (onOffset: (y: number) => void) => () => void) =>
    render(
      <MasonryGrid
        data={cards}
        numColumns={2}
        renderItem={item => <Text>{item}</Text>}
        getItemHeight={() => 300}
        keyExtractor={item => item}
        {...(subscribe ? { subscribeToScrollOffset: subscribe } : {})}
      />,
    );

  it('mounts every card without it, as before', () => {
    renderGrid();
    expect(screen.getByText('look-119')).toBeTruthy();
  });

  it('mounts the cards near the scroll position, and follows the scroll', () => {
    let send: (y: number) => void = () => {};
    const unsubscribe = jest.fn();
    const view = renderGrid(onOffset => { send = onOffset; return unsubscribe; });

    expect(screen.getByText('look-0')).toBeTruthy();
    expect(screen.queryByText('look-119')).toBeNull();

    act(() => send(15_000)); // roughly cards 90–110 at 308 a row
    expect(screen.queryByText('look-0')).toBeNull();
    expect(screen.getByText('look-100')).toBeTruthy();

    // Each mounted card's slot is held at the packer's own height, so the
    // space standing in for cards above always matches what was there.
    let slot: ReactTestInstance | null = screen.getByText('look-100');
    while (slot && StyleSheet.flatten(slot.props['style'])?.height === undefined) slot = slot.parent;
    expect(StyleSheet.flatten(slot?.props['style'])).toEqual(expect.objectContaining({ height: 300 }));

    view.unmount();
    expect(unsubscribe).toHaveBeenCalled();
  });
});
