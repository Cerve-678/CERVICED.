import { scrubBreadcrumb, scrubSpan, scrubTransaction, scrubUrl } from '../utils/telemetryScrub';

const ID = '3f2a9c1e-8b7d-4e6f-9a0b-1c2d3e4f5a6b';
const HOST = 'https://abc.supabase.co';

describe('scrubUrl', () => {
  it('drops the query string, which is where Supabase puts who and what', () => {
    expect(scrubUrl(`${HOST}/rest/v1/bookings?client_id=eq.${ID}&select=*`)).toBe(`${HOST}/rest/v1/bookings`);
  });

  it('replaces ids in the path and keeps the shape', () => {
    expect(scrubUrl(`${HOST}/storage/v1/object/public/provider-logos/${ID}/logo.png`))
      .toBe(`${HOST}/storage/v1/object/public/provider-logos/:id/logo.png`);
    expect(scrubUrl(`${HOST}/things/12345`)).toBe(`${HOST}/things/:id`);
    expect(scrubUrl(`${HOST}/things/a1b2c3d4e5f6a7b8c9d0`)).toBe(`${HOST}/things/:id`);
  });

  it('replaces an email anywhere in the path', () => {
    expect(scrubUrl(`${HOST}/lookup/someone@example.com`)).toBe(`${HOST}/lookup/:email`);
  });

  it('works on a span description with a method in front', () => {
    expect(scrubUrl(`GET ${HOST}/rest/v1/users?id=eq.${ID}`)).toBe(`GET ${HOST}/rest/v1/users`);
  });

  it('leaves an ordinary address alone', () => {
    expect(scrubUrl(`${HOST}/functions/v1/create-payment-intent`)).toBe(`${HOST}/functions/v1/create-payment-intent`);
  });
});

describe('scrubSpan', () => {
  it('scrubs the description and URL data, and drops query keys', () => {
    const span = scrubSpan({
      op: 'http.client',
      description: `GET ${HOST}/rest/v1/bookings?client_id=eq.${ID}`,
      data: {
        url: `${HOST}/rest/v1/bookings?client_id=eq.${ID}`,
        'http.query': `client_id=eq.${ID}`,
        'http.response.status_code': 200,
      },
    });
    expect(span.op).toBe('http.client');
    expect(span.description).toBe(`GET ${HOST}/rest/v1/bookings`);
    expect(span.data).toEqual({ url: `${HOST}/rest/v1/bookings`, 'http.response.status_code': 200 });
    expect(JSON.stringify(span)).not.toContain(ID);
  });
});

describe('scrubBreadcrumb', () => {
  it('scrubs the request URL an error report carries', () => {
    const crumb = scrubBreadcrumb({ category: 'fetch', data: { url: `${HOST}/rest/v1/users?id=eq.${ID}`, method: 'GET' } });
    expect(crumb.data).toEqual({ url: `${HOST}/rest/v1/users`, method: 'GET' });
  });

  it('leaves a breadcrumb without data as it was', () => {
    expect(scrubBreadcrumb({ category: 'navigation', message: 'Explore' })).toEqual({ category: 'navigation', message: 'Explore' });
  });
});

describe('scrubTransaction', () => {
  it('scrubs every child span and the request, so no id survives anywhere', () => {
    const event = scrubTransaction({
      transaction: 'Explore',
      spans: [{ description: `GET ${HOST}/rest/v1/portfolio_items?provider_id=in.(${ID})` }],
      request: { url: `${HOST}/x?id=${ID}`, query_string: `id=${ID}` },
    });
    expect(event.transaction).toBe('Explore');
    expect(event.spans?.[0]?.description).toBe(`GET ${HOST}/rest/v1/portfolio_items`);
    expect(event.request).toEqual({ url: `${HOST}/x` });
    expect(JSON.stringify(event)).not.toContain(ID);
  });
});
