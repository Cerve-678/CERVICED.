import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import BookmarkedProvidersScreen from '../screens/client/BookmarkedProvidersScreen';
import { getBookmarkedListings, getBookmarkedProviders } from '../services/databaseService';
import { forgetLastShown, rememberLastShown } from '../stores/lastShown';

jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (callback: () => void) => require('react').useEffect(callback, [callback]),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));
jest.mock('../components/SafeArea', () => ({ SafeAreaView: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('../components/FocusAwareStatusBar', () => ({ FocusAwareStatusBar: () => null }));
jest.mock('../components/ThemedBackground', () => ({ ThemedBackground: ({ children }: { children: React.ReactNode }) => children }));
jest.mock('../contexts/ThemeContext', () => ({
  useTheme: () => ({ isDarkMode: false, theme: { statusBar: 'dark-content' }, palette: new Proxy({}, { get: () => '#3F1E36' }) }),
}));
jest.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'client-1' } }) }));
jest.mock('../contexts/BookingContext', () => ({ useBooking: () => ({ bookings: [] }), BookingStatus: {} }));
jest.mock('../stores/useBookmarkStore', () => ({
  useBookmarkStore: () => ({ removeBookmark: jest.fn(async () => {}), loadBookmarks: jest.fn(async () => {}) }),
}));
jest.mock('../services/databaseService', () => ({
  getBookmarkedProviders: jest.fn(),
  getBookmarkedListings: jest.fn(async () => []),
  removeBookmark: jest.fn(async () => {}),
  getProviderIdsWithActivePromotions: jest.fn(async () => []),
}));

const navigation = { navigate: jest.fn(), goBack: jest.fn(), setOptions: jest.fn() } as never;

const studio = {
  id: 'p-1', slug: 'studio-noor', display_name: 'Studio Noor', service_category: 'HAIR',
  logo_url: null, location_text: 'Hackney', rating: 4.9,
};

beforeEach(() => {
  jest.clearAllMocks();
  forgetLastShown();
  (getBookmarkedListings as jest.Mock).mockResolvedValue([]);
});

it('says it could not load, not that nothing is saved, when the first read fails', async () => {
  const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
  (getBookmarkedProviders as jest.Mock).mockRejectedValueOnce(new Error('Offline'));
  render(<BookmarkedProvidersScreen navigation={navigation} />);
  await waitFor(() => expect(screen.getByText("Couldn't load your providers")).toBeTruthy());
  expect(screen.queryByText('No Saved Providers')).toBeNull();

  // Try again reads once more and shows the list when it answers.
  (getBookmarkedProviders as jest.Mock).mockResolvedValueOnce([studio]);
  fireEvent.press(screen.getByText('Try again'));
  await waitFor(() => expect(screen.getByText('Studio Noor')).toBeTruthy());
  expect(screen.queryByText("Couldn't load your providers")).toBeNull();
  errorLog.mockRestore();
});

it('keeps the list it showed last and says it may be out of date when the refresh fails', async () => {
  rememberLastShown('savedProviders', 'client-1', {
    providers: [{ id: 'p-1', slug: 'studio-noor', name: 'Studio Noor', service: 'HAIR', logo: null, location: 'Hackney', rating: 4.9 }],
    offerIds: [],
  });
  const errorLog = jest.spyOn(console, 'error').mockImplementation(() => {});
  (getBookmarkedProviders as jest.Mock).mockRejectedValueOnce(new Error('Offline'));
  render(<BookmarkedProvidersScreen navigation={navigation} />);
  expect(screen.getByText('Studio Noor')).toBeTruthy();
  await waitFor(() => expect(screen.getByText(/may be out of date/)).toBeTruthy());
  expect(screen.getByText('Studio Noor')).toBeTruthy();
  errorLog.mockRestore();
});
