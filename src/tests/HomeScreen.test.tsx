import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import HomeScreen from '../screens/client/HomeScreen';
import { HOME_SNAPSHOT_VERSION, writeHomeSnapshot } from '../features/home/homeSnapshot';

const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: jest.fn(),
  // addListener/getParent: Home listens for the stack's transitionEnd to
  // reshuffle its browse rails only once it's hidden (useReshuffleWhenHidden).
  useNavigation: () => ({
    navigate: mockNavigate,
    addListener: jest.fn(() => () => {}),
    getParent: () => ({ isFocused: () => true }),
  }),
  useIsFocused: () => true,
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));

jest.mock('../contexts/ThemeContext', () => ({
  useEnterpriseTheme: () => ({ isDarkMode: false, theme: {} }),
  useTheme: () => ({
    isDarkMode: false,
    palette: new Proxy({}, { get: () => '#1A1815' }),
    theme: {},
  }),
}));
jest.mock('../features/home/LocationModal', () => () => null);
jest.mock('../services/clientLocationService', () => ({
  resolveClientLocation: jest.fn(async () => ({ coords: null })),
}));

// Signed out unless a test signs someone in.
let mockUser: { id: string } | null = null;
jest.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: mockUser }) }));
// No upcoming bookings unless a test sets some.
let mockUpcoming: unknown[] = [];
jest.mock('../contexts/BookingContext', () => ({
  useBooking: () => ({ bookings: [], upcomingBookings: mockUpcoming }),
}));
jest.mock('../stores/useBookmarkStore', () => {
  const value = { bookmarkedIds: [], loadBookmarks: jest.fn(() => new Promise(() => {})) };
  return { useBookmarkStore: () => value };
});
jest.mock('../services/userLearningService', () => ({
  __esModule: true,
  default: {
    getOrderedServiceCategories: jest.fn(() => new Promise(() => {})),
    getPersonalizedProviders: jest.fn(() => new Promise(() => {})),
    getRecentInteractions: jest.fn(() => []),
    initialize: jest.fn(() => new Promise(() => {})),
    setUserProfile: jest.fn(),
  },
}));
jest.mock('../services/databaseService', () => ({
  getActivePromotions: jest.fn(() => new Promise(() => {})),
  getNewProviders: jest.fn(() => new Promise(() => {})),
  getOwnProviderIds: jest.fn(async () => []),
  getProviders: jest.fn(async () => [{ id: 'salon-1', slug: 'test-salon', display_name: 'Test Salon', service_category: 'HAIR' }]),
  getTopRatedProviders: jest.fn(() => new Promise(() => {})),
  getTrendingProviders: jest.fn(() => new Promise(() => {})),
  getFeaturedListings: jest.fn(async () => []),
  getTreatmentListings: jest.fn(async () => []),
  getListingsNear: jest.fn(async () => []),
  getBookmarkedListings: jest.fn(async () => []),
  getDiscoverServices: jest.fn(() => new Promise(() => {})),
  getProviderIdsByServiceAudience: jest.fn(() => new Promise(() => {})),
  getUnreadNotificationCount: jest.fn(() => new Promise(() => {})),
  getProvidersAvailability: jest.fn(async () => new Map()),
  prefetchProviderBySlug: jest.fn(),
  // Reached only when someone is signed in.
  subscribeToNotificationChanges: jest.fn(() => () => {}),
  getSeenTours: jest.fn(async () => []),
  markTourSeen: jest.fn(async () => {}),
}));

