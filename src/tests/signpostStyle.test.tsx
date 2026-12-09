import React from 'react';
import { render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { contrastRatio } from '../constants/providerThemes';
import { PageSectionHeading, policiesBringOwnSurface, serviceCardSurface, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import {
  SignpostAbout,
  SignpostHero,
  SignpostPolicies,
  signpostColours,
  signpostNameLines,
  signpostSub,
} from '../features/providers/heroes/SignpostHero';

const palette = (background: string): PageStylePalette => ({
  text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#978672',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('signpost'),
});

describe('Signpost (owner, 2026-12-09, after thelashssurgeon.as.me)', () => {
  it('has its own top, titles, signs and Book pill, used by no other fixed style', () => {
    const signpost = getPageStyle('signpost');
    const own = { hero: 'signpostTop', heading: 'signpostPair', policies: 'signposts', serviceLayout: 'signposts', buttonShape: 'signpostPill' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(signpost[part as keyof typeof signpost]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'signpost')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(signpost.barePage).toBe(true);
    expect(PAGE_STYLES.filter(s => s.signpostPage).map(s => s.key)).toEqual(['signpost']);
    expect(heroPhotoPickLimit(signpost)).toBe(1);
    expect(policiesBringOwnSurface(signpost)).toBe(true);
    expect(serviceCardSurface(signpost, { card: '#FFFFFF', accent: '#978672', sheet: '#978672' })).toMatchObject({ backgroundColor: 'transparent', borderRadius: 0 });
  });

  it('keeps the signs showing on any page: cream on taupe, deeper on a pale page, their colour on a very dark one', () => {
    const taupe = signpostColours('#978672', '#978672');
    expect(contrastRatio(taupe.pill, '#978672')).toBeGreaterThan(2);
    const pale = signpostColours('#978672', '#F7F4F0');
    expect(contrastRatio(pale.pill, '#F7F4F0')).toBeGreaterThanOrEqual(1.25);
    expect(signpostColours('#978672', '#000000').pill).toBe('#978672');
    for (const colours of [taupe, pale, signpostColours('#978672', '#000000')]) {
      expect(contrastRatio(colours.pillInk, colours.pill)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(colours.barInk, colours.bar)).toBeGreaterThanOrEqual(3);
    }
  });

  it('writes what they do split by bars, and fits the name on one line or two even ones', () => {
    expect(signpostSub('Lashes · Brows · Training')).toBe('LASHES | BROWS | TRAINING');
    expect(signpostSub('')).toBe('');
    expect(signpostNameLines('HALO', 354).lines).toEqual(['HALO']);
    expect(signpostNameLines('THELASHSSURGEON AND FRIENDS', 354).lines).toEqual(['THELASHSSURGEON', 'AND FRIENDS']);
  });

  it('puts the area in a pill only when they have one', () => {
    const withArea = render(<SignpostHero name="Halo" kicker="" location="Hackney" accent="#978672" page="#978672" tick={null} details={null} />);
    expect(withArea.getByText('Based in Hackney')).toBeTruthy();
    expect(withArea.getByLabelText('Halo')).toBeTruthy();
    const without = render(<SignpostHero name="Halo" kicker="" location="" accent="#978672" page="#978672" tick={null} details={null} />);
    expect(without.queryByText(/Based in/)).toBeNull();
  });

  it('meets the artist over their own words, with ways in only when there are any', () => {
    const about = render(
      <SignpostAbout accent="#978672" page="#978672" onMessage={() => {}} instagram="halo.lash" onInstagram={() => {}}>
        {null}
      </SignpostAbout>,
    );
    expect(about.getByText('MEET YOUR ARTIST')).toBeTruthy();
    expect(about.getByText('Message')).toBeTruthy();
    expect(about.getByText('@halo.lash')).toBeTruthy();
    const quiet = render(<SignpostAbout accent="#978672" page="#978672">{null}</SignpostAbout>);
    expect(quiet.queryByText('Message')).toBeNull();
  });

  it('shows every policy under its sign, none folded away', () => {
    const root = render(
      <SignpostPolicies rows={[{ label: 'Deposit', value: '£15 when you book' }, { label: 'Late', value: '10 minutes grace' }]} accent="#978672" page="#978672" sub="#F3EBE1" />,
    );
    expect(root.getByText('DEPOSIT')).toBeTruthy();
    expect(root.getByText('£15 when you book')).toBeTruthy();
    expect(root.getByText('10 minutes grace')).toBeTruthy();
  });

  it('titles a section with a heavy word over big thin capitals, readers hearing the plain title', () => {
    const policies = render(<PageSectionHeading section="policies" palette={palette('#978672')} />);
    expect(policies.getByText('BOOKING')).toBeTruthy();
    expect(policies.getByText('POLICIES')).toBeTruthy();
    expect(policies.getByLabelText('Policies')).toBeTruthy();
    const services = render(<PageSectionHeading section="services" palette={palette('#978672')} />);
    expect(services.getByText('THE')).toBeTruthy();
    expect(services.getByText('MENU')).toBeTruthy();
  });
});
