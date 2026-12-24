import { createExpiredTokenRetryFetch } from '../utils/expiredTokenRetry';

const BASE = 'https://example.supabase.co';

const expired = () =>
  new Response(JSON.stringify({ code: 'PGRST303', details: null, hint: null, message: 'JWT expired' }), { status: 401 });
const ok = (token: string) => new Response(JSON.stringify({ token }), { status: 200 });

/** A server that refuses the token "old" as expired and accepts any other. */
function fakeServer(refuse: (token: string) => Response = expired) {
  const sent: { url: string; token: string; body: unknown }[] = [];
  const fetchImpl = jest.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const token = (new Headers(init?.headers).get('Authorization') ?? '').replace('Bearer ', '');
    sent.push({ url, token, body: init?.body });
    return token === 'old' ? refuse(token) : ok(token);
  }) as unknown as typeof fetch;
  return { fetchImpl, sent };
}

const withToken = (token: string, init: RequestInit = {}): RequestInit => ({
  ...init,
  headers: new Headers({ Authorization: `Bearer ${token}`, apikey: 'anon' }),
});

describe('expiredTokenRetry', () => {
  it('resends a read refused as "JWT expired" once, with the fresh token', async () => {
    const server = fakeServer();
    const retrying = createExpiredTokenRetryFetch(server.fetchImpl, async () => 'fresh');

    const response = await retrying(`${BASE}/rest/v1/bookings?select=id`, withToken('old'));

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ token: 'fresh' });
    expect(server.sent.map(s => s.token)).toEqual(['old', 'fresh']);
  });

  it('resends an RPC with the same body', async () => {
    const server = fakeServer();
    const retrying = createExpiredTokenRetryFetch(server.fetchImpl, async () => 'fresh');
    const body = JSON.stringify({ p_booking_ids: ['a'] });

    await retrying(`${BASE}/rest/v1/rpc/provider_bank_dispute_states`, withToken('old', { method: 'POST', body }));

    expect(server.sent.map(s => s.body)).toEqual([body, body]);
  });

  it('keeps the other headers when it swaps the token', async () => {
    const seen: (string | null)[] = [];
    const fetchImpl = jest.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      const headers = new Headers(init?.headers);
      seen.push(headers.get('apikey'));
      return headers.get('Authorization') === 'Bearer old' ? expired() : ok('fresh');
    }) as unknown as typeof fetch;
    const retrying = createExpiredTokenRetryFetch(fetchImpl, async () => 'fresh');

    await retrying(`${BASE}/rest/v1/bookings`, withToken('old'));

    expect(seen).toEqual(['anon', 'anon']);
  });

  it('hands back the refusal, still readable, when there is no newer token', async () => {
    const server = fakeServer();
    const sameToken = createExpiredTokenRetryFetch(server.fetchImpl, async () => 'old');
    const signedOut = createExpiredTokenRetryFetch(server.fetchImpl, async () => null);

    for (const retrying of [sameToken, signedOut]) {
      const response = await retrying(`${BASE}/rest/v1/bookings`, withToken('old'));
      expect(response.status).toBe(401);
      expect(await response.json()).toMatchObject({ code: 'PGRST303' });
    }
    expect(server.sent).toHaveLength(2);
  });

  it('leaves every other refusal alone', async () => {
    const forbidden = () => new Response(JSON.stringify({ code: '42501', message: 'permission denied' }), { status: 401 });
    const server = fakeServer(forbidden);
    const getToken = jest.fn(async () => 'fresh');
    const retrying = createExpiredTokenRetryFetch(server.fetchImpl, getToken);

    const response = await retrying(`${BASE}/rest/v1/bookings`, withToken('old'));

    expect(response.status).toBe(401);
    expect(getToken).not.toHaveBeenCalled();
    expect(server.sent).toHaveLength(1);
  });

  it('never touches Auth, Storage or Edge Function requests', async () => {
    const server = fakeServer();
    const getToken = jest.fn(async () => 'fresh');
    const retrying = createExpiredTokenRetryFetch(server.fetchImpl, getToken);

    for (const path of ['/auth/v1/user', '/storage/v1/object/x', '/functions/v1/get-provider-finance']) {
      const response = await retrying(`${BASE}${path}`, withToken('old'));
      expect(response.status).toBe(401);
    }
    expect(getToken).not.toHaveBeenCalled();
    expect(server.sent).toHaveLength(3);
  });

  it('retries only once, even if the fresh token is refused too', async () => {
    const fetchImpl = jest.fn(async () => expired()) as unknown as typeof fetch;
    const retrying = createExpiredTokenRetryFetch(fetchImpl, async () => 'fresh');

    const response = await retrying(`${BASE}/rest/v1/bookings`, withToken('old'));

    expect(response.status).toBe(401);
    expect(fetchImpl).toHaveBeenCalledTimes(2);
  });
});
