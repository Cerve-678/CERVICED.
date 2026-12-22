import {
  listingAboutText,
  listingMenuReadDate,
  listingMenuSections,
  listingHours,
  listingOpeningHoursRows,
  listingPageDesign,
  listingPlaceLine,
  listingServiceDuration,
  listingServicePrice,
  listingSummaryLine,
} from '../features/providers/listing-page/listingPage';
import type { ListingMenuService } from '../services/directoryListingService';

const service = (over: Partial<ListingMenuService>): ListingMenuService => ({
  position: 0, section: null, name: 'Service', description: null, price: null, priceFrom: false, priceText: null, durationMin: null,
  ...over,
});

describe('listingPageDesign', () => {
  it('always gives the same listing the same design', () => {
    const id = 'ad8eaa41-531b-4810-9813-e51662197bad';
    expect(listingPageDesign(id)).toBe(listingPageDesign(id));
  });

  it('uses all three designs across listings, about a third each', () => {
    const ids = Array.from({ length: 300 }, (_, i) => `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`);
    for (const design of ['notHereYet', 'tabs', 'ticket'] as const) {
      const count = ids.filter(id => listingPageDesign(id) === design).length;
      expect(count).toBeGreaterThan(60);
      expect(count).toBeLessThan(140);
    }
  });
});

describe('listingMenuSections', () => {
  it('keeps the page order and gathers a section that comes back later', () => {
    const sections = listingMenuSections([
      service({ section: 'Gel', name: 'A' }),
      service({ section: 'Acrylic', name: 'B' }),
      service({ section: 'Gel ', name: 'C' }),
      service({ section: null, name: 'D' }),
    ]);
    expect(sections.map(s => [s.title, s.services.map(x => x.name)])).toEqual([
      ['Gel', ['A', 'C']], ['Acrylic', ['B']], [null, ['D']],
    ]);
  });
});

describe('listingServicePrice', () => {
  it('drops .00 and keeps pence', () => {
    expect(listingServicePrice(service({ price: 105 }), 'GBP')).toBe('£105');
    expect(listingServicePrice(service({ price: 12.5 }), 'GBP')).toBe('£12.50');
    expect(listingServicePrice(service({ price: 40 }), 'EUR')).toBe('€40');
  });

  it("shows the page's own words when there's no number, and nothing when there's neither", () => {
    expect(listingServicePrice(service({ priceText: 'Varies' }), 'GBP')).toBe('Varies');
    expect(listingServicePrice(service({}), 'GBP')).toBeNull();
  });

  it('shows a free service as £0, not as no price', () => {
    expect(listingServicePrice(service({ price: 0 }), 'GBP')).toBe('£0');
  });
});

describe('listingServiceDuration', () => {
  it('says nothing for an unknown length', () => {
    expect(listingServiceDuration(null)).toBeNull();
    expect(listingServiceDuration(0)).toBeNull();
    expect(listingServiceDuration(45)).toBeTruthy();
  });
});

describe('listingMenuReadDate', () => {
  const now = new Date(2026, 11, 17);
  it('says day and month this year, and adds the year for an older read', () => {
    expect(listingMenuReadDate('2026-12-17T03:10:00Z', now)).toBe('17 Dec');
    expect(listingMenuReadDate('2025-11-02T10:00:00Z', now)).toBe('2 Nov 2025');
  });

  it("says nothing for a date it can't read", () => {
    expect(listingMenuReadDate('not a date', now)).toBe('');
  });
});

describe('listingOpeningHoursRows', () => {
  it('runs days with the same hours together, Monday first', () => {
    const rows = listingOpeningHoursRows([
      'Sunday 10:00-16:00',
      'Monday 09:00-18:00', 'Tuesday 09:00-18:00', 'Wednesday 09:00-18:00',
      'Thursday 10:00-20:00', 'Friday 09:00-18:00', 'Saturday 09:00-18:00',
    ]);
    expect(rows.map(r => r.days)).toEqual(['Mon – Wed', 'Thu', 'Fri – Sat', 'Sun']);
    expect(rows[0]!.times).toBe('09:00am – 6:00pm');
  });

  it('keeps a split day together and breaks a run at a closed day', () => {
    const rows = listingOpeningHoursRows([
      'Monday 09:00-12:00', 'Monday 17:00-20:00', 'Wednesday 09:00-12:00', 'Wednesday 17:00-20:00',
    ]);
    expect(rows).toEqual([
      { days: 'Mon', times: '09:00am – 12:00pm, 5:00pm – 8:00pm' },
      { days: 'Wed', times: '09:00am – 12:00pm, 5:00pm – 8:00pm' },
    ]);
  });

  it("leaves out lines it can't read", () => {
    expect(listingOpeningHoursRows(["{'day': 'Thu'}", 'Someday 09:00-10:00'])).toEqual([]);
  });
});

describe('listingSummaryLine', () => {
  it('joins the parts without repeating one', () => {
    expect(listingSummaryLine(['Hair', 'Wigs', 'Croydon'])).toBe('Hair · Wigs · Croydon');
    expect(listingSummaryLine(['Nails', 'nails', null, ' '])).toBe('Nails');
  });
});

describe('listingAboutText', () => {
  it("prefers their booking page's words", () => {
    expect(listingAboutText('From their page', 'Imported')).toBe('From their page');
    expect(listingAboutText('  ', 'Imported')).toBe('Imported');
    expect(listingAboutText(null, null)).toBeNull();
  });
});

describe('listingHours', () => {
  it('draws the menu page\'s hours as day rows and ignores the sheet\'s words', () => {
    const hours = listingHours(['Monday 09:00-17:00'], ['Mon–Sat 10am–6pm']);
    expect(hours.rows.map(r => r.days)).toEqual(['Mon']);
    expect(hours.ownWords).toEqual([]);
  });

  it('shows their own words as written when the menu page gave none', () => {
    const hours = listingHours([], ['  Mon–Sat 10am–6pm ', 'Sun closed', '', 'Sun closed']);
    expect(hours.rows).toEqual([]);
    expect(hours.ownWords).toEqual(['Mon–Sat 10am–6pm', 'Sun closed']);
  });

  it('still draws rows when their own words are already day and times', () => {
    const hours = listingHours([], ['Tuesday 10:00-18:00']);
    expect(hours.rows.map(r => r.days)).toEqual(['Tue']);
    expect(hours.ownWords).toEqual([]);
  });

  it('is empty when nobody gave any hours', () => {
    expect(listingHours([], [])).toEqual({ rows: [], ownWords: [] });
  });
});

describe('listingPlaceLine', () => {
  it('adds the postcode district after the area', () => {
    expect(listingPlaceLine('Edmonton, North London', 'N18')).toBe('Edmonton, North London · N18');
  });

  it('does not repeat a district the area already names', () => {
    expect(listingPlaceLine('Tottenham N17', 'N17')).toBe('Tottenham N17');
    expect(listingPlaceLine('tottenham, n17', 'N17')).toBe('tottenham, n17');
  });

  it('does not take a longer district for the one it has', () => {
    expect(listingPlaceLine('London N1', 'N18')).toBe('London N1 · N18');
  });

  it('gives whichever part there is', () => {
    expect(listingPlaceLine(null, 'N18')).toBe('N18');
    expect(listingPlaceLine('  Croydon ', null)).toBe('Croydon');
    expect(listingPlaceLine('  ', null)).toBeNull();
  });
});
