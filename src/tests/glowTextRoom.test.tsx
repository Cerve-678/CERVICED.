import React from 'react';
import { StyleSheet, Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { GlowText } from '../features/providers/heroes/NeonHero';

// A phone draws a text shadow only inside the Text's box. The halo copies
// must have room for their blur (or the glow is cut into a square) while
// their letters sit exactly where the crisp copy's do.
describe('GlowText halo room', () => {
  it('grows each halo by more than its blur and moves it back by the same', () => {
    const { UNSAFE_getAllByType } = render(
      <GlowText style={{ fontSize: 46, lineHeight: 70, paddingHorizontal: 16 }} tube="#FFFFFF" glow="#F0C0D0" strength={0.8} numberOfLines={1}>
        Lash & Brow
      </GlowText>,
    );
    const texts = UNSAFE_getAllByType(Text).map(t => StyleSheet.flatten(t.props['style']));
    const crisp = texts[texts.length - 1]!;
    const halos = texts.slice(0, -1);
    expect(halos).toHaveLength(2);
    for (const halo of halos) {
      const blur = halo.textShadowRadius as number;
      const room = -(halo.top as number);
      expect(room).toBeGreaterThan(blur);
      expect(halo.left).toBe(-room);
      expect(halo.right).toBe(-room);
      // Letters line up with the crisp copy: the extra padding cancels the offset.
      expect((halo.paddingLeft as number) - room).toBe(crisp.paddingHorizontal);
      expect((halo.paddingRight as number) - room).toBe(crisp.paddingHorizontal);
      expect((halo.paddingTop as number) - room).toBe(0);
    }
  });
});
