import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { PageSectionHeading, StyledPolicyList, policiesBringOwnSurface, serviceCardSurface, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { StyleSheet } from 'react-native';
import { ProviderGlamHoursContact } from '../features/providers/ProviderProfileSections';
import { GLAM_PINK, glamColour, glamLine, glamPanelInk, glamSlayLine } from '../features/providers/heroes/GlamHero';

// The page's own contact, hours and About parts read the display settings.
jest.mock('../contexts/DisplaySettingsContext', () => ({
  useDisplaySettings: () => ({ textScale: 1, fontChoice: 'default', fontFamily: undefined, language: 'en', region: 'GB' }),
  useOptionalLanguage: () => 'en',
}));

const palette = (background: string, accent = '#E9799F'): PageStylePalette => ({
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent,
  blurTint: 'dark', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('glam'),
});

describe('Glam (owner, 2026-12-09, after the Style & Grace Acuity site)', () => {
  it('has its own top, titles, policies, service boxes and Book, used by no other fixed style', () => {
    const glam = getPageStyle('glam');
    const own = { hero: 'glamTop', heading: 'glamCaps', policies: 'glamCapsules', serviceLayout: 'glamRows', buttonShape: 'softBox' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(glam[part as keyof typeof glam]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'glam')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(glam.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.glamHoursContact).map(s => s.key)).toEqual(['glam']);
    expect(policiesBringOwnSurface(glam)).toBe(true);
    expect(serviceCardSurface(glam, { card: '#FFFFFF', accent: '#E9799F', sheet: '#050505' })).toMatchObject({ borderWidth: 2, backgroundColor: 'transparent' });
  });

  it('outlines and glows its service boxes in the same colour as its policy capsules (owner, 2026-12-13)', () => {
    for (const [accent, sheet] of [['#E9799F', '#050505'], ['#000000', '#000000'], ['#B04A68', '#FFFFFF']] as const) {
      const service = serviceCardSurface(getPageStyle('glam'), { card: sheet, accent, sheet });
      expect(service).toMatchObject({ borderColor: glamLine(accent, sheet), shadowColor: glamLine(accent, sheet), overflow: 'visible', borderRadius: 22 });
      expect(service?.shadowOpacity).toBeGreaterThan(0);
    }
  });

  it('uses their colour, or the pink of the page it is after when theirs is a neutral or lost on the page', () => {
    expect(glamColour('#E9799F', '#050505')).toBe('#E9799F');
    expect(glamColour('#B04A68', '#FFFFFF')).toBe('#B04A68');
    // The Black set's black, and the grey a black accent is lifted to.
    expect(glamColour('#000000', '#000000')).toBe(GLAM_PINK);
    expect(glamColour('#777777', '#000000')).toBe(GLAM_PINK);
    // A deep colour on a page of nearly the same darkness.
    expect(glamColour('#1A0A0F', '#050505')).toBe(GLAM_PINK);
    // Words and lines in it read on the page.
    expect(contrastRatio(glamLine('#F1A7D3', '#FFFFFF'), '#FFFFFF')).toBeGreaterThanOrEqual(3);
  });

  it('puts dark pills on a pale panel and pale ones on a dark panel', () => {
    expect(glamPanelInk('#F1A7D3')).toEqual({ text: '#141214', pill: '#141214', pillText: '#F2EEF1' });
    expect(glamPanelInk('#5A2638').pill).toBe('#FFFFFF');
  });

  it('writes its script line from what they do', () => {
    expect(glamSlayLine('LASHES · BROWS')).toBe('Lash. Brow. Tag me.');
    expect(glamSlayLine('NAILS')).toBe('Nail. Tag me.');
    expect(glamSlayLine('LASHES · BROWS · NAILS')).toBe('Lash. Brow. Tag me.');
    expect(glamSlayLine('MAKE UP')).toBe('Tag me.');
  });

  it('titles policies "Please read my policies" and the services with a band of the colour', () => {
    const policies = render(<PageSectionHeading section="policies" palette={palette('#050505')} />);
    expect(policies.getByText('PLEASE READ MY POLICIES')).toBeTruthy();
    const services = render(<PageSectionHeading section="services" palette={palette('#050505')} />);
    expect(services.getByText('CHOOSE YOUR SERVICE BELOW')).toBeTruthy();
    const own = render(<PageSectionHeading section="custom" palette={palette('#050505')} title="Before you arrive" />);
    expect(own.getByText('BEFORE YOU ARRIVE')).toBeTruthy();
  });

  it('shows the hours on one panel, the ways in as pills on another, and the area on a silver bar', () => {
    const opened: string[] = [];
    let messaged = false;
    const root = render(
      <ProviderGlamHoursContact
        contact={{ location: 'Hackney, London', locationMapUrl: null, phone: '07700 900123', whatsapp: '', email: '', instagram: 'halolashbrow', website: '', tiktok: '' }}
        openingHours={[{ dayOfWeek: 2, label: 'Tuesday', isOpen: true, hours: '10:00am - 7:00pm' }] as never}
        palette={palette('#050505')}
        onOpenLink={url => opened.push(url)}
        onOpenPublicLink={url => opened.push(url)}
        onGetInTouch={() => { messaged = true; }}
      />,
    );
    expect(root.getByText('TUESDAY')).toBeTruthy();
    expect(root.getByText('10:00AM - 7:00PM')).toBeTruthy();
    expect(root.getByText('BASED IN HACKNEY, LONDON')).toBeTruthy();
    // The number stays behind its link.
    expect(root.queryByText('07700 900123')).toBeNull();
    fireEvent.press(root.getByLabelText('Instagram: @halolashbrow'));
    expect(opened).toContain('https://instagram.com/halolashbrow');
    fireEvent.press(root.getByLabelText('Message'));
    expect(messaged).toBe(true);
  });

  it("keeps Glam's service boxes rounded like its capsules when Card Shape is Square (owner, 2026-12-13)", () => {
    const fs = jest.requireActual<typeof import('fs')>('fs');
    const path = jest.requireActual<typeof import('path')>('path');
    const page = fs.readFileSync(path.join(__dirname, '../features/providers/page/ProviderPageServices.tsx'), 'utf8');
    expect(page).toContain('squareCards && !glamCapsuleBoxes && styles.squareCard');
    const preview = fs.readFileSync(path.join(__dirname, '../features/providers/ProfileStylePreview.tsx'), 'utf8');
    expect(preview).toContain('squareCards && !(pageStyle.serviceLayout === "glamRows" && pageStyle.policies === "glamCapsules") && styles.square');
  });

  it("Custom's Square Boxes put each policy in the same square ink-outlined box as Glam's services (owner, 2026-12-10)", () => {
    const root = render(
      <StyledPolicyList
        rows={[{ icon: 'card-outline', label: 'Deposit', value: '£20 to book, taken off the total' }]}
        palette={{ ...palette('#050505'), pageStyle: { ...getPageStyle('custom'), policies: 'glamBoxes' } }}
        ink={{ text: '#F5F5F5', sub: '#BBBBBB' }}
      />,
    );
    // Written as they are, not in Glam's small capitals.
    expect(root.getByText('Deposit')).toBeTruthy();
    const box = StyleSheet.flatten(root.getByText('Deposit').parent?.parent?.props['style']);
    const service = serviceCardSurface({ ...getPageStyle('custom'), serviceLayout: 'glamRows', policies: 'glamBoxes' }, { card: '#050505', accent: '#E9799F', sheet: '#050505' });
    expect(box).toMatchObject({ borderWidth: service?.borderWidth, borderColor: service?.borderColor, borderRadius: 0 });
  });
});
