import {
  cleanSearch,
  discoveryAlternatives,
  discoveryIntent,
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

it('passes the treatment and area separately to the discovery index', () => {
  const intent = discoveryIntent('bariders i east londone');
  expect(intent.terms).toContain('braid');
  expect(intent.locations).toContain('Tower Hamlets');
  expect(discoveryIntent('I am looking for a provider that offeres chrome powder in Leeds').terms)
    .toEqual(['chrome powder']);
  expect(discoveryIntent('I am looking for arcyluc nails in').terms).toContain('acrylic');
  expect(discoveryIntent('@bariders').terms).toEqual(['@bariders']);
});

it.each([
  ['I need my wig laid', 'wig install'],
  ['who does good knotless near me', 'knotless braids'],
  ['someone to fix my broken nail', 'nail repair'],
  ['someone who does 4c hair', '4c'],
  ['natural looking lashes', 'classic lashes'],
  ['nails that look like my own', 'natural nail overlay'],
  ['I need my hair done for my birthday', 'occasion hair'],
  ['someone to do my hair', 'hairstylist'],
  ['knotles brades', 'knotless braids'],
  ['biam nails', 'builder gel'],
  ['fruntal instal', 'frontal install'],
  ['lash tec', 'lash extensions'],
  ['mua', 'makeup artist'],
  ['loc retwis', 'loc retwist'],
  ['sow in', 'sew in'],
  ['sew in weave in Leeds', 'sew in'],
])('understands %s in the discovery index', (query, term) => {
  expect(discoveryIntent(query).terms).toContain(term);
});
it('keeps the size, location and price together and flags unverified inclusions', async () => {
  const intent = discoveryIntent("I'm looking for a braider in East London who does small knotless under £120 and includes hair");
  expect(intent.terms).toContain('small knotless braids');
  expect(intent.terms).not.toContain('braid');
  expect(intent.locations).toContain('Stratford');
  expect(intent.locations).not.toContain('London');
  expect(intent.ceiling).toBe(120);
  expect((await constrainDiscovery(intent, [], [], () => true)).note).toContain('whether hair is included');
});
it('offers visible changes to location, budget and wording', () => {
  expect(discoveryAlternatives('biam nails in East London under £45')).toEqual(expect.arrayContaining([
    'BIAB in East London under £45', 'biam nails in London under £45', 'biam nails in East London',
  ]));
});
it('keeps postcode districts and recognises Westfield Stratford', () => {
  expect(discoveryIntent('braids around E16').locations).toEqual(['E16']);
  expect(discoveryIntent('braids E16 1AA under £90').locations).toEqual(['E16']);
  expect(discoveryIntent('braids near Westfield Stratford').locations).toContain('Stratford');
});

it('ranks providers by distinct matching service count before name and popularity in Recommended', () => {
  const few = { name: 'Locs', matchingServiceCount: 2, discoveryHit: { match_kind: 'alias', boost: true } };
  const many = { name: 'Studio', matchingServiceCount: 19 };
  const some = { name: 'Hair Studio', matchingServiceCount: 8 };
  const terms = { compact: 'locs', words: ['locs'], locations: [] };
  expect(mergeSearchListings([few, some], [many], terms)).toEqual([many, some, few]);
  expect(mergeSearchListings([some, many], [], terms)).toEqual([many, some]);
  expect(mergeSearchListings([few, some], [many], null)).toEqual([few, some, many]);
  expect(discoveryIntent('locs').terms).toEqual(expect.arrayContaining(['locs', 'retwist', 'dreadlocks']));
});
