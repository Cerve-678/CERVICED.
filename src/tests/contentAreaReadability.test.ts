import { accentOnSheet, contrastRatio, SHEET_OPTIONS, PROVIDER_THEMES } from '../constants/providerThemes';
import { getPageStyle } from '../constants/pageStyles';
import { onAccentInk, readableInk, sectionAccent, sectionGround, isSolidHex, sheetInk, slantOverInk } from '../features/providers/ProfilePageStyle';
import { pressedFace } from '../features/providers/heroes/EmbossedHero';
import { stripeColours } from '../features/providers/heroes/demureOrnaments';
import type { PageStylePalette } from '../features/providers/ProfilePageStyle';

// Owner, 2026-12-02: "ensure texts etc are visible" on the Brown content area
// and an all-white page. These pin the rules the page uses to pick its ink.

const BROWN = SHEET_OPTIONS.find(o => o.key === 'brown')!.color;
const MILK = SHEET_OPTIONS.find(o => o.key === 'milk')!.color;

function palette(over: Partial<PageStylePalette>): PageStylePalette {
  return {
    background: BROWN, text: '#26201E', sub: '#5E5451', border: '#DDD3CF', separator: '#EEE',
    cardBackground: '#FCFBFA', accent: '#4A2C1E', blurTint: 'light', blurIntensity: 0,
    highlightColors: ['#fff', '#fff'], pageStyle: getPageStyle('cover'),
    ...over,
  } as PageStylePalette;
}

describe('content area readability (Brown, Black, Milk)', () => {
  it('inks every content area so its main and quieter text both read', () => {
    for (const { color } of SHEET_OPTIONS) {
      const ink = readableInk(color);
      expect(contrastRatio(ink.text, color)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(ink.sub, color)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the dark red (Wine) content area dark, so its text inks light and reads', () => {
    const wine = SHEET_OPTIONS.find(o => o.key === 'wine')!.color;
    const ink = readableInk(wine);
    expect(contrastRatio(ink.text, wine)).toBeGreaterThanOrEqual(7);
    expect(contrastRatio(ink.sub, wine)).toBeGreaterThanOrEqual(4.5);
    expect(contrastRatio(ink.text, '#FFFFFF')).toBeLessThan(contrastRatio(ink.text, '#000000'));
  });

  it('falls back to the main ink on a mid-tone ground where the quieter one fades', () => {
    const gold = '#9C7633';
    expect(contrastRatio(sheetInk(gold).sub, gold)).toBeLessThan(4.5);
    expect(readableInk(gold).sub).toBe(readableInk(gold).text);
  });

  it('moves the accent until it reads where a section draws it', () => {
    // A dark brown accent on the Brown page: lifted until it reads.
    const onBrown = sectionAccent(palette({}));
    expect(contrastRatio(onBrown, BROWN)).toBeGreaterThanOrEqual(3);
    // A pale gold accent on Milk: deepened until it reads.
    const onMilk = sectionAccent(palette({ background: MILK, accent: '#D9C08A' }));
    expect(contrastRatio(onMilk, MILK)).toBeGreaterThanOrEqual(3);
  });

  it('reads a section on a solid card against the card, not the page', () => {
    const framed = palette({ pageStyle: getPageStyle('classic'), cardBackground: '#FFFFFF' });
    expect(sectionGround(framed)).toBe('#FFFFFF');
    // A see-through card stands in as whatever its ink reads on.
    expect(sectionGround(palette({ pageStyle: getPageStyle('classic'), cardBackground: 'rgba(255,255,255,0.4)' }))).toBe('#FFFFFF');
  });

  it('tints the Stripes and Riviera strips toward a dark page, so its light ink still reads', () => {
    const accent = '#AF9197';
    const onBrown = stripeColours(accent, BROWN);
    expect(contrastRatio(sheetInk(BROWN).text, onBrown.soft)).toBeGreaterThanOrEqual(4.5);
    // On a pale page they're tinted toward white, as before.
    expect(stripeColours(accent, MILK)).toEqual(stripeColours(accent));
  });

  it('only treats solid #RRGGBB colours as solid', () => {
    expect(isSolidHex('#2B1A11')).toBe(true);
    expect(isSolidHex('rgba(0,0,0,0.5)')).toBe(false);
    expect(isSolidHex('transparent')).toBe(false);
    expect(isSolidHex(undefined)).toBe(false);
  });

  // Pale and mid accents a provider might pick: a pale gold, the app's dusty
  // rose, and a dark brown and gold.
  const ACCENTS = ['#E3CB8F', '#AF9197', '#4A2C1E', '#9C7633', '#2B1A11'];

  it('gives pressed letters a face that reads at 3:1 on every content area and accent', () => {
    // Embossed's section titles, on the page or an accent. (Studio's name
    // keeps its own colour and takes a shadow instead: owner, 2026-12-02.)
    for (const paper of [...SHEET_OPTIONS.map(o => o.color), ...ACCENTS]) {
      expect(contrastRatio(pressedFace(paper), paper)).toBeGreaterThanOrEqual(3);
    }
    // Still tone on tone: no further from the paper than it needs to be.
    expect(contrastRatio(pressedFace(MILK), MILK)).toBeLessThan(3.4);
    expect(contrastRatio(pressedFace(BROWN), BROWN)).toBeLessThan(3.4);
  });

  it('moves Lounge\'s panel off the page colour so the cut-out name reads at 3:1', () => {
    for (const { color: sheet } of SHEET_OPTIONS) {
      for (const accent of ACCENTS) {
        expect(contrastRatio(sheet, accentOnSheet(accent, sheet, 3))).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('keeps Storefront\'s quiet overline at 3:1 on every content area', () => {
    for (const { color: sheet } of SHEET_OPTIONS) {
      const over = slantOverInk(sheetInk(sheet).text, sheet);
      expect(contrastRatio(over, sheet)).toBeGreaterThanOrEqual(3);
    }
    // With no solid page under it, it stays the ink at half strength.
    expect(slantOverInk('#26201E', null)).toBe('rgba(38,32,30,0.5)');
  });

  it('draws the logo\'s fallback initials in an ink that reads on a pale accent', () => {
    for (const accent of [...ACCENTS, ...PROVIDER_THEMES.map(t => t.tokens.accent)]) {
      expect(contrastRatio(onAccentInk(accent).text, accent)).toBeGreaterThanOrEqual(3);
    }
  });

  it('reads today\'s day and chat names at 4.5:1, as body text', () => {
    for (const { color: sheet } of SHEET_OPTIONS) {
      for (const accent of ACCENTS) {
        const p = palette({ background: sheet, accent, pageStyle: getPageStyle('custom') });
        expect(contrastRatio(sectionAccent(p, 4.5), sectionGround(p))).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});
