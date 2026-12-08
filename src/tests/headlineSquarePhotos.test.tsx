import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';
import { HeadlineHero } from '../features/providers/heroes/HeadlineHero';

describe('Headline\'s photos along the foot of the top (owner, 2026-12-08: "square instead of arches")', () => {
  it('are squares with no rounded top', () => {
    const root = render(
      <HeadlineHero
        name="Halo Lash & Brow" kicker="LASHES" location="Hackney" accent="#8E5664" groundColour="#F5EEE9"
        heroText="#111111" heroSub="#555555" photoUris={['a.jpg', 'b.jpg']} pickedNameStyle={null}
        renderLogo={() => null} tick={null} about={null} details={null}
      />,
    );
    const tiles = root.getAllByLabelText('Halo Lash & Brow featured work');
    expect(tiles.length).toBeGreaterThan(0);
    for (const tile of tiles) {
      const style = StyleSheet.flatten(tile.props['style']) as { width: number; height: number; borderTopLeftRadius?: number };
      expect(style.width).toBe(style.height);
      expect(style.borderTopLeftRadius ?? 0).toBe(0);
    }
  });
});
