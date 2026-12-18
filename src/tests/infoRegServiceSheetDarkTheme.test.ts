import fs from 'fs';
import path from 'path';
import { resolveChromeTheme } from '../features/provider-registration/infoRegChromeTheme';
import { blend, contrastRatio } from '../constants/providerThemes';

/**
 * Owner, 2026-12-18, on all-black colours: Info Reg's service sheet "doesn't
 * adjust to the colours", and the ✎ on each service couldn't be seen. The
 * sheet was always tinted towards white while its words follow the theme,
 * and the ✎ had no colour of its own, so it fell back to black.
 */
const root = path.join(__dirname, '..', '..');
const screen = fs.readFileSync(path.join(root, 'src', 'screens', 'provider', 'InfoRegScreen.tsx'), 'utf8');

describe('Info Reg service sheet on a dark theme', () => {
  it('tints the sheet and its fields from the theme\'s own page and cards when it is dark', () => {
    expect(screen).toContain("const sheetBase = chromeTheme.isDark ? chromeTheme.bg : '#FFFFFF';");
    expect(screen).toContain("const fieldBase = chromeTheme.isDark ? chromeTheme.card : '#FFFFFF';");
    expect(screen).toContain('const modalTintTop = blend(accentColor, sheetBase, 0.93);');
    expect(screen).toContain('const inputTint = blend(accentColor, fieldBase, 0.96);');
  });

  it('so the theme\'s words read on it, all black included', () => {
    const theme = resolveChromeTheme(true, 'custom:#000000:#000000:#000000|#000000', '#000000');
    expect(theme.isDark).toBe(true);
    const sheet = blend(theme.accent, theme.bg, 0.93);
    const field = blend(theme.accent, theme.card, 0.96);
    expect(contrastRatio(theme.text, sheet)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(theme.text, field)).toBeGreaterThanOrEqual(4.5);
  });

  it('draws the ✎ on each service in the theme\'s text colour', () => {
    expect(screen).toMatch(/editServiceText: \{\s+fontSize: 14,[^}]*color: P\.text,/);
  });
});
