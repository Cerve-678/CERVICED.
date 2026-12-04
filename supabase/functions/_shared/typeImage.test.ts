import { layoutTypeSvg, parseTypeRequest, type TypeFont, type TypeGlyph } from './typeImage.ts';
import { TYPE_LINK_VERSION, typeLinkPayload } from './typeSignature.ts';

// A stand-in font: every glyph 500 units wide on a 1000-unit em, no kerning,
// and no glyph for "~" (index 0), like a real font missing a character.
const glyph = (char: string): TypeGlyph => ({
  index: char === '~' ? 0 : char.charCodeAt(0),
  advanceWidth: 500,
  getPath: (x: number, y: number) => ({ toPathData: () => `M${x} ${y}h1` }),
});
const font: TypeFont = {
  unitsPerEm: 1000,
  ascender: 800,
  descender: -200,
  charToGlyph: glyph,
  getKerningValue: () => 0,
};

const q = (o: Record<string, string>) => new URLSearchParams(o);

describe('parseTypeRequest', () => {
  it('reads the text in capitals', () => {
    expect(parseTypeRequest(q({ t: 'See you  Wednesday', s: '27', w: '340', ls: '0.4' }))).toEqual({
      text: 'SEE YOU WEDNESDAY', size: 27, width: 340, letterSpacing: 0.4, ink: 'black',
    });
  });

  it('refuses text the font cannot draw, or sizes out of range', () => {
    expect(parseTypeRequest(q({ t: 'hello 👋', s: '27', w: '340' }))).toBeNull();
    expect(parseTypeRequest(q({ t: 'x'.repeat(91), s: '27', w: '340' }))).toBeNull();
    expect(parseTypeRequest(q({ t: 'Hi', s: '200', w: '340' }))).toBeNull();
    expect(parseTypeRequest(q({ t: 'Hi', s: '27', w: '9999' }))).toBeNull();
    expect(parseTypeRequest(q({ t: '', s: '27', w: '340', ls: '0.4' }))).toBeNull();
  });

  it('only takes the exact numbers the emails use, and no extra params', () => {
    // Otherwise s=27.0001 and friends make endless links for one picture.
    expect(parseTypeRequest(q({ t: 'Hi', s: '27.0001', w: '340', ls: '0.4' }))).toBeNull();
    expect(parseTypeRequest(q({ t: 'Hi', s: '2.7e1', w: '340', ls: '0.4' }))).toBeNull();
    expect(parseTypeRequest(q({ t: 'Hi', s: '27', w: '341', ls: '0.4' }))).toBeNull();
    expect(parseTypeRequest(q({ t: 'Hi', s: '27', w: '340', ls: '0.4', x: '1' }))).toBeNull();
  });
});

describe('parseTypeRequest ink', () => {
  it('draws black by default and white only for k=w', () => {
    expect(parseTypeRequest(q({ t: 'Hi', s: '27', w: '340', ls: '0.4' }))?.ink).toBe('black');
    expect(parseTypeRequest(q({ t: 'Hi', s: '27', w: '340', ls: '0.4', k: 'w' }))?.ink).toBe('white');
    expect(parseTypeRequest(q({ t: 'Hi', s: '27', w: '340', ls: '0.4', k: 'red' }))).toBeNull();
    expect(parseTypeRequest(q({ t: 'Hi', s: '27', w: '340', ls: '0.4', k: '' }))).toBeNull();
    expect(parseTypeRequest(new URLSearchParams('t=Hi&s=27&w=340&ls=0.4&k=w&k=w'))).toBeNull();
    expect(parseTypeRequest(new URLSearchParams('t=Hi&s=27&w=340&ls=0.4&t=Other'))).toBeNull();
  });

  it('keeps black links exactly as already sent, and signs white ones apart', () => {
    expect(typeLinkPayload('HI', 27, 340, 0.4)).toBe(`t=HI&s=27&w=340&ls=0.4&v=${TYPE_LINK_VERSION}`);
    expect(typeLinkPayload('HI', 27, 340, 0.4, 'white')).toBe(`t=HI&s=27&w=340&ls=0.4&k=w&v=${TYPE_LINK_VERSION}`);
  });
});

describe('layoutTypeSvg', () => {
  it('wraps onto more lines when the words do not fit, centred in the box', () => {
    // 10px glyphs at size 20: "AAAA BBBB" is 90px, so a 60px box needs two lines.
    const one = layoutTypeSvg(font, { text: 'AAAA', size: 20, width: 60, letterSpacing: 0 }, '#000', 1)!;
    const two = layoutTypeSvg(font, { text: 'AAAA BBBB', size: 20, width: 60, letterSpacing: 0 }, '#000', 1)!;
    expect(two.height).toBeGreaterThan(one.height);
    expect(one.width).toBe(60);
    // 40px of text in a 60px box starts 10px in.
    expect(one.svg).toContain('M10 16h1');
  });

  it('shrinks one long word to fit instead of running off the edge', () => {
    const svg = layoutTypeSvg(font, { text: 'AAAAAAAAAA', size: 20, width: 60, letterSpacing: 0 }, '#000', 1)!.svg;
    expect(svg).toContain('M0 ');
  });

  it('draws at three times the size by default, for sharp iPhone screens', () => {
    expect(layoutTypeSvg(font, { text: 'A', size: 20, width: 60, letterSpacing: 0 })!.width).toBe(180);
  });

  it('refuses a character the font has no glyph for', () => {
    expect(layoutTypeSvg(font, { text: 'A~B', size: 20, width: 60, letterSpacing: 0 })).toBeNull();
  });
});
