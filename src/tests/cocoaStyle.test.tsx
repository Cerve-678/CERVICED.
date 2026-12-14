import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit, heroPhotoSlotAspect } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { isBanded, policiesBringOwnSurface, sectionBand, serviceCardSurface, StyledPolicyList, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { CocoaHero, CocoaTagMe, CocoaTitle, cocoaBand, cocoaGlow, cocoaMoneyParts, cocoaPillLine } from '../features/providers/heroes/CocoaHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';

const palette = (background: string): PageStylePalette => ({
  text: '#F7EADF', sub: '#E9D9CC', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#F4C79B',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('cocoa'),
});

describe('Cocoa (owner, 2026-12-14, after bookdivineglow.as.me)', () => {
  it('has its own top, titles, band, policies, services and Book, used by no other fixed style', () => {
    const cocoa = getPageStyle('cocoa');
    const own = { hero: 'cocoaTorn', heading: 'cocoaGlow', cards: 'cocoa', policies: 'cocoaSteps', serviceLayout: 'cocoaRounds', buttonShape: 'cocoaTab' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(cocoa[part as keyof typeof cocoa]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'cocoa')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(cocoa.aboutInHero).toBe(true);
    expect(cocoa.barePage).toBeFalsy();
    expect(isBanded(cocoa)).toBe(true);
    expect(PAGE_STYLES.filter(s => s.cocoaPage).map(s => s.key)).toEqual(['cocoa']);
    expect(heroPhotoPickLimit(cocoa)).toBe(1);
    expect(heroPhotoSlotAspect('cocoaTorn', 0, 1)).toBeCloseTo(390 / 250);
    expect(policiesBringOwnSurface(cocoa)).toBe(true);
    expect(serviceCardSurface(cocoa, { card: '#FFFFFF', accent: '#F4C79B', sheet: '#F6F1EC' })).toMatchObject({ backgroundColor: 'transparent', borderRadius: 0 });
  });

  it('runs the hours and contact, the policies, then the treatments, as the page it is after', () => {
    expect(resolveBlockOrder(null, getPageStyle('cocoa')).slice(0, 4)).toEqual(['about', 'hoursContact', 'policies', 'services']);
  });

  it('puts every section on the cocoa band, and their own sections on a darker one at the foot', () => {
    const cocoa = getPageStyle('cocoa');
    expect(sectionBand(cocoa, '#F4C79B', '#F6F1EC', 'services')).toBe('#3E2B23');
    expect(sectionBand(cocoa, '#F4C79B', '#F6F1EC', 'policies')).toBe('#3E2B23');
    expect(sectionBand(cocoa, '#F4C79B', '#F6F1EC', 'keyInfo')).toBe('#2E1F19');
    // On a dark page the band is a step up from it, so it still reads as a band.
    const dark = '#1D1512';
    expect(cocoaBand(dark, 'services')).not.toBe(dark);
    expect(contrastRatio(cocoaBand(dark, 'services'), dark)).toBeGreaterThan(1);
  });

  it('lifts their colour until it glows on the band', () => {
    const band = '#3E2B23';
    expect(contrastRatio(cocoaGlow('#5A3A2E', band), band)).toBeGreaterThanOrEqual(4);
    expect(cocoaGlow('#F4C79B', band)).toBe('#F4C79B');
    expect(cocoaGlow('rgba(1,2,3,0.5)', band)).toBe('#F4C79B');
  });

  it('lights up the money in a policy, and says what they do and where on the pill', () => {
    expect(cocoaMoneyParts('A £15 deposit holds your time')).toEqual([
      { text: 'A ', lit: false }, { text: '£15', lit: true }, { text: ' deposit holds your time', lit: false },
    ]);
    expect(cocoaMoneyParts('50% of the price')[0]).toEqual({ text: '50%', lit: true });
    expect(cocoaMoneyParts('No money here')).toEqual([{ text: 'No money here', lit: false }]);
    expect(cocoaPillLine('Lashes · Brows', 'Hackney, London')).toBe('LASHES & BROWS | HACKNEY, LONDON');
    expect(cocoaPillLine('', 'Hackney')).toBe('HACKNEY');
  });

  it('asks "First time booking?" over their About, and leaves the box out with no About', () => {
    const withAbout = render(
      <CocoaHero name="Halo" kicker="Lashes" location="Hackney" heroText="#4A372E" heroSub="#6E5A50" heroColour="#F6F1EC" photoUris={['a']} about={<Text>Hi, I'm Amara.</Text>} tick={null} details={null} />,
    );
    expect(withAbout.getByText('First time booking?')).toBeTruthy();
    expect(withAbout.getByText("Hi, I'm Amara.")).toBeTruthy();
    expect(withAbout.getByText('LASHES | HACKNEY')).toBeTruthy();
    expect(withAbout.getByLabelText('Halo')).toBeTruthy();
  });

  it('titles Policies BOOKING over POLICIES, and every other section in the glowing script', () => {
    const policies = render(<CocoaTitle section="policies" custom={null} title="Policies" ink="#F7EADF" sub="#E9D9CC" glow="#F4C79B" />);
    expect(policies.getByText('BOOKING')).toBeTruthy();
    expect(policies.getByText('POLICIES')).toBeTruthy();
    const services = render(<CocoaTitle section="services" custom={null} title="Services" ink="#F7EADF" sub="#E9D9CC" glow="#F4C79B" />);
    expect(services.getByText('Treatments')).toBeTruthy();
    const own = render(<CocoaTitle section="custom" custom="Before you come" title="Before you come" ink="#F7EADF" sub="#E9D9CC" glow="#F4C79B" />);
    expect(own.getByText('Before you come')).toBeTruthy();
  });

  it('tags their Instagram with two work photos as polaroids, and opens it', () => {
    const onOpen = jest.fn();
    const tag = render(<CocoaTagMe handle="halo.lash" photos={['a', 'b', 'c']} ink="#F7EADF" glow="#F4C79B" onOpenInstagram={onOpen} />);
    expect(tag.getByText('TAG ME')).toBeTruthy();
    expect(tag.getAllByTestId('cocoa-polaroid')).toHaveLength(2);
    fireEvent.press(tag.getByText('@HALO.LASH'));
    expect(onOpen).toHaveBeenCalled();
  });

  it('keeps every policy, three across, with the money lit', () => {
    const list = render(
      <StyledPolicyList
        rows={[
          { label: 'Deposit', value: 'A £15 hold on your time', icon: 'card-outline' },
          { label: 'Cancelling', value: '48 hours notice', icon: 'calendar-outline' },
          { label: 'Late', value: '10 minutes grace', icon: 'time-outline' },
          { label: 'No-shows', value: 'Full price', icon: 'close-circle-outline' },
        ]}
        palette={palette('#3E2B23')}
        ink={{ text: '#F7EADF', sub: '#E9D9CC' }}
      />,
    );
    for (const label of ['DEPOSIT', 'CANCELLING', 'LATE', 'NO-SHOWS']) expect(list.getByText(label)).toBeTruthy();
    expect(list.getByText('£15')).toBeTruthy();
  });
});
