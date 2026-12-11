import {
  DEFAULT_PAGE_INTRO,
  DEFAULT_PAGE_REVEAL,
  flipThroughPhotos,
  introLines,
  nameWindowScreen,
  isPageIntro,
  isPageReveal,
  PAGE_INTROS,
  PAGE_REVEALS,
} from '../constants/pageMotion';
import { encodeThemeKey, parseThemeKey } from '../constants/providerThemes';
import { DEFAULT_CUSTOM_CHOICES } from '../constants/customPageStyle';
import { getPageStyle } from '../constants/pageStyles';

describe('introLines', () => {
  it('keeps a short name whole on one line', () => {
    expect(introLines('Glow')).toEqual(['Glow']);
    expect(introLines('  Lash Co ')).toEqual(['Lash Co']);
    expect(introLines('Studio Nour')).toEqual(['Studio Nour']);
  });

  it('never drops a word: a longer name goes onto even lines', () => {
    expect(introLines('Lashes by Kemi')).toEqual(['Lashes', 'by Kemi']);
    expect(introLines('Lashes & Brows Studio')).toEqual(['Lashes &', 'Brows Studio']);
    expect(introLines('The Beauty Room Marylebone')).toEqual(['The Beauty', 'Room', 'Marylebone']);
  });

  it('keeps every word, in order, however long the name', () => {
    const name = 'The House of Lashes and Brows by Amara Okafor';
    const lines = introLines(name);
    expect(lines.length).toBe(3);
    expect(lines.join(' ')).toBe(name);
  });

  it('keeps a single long word whole', () => {
    expect(introLines('Marylebonebeauty')).toEqual(['Marylebonebeauty']);
  });

  it('gives nothing for an empty name', () => {
    expect(introLines('   ')).toEqual([]);
  });
});

describe('flipThroughPhotos', () => {
  it('needs at least three photos', () => {
    expect(flipThroughPhotos(['a', 'b'])).toBeNull();
    expect(flipThroughPhotos(['a', null, 'b', undefined, ''])).toBeNull();
    expect(flipThroughPhotos(['a', 'b', 'c'])).toEqual(['a', 'b', 'c']);
  });

  it('deals at most seven, in the portfolio order', () => {
    expect(flipThroughPhotos(['1', '2', '3', '4', '5', '6', '7', '8', '9'])).toEqual(['1', '2', '3', '4', '5', '6', '7']);
  });
});

describe('nameWindowScreen', () => {
  it('keeps the content area colour where their top shows through the letters', () => {
    expect(nameWindowScreen('#FBF6EC', '#26201E', false)).toBe('#FBF6EC');
  });

  // Owner, 2026-12-11: on a Typeset page the name was cut out of the page's
  // own colour, so nothing showed through the letters.
  it('uses the page ink on a page with no content area', () => {
    expect(getPageStyle('typeset').barePage).toBe(true);
    expect(nameWindowScreen('#FBF6EC', '#26201E', true)).toBe('#26201E');
  });
});

describe('intro and reveal in profile_theme', () => {
  const withMotion = (intro: Parameters<typeof encodeThemeKey>[12], reveal: Parameters<typeof encodeThemeKey>[13]) =>
    encodeThemeKey('app', undefined, undefined, undefined, 'arch', undefined, DEFAULT_CUSTOM_CHOICES, '', false, undefined, null, false, intro, reveal);

  it('writes nothing extra while both are off', () => {
    expect(withMotion(DEFAULT_PAGE_INTRO, DEFAULT_PAGE_REVEAL)).toBe(encodeThemeKey('app', undefined, undefined, undefined, 'arch'));
  });

  it('is the eleventh and twelfth parts, so an older build reads the rest as before', () => {
    const key = withMotion('marquee', 'unfold');
    const parts = key.split('|');
    expect(parts).toHaveLength(12);
    expect(parts[10]).toBe('marquee');
    expect(parts[11]).toBe('unfold');
    expect(parseThemeKey(key)).toEqual(expect.objectContaining({ pageStyle: 'arch', selfies: false, nameCase: null, intro: 'marquee', reveal: 'unfold' }));
  });

  it('round-trips each part on its own', () => {
    expect(parseThemeKey(withMotion('flipThrough', DEFAULT_PAGE_REVEAL))).toEqual(expect.objectContaining({ intro: 'flipThrough', reveal: 'still' }));
    expect(parseThemeKey(withMotion(DEFAULT_PAGE_INTRO, 'rise'))).toEqual(expect.objectContaining({ intro: 'none', reveal: 'rise' }));
  });

  it('saves and reads back Soft focus and Sharpen', () => {
    expect(isPageIntro('softFocus')).toBe(true);
    expect(isPageReveal('sharpen')).toBe(true);
    expect(parseThemeKey(withMotion('softFocus', 'sharpen'))).toEqual(expect.objectContaining({ intro: 'softFocus', reveal: 'sharpen' }));
  });

  it('saves and reads back Open from the line', () => {
    expect(isPageIntro('openFromLine')).toBe(true);
    const key = withMotion('openFromLine', 'unfold');
    expect(key.split('|')[10]).toBe('openFromLine');
    expect(parseThemeKey(key)).toEqual(expect.objectContaining({ intro: 'openFromLine', reveal: 'unfold' }));
  });

  it('saves and reads back Dealt in and Iris', () => {
    expect(isPageReveal('dealtIn')).toBe(true);
    expect(isPageReveal('iris')).toBe(true);
    const dealt = withMotion('flipThrough', 'dealtIn');
    expect(dealt.split('|')[11]).toBe('dealtIn');
    expect(parseThemeKey(dealt)).toEqual(expect.objectContaining({ intro: 'flipThrough', reveal: 'dealtIn' }));
    expect(parseThemeKey(withMotion(DEFAULT_PAGE_INTRO, 'iris'))).toEqual(expect.objectContaining({ intro: 'none', reveal: 'iris' }));
  });

  it('never gives a reveal the same name as an intro, since both are read from the same parts', () => {
    for (const reveal of PAGE_REVEALS) expect(isPageIntro(reveal)).toBe(false);
    for (const intro of PAGE_INTROS) expect(isPageReveal(intro)).toBe(false);
  });

  it('keeps the sign-off and lettering beside them', () => {
    const key = encodeThemeKey('app', undefined, undefined, undefined, 'typeset', undefined, DEFAULT_CUSTOM_CHOICES, '', true, 'lava', 'lower', true, 'nameWindow', 'rise');
    expect(parseThemeKey(key)).toEqual(expect.objectContaining({ styleExtra: true, motion: 'lava', nameCase: 'lower', selfies: true, intro: 'nameWindow', reveal: 'rise' }));
  });

  it('still finds them if another part is slotted in after the tenth', () => {
    expect(parseThemeKey('app|#FFFFFF|blend|rounded|classic|melt||none|||tabs|marquee|unfold')).toEqual(expect.objectContaining({ intro: 'marquee', reveal: 'unfold' }));
  });

  it('reads an unknown value as off', () => {
    expect(parseThemeKey('app|#FFFFFF|blend|rounded|classic|melt||none|||sparkle|wobble')).toEqual(expect.objectContaining({ intro: 'none', reveal: 'still' }));
    expect(isPageIntro('sparkle')).toBe(false);
    expect(isPageReveal('rise')).toBe(true);
  });
});
