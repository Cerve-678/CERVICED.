import { readFileSync } from 'fs';
import { join } from 'path';
import { PAGE_STYLES, getPageStyle } from '../constants/pageStyles';

// Booking Policies on the "circles" styles (Framed, Monogram, Monogram Rows): the
// circles sit in pairs, and an odd one out used to grow across the whole
// section, so the section went from side by side to one across as you
// scrolled. The odd one now stays half width, centred (owner, 2026-12-07).
const SOURCE = readFileSync(
  join(__dirname, '..', 'features', 'providers', 'ProfilePageStyle.tsx'),
  'utf8',
);

const styleBody = (name: string): string => {
  const start = SOURCE.indexOf(`  ${name}: {`);
  expect(start).toBeGreaterThan(-1);
  return SOURCE.slice(start, SOURCE.indexOf('}', start));
};

describe('policy circles always sit in pairs', () => {
  it('stops a circle growing past half the section', () => {
    expect(SOURCE).toContain('policyStyles.circleCell, policyStyles.circlePairCell]');
    expect(styleBody('circlePairCell')).toContain('flexGrow: 0');
  });

  it('centres an odd one out under the pair above it', () => {
    expect(SOURCE).toContain('layout === "circles" && policyStyles.circlesGrid');
    expect(styleBody('circlesGrid')).toContain('justifyContent: "center"');
  });
});

// Artist's own: one straight row of circles, swiped sideways, never pairs or a
// stack (owner, 2026-12-07: "it should be in one horizontal line").
describe('Artist policies sit in one horizontal row', () => {
  it('is Artist’s policy layout, and Outline’s, and no other style’s', () => {
    expect(getPageStyle('artist').policies).toBe('circleRow');
    // Outline (owner, 2026-12-08) takes the same row: its booking-site
    // original lines its four policy circles up across the page.
    expect(PAGE_STYLES.filter(style => style.policies === 'circleRow').map(style => style.key)).toEqual(['artist', 'outline']);
  });

  it('draws the row as a sideways scroll of same-width circles', () => {
    const branch = SOURCE.slice(SOURCE.indexOf('if (layout === "circleRow")'));
    expect(branch.slice(0, branch.indexOf('</ScrollView>'))).toContain('horizontal');
    expect(styleBody('circleRowCell')).toContain('width: 112');
  });
});
