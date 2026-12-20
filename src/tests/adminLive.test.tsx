import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import AdminLiveScreen from '../screens/shared/AdminLiveScreen';
import { getAdminLive } from '../services/databaseService';
import {
  filterLiveEvents, groupLiveEventsByDay, liveAmount, liveEventKeys, liveEventLine, liveSince, liveTodayNote, liveTodayValue,
} from '../features/admin/livePresentation';
import type { AdminLive, AdminLiveEvent } from '../types/adminLive';

jest.mock('expo-haptics', () => ({
  impactAsync: jest.fn().mockResolvedValue(undefined), selectionAsync: jest.fn().mockResolvedValue(undefined),
  ImpactFeedbackStyle: {},
}));
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-safe-area-context', () => require('react-native-safe-area-context/jest/mock').default);
jest.mock('@expo/vector-icons', () => ({ Ionicons: Object.assign(() => null, { glyphMap: {} }) }));
jest.mock('@react-navigation/native', () => ({ useFocusEffect: jest.fn() }));
jest.mock('../components/ThemedBackground', () => ({ ThemedBackground: ({ children }: any) => children }));
jest.mock('../contexts/ThemeContext', () => ({
  useTheme: () => ({
    isDarkMode: false, theme: { statusBar: 'dark-content' },
    palette: { bg: '#F5F1EC', card: '#FFFFFF', surface: '#EDE8E2', accent: '#5C4033', accentText: '#5C4033', onAccent: '#FFFFFF', text: '#000000', sub: '#7E6667', border: '#eee', sep: '#eee' },
  }),
}));
jest.mock('../services/databaseService', () => ({ getAdminLive: jest.fn() }));
jest.mock('../utils/logger', () => ({ logger: { error: jest.fn() } }));

const NOW = new Date(2026, 11, 20, 15, 0, 0);
const minsAgo = (m: number) => new Date(NOW.getTime() - m * 60_000).toISOString();

const ev = (over: Partial<AdminLiveEvent>): AdminLiveEvent => ({
  at: minsAgo(5), area: 'Bookings', tone: 'good', what: 'New booking', who: 'Reeslashess', detail: null, ref: '7G4X24WA', amount: null, ...over,
});

const events: AdminLiveEvent[] = [
  ev({ at: minsAgo(3), area: 'Money', what: 'Payment received', amount: 11.99 }),
  ev({ at: minsAgo(30), area: 'Emails', tone: 'bad', what: 'Booking reminder email failed', detail: 'Resend said no' }),
  ev({ at: minsAgo(60 * 20), area: 'Providers', what: 'Went live', who: 'TKB Beauty', ref: null }),
];

const live: AdminLive = {
  generated_at: NOW.toISOString(),
  needs: [{ ord: 13, what: 'Support requests open', n: 6, tone: 'warn' }],
  today: [
    { ord: 1, metric: 'Money paid in', unit: 'gbp', today: 11.99, last_7: 33.98, before_7: 2.19 },
    { ord: 2, metric: 'New bookings', unit: 'n', today: 1, last_7: 2, before_7: 1 },
  ],
  events,
};

beforeEach(() => {
  jest.clearAllMocks();
  (getAdminLive as jest.Mock).mockResolvedValue(live);
});

describe('Live wording', () => {
  test('filters by area, and Problems only shows what went wrong', () => {
    expect(filterLiveEvents(events, 'all')).toHaveLength(3);
    expect(filterLiveEvents(events, 'Money').map(e => e.what)).toEqual(['Payment received']);
    expect(filterLiveEvents(events, 'problems').map(e => e.what)).toEqual(['Booking reminder email failed']);
  });

  test('the second line joins business, detail and reference', () => {
    expect(liveEventLine(events[1]!)).toBe('Reeslashess · Resend said no · 7G4X24WA');
    expect(liveEventLine(ev({ who: null, ref: null }))).toBe('');
  });

  test('amounts are pounds', () => {
    expect(liveAmount(11.99)).toBe('£11.99');
    expect(liveAmount(80)).toBe('£80');
    expect(liveAmount(null)).toBeNull();
  });

  test('how long ago', () => {
    expect(liveSince(NOW.toISOString(), NOW)).toBe('Just now');
    expect(liveSince(minsAgo(4), NOW)).toBe('4 min ago');
    expect(liveSince(minsAgo(130), NOW)).toBe('2 hr ago');
  });

  test('one section a day, today first', () => {
    const days = groupLiveEventsByDay(events, NOW);
    expect(days.map(d => d.title)).toEqual(['Today', 'Yesterday']);
    expect(days[0]!.data).toHaveLength(2);
  });

  test('two identical events still get different keys', () => {
    const same = ev({});
    const keys = liveEventKeys([same, { ...same }]);
    expect(new Set(keys).size).toBe(2);
  });

  test('today tiles compare with the week before', () => {
    expect(liveTodayValue(live.today[0]!)).toBe('£11.99');
    expect(liveTodayNote(live.today[1]!)).toBe('2 in the last 7 days, 1 the week before');
  });
});

describe('Live screen', () => {
  test('shows what needs you, today and the feed', async () => {
    const screen = render(<AdminLiveScreen navigation={{ goBack: jest.fn() }} />);
    await waitFor(() => expect(screen.getByText('Support requests open')).toBeTruthy());
    expect(getAdminLive).toHaveBeenCalledWith(7);
    expect(screen.getByText('Money paid in')).toBeTruthy();
    expect(screen.getAllByText('Payment received').length).toBeGreaterThan(0);
    expect(screen.getByText('Went live')).toBeTruthy();
  });

  test('Problems only narrows the feed', async () => {
    const screen = render(<AdminLiveScreen navigation={{ goBack: jest.fn() }} />);
    await waitFor(() => expect(screen.getByText('Went live')).toBeTruthy());
    fireEvent.press(screen.getByText('Problems only'));
    expect(screen.queryByText('Went live')).toBeNull();
    expect(screen.getByText('Booking reminder email failed')).toBeTruthy();
  });

  test('says when nothing needs you', async () => {
    (getAdminLive as jest.Mock).mockResolvedValue({ ...live, needs: [] });
    const screen = render(<AdminLiveScreen navigation={{ goBack: jest.fn() }} />);
    await waitFor(() => expect(screen.getByText('Nothing needs you right now.')).toBeTruthy());
  });

  test('a failed load offers to try again', async () => {
    (getAdminLive as jest.Mock).mockRejectedValue(new Error('Only CERVICED admins can see this.'));
    const screen = render(<AdminLiveScreen navigation={{ goBack: jest.fn() }} />);
    await waitFor(() => expect(screen.getByText("Couldn't load what's happening.")).toBeTruthy());
    (getAdminLive as jest.Mock).mockResolvedValue(live);
    fireEvent.press(screen.getByText('Try again'));
    await waitFor(() => expect(screen.getByText('Support requests open')).toBeTruthy());
  });

  test('switching the period asks for that period', async () => {
    const screen = render(<AdminLiveScreen navigation={{ goBack: jest.fn() }} />);
    await waitFor(() => expect(screen.getByText('Went live')).toBeTruthy());
    fireEvent.press(screen.getByText('30 DAYS'));
    await waitFor(() => expect(getAdminLive).toHaveBeenLastCalledWith(30));
  });
});
