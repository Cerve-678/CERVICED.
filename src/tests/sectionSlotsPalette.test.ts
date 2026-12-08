import { PAGE_STYLES, getPageStyle, type PageSectionKey, type PageStyle } from '../constants/pageStyles';
import { LATTE_POUR } from '../features/providers/heroes/LatteHero';
import {
  pourPalette,
  sectionBand,
  showsDividerAbove,
  slotOf,
  type PageStylePalette,
} from '../features/providers/ProfilePageStyle';
import { BLOCK_SECTIONS, resolveBlockOrder, sectionSlots } from '../features/providers/page/sectionOrder';

const ACCENT = '#8A5A44';
const SHEET = '#F4ECE4';

function paletteFor(style: PageStyle, slots?: Partial<Record<PageSectionKey, PageSectionKey>>): PageStylePalette {
  return {
    text: '#222222', sub: '#555555', border: '#DDDDDD', separator: '#EEEEEE',
    background: SHEET, cardBackground: '#FFFFFF', accent: ACCENT,
    blurTint: 'light', blurIntensity: 20, highlightColors: ['#FFFFFF', '#FFFFFF'],
    pageStyle: style,
    ...(slots ? { sectionSlots: slots } : {}),
  };
}

const latte = getPageStyle('latte');
const torn = getPageStyle('tornPaper');
const ALL_SECTIONS = Object.keys(LATTE_POUR) as PageSectionKey[];

describe('colour by place', () => {
  it('leaves every band as it is when the order is the style\'s own', () => {
    for (const style of [latte, torn]) {
      const palette = paletteFor(style);
      for (const key of ALL_SECTIONS) {
        expect(pourPalette(palette, key).background).toBe(sectionBand(style, ACCENT, SHEET, key));
      }
    }
  });

  it('still gets darker down Latte\'s page with Photos dragged to the top', () => {
    const order = resolveBlockOrder(['photos'], latte);
    const palette = paletteFor(latte, sectionSlots(order, latte, false));
    const shades = order.flatMap(block => BLOCK_SECTIONS[block]).map(section => LATTE_POUR[slotOf(palette, section)]);
    for (let i = 1; i < shades.length; i += 1) expect(shades[i]!).toBeGreaterThanOrEqual(shades[i - 1]!);
    expect(pourPalette(palette, 'portfolio').background).toBe(sectionBand(latte, ACCENT, SHEET, 'about'));
  });
});

describe('the divider above a section', () => {
  const plainDivider = PAGE_STYLES.find(s => s.divider && !s.portfolioFirst)!;
  const workFirstDivider = PAGE_STYLES.find(s => s.divider && s.portfolioFirst)!;

  it('follows the section that opens the page once Photos is moved first', () => {
    const palette = paletteFor(plainDivider, sectionSlots(resolveBlockOrder(['photos'], plainDivider), plainDivider, false));
    expect(showsDividerAbove(palette, 'portfolio')).toBe(false);
    expect(showsDividerAbove(palette, 'about')).toBe(true);
  });

  it('is as today with no order saved', () => {
    expect(showsDividerAbove(paletteFor(plainDivider), 'about')).toBe(false);
    expect(showsDividerAbove(paletteFor(plainDivider), 'portfolio')).toBe(true);
    expect(showsDividerAbove(paletteFor(workFirstDivider), 'about')).toBe(true);
    expect(showsDividerAbove(paletteFor(workFirstDivider), 'portfolio')).toBe(false);
  });
});
