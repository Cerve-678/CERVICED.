import {
  descriptionProblem,
  hasNoTags,
  inferCategoryKind,
  MAX_TAG_LENGTH,
  mergeTagGroups,
  normalizeTag,
  parseTypedTags,
  suggestServiceDetails,
  toggleAudience,
  normalizeAudiences,
  audiencesOfRow,
  tagLabel,
  matchTypedTag,
  placeTypedTag,
  suggestedFirst,
  CATEGORY_KINDS,
  RELATED_TAGS_BY_CATEGORY,
  OCCASION_TAGS_BY_CATEGORY,
  OCCASION_TAGS_DEFAULT,
  OUTCOME_TAGS_BY_CATEGORY,
  SERVICE_TEMPLATES_BY_CATEGORY,
  STYLE_TAGS_BY_CATEGORY,
  TECHNIQUE_TAGS_BY_CATEGORY,
  TREND_NAMES_BY_CATEGORY,
} from '../features/providers/serviceTags';

// Every case is a real live service name + menu heading from 2026-10-25 that
// had no tags, so these are the suggestions those providers would have seen.
const suggest = (name: string, categoryName: string, fallbackKind?: string) =>
  suggestServiceDetails({ name, categoryName, fallbackKind });

describe('suggestServiceDetails', () => {
  it('reads tags out of names providers typed themselves', () => {
    expect(suggest('Volume spikes', 'Volume Lashes')).toMatchObject({
      kind: 'LASHES',
      techniqueTags: expect.arrayContaining(['volume']),
      styleTags: expect.arrayContaining(['wispy']),
    });
    // The heading's "gel" is offered, not ticked: the name already said French.
    expect(suggest('Slick French', 'Gel', 'NAILS')).toMatchObject({
      techniqueTags: ['french'],
      alsoConsider: expect.objectContaining({ techniqueTags: ['gel'] }),
    });
    expect(suggest('Boho Braids', 'Braids', 'HAIR')).toMatchObject({
      techniqueTags: expect.arrayContaining(['braids']),
      styleTags: expect.arrayContaining(['boho']),
    });
    expect(suggest('Butterfly cut', 'Cuts & Styling')).toMatchObject({
      techniqueTags: expect.arrayContaining(['haircut']),
      trendNames: expect.arrayContaining(['butterfly-cut']),
    });
    expect(suggest('Almond stilettos', 'Acrylic', 'NAILS')).toMatchObject({
      techniqueTags: ['almond', 'stiletto'],
      alsoConsider: expect.objectContaining({ techniqueTags: ['acrylic'] }),
    });
  });

  it('knows a word that means a tag without containing it', () => {
    expect(suggest('Pixi Cut', 'Cuts & Styling').techniqueTags).toContain('haircut');
    expect(suggest('My ex Blowout', 'Blow Dry Bar').techniqueTags).toContain('blow-dry');
    expect(suggest('Tap ins', 'Extensions', 'HAIR').techniqueTags).toContain('tape-ins');
    // "Lace" / "frontal" mean a wig install on their own, so the name ticks it.
    expect(suggest('Lace Frontal 13x6', 'Wig Installation').techniqueTags).toEqual(['frontal', 'wig-install']);
    expect(suggest('Feet ONLY - Full set Acrylic', 'Acrylic', 'NAILS').techniqueTags)
      .toEqual(expect.arrayContaining(['acrylic', 'pedicure']));
    expect(suggest('Smokey Makeup', 'Smoky makeup').techniqueTags).toContain('smokey-eye');
  });

  it("offers the nearest template's description when the name is a version of one", () => {
    expect(suggest('Full set acrylic', 'Acrylic', 'NAILS')).toMatchObject({
      templateName: 'Acrylic Full Set',
      description: expect.stringContaining('acrylic extensions'),
    });
    expect(suggest('Lip Fillers (2ml)', 'Lip Fillers', 'AESTHETICS')).toMatchObject({
      templateName: expect.stringMatching(/^Lip Filler/),
      techniqueTags: expect.arrayContaining(['filler']),
    });
    // A name that shares one word with a template isn't that template.
    expect(suggest('Pink princess', 'Soft Glam').templateName).toBeNull();
  });

  it('describes braids, locs, twists and wigs by what they actually are', () => {
    expect(suggest('Knotless braids (medium, mid back)', 'Braids', 'HAIR').descriptionIdeas[0]).toMatch(/no knot at the root/);
    expect(suggest('Box braids', 'Braids', 'HAIR').templateName).toBe('Box Braids');
    expect(suggest('Fulani braids with beads', 'Braids', 'HAIR').templateName).toBe('Fulani Braids');
    expect(suggest('Passion twists', 'Twists', 'HAIR').templateName).toBe('Passion Twists');
    expect(suggest('Butterfly locs', 'Locs', 'HAIR').templateName).toBe('Butterfly Locs');
    expect(suggest('Frontal wig install', 'Wigs', 'HAIR').templateName).toBe('Frontal Wig Install');
    // A one-word name still gets the style it names among its ideas.
    expect(suggest('Retwist', 'Locs', 'HAIR').descriptionIdeas.some(i => /palm-rolled/.test(i))).toBe(true);
  });

  it('only tags a hair template with chips the editor offers', () => {
    const offered = new Set([
      ...TECHNIQUE_TAGS_BY_CATEGORY.HAIR, ...STYLE_TAGS_BY_CATEGORY.HAIR, ...OUTCOME_TAGS_BY_CATEGORY.HAIR, ...TREND_NAMES_BY_CATEGORY.HAIR,
    ]);
    const unknown = SERVICE_TEMPLATES_BY_CATEGORY.HAIR
      .flatMap(t => [...(t.techniqueTags ?? []), ...(t.styleTags ?? []), ...(t.outcomeTags ?? []), ...(t.trendNames ?? [])])
      .filter(tag => !offered.has(tag));
    expect(unknown).toEqual([]);
  });

  it('says who a service is for when the name or heading does', () => {
    expect(suggest('Barrel twist', "Men's Hair").audiences).toEqual(['men']);
    expect(suggest('HydraFacial', 'Male facial').audiences).toEqual(['men']);
    expect(suggest('Kids braids', 'Braids', 'HAIR').audiences).toEqual(['kids']);
    expect(suggest('Knotless Braids', 'Braids', 'HAIR').audiences).toEqual([]);
  });

  it('ticks heading tags only when the name gives none', () => {
    expect(suggest('Pink princess', 'Soft Glam').techniqueTags).toContain('soft-glam');
    const misfiled = suggest('Dermaplaning', 'Dermal Fillers', 'AESTHETICS');
    expect(misfiled.techniqueTags).not.toContain('filler');
    expect(misfiled.alsoConsider.techniqueTags).toContain('filler');
  });

  it('does not read "hair" as "haircut" or "twist" as "retwist"', () => {
    expect(suggest('Wash & Go', 'Hair Treatments').techniqueTags).not.toContain('haircut');
    expect(suggest('Barrel twist', "Men's Hair").techniqueTags).toEqual(['twists', 'barrel-twists']);
  });

  it('never ticks a whole row of chips', () => {
    const s = suggest('Classic hybrid volume mega volume russian wispy mink lash extensions', 'Lashes');
    expect(s.techniqueTags.length).toBeLessThanOrEqual(4);
  });

  it('suggests nothing from nothing', () => {
    expect(hasNoTags(suggest('', 'Other'))).toBe(true);
  });
});