describe('HomeScreen', () => {
  it('renders the client home entry point', async () => {
    render(<HomeScreen />);

    expect(screen.getByText('CERVICED')).toBeTruthy();
    expect(screen.getByText('CHOOSE YOUR SERVICE')).toBeTruthy();
    // Personalisation stays pending; the provider rails must still populate,
    // once Home stops holding them (HOME_REVEAL_MAX_WAIT_MS).
    await waitFor(() => expect(screen.getAllByText('Test Salon').length).toBeGreaterThan(0), { timeout: 4000 });
  });

  it('shows the picked listings under Artists to know, each marked Not on CERVICED yet', async () => {
    const { getFeaturedListings } = jest.requireMock('../services/databaseService');
    getFeaturedListings.mockResolvedValueOnce([{
      id: 'listing-1', display_name: 'Listed Lashes', service_category: 'LASHES', location_text: 'Hackney',
      logo_url: null, custom_service_type: null, latitude: null, longitude: null, instagram: null,
    }]);
    render(<HomeScreen />);

    await waitFor(() => expect(screen.getByText('ARTISTS TO KNOW')).toBeTruthy(), { timeout: 4000 });
    expect(screen.getByText('Listed Lashes')).toBeTruthy();
    expect(screen.getByText('Not on CERVICED yet')).toBeTruthy();
  });

  it('shows a row for each treatment that has listings, and hides the rest', async () => {
    const { getTreatmentListings } = jest.requireMock('../services/databaseService');
    getTreatmentListings.mockImplementation(async (treatment: string) => treatment === 'frontalsAndWigs' ? [{
      id: 'listing-2', display_name: 'Frontal Studio', service_category: 'HAIR', location_text: 'Peckham',
      logo_url: 'https://example.com/l.png', custom_service_type: null, latitude: null, longitude: null, instagram: null,
    }] : []);
    render(<HomeScreen />);

    await waitFor(() => expect(screen.getByText('FRONTALS & WIG INSTALLS')).toBeTruthy(), { timeout: 4000 });
    expect(screen.getByText('Frontal Studio')).toBeTruthy();
    expect(screen.getByText('Not on CERVICED yet')).toBeTruthy();
    expect(screen.queryByText('LIP FILLERS')).toBeNull();
    expect(screen.queryByText('ACRYLICS')).toBeNull();
    expect(getTreatmentListings.mock.calls.map((call: unknown[]) => call[0])).toEqual(
      expect.arrayContaining(['frontalsAndWigs', 'lipFillers', 'acrylics']),
    );
    getTreatmentListings.mockImplementation(async () => []);
  });

  it('fills Male services with loc maintenance listings, marked Not on CERVICED yet', async () => {
    const { getTreatmentListings } = jest.requireMock('../services/databaseService');
    getTreatmentListings.mockImplementation(async (treatment: string) => treatment === 'locMaintenance' ? [{
      id: 'listing-3', display_name: 'Retwist Room', service_category: 'HAIR', location_text: 'Brixton',
      logo_url: 'https://example.com/r.png', custom_service_type: null, latitude: null, longitude: null, instagram: null,
    }] : []);
    render(<HomeScreen />);

    await waitFor(() => expect(screen.getByText('Retwist Room')).toBeTruthy(), { timeout: 4000 });
    expect(screen.getByText('MALE SERVICES')).toBeTruthy();
    expect(screen.getByText('Not on CERVICED yet')).toBeTruthy();
    getTreatmentListings.mockImplementation(async () => []);
  });

  it('fills Kids services with listings that offer kids\' services', async () => {
    const { getTreatmentListings } = jest.requireMock('../services/databaseService');
    getTreatmentListings.mockImplementation(async (treatment: string) => treatment === 'kids' ? [{
      id: 'listing-4', display_name: 'Little Braids', service_category: 'HAIR', location_text: 'Ilford',
      logo_url: 'https://example.com/k.png', custom_service_type: null, latitude: null, longitude: null, instagram: null,
    }] : []);
    render(<HomeScreen />);

    await waitFor(() => expect(screen.getByText('Little Braids')).toBeTruthy(), { timeout: 4000 });
    expect(screen.getByText('KIDS SERVICES')).toBeTruthy();
    getTreatmentListings.mockImplementation(async () => []);
  });

  it('shows the London area rows to everyone, with listings on the map inside each', async () => {
    const { getListingsNear } = jest.requireMock('../services/databaseService');
    getListingsNear.mockImplementation(async (latitude: number) => latitude < 51.5 ? [{
      id: 'listing-5', display_name: 'Peckham Plaits', service_category: 'HAIR', location_text: 'Peckham',
      logo_url: 'https://example.com/p.png', custom_service_type: null, latitude: 51.474, longitude: -0.069, instagram: null,
    }] : []);
    render(<HomeScreen />);

    await waitFor(() => expect(screen.getByText('SOUTH LONDON PROVIDERS')).toBeTruthy(), { timeout: 4000 });
    expect(screen.getByText('Peckham Plaits')).toBeTruthy();
    // Areas with nothing inside them don't show.
    expect(screen.queryByText('NORTH LONDON PROVIDERS')).toBeNull();
    // See more opens Search on the same area, not a grid on Home.
    fireEvent.press(screen.getByText('SEE MORE >'));
    expect(mockNavigate).toHaveBeenCalledWith('Search', { area: 'south-london' });
    getListingsNear.mockImplementation(async () => []);
  });

  it('holds the sections back until its reads land, instead of showing them one at a time', async () => {
    render(<HomeScreen />);
    // The provider list has landed, but the rails and ranking haven't, so
    // nothing should be on screen yet to jump around when they do.
    await waitFor(() => expect(jest.requireMock('../services/databaseService').getProviders).toHaveBeenCalled());
    expect(screen.queryByText('Test Salon')).toBeNull();
    // Trending and the rest never answer here, so Home shows what it has once
    // its limit passes rather than holding the skeleton for ever.
    await waitFor(() => expect(screen.getAllByText('Test Salon').length).toBeGreaterThan(0), { timeout: 4000 });
  });

  describe('coming up', () => {
    afterEach(() => {
      mockUpcoming = [];
    });

    it('shows nothing and no count when nothing is booked', () => {
      render(<HomeScreen />);
      expect(screen.queryByText('COMING UP')).toBeNull();
      expect(screen.getByLabelText('Bookings')).toBeTruthy();
    });

    it('shows the next bookings and counts them on the Bookings button', () => {
      mockUpcoming = [
        { id: 'b1', providerId: 'p1', providerName: 'Amara Lashes', providerImage: null, serviceName: 'Classic infill', bookingDate: '2099-01-05', bookingTime: '11:00', status: 'upcoming' },
        { id: 'b2', providerId: 'p2', providerName: 'Nails by Sian', providerImage: null, serviceName: 'BIAB', bookingDate: '2099-01-09', bookingTime: '14:30', status: 'upcoming' },
      ];
      render(<HomeScreen />);
      expect(screen.getByText('COMING UP')).toBeTruthy();
      expect(screen.getByText('Amara Lashes')).toBeTruthy();
      expect(screen.getByText('Nails by Sian')).toBeTruthy();
      expect(screen.getByText('2')).toBeTruthy();
      expect(screen.getByLabelText('Bookings, 2 coming up')).toBeTruthy();
    });
  });

  describe('signed in, with last visit saved on this phone', () => {
    afterEach(async () => {
      mockUser = null;
      await AsyncStorage.clear();
    });

    it('opens on what it showed last time while the fresh read is still out', async () => {
      mockUser = { id: 'user-1' };
      const saved = {
        id: 'salon-2', slug: 'saved-salon', name: 'Saved Salon', service: 'HAIR', logo: null,
        logoFraming: null, rating: 0, priceTier: null, businessType: null, latitude: null, longitude: null,
      };
      await writeHomeSnapshot({
        version: HOME_SNAPSHOT_VERSION,
        savedAt: Date.now(),
        userId: 'user-1',
        providers: [saved],
        newProviders: [],
        topRated: [],
        trending: [saved],
        recommended: [saved],
        services: [],
        availability: [],
      });
      // The fresh list never answers, so the saved copy is the only place
      // this provider can come from.
      jest.requireMock('../services/databaseService').getProviders.mockImplementationOnce(() => new Promise(() => {}));

      render(<HomeScreen />);

      await waitFor(() => expect(screen.getAllByText('Saved Salon').length).toBeGreaterThan(0), { timeout: 4000 });
      expect(jest.requireMock('../services/databaseService').getProviders).toHaveBeenCalled();
    });
  });
});
