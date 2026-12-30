// Home's occasion panel reads every treatment it shows in one query, through
// getDiscoverServices, which keeps to live, active artists and active
// services with a photo.

const calls: { method: string; args: unknown[] }[] = [];

function mockChain() {
  const result = { data: [], error: null };
  const builder: Record<string, unknown> = {
    then: (resolve: (v: typeof result) => unknown) => resolve(result),
  };
  for (const m of ['eq', 'in', 'or', 'not', 'order', 'limit', 'range', 'contains']) {
    builder[m] = (...args: unknown[]) => {
      calls.push({ method: m, args });
      return builder;
    };
  }
  return builder;
}

jest.mock('../lib/supabase', () => ({
  supabase: {
    from: () => ({ select: (cols: string) => { calls.push({ method: 'select', args: [cols] }); return mockChain(); } }),
    rpc: jest.fn(),
  },
  clearCachedReads: jest.fn(),
}));

jest.mock('../services/database/account', () => ({
  getSessionUser: jest.fn(),
  ownProviderIdExclusion: jest.fn(async () => '(own-provider)'),
}));

import { getDiscoverServices } from '../services/database/portfolio';

describe('getDiscoverServices with several categories', () => {
  beforeEach(() => { calls.length = 0; });

  it('asks once for all of them, limited, live and active only, without the viewer’s own page', async () => {
    await getDiscoverServices(undefined, 200, undefined, { categories: ['MUA', 'nails'] });
    expect(calls.filter(call => call.method === 'select')).toHaveLength(1);
    expect(calls).toContainEqual({ method: 'in', args: ['service_category', ['MUA', 'NAILS']] });
    expect(calls).toContainEqual({ method: 'eq', args: ['is_active', true] });
    expect(calls).toContainEqual({ method: 'eq', args: ['provider.is_active', true] });
    expect(calls).toContainEqual({ method: 'eq', args: ['provider.has_gone_live', true] });
    expect(calls).toContainEqual({ method: 'not', args: ['provider_id', 'in', '(own-provider)'] });
    expect(calls).toContainEqual({ method: 'limit', args: [200] });
    const select = calls.find(call => call.method === 'select')!.args[0] as string;
    expect(select).toContain('service_images!inner');
  });
});
