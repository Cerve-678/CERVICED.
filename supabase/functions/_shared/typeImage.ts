// supabase/functions/_shared/typeImage.ts
// Lays a line of display text out in Bakbak One and returns it as an SVG of
// glyph outlines, for the email-type edge function to turn into a PNG.
//
// Why pictures of words at all: Gmail, which most of our clients read mail in,
// never loads a custom font, so Bakbak in an email has to be an image
// (user decision 2026-12-02). Codes and addresses stay real text so they can be
// copied; this is for the wordmark, headlines and big amounts.
//
// Pure, so it can be tested: the font is passed in (opentype.js's Font fits
// TypeFont), and nothing here touches the network.

export interface TypeGlyph {
  index: number;
  advanceWidth?: number;
  getPath(x: number, y: number, fontSize: number): { toPathData(decimals?: number): string };
}

export interface TypeFont {
  unitsPerEm: number;
  ascender: number;
  descender: number;
  charToGlyph(char: string): TypeGlyph;
  getKerningValue(left: TypeGlyph, right: TypeGlyph): number;
}

export interface TypeRequest {
  /** Shown in capitals, as the app's display type always is. */
  text: string;
  /** CSS pixels, as it would be set in the email. */
  size: number;
  /** The box width in CSS pixels; lines wrap inside it, centred. */
  width: number;
  /** CSS pixels between letters. */
  letterSpacing: number;
  /** White is the dark-mode copy (`k=w`); anything else in `k` is refused. */
  ink: 'black' | 'white';
}

/** Every character the email-type font file carries (Latin, £, €, curly quotes). */
export const TYPE_CHARSET = /^[ -~ -ÿ–—‘-”…€]+$/;
export const TYPE_MAX_LENGTH = 90;

const clamp = (n: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, n));

/** The only sizes, widths and spacings the emails use. */
const SIZES = new Set([22, 27, 40, 46]);
const WIDTHS = new Set([200, 340]);
const SPACINGS = new Set([0.4, 1.6, 6]);
const KNOWN_PARAMS = new Set(['t', 's', 'w', 'ls', 'k', 'v', 'sig']);

/**
 * Reads and checks the query: anything else is refused, not fixed. Only the
 * exact numbers the emails use and no extra params, so the same picture has
 * one link and the cache works (security review, 2026-12-02).
 */
export function parseTypeRequest(params: URLSearchParams): TypeRequest | null {
  // Each param once: a repeat would be ignored by get(), letting one signed
  // picture be fetched under endless links (security review, 2026-12-04).
  for (const key of params.keys()) if (!KNOWN_PARAMS.has(key) || params.getAll(key).length > 1) return null;
  const text = (params.get('t') ?? '').replace(/\s+/g, ' ').trim().toUpperCase();
  const size = Number(params.get('s'));
  const width = Number(params.get('w'));
  const letterSpacing = Number(params.get('ls') ?? '0');
  if (!text || text.length > TYPE_MAX_LENGTH || !TYPE_CHARSET.test(text)) return null;
  if (!SIZES.has(size) || !WIDTHS.has(width) || !SPACINGS.has(letterSpacing)) return null;
  if (!/^\d+(\.\d)?$/.test(params.get('s') ?? '') || !/^\d+$/.test(params.get('w') ?? '') || !/^\d+(\.\d)?$/.test(params.get('ls') ?? '')) return null;
  const k = params.get('k');
  if (k !== null && k !== 'w') return null;
  return { text, size, width, letterSpacing, ink: k === 'w' ? 'white' : 'black' };
}

interface Placed { glyph: TypeGlyph; x: number }

/** One line's glyphs and pixel width at a given size. */
function measure(font: TypeFont, line: string, size: number, spacing: number): { placed: Placed[]; width: number } {
  const unit = size / font.unitsPerEm;
  const placed: Placed[] = [];
  let x = 0;
  let prev: TypeGlyph | null = null;
  for (const char of line) {
    const glyph = font.charToGlyph(char);
    if (prev) x += font.getKerningValue(prev, glyph) * unit;
    placed.push({ glyph, x });
    x += (glyph.advanceWidth ?? 0) * unit + spacing;
    prev = glyph;
  }
  return { placed, width: Math.max(0, x - spacing) };
}

/** Greedy word wrap at the box width. */
function wrap(font: TypeFont, words: string[], size: number, spacing: number, width: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && measure(font, next, size, spacing).width > width) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

/**
 * The SVG, drawn at `scale` times the CSS size: 3, for iPhone screens.
 * Null when the font has no glyph for a character (index 0), so the caller can
 * refuse rather than draw an empty box.
 *
 * A word too long for the box shrinks the whole block to fit (down to 60%),
 * rather than running off the edge of the email.
 */
export function layoutTypeSvg(font: TypeFont, req: TypeRequest, ink = '#161616', scale = 3): { svg: string; width: number; height: number } | null {
  for (const char of req.text) {
    if (char !== ' ' && font.charToGlyph(char).index === 0) return null;
  }
  const words = req.text.split(' ');
  let size = req.size;
  let spacing = req.letterSpacing;
  let lines = wrap(font, words, size, spacing, req.width);
  const widest = () => Math.max(...lines.map((l) => measure(font, l, size, spacing).width));
  if (widest() > req.width) {
    const k = clamp(req.width / widest(), 0.6, 1);
    size *= k;
    spacing *= k;
    lines = wrap(font, words, size, spacing, req.width);
  }

  const ascent = (font.ascender / font.unitsPerEm) * size;
  const descent = (-font.descender / font.unitsPerEm) * size;
  const lineHeight = size * 1.08;
  const height = Math.ceil(ascent + descent + lineHeight * (lines.length - 1));

  const paths = lines
    .map((line, i) => {
      const { placed, width } = measure(font, line, size, spacing);
      const left = (req.width - width) / 2;
      const baseline = ascent + lineHeight * i;
      return placed
        .map((p) => p.glyph.getPath((left + p.x) * scale, baseline * scale, size * scale).toPathData(1))
        .filter(Boolean)
        .join('');
    })
    .join('');

  const w = req.width * scale;
  const h = height * scale;
  return {
    svg: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="${paths}" fill="${ink}"/></svg>`,
    width: w,
    height: h,
  };
}
