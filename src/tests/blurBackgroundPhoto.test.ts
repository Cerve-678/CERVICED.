// Branding → Background image: the photo behind the page can be blurred
// (owner, 2026-12-31: "can we add a blur background switch for background photos").
import * as fs from 'fs';
import * as path from 'path';
import { BACKGROUND_PHOTO_BLUR_RADIUS, backgroundPhotoBlur, encodeThemeKey, parseThemeKey } from '../constants/providerThemes';

const read = (file: string) => fs.readFileSync(path.join(__dirname, '..', file), 'utf8');

describe('the blurred background photo', () => {
  it('is off unless the provider switched it on', () => {
    expect(parseThemeKey(null).blurBackground).toBe(false);
    expect(parseThemeKey(encodeThemeKey('app', undefined, undefined, undefined, 'editorial')).blurBackground).toBe(false);
    expect(backgroundPhotoBlur(null)).toBe(0);
  });

  it('round-trips on without moving any other part', () => {
    const sharp = encodeThemeKey('blush', '#F8ECF0', 'glow', 'square', 'editorial', undefined, undefined, undefined, undefined, 'sparkle', 'upper', true);
    const soft = encodeThemeKey('blush', '#F8ECF0', 'glow', 'square', 'editorial', undefined, undefined, undefined, undefined, 'sparkle', 'upper', true, undefined, undefined, true, true);
    expect(parseThemeKey(soft).blurBackground).toBe(true);
    expect(backgroundPhotoBlur(soft)).toBe(BACKGROUND_PHOTO_BLUR_RADIUS);
    // An older build that skips the new part reads the same page.
    expect({ ...parseThemeKey(soft), blurBackground: false }).toEqual(parseThemeKey(sharp));
  });

  it('keeps the photos at the top switched off alongside it', () => {
    const both = encodeThemeKey('app', undefined, undefined, undefined, 'editorial', undefined, undefined, undefined, undefined, undefined, null, false, undefined, undefined, false, true);
    expect(parseThemeKey(both).topPhotos).toBe(false);
    expect(parseThemeKey(both).blurBackground).toBe(true);
  });

  it('leaves the encoding with it off exactly as before', () => {
    expect(encodeThemeKey('app', undefined, undefined, undefined, 'editorial')).toBe('app|#F5F1EC|blend|rounded|editorial');
  });

  it('is drawn blurred everywhere the photo shows', () => {
    for (const file of [
      'features/providers/ProfileStylePreview.tsx',
      'screens/client/ProviderProfileScreen.tsx',
      'web/ProviderWebPage.tsx',
      'screens/provider/ProviderMyProfileScreen.tsx',
      'features/provider-registration/InfoRegPagePreview.tsx',
      'screens/provider/BrandingScreen.tsx',
    ]) {
      expect(read(file)).toMatch(/blurRadius=\{(backgroundPhotoBlur\(|(\w+\.)?blurBackground \? BACKGROUND_PHOTO_BLUR_RADIUS)/);
    }
  });

  it('is saved with the rest of the page', () => {
    expect(read('screens/provider/BrandingScreen.tsx')).toMatch(/pageReveal, topPhotos, blurBackground\);/);
  });
});
