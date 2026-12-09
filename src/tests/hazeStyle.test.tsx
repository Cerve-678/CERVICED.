import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle } from '../constants/pageStyles';
import { PageSectionHeading, policiesBringOwnSurface, serviceCardSurface, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { ProviderIconHoursContact } from '../features/providers/ProviderProfileSections';
import { HAZE_TITLES, hazeName } from '../features/providers/heroes/HazeHero';

const palette = (background: string): PageStylePalette => ({
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#8E5664',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('haze'),
});

describe('Haze (owner, 2026-12-09, after raehair.as.me)', () => {
  it('has its own top, titles, policies, service tiles and Book pill, used by no other fixed style', () => {
    const haze = getPageStyle('haze');
    const own = { hero: 'hazeTop', heading: 'hazePair', policies: 'hazeColumns', serviceLayout: 'hazeMenu', buttonShape: 'hazePill' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(haze[part as keyof typeof haze]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'haze')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(haze.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.hazePage).map(s => s.key)).toEqual(['haze']);
    // Policies and services sit straight on the blurred page.
    expect(policiesBringOwnSurface(haze)).toBe(true);
    expect(serviceCardSurface(haze, { card: '#FFFFFF', accent: '#8E5664', sheet: '#F3EFEA' })).toMatchObject({ backgroundColor: 'transparent' });
  });

  it('sets the first word of the name big, and the rest as the small word under it', () => {
    expect(hazeName('Rae Hair')).toEqual({ big: 'Rae', small: 'Hair' });
    expect(hazeName('Halo Lash & Brow')).toEqual({ big: 'Halo', small: 'Lash & Brow' });
    expect(hazeName('  Halo  ')).toEqual({ big: 'Halo', small: '' });
  });

  it('titles a section with a small word over big thin capitals, read out as the plain title', () => {
    expect(Object.values(HAZE_TITLES).filter(([, big]) => big === '')).toHaveLength(1);
    const root = render(<PageSectionHeading section="services" palette={palette('#F3EFEA')} />);
    expect(root.getByText('Book your')).toBeTruthy();
    expect(root.getByText('SERVICE')).toBeTruthy();
    expect(root.getByLabelText('Services')).toBeTruthy();
    const own = render(<PageSectionHeading section="custom" palette={palette('#F3EFEA')} title="Before you arrive" />);
    expect(own.getByText('BEFORE YOU ARRIVE')).toBeTruthy();
  });

  it('lists each way in under a small white circle, leaving the hours to their own section', () => {
    const opened: string[] = [];
    let messaged = false;
    const root = render(
      <ProviderIconHoursContact
        variant="haze"
        contact={{ location: 'Hackney, E8', locationMapUrl: null, phone: '07700 900123', whatsapp: '', email: 'jo@example.com', instagram: 'raehair', website: '', tiktok: '' }}
        openingHours={null}
        palette={palette('#F3EFEA')}
        onOpenLink={url => opened.push(url)}
        onOpenPublicLink={url => opened.push(url)}
        onGetInTouch={() => { messaged = true; }}
      />,
    );
    expect(root.getByText('HACKNEY, E8')).toBeTruthy();
    expect(root.getByText('@RAEHAIR')).toBeTruthy();
    // The number and address stay behind their links, as on every page.
    expect(root.queryByText(/07700/)).toBeNull();
    expect(root.queryByText(/jo@example/i)).toBeNull();
    fireEvent.press(root.getByLabelText('Instagram: @raehair'));
    expect(opened).toContain('https://instagram.com/raehair');
    fireEvent.press(root.getByText('MESSAGE'));
    expect(messaged).toBe(true);
  });
});
