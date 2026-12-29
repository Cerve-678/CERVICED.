import { bookingsCountBadge, comingUpCards, comingUpSoonLabel, COMING_UP_MAX_CARDS, toComingUpCard } from '../features/home/comingUp';
import { BookingStatus, type ConfirmedBooking } from '../types/booking';

// Fri 18 Dec 2026, mid-morning.
const NOW = new Date(2026, 11, 18, 10, 0);

function booking(overrides: Partial<ConfirmedBooking>): ConfirmedBooking {
  return {
    id: 'b1',
    providerId: 'p1',
    providerName: 'Amara Lashes',
    providerImage: null,
    serviceName: 'Classic infill',
    bookingDate: '2026-12-19',
    bookingTime: '11:00',
    status: BookingStatus.UPCOMING,
    ...overrides,
  } as ConfirmedBooking;
}

describe('comingUpSoonLabel', () => {
  it.each([
    ['2026-12-18', 'Today'],
    ['2026-12-19', 'Tomorrow'],
    ['2026-12-20', 'In 2 days'],
    ['2026-12-31', 'In 13 days'],
    ['2027-01-01', 'In 2 weeks'],
    ['2027-01-04', 'In 2 weeks'],
    ['2027-01-15', 'In 4 weeks'],
  ])('%s reads %s', (date, label) => {
    expect(comingUpSoonLabel(date, NOW)).toBe(label);
  });

  it('says nothing for a day that has passed (a pending booking can still be listed)', () => {
    expect(comingUpSoonLabel('2026-12-17', NOW)).toBeNull();
  });
});

describe('toComingUpCard', () => {
  it('reads the day and time the way the cards show them', () => {
    const card = toComingUpCard(booking({}), NOW);
    expect(card.when).toBe('Sat 19 Dec, 11:00am');
    expect(card.soon).toBe('Tomorrow');
    expect(card.initials).toBe('AL');
    expect(card.logoUri).toBeUndefined();
  });

  it('splits the day and time for the Coming up card', () => {
    const card = toComingUpCard(booking({}), NOW);
    expect(card.day).toBe('Sat 19 Dec');
    expect(card.time).toBe('11:00am');
    expect(card.pending).toBe(false);
    expect(toComingUpCard(booking({ status: BookingStatus.PENDING }), NOW).pending).toBe(true);
  });

  it('takes the logo from a URL or an image source', () => {
    expect(toComingUpCard(booking({ providerImage: 'https://x/logo.png' }), NOW).logoUri).toBe('https://x/logo.png');
    expect(toComingUpCard(booking({ providerImage: { uri: 'https://x/l.png' } }), NOW).logoUri).toBe('https://x/l.png');
  });

  it('keeps a time it cannot read as it was stored, rather than throwing', () => {
    expect(toComingUpCard(booking({ bookingTime: 'whenever' }), NOW).when).toBe('Sat 19 Dec, whenever');
  });
});

describe('the WHERE column', () => {
  it('names the area the provider works in', () => {
    const card = toComingUpCard(booking({}), NOW, id => (id === 'p1' ? ' Hackney ' : null));
    expect(card.where).toBe('Hackney');
  });

  it('is left empty when the area is not known', () => {
    expect(toComingUpCard(booking({}), NOW).where).toBeNull();
    expect(toComingUpCard(booking({}), NOW, () => '  ').where).toBeNull();
  });

  it('is left empty for a mobile artist, who comes to the client', () => {
    const mobile = booking({ providerBusinessType: 'mobile' } as Partial<ConfirmedBooking>);
    expect(toComingUpCard(mobile, NOW, () => 'Hackney').where).toBeNull();
  });
});

describe('comingUpCards', () => {
  it(`shows at most ${COMING_UP_MAX_CARDS}, in the order given`, () => {
    const many = Array.from({ length: 14 }, (_, i) => booking({ id: `b${i}` }));
    const cards = comingUpCards(many, NOW);
    expect(cards).toHaveLength(COMING_UP_MAX_CARDS);
    expect(cards[0]!.id).toBe('b0');
  });
});

describe('bookingsCountBadge', () => {
  it('is hidden at 0 and capped at 99+', () => {
    expect(bookingsCountBadge(0)).toBeNull();
    expect(bookingsCountBadge(3)).toBe('3');
    expect(bookingsCountBadge(120)).toBe('99+');
  });
});
