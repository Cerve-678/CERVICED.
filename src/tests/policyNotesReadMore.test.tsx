import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { getPageStyle } from '../constants/pageStyles';
import { StyledPolicyList, type PageStylePalette } from '../features/providers/ProfilePageStyle';
import { foldPolicyNotes, type PolicyDisplayRow } from '../utils/policyDisplay';

jest.mock('../contexts/DisplaySettingsContext', () => ({
  useDisplaySettings: () => ({ textScale: 1, fontChoice: 'default', fontFamily: undefined, language: 'en', region: 'GB' }),
  useOptionalLanguage: () => 'en',
}));

const LONG_NOTE = 'Please give me as much notice as you can, as I often have a waiting list and can offer your slot to someone else if I know in time. Thank you so much for understanding.';
const rows: PolicyDisplayRow[] = [
  { icon: 'card-outline', label: 'Deposit', value: '£15 required' },
  { icon: 'time-outline', label: 'Cancellation', value: "48 hours' notice · deposit kept", notes: [LONG_NOTE] },
  { icon: 'close-circle-outline', label: 'No-show', value: 'Deposit kept', notes: ['Two no-shows and I may not be able to book you again.'] },
];

describe('folding a long policies section', () => {
  it('leaves a short section as it is', () => {
    const short = rows.map(row => ({ ...row, notes: row.notes ? ['Thanks!'] : undefined })) as PolicyDisplayRow[];
    expect(foldPolicyNotes(short)).toEqual({ rows: short, folded: false });
  });

  it('shortens the provider\'s own notes, never the rules themselves', () => {
    const { rows: shown, folded } = foldPolicyNotes(rows);
    expect(folded).toBe(true);
    expect(shown.map(row => row.value)).toEqual(rows.map(row => row.value));
    expect(shown.map(row => row.label)).toEqual(rows.map(row => row.label));
    const note = shown[1]!.notes![0]!;
    expect(note.length).toBeLessThan(LONG_NOTE.length);
    expect(note.endsWith('…')).toBe(true);
  });
});

describe('the policies section on the page', () => {
  const palette: PageStylePalette = {
    text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
    background: '#F5EEE9', cardBackground: '#FFFFFF', accent: '#8E5664',
    blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
    pageStyle: getPageStyle('velvet'),
  };

  it('opens the notes in full with "Read more" and closes them with "Show less"', () => {
    render(<StyledPolicyList rows={rows} palette={palette} ink={{ text: '#111111', sub: '#555555' }} />);
    expect(screen.queryByText(LONG_NOTE)).toBeNull();
    expect(screen.getByText("48 hours' notice · deposit kept")).toBeTruthy();
    fireEvent.press(screen.getByText('Read more'));
    expect(screen.getByText(LONG_NOTE)).toBeTruthy();
    fireEvent.press(screen.getByText('Show less'));
    expect(screen.queryByText(LONG_NOTE)).toBeNull();
  });
});

describe('Classic\'s Policy tab', () => {
  it('folds long notes behind "Read more" too', () => {
    const { mapProviderProfileData } = require('../features/providers/profileMapper');
    const { buildProviderPagePalette } = require('../features/providers/page/providerPagePalette');
    const { ProviderPageSheet } = require('../features/providers/page/ProviderPageSheet');
    const { encodeThemeKey } = require('../constants/providerThemes');
    const { View } = require('react-native');
    const provider = {
      ...mapProviderProfileData({
        slug: 'studio-p', display_name: 'Studio P', service_category: 'Lashes', about_text: 'Hello.',
        profile_theme: encodeThemeKey('app', undefined, undefined, undefined, 'classic'), services: [],
      }),
      bookingPolicies: { cancelNotice: '48 hours', cancelNote: LONG_NOTE, noShowAction: 'warn', noShowNote: 'Two no-shows and I may not be able to book you again.' },
      cancellationNoticeHours: 48,
    };
    const ref = { current: null };
    const noop = () => {};
    render(
      <ProviderPageSheet
        provider={provider} palette={buildProviderPagePalette(provider)} isLinkOnly={false} takingBookings closureReason={null}
        minHeight={0} renderServices={() => <View />} additionalInfo={{ groups: [], goodToKnow: [], directions: '' }}
        contactDetails={{}} reviews={[]} reviewsLoading={false} openingHours={null} openingHoursLoading={false}
        workPortfolio={[]} venuePortfolio={[]} portfolioLoading={false} policyPages={[]} policyEdges={{}} jumpTargets={[]}
        aboutCardRef={ref} policiesSectionRef={ref} servicesSectionRef={ref} reviewsSectionRef={ref} policyPagesRef={ref}
        onScrollToSection={noop} onAboutCollapse={noop} onOpenPolicyStory={noop} onOpenPolicyImage={noop} onOpenReviews={noop}
        onContactLink={noop} onPublicContactLink={noop} onGetInTouch={noop} onOpenImage={noop}
      />,
    );
    fireEvent.press(screen.getByText('Policy'));
    expect(screen.queryByText(LONG_NOTE)).toBeNull();
    fireEvent.press(screen.getByText('Read more'));
    expect(screen.getByText(LONG_NOTE)).toBeTruthy();
  });
});

describe('policies written in the provider\'s own words', () => {
  const { buildPolicyDisplayRows } = require('../utils/policyDisplay');
  const REFUNDS = 'Refunds are not offered once a service has been completed. '.repeat(16).trim();

  it('folds a long refund text like the notes, and keeps the rules whole', () => {
    const rows = buildPolicyDisplayRows({ depositMode: 'deposit_required', depositType: 'fixed', depositAmount: '20', refundPolicyNote: REFUNDS });
    const { rows: shown, folded } = foldPolicyNotes(rows);
    expect(folded).toBe(true);
    const refunds = shown.find((row: PolicyDisplayRow) => row.label === 'Refunds')!;
    expect(refunds.value.length).toBeLessThan(REFUNDS.length);
    expect(refunds.value.endsWith('…')).toBe(true);
    expect(shown.find((row: PolicyDisplayRow) => row.label === 'Deposit')!.value).toBe('£20 required');
  });

  it('folds a note standing in for a rule the provider didn\'t pick', () => {
    const rows = buildPolicyDisplayRows({ cancelNote: REFUNDS });
    expect(foldPolicyNotes(rows).rows[0]!.value.endsWith('…')).toBe(true);
  });

  it('opens the whole refund text with "Read more"', () => {
    const rows = buildPolicyDisplayRows({ refundPolicyNote: REFUNDS });
    const palette: PageStylePalette = {
      text: '#111111', sub: '#555555', border: '#CCCCCC', separator: '#EEEEEE',
      background: '#F5EEE9', cardBackground: '#FFFFFF', accent: '#8E5664',
      blurTint: 'light', blurIntensity: 0, highlightColors: ['#FFFFFF', '#FFFFFF'],
      pageStyle: getPageStyle('velvet'),
    };
    render(<StyledPolicyList rows={rows} palette={palette} ink={{ text: '#111111', sub: '#555555' }} />);
    expect(screen.queryByText(REFUNDS)).toBeNull();
    fireEvent.press(screen.getByText('Read more'));
    expect(screen.getByText(REFUNDS)).toBeTruthy();
  });
});
