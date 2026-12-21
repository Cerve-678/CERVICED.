import { cityFilterKeys, matchesCityFilter } from '../utils/providerCity';
import { matchesAnySpeciality } from '../utils/fuzzyMatch';
import { textNamesCategory } from '../utils/searchQuery';
import {
  listingMatchScore,
  listingLocationRank,
  mergeSearchListings,
  listingQueryTerms,
  filtersAllowDirectoryListings,
  listingMenuPhrases,
  listingCategoryLabel,
  listingInitial,
  listingInstagramUrl,
  listingLink,
  listingNotice,
  listingNudgeLine,
  listingServiceKind,
  listingSpecialities,
  listingSpecialityMatchText,
} from '../features/providers/directoryListings';

describe('listingInitial', () => {
  it('uses the first letter or digit of the name', () => {
    expect(listingInitial('fshairuk')).toBe('F');
    expect(listingInitial('_hdastyless')).toBe('H');
    expect(listingInitial('26suite')).toBe('2');
    expect(listingInitial('  ')).toBe('?');
  });
});

describe('City filter on a listing\'s imported area text', () => {
  // Search builds a listing's cityKeys from its area text alone: listings
  // have no "Areas you cover" list.
  const matches = (picked: string[], area: string | null) =>
    matchesCityFilter(picked, cityFilterKeys(area, []));

  it('finds the town the area text names', () => {
    expect(matches(['London'], 'Lewisham, South London')).toBe(true);
    expect(matches(['London'], 'Camberwell, South London')).toBe(true);
    expect(matches(['Manchester'], 'Lewisham, South London')).toBe(false);
    expect(matches(['London'], null)).toBe(false);
  });
});

describe('filtersAllowDirectoryListings', () => {
  it('keeps listings with no filters, or filters judged card by card', () => {
    expect(filtersAllowDirectoryListings({})).toBe(true);
    // Speciality, city and distance are matched per listing in Search.
    const perCard = { serviceType: 'all', specialty: ['Knotless'], distance: 5, city: ['London'] };
    expect(filtersAllowDirectoryListings(perCard)).toBe(true);
  });

  it('keeps them under a price band, which their menus answer', () => {
    expect(filtersAllowDirectoryListings({ priceRange: { min: 0, max: 30 } })).toBe(true);
  });

  it('keeps them under Who It\'s For and Hair Type, which their menus answer', () => {
    expect(filtersAllowDirectoryListings({ audience: 'men' })).toBe(true);
    expect(filtersAllowDirectoryListings({ hairType: '4C' })).toBe(true);
  });

  it.each([
    ['rating', { rating: 4 }],
    ['walk-ins', { walkInsWelcome: true }],
    ['availability', { availableOnly: true }],
    ['rating with a price band', { rating: 4, priceRange: { min: 0, max: 30 } }],
  ])('drops them once a %s filter is on', (_label, filters) => {
    expect(filtersAllowDirectoryListings(filters)).toBe(false);
  });
});

describe('listingMenuPhrases', () => {
  it('turns each chip into the words a menu service has to start', () => {
    expect(listingMenuPhrases(['Knotless braids'])).toEqual([['knotless', 'braid']]);
    expect(listingMenuPhrases(['Russian volume lashes'])).toEqual([['russian', 'volume', 'lash']]);
  });

  it('splits a compound chip into alternatives', () => {
    expect(listingMenuPhrases(['Silk press / blowout'])).toEqual([['silk', 'press'], ['blowout']]);
  });

  it('adds the shop wording a chip does not use, once each', () => {
    expect(listingMenuPhrases(['Acrylic sets', 'Acrylic sets'])).toEqual([['acrylic', 'set'], ['acrylic']]);
    expect(listingMenuPhrases(['Gel manicure'])).toEqual([
      ['gel', 'manicure'], ['gel', 'polish'], ['shellac'], ['gel', 'nail'],
    ]);
  });

  it('never asks the database for more than it reads', () => {
    const chips = Array.from({ length: 30 }, (_, i) => `chip${i} one two three four five six seven ${'x'.repeat(60)}`);
    const phrases = listingMenuPhrases(chips);
    expect(phrases).toHaveLength(20);
    expect(phrases.every(words => words.length <= 6 && words.every(w => w.length <= 40))).toBe(true);
  });

  it('asks nothing when no chip is chosen', () => {
    expect(listingMenuPhrases([])).toEqual([]);
  });
});