describe('tags that go with a technique', () => {
  it('offers them unticked', () => {
    const knotless = suggest('Knotless braids', 'Braids', 'HAIR');
    expect(knotless.techniqueTags).toContain('knotless');
    expect(knotless.alsoConsider.styleTags).toContain('protective');
    // The Knotless template ticks low tension itself; edges is only offered.
    expect(knotless.outcomeTags).toContain('low-tension');
    expect(knotless.alsoConsider.outcomeTags).toContain('edges');
    expect(knotless.styleTags).not.toContain('protective');
    expect(suggest('Lash lift', 'Lash Lifts').alsoConsider.outcomeTags).toContain('mascara-free');
    expect(suggest('Asian bridal', 'Bridal Makeup').alsoConsider.occasionTags).toEqual(expect.arrayContaining(['nikah', 'mehndi']));
  });

  it('only offers chips the section has', () => {
    for (const kind of CATEGORY_KINDS) {
      const options = {
        styleTags: STYLE_TAGS_BY_CATEGORY[kind],
        outcomeTags: OUTCOME_TAGS_BY_CATEGORY[kind],
        occasionTags: OCCASION_TAGS_BY_CATEGORY[kind] ?? OCCASION_TAGS_DEFAULT,
      };
      for (const [technique, groups] of Object.entries(RELATED_TAGS_BY_CATEGORY[kind] ?? {})) {
        expect([kind, technique, TECHNIQUE_TAGS_BY_CATEGORY[kind].includes(technique)]).toEqual([kind, technique, true]);
        for (const [group, tags] of Object.entries(groups) as [keyof typeof options, string[]][]) {
          for (const tag of tags) expect([kind, group, tag, options[group].includes(tag)]).toEqual([kind, group, tag, true]);
        }
      }
    }
  });
});

