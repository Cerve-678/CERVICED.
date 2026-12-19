import { readFileSync } from 'fs';
import { join } from 'path';

const sections = readFileSync(join(__dirname, '../features/providers/ProviderProfileSections.tsx'), 'utf8');

// A salon set to "Always visible" shows its whole address. Every contact
// layout used to stop it at two lines: "…London, England, E10 7HA, United".
describe('an address in Contact is never cut off', () => {
  it('takes as many lines as it needs', () => {
    expect(sections).toMatch(/row\.kind === "location" \? undefined : lines/);
  });

  it('is not given a fixed number of lines by any contact layout', () => {
    const limited = sections.split('\n').filter(line =>
      /numberOfLines=\{\d\}/.test(line) && /\{(row\.value|contactLineText\(row\).*)\}<\/Text>/.test(line));
    expect(limited).toEqual([]);
  });

  it('wraps at the foot of a Maison page too', () => {
    const maison = readFileSync(join(__dirname, '../features/providers/heroes/MaisonHero.tsx'), 'utf8');
    const foot = maison.split('\n').find(line => line.includes('styles.footPlace'));
    expect(foot).toBeDefined();
    expect(foot).not.toContain('numberOfLines');
  });
});
