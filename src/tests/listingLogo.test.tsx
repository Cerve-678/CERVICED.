import React from 'react';
import { StyleSheet } from 'react-native';
import { act, render } from '@testing-library/react-native';
import { ListingLogo, listingLogoIsWide, LISTING_LOGO_MAX } from '../components/ListingLogo';

jest.mock('expo-image', () => {
  const { View } = jest.requireActual('react-native');
  return { Image: View };
});

const URI = 'https://example.com/logo.jpeg';
const loaded = (width: number, height: number) => ({ source: { width, height } });

describe('a listing logo in a card', () => {
  it('is drawn small over its own blurred colours, never stretched to the card', () => {
    const { getByTestId } = render(<ListingLogo uri={URI} name="Glow" style={{ width: '100%', aspectRatio: 1.25 }} />);
    const plate = StyleSheet.flatten(getByTestId('listing-logo-plate').props['style']);
    expect(plate.maxHeight).toBe(LISTING_LOGO_MAX);
    expect(plate.aspectRatio).toBe(1);
    // Imported logos hold about 250 real pixels; three to a point on an iPhone.
    expect(LISTING_LOGO_MAX * 3).toBeLessThanOrEqual(264);
    expect(getByTestId('listing-logo-ground').props['blurRadius']).toBeGreaterThan(0);
  });

  it('shows a wide logo whole instead of cutting off its ends', () => {
    const { getByTestId } = render(<ListingLogo uri={URI} name="Glow" style={{ width: 170, height: 136 }} />);
    act(() => getByTestId('listing-logo-image').props['onLoad'](loaded(600, 150)));
    const plate = StyleSheet.flatten(getByTestId('listing-logo-plate').props['style']);
    // Its own shape, with no frame round it, and inside the card's sides.
    expect(plate.aspectRatio).toBe(4);
    expect([plate.width, plate.height]).toEqual(['82%', 'auto']);
    expect(plate.padding).toBeUndefined();
  });

  it('keeps a tall logo to the height of a round one', () => {
    const { getByTestId } = render(<ListingLogo uri={URI} name="Glow" style={{ width: 170, height: 136 }} />);
    act(() => getByTestId('listing-logo-image').props['onLoad'](loaded(112, 200)));
    const plate = StyleSheet.flatten(getByTestId('listing-logo-plate').props['style']);
    expect([plate.aspectRatio, plate.height]).toEqual([0.56, '64%']);
  });

  it('fills a small box, and puts the blurred ground behind a wide one', () => {
    const { getByTestId, queryByTestId } = render(<ListingLogo uri={URI} name="Glow" fill style={{ width: 56, height: 56 }} />);
    expect(queryByTestId('listing-logo-ground')).toBeNull();
    expect(getByTestId('listing-logo-image').props['contentFit']).toBe('cover');
    act(() => getByTestId('listing-logo-image').props['onLoad'](loaded(600, 152)));
    expect(getByTestId('listing-logo-image').props['contentFit']).toBe('contain');
    expect(getByTestId('listing-logo-ground')).toBeTruthy();
  });

  it('a new logo starts again from its own shape', () => {
    const { getByTestId, rerender } = render(<ListingLogo uri={URI} name="Glow" fill />);
    act(() => getByTestId('listing-logo-image').props['onLoad'](loaded(600, 152)));
    rerender(<ListingLogo uri="https://example.com/other.jpeg" name="Glow" fill />);
    expect(getByTestId('listing-logo-image').props['contentFit']).toBe('cover');
  });
});

it('only clearly oblong logos count as wide', () => {
  expect(listingLogoIsWide(200, 200)).toBe(false);
  expect(listingLogoIsWide(216, 200)).toBe(false);
  expect(listingLogoIsWide(296, 200)).toBe(true);
  expect(listingLogoIsWide(112, 200)).toBe(true);
  expect(listingLogoIsWide(0, 0)).toBe(false);
});
