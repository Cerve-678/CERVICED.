import { postTownCase, toResolvedAddress, toSuggestions } from './ukAddress';

describe('toSuggestions', () => {
  it('keeps the id and the line to show', () => {
    expect(toSuggestions([
      { id: 'paf_123', suggestion: 'Flat H, Linden Court, 12 Bramble Walk, London, AB1' },
    ])).toEqual([{ id: 'paf_123', label: 'Flat H, Linden Court, 12 Bramble Walk, London, AB1' }]);
  });

  it('drops hits without a usable id or line', () => {
    expect(toSuggestions([
      { id: '', suggestion: 'x' },
      { id: 'paf/../1', suggestion: 'x' },
      { id: 'paf_1', suggestion: '  ' },
      null,
    ])).toEqual([]);
    expect(toSuggestions(undefined)).toEqual([]);
  });
});

describe('toResolvedAddress', () => {
  it('keeps the flat and building, and writes the town as a place name', () => {
    expect(toResolvedAddress({
      line_1: 'Flat H', line_2: 'Linden Court', line_3: '12 Bramble Walk',
      post_town: 'LONDON', postcode: 'AB1 2CD', latitude: 51.5, longitude: -0.1,
    })).toEqual({
      address: 'Flat H, Linden Court, 12 Bramble Walk, London, AB1 2CD',
      latitude: 51.5,
      longitude: -0.1,
    });
  });

  it('skips empty lines and reads coordinates given as text', () => {
    expect(toResolvedAddress({
      line_1: '30 Bramble Walk', line_2: '', line_3: '', post_town: 'LONDON',
      postcode: 'ab1 2cd', latitude: '51.6', longitude: '-0.15',
    })).toEqual({ address: '30 Bramble Walk, London, AB1 2CD', latitude: 51.6, longitude: -0.15 });
  });

  it('has no point when Royal Mail has none, rather than a 0,0 pin', () => {
    expect(toResolvedAddress({
      line_1: '1 New Road', post_town: 'LEEDS', postcode: 'AB1 2CD', latitude: '', longitude: '',
    })).toEqual({ address: '1 New Road, Leeds, AB1 2CD', latitude: null, longitude: null });
  });

  it('refuses an address with no postcode or no lines', () => {
    expect(toResolvedAddress({ line_1: '1 New Road', post_town: 'LEEDS' })).toBeNull();
    expect(toResolvedAddress({ postcode: 'AB1 2CD' })).toBeNull();
  });
});

describe('postTownCase', () => {
  it('capitalises words but not the small joining ones', () => {
    expect(postTownCase('SOUTHEND-ON-SEA')).toBe('Southend-on-Sea');
    expect(postTownCase('NEWCASTLE UPON TYNE')).toBe('Newcastle upon Tyne');
    expect(postTownCase('WESTON-SUPER-MARE')).toBe('Weston-super-Mare');
    expect(postTownCase('LONDON')).toBe('London');
  });
});
