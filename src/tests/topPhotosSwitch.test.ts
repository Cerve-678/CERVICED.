// Branding → Your Photos: photos at the top can be switched off (owner,
// 2026-12-30: "provider should choose ... but default to choosing images").
import { encodeThemeKey, parseThemeKey } from '../constants/providerThemes';
import { getPageStyle, heroPhotoPickLimit } from '../constants/pageStyles';
import { heroPhotosForPage } from '../features/providers/heroPhotos';

const photo = (id: string) => ({ id, image_url: `https://example.com/${id}.jpg`, is_featured: false, hero_order: null, in_portfolio: true });

describe('photos at the top', () => {
  it('are on unless the provider switched them off', () => {
    expect(parseThemeKey(null).topPhotos).toBe(true);
    expect(parseThemeKey(encodeThemeKey('app', undefined, undefined, undefined, 'editorial')).topPhotos).toBe(true);
  });

  it('round-trips off without moving any other part', () => {
    const on = encodeThemeKey('blush', '#F8ECF0', 'glow', 'square', 'editorial', undefined, undefined, undefined, undefined, 'sparkle', 'upper', true);
    const off = encodeThemeKey('blush', '#F8ECF0', 'glow', 'square', 'editorial', undefined, undefined, undefined, undefined, 'sparkle', 'upper', true, undefined, undefined, false);
    const read = parseThemeKey(off);
    expect(read.topPhotos).toBe(false);
    // Everything else reads exactly as it did with the photos on, so an
    // older build that skips the new part shows the same page.
    expect({ ...read, topPhotos: true }).toEqual(parseThemeKey(on));
  });

  it('leaves the encoding with photos on exactly as before', () => {
    expect(encodeThemeKey('app', undefined, undefined, undefined, 'editorial')).toBe('app|#F5F1EC|blend|rounded|editorial');
  });

  it('gives a style that picks photos none to draw, and marks its top', () => {
    const items = [photo('a'), photo('b'), photo('c')];
    const editorial = getPageStyle('editorial', undefined, undefined, false, null, false, false);
    expect(heroPhotoPickLimit(editorial)).toBeGreaterThan(0);
    expect(editorial.topPhotosOff).toBe(true);
    expect(heroPhotosForPage(items, heroPhotoPickLimit(editorial), false)).toEqual([]);
    expect(heroPhotosForPage(items, heroPhotoPickLimit(editorial), true)).toHaveLength(1);
  });

  it('changes nothing on a style with no photos to pick', () => {
    const classic = getPageStyle('classic', undefined, undefined, false, null, false, false);
    expect(heroPhotoPickLimit(classic)).toBe(0);
    expect(classic.topPhotosOff).toBeUndefined();
    expect(heroPhotosForPage([photo('a')], 0, false)).toHaveLength(1);
  });
});
