/**
 * Branding → Get ideas: colours worked out from a template's own, so each
 * template's looks stay in its family rather than borrowing a set every
 * template shares (owner, 2026-12-31: "everything should be different, very
 * personal to the strengths of the templates").
 */
import type { StyleColours } from '../../../constants/pageStyles';

interface Hsl { h: number; s: number; l: number }

function clamp(v: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, v));
}

export function hexToHsl(hex: string): Hsl {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16);
  const r = ((n >> 16) & 255) / 255;
  const g = ((n >> 8) & 255) / 255;
  const b = (n & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return { h: 0, s: 0, l };
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h: number;
  if (max === r) h = ((g - b) / d + (g < b ? 6 : 0)) * 60;
  else if (max === g) h = ((b - r) / d + 2) * 60;
  else h = ((r - g) / d + 4) * 60;
  return { h, s, l };
}

export function hslToHex({ h, s, l }: Hsl): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = clamp(s, 0, 1);
  const lig = clamp(l, 0, 1);
  const c = (1 - Math.abs(2 * lig - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = lig - c / 2;
  const [r, g, b] =
    hue < 60 ? [c, x, 0] : hue < 120 ? [x, c, 0] : hue < 180 ? [0, c, x]
      : hue < 240 ? [0, x, c] : hue < 300 ? [x, 0, c] : [c, 0, x];
  const to = (v: number) => Math.round((v + m) * 255).toString(16).padStart(2, '0');
  return `#${to(r)}${to(g)}${to(b)}`.toUpperCase();
}

/** The hue a set leans to: its accent's, unless the accent is grey. */
function leadHue(c: StyleColours): Hsl {
  const accent = hexToHsl(c.accent);
  return accent.s >= 0.12 ? accent : hexToHsl(c.backdrop);
}

/** The same family at night: a deep backdrop in the set's own hue. */
export function nightOf(c: StyleColours): StyleColours {
  const { h, s } = leadHue(c);
  return {
    backdrop: hslToHex({ h, s: clamp(s * 0.7, 0.18, 0.5), l: 0.14 }),
    card: hslToHex({ h, s: 0.25, l: 0.97 }),
    accent: hslToHex({ h, s: clamp(s, 0.35, 0.7), l: 0.5 }),
    sheet: hslToHex({ h, s: 0.2, l: 0.94 }),
  };
}

/** The same family in daylight: a pale backdrop in the set's own hue. */
export function dayOf(c: StyleColours): StyleColours {
  const { h, s } = leadHue(c);
  return {
    backdrop: hslToHex({ h, s: clamp(s * 0.6, 0.18, 0.45), l: 0.88 }),
    card: '#FFFFFF',
    accent: hslToHex({ h, s: clamp(s, 0.3, 0.6), l: 0.4 }),
    sheet: hslToHex({ h, s: 0.3, l: 0.96 }),
  };
}

/** The set's own backdrop and card with an accent from across the wheel. */
export function contrastOf(c: StyleColours): StyleColours {
  const { h } = leadHue(c);
  const dark = hexToHsl(c.backdrop).l < 0.45;
  return { ...c, accent: hslToHex({ h: h + 165, s: 0.55, l: dark ? 0.58 : 0.42 }) };
}

/** A plain name for a colour ("Deep teal", "Pale rose", "Stone"). */
export function colourName(hex: string): string {
  const { h, s, l } = hexToHsl(hex);
  if (s < 0.12) {
    if (l < 0.18) return 'Ink';
    if (l < 0.4) return 'Charcoal';
    if (l < 0.7) return 'Stone';
    if (l < 0.9) return 'Mist';
    return 'Ivory';
  }
  const hue =
    h < 12 ? 'red' : h < 30 ? (l > 0.7 ? 'peach' : 'rust') : h < 48 ? (l > 0.7 ? 'sand' : 'caramel')
      : h < 66 ? (l > 0.7 ? 'butter' : 'olive') : h < 160 ? (l > 0.6 ? 'sage' : 'moss')
        : h < 200 ? 'teal' : h < 250 ? (l < 0.3 ? 'navy' : 'blue') : h < 290 ? (l > 0.6 ? 'lavender' : 'violet')
          : h < 330 ? (l > 0.6 ? 'orchid' : 'plum') : l < 0.3 ? 'wine' : 'rose';
  const shade = l > 0.85 ? 'Pale ' : l > 0.7 ? 'Soft ' : l < 0.25 ? 'Deep ' : '';
  const word = shade ? hue : hue.charAt(0).toUpperCase() + hue.slice(1);
  return `${shade}${word}`;
}

/** A neighbouring hue at a set lightness: the family's cousin. */
export function analogousOf(c: StyleColours, shift: number, lightness: number): StyleColours {
  const { h, s } = leadHue(c);
  const hue = h + shift;
  const dark = lightness < 0.45;
  return {
    backdrop: hslToHex({ h: hue, s: clamp(s * 0.6, 0.18, 0.45), l: lightness }),
    card: dark ? hslToHex({ h: hue, s: 0.25, l: 0.97 }) : '#FFFFFF',
    accent: hslToHex({ h: hue, s: clamp(s, 0.35, 0.6), l: dark ? 0.55 : 0.38 }),
    sheet: hslToHex({ h: hue, s: 0.25, l: dark ? 0.94 : 0.96 }),
  };
}
