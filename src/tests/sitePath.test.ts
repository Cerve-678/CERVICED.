import { parseSitePath } from '../web/sitePath';

describe('parseSitePath', () => {
  it('opens a provider page from /@handle, ignoring case and a trailing slash', () => {
    expect(parseSitePath('/@halo.lash', '', false)).toEqual({ kind: 'provider', handle: 'halo.lash' });
    expect(parseSitePath('/@Halo.Lash/', '', false)).toEqual({ kind: 'provider', handle: 'halo.lash' });
    expect(parseSitePath('/%40styled_by-mel', '', false)).toEqual({ kind: 'provider', handle: 'styled_by-mel' });
  });

  it('refuses a handle that no provider could have', () => {
    expect(parseSitePath('/@', '', false)).toEqual({ kind: 'notFound' });
    expect(parseSitePath('/@halo/book', '', false)).toEqual({ kind: 'notFound' });
    expect(parseSitePath('/@halo lash', '', false)).toEqual({ kind: 'notFound' });
    expect(parseSitePath(`/@${'a'.repeat(65)}`, '', false)).toEqual({ kind: 'notFound' });
    expect(parseSitePath('/%E0%A4%A', '', false)).toEqual({ kind: 'notFound' });
  });

  it('only opens the page-style preview in a development build', () => {
    expect(parseSitePath('/_dev/page-styles', '?style=ledger', true)).toEqual({ kind: 'pageStylePreview', styleKey: 'ledger' });
    expect(parseSitePath('/_dev/page-styles', '', true)).toEqual({ kind: 'pageStylePreview', styleKey: null });
    expect(parseSitePath('/_dev/page-styles', '?style=ledger', false)).toEqual({ kind: 'notFound' });
  });

  it('only opens the Branding preview comparison in a development build', () => {
    expect(parseSitePath('/_dev/branding-preview', '?from=0&count=3', true)).toEqual({ kind: 'brandingPreviewComparison' });
    expect(parseSitePath('/_dev/branding-preview', '', false)).toEqual({ kind: 'notFound' });
  });

  it('opens a booking from its private link, keeping the key', () => {
    const id = '3f2a1c4e-0000-4000-8000-000000000001';
    expect(parseSitePath(`/booking/${id}`, '?k=abc_DEF-123', false)).toEqual({ kind: 'booking', bookingId: id, key: 'abc_DEF-123', openForm: false });
    expect(parseSitePath(`/booking/${id.toUpperCase()}/`, '', false)).toEqual({ kind: 'booking', bookingId: id, key: null, openForm: false });
    // A key that can't be one is dropped, not passed on.
    expect(parseSitePath(`/booking/${id}`, '?k=<script>', false)).toEqual({ kind: 'booking', bookingId: id, key: null, openForm: false });
    expect(parseSitePath(`/booking/${id}`, '?k=abc&form=1', false)).toEqual({ kind: 'booking', bookingId: id, key: 'abc', openForm: true });
    expect(parseSitePath('/booking/not-a-booking', '?k=abc', false)).toEqual({ kind: 'notFound' });
    expect(parseSitePath(`/booking/${id}/cancel`, '', false)).toEqual({ kind: 'notFound' });
  });

  it('leaves every other address to the static site', () => {
    expect(parseSitePath('/', '', true)).toEqual({ kind: 'notFound' });
    expect(parseSitePath('/about', '', true)).toEqual({ kind: 'notFound' });
  });
});
