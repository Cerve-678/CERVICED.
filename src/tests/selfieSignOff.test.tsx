import React from 'react';
import { render } from '@testing-library/react-native';
import { getPageStyle } from '../constants/pageStyles';
import type { PageStylePalette } from '../features/providers/ProfilePageStyle';
import { SelfieSignOff, instagramHandle } from '../features/providers/page/SelfieSignOff';

const palette: PageStylePalette = {
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background: '#F5EEE9', cardBackground: '#F5EEE9', accent: '#8E5664',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('outline', undefined, undefined, true),
};

describe('instagramHandle', () => {
  it('reads a handle however it was typed', () => {
    expect(instagramHandle('mialashes')).toBe('mialashes');
    expect(instagramHandle('@mialashes')).toBe('mialashes');
    expect(instagramHandle('https://www.instagram.com/mialashes/')).toBe('mialashes');
    expect(instagramHandle('instagram.com/mialashes?igsh=abc')).toBe('mialashes');
    expect(instagramHandle('  ')).toBe('');
  });

  it('gives no handle for a link that is not an Instagram profile', () => {
    expect(instagramHandle('https://linktr.ee/mia')).toBe('');
    expect(instagramHandle('https://instagram.com/')).toBe('');
  });
});

describe('SelfieSignOff', () => {
  it('thanks the client, asks to be tagged, and shows the handle and two photos', () => {
    const root = render(<SelfieSignOff photos={['a.jpg', 'b.jpg', 'c.jpg']} instagram="@mialashes" palette={palette} />);
    expect(root.getByText('Thank you for booking with me')).toBeTruthy();
    expect(root.getByText('Tag me to be featured')).toBeTruthy();
    expect(root.getByText('I love your selfies')).toBeTruthy();
    expect(root.getByText('@mialashes')).toBeTruthy();
    expect(root.getAllByTestId('selfie-photo')).toHaveLength(2);
  });

  it('shows the words alone with no photos and no handle', () => {
    const root = render(<SelfieSignOff photos={[]} instagram="" palette={palette} />);
    expect(root.getByText('Tag me to be featured')).toBeTruthy();
    expect(root.queryAllByTestId('selfie-photo')).toHaveLength(0);
    expect(root.queryByText(/^@/)).toBeNull();
  });
});
