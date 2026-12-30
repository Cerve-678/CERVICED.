import { HOME_AREAS, aroundCity, areaFor, homeAreaByKey, isInArea } from '../features/home/homeAreas';

const at = (latitude: number, longitude: number) => ({ latitude, longitude });

describe('home areas', () => {
  it('finds the area a row hands to Search by its key, and nothing for an unknown one', () => {
    expect(homeAreaByKey('east-london')?.name).toBe('East London');
    expect(homeAreaByKey('atlantis')).toBeNull();
    expect(homeAreaByKey(undefined)).toBeNull();
  });

  it.each([
    ['Stratford', at(51.5416, -0.0033), 'east-london'],
    ['Walthamstow', at(51.5839, -0.0200), 'east-london'],
    ['Peckham', at(51.4740, -0.0690), 'south-london'],
    ['Tottenham', at(51.5975, -0.0681), 'north-london'],
    ['Ealing', at(51.5130, -0.3089), 'west-london'],
    ['Soho', at(51.5136, -0.1365), 'central-london'],
    ['Manchester city centre', at(53.4808, -2.2426), 'manchester'],
    ['Birmingham city centre', at(52.4862, -1.8904), 'birmingham'],
  ])('puts %s in its area', (_place, coords, key) => {
    expect(areaFor(coords)?.key).toBe(key);
  });

  it('gives no area outside them all, or with no location', () => {
    expect(areaFor(at(50.3755, -4.1427))).toBeNull(); // Plymouth
    expect(areaFor(null)).toBeNull();
  });

  it('keeps a listing with no map point out of every area', () => {
    for (const area of HOME_AREAS) expect(isInArea(area, { latitude: null, longitude: null })).toBe(false);
  });

  it('counts a point inside the radius and not one outside it', () => {
    const east = HOME_AREAS.find(a => a.key === 'east-london')!;
    expect(isInArea(east, at(51.5416, -0.0033))).toBe(true);
    expect(isInArea(east, at(51.4740, -0.0690))).toBe(false);
  });

  it('names Around after the client\'s own city (owner, 2026-12-30)', () => {
    const keys = (city: ReturnType<typeof aroundCity>) => city.areas.map(area => area.key);
    expect(aroundCity(homeAreaByKey('manchester'))).toEqual({ city: 'Manchester', areas: [homeAreaByKey('manchester')] });
    expect(aroundCity(homeAreaByKey('birmingham')).city).toBe('Birmingham');
    expect(aroundCity(homeAreaByKey('east-london')).city).toBe('London');
    expect(keys(aroundCity(homeAreaByKey('east-london')))).toEqual(['east-london', 'north-london', 'south-london', 'west-london']);
    expect(keys(aroundCity(homeAreaByKey('central-london')))[0]).toBe('central-london');
    // Unknown place: London.
    expect(aroundCity(null).city).toBe('London');
    expect(HOME_AREAS.every(area => area.city.length > 0)).toBe(true);
  });
});
