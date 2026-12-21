import { sampleIds } from '../services/database/providers';

describe('sampleIds', () => {
  it('returns every id once when asked for more than there are', () => {
    expect(sampleIds(['a', 'b', 'c'], 10, () => 0.5).sort()).toEqual(['a', 'b', 'c']);
  });

  it('takes the asked-for number with no repeats', () => {
    const ids = Array.from({ length: 50 }, (_, i) => `id-${i}`);
    const picked = sampleIds(ids, 20, Math.random);
    expect(picked).toHaveLength(20);
    expect(new Set(picked).size).toBe(20);
    picked.forEach(id => expect(ids).toContain(id));
  });

  it('picks different ids for different random draws', () => {
    const ids = Array.from({ length: 50 }, (_, i) => `id-${i}`);
    expect(sampleIds(ids, 5, () => 0)).not.toEqual(sampleIds(ids, 5, () => 0.99));
  });

  it('leaves the list it was given alone', () => {
    const ids = ['a', 'b', 'c', 'd'];
    sampleIds(ids, 2, () => 0.9);
    expect(ids).toEqual(['a', 'b', 'c', 'd']);
  });
});
