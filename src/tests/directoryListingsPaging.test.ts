// Search used to take the first 200 listings by name and stop: with 696 in the
// directory, everything late in the alphabet never showed and the result
// count stopped at 217 (17 providers + 200). getDirectoryListings now reads
// every matching listing a page at a time.

const mockRanges: [number, number][] = [];
const mockOr = jest.fn();
let mockTotal = 0;
let mockError: Error | null = null;
/** Whether the server reports a total (it does when asked for one). */
let mockCounts = true;
let mockInFlight = 0;
let mockMostInFlight = 0;
let mockAskedForCount = 0;

type MockChain = {
  select: (columns: string, options?: { count?: string }) => MockChain;
  eq: () => MockChain;
  order: () => MockChain;
  or: (filter: string) => MockChain;
  range: (from: number, to: number) => Promise<{ data: { id: string }[] | null; error: Error | null; count: number | null }>;
};

jest.mock('../lib/supabase', () => {
  let counting = false;
  const chain: MockChain = {
    select: (_columns: string, options?: { count?: string }) => {
      counting = options?.count === 'exact';
      if (counting) mockAskedForCount += 1;
      return chain;
    },
    eq: () => chain,
    order: () => chain,
    or: (filter: string) => { mockOr(filter); return chain; },
    range: (from: number, to: number) => {
      mockRanges.push([from, to]);
      const count = counting && mockCounts ? mockTotal : null;
      mockInFlight += 1;
      mockMostInFlight = Math.max(mockMostInFlight, mockInFlight);
      // Answers on a later tick, like the network, so requests can overlap.
      return new Promise((resolve) => setTimeout(() => {
        mockInFlight -= 1;
        if (mockError) return resolve({ data: null, error: mockError, count: null });
        const end = Math.min(to + 1, mockTotal);
        const data = from >= end ? [] : Array.from({ length: end - from }, (_, i) => ({ id: `l${from + i}` }));
        resolve({ data, error: null, count });
      }, 0));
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
    mockCounts = true;
    mockInFlight = 0;
    mockMostInFlight = 0;
    mockAskedForCount = 0;
  });

  it('returns every listing, not the first 200', async () => {
    mockTotal = 696;
    const rows = await getDirectoryListings('');
    expect(rows).toHaveLength(696);
    expect(mockRanges).toEqual([[0, 999]]);
  });

  it('reads the pages after the first all at once, in order', async () => {
    mockTotal = 2350;
    const rows = await getDirectoryListings('');
    expect(rows).toHaveLength(2350);
    expect(rows.map((r) => r.id)).toEqual(Array.from({ length: 2350 }, (_, i) => `l${i}`));
    expect(mockRanges).toEqual([[0, 999], [1000, 1999], [2000, 2349]]);
    // Only the first page asks for the total; pages two and three overlap.
    expect(mockAskedForCount).toBe(1);
    expect(mockMostInFlight).toBe(2);
  });

  it('keeps reading pages until one comes back short when no total comes back', async () => {
    mockTotal = 2350;
    mockCounts = false;
    const rows = await getDirectoryListings('');
    expect(rows).toHaveLength(2350);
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

  it('matches joined and spaced names, handles and treatments for unclaimed listings', async () => {
    await getDirectoryListings('@facebyjen');
    await getDirectoryListings('face by jen');
    for (const column of ['display_name', 'instagram', 'custom_service_type']) {
      const patterns = mockOr.mock.calls.map(([filter]) =>
        filter.split(',').find((part: string) => part.startsWith(column + '.imatch.')));
      expect(patterns[0]).toBeDefined();
      expect(patterns[0]).toBe(patterns[1]);
    }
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
