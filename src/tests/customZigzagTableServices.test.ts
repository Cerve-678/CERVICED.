import { readFileSync } from 'fs';
import { join } from 'path';
import {
  CUSTOM_SERVICE_LAYOUTS,
  DEFAULT_CUSTOM_CHOICES,
  customPageStyle,
  encodeCustomChoices,
  parseCustomChoices,
  withPart,
} from '../constants/customPageStyle';
import { serviceCardSurface } from '../features/providers/ProfilePageStyle';

const list = readFileSync(join(__dirname, '..', 'features', 'providers', 'page', 'ProviderPageServices.tsx'), 'utf8');

describe('Zigzag and Table services in Custom (owner, 2026-12-10: "can i get 9 and 7 in custom")', () => {
  it('offers both under Services', () => {
    const keys = CUSTOM_SERVICE_LAYOUTS.map(o => o.key);
    expect(keys).toEqual(expect.arrayContaining(['zigzag', 'table']));
  });

  it('Zigzag lays services out with the photo swapping sides and an outline Book, and saves', () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'zigzag');
    const style = customPageStyle(choices);
    expect(style.serviceLayout).toBe('zigzag');
    expect(style.buttonShape).toBe('outline');
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('Table lays services out in columns with a text-link Book, and saves', () => {
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'table');
    const style = customPageStyle(choices);
    expect(style.serviceLayout).toBe('priceTable');
    expect(style.buttonShape).toBe('textLink');
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it("Table's lines sit on the page with a rule under each, whatever surface Custom picked", () => {
    const style = customPageStyle({ ...withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'table'), surface: 'cards' });
    expect(serviceCardSurface(style, { card: '#FFFFFF', accent: '#8C4A50', sheet: '#F6F1EC' })).toMatchObject({
      backgroundColor: 'transparent',
      borderBottomWidth: 1,
      borderRadius: 0,
    });
  });

  it('Table has no photos and puts its headings over the list once', () => {
    // Table's lines share their columns with Letter Board's (serviceColumns).
    expect(list).toMatch(/serviceSignpost \|\| serviceColumns;/);
    expect(list).toMatch(/const serviceColumns = serviceTable \|\| serviceBoard\b/);
    // Headline shares the headings, in its own capitals (tableHeading).
    expect(list).toContain("tableHeading('discover.page.tableService', serviceHeadline)");
    expect(list).toContain("tableHeading('discover.page.tableTime', serviceHeadline)");
    expect(list).toContain("tableHeading('discover.page.tablePrice', serviceHeadline)");
  });

  it('Zigzag swaps the photo to the right on every other row', () => {
    expect(list).toContain('serviceZigzag && serviceIndex % 2 === 1 && styles.zigzagItemReversed');
  });
});
