import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle } from '../constants/pageStyles';
import { PageSectionHeading, policiesBringOwnSurface, serviceCardSurface, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { ProviderIconHoursContact } from '../features/providers/ProviderProfileSections';
import {
  StatementAbout,
  statementArtistTitle,
  statementName,
  statementNameSize,
  statementTagline,
} from '../features/providers/heroes/StatementHero';

const palette = (background: string): PageStylePalette => ({
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#8E5664',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('statement'),
});

describe('Statement (owner, 2026-12-09, after wispylashlondon.as.me)', () => {
  it('has its own top, titles, policies, service rows and Book pill, used by no other fixed style', () => {
    const statement = getPageStyle('statement');
    const own = { hero: 'statementTop', heading: 'statementPair', policies: 'boldIcons', serviceLayout: 'statementRows', buttonShape: 'inkPill' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(statement[part as keyof typeof statement]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'statement')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(statement.barePage).toBe(true);
    expect(statement.iconHoursContact).toBe(true);
    expect(PAGE_STYLES.filter(s => s.iconHoursContact).map(s => s.key)).toEqual(['statement']);
    // Its policies sit straight on the page, and each service under a thick ink rule.
    expect(policiesBringOwnSurface(statement)).toBe(true);
    expect(serviceCardSurface(statement, { card: '#FFFFFF', accent: '#8E5664', sheet: '#F3EFEA' })).toMatchObject({ borderTopWidth: 2, backgroundColor: 'transparent' });
  });

  it('underlines the last word of the name, keeping an "&" with it', () => {
    expect(statementName('Wispy Lash London')).toEqual({ lead: 'WISPY LASH', under: 'LONDON' });
    expect(statementName('Halo Lash & Brow')).toEqual({ lead: 'HALO LASH', under: '& BROW' });
    expect(statementName('Halo.')).toEqual({ lead: '', under: 'HALO' });
    expect(statementName('Glow by McKenzie', 'asWritten')).toEqual({ lead: 'Glow by', under: 'McKenzie' });
  });

  it('sizes the name so its longest word fits, between its smallest and biggest', () => {
    expect(statementNameSize('Halo', 354)).toBe(52);
    const long = statementNameSize('Extraordinarily Beautiful', 354);
    expect(long).toBeLessThan(52);
    expect(long).toBeGreaterThanOrEqual(28);
    // "EXTRAORDINARILY" (15 letters) fits the width.
    expect(15 * 0.75 * long).toBeLessThanOrEqual(354);
  });

  it('writes what they do as one spaced line, and the artist title from the first', () => {
    expect(statementTagline('LASHES · BROWS')).toBe('LASHES & BROWS');
    expect(statementTagline('LASHES · BROWS · NAILS')).toBe('LASHES, BROWS & NAILS');
    expect(statementTagline('NAILS')).toBe('NAILS');
    expect(statementArtistTitle('LASHES · BROWS')).toBe('YOUR LASH ARTIST');
    expect(statementArtistTitle('BROWS')).toBe('YOUR BROW ARTIST');
    expect(statementArtistTitle('NAILS')).toBe('YOUR NAIL ARTIST');
    expect(statementArtistTitle('HAIR')).toBe('YOUR HAIR ARTIST');
    expect(statementArtistTitle('')).toBe('YOUR ARTIST');
    expect(statementArtistTitle('MAKE UP')).toBe('YOUR ARTIST');
  });

  it('titles a section with a heavy word and a script word, and a Custom section with its own name', () => {
    const root = render(<PageSectionHeading section="contact" palette={palette('#F3EFEA')} />);
    expect(root.getByText('CONTACT')).toBeTruthy();
    expect(root.getByText('Information')).toBeTruthy();
    expect(root.getByLabelText('Contact')).toBeTruthy();
    const own = render(<PageSectionHeading section="custom" palette={palette('#F3EFEA')} title="Before you arrive" />);
    expect(own.getByText('BEFORE YOU ARRIVE')).toBeTruthy();
  });

  it('puts the About beside their photo, under the artist title and their name in script', () => {
    const root = render(
      <StatementAbout uri="https://example.com/me.jpg" name="Halo Lash & Brow" kicker="LASHES · BROWS" ink="#111111">
        <></>
      </StatementAbout>,
    );
    expect(root.getByText('YOUR LASH ARTIST')).toBeTruthy();
    expect(root.getByText('Halo')).toBeTruthy();
    expect(root.getByLabelText('Photo of Halo Lash & Brow')).toBeTruthy();
  });

  it('lists the hours first, then each way in beside its icon, ending on a message in the app', () => {
    const opened: string[] = [];
    let messaged = false;
    const root = render(
      <ProviderIconHoursContact
        contact={{ location: 'Hackney, E8', locationMapUrl: null, phone: '07700 900123', whatsapp: '', email: 'jo@example.com', instagram: 'halolashbrow', website: '', tiktok: '' }}
        openingHours={[
          { dayOfWeek: 3, label: 'Wednesday', isOpen: true, hours: '10:00am - 6:00pm' },
          { dayOfWeek: 4, label: 'Thursday', isOpen: true, hours: '10:00am - 6:00pm' },
        ] as never}
        palette={palette('#F3EFEA')}
        onOpenLink={url => opened.push(url)}
        onOpenPublicLink={url => opened.push(url)}
        onGetInTouch={() => { messaged = true; }}
      />,
    );
    expect(root.getByText('CONTACT')).toBeTruthy();
    expect(root.getByText('Hackney, E8')).toBeTruthy();
    expect(root.getByText('@halolashbrow')).toBeTruthy();
    // The number and address stay behind their links, as on every page.
    expect(root.queryByText('07700 900123')).toBeNull();
    expect(root.queryByText('jo@example.com')).toBeNull();
    expect(root.getByText('Email')).toBeTruthy();
    expect(root.getByText(/WEDNESDAY/)).toBeTruthy();
    fireEvent.press(root.getByLabelText('Instagram: @halolashbrow'));
    expect(opened).toContain('https://instagram.com/halolashbrow');
    fireEvent.press(root.getByText('Message'));
    expect(messaged).toBe(true);
  });
});