describe('a typed tag', () => {
  it('ticks the chip it means', () => {
    expect(matchTypedTag('box-braid', TECHNIQUE_TAGS_BY_CATEGORY.HAIR)).toBe('box-braids');
    expect(matchTypedTag('bohemian', STYLE_TAGS_BY_CATEGORY.HAIR)).toBe('boho');
    expect(matchTypedTag('slicked-back', STYLE_TAGS_BY_CATEGORY.HAIR)).toBe('sleek-back');
    expect(matchTypedTag('cottagecore', STYLE_TAGS_BY_CATEGORY.HAIR)).toBe('cottagecore');
  });

  it('lands in the section that has it', () => {
    expect(placeTypedTag('box-braid', 'HAIR')).toEqual({ group: 'techniqueTags', tag: 'box-braids' });
    expect(placeTypedTag('mascara-free', 'LASHES')).toEqual({ group: 'outcomeTags', tag: 'mascara-free' });
    expect(placeTypedTag('cottagecore', 'HAIR')).toEqual({ group: 'styleTags', tag: 'cottagecore' });
  });
});

describe('suggestedFirst', () => {
  it('puts what the name suggested first and keeps the rest in order', () => {
    expect(suggestedFirst(['a', 'b', 'c', 'd'], ['c', 'x'])).toEqual(['c', 'x', 'a', 'b', 'd']);
  });
});

describe('mergeTagGroups', () => {
  it('keeps what the provider chose and adds only new tags', () => {
    const empty = { styleTags: [], techniqueTags: [], outcomeTags: [], occasionTags: [], trendNames: [] };
    expect(mergeTagGroups({ ...empty, techniqueTags: ['gel'] }, { ...empty, techniqueTags: ['gel', 'french'] }).techniqueTags)
      .toEqual(['gel', 'french']);
  });
});

describe('descriptionProblem', () => {
  it('catches the live descriptions that tell a client nothing', () => {
    expect(descriptionProblem('', 'HydraFacial')).toBe('missing');
    expect(descriptionProblem('Any colour', 'Freestyle French')).toBe('too-short');
    expect(descriptionProblem('Lip Fillers — 2ml.', 'Lip Fillers (2ml)')).toBe('repeats-name');
    expect(descriptionProblem('AtzgzgkstkkzgkxgkxgkzgzfkzgkzgkztdyodoydykdyodxydzfnNffjfngxhxb b bvxg', 'Male ethicists'))
      .toBe('looks-like-typing');
    expect(descriptionProblem('gkggghghjvhjhjvkvkgjmhungiuguioggogogoggugggutghgbigiugi g f ufubgivkg', 'Almond Queen'))
      .toBe('looks-like-typing');
    expect(descriptionProblem('Uyfujmklvjmlkjv maybe. Uh oh poor kink inkjet pikpupjpjopuk.', 'Hands & Feet Combo'))
      .toBe('looks-like-typing');
  });

  it('accepts real descriptions, long words included', () => {
    expect(descriptionProblem('Short white French tips over a natural base', 'Classic French')).toBeNull();
    expect(descriptionProblem('Strengthening builder gel overlay for stronger, healthier natural nails.', 'BIAB Overlay')).toBeNull();
    expect(descriptionProblem('Gentle exfoliation that removes peach fuzz for smoother, brighter skin', 'Dermaplaning')).toBeNull();
  });
});

describe('tags for what clients actually search', () => {
  // Live names that had no tags on 2026-11-09, and Search's own misses then.
  it('reads the names that used to come back with nothing', () => {
    expect(suggest('Wash & Go', 'Hair Treatments').techniqueTags).toContain('wash-and-go');
    expect(suggest('Layered', 'Cuts', 'HAIR').techniqueTags).toEqual(expect.arrayContaining(['haircut', 'layers']));
    expect(suggest('Deep conditioning treatment', 'Treatments', 'HAIR').techniqueTags).toContain('deep-conditioning');
    expect(suggest('Short French tip', 'Gel', 'NAILS').techniqueTags).toEqual(expect.arrayContaining(['french', 'french-tip', 'short-nails']));
    expect(suggest('Luxury pedicure (gel polish)', 'Pedicures', 'NAILS').techniqueTags).toEqual(expect.arrayContaining(['pedicure', 'gel-polish']));
    expect(suggest('Lash lift & tint', 'Lashes').techniqueTags).toEqual(expect.arrayContaining(['lash-lift', 'lash-tint']));
    expect(suggest('Nikah makeup', 'Bridal', 'MUA').techniqueTags).toContain('asian-bridal');
  });

  it('offers trend names clients type', () => {
    expect(suggest('Italian bob', 'Cuts', 'HAIR').trendNames).toContain('italian-bob');
    expect(suggest('Micro French', 'Gel', 'NAILS').trendNames).toContain('micro-french');
    expect(suggest('Cloud skin glam', 'Makeup').trendNames).toContain('cloud-skin');
  });

  it('gives waxing, tanning and massage their own tags', () => {
    expect(suggest('Hollywood wax', 'Waxing', 'OTHER').techniqueTags).toEqual(expect.arrayContaining(['waxing', 'hollywood-wax']));
    expect(suggest('Spray tan', 'Tanning', 'OTHER').techniqueTags).toContain('spray-tan');
  });
});

