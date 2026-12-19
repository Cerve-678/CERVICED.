// Custom's Product Cards are Glaze's whole menu: its tabs, cards and the
// outlined panel round them, on the profile and in Branding's preview alike
// (owner, 2026-12-19: "custom needs to be accurate in its reflection").
import { readFileSync } from 'fs';
import { join } from 'path';

const read = (file: string) => readFileSync(join(__dirname, '..', file), 'utf8');

describe('Glaze\'s menu panel follows the Product Cards pick, not only the Glaze page', () => {
  it('the profile draws the panel whenever the services are Glaze\'s', () => {
    const sheet = read('features/providers/page/ProviderPageSheet.tsx');
    expect(sheet).toMatch(/const glazeMenu = glaze \?\? \(pageStyle\.serviceLayout === "glazeRail"/);
    expect(sheet).toMatch(/\) : glazeMenu \? \(\s*\/\/ Glaze: the menu in its outlined panel/);
  });

  it('the preview draws the tabs, the cards and the panel whenever the services are Glaze\'s', () => {
    const preview = read('features/providers/ProfileStylePreview.tsx');
    expect(preview).toMatch(/const glazeMenu = glaze \?\? \(pageStyle\.serviceLayout === "glazeRail"/);
    expect(preview).toMatch(/glazeMenu && pageStyle\.serviceLayout === "glazeRail" \? zone\("services"/);
    expect(preview).toMatch(/if \(glazeMenu\) return <GlazePanel colours=\{glazeMenu\}/);
    expect(preview).toMatch(/<GlazeTabs [^\n]*colours=\{glazeMenu\}/);
  });
});
