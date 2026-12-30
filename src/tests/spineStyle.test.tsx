import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { policiesBringOwnSurface, serviceCardSurface } from '../features/providers/ProfilePageStyle';
import { SpineGrid, SpineHero, SpineTitle, spineColours, spineNameLines } from '../features/providers/heroes/SpineHero';
import { heroTopPadding, HERO_GAP_UNDER_BUTTONS } from '../features/providers/page/heroTopPadding';

describe('Spine (owner, 2026-12-30, after a "best of 2026" beauty email)', () => {
  it('has its own top, titles, policies and rows, used by no other fixed style', () => {
    const style = getPageStyle('spine');
    const own = { hero: 'spineTop', heading: 'spineCaps', policies: 'spineGrid', serviceLayout: 'spineRows' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(style[part as keyof typeof style]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'spine')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(style.barePage).toBe(true);
    expect(style.aboutInHero).toBe(false);
    expect(style.buttonShape).toBe('maisonBox');
    expect(style.photoLayout).toBe('billboardTrio');
    expect(heroPhotoPickLimit(style)).toBe(1);
    expect(policiesBringOwnSurface(style)).toBe(true);
    // No box of its own: each row hangs off the line down the middle.
    expect(serviceCardSurface(style, { card: '#F4EDEF', accent: '#84596A', sheet: '#F4EDEF' })).toMatchObject({ backgroundColor: 'transparent', borderWidth: 0 });
  });

  it('opens blush with a dusty rose, as the email it is after', () => {
    expect(getPageStyle('spine').ownColours).toEqual({ backdrop: '#F4EDEF', card: '#F4EDEF', accent: '#84596A', sheet: '#F4EDEF' });
  });

  it('starts its photo a gap under the back and share buttons', () => {
    expect(heroTopPadding('spineTop', true, 103)).toBe(103 + HERO_GAP_UNDER_BUTTONS);
  });

  it('keeps a short name on one big line and splits a long one evenly', () => {
    expect(spineNameLines('HALO', 346)).toEqual({ lines: ['HALO'], size: 96 });
    const long = spineNameLines('HALO LASH & BROW', 346);
    expect(long.lines.length).toBeGreaterThan(1);
    expect(long.lines.join(' ')).toBe('HALO LASH & BROW');
    expect(long.size).toBeGreaterThanOrEqual(44);
    expect(long.size).toBeLessThanOrEqual(96);
    expect(spineNameLines('EXTRAORDINARILYLONGNAME', 346).size).toBe(44);
  });

  it('keeps titles and names readable on a pale page and a dark one, whatever their colour', () => {
    for (const [accent, page] of [['#84596A', '#F4EDEF'], ['#F2D7DE', '#FFFFFF'], ['#3A1F28', '#120E10'], ['#E8C547', '#FAFAFA']] as const) {
      expect(contrastRatio(spineColours(accent, page).ink, page)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('draws the title in capitals as a header', () => {
    const screen = render(<SpineTitle title="Policies" colours={spineColours('#84596A', '#F4EDEF')} />);
    expect(screen.getByText('POLICIES')).toBeTruthy();
    expect(screen.getByLabelText('Policies')).toBeTruthy();
  });

  it('lays the policies out as labelled cells with their words', () => {
    const screen = render(
      <SpineGrid
        colours={spineColours('#84596A', '#F4EDEF')}
        rows={[
          { key: 'deposit', label: 'Deposit', value: '£15 to book' },
          { key: 'cancel', label: 'Cancelling', value: "48 hours' notice", notes: ['No refunds after that'] },
          { key: 'pay', label: 'Payment', value: 'Card' },
        ]}
      />,
    );
    expect(screen.getByText('DEPOSIT')).toBeTruthy();
    expect(screen.getByText("48 hours' notice")).toBeTruthy();
    expect(screen.getByText('No refunds after that')).toBeTruthy();
    expect(screen.getByText('PAYMENT')).toBeTruthy();
  });

  it('books from the white box on the top', () => {
    const onBookNow = jest.fn();
    const screen = render(
      <SpineHero name="Halo Lash & Brow" phrase="Lashes & brows" accent="#84596A" page="#F4EDEF" onBookNow={onBookNow} tick={null} details={null} />,
    );
    expect(screen.getByText('Lashes & brows')).toBeTruthy();
    expect(screen.getByLabelText('Halo Lash & Brow')).toBeTruthy();
    fireEvent.press(screen.getByRole('button'));
    expect(onBookNow).toHaveBeenCalledTimes(1);
  });
});