describe('listingSpecialities', () => {
  it('reads the items after the trade label', () => {
    expect(listingSpecialities('Nails: Russian manicure, Gel nail extensions, Dip powder nails')).toEqual([
      'Russian manicure', 'Gel nail extensions', 'Dip powder nails',
    ]);
  });

  it('reads both halves of a two-trade line, without the trailing trade word', () => {
    expect(listingSpecialities('Brows: brow lamination & lashes — Korean lash lift, lash lift')).toEqual([
      'Brow lamination', 'Korean lash lift', 'Lash lift',
    ]);
    expect(listingSpecialities('Lashes: lash lift & brows — brow lamination')).toEqual(['Lash lift', 'Brow lamination']);
  });

  it('keeps names that are one thing with an & in them', () => {
    expect(listingSpecialities('Braids & Twists, Wigs & Weaves, Natural & Silk Press')).toEqual([
      'Braids & Twists', 'Wigs & Weaves', 'Natural & Silk Press',
    ]);
    expect(listingSpecialities('Nails: manicures & pedicures, gel nails')).toEqual(['Manicures & pedicures', 'Gel nails']);
  });

  it('drops trade words and repeats', () => {
    expect(listingSpecialities('Beauty Salon, Nails, Lashes')).toEqual([]);
    expect(listingSpecialities('Makeup: makeup artist services')).toEqual([]);
    expect(listingSpecialities('Wigs: wig install, Wig install')).toEqual(['Wig install']);
    expect(listingSpecialities('Wigs')).toEqual(['Wigs']);
    expect(listingSpecialities(null)).toEqual([]);
  });
});

describe("Search's Speciality chips on a listing", () => {
  const matches = (serviceType: string, chip: string) =>
    matchesAnySpeciality(listingSpecialityMatchText(listingSpecialities(serviceType)), [chip]);

  it.each([
    ['Nails: BIAB nails, nail art', 'BIAB / builder gel'],
    ['Nails: Acrylic nails, Gel nails', 'Acrylic sets'],
    ['Nails: Gel nails', 'Gel manicure'],
    ['Nails: Shellac', 'Gel manicure'],
    ['Nails: Gel nail extensions, Dip powder nails', 'SNS/dip powder'],
    ['Nails: chrome nails, cat eye nails', 'Chrome & cat-eye'],
    ['Lashes: lash lift', 'Lash lifts'],
    ['Wigs: wig install', 'Wig install'],
    ['Natural & Silk Press', 'Silk press'],
    ['Brows: brow lamination & lashes — lash lift', 'Lamination'],
  ])('%s matches %s', (serviceType, chip) => {
    expect(matches(serviceType, chip)).toBe(true);
  });

  it.each([
    ['Braids & Twists, Locs', 'Knotless braids'],
    ['Nails: Gel nails', 'Russian manicure'],
    ['Lashes: classic, hybrid', 'Mega volume'],
    ['Beauty Salon, Nails, Lashes', 'Nail art'],
  ])('%s does not claim %s', (serviceType, chip) => {
    expect(matches(serviceType, chip)).toBe(false);
  });
});

describe('listingLink', () => {
  it('calls a booking system their page, without naming it, opened in the app', () => {
    expect(listingLink('https://fshairruk.as.me')).toEqual({
      label: 'Book on their page',
      url: 'https://fshairruk.as.me/',
      opensInApp: true,
    });
    expect(listingLink('https://www.fresha.com/a/some-salon')?.label).toBe('Book on their page');
    expect(listingLink('https://widget.treatwell.co.uk/place/x')?.label).toBe('Book on their page');
    expect(listingLink('https://booksolo.co/someone')?.label).toBe('Book on their page');
  });

  it('names a page that is not a booking system for what it is', () => {
    expect(listingLink('https://www.facebook.com/somesalon')).toMatchObject({
      label: 'See them on Facebook',
      opensInApp: false,
    });
    expect(listingLink('linktr.ee/zawigs')).toMatchObject({ label: 'See their links', opensInApp: true });
    expect(listingLink('https://www.townhouse.co.uk/salon')).toMatchObject({
      label: 'Visit their website',
      opensInApp: true,
    });
    // A look-alike domain is not the booking system.
    expect(listingLink('https://notfresha.com/x')?.label).toBe('Visit their website');
  });

  it('labels TikTok and WhatsApp links for what they are', () => {
    expect(listingLink('https://www.tiktok.com/@akkollection')).toMatchObject({
      label: 'Open their TikTok',
      opensInApp: false,
    });
    expect(listingLink('https://wa.me/447000000000')).toMatchObject({
      label: 'Message on WhatsApp',
      opensInApp: false,
    });
  });

  it('returns null when there is no usable link', () => {
    expect(listingLink(null)).toBeNull();
    expect(listingLink('javascript:alert(1)')).toBeNull();
  });
});

