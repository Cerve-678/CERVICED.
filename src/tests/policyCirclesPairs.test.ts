import { readFileSync } from 'fs';
import { join } from 'path';

// Artist's Booking Policies (and every style on the "circles" policies): the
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
