import React from 'react';
import { act, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { ObjectHero } from '../features/providers/heroes/ObjectHero';

const layout = (width: number) => ({ nativeEvent: { layout: { x: 0, y: 0, width, height: 100 } } });

function renderHero(name: string, fontFamily: string | null) {
  return render(
    <ObjectHero
      name={name}
      kicker="LASHES"
      location="Hackney, London"
      heroText="#111111"
      renderLogo={() => null}
      details={null}
      tick={null}
      pickedNameStyle={fontFamily ? { fontFamily } : null}
    />,
  );
}

describe('Object\'s name in a picked Business Name Font', () => {
  it('shrinks a line that comes out wider than the page, so it is never cut off with "…"', () => {
    renderHero('Bloom', 'Bungee_400Regular');
    act(() => { screen.getByLabelText('Bloom').props['onLayout'](layout(300)); });
    const line = screen.getByTestId('object-name-line-0');
    const before = StyleSheet.flatten(line.props['style']).fontSize as number;
    // The font draws the line half as wide again as the page has room for.
    act(() => { screen.getByTestId('object-name-measure-0', { includeHiddenElements: true }).props['onLayout'](layout(450)); });
    const after = StyleSheet.flatten(screen.getByTestId('object-name-line-0').props['style']).fontSize as number;
    expect(after).toBeLessThanOrEqual(Math.floor(before * (300 / 450)));
    expect(after).toBeGreaterThan(0);
  });

  it('leaves a line that already fits at its size', () => {
    renderHero('Bloom', 'Bungee_400Regular');
    act(() => { screen.getByLabelText('Bloom').props['onLayout'](layout(300)); });
    const before = StyleSheet.flatten(screen.getByTestId('object-name-line-0').props['style']).fontSize as number;
    act(() => { screen.getByTestId('object-name-measure-0', { includeHiddenElements: true }).props['onLayout'](layout(250)); });
    expect(StyleSheet.flatten(screen.getByTestId('object-name-line-0').props['style']).fontSize).toBe(before);
  });
});
