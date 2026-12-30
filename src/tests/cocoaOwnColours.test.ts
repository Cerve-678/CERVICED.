import * as fs from 'fs';
import * as path from 'path';
import { coloursOnStyleSwitch, getPageStyle, PAGE_STYLES, type StyleColourPick } from '../constants/pageStyles';
import { contrastRatio, isDarkColor } from '../constants/providerThemes';

// Cocoa opens in its own colours when picked (owner, 2026-12-14): a cream
// page and top, a cocoa band glowing caramel. Leaving it untouched puts theirs back.
const theirs: StyleColourPick = {
  themeChoice: 'petal',
  customBackdrop: '#E3C7CF',
  customCard: '#F9E9EE',
  customAccent: '#D98BA6',
  sheetColor: '#F8ECF0',
};
const cocoa = getPageStyle('cocoa');
const classic = getPageStyle('classic');
const spa = getPageStyle('spa');
const glam = getPageStyle('glam');

describe('Cocoa opens in its own colours', () => {
  it('lays on the cream page and caramel glow when Cocoa is picked', () => {
    const { pick, kept } = coloursOnStyleSwitch(classic, cocoa, theirs, null);
    expect(pick).toEqual({ themeChoice: 'custom', customBackdrop: '#F6F1EC', customCard: '#FBF6F1', customAccent: '#3E2B23', sheetColor: '#F6F1EC' });
    expect(kept).toEqual(theirs);
  });

  it('puts their colours back when they leave Cocoa without changing them', () => {
    const into = coloursOnStyleSwitch(classic, cocoa, theirs, null);
    const out = coloursOnStyleSwitch(cocoa, spa, into.pick, into.kept);
    expect(out.pick).toEqual(theirs);
    expect(out.kept).toBeNull();
  });

  it('keeps colours they picked while on Cocoa', () => {
    const into = coloursOnStyleSwitch(classic, cocoa, theirs, null);
    const changed = { ...into.pick, customAccent: '#AA3355' };
    const out = coloursOnStyleSwitch(cocoa, classic, changed, into.kept);
    expect(out.pick).toEqual(changed);
    expect(out.kept).toBeNull();
  });

  it('leaves colours alone between styles without their own', () => {
    expect(coloursOnStyleSwitch(classic, spa, theirs, null)).toEqual({ pick: theirs, kept: null });
  });

  it('keeps their colours when going from one style with its own to another', () => {
    const intoCocoa = coloursOnStyleSwitch(classic, cocoa, theirs, null);
    const intoGlam = coloursOnStyleSwitch(cocoa, glam, intoCocoa.pick, intoCocoa.kept);
    expect(intoGlam.pick).toEqual({ themeChoice: 'custom', customBackdrop: '#FFFFFF', customCard: '#FFFFFF', customAccent: '#F1A7D3', sheetColor: '#FFFFFF' });
    expect(intoGlam.kept).toEqual(theirs);
    expect(coloursOnStyleSwitch(glam, classic, intoGlam.pick, intoGlam.kept).pick).toEqual(theirs);
  });

  // Owner, 2026-12-20: "if custom colour is set the templates shouldn't
  // switch to their own colours".
  it('keeps colours they made themselves when they pick a style with its own', () => {
    const made: StyleColourPick = { themeChoice: 'custom', customBackdrop: '#123456', customCard: '#FAFAFA', customAccent: '#AA3355', sheetColor: '#F5F5F5' };
    expect(coloursOnStyleSwitch(classic, cocoa, made, null)).toEqual({ pick: made, kept: null });
    expect(coloursOnStyleSwitch(cocoa, glam, made, null)).toEqual({ pick: made, kept: null });
  });

  it('keeps colours they changed on a style with its own when they move to another', () => {
    const into = coloursOnStyleSwitch(classic, cocoa, theirs, null);
    const changed = { ...into.pick, customAccent: '#AA3355' };
    expect(coloursOnStyleSwitch(cocoa, glam, changed, into.kept)).toEqual({ pick: changed, kept: null });
  });

  // Owner, 2026-12-20: the styles whose mockups came in their own colours
  // open in them, as Cocoa does.
  it('the styles mocked in their own colours bring them', () => {
    const own = PAGE_STYLES.filter(style => style.ownColours).map(style => style.key).sort();
    expect(own).toEqual([
      'afterDark', 'afterglow', 'arc', 'backdrop', 'bentoBox', 'billboard', 'blur', 'blush', 'brandBoard', 'bulletin', 'cocoa', 'collage',
      'crossover', 'embossed', 'established', 'glam', 'glaze', 'haze', 'linen', 'maison', 'mosaic', 'parlour', 'pinstripe', 'plush',
      'reel', 'salon', 'signpost', 'spotlight', 'statement', 'teahouse', 'tonal', 'tornPaper', 'velvet', 'zebra', 'zine',
    ]);
  });

  it('every own colour set is four full colours, with page words that read on the card and the page', () => {
    for (const style of PAGE_STYLES) {
      const own = style.ownColours;
      if (!own) continue;
      for (const colour of [own.backdrop, own.card, own.accent, own.sheet]) expect(colour).toMatch(/^#[0-9A-F]{6}$/);
      const ink = isDarkColor(own.card) ? '#F2EDEA' : '#26201E';
      expect(contrastRatio(ink, own.card)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(ink, own.sheet)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('Branding lays them on when a style is picked', () => {
    const src = fs.readFileSync(path.join(__dirname, '../screens/provider/BrandingScreen.tsx'), 'utf8');
    expect(src).toContain('coloursOnStyleSwitch(from, to,');
    expect(src).toContain('handleThemeChange(colours.pick)');
  });
});
