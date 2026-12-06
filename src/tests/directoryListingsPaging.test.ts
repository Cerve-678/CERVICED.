// Search used to take the first 200 listings by name and stop: with 696 in the
// directory, everything late in the alphabet never showed and the result
// count stopped at 217 (17 providers + 200). getDirectoryListings now reads
// every matching listing a page at a time.

const mockRanges: [number, number][] = [];
const mockOr = jest.fn();
let mockTotal = 0;
let mockError: Error | null = null;

type MockChain = {
  select: () => MockChain;
  eq: () => MockChain;
  order: () => MockChain;
  or: (filter: string) => MockChain;
  range: (from: number, to: number) => Promise<{ data: { id: string }[] | null; error: Error | null }>;
};

jest.mock('../lib/supabase', () => {
  const chain: MockChain = {
    select: () => chain,
    eq: () => chain,
    order: () => chain,
    or: (filter: string) => { mockOr(filter); return chain; },
    range: (from: number, to: number) => {
      mockRanges.push([from, to]);
      if (mockError) return Promise.resolve({ data: null, error: mockError });
      const end = Math.min(to + 1, mockTotal);
      const data = from >= end ? [] : Array.from({ length: end - from }, (_, i) => ({ id: `l${from + i}` }));
      return Promise.resolve({ data, error: null });
    },
  };
  return { supabase: { from: () => chain }, clearCachedReads: jest.fn(), forgetCachedReads: jest.fn() };
});

import { getDirectoryListings } from '../services/databaseService';

describe('getDirectoryListings', () => {
  beforeEach(() => {
    mockRanges.length = 0;
    mockOr.mockReset();
    mockTotal = 0;
    mockError = null;
  });

  it('returns every listing, not the first 200', async () => {
    mockTotal = 696;
    const rows = await getDirectoryListings('');
    expect(rows).toHaveLength(696);
    expect(mockRanges).toEqual([[0, 999]]);
  });

  it('keeps reading pages until one comes back short', async () => {
    mockTotal = 2350;
    const rows = await getDirectoryListings('');
    expect(rows).toHaveLength(2350);
    expect(new Set(rows.map((r) => r.id)).size).toBe(2350);
    expect(mockRanges).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });

  it('stops at the ceiling however many there are', async () => {
    mockTotal = 9000;
    const rows = await getDirectoryListings('');
    expect(rows).toHaveLength(5000);
    expect(mockRanges.at(-1)).toEqual([4000, 4999]);
  });

  it('applies the search to every page', async () => {
    mockTotal = 1200;
    await getDirectoryListings('braids');
    expect(mockRanges).toHaveLength(2);
    expect(mockOr).toHaveBeenCalledTimes(2);
    expect(mockOr.mock.calls[0]?.[0]).toContain('display_name.ilike.%braids%');
  });

  it('finds a category in the imported service type too', async () => {
    mockTotal = 10;
    await getDirectoryListings('', 'LASHES');
    // "lash" covers lashes, eyelash and eyelashes.
    expect(mockOr).toHaveBeenCalledWith('service_category.eq.LASHES,custom_service_type.ilike.%lash%');
  });

  it('throws when a page fails', async () => {
    mockError = new Error('offline');
    await expect(getDirectoryListings('')).rejects.toThrow('offline');
  });
});