describe('typed tags', () => {
  it('stores what a provider types in the same form as the presets', () => {
    expect(normalizeTag('Box Braids')).toBe('box-braids');
    expect(normalizeTag('  Glazed   Donut! ')).toBe('glazed-donut');
    expect(normalizeTag('contour & highlight')).toBe('contour-and-highlight');
    expect(normalizeTag('3D art')).toBe('3d-art');
    expect(normalizeTag('wig_install / frontal')).toBe('wig-install-frontal');
    expect(normalizeTag('ombré')).toBe('ombré');
    expect(normalizeTag('!!!')).toBe('');
  });

  it('cuts a sentence down without leaving a dangling hyphen', () => {
    const tag = normalizeTag('a really long description of the whole service and more');
    expect(tag.length).toBeLessThanOrEqual(MAX_TAG_LENGTH);
    expect(tag.endsWith('-')).toBe(false);
  });

  it('reads commas and new lines as separate tags and drops repeats', () => {
    expect(parseTypedTags('knotless, Box Braids,box braids,\n, boho')).toEqual(['knotless', 'box-braids', 'boho']);
    expect(parseTypedTags(' , ')).toEqual([]);
  });

  it('shows hyphenated tags as words', () => {
    expect(tagLabel('date-night')).toBe('date night');
  });
});

describe('inferCategoryKind', () => {
  it('reads a shared word as the provider’s own business', () => {
    // "Waxing" at a brow bar is brow waxing; anywhere else it's body waxing.
    expect(inferCategoryKind('Waxing', 'BROWS')).toBe('BROWS');
    expect(inferCategoryKind('Waxing', 'AESTHETICS')).toBe('AESTHETICS');
    expect(inferCategoryKind('Waxing', 'HAIR')).toBe('AESTHETICS');
    expect(inferCategoryKind('Waxing')).toBe('AESTHETICS');
    expect(inferCategoryKind('Tint', 'LASHES')).toBe('LASHES');
    // "Extensions" is a hair word too, but not at a nail or lash business.
    expect(inferCategoryKind('Gel Extensions', 'NAILS')).toBe('NAILS');
  });

  it('lets a word that names a kind win over the business', () => {
    expect(inferCategoryKind('Brow Lift', 'LASHES')).toBe('BROWS');
    expect(inferCategoryKind('Brow Waxing', 'AESTHETICS')).toBe('BROWS');
    expect(inferCategoryKind('Lash Lift', 'BROWS')).toBe('LASHES');
  });

  it('suggests brow tags for a waxing service at a brow bar', () => {
    const s = suggest('Waxing', 'Waxing', 'BROWS');
    expect(s.kind).toBe('BROWS');
    expect(s.techniqueTags).toContain('waxing');
    expect(s.techniqueTags).not.toContain('brazilian-wax');
  });
});

describe('who a service is for, as a list', () => {
  it('picks and unpicks, keeping the shown order', () => {
    expect(toggleAudience(['kids'], 'women')).toEqual(['women', 'kids']);
    expect(toggleAudience(['women', 'kids'], 'they_them')).toEqual(['women', 'they_them', 'kids']);
    expect(toggleAudience(['women', 'kids'], 'women')).toEqual(['kids']);
  });

  it('reads the list, or the single answer a row saved before it carries', () => {
    expect(audiencesOfRow({ audiences: ['kids', 'women'] })).toEqual(['women', 'kids']);
    expect(audiencesOfRow({ audiences: null, audience: 'men' })).toEqual(['men']);
    expect(audiencesOfRow({})).toEqual([]);
    expect(normalizeAudiences(['men', 'nobody'])).toEqual(['men']);
  });

  it('reads a service saved as Everyone as all four', () => {
    expect(audiencesOfRow({ audiences: ['everyone'] })).toEqual(['women', 'men', 'they_them', 'kids']);
    expect(audiencesOfRow({ audiences: null, audience: 'everyone' })).toEqual(['women', 'men', 'they_them', 'kids']);
  });

  it('suggests every audience the name names', () => {
    expect(suggest("Women's and kids braids", 'Braids', 'HAIR').audiences).toEqual(['women', 'kids']);
    expect(suggest('Non-binary cut', 'Cuts & Styling').audiences).toEqual(['they_them']);
  });
});
