import React from 'react';
import { render, screen, waitFor, fireEvent, act } from '@testing-library/react-native';
import SearchScreen from '../screens/client/SearchScreen';
import { forgetDefaultSearch } from '../features/search/searchResultsMemory';
import { getDirectoryListings, searchMenuMatches, getProviders, getProvidersAvailability, searchProvidersAndServices } from '../services/databaseService';

jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'),
  useFocusEffect: jest.fn(),
  useNavigation: () => ({ navigate: jest.fn(), setOptions: jest.fn() }),
  useIsFocused: () => true,
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: 'SafeAreaView',
  useSafeAreaInsets: () => ({ bottom: 0, left: 0, right: 0, top: 0 }),
}));
jest.mock('../contexts/ThemeContext', () => ({
  useEnterpriseTheme: () => ({ isDarkMode: false, theme: {} }),
  useTheme: () => ({ isDarkMode: false, palette: new Proxy({}, { get: () => '#1A1815' }), theme: {} }),
}));
jest.mock('../services/clientLocationService', () => ({
  resolveClientLocation: jest.fn(async () => ({ coords: null })),
}));
jest.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: null }) }));
jest.mock('../services/userLearningService', () => ({
  __esModule: true,
  default: { trackFilter: jest.fn(async () => {}), trackSearch: jest.fn(async () => {}) },
}));
jest.mock('../services/databaseService', () => {
  const getProviders = jest.fn();
  return {
    getProviders,
    // An empty query is served by getProviders, like the real function, so
    // the tab tests below can keep driving results through it.
    searchProvidersAndServices: jest.fn(async (_query: string, cat?: string) => ({
      providers: await getProviders(cat),
      services: [],
      correctedQuery: null,
    })),
    searchMenuMatches: jest.fn(async () => ({ counts: new Map(), ids: new Set() })),
    discoverBusinesses: jest.fn(async () => ({hits:new Map(),providers:[]})),
    recordDiscoveryAction: jest.fn(async () => undefined),
    getDirectoryListings: jest.fn(async () => []),
    getListingIdsMatchingMenu: jest.fn(async () => new Set()),
    logSearchEvent: jest.fn(),
    getProvidersAvailability: jest.fn(async () => new Map()),
    getProviderServiceFacets: jest.fn(async () => ({ priceRanges: new Map(), services: new Map() })),
    prefetchProviderBySlug: jest.fn(),
    getServiceCoverImages: jest.fn(async () => ({})),
  };
});

const provider = (slug: string, cat: string) => ({
  id: `id-${slug}`, slug, display_name: `Salon ${slug}`, service_category: cat, service_categories: [cat],
  rating: 4, review_count: 1, location_text: 'London', service_locations: [],
});

// Search remembers its default results for the session; each test starts
// without them.
beforeEach(() => forgetDefaultSearch());

describe('Search tab switching', () => {
  it('shows the tapped tab\'s providers', async () => {
    (getProviders as jest.Mock).mockImplementation(async (cat?: string) =>
      cat === 'NAILS' ? [provider('nails-one', 'NAILS')]
      : cat === 'HAIR' ? [provider('hair-one', 'HAIR')]
      : [provider('all-one', 'HAIR')]);

    render(<SearchScreen route={{ params: {} } as never} navigation={{ navigate: jest.fn(), setOptions: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()) } as never} />);
    await waitFor(() => expect(screen.getAllByText('Salon all-one').length).toBeGreaterThan(0));

    fireEvent.press(screen.getByText('Nails'));
    await waitFor(() => expect(screen.getAllByText('Salon nails-one').length).toBeGreaterThan(0));

    fireEvent.press(screen.getByText('Hair'));
    await waitFor(() => expect(screen.getAllByText('Salon hair-one').length).toBeGreaterThan(0));
    expect(screen.queryByText('Salon nails-one')).toBeNull();
  });
});

