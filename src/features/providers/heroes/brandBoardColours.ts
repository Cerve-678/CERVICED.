// src/features/providers/heroes/brandBoardColours.ts
//
// Brand board's five colours (owner, 2026-12-30: "these designs were
// supposed to use multiple colours like the inspos"). The references are
// brand identity boards with a real five-colour palette (warm cream, peach
// nude, rose blush, cherry red, deep burgundy), and every tile on the board
// sits on one of them. A provider never picks the five: they are worked out
// from the colours they already have, so each artist's board is a palette of
// their own.
//
// From their card, their accent and the page:
//   light  their Card colour when it's pale, else the accent's hue turned
//          warmer (+52°), very pale (a cream from a cherry)
//   warm   their Card colour when it's a mid-tone, else the accent's hue
//          turned a little warmer (+37°), pale (a peach from a cherry)
//   blush  the accent's hue, pale and soft
//   accent their accent exactly as picked
//   deep   their Card colour when it's dark, else the accent's hue very dark
// Cherry #C8173E with the burgundy card #4A0A18 gives the mockup's own five:
// a cream, a peach, a blush, #C8173E and #4A0A18 (brandBoardStyle.test.tsx).
//
// Every colour carries the ink that reads on it at 4.5:1: the deep colour
// or the light one where they read, else black or white.

import { accentOnSheet, blend, contrastRatio, fromHsl, isDarkColor, toHsl, withAlpha } from "../../../constants/providerThemes";
import type { PageSectionKey } from "../../../constants/pageStyles";

/** Brand board opens on the mockup's burgundy page, its deep burgundy (the
 *  card, so words on the page read in cream, as the mockup's do) and a cherry. */
export const BRAND_BOARD_PAGE = "#6B0F22";
export const BRAND_BOARD_CARD = "#4A0A18";
export const BRAND_BOARD_ACCENT = "#C8173E";

const HEX = /^#[0-9a-f]{6}$/i;

/** One colour of the five, with the ink that reads on it. */
export interface BoardSwatch {
  hex: string;
  ink: string;
}

export type BoardSwatchKey = "light" | "warm" | "blush" | "accent" | "deep";

/** The five in the order the swatch tile stacks them, pale to dark. */
export const BOARD_SWATCH_ORDER: readonly BoardSwatchKey[] = ["light", "warm", "blush", "accent", "deep"];

export interface BrandBoardColours {
  /** The page every tile sits on. */
  page: string;
  dark: boolean;
  /** Words straight on the page, and the quieter ones. */
  ink: string;
  soft: string;
  /** Rules and outlines on the page. */
  line: string;
  /** Their colour as small words on the page (titles), 4.5:1. */
  label: string;
  light: BoardSwatch;
  warm: BoardSwatch;
  blush: BoardSwatch;
  accent: BoardSwatch;
  deep: BoardSwatch;
  /** All five, pale to dark (BOARD_SWATCH_ORDER). */
  five: readonly BoardSwatch[];
}

function solid(colour: string | null | undefined, fallback: string): string {
  return colour && HEX.test(colour) ? colour.toUpperCase() : fallback;
}

/** The ink for `fill`: the board's own deep or light colour where one reads
 *  at 4.5:1 (the better of the two), else black or white. */
export function boardInk(fill: string, deep: string, light: string): string {
  const own = [deep, light].sort((a, b) => contrastRatio(b, fill) - contrastRatio(a, fill))[0]!;
  if (contrastRatio(own, fill) >= 4.5) return own;
  return contrastRatio("#FFFFFF", fill) >= contrastRatio("#000000", fill) ? "#FFFFFF" : "#000000";
}

/** Brand board's colours from the page, their card colour and their accent
 *  (as picked). Anything that isn't a solid colour falls back to the
 *  mockup's burgundy, cream and cherry. */
export function brandBoardColours(page: string | null | undefined, card: string | null | undefined, accent: string | null | undefined): BrandBoardColours {
  const ground = solid(page, BRAND_BOARD_PAGE);
  const theirs = solid(accent, BRAND_BOARD_ACCENT);
  const cardColour = solid(card, BRAND_BOARD_CARD);
  const [h, s] = toHsl(theirs);
  const cardLightness = toHsl(cardColour)[2];
  // Their card takes the place its lightness fits; the other places are
  // worked out from their accent.
  const lightHex = cardLightness >= 0.8 ? cardColour : fromHsl((h + 52 / 360) % 1, Math.min(s, 0.8), 0.93);
  const warmHex = cardLightness > 0.28 && cardLightness < 0.8 ? cardColour : fromHsl((h + 37 / 360) % 1, Math.min(s, 0.85), 0.8);
  const blushHex = fromHsl(h, Math.min(s, 0.72), 0.87);
  const deepHex = cardLightness <= 0.28 ? cardColour : fromHsl(h, Math.min(s, 0.76), 0.16);
  const swatch = (hex: string): BoardSwatch => ({ hex, ink: boardInk(hex, deepHex, lightHex) });
  const light = swatch(lightHex);
  const warm = swatch(warmHex);
  const blush = swatch(blushHex);
  const accentSwatch = swatch(theirs);
  const deep = swatch(deepHex);
  const ink = boardInk(ground, deepHex, lightHex);
  const quiet = blend(ink, ground, 0.22);
  return {
    page: ground,
    dark: isDarkColor(ground),
    ink,
    soft: contrastRatio(quiet, ground) >= 4.5 ? quiet : ink,
    line: withAlpha(ink, 0.35),
    label: accentOnSheet(theirs, ground, 4.5),
    light,
    warm,
    blush,
    accent: accentSwatch,
    deep,
    five: [light, warm, blush, accentSwatch, deep],
  };
}

/** The tile a section sits on: one of the five, or null for a section
 *  straight on the page (the services in their outlined tile, the photos
 *  that are tiles themselves, the policies on tiles of their own). */
export function brandBoardTile(colours: BrandBoardColours, section: PageSectionKey): BoardSwatch | null {
  switch (section) {
    case "about": return colours.warm;
    case "reviews": return colours.light;
    case "info": return colours.blush;
    case "policyPages": return colours.blush;
    case "hours":
    case "contact": return colours.deep;
    case "keyInfo":
    case "faq":
    case "aftercare":
    case "custom":
    case "disclaimer": return colours.light;
    case "services":
    case "portfolio":
    case "policies":
    case "specialities": return null;
  }
}

/** The policy tiles take the five in turn. */
export function brandBoardPolicyTile(colours: BrandBoardColours, index: number): BoardSwatch {
  return colours.five[index % colours.five.length]!;
}

/** Their colour as small words on a tile, 4.5:1. */
export function boardLabelOn(colours: BrandBoardColours, tile: BoardSwatch | null): string {
  return tile ? accentOnSheet(colours.accent.hex, tile.hex, 4.5) : colours.label;
}
