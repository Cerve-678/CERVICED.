import React from 'react';
import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';
import { HomeMixInOrder } from '../features/home/HomeMixInOrder';
import { keepMixOrder, orderHomeMix } from '../features/home/homeMix';

// Shuffled middle sections: none of these are in the owner's fixed order.
const MIDDLE = ['a', 'b', 'c', 'd', 'e', 'f'];

const sectionsFor = (keys: string[]) =>
  Object.fromEntries(keys.map(key => [key, <Text key={key}>{key}</Text>]));

const shownOrder = () => screen.getAllByText(/^[a-z]$/).map(node => node.props['children'] as string);

describe('HomeMixInOrder', () => {
  it('draws the sections in the order homeMix gives for the seed', () => {
    render(<HomeMixInOrder sections={sectionsFor(MIDDLE)} maleRelevant={false} seed={42} />);
    expect(shownOrder()).toEqual(orderHomeMix({ keys: MIDDLE, maleRelevant: false, seed: 42 }));
  });

  it('keeps the sections already shown in place when another one arrives', () => {
    const first = MIDDLE.slice(0, 4);
    const { rerender } = render(<HomeMixInOrder sections={sectionsFor(first)} maleRelevant={false} seed={7} />);
    const before = shownOrder();
    rerender(<HomeMixInOrder sections={sectionsFor(MIDDLE)} maleRelevant={false} seed={7} />);
    const after = shownOrder();
    expect(after.filter(key => before.includes(key))).toEqual(before);
    expect(after).toEqual(keepMixOrder(before, orderHomeMix({ keys: MIDDLE, maleRelevant: false, seed: 7 })));
  });

  it('starts a fresh order on a new visit (a new seed)', () => {
    const { rerender } = render(<HomeMixInOrder sections={sectionsFor(MIDDLE)} maleRelevant={false} seed={1} />);
    rerender(<HomeMixInOrder sections={sectionsFor(MIDDLE)} maleRelevant={false} seed={2} />);
    expect(shownOrder()).toEqual(orderHomeMix({ keys: MIDDLE, maleRelevant: false, seed: 2 }));
  });

  it('stays put when Home redraws with the same sections', () => {
    const { rerender } = render(<HomeMixInOrder sections={sectionsFor(MIDDLE)} maleRelevant={false} seed={3} />);
    const before = shownOrder();
    rerender(<HomeMixInOrder sections={sectionsFor([...MIDDLE])} maleRelevant={false} seed={3} />);
    expect(shownOrder()).toEqual(before);
  });
});
