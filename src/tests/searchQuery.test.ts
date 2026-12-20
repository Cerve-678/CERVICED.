import { buildLocationTerms, nameMatchTier, parseSearchQuery } from '../utils/searchQuery';

describe('search intent', () => {
  it('separates service alternatives from a complete location', () => {
    expect(parseSearchQuery('  nail art and manicure in  New York ')).toMatchObject({
      serviceTerms: ['nail art', 'manicure'], locationTerms: ['New York'], categoryHint: 'NAILS',
    });
  });
  it('does not split a place into individual words', () => {
    expect(buildLocationTerms('New York')).toEqual(['New York']);
  });
  it('falls back from a directional location to its city', () => {
    const terms = buildLocationTerms('East Manchester');
    expect(terms[0]).toBe('East Manchester');
    expect(terms[terms.length - 1]).toBe('Manchester');
  });
  it('does not infer a category from a substring or a place name', () => {
    expect(parseSearchQuery('Abigail').categoryHint).toBeNull();
    expect(parseSearchQuery('studio near Skin Lane').categoryHint).toBeNull();
    expect(parseSearchQuery('chair repair').categoryHint).toBeNull();
  });
  it('supports location-only intent', () => {
    expect(parseSearchQuery('near Manchester')).toMatchObject({ serviceTerms: [], locationTerms: ['Manchester'] });
  });
  it('recognises a supported city without requiring “in”', () => {
    expect(parseSearchQuery('nail art Nottingham')).toMatchObject({
      serviceTerms: ['nail art'], locationTerms: ['Nottingham'], categoryHint: 'NAILS',
    });
  });
  it('takes a budget out of the words and keeps it as a ceiling', () => {
    expect(parseSearchQuery('makeup artists for £70')).toMatchObject({
      serviceText: 'makeup artists', maxPrice: 70, raw: 'makeup artists for £70',
    });
    expect(parseSearchQuery('gel nails under £35 in Manchester')).toMatchObject({
      serviceTerms: ['gel nails'], locationTerms: ['Manchester'], maxPrice: 35,
    });
    expect(parseSearchQuery('lashes 40 quid').maxPrice).toBe(40);
    expect(parseSearchQuery('£25.50 manicure').maxPrice).toBe(25.5);
  });
  it('keeps punctuation and budget wording out of service and place filters', () => {
    expect(parseSearchQuery('gel nails,Kent under 35 quid?')).toMatchObject({
      serviceText: 'gel nails', locationTerms: expect.arrayContaining(['Kent', 'Maidstone']), maxPrice: 35,
    });
    expect(parseSearchQuery('lashes for 45 GBP in Leeds!')).toMatchObject({
      serviceText: 'lashes', locationTerms: ['Leeds'], maxPrice: 45,
    });
  });
  it('never reads "near me" as a place called "me"', () => {
    for (const q of ['nails near me', 'nails nearby', 'nails close to me', 'lashes around me']) {
      expect(parseSearchQuery(q)).toMatchObject({ serviceText: expect.stringMatching(/^(nails|lashes)$/), locationTerms: [] });
    }
    expect(parseSearchQuery('braids near me in London').locationTerms).toEqual(['London']);
  });
  it('fixes a slip in a compass word but never in a place name', () => {
    expect(parseSearchQuery('nails in weat london').locationTerms).toEqual(
      expect.arrayContaining(['weat london', 'west london', 'london']),
    );
    expect(buildLocationTerms('Leeds')).toEqual(['Leeds']);
  });
  it('fixes a mistyped place after "in", to a place the app knows', () => {
    expect(parseSearchQuery('nails in hackny').locationTerms).toEqual(['hackny', 'Hackney', 'London']);
    expect(parseSearchQuery('hair in lndon').locationTerms).toEqual(['lndon', 'London']);
    expect(parseSearchQuery('lashes in manchster').locationTerms).toContain('Manchester');
    // A real place is never "corrected" into a neighbouring one.
    expect(buildLocationTerms('Bath')).toEqual(['Bath']);
  });
  it('widens a county to its towns, since stored locations name the town', () => {
    const terms = parseSearchQuery('nails in kent').locationTerms;
    expect(terms).toEqual(expect.arrayContaining(['kent', 'Canterbury', 'Dartford', 'Maidstone']));
    expect(parseSearchQuery('kent')).toMatchObject({ serviceTerms: [], locationTerms: expect.arrayContaining(['Ashford']) });
    expect(parseSearchQuery('lashes in dartfrod').locationTerms).toContain('Dartford');
  });
  it('reads an area the way providers store it: area, then its city', () => {
    expect(buildLocationTerms('hackney')).toEqual(['hackney', 'London']);
    expect(parseSearchQuery('hackney')).toMatchObject({ serviceTerms: [], locationTerms: ['hackney', 'London'] });
    expect(parseSearchQuery('braids hackney')).toMatchObject({ serviceTerms: ['braids'], locationTerms: ['hackney', 'London'] });
  });
  it('widens a region to its areas, most specific first', () => {
    const terms = buildLocationTerms('east london');
    expect(terms[0]).toBe('east london');
    expect(terms).toContain('Tower Hamlets');
    expect(terms.indexOf('Tower Hamlets')).toBeLessThan(terms.indexOf('london'));
  });
  it('does not take a short area name that is also a word as a place', () => {
    expect(parseSearchQuery('lash idle').locationTerms).toEqual([]);
  });
  it('leaves numbers that are not money alone', () => {
    expect(parseSearchQuery('lip filler 2ml')).toMatchObject({ serviceText: 'lip filler 2ml', maxPrice: null });
    expect(parseSearchQuery('lace frontal 13x6').maxPrice).toBeNull();
  });
  it('knows the category when its word is joined to the trade ("lashtech", "nailart")', () => {
    expect(parseSearchQuery('lashtech in liverpool')).toMatchObject({ locationTerms: ['liverpool'], categoryHint: 'LASHES' });
    expect(parseSearchQuery('nailtech liverpool').categoryHint).toBe('NAILS');
    expect(parseSearchQuery('browtechs').categoryHint).toBe('BROWS');
    expect(parseSearchQuery('lashlift near me').categoryHint).toBe('LASHES');
    expect(parseSearchQuery('nailart').categoryHint).toBe('NAILS');
    expect(parseSearchQuery('makeupartist in leeds').categoryHint).toBe('MUA');
    // Only a trade word completes it: a longer word that merely starts the same isn't the category.
    expect(parseSearchQuery('lashing').categoryHint).toBeNull();
    expect(parseSearchQuery('skinny').categoryHint).toBeNull();
  });
  it('knows the everyday words for a treatment, plurals included', () => {
    const cases: [string, string][] = [
      ['biab', 'NAILS'], ['shellac', 'NAILS'], ['builder gel', 'NAILS'], ['dip powder', 'NAILS'], ['gel toes', 'NAILS'],
      ['wigs', 'HAIR'], ['cornrows', 'HAIR'], ['locs retwist', 'HAIR'], ['starter locs', 'HAIR'], ['twists', 'HAIR'],
      ['braider', 'HAIR'], ['barber', 'HAIR'], ['mens haircut', 'HAIR'], ['skin fade', 'HAIR'], ['balayage', 'HAIR'],
      ['frontal install', 'HAIR'], ['sew in', 'HAIR'], ['threading', 'BROWS'], ['microneedling', 'AESTHETICS'],
      ['dermaplaning', 'AESTHETICS'],
    ];
    for (const [q, category] of cases) expect([q, parseSearchQuery(q).categoryHint]).toEqual([q, category]);
  });
  it('reads a slip in a trade word, never an ordinary word near one', () => {
    expect(parseSearchQuery('nial tech').categoryHint).toBe('NAILS');
    expect(parseSearchQuery('lahes').categoryHint).toBe('LASHES');
    expect(parseSearchQuery('nailz in leeds').categoryHint).toBe('NAILS');
    expect(parseSearchQuery('eyebrws').categoryHint).toBe('BROWS');
    expect(parseSearchQuery('brown').categoryHint).toBeNull();
    expect(parseSearchQuery('last minute').categoryHint).toBeNull();
    expect(parseSearchQuery('trading').categoryHint).toBeNull();
    expect(parseSearchQuery('brown hair').categoryHint).toBe('HAIR');
  });
  it('keeps the compass word with a place typed without "in"', () => {
    expect(parseSearchQuery('acrylic nails south london')).toMatchObject({
      serviceTerms: ['acrylic nails'], locationPhrase: 'south london',
    });
    expect(parseSearchQuery('south london')).toMatchObject({ serviceTerms: [], locationPhrase: 'south london' });
  });
  it('knows a city by its everyday name', () => {
    expect(parseSearchQuery('lashes newcastle')).toMatchObject({ serviceTerms: ['lashes'], locationPhrase: 'newcastle' });
    expect(parseSearchQuery('nails stoke')).toMatchObject({ serviceTerms: ['nails'], locationPhrase: 'stoke' });
  });
});

describe('nameMatchTier (the name being looked for comes first)', () => {
  it('ranks the whole name, then a start, then anywhere inside', () => {
    expect(nameMatchTier('mzparlour', 'mzparlour')).toBe(3);
    expect(nameMatchTier('mzparlour', 'mz')).toBe(2);
    expect(nameMatchTier('Hair by Amzz', 'amz')).toBe(2);
    expect(nameMatchTier('donebydemz', 'mz')).toBe(1);
    expect(nameMatchTier('Lash Lounge', 'mz')).toBe(0);
  });
  it('ignores spaces, "@", punctuation, case and accents', () => {
    expect(nameMatchTier('FacebyJen', 'face by jen')).toBe(3);
    expect(nameMatchTier('mzparlour', '@MZ')).toBe(2);
    expect(nameMatchTier("Amélie's Nails", 'amelie')).toBe(2);
  });
  it('has nothing to match when nothing was typed', () => {
    expect(nameMatchTier('mzparlour', ' @ ')).toBe(0);
  });
});
