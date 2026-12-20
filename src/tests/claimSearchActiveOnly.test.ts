// The Welcome screen's claim search must only offer live listings. A
// taken-down listing (is_active = false) is hidden from Search, and an old
// "DO NOT BOOK — TEST" row once showed up here because this check was missing.

const mockOr = jest.fn();
const mockEq = jest.fn();

type MockChain = {
  select: () => MockChain;
  eq: (column: string, value: unknown) => MockChain;
  or: (filter: string) => MockChain;
  limit: () => Promise<{ data: unknown[]; error: null }>;
  maybeSingle: () => Promise<{ data: null; error: null }>;
};

jest.mock('../lib/supabase', () => {
  const chain: MockChain = {
    select: () => chain,
    eq: (column: string, value: unknown) => { mockEq(column, value); return chain; },
    or: (filter: string) => { mockOr(filter); return chain; },
    limit: () => Promise.resolve({ data: [], error: null }),
    maybeSingle: () => Promise.resolve({ data: null, error: null }),
  };
  return { supabase: { from: () => chain }, clearCachedReads: jest.fn(), forgetCachedReads: jest.fn() };
});

import { getUnclaimedProviderDetail, searchUnclaimedProviders } from '../services/databaseService';

describe('claim search offers only active listings', () => {
  beforeEach(() => mockEq.mockReset());

  it('searches unclaimed, active listings', async () => {
    await searchUnclaimedProviders('@hairbysimmi');
    for (const field of ['display_name', 'instagram']) {
      expect(mockOr).toHaveBeenCalledWith(expect.stringContaining(field + '.imatch.'));
    }
    expect(mockEq).toHaveBeenCalledWith('is_claimed', false);
    expect(mockEq).toHaveBeenCalledWith('is_active', true);
  });

  it('opens a listing only while it is unclaimed and active', async () => {
    await getUnclaimedProviderDetail('11111111-1111-1111-1111-111111111111');
    expect(mockEq).toHaveBeenCalledWith('is_claimed', false);
    expect(mockEq).toHaveBeenCalledWith('is_active', true);
  });
});
