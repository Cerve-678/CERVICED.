import { PAGE_STYLES, getPageStyle } from '../constants/pageStyles';
import {
  PAGE_BLOCK_KEYS,
  fromRows,
  normalizeSectionOrder,
  pinnedBlocks,
  resolveBlockOrder,
  sectionSlots,
  styleBlockOrder,
  toRows,
  type PageBlockKey,
} from '../features/providers/page/sectionOrder';

const plain = getPageStyle('velvet');
const posy = getPageStyle('posy');
const classic = getPageStyle('classic');
const aboutInHero = PAGE_STYLES.find(s => s.aboutInHero)!;
const PLAIN_ORDER: PageBlockKey[] = ['about', 'policies', 'services', 'policyPictures', 'reviews', 'hoursContact', 'photos', 'additionalInfo', 'ownSections'];
const sorted = (keys: readonly string[]) => [...keys].sort();

describe('each style\'s own order', () => {
  it('is today\'s order on a plain style, and Photos first on a work-first style', () => {
    expect(styleBlockOrder(plain)).toEqual(PLAIN_ORDER);
    expect(styleBlockOrder(posy).slice(0, 2)).toEqual(['photos', 'about']);
  });

  it('holds every section exactly once, on every style', () => {
    for (const style of PAGE_STYLES) expect(sorted(styleBlockOrder(style))).toEqual(sorted(PAGE_BLOCK_KEYS));
  });

  it('is what the page shows when no order is saved, on every style', () => {
    for (const style of PAGE_STYLES) expect(resolveBlockOrder(null, style)).toEqual(styleBlockOrder(style));
  });
});

describe('a saved order', () => {
  it('goes first, and the sections it doesn\'t name follow in the style\'s order', () => {
    expect(resolveBlockOrder(['reviews', 'photos'], plain)).toEqual(
      ['reviews', 'photos', 'about', 'policies', 'services', 'policyPictures', 'hoursContact', 'additionalInfo', 'ownSections'],
    );
  });

  it('is kept on a work-first style that would put Photos first', () => {
    expect(resolveBlockOrder(PLAIN_ORDER, posy)).toEqual(PLAIN_ORDER);
  });

  it('keeps About and Policies together on Classic, at About\'s place', () => {
    const order = resolveBlockOrder(['services', 'about', 'reviews', 'policies'], classic);
    expect(order.slice(0, 4)).toEqual(['services', 'about', 'policies', 'reviews']);
    expect(sorted(order)).toEqual(sorted(PAGE_BLOCK_KEYS));
  });
});

describe('reading a saved order', () => {
  it('drops what isn\'t a section and keeps each one once', () => {
    expect(normalizeSectionOrder(['reviews', 'nope', 'reviews', 3])).toEqual(['reviews']);
  });

  it('reads nothing usable as no order', () => {
    expect(normalizeSectionOrder('x')).toBeNull();
    expect(normalizeSectionOrder(null)).toBeNull();
    expect(normalizeSectionOrder([])).toBeNull();
    expect(normalizeSectionOrder(['junk'])).toBeNull();
  });
});

describe('sections that stay where they are', () => {
  it('pins About on a style that puts it in the top', () => {
    expect(pinnedBlocks(aboutInHero, 'afterServices')).toContain('about');
    expect(pinnedBlocks(plain, 'afterServices')).not.toContain('about');
  });

  it('pins the policy pictures with the Story look, and on Classic', () => {
    expect(pinnedBlocks(plain, 'top')).toContain('policyPictures');
    expect(pinnedBlocks(classic, 'afterServices')).toContain('policyPictures');
    expect(pinnedBlocks(plain, 'afterServices')).not.toContain('policyPictures');
  });
});

describe('the rows in Branding', () => {
  it('show About and Policies as one row on Classic, and give them back as two', () => {
    const order = resolveBlockOrder(['services', 'about'], classic);
    const rows = toRows(order, classic);
    expect(rows).toContain('aboutPolicies');
    expect(rows).not.toContain('about');
    expect(rows).not.toContain('policies');
    expect(fromRows(rows, classic)).toEqual(order);
  });

  it('are the sections themselves on every other style', () => {
    expect(toRows(PLAIN_ORDER, plain)).toEqual(PLAIN_ORDER);
  });
});

describe('colour by place', () => {
  it('needs nothing when the order is the style\'s own', () => {
    for (const style of PAGE_STYLES) expect(sectionSlots(styleBlockOrder(style), style, false)).toBeUndefined();
  });

  it('gives a moved section the colour of the place it moved to', () => {
    const slots = sectionSlots(resolveBlockOrder(['photos'], plain), plain, false)!;
    expect(slots.portfolio).toBe('about');
    expect(slots.about).toBe('policies');
  });

  it('reads Services as Specialities for a link-only page', () => {
    const slots = sectionSlots(resolveBlockOrder(['photos'], plain), plain, true)!;
    expect(slots.specialities).toBe('policyPages');
    expect(slots.services).toBeUndefined();
  });
});
