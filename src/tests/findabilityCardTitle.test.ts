import { readFileSync } from 'fs';
import { join } from 'path';

// My Profile → Services, "Help clients find your services". The line under the
// title is a whole sentence ("3 services are hard to find in Search. Tap one to
// see what we suggest."). It used to sit beside the title in the price list's
// row header, where the sentence, which can't shrink, took the row and squeezed
// the title down to a letter a line (owner, 2026-12-07).
const SCREEN = readFileSync(
  join(__dirname, '..', 'screens', 'provider', 'ProviderMyProfileScreen.tsx'),
  'utf8',
);

describe('Help clients find your services: the title is never squeezed by its line', () => {
  const card = SCREEN.slice(
    SCREEN.indexOf('const FindabilityCard'),
    SCREEN.indexOf('export default function ProviderMyProfileScreen'),
  );

  it('puts the sentence under the title, not beside it', () => {
    expect(card).toContain('styles.menuCardHeaderStacked');
    const style = SCREEN.slice(SCREEN.indexOf('menuCardHeaderStacked: {'));
    expect(style.slice(0, style.indexOf('}'))).toContain("flexDirection: 'column'");
  });
});
