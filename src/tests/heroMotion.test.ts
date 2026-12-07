// Pins the moving backgrounds added to Branding & Style on 2026-12-06: the
// choice survives a save on every kind of page style, an older build that
// doesn't know about it reads every other part exactly as before, and the
// butterfly's flight and the seeded positions behave.
import { DEFAULT_CUSTOM_CHOICES } from '../constants/customPageStyle';
import {
  HERO_MOTIONS,
  LINK_ONLY_HERO_MOTIONS,
  SHEET_BG,
  encodeThemeKey,
  parseThemeKey,
} from '../constants/providerThemes';
import { flightProgress, seededRandoms } from '../features/providers/ProfileHeroMotion';

const withoutMotion = (key: string) => key.split('|').slice(0, 7).join('|');

describe('moving background in profile_theme', () => {
  it('offers still plus the six the owner picked, in order', () => {
    expect(HERO_MOTIONS.map(m => m.key)).toEqual(['none', 'lava', 'bokeh', 'bubbles', 'butterfly', 'sparkle', 'flow']);
  });

  it('leaves the stored value exactly as it was when the background is still', () => {
    expect(encodeThemeKey('clay', SHEET_BG)).toBe('clay');
    expect(encodeThemeKey('clay', '#F8ECF0', 'glow', 'square', 'arch', 'melt', DEFAULT_CUSTOM_CHOICES, '', false, 'none'))
      .toBe(encodeThemeKey('clay', '#F8ECF0', 'glow', 'square', 'arch'));
  });

  it('round-trips each motion on a plain page', () => {
    for (const { key } of HERO_MOTIONS) {
      expect(parseThemeKey(encodeThemeKey('garnet', '#F7E1E6', 'bloom', 'rounded', 'classic', 'melt', DEFAULT_CUSTOM_CHOICES, '', false, key)).motion).toBe(key);
    }
  });

  it('keeps Monogram letters, Typeset script titles and Custom picks beside it', () => {
    const mono = parseThemeKey(encodeThemeKey('garnet', SHEET_BG, 'blend', 'rounded', 'monogram', 'melt', DEFAULT_CUSTOM_CHOICES, 'AB', false, 'lava'));
    expect(mono.monogram).toBe('AB');
    expect(mono.motion).toBe('lava');

    const typeset = parseThemeKey(encodeThemeKey('garnet', SHEET_BG, 'blend', 'rounded', 'typeset', 'melt', DEFAULT_CUSTOM_CHOICES, '', true, 'sparkle'));
    expect(typeset.scriptTitles).toBe(true);
    expect(typeset.motion).toBe('sparkle');

    const custom = parseThemeKey(encodeThemeKey('garnet', SHEET_BG, 'blend', 'rounded', 'custom', 'melt', DEFAULT_CUSTOM_CHOICES, '', false, 'flow'));
    expect(custom.custom).toEqual(DEFAULT_CUSTOM_CHOICES);
    expect(custom.motion).toBe('flow');
  });

  it('reads the same as before in a build that only knows the first seven parts', () => {
    const cases: Parameters<typeof encodeThemeKey>[] = [
      ['garnet', '#F7E1E6', 'bloom', 'square', 'classic', 'melt', DEFAULT_CUSTOM_CHOICES, '', false, 'bubbles'],
      ['garnet', SHEET_BG, 'blend', 'rounded', 'monogram', 'melt', DEFAULT_CUSTOM_CHOICES, 'AB', false, 'butterfly'],
      ['garnet', SHEET_BG, 'sheen', 'rounded', 'typeset', 'melt', DEFAULT_CUSTOM_CHOICES, '', true, 'bokeh'],
    ];
    for (const args of cases) {
      const key = encodeThemeKey(...args);
      const still = encodeThemeKey(...(args.slice(0, 9) as Parameters<typeof encodeThemeKey>));
      const { motion: _moving, ...rest } = parseThemeKey(withoutMotion(key));
      const { motion: _still, ...expected } = parseThemeKey(still);
      expect(rest).toEqual(expected);
    }
  });

  it('ignores a motion it does not know', () => {
    expect(parseThemeKey('garnet|#F7E1E6|blend|rounded|classic|melt||confetti').motion).toBe('none');
  });

  it('stays still on a link-only page', () => {
    expect(LINK_ONLY_HERO_MOTIONS).toEqual(['none']);
  });
});

describe('the butterfly and the scattered shapes', () => {
  it('flies in, rests near the name, then flies off', () => {
    expect(flightProgress(0)).toBe(0);
    expect(flightProgress(0.5)).toBe(0.5);
    expect(flightProgress(0.47)).toBe(0.5);
    expect(flightProgress(1)).toBeCloseTo(1);
    let last = -1;
    for (let u = 0; u <= 1; u += 0.01) {
      const s = flightProgress(u);
      expect(s).toBeGreaterThanOrEqual(last);
      last = s;
    }
  });

  it('puts the bubbles and stars in the same places every time', () => {
    expect(seededRandoms(5, 11)).toEqual(seededRandoms(5, 11));
    expect(seededRandoms(5, 11)).not.toEqual(seededRandoms(5, 23));
    for (const n of seededRandoms(50, 7)) {
      expect(n).toBeGreaterThan(0);
      expect(n).toBeLessThan(1);
    }
  });
});
