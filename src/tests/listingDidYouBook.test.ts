import {
  listingAsksDidYouBook,
  listingCategoryLabel,
  listingDidYouBookServices,
  listingLink,
  listingViewerCanSave,
} from '../features/providers/directoryListings';

describe('listingAsksDidYouBook', () => {
  it('asks after a booking site', () => {
    expect(listingAsksDidYouBook(listingLink('https://fresha.com/a/lash-studio-leeds'), true)).toBe(true);
  });

  it("asks after the business's own website", () => {
    expect(listingAsksDidYouBook(listingLink('https://lashstudio.co.uk'), true)).toBe(true);
  });

  it('never asks after a link that opens another app', () => {
    expect(listingAsksDidYouBook(listingLink('https://facebook.com/lashstudio'), true)).toBe(false);
    expect(listingAsksDidYouBook(listingLink('https://wa.me/447700900123'), true)).toBe(false);
    expect(listingAsksDidYouBook(listingLink('https://tiktok.com/@lashstudio'), true)).toBe(false);
  });

  it("never asks a viewer who can't save", () => {
    expect(listingAsksDidYouBook(listingLink('https://fresha.com/a/lash-studio-leeds'), false)).toBe(false);
  });

  it('never asks when there is no link', () => {
    expect(listingAsksDidYouBook(null, true)).toBe(false);
  });
});

describe('listingDidYouBookServices', () => {
  it("offers the listing's trade when it names nothing more specific", () => {
    expect(listingDidYouBookServices(null, 'LASHES')).toEqual([listingCategoryLabel('LASHES')]);
    expect(listingDidYouBookServices('Nails', 'NAILS')).toEqual([listingCategoryLabel('NAILS')]);
  });

  it('offers what the listing says it does', () => {
    expect(listingDidYouBookServices('Nails: Russian manicure, Gel nail extensions', 'NAILS')).toEqual([
      'Russian manicure',
      'Gel nail extensions',
    ]);
  });
});

describe('listingViewerCanSave', () => {
  it('a signed-in client can save', () => {
    expect(listingViewerCanSave('user-1', 'client')).toBe(true);
  });

  it('a signed-out viewer cannot', () => {
    expect(listingViewerCanSave(null, 'client')).toBe(false);
    expect(listingViewerCanSave(undefined, 'client')).toBe(false);
  });

  it('someone in the provider hat cannot', () => {
    expect(listingViewerCanSave('user-1', 'provider')).toBe(false);
  });
});
