import { directoryIntent, matchDirectory, nearBusinessNames, searchSuggestions } from '../features/providers/directorySearch';
import { profileSearchText } from '../utils/searchQuery';

const rows = [
  { id: '1', display_name: 'Hair By Simmi', instagram: 'styles.by.simmi', location_text: 'Hackney, London',
    service_category: 'HAIR', custom_service_type: 'Hair: Weaves', logo_url: null, latitude: null, longitude: null },
  { id: '2', display_name: 'The Studio', instagram: 'jen_nails', location_text: 'Leeds',
    service_category: 'NAILS', custom_service_type: 'BIAB', logo_url: null, latitude: null, longitude: null },
];
const find = (query: string, ids: string[] = []) => matchDirectory(rows, directoryIntent(query), new Set(ids)).map(m => m.row.id);

it.each(['simm', 'Simmi Hair', 'hairbysimi', 'hair by simim', '@stylesbysimi',
  'https://www.instagram.com/styles.by.simmi/?igsh=123'])('finds a directory business by %s', query => {
  expect(find(query)).toEqual(['1']);
});
it('does not treat a link to a post as a business profile', () => {
  expect(profileSearchText('https://instagram.com/p/abc/')).toBe('https://instagram.com/p/abc/');
  expect(profileSearchText('https://instagram.com/jen_nails/?igsh=secret')).toBe('@jen_nails');
});
it('finds menu-only treatments and respects place and price constraints', () => {
  expect(find('chrome powder')).toEqual([]);
  expect(find('chrome powder in Leeds', ['1', '2'])).toEqual(['2']);
  expect(find('BIAB under £25')).toEqual([]);
  expect(find('BIAB under £25', ['2'])).toEqual(['2']);
  expect(find('%_*')).toEqual([]);
});
it('asks for both forms of builder gel and skips handles', () => {
  expect(directoryIntent('builder gel in Leeds').phrases).toEqual([['builder', 'gel'], ['biab']]);
  expect(directoryIntent('@jen_nails').phrases).toEqual([]);
  expect(find('builder gel')).toEqual(['2']);
});
it('suggests completions with the current area and budget', () => {
  expect(searchSuggestions('simm in London under £50', [{ name: 'Hair By Simmi' }, { name: 'Unrelated' }], []))
    .toEqual([{ label: 'Hair By Simmi', query: 'Hair By Simmi in London under £50' }]);
  expect(searchSuggestions('gel', [], [{ name: 'Gel manicure' }])).toEqual([{ label: 'Gel manicure', query: 'Gel manicure' }]);
});

describe('a misspelt business name', () => {
  // As the real listing is stored: one joined word, name and handle alike.
  const names = [
    { display_name: 'hairbysimmi', instagram: 'hairbysimmi', location_text: 'Hackney, London' },
    { display_name: 'FacebyJen', instagram: null, location_text: 'Leeds' },
    { display_name: 'Chax Nailz', instagram: 'chaxnailz', location_text: 'London' },
  ];

  it.each(['himmo', 'simmo', 'gimmi', 'Himmo'])('suggests hairbysimmi for %s', typed => {
    expect(nearBusinessNames(typed, names)).toEqual(['hairbysimmi']);
  });
  it('puts the closest name first', () => {
    expect(nearBusinessNames('simmo', [{ display_name: 'Hair by Simme' }, { display_name: 'Simmo Lashes' }]))
      .toEqual(['Simmo Lashes', 'Hair by Simme']);
  });
  it('finds a joined name by its words in another order, ahead of everyone in the trade', () => {
    const listing = (id: string, display_name: string) => ({ id, display_name, instagram: display_name, location_text: 'London',
      service_category: 'HAIR', custom_service_type: 'Hair', logo_url: null, latitude: null, longitude: null });
    const found = matchDirectory([listing('a', '12trimstreet'), listing('b', 'hairbysimmi')], directoryIntent('simmi hair'), new Set());
    const scores = new Map(found.map(match => [match.row.id, match.relevance]));
    expect(scores.get('b')).toBeGreaterThan(50);
    expect(scores.get('a')).toBeLessThan(50);
  });
  it('keeps to the place asked for', () => {
    expect(nearBusinessNames('himmo in Leeds', names)).toEqual([]);
    expect(nearBusinessNames('himmo in London', names)).toEqual(['hairbysimmi']);
  });
  it('has nothing to suggest for trade words, short words or nonsense', () => {
    for (const typed of ['nailz', 'nails', 'gel', 'zzzzz', '', '@']) expect(nearBusinessNames(typed, names)).toEqual([]);
  });
  it('is only offered when no name fits as typed, and never as a result', () => {
    expect(searchSuggestions('himmo', [], [], ['hairbysimmi'])).toEqual([{ label: 'hairbysimmi', query: 'hairbysimmi' }]);
    expect(searchSuggestions('himmo', [{ name: 'Himmo Hair' }], [], ['hairbysimmi']).map(s => s.label)).toEqual(['Himmo Hair']);
    expect(find('himmo')).toEqual([]);
  });
});