describe('listingInstagramUrl', () => {
  it('builds the profile URL from a handle', () => {
    expect(listingInstagramUrl('schair.uk')).toBe('https://instagram.com/schair.uk');
    expect(listingInstagramUrl('@_hdastyless')).toBe('https://instagram.com/_hdastyless');
  });

  it('refuses anything that is not a handle', () => {
    expect(listingInstagramUrl('a/b')).toBeNull();
    expect(listingInstagramUrl(null)).toBeNull();
  });
});

describe('listingCategoryLabel', () => {
  it('writes categories the way the app does elsewhere', () => {
    expect(listingCategoryLabel('MUA')).toBe('Makeup');
    expect(listingCategoryLabel('HAIR')).toBe('Hair');
    expect(listingCategoryLabel('BROWS')).toBe('Brows');
  });

  it('keeps a category the app does not know', () => {
    expect(listingCategoryLabel('PIERCING')).toBe('PIERCING');
  });
});

describe('listingServiceKind', () => {
  it('shows what they do when it adds something', () => {
    expect(listingServiceKind('Wigs', 'HAIR')).toBe('Wigs');
    expect(listingServiceKind('  Makeup artist ', 'MUA')).toBe('Makeup artist');
  });

  it('hides it when it only repeats the category', () => {
    expect(listingServiceKind('Lashes', 'LASHES')).toBeNull();
    expect(listingServiceKind('makeup', 'MUA')).toBeNull();
    expect(listingServiceKind('', 'HAIR')).toBeNull();
    expect(listingServiceKind(null, 'HAIR')).toBeNull();
  });
});

describe('listingNotice', () => {
  // Legal-adjacent (Client Terms §6): every point must survive any rewording.
  const points = [
    "hasn't joined or partnered with CERVICED",
    "you can't book it in the app",
    'may be out of date',
    'claim it below',
    'support@cerviced.co',
    'corrected or removed',
    'Press Nudge',
  ];

  it.each([true, false])('keeps every point (has a link: %s)', hasLink => {
    for (const point of points) expect(listingNotice(hasLink)).toContain(point);
  });

  it("says CERVICED doesn't run their page only when there is one", () => {
    expect(listingNotice(true)).toContain("You book on their own page, which CERVICED doesn't run.");
    expect(listingNotice(false)).not.toContain('their own page');
    expect(listingNotice(false)).toContain('get in touch with them on Instagram');
  });
});

describe('listingNudgeLine', () => {
  it('counts the people who nudged', () => {
    expect(listingNudgeLine(1)).toBe('1 beauty lover has nudged you to join CERVICED.');
    expect(listingNudgeLine(12)).toBe('12 beauty lovers have nudged you to join CERVICED.');
  });

  it('says nothing with no nudges', () => {
    expect(listingNudgeLine(0)).toBeNull();
    expect(listingNudgeLine(Number.NaN)).toBeNull();
  });
});

describe('textNamesCategory (a listing reached through its service type)', () => {
  it('finds a second trade the service type names', () => {
    expect(textNamesCategory('Brows: brow lamination & lashes — lash lift', 'LASHES')).toBe(true);
    expect(textNamesCategory('Beauty Salon, Nails, Lashes', 'LASHES')).toBe(true);
    expect(textNamesCategory('Nails: BIAB, nail art', 'LASHES')).toBe(false);
  });

  it('skips phrases that only look like the trade', () => {
    expect(textNamesCategory('Beauty Clinic: permanent makeup, laser hair removal & skin treatments', 'HAIR')).toBe(false);
    expect(textNamesCategory('Aesthetics / Permanent Makeup: microblading & semi-permanent makeup', 'MUA')).toBe(false);
    expect(textNamesCategory('Hair: Olaplex treatments, hair botox', 'AESTHETICS')).toBe(false);
    expect(textNamesCategory('Beauty Salon: nails, hair, makeup, massage & facials', 'HAIR')).toBe(true);
    expect(textNamesCategory('Beauty Salon: nails, hair, makeup, massage & facials', 'MUA')).toBe(true);
  });
});

