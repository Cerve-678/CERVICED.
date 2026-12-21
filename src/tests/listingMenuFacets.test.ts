import { listingAudiencePhrases, listingHairTypePhrases } from '../features/providers/listingMenuFacets';

describe('listing menu facets', () => {
  it('lets Women and no choice keep every listing', () => {
    expect(listingAudiencePhrases('women')).toBeNull();
    expect(listingAudiencePhrases(undefined)).toBeNull();
  });

  it('answers men from men-only treatments, never the word "men"', () => {
    const flat = listingAudiencePhrases('men')!.map(p => p.join(' '));
    expect(flat).toEqual(expect.arrayContaining(['barber', 'retwist', 'skin fade']));
    expect(flat.some(p => /\bmen/.test(p))).toBe(false);
  });

  it('keeps every phrase list short enough for the menu read', () => {
    for (const phrases of [listingAudiencePhrases('men'), listingAudiencePhrases('kids'),
      listingHairTypePhrases('Curly'), listingHairTypePhrases('Coily')]) {
      expect(phrases!.length).toBeLessThanOrEqual(8);
    }
  });

  it('matches a curl code by its family, and none for no choice', () => {
    expect(listingHairTypePhrases('4C')).toEqual(listingHairTypePhrases('Coily'));
    expect(listingHairTypePhrases('3B')).toEqual(listingHairTypePhrases('Curly'));
    expect(listingHairTypePhrases(undefined)).toBeNull();
  });

  it('never matches a bare curl code, which turns up in "2 areas"', () => {
    const all = ['Straight', 'Wavy', 'Curly', 'Coily'].flatMap(t => listingHairTypePhrases(t)!.map(p => p.join(' ')));
    expect(all.some(p => /^[234][abc]$/.test(p))).toBe(false);
  });
});
