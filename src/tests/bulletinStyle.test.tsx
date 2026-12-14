import React from 'react';
import { Text } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import { PAGE_STYLES, getPageStyle, heroPhotoPickLimit, heroPhotoSlotAspect } from '../constants/pageStyles';
import { policiesBringOwnSurface, serviceCardSurface, StyledPolicyList, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import {
  BulletinFacts, BulletinHero, BulletinPills, BulletinThankYou, BulletinTitle,
  bulletinBoxBold, bulletinHours, bulletinKicker, bulletinStrip,
} from '../features/providers/heroes/BulletinHero';
import { resolveBlockOrder } from '../features/providers/page/sectionOrder';

const palette = (background: string): PageStylePalette => ({
  text: '#0E0E0E', sub: '#3F3F3F', border: '#CCCCCC', separator: '#EEEEEE',
  background, cardBackground: background, accent: '#D2383D',
  blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
  pageStyle: getPageStyle('bulletin'),
});

describe('Bulletin (owner, 2026-12-14, after the Lamin Label Acuity page)', () => {
  it('has its own top, titles, policies, rows and Book, used by no other fixed style', () => {
    const bulletin = getPageStyle('bulletin');
    const own = { hero: 'bulletinTop', heading: 'bulletinLower', policies: 'bulletinIcons', serviceLayout: 'bulletinRows', buttonShape: 'bulletinPill' } as const;
    for (const [part, value] of Object.entries(own)) {
      expect(bulletin[part as keyof typeof bulletin]).toBe(value);
      for (const other of PAGE_STYLES.filter(s => s.key !== 'bulletin')) {
        expect(other[part as keyof typeof other]).not.toBe(value);
      }
    }
    expect(bulletin.barePage).toBe(true);
    expect(bulletin.aboutInHero).toBe(true);
    expect(bulletin.shortLineBoxes).toBe(true);
    expect(PAGE_STYLES.filter(s => s.bulletinPage).map(s => s.key)).toEqual(['bulletin']);
    expect(heroPhotoPickLimit(bulletin)).toBe(2);
    expect(heroPhotoSlotAspect('bulletinTop', 1, 2)).toBe(1);
    expect(policiesBringOwnSurface(bulletin)).toBe(true);
    expect(serviceCardSurface(bulletin, { card: '#FFFFFF', accent: '#D2383D', sheet: '#FFFFFF' })).toMatchObject({ backgroundColor: 'transparent', borderWidth: 1.4, borderRadius: 12 });
  });

  it('runs hours and contact, policies, their lists, services, then the facts, as the page it is after', () => {
    expect(resolveBlockOrder(null, getPageStyle('bulletin')).slice(0, 6)).toEqual(['about', 'hoursContact', 'policies', 'ownSections', 'services', 'additionalInfo']);
  });

  it('says what they do and where, and puts their portrait in the round frame', () => {
    expect(bulletinKicker('Lashes · Brows', 'Hackney')).toBe('Lashes & brows, Hackney');
    expect(bulletinKicker('NAILS', '')).toBe('Nails');
    expect(bulletinStrip(['a', 'b'], 'me')).toEqual({ wide: 'a', round: 'me', roundIsPortrait: true });
    expect(bulletinStrip(['a', 'b'], null)).toEqual({ wide: 'a', round: 'b', roundIsPortrait: false });
    expect(bulletinStrip([], null)).toEqual({ wide: null, round: null, roundIsPortrait: false });
  });

  it('prints the hours short', () => {
    expect(bulletinHours('10:00am - 6:00pm')).toBe('10am – 6pm');
    expect(bulletinHours('9:30am - 4:00pm')).toBe('9:30am – 4pm');
  });

  it('takes turns bold and plain like a chequerboard, two across', () => {
    expect([0, 1, 2, 3, 4, 5].map(bulletinBoxBold)).toEqual([false, true, true, false, false, true]);
  });

  it('letters the name in lowercase and titles in heavy lowercase, Policies on the right', () => {
    const hero = render(
      <BulletinHero name="Halo Lash & Brow" kicker="Lashes" location="Hackney" heroText="#0E0E0E" heroSub="#3F3F3F" photoUris={['a', 'b']} about={<Text>Parking is limited.</Text>} tick={null} details={null} />,
    );
    expect(hero.getByText('halo lash & brow')).toBeTruthy();
    expect(hero.getByText('Parking is limited.')).toBeTruthy();
    const policies = render(<BulletinTitle section="policies" custom={null} title="Policies" ink="#0E0E0E" />);
    expect(policies.getByText('booking policies')).toHaveStyle({ textAlign: 'right' });
    const hours = render(<BulletinTitle section="hours" custom={null} title="Opening Hours" ink="#0E0E0E" align="center" />);
    expect(hours.getByText('business hours')).toHaveStyle({ textAlign: 'center' });
  });

  it('puts each line in a pill under its day, and opens a way in', () => {
    const onPress = jest.fn();
    const pills = render(
      <BulletinPills title={null} lines={[{ key: 'm', over: 'Message', text: 'Here in the app', onPress }, { key: 't', over: 'Tuesday', text: '9am – 7pm' }]} ink="#0E0E0E" sub="#3F3F3F" page="#FFFFFF" />,
    );
    expect(pills.getByText('TUESDAY')).toBeTruthy();
    fireEvent.press(pills.getByText('Here in the app'));
    expect(onPress).toHaveBeenCalled();
  });

  it('puts each group of facts in an outlined pill under its name, two across, and keeps every group', () => {
    const groups = [
      { label: 'Payment', chips: ['Card'] }, { label: 'Languages', chips: ['English', 'French'] },
      { label: 'Team', chips: ['Solo'] }, { label: 'Accessibility', chips: ['Step-free'] }, { label: 'Credentials', chips: ['Insured (self-declared)'] },
    ];
    const facts = render(<BulletinFacts groups={[...groups, { label: 'Specialities', chips: ['', ' '] }]} ink="#0E0E0E" sub="#3F3F3F" page="#FFFFFF" />);
    for (const group of groups) expect(facts.getByText(group.label.toUpperCase())).toBeTruthy();
    expect(facts.getByText('English, French')).toBeTruthy();
    // A group with nothing in it is left out rather than drawn as an empty pill.
    expect(facts.queryByText('SPECIALITIES')).toBeNull();
  });

  it('signs off THANK YOU for Booking, pointing back up at the services', () => {
    const onChoose = jest.fn();
    const thanks = render(<BulletinThankYou ink="#0E0E0E" sub="#3F3F3F" onChooseService={onChoose} />);
    expect(thanks.getByText('THANK YOU')).toBeTruthy();
    expect(thanks.getByText('for Booking')).toBeTruthy();
    fireEvent.press(thanks.getByText('CHOOSE A SERVICE ABOVE'));
    expect(onChoose).toHaveBeenCalled();
  });

  it('keeps every policy, four across', () => {
    const list = render(
      <StyledPolicyList
        rows={[
          { label: 'Deposit', value: '£15 to book', icon: 'card-outline' },
          { label: 'Cancelling', value: '48 hours notice', icon: 'close-outline' },
          { label: 'Late', value: '10 minutes grace', icon: 'time-outline' },
          { label: 'No-shows', value: 'Full price', icon: 'close-circle-outline' },
        ]}
        palette={palette('#FFFFFF')}
        ink={{ text: '#0E0E0E', sub: '#3F3F3F' }}
      />,
    );
    for (const label of ['DEPOSIT', 'CANCELLING', 'LATE', 'NO-SHOWS']) expect(list.getByText(label)).toBeTruthy();
  });
});
