import { readFileSync } from 'fs';
import { join } from 'path';
import { getPageStyle, PAGE_STYLES } from '../constants/pageStyles';
import { CUSTOM_SERVICE_LAYOUTS, DEFAULT_CUSTOM_CHOICES, customPageStyle, withPart } from '../constants/customPageStyle';

const list = readFileSync(join(__dirname, '..', 'features', 'providers', 'page', 'ProviderPageServices.tsx'), 'utf8');
const preview = readFileSync(join(__dirname, '..', 'features', 'providers', 'ProfileStylePreview.tsx'), 'utf8');

describe('Headline\'s services as a table (owner, 2026-12-13: "a different look for headline with the table for services", H3)', () => {
  it('Headline lays its services out as its own table, with an outline Book', () => {
    const headline = getPageStyle('headline');
    expect(headline.serviceLayout).toBe('headlineTable');
    expect(headline.buttonShape).toBe('outline');
  });

  it("leaves Custom's Table as it was", () => {
    expect(CUSTOM_SERVICE_LAYOUTS.map(o => o.key)).not.toContain('headlineTable');
    expect(customPageStyle(withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'table')).serviceLayout).toBe('priceTable');
  });

  it('the old Headline rows are gone, not left unused', () => {
    expect(PAGE_STYLES.some(s => (s.serviceLayout as string) === 'headlineRows')).toBe(false);
    expect(list).not.toContain('headlineRows');
    expect(preview).not.toContain('headlineRows');
  });

  it("uses Table's columns and headings, the headings in capitals with a full stop like Headline's titles", () => {
    expect(list).toContain('const serviceColumns = serviceTable || serviceBoard || serviceHeadline;');
    expect(list).toContain('return headline ? `${word.toUpperCase()}.` : word;');
  });

  it('prints the price in their colour, moved until it reads on the page', () => {
    expect(list).toContain('serviceHeadline && [styles.headlinePrice, { color: sheetAccent }]');
  });

  it("doesn't write the \"worth every minute\" line the mockup had", () => {
    expect(list.toLowerCase()).not.toContain('worth every');
  });
});
