import { HOME_AREAS, areaFor, betweenMaleKidsSlot, homeAreaByKey, isInArea } from '../features/home/homeAreas';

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

  describe('the row between Male services and Kids services', () => {
    const early = { shown: true, early: true };
    const late = { shown: true, early: false };
    const none = { shown: false, early: false };

    it.each([
      ['both early', early, early, 'afterEarlyMale'],
      ['Male early, Kids at the foot', early, late, 'afterEarlyMale'],
      // The owner's report: Kids early and Male at the foot put the row after Male, below both.
      ['Kids early, Male at the foot', late, early, 'afterEarlyKids'],
      ['both at the foot', late, late, 'afterLateMale'],
      ['only Kids, early', none, early, 'beforeEarlyKids'],
      ['only Kids, at the foot', none, late, 'beforeLateKids'],
      ['only Male, early', early, none, 'afterEarlyMale'],
      ['only Male, at the foot', late, none, 'afterLateMale'],
      ['neither', none, none, 'early'],
    ] as const)('%s', (_case, male, kids, slot) => {
      expect(betweenMaleKidsSlot(male, kids)).toBe(slot);
    });
  });
});

