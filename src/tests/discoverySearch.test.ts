import {
  cleanSearch,
  discoveryIntent,
  inBounds,
  placeSuggestions,
  searchableHistory,
} from '../features/providers/discovery';
import { mergeSearchListings } from '../features/providers/directoryListings';
import { constrainDiscovery } from '../features/providers/discoveryConstraints';
import type { ServiceSearchResult } from '../services/databaseService';
const mockSlots = jest.fn();
jest.mock('../services/AvailabilityService', () => ({
  AvailabilityService: { getAvailableSlots: (...args: unknown[]) => mockSlots(...args) },
}));

it('recognises a likely budget, preserving business names and quantities', () => {
  expect(discoveryIntent('russian lashes 40')).toMatchObject({ ceiling: 40, terms: ['russian lashes'] });
  expect(discoveryIntent('Studio 54').ceiling).toBeNull();
  expect(discoveryIntent('filler 2ml').ceiling).toBeNull();
  expect(discoveryIntent('silk press SE18').locations).toContain('SE18');
  expect(discoveryIntent('black hair specialist').terms).toContain('coily');
  expect(discoveryIntent('pink salon Hackney').terms).toContain('pink');
});
it('suggests places and retains the treatment', () => {
  expect(placeSuggestions('lashes in hackn')).toContainEqual({
    label: 'Hackney',
    query: 'lashes in Hackney',
  });
});
it('strips tracking information from booking links and excludes links from recent searches', () => {
  for (const site of ['www.fresha.com', 'booksy.com', 'treatwell.co.uk']) {
    const query = 'https://' + site + '/jen/?ref=secret';
    expect(cleanSearch(query)).not.toContain('secret');
    expect(discoveryIntent(query).link).toBe(true);
    expect(searchableHistory(query)).toBe('');
  }
  expect(searchableHistory('email@example.com')).toBe('');
});
it('keeps map results inside the selected bounds and never treats missing coordinates as zero', () => {
  const area = { latitude: 51.5, longitude: 0, latitudeDelta: 0.1, longitudeDelta: 0.1 };
  expect(inBounds({ latitude: 51.51, longitude: 0 }, area)).toBe(true);
  expect(inBounds({ latitude: 51.51, longitude: null }, area)).toBe(false);
  expect(inBounds({ latitude: 51.8, longitude: 0 }, area)).toBe(false);
});
it('uses learning only to break relevance ties', () => {
  const a = { name: 'One', discoveryHit: { boost: false, match_kind: 'profile' } };
  const b = { name: 'Two', discoveryHit: { boost: true, match_kind: 'profile' } };
  const exact = { ...a, name: 'Art' };
  expect(mergeSearchListings([a, b, exact], [], { compact: 'art', words: [], locations: [] })).toEqual([
    exact,
    b,
    a,
  ]);
});
it('checks each matched service on the requested day and excludes request-only slots and unclaimed listings', async () => {
  const intent = discoveryIntent('braids tomorrow', new Date(2026, 11, 31));
  expect(intent.date).toBe('2027-01-01');
  const card = {
    providerId: 'p',
    isListing: false,
    isLinkOnly: false,
    name: 'One',
    location: '',
    latitude: null,
    longitude: null,
  };
  const service = {
    providerSlug: 'one',
    providerId: 'p',
    serviceId: 'a',
    durationMinutes: 50,
  } as ServiceSearchResult;
  mockSlots
    .mockResolvedValueOnce([{ isBooked: true }, { isByRequest: true }])
    .mockResolvedValueOnce([{ isBooked: false }]);
  const result = await constrainDiscovery(
    intent,
    [card, { ...card, providerId: 'listing', isListing: true }],
    [service, { ...service, serviceId: 'b' }],
    () => true,
  );
  expect(result.matched).toEqual([card]);
  expect(result.services.map((s) => s.serviceId)).toEqual(['b']);
  expect(mockSlots).toHaveBeenCalledWith('one', '2027-01-01', '50 min', 'a');
});
