import {
  DEFAULT_PAGE_INTRO,
  DEFAULT_PAGE_REVEAL,
  flipThroughPhotos,
  introWord,
  isPageIntro,
  isPageReveal,
} from '../constants/pageMotion';
import { encodeThemeKey, parseThemeKey } from '../constants/providerThemes';
import { DEFAULT_CUSTOM_CHOICES } from '../constants/customPageStyle';

describe('introWord', () => {
  it('keeps a short name whole', () => {
    expect(introWord('Glow')).toBe('Glow');
    expect(introWord('  Lash Co ')).toBe('Lash Co');
  });

  it('takes the longest word that says who they are, not what they do', () => {
    expect(introWord('Studio Nour')).toBe('Nour');
    expect(introWord('Lashes by Kemi')).toBe('Kemi');
    expect(introWord('The Beauty Room Marylebone')).toBe('Marylebone');
  });

  it('falls back to the longest word when every word is a trade word', () => {
    expect(introWord('Lashes & Brows Studio')).toBe('Lashes');
  });

  it('gives nothing for an empty name', () => {
    expect(introWord('   ')).toBe('');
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

describe('intro and reveal in profile_theme', () => {
  const withMotion = (intro: Parameters<typeof encodeThemeKey>[13], reveal: Parameters<typeof encodeThemeKey>[14], tabs = false) =>
    encodeThemeKey('app', undefined, undefined, undefined, 'arch', undefined, DEFAULT_CUSTOM_CHOICES, '', false, undefined, null, false, tabs, intro, reveal);

  it('writes nothing extra while both are off', () => {
    expect(withMotion(DEFAULT_PAGE_INTRO, DEFAULT_PAGE_REVEAL)).toBe(encodeThemeKey('app', undefined, undefined, undefined, 'arch'));
  });

  it('is the twelfth and thirteenth parts, after the tabs, so an older build reads the rest as before', () => {
    const key = withMotion('marquee', 'unfold');
    const parts = key.split('|');
    expect(parts).toHaveLength(13);
    expect(parts[10]).toBe('');
    expect(parts[11]).toBe('marquee');
    expect(parts[12]).toBe('unfold');
    expect(parseThemeKey(key)).toEqual(expect.objectContaining({ pageStyle: 'arch', selfies: false, nameCase: null, pageTabs: false, intro: 'marquee', reveal: 'unfold' }));
  });

  it('keeps the Work and Services tabs in their own part beside them', () => {
    const key = withMotion('nameWindow', 'rise', true);
    expect(key.split('|')[10]).toBe('tabs');
    expect(parseThemeKey(key)).toEqual(expect.objectContaining({ pageTabs: true, intro: 'nameWindow', reveal: 'rise' }));
    expect(parseThemeKey(withMotion(DEFAULT_PAGE_INTRO, DEFAULT_PAGE_REVEAL, true))).toEqual(expect.objectContaining({ pageTabs: true, intro: 'none', reveal: 'still' }));
  });

  it('round-trips each part on its own', () => {
    expect(parseThemeKey(withMotion('flipThrough', DEFAULT_PAGE_REVEAL))).toEqual(expect.objectContaining({ intro: 'flipThrough', reveal: 'still' }));
    expect(parseThemeKey(withMotion(DEFAULT_PAGE_INTRO, 'rise'))).toEqual(expect.objectContaining({ intro: 'none', reveal: 'rise' }));
  });

  it('keeps the sign-off and lettering beside them', () => {
    const key = encodeThemeKey('app', undefined, undefined, undefined, 'typeset', undefined, DEFAULT_CUSTOM_CHOICES, '', true, 'lava', 'lower', true, false, 'nameWindow', 'rise');
    expect(parseThemeKey(key)).toEqual(expect.objectContaining({ styleExtra: true, motion: 'lava', nameCase: 'lower', selfies: true, intro: 'nameWindow', reveal: 'rise' }));
  });

  it('still finds them if a later part is slotted in ahead of them', () => {
    expect(parseThemeKey('app|#FFFFFF|blend|rounded|classic|melt||none|||tabs|later|marquee|unfold')).toEqual(expect.objectContaining({ pageTabs: true, intro: 'marquee', reveal: 'unfold' }));
  });

  it('reads an unknown value as off', () => {
    expect(parseThemeKey('app|#FFFFFF|blend|rounded|classic|melt||none|||sparkle|wobble')).toEqual(expect.objectContaining({ intro: 'none', reveal: 'still' }));
    expect(isPageIntro('sparkle')).toBe(false);
    expect(isPageReveal('rise')).toBe(true);
  });
});
