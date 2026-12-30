import { ON_CERVICED_SIZE, pickOnCerviced } from '../features/home/onCerviced';

const pool = (count: number, from = 0) => Array.from({ length: count }, (_, i) => ({ id: `p${from + i}` }));
const ids = (items: { id: string }[]) => items.map(item => item.id);

describe('pickOnCerviced', () => {
  it('shows up to 15 artists, each once', () => {
    const picks = pickOnCerviced(pool(40), 1);
    expect(picks).toHaveLength(ON_CERVICED_SIZE);
    expect(new Set(ids(picks)).size).toBe(ON_CERVICED_SIZE);
    expect(pickOnCerviced(pool(4), 1)).toHaveLength(4);
    expect(pickOnCerviced([], 1)).toEqual([]);
  });

  it('gives the same order for the same visit and a new one for a new visit', () => {
    expect(ids(pickOnCerviced(pool(40), 7))).toEqual(ids(pickOnCerviced(pool(40), 7)));
    const visits = new Set(Array.from({ length: 10 }, (_, seed) => ids(pickOnCerviced(pool(40), seed)).join('|')));
    expect(visits.size).toBeGreaterThan(5);
  });

  it('keeps the artists on screen in place when more providers land', () => {
    const first = ids(pickOnCerviced(pool(20), 3));
    const later = ids(pickOnCerviced([...pool(20), ...pool(30, 20)], 3, first));
    expect(later).toEqual(first);
  });

  it('fills spare places from later arrivals, and drops an artist no longer live', () => {
    const first = ids(pickOnCerviced(pool(5), 3));
    const gone = first[0]!;
    const later = ids(pickOnCerviced([...pool(5), ...pool(30, 5)].filter(p => p.id !== gone), 3, first));
    expect(later).toHaveLength(ON_CERVICED_SIZE);
    expect(later.slice(0, 4)).toEqual(first.slice(1));
    expect(later).not.toContain(gone);
  });
});