describe('Search directory listings', () => {
  it('shows the most loc services first even if the smaller menu has locs in its name', async () => {
    (getProviders as jest.Mock).mockResolvedValue([]);
    (getDirectoryListings as jest.Mock).mockResolvedValueOnce([
      { id: 'a', display_name: 'Locs Salon', service_category: 'HAIR', location_text: 'London' },
      { id: 'b', display_name: 'The Studio', service_category: 'HAIR', location_text: 'London' },
    ]);
    (searchMenuMatches as jest.Mock).mockResolvedValueOnce({
      ids: new Set(['a', 'b']), counts: new Map([['a', 1], ['b', 15]]),
    });
    render(<SearchScreen route={{ params: { initialQuery: 'locs' } } as never} navigation={{ navigate: jest.fn(), setOptions: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()) } as never} />);
    await waitFor(() => expect(screen.getByText('15 matching services')).toBeTruthy(), { timeout: 3000 });
    expect(screen.getAllByText(/matching service/)[0]).toBe(screen.getByText('15 matching services'));
    expect(screen.getByText('1 matching service')).toBeTruthy();
  });

  it('suggests an unclaimed business after a typo and finds it again by a menu-only service', async () => {
    (getProviders as jest.Mock).mockResolvedValue([]);
    (getDirectoryListings as jest.Mock).mockResolvedValueOnce([{
      id: 'simmi', display_name: 'Hair By Simmi', instagram: 'stylesbysimmi',
      service_category: 'HAIR', location_text: 'London', logo_url: null,
    }]);
    render(<SearchScreen route={{ params: {} } as never} navigation={{ navigate: jest.fn(), setOptions: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()) } as never} />);
    await waitFor(() => expect(screen.getByText('Hair By Simmi')).toBeTruthy());
    const input = screen.getByDisplayValue('');
    fireEvent(input, 'focus');
    fireEvent.changeText(input, 'hairbysimi');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Hair By Simmi' })).toBeTruthy(), { timeout: 2000 });
    fireEvent.press(screen.getByRole('button', { name: 'Hair By Simmi' }));
    expect(screen.getByDisplayValue('Hair By Simmi')).toBeTruthy();
    (searchMenuMatches as jest.Mock).mockResolvedValueOnce({ ids: new Set(['simmi']), counts: new Map() });
    fireEvent.changeText(input, 'silk wrap in London under £50');
    await waitFor(() => expect(searchMenuMatches).toHaveBeenCalledWith([['silk', 'wrap']], 50), { timeout: 2000 });
    await waitFor(() => expect(screen.getByText('Hair By Simmi')).toBeTruthy());
    expect(screen.getByText('Not on CERVICED yet')).toBeTruthy();
  });

  it('suggests hairbysimmi for "himmo", with the keyboard up or away, and opens that search', async () => {
    (getProviders as jest.Mock).mockResolvedValue([]);
    (getDirectoryListings as jest.Mock).mockResolvedValueOnce([{
      id: 'simmi', display_name: 'hairbysimmi', instagram: 'hairbysimmi',
      service_category: 'HAIR', location_text: 'London', logo_url: null,
    }]);
    render(<SearchScreen route={{ params: {} } as never} navigation={{ navigate: jest.fn(), setOptions: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()) } as never} />);
    await waitFor(() => expect(screen.getByText('hairbysimmi')).toBeTruthy());
    const input = screen.getByDisplayValue('');
    fireEvent(input, 'focus');
    fireEvent.changeText(input, 'himmo');
    await waitFor(() => expect(screen.getByRole('button', { name: 'hairbysimmi' })).toBeTruthy(), { timeout: 2000 });
    expect(screen.queryByText('Not on CERVICED yet')).toBeNull();
    fireEvent(input, 'blur');
    fireEvent.press(screen.getByRole('button', { name: 'hairbysimmi' }));
    await waitFor(() => expect(screen.getByText('Not on CERVICED yet')).toBeTruthy(), { timeout: 2000 });
  });

  it('shows businesses not on CERVICED after the bookable providers', async () => {
    (getProviders as jest.Mock).mockImplementation(async () => [provider('all-one', 'HAIR')]);
    (getDirectoryListings as jest.Mock).mockImplementationOnce(async () => [{
      id: 'listing-uuid', slug: 'fshairuk-hair', display_name: 'fshairuk', service_category: 'HAIR',
      location_text: 'Abbey Wood, South London', logo_url: null,
    }]);

    render(<SearchScreen route={{ params: {} } as never} navigation={{ navigate: jest.fn(), setOptions: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()) } as never} />);
    await waitFor(() => expect(screen.getAllByText('fshairuk').length).toBeGreaterThan(0));
    expect(screen.getByText('Not on CERVICED yet')).toBeTruthy();
    // Grey initial in place of the missing logo, and no Book Now.
    expect(screen.getByLabelText('fshairuk logo')).toBeTruthy();
    expect(screen.getByText('View')).toBeTruthy();
    expect(screen.getAllByText('Book Now')).toHaveLength(1);
  });
});

