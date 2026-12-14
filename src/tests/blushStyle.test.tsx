import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit, heroPhotoSlotAspect } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { PageSectionHeading, policiesBringOwnSurface, serviceCardSurface, StyledPolicyList, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import {
  BlushHero, blushColours, blushFilled, blushHasMoney, blushServiceInk, blushServiceSurface,
  blushTagline, blushWordmark, tornPaper, BlushBox, blushBoxShape, wobblyRoundRect,
} from '../features/providers/heroes/BlushHero';
import { ProviderBlushHoursContact } from '../features/providers/ProviderProfileSections';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';

const palette = (background: string, accent = '#E99AD6'): PageStylePalette => ({
  text: '#1F1A1C', sub: '#5A5156', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent,
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('blush'),
});

describe('Blush (owner, 2026-12-14, after the mercicosmetixs Square site)', () => {
  it('has its own top, titles, policies, boxes and Book, used by no other fixed style', () => {
    const blush = getPageStyle('blush');
    const own = { hero: 'blushSlides', heading: 'blushCaps', policies: 'blushPaper', serviceLayout: 'blushBoxes', buttonShape: 'blushPill' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(blush[part as keyof typeof blush]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'blush')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(blush.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.blushPage).map(s => s.key)).toEqual(['blush']);
    expect(heroPhotoPickLimit(blush)).toBe(4);
    expect(heroPhotoSlotAspect('blushSlides', 0, 3)).toBe(1);
    expect(policiesBringOwnSurface(blush)).toBe(true);
    expect(serviceCardSurface(blush, { card: '#FFFFFF', accent: '#E99AD6', sheet: '#F6F4F5' })).toMatchObject({ backgroundColor: 'transparent', borderRadius: 14 });
  });

  it('runs the policies straight under the top, then the services, as the page it is after', () => {
    expect(resolveBlockOrder(null, getPageStyle('blush')).slice(0, 2)).toEqual(['policies', 'services']);
  });

  it('keeps white readable on its boxes and its block, whatever colour they pick', () => {
    for (const accent of ['#E99AD6', '#F8ECF0', '#FFE14D', '#2B1A11', '#9C3F82']) {
      for (const page of ['#F6F4F5', '#160F14']) {
        const c = blushColours(accent, page);
        expect(contrastRatio(c.card, c.onCard)).toBeGreaterThanOrEqual(3);
        expect(contrastRatio(c.block, '#FFFFFF')).toBeGreaterThanOrEqual(1.5);
        expect(contrastRatio(c.title, page)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('fills and outlines the boxes like a chequerboard, filled first', () => {
    expect([0, 1, 2, 3, 4, 5].map(blushFilled)).toEqual([true, false, false, true, true, false]);
    const filled = blushServiceSurface('#E99AD6', '#F6F4F5', 0);
    const outlined = blushServiceSurface('#E99AD6', '#F6F4F5', 1);
    expect(filled.borderWidth).toBe(0);
    expect(outlined).toMatchObject({ backgroundColor: '#F6F4F5', borderWidth: 3, borderColor: filled.backgroundColor });
    // The Book pill turns over with the box: white on filled, their colour on outlined.
    expect(blushServiceInk('#E99AD6', '#F6F4F5', 0).pill).toBe('#FFFFFF');
    expect(blushServiceInk('#E99AD6', '#F6F4F5', 1).pill).toBe(filled.backgroundColor);
  });

  it('sends policies with money in them to the boxes and the rest to the paper', () => {
    expect(blushHasMoney(['A £15 deposit holds your time.'])).toBe(true);
    expect(blushHasMoney(['50% charged within 24 hours'])).toBe(true);
    expect(blushHasMoney(['Please come on your own.'])).toBe(false);
    const rows = [
      { icon: 'home-outline' as const, label: 'House rules', value: 'Please come on your own.' },
      { icon: 'card-outline' as const, label: 'Deposit', value: 'A £15 deposit holds your time.' },
    ];
    const { getByText, getAllByRole } = render(<StyledPolicyList rows={rows} palette={palette('#F6F4F5')} ink={{ text: '#1F1A1C', sub: '#5A5156' }} />);
    expect(getByText('PLEASE COME ON YOUR OWN.')).toBeTruthy();
    expect(getByText('A £15 DEPOSIT HOLDS YOUR TIME.')).toBeTruthy();
    expect(getAllByRole('header').map(h => h.props['accessibilityLabel'])).toEqual(['House rules', 'Deposit']);
  });

  it('gives Policies no title of its own, and every other section a glowing one', () => {
    const none = render(<PageSectionHeading section="policies" palette={palette('#F6F4F5')} />);
    expect(none.toJSON()).toBeNull();
    const services = render(<PageSectionHeading section="services" palette={palette('#F6F4F5')} />);
    expect(services.getByText('SERVICES')).toBeTruthy();
  });

  it('draws the same wobbly box and ring every time, closed and inside the box', () => {
    expect(blushBoxShape(160, 120)).toEqual(blushBoxShape(160, 120));
    expect(blushBoxShape(0, 0)).toEqual({ ring: '', box: '' });
    const path = wobblyRoundRect(160, 120, 6, 16, 1.6, 7);
    expect(path.startsWith('M')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
    const numbers = path.match(/-?\d+(\.\d+)?/g)!.map(Number);
    for (let i = 0; i < numbers.length; i += 2) {
      expect(numbers[i]).toBeGreaterThanOrEqual(0);
      expect(numbers[i]).toBeLessThanOrEqual(160);
      expect(numbers[i + 1]).toBeGreaterThanOrEqual(0);
      expect(numbers[i + 1]).toBeLessThanOrEqual(120);
    }
    const box = render(<BlushBox colour="#C0569E" filled><Text>£30 REQUIRED</Text></BlushBox>);
    expect(box.getByText('£30 REQUIRED')).toBeTruthy();
  });

  it('puts contact and opening hours in the same boxes as the deposit, and opens a way in', () => {
    const onGetInTouch = jest.fn();
    const onOpenPublicLink = jest.fn();
    const page = render(
      <ProviderBlushHoursContact
        contact={{ location: 'Hackney, London', instagram: 'halo.lash' } as never}
        openingHours={[
          { dayOfWeek: 1, label: 'Monday', isOpen: false, hours: null },
          { dayOfWeek: 2, label: 'Tuesday', isOpen: true, hours: '10:00am - 6:00pm' },
        ] as never}
        palette={palette('#F6F4F5')}
        onOpenLink={jest.fn()}
        onOpenPublicLink={onOpenPublicLink}
        onGetInTouch={onGetInTouch}
      />,
    );
    expect(page.getByText('MON CLOSED')).toBeTruthy();
    expect(page.getByText('TUE 10AM–6PM')).toBeTruthy();
    fireEvent.press(page.getByLabelText('Message'));
    expect(onGetInTouch).toHaveBeenCalled();
  });

  it('draws the same torn paper every time', () => {
    expect(tornPaper(100, 120)).toEqual(tornPaper(100, 120));
    expect(tornPaper(0, 0).specks).toEqual([]);
  });

  it('opens on WELCOME over what they do, with the name as a wordmark', () => {
    expect(blushTagline('LASHES · BROWS')).toBe('LASHES & BROWS');
    expect(blushWordmark('HALO LASH & BROW')).toEqual({ big: 'HALO', small: 'LASH & BROW' });
    const { getByText, getAllByText } = render(
      <BlushHero name="Halo Lash & Brow" kicker="LASHES · BROWS" location="Hackney" accent="#E99AD6" page="#F6F4F5" photoUris={['a.jpg']} tick={null} details={<Text>details</Text>} />,
    );
    expect(getByText('WELCOME')).toBeTruthy();
    expect(getByText('LASHES & BROWS')).toBeTruthy();
    expect(getByText('SWIPE FOR MORE')).toBeTruthy();
    expect(getByText('HACKNEY')).toBeTruthy();
    expect(getByText('MY WORK')).toBeTruthy();
    expect(getAllByText('HALO').length).toBe(1);
  });
});