describe('textNamesCategory word starts', () => {
  it('matches at the start of a word only', () => {
    expect(textNamesCategory('Russian eyelash extensions', 'LASHES')).toBe(true);
    expect(textNamesCategory('Muay Thai & massage', 'MUA')).toBe(false);
    expect(textNamesCategory('Nails & MUA', 'MUA')).toBe(true);
  });
});

describe('listingMatchScore (Search orders listings best match first)', () => {
  const score = (name: string, specialities: string[], query: string) =>
    listingMatchScore(name, specialities, listingQueryTerms(query)!);
  it('puts a listing whose name holds the whole search first', () => {
    expect(score('24lookss', [], '24looks')).toBeGreaterThanOrEqual(100);
    expect(score('Lash Lounge', ['Russian volume'], '@24looks')).toBe(0);
  });
  it('puts a name that starts with a short search above ones that only hold it', () => {
    // What "mz" brings back live: mzparlour came last when these sorted A to Z.
    const names = ['amzhairuk', 'annienimz', 'donebydemz', 'Hair by Amzz', 'mzparlour'];
    const terms = listingQueryTerms('mz')!;
    const ranked = [...names].sort((a, b) => listingMatchScore(b, [], terms) - listingMatchScore(a, [], terms));
    expect(ranked[0]).toBe('mzparlour');
    expect(score('mzparlour', [], 'mzparlour')).toBeGreaterThan(score('mzparlour', [], 'mz'));
    // Any name match still beats sharing every service word.
    expect(score('donebydemz', [], 'mz')).toBeGreaterThan(score('Lash Lounge', ['Russian volume'], 'russian volume'));
  });
  it('keeps an exact business name ahead of a prefix with a place and budget', () => {
    const query = '@24looks in Manchester under £50';
    expect(score('24looks', [], query)).toBeGreaterThan(score('24looks Studio', [], query));
    expect(score('Manchester', [], 'in Manchester')).toBe(0);
  });
  it('ranks an exact Instagram handle even when the business trades under another name', () => {
    const query = listingQueryTerms('face by jen')!;
    expect(listingMatchScore('Studio J', [], query, 'face_by.jen'))
      .toBeGreaterThan(listingMatchScore('Face By Jen Studio', [], query));
  });
  it('counts the service words a listing shares, not the trade word', () => {
    expect(score('Lash Lounge', ['Russian volume', 'Classic lashes'], 'russian volume lashes in manchester')).toBe(2);
    expect(score('Lash Lounge', ['Classic lashes'], 'russian volume lashes')).toBe(0);
    expect(score('Lash Lounge', ['Russian volume'], 'russain volume')).toBe(2);
  });
  it('has nothing to rank when only the trade or a place was typed', () => {
    expect(listingQueryTerms('lashes in liverpool')!.words).toEqual([]);
    expect(listingQueryTerms('   ')).toBeNull();
  });
});

describe('finding businesses that have not joined yet', () => {
  const live = [{ name: 'Face By Jen' }, { name: 'Generic Studio' }];
  const listings = [{ name: 'Studio J', listingInstagram: 'face_by.jen' }, { name: 'Face By Jen London' }];
  it('shows exact handles ahead of generic results, preserving a bookable exact tie', () => {
    expect(mergeSearchListings(live, listings, listingQueryTerms('@facebyjen in London')))
      .toEqual([live[0], listings[0], listings[1], live[1]]);
    expect(mergeSearchListings(live, listings, null)).toEqual([...live, ...listings]);
  });
  it('prefers the requested neighbourhood to the wider city', () => {
    const terms = listingQueryTerms('lashes in Hackney')!;
    expect(listingLocationRank('Hackney, London', terms)).toBeLessThan(listingLocationRank('Chelsea, London', terms));
  });
});