describe('Search tab switching under races', () => {
  const deferred = <T,>() => {
    let resolve!: (v: T) => void;
    const promise = new Promise<T>(r => { resolve = r; });
    return { promise, resolve };
  };

  it('keeps the LAST tapped tab when an earlier reply lands after a later one', async () => {
    const nails = deferred<unknown[]>();
    const hair = deferred<unknown[]>();
    (getProviders as jest.Mock).mockImplementation((cat?: string) =>
      cat === 'NAILS' ? nails.promise : cat === 'HAIR' ? hair.promise : Promise.resolve([provider('all-one', 'HAIR')]));

    render(<SearchScreen route={{ params: {} } as never} navigation={{ navigate: jest.fn(), setOptions: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()) } as never} />);
    await waitFor(() => expect(screen.getAllByText('Salon all-one').length).toBeGreaterThan(0));

    fireEvent.press(screen.getByText('Nails'));
    fireEvent.press(screen.getByText('Hair'));
    await act(async () => { hair.resolve([provider('hair-one', 'HAIR')]); });
    await act(async () => { nails.resolve([provider('nails-one', 'NAILS')]); });

    await waitFor(() => expect(screen.getAllByText('Salon hair-one').length).toBeGreaterThan(0));
    expect(screen.queryByText('Salon nails-one')).toBeNull();
  });

  it('shows the new tab even when the first reply is still in flight at mount', async () => {
    const first = deferred<unknown[]>();
    (getProviders as jest.Mock).mockImplementation((cat?: string) =>
      cat === 'NAILS' ? Promise.resolve([provider('nails-one', 'NAILS')]) : first.promise);

    render(<SearchScreen route={{ params: {} } as never} navigation={{ navigate: jest.fn(), setOptions: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()) } as never} />);
    fireEvent.press(screen.getByText('Nails'));
    await waitFor(() => expect(screen.getAllByText('Salon nails-one').length).toBeGreaterThan(0));
    await act(async () => { first.resolve([provider('all-one', 'HAIR')]); });
    expect(screen.queryByText('Salon all-one')).toBeNull();
    expect(screen.getAllByText('Salon nails-one').length).toBeGreaterThan(0);
  });

  it('tapping the active tab again returns to All', async () => {
    (getProviders as jest.Mock).mockImplementation(async (cat?: string) =>
      cat === 'NAILS' ? [provider('nails-one', 'NAILS')] : [provider('all-one', 'HAIR')]);
    render(<SearchScreen route={{ params: {} } as never} navigation={{ navigate: jest.fn(), setOptions: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()) } as never} />);
    await waitFor(() => expect(screen.getAllByText('Salon all-one').length).toBeGreaterThan(0));
    fireEvent.press(screen.getByText('Nails'));
    await waitFor(() => expect(screen.getAllByText('Salon nails-one').length).toBeGreaterThan(0));
    fireEvent.press(screen.getByText('Nails'));
    await waitFor(() => expect(screen.getAllByText('Salon all-one').length).toBeGreaterThan(0));
  });
});

describe('Search service cards', () => {
  it('shows the provider\'s availability tag on their service card too', async () => {
    (getProvidersAvailability as jest.Mock).mockImplementation(async () => new Map([['nails-studio', { status: 'available' }]]));
    (searchProvidersAndServices as jest.Mock).mockImplementation(async () => ({
      providers: [provider('nails-studio', 'NAILS')],
      services: [{
        serviceId: 'svc-1', providerId: 'id-nails-studio', providerSlug: 'nails-studio',
        providerName: 'Salon nails-studio', providerLogoUrl: null, providerLocation: 'London',
        isLinkOnly: false, name: 'Classic French', description: null,
        menuHeading: null, category: 'NAILS', price: 30, priceMax: null,
        durationMinutes: 60, rank: 1,
      }],
      correctedQuery: null,
    }));
    render(<SearchScreen route={{ params: { initialQuery: 'french' } } as never} navigation={{ navigate: jest.fn(), setOptions: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()) } as never} />);

    // One on the provider card, one on the service card.
    await waitFor(() => expect(screen.getAllByText('Slots Available')).toHaveLength(2), { timeout: 2000 });
    (getProvidersAvailability as jest.Mock).mockImplementation(async () => new Map());
  });
});

