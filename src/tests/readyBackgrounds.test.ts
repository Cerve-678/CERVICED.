import fs from 'fs';
import path from 'path';
import { READY_BACKGROUNDS } from '../features/providers/readyBackgrounds';

const root = path.join(__dirname, '..', '..');
const branding = fs.readFileSync(path.join(root, 'src/screens/provider/BrandingScreen.tsx'), 'utf8');
const list = fs.readFileSync(path.join(root, 'src/features/providers/readyBackgrounds.ts'), 'utf8');

describe('ready-made backgrounds', () => {
  it('has each one once, with a file, a name and its measured tone', () => {
    expect(new Set(READY_BACKGROUNDS.map(b => b.key)).size).toBe(READY_BACKGROUNDS.length);
    for (const b of READY_BACKGROUNDS) {
      expect(b.name.length).toBeGreaterThan(0);
      expect(b.tone).toMatch(/^#[0-9A-F]{6}$/);
      expect(fs.existsSync(path.join(root, 'assets/backgrounds', `${b.key}.jpg`))).toBe(true);
      expect(list).toContain(`assets/backgrounds/${b.key}.jpg`);
    }
  });

  // Owner, 2026-12-31: "could u add some background images?", then "both".
  it('includes the twelve drawn for CERVICED beside the photos', () => {
    const drawn = ['champagne-silk', 'rose-mist', 'lilac-haze', 'pearl', 'petal-drift', 'marble', 'terrazzo', 'sage-linen', 'liquid-chrome', 'water-light', 'cocoa-ripple', 'velvet-night'];
    for (const key of drawn) expect(READY_BACKGROUNDS.some(b => b.key === key)).toBe(true);
    expect(READY_BACKGROUNDS.length).toBe(24);
  });

  it('every file in the folder is offered, so none is left behind unused', () => {
    const files = fs.readdirSync(path.join(root, 'assets/backgrounds')).filter(f => f.endsWith('.jpg'));
    expect(files.sort()).toEqual(READY_BACKGROUNDS.map(b => `${b.key}.jpg`).sort());
  });
});

describe('Branding offers them under Background image', () => {
  it('lists every one, without the fade-in', () => {
    expect(branding).toMatch(/READY_BACKGROUNDS\.map\(bg =>/);
    expect(branding).toMatch(/source=\{bg\.source\}[^>]*fadeDuration=\{0\}/);
    expect(branding).toContain("tr('providerProfile.branding.readyBackgrounds')");
  });

  it('uploads the one picked as their own photo, the same way as one from their phone', () => {
    const choose = branding.slice(branding.indexOf('const chooseReadyBackground = useCallback'), branding.indexOf('}, [handleImageCropped]);'));
    expect(choose).toMatch(/Asset\.fromModule/);
    expect(choose).toMatch(/await handleImageCropped\(asset\.localUri\)/);
    expect(choose).toMatch(/logger\.error/);
    // Get ideas takes the same route for a look with a picture behind it.
    const apply = branding.slice(branding.indexOf('const applyLook = useCallback'), branding.indexOf('const takeLook = useCallback'));
    expect(apply).toMatch(/chooseReadyBackground\(look\.background\)/);
  });
});
