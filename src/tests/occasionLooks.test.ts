import {
  OCCASION_LOOKS_PER_CARD,
  lookFromService,
  pickOccasionCards,
} from '../features/home/occasionLooks';
import type { DiscoverServiceWithProvider } from '../types/database';

let next = 0;
function service(category: string, artist: string, overrides: Partial<DiscoverServiceWithProvider> = {}): DiscoverServiceWithProvider {
  next += 1;
  return {
    id: `s${String(next).padStart(3, '0')}`,
    provider_id: artist,
    name: `Service ${next}`,
    description: null,
    price: 40,
    service_category: category,
    service_images: [{ url: `https://img/${next}.jpg`, sort_order: 0, aspect_ratio: 1, fit: 'cover' }],
    provider: {
      id: artist,
      slug: `${artist}-slug`,
      display_name: `Artist ${artist}`,
      service_category: category,
      logo_url: null,
      logo_framing: null,
      rating: 5,
      review_count: 1,
    },
    ...overrides,
  } as DiscoverServiceWithProvider;
}

const many = (category: string, artists: string[], each: number) =>
  artists.flatMap(artist => Array.from({ length: each }, () => service(category, artist)));

describe('lookFromService', () => {
  it('takes the first photo by sort order', () => {
    const look = lookFromService(service('HAIR', 'a', {
      service_images: [
        { url: 'second', sort_order: 2, aspect_ratio: 1, fit: 'cover' },
        { url: 'first', sort_order: 0, aspect_ratio: 1, fit: 'cover' },
      ],
    }));
    expect(look?.photoUri).toBe('first');
  });

  it('leaves out a service with no photo or no price', () => {
    expect(lookFromService(service('HAIR', 'a', { service_images: [] }))).toBeNull();
    expect(lookFromService(service('HAIR', 'a', { price: 0 }))).toBeNull();
  });
});

describe('pickOccasionCards', () => {
  it('makes one card per treatment, in the occasion’s order, four looks at most', () => {
    const services = [...many('NAILS', ['a', 'b', 'c', 'd', 'e'], 2), ...many('MUA', ['f', 'g'], 3)];
    const cards = pickOccasionCards(['MUA', 'NAILS'], services, 7);
    expect(cards.map(card => card.category)).toEqual(['MUA', 'NAILS']);
    for (const card of cards) {
      expect(card.looks.length).toBeLessThanOrEqual(OCCASION_LOOKS_PER_CARD);
      expect(card.looks.length).toBeGreaterThanOrEqual(2);
      expect(new Set(card.looks.map(look => look.serviceId)).size).toBe(card.looks.length);
    }
  });

  it('gives four different artists when there are four or more', () => {
    const services = many('NAILS', ['a', 'b', 'c', 'd', 'e'], 3).concat(many('HAIR', ['a', 'b'], 1));
    for (let seed = 0; seed < 25; seed++) {
      const nails = pickOccasionCards(['NAILS', 'HAIR'], services, seed).find(card => card.category === 'NAILS')!;
      expect(new Set(nails.looks.map(look => look.artistId)).size).toBe(4);
    }
  });

  it('repeats artists when there aren’t enough, each getting a turn first', () => {
    const services = many('LASHES', ['a', 'b'], 3).concat(many('HAIR', ['c', 'd'], 1));
    for (let seed = 0; seed < 25; seed++) {
      const lashes = pickOccasionCards(['LASHES', 'HAIR'], services, seed)[0]!;
      expect(lashes.looks).toHaveLength(4);
      const counts = lashes.looks.reduce<Record<string, number>>((acc, look) => ({ ...acc, [look.artistId]: (acc[look.artistId] ?? 0) + 1 }), {});
      expect(counts).toEqual({ a: 2, b: 2 });
    }
  });

  it('drops a card with fewer than two looks', () => {
    const services = [...many('HAIR', ['a', 'b'], 1), ...many('NAILS', ['c', 'd'], 1), service('AESTHETICS', 'e')];
    const cards = pickOccasionCards(['AESTHETICS', 'HAIR', 'NAILS'], services, 1);
    expect(cards.map(card => card.category)).toEqual(['HAIR', 'NAILS']);
  });

  it('hides the whole panel with fewer than two cards', () => {
    const services = [...many('HAIR', ['a', 'b', 'c'], 2), service('NAILS', 'd')];
    expect(pickOccasionCards(['HAIR', 'NAILS'], services, 1)).toEqual([]);
    expect(pickOccasionCards(['MUA', 'LASHES'], services, 1)).toEqual([]);
  });

  it('shows one card for an occasion with only one treatment', () => {
    const services = [...many('HAIR', ['a', 'b', 'c'], 2), service('NAILS', 'd')];
    expect(pickOccasionCards(['HAIR'], services, 1).map(card => card.category)).toEqual(['HAIR']);
    expect(pickOccasionCards(['NAILS'], services, 1)).toEqual([]);
  });

  it('keeps the same looks for the same seed, whatever order the read returned', () => {
    const services = [...many('HAIR', ['a', 'b', 'c', 'd', 'e'], 3), ...many('NAILS', ['f', 'g', 'h'], 3)];
    const first = pickOccasionCards(['HAIR', 'NAILS'], services, 42);
    const again = pickOccasionCards(['HAIR', 'NAILS'], services.slice().reverse(), 42);
    expect(again).toEqual(first);
  });

  it('draws different looks on a new visit (a new seed)', () => {
    const services = [...many('HAIR', ['a', 'b', 'c', 'd', 'e', 'f'], 3), ...many('NAILS', ['g', 'h', 'i'], 3)];
    const draws = new Set(
      Array.from({ length: 10 }, (_, seed) => pickOccasionCards(['HAIR', 'NAILS'], services, seed)[0]!.looks.map(look => look.serviceId).join()),
    );
    expect(draws.size).toBeGreaterThan(1);
  });
});