describe('Search services', () => {
  it('lists matching services, says what a typo was read as, and opens the service', async () => {
    (searchProvidersAndServices as jest.Mock).mockImplementation(async (query: string) => query
      ? {
          providers: [provider('nails-studio', 'NAILS')],
          services: [{
            serviceId: 'svc-1', providerId: 'id-nails-studio', providerSlug: 'nails-studio',
            providerName: 'Salon nails-studio', providerLogoUrl: null, providerLocation: 'London',
            isLinkOnly: false, name: 'Classic French', description: 'Short white French tips',
            menuHeading: 'French tips', category: 'NAILS', price: 30, priceMax: null,
            durationMinutes: 60, rank: 1,
          }],
          correctedQuery: 'french',
        }
      : { providers: [], services: [], correctedQuery: null });
    const navigate = jest.fn();
    render(<SearchScreen route={{ params: { initialQuery: 'frsnch' } } as never} navigation={{ navigate, setOptions: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()) } as never} />);

    await waitFor(() => expect(screen.getByText('Classic French')).toBeTruthy(), { timeout: 2000 });
    expect(screen.getByText('Short white French tips')).toBeTruthy();
    expect(screen.getByText('£30')).toBeTruthy();
    expect(screen.getByText('1h · Nails')).toBeTruthy();
    expect(screen.getByText('french')).toBeTruthy();
    expect(screen.getByText('1 service · 1 provider')).toBeTruthy();

    fireEvent.press(screen.getByLabelText('Classic French with Salon nails-studio'));
    expect(navigate).toHaveBeenLastCalledWith('ProviderProfile', {
      providerId: 'nails-studio', source: 'search', openServiceId: 'svc-1',
    });

    fireEvent.press(screen.getByLabelText('Book Classic French'));
    expect(navigate).toHaveBeenLastCalledWith('ProviderProfile', {
      providerId: 'nails-studio', source: 'search', openServiceId: 'svc-1',
    });

    // The provider strip under the service opens the profile, not the sheet.
    fireEvent.press(screen.getByLabelText('View Salon nails-studio'));
    expect(navigate).toHaveBeenLastCalledWith('ProviderProfile', { providerId: 'nails-studio', source: 'search' });
  });

  it('keeps the last results up while a typed search loads, instead of blanking to a spinner', async () => {
    (getProviders as jest.Mock).mockResolvedValue([provider('all-one', 'HAIR')]);
    // Set here, not inherited: an earlier test swaps this for its own.
    (searchProvidersAndServices as jest.Mock).mockImplementation(async () => ({
      providers: [provider('all-one', 'HAIR')], services: [], correctedQuery: null,
    }));
    render(<SearchScreen route={{ params: {} } as never} navigation={{ navigate: jest.fn(), setOptions: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()) } as never} />);
    await waitFor(() => expect(screen.getByText('Salon all-one')).toBeTruthy());

    // The typed search never comes back, so the screen stays loading.
    (searchProvidersAndServices as jest.Mock).mockImplementationOnce(() => new Promise(() => {}));
    fireEvent.changeText(screen.getByDisplayValue(''), 'nai');
    expect(screen.getByDisplayValue('nai')).toBeTruthy();
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 500)); });

    expect(screen.getByText('Salon all-one')).toBeTruthy();
    expect(screen.queryByText(/^Checking/)).toBeNull();
  });

  it('opens again with the last default results already there, refreshing them quietly', async () => {
    (getProviders as jest.Mock).mockResolvedValue([provider('all-one', 'HAIR')]);
    (searchProvidersAndServices as jest.Mock).mockImplementation(async () => ({
      providers: [provider('all-one', 'HAIR')], services: [], correctedQuery: null,
    }));
    const nav = () => ({ navigate: jest.fn(), setOptions: jest.fn(), goBack: jest.fn(), addListener: jest.fn(() => jest.fn()) }) as never;
    const first = render(<SearchScreen route={{ params: {} } as never} navigation={nav()} />);
    await waitFor(() => expect(screen.getByText('Salon all-one')).toBeTruthy());
    first.unmount();

    // The refresh never comes back: what shows is what was remembered.
    (searchProvidersAndServices as jest.Mock).mockImplementation(() => new Promise(() => {}));
    let opened: (() => void) | undefined;
    const reopenNav = {
      navigate: jest.fn(), setOptions: jest.fn(), goBack: jest.fn(),
      addListener: jest.fn((event: string, listener: () => void) => {
        if (event === 'transitionEnd') opened = listener;
        return jest.fn();
      }),
    } as never;
    render(<SearchScreen route={{ params: {} } as never} navigation={reopenNav} />);
    // The grid waits for Search to finish opening, so it isn't built during the grow.
    expect(screen.queryByText('Salon all-one')).toBeNull();
    act(() => opened?.());
    expect(screen.getByText('Salon all-one')).toBeTruthy();
    expect(screen.queryByText('Searching…')).toBeNull();
    expect(screen.queryByLabelText(/^Checking/)).toBeNull();
  });
});
