// src/features/providers/ProfilePageStyle.tsx
//
// The pieces of the public profile that change with Branding → Page Style
// (constants/pageStyles): a section's heading, the surface it sits on, and the
// policy list. Classic draws exactly what the profile always drew — the
// frosted card with its Bakbak title inside — so a provider who never picks a
// style sees no change.

import React, { useMemo, useState } from "react";
import * as Haptics from "expo-haptics";
import { Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View, type StyleProp, type TextStyle, type ViewStyle, useWindowDimensions } from "react-native";
import { BlurView } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";
import { Ionicons } from "@expo/vector-icons";
import Svg, { Defs, LinearGradient as SvgLinearGradient, Path, Stop } from "react-native-svg";

import {
  chapterHeading,
  LOOK_LABELS,
  customHeadingPair,
  headingPair,
  HUSH_TITLES,
  PAGE_SECTION_TITLES,
  romanNumeral,
  SECTION_NUMBERS,
  type PageSectionKey,
  type PageHeading,
  type PageStyle,
} from "../../constants/pageStyles";
import { accentOnSheet, blend, contrastRatio, isDarkColor, saturation, withAlpha } from "../../constants/providerThemes";
import { foldPolicyNotes, type PolicyDisplayRow } from "../../utils/policyDisplay";
import { BulldogClip } from "./heroes/CallingCardHero";
import { EmbossedText, pressEdges, pressedFace } from "./heroes/EmbossedHero";
import { BowGlyph, Pearl, ribbonColours, stripeColours } from "./heroes/demureOrnaments";
import { SectionDivider } from "./pageParts";
import { capsuleTones } from "./heroes/CapsuleHero";
import { LATTE_OVERLAP, latteBand, latteGlass, latteInk, latteShade } from "./heroes/LatteHero";
import { TornEdge, tornBand } from "./heroes/TornHero";
import { CrossoverScript, CrossoverTitle } from "./heroes/CrossoverHero";
import { StatementTitle } from "./heroes/StatementHero";
import { GlamTitle, glamColour, glamLine } from "./heroes/GlamHero";
import { HazeTitle, hazeRule } from "./heroes/HazeHero";
import { BentoGlow, BentoHeart, BentoTitle, bentoColours, bentoPolicyCells } from "./heroes/BentoHero";
import { ArcQuestions, ArcTitle, arcCardColour } from "./heroes/ArcHero";
import { BlurPolicies, BlurTitle, blurRed, blurRule } from "./heroes/BlurHero";
import { SignpostPolicies, SignpostTitle } from "./heroes/SignpostHero";
import { MosaicTable, MosaicTitle, mosaicRule } from "./heroes/MosaicHero";
import { COCOA_CREAM, COCOA_CREAM_INK, CocoaMoneyText, CocoaTitle, cocoaBand, cocoaGlow, glowStyle } from "./heroes/CocoaHero";
import { BulletinTitle } from "./heroes/BulletinHero";
import { BlushPaper, BlushTitle, blushColours } from "./heroes/BlushHero";
import { MAISON_SANS, MaisonTitle, maisonColours } from "./heroes/MaisonHero";
import { TONAL_RADIUS, TONAL_TITLE, TonalTitle, tonalColours } from "./heroes/TonalHero";
import { GLAZE_LIGHT, GLAZE_REGULAR, GlazeTitle, glazeColours } from "./heroes/GlazeHero";
import { PlushCells, PlushTitle, plushColours } from "./heroes/PlushHero";
import { AfterDarkGrid, AfterDarkTitle, afterDarkColours } from "./heroes/AfterDarkHero";
import { ZebraBoxes, ZebraTitle, zebraColours } from "./heroes/ZebraHero";
import { AfterglowPolicies, AfterglowTitle, afterglowColours } from "./heroes/AfterglowHero";
import { ParlourPolicies, ParlourTitle, parlourColours } from "./heroes/ParlourHero";
import { LinenFolds, LinenTitle, linenColours } from "./heroes/LinenHero";
import { SalonPolicies, SalonTitle, salonColours } from "./heroes/SalonHero";
import { TeahousePolicies, TeahouseTitle, teahouseColours, teahousePolicyBox } from "./heroes/TeahouseHero";
import { BILLBOARD_PAGE, BillboardCircles, BillboardTitle, billboardColours } from "./heroes/BillboardHero";
import { PinstripePolicies, PinstripeTitle, pinstripeColours } from "./heroes/PinstripeHero";
import { ZineNotes, ZineTitle, zineColours } from "./heroes/ZineHero";
import { StickerPolicies, stickerColours } from "./heroes/StickerPolicies";
import { ReelCross, ReelTitle, reelColours } from "./heroes/ReelHero";
import { BackdropTitle } from "./heroes/BackdropHero";
import { SpotlightTitle } from "./heroes/SpotlightHero";
import { GlowText } from "./heroes/NeonHero";
import { chromeGlow, glowShadow } from "./heroes/ChromeHero";
import { ChromeDrop, ChromeSheen, ChromeText } from "./heroes/ChromeText";
import { PARISIENNE_DESCENT, dollStops } from "./heroes/DollHero";
import { VEIL_INK } from "./heroes/SheerHero";
import { signOffName } from "./heroes/MonogramHero";
import { FlourishSwash } from "./heroes/FlourishHero";
import { StepRail } from "./heroes/SteppedRail";
import { OS_CHROME, OS_FRAME, OS_INK, OsWindow, desktopWindowTitle } from "./heroes/DesktopHero";
import { tr } from '../../i18n';
import { ownSectionTitle, sectionLabel, type SectionTitles } from "./page/sectionTitles";
import { useTranslation } from '../../i18n';

import { withScriptRoom, withScriptRoomOnLine } from './heroes/scriptRoom';
import { BrandBoardPolicies, BrandBoardTitle, BOARD_RADIUS } from './heroes/BrandBoardHero';
import { boardLabelOn, brandBoardColours, brandBoardTile, type BrandBoardColours } from './heroes/brandBoardColours';
export interface PageStylePalette {
  /** Text and lines for content on a card. */
  text: string;
  sub: string;
  border: string;
  separator: string;
  /** The content area (sheet) colour. */
  background: string;
  cardBackground: string;
  /** Their colour as words, lines and marks: lifted to read on the page. */
  accent: string;
  /** Their colour exactly as picked, for a shape filled with it (a tag, a
   *  button, a pill); its words take the ink that reads on it (onAccentInk).
   *  Missing: `accent`. */
  accentFill?: string;
  blurTint: "dark" | "light";
  blurIntensity: number;
  highlightColors: [string, string];
  squareCards?: boolean;
  /** Branding → Page Style. Missing means Classic. */
  pageStyle?: PageStyle;
  /** Latte: the page's own colour, kept when `background` is swapped for a
   *  section's band (pourPalette), so the pour is always worked out from it. */
  pourSheet?: string;
  /** A provider's own section order (page/sectionOrder.ts): each section
   *  mapped to the section whose place it holds, so a style whose colours
   *  step down the page colours it by its place. Missing: the style's order. */
  sectionSlots?: Partial<Record<PageSectionKey, PageSectionKey>>;
  /** Make-your-own colours on a page with no content card: the card colour,
   *  which every box takes (colourParts.spreadsColoursByRole). Missing: the
   *  style colours its boxes its own way. */
  roleCard?: string | null;
  /** The theme's card colour, solid: Brand board works its five colours out
   *  from it (heroes/brandBoardColours) when they haven't made their own. */
  themeCard?: string;
  /** The provider's own names for their sections (page/sectionTitles.ts).
   *  Missing: the style's own headings. */
  sectionTitles?: SectionTitles | null;
}

/** The section whose place on the page this one holds (itself, in the style's own order). */
export function slotOf(palette: PageStylePalette, section: PageSectionKey): PageSectionKey {
  return palette.sectionSlots?.[section] ?? section;
}

/** Latte: the palette for one section, its band in place of the page colour
 *  and the ink that reads on it, so everything in the section (drawn straight
 *  on the band) turns light on the deep bands. Every other style gets its
 *  palette back unchanged. */
export function pourPalette(palette: PageStylePalette, section: PageSectionKey): PageStylePalette {
  if (palette.pageStyle?.brandBoardPage) return brandBoardSectionPalette(palette, section);
  if (palette.pageStyle?.billboardPage || palette.pageStyle?.linenPage || palette.pageStyle?.salonPage) return bandSectionPalette(palette, section);
  if (palette.pageStyle?.teahousePage) return teahousePanelPalette(palette, section);
  if (!palette.pageStyle || !isBanded(palette.pageStyle)) return palette;
  const sheet = palette.pourSheet ?? palette.background;
  const band = sectionBand(palette.pageStyle, palette.accent, sheet, slotOf(palette, section));
  const ink = readableInk(band);
  return {
    ...palette,
    pourSheet: sheet,
    background: band,
    text: ink.text,
    sub: ink.sub,
    border: ink.border,
    separator: ink.separator,
    cardBackground: latteGlass(band),
  };
}

/** pourPalette, kept the same object until the palette changes (for the memoized sections). */
export function usePourPalette(palette: PageStylePalette, section: PageSectionKey): PageStylePalette {
  return useMemo(() => pourPalette(palette, section), [palette, section]);
}

/** Latte: a band drawn round a section that brings its own heading (the
 *  services, the portfolio, the policy pictures), from its pourPalette; null
 *  on every other style. */
export function pourBandStyle(palette: PageStylePalette): ViewStyle | null {
  if (palette.pageStyle?.billboardPage) return onBillboardBand(palette) ? { ...surfaceStyles.billboardBand, backgroundColor: palette.background } : null;
  if (palette.pageStyle?.linenPage) return onLinenBand(palette) ? { ...surfaceStyles.linenBand, backgroundColor: palette.background, borderColor: palette.separator } : null;
  if (palette.pageStyle?.salonPage) return onSalonBand(palette) ? { ...surfaceStyles.salonBand, backgroundColor: palette.background } : null;
  if (palette.pageStyle?.teahousePage) return onTeahousePanel(palette) ? { ...surfaceStyles.teahousePanel, backgroundColor: palette.background } : null;
  if (!palette.pageStyle || !isBanded(palette.pageStyle)) return null;
  const shape = palette.pageStyle.cards === "torn" || palette.pageStyle.cards === "cocoa" ? surfaceStyles.torn : surfaceStyles.pour;
  return { ...shape, backgroundColor: palette.background };
}

/** True for the styles whose sections each sit on a band of their own:
 *  Latte's pour, Torn Paper's torn bands and Cocoa's cocoa band. */
/** Billboard: the sections that sit on its grey band the page's width (the
 *  photos and "Before your appointment"), wherever they're moved to. */
const BILLBOARD_BAND_SECTIONS: ReadonlySet<PageSectionKey> = new Set<PageSectionKey>(["portfolio", "keyInfo"]);

/** Linen: the sections on its sand band the page's width (the services and the work). */
const LINEN_BAND_SECTIONS: ReadonlySet<PageSectionKey> = new Set<PageSectionKey>(["services", "portfolio"]);

/** Salon: the section on its nude band the page's width (the services). */
const SALON_BAND_SECTIONS: ReadonlySet<PageSectionKey> = new Set<PageSectionKey>(["services"]);

/** Billboard, Linen and Salon: a band section's palette, the band in place
 *  of the page and the ink that reads on it (white on Billboard's grey);
 *  every other section gets its palette back unchanged. */
function bandSectionPalette(palette: PageStylePalette, section: PageSectionKey): PageStylePalette {
  const linen = !!palette.pageStyle?.linenPage;
  const salon = !!palette.pageStyle?.salonPage;
  if (!(salon ? SALON_BAND_SECTIONS : linen ? LINEN_BAND_SECTIONS : BILLBOARD_BAND_SECTIONS).has(section)) return palette;
  const sheet = palette.pourSheet ?? palette.background;
  if (!isSolidHex(sheet)) return palette;
  // Linen and Salon with make-your-own colours: the band is their Card
  // colour, as every box is (colourParts.spreadsColoursByRole); their own
  // colours open in sand (Linen) and nude (Salon).
  const roleBand = (linen || salon) && palette.roleCard && isSolidHex(palette.roleCard) ? palette.roleCard : null;
  const band = roleBand ?? (salon ? salonColours(palette.accent, sheet).band : linen ? linenColours(palette.accent, sheet).band : billboardColours(palette.accent, sheet).band);
  const ink = readableInk(band);
  // roleCard off: Make-your-own colours title the page in their accent,
  // which wouldn't read on the band; on it every word is white. Salon's band
  // is their Card colour itself, so its title stays their accent, lifted to
  // read on it.
  return { ...palette, pourSheet: sheet, background: band, text: ink.text, sub: ink.sub, border: ink.border, separator: ink.separator, cardBackground: band, roleCard: salon ? roleBand : null };
}

/** Teahouse: the services on its brown panel, a step in from the page's
 *  sides, in the words that read on it. With make-your-own colours the panel
 *  is their Card colour, as every box is (colourParts.spreadsColoursByRole). */
function teahousePanelPalette(palette: PageStylePalette, section: PageSectionKey): PageStylePalette {
  if (section !== "services") return palette;
  const sheet = palette.pourSheet ?? palette.background;
  if (!isSolidHex(sheet)) return palette;
  const panel = teahouseColours(palette.accent, sheet, palette.roleCard).panel;
  const ink = readableInk(panel);
  return { ...palette, pourSheet: sheet, background: panel, text: ink.text, sub: ink.sub, border: ink.border, separator: ink.separator, cardBackground: panel, roleCard: null };
}

/** Teahouse: whether this palette is its services panel's. */
export function onTeahousePanel(palette: PageStylePalette): boolean {
  return !!palette.pageStyle?.teahousePage && !!palette.pourSheet && palette.pourSheet !== palette.background;
}

/** Brand board's five colours for this page (heroes/brandBoardColours):
 *  from the page, their card colour (as they made it, else the theme's) and
 *  their accent as picked. */
export function brandBoardColoursOf(palette: PageStylePalette): BrandBoardColours {
  return brandBoardColours(palette.pourSheet ?? palette.background, palette.roleCard ?? palette.themeCard ?? null, accentFillOf(palette));
}

/** Brand board: a section's palette on its tile, the tile's colour in place
 *  of the page and the ink that reads on it; a section straight on the page
 *  (the services' outlined tile, the photos, the policies) is unchanged. */
function brandBoardSectionPalette(palette: PageStylePalette, section: PageSectionKey): PageStylePalette {
  const sheet = palette.pourSheet ?? palette.background;
  if (!isSolidHex(sheet)) return palette;
  const colours = brandBoardColoursOf(palette);
  const tile = brandBoardTile(colours, section);
  const theirCard = palette.roleCard ?? palette.themeCard;
  // Straight on the page: the page's own ink, since the theme's words follow
  // the card, and a pale card on a dark page would leave them dark.
  if (!tile) {
    return {
      ...palette,
      pourSheet: sheet,
      text: colours.ink,
      sub: colours.soft,
      border: colours.line,
      separator: withAlpha(colours.ink, 0.2),
    };
  }
  return {
    ...palette,
    pourSheet: sheet,
    ...(theirCard ? { themeCard: theirCard } : {}),
    background: tile.hex,
    cardBackground: tile.hex,
    text: tile.ink,
    sub: tile.ink,
    border: withAlpha(tile.ink, 0.3),
    separator: withAlpha(tile.ink, 0.2),
    // The tile is the box: what's on it isn't boxed again in the card colour.
    roleCard: null,
  };
}

/** Linen: whether this palette is one of its band sections'. */
export function onLinenBand(palette: PageStylePalette): boolean {
  return !!palette.pageStyle?.linenPage && !!palette.pourSheet && palette.pourSheet !== palette.background;
}

/** Salon: whether this palette is its services band's. */
export function onSalonBand(palette: PageStylePalette): boolean {
  return !!palette.pageStyle?.salonPage && !!palette.pourSheet && palette.pourSheet !== palette.background;
}

/** Billboard: whether this palette is one of its band sections'. */
export function onBillboardBand(palette: PageStylePalette): boolean {
  return !!palette.pageStyle?.billboardPage && !!palette.pourSheet && palette.pourSheet !== palette.background;
}

export function isBanded(style: PageStyle | undefined): boolean {
  return style?.cards === "pour" || style?.cards === "torn" || style?.cards === "cocoa";
}

/** A section's band on a banded style: Latte's shade of the pour, or Torn
 *  Paper's page colour, near black or accent tint. */
export function sectionBand(style: PageStyle, accent: string, sheet: string, section: PageSectionKey): string {
  if (style.cards === "cocoa") return cocoaBand(accent, section);
  return style.cards === "torn" ? tornBand(accent, sheet, section) : latteBand(accent, sheet, section);
}

/** Torn Paper: the torn edge over the top of a band drawn by pourBandStyle
 *  (put it first inside the band); null on every other style. */
export function bandEdge(palette: PageStylePalette): React.ReactElement | null {
  return palette.pageStyle?.cards === "torn" || palette.pageStyle?.cards === "cocoa" ? <TornEdge colour={palette.background} /> : null;
}

/** Text and line colours for something drawn straight on the content area
 *  rather than on a card. The theme's own text colours follow the CARD's
 *  brightness, which is the wrong reference once a style takes the card away. */
export function sheetInk(sheet: string): { text: string; sub: string; border: string; separator: string } {
  const dark = isDarkColor(sheet);
  // Any colour can be the page now (Branding → Custom, 2026-12-20), and on a
  // mid-tone the soft inks fade into it: there the main ink goes to full
  // white or black, and the quieter line to the main ink.
  const text = contrastRatio(dark ? "#F2EDEA" : "#26201E", sheet) < 4.5 ? (dark ? "#FFFFFF" : "#000000") : dark ? "#F2EDEA" : "#26201E";
  const sub = dark ? "#C9BEB9" : "#5E5451";
  return {
    text,
    sub: contrastRatio(sub, sheet) < 4 ? text : sub,
    border: dark ? "rgba(255,255,255,0.24)" : "rgba(38,32,30,0.16)",
    separator: dark ? "rgba(255,255,255,0.16)" : "rgba(38,32,30,0.12)",
  };
}

/** Readable text on the accent colour (the Scrapbook policy band). */
export function onAccentInk(accent: string): { text: string; sub: string } {
  return isDarkColor(accent)
    ? { text: "#FFFFFF", sub: "rgba(255,255,255,0.86)" }
    : { text: "#1F1A18", sub: "rgba(31,26,24,0.78)" };
}

/** Custom's text font as a style to lay over a line of body text, or null on
 *  every other page style (they keep the app's text font). The weight goes
 *  back to regular: the bold set for Jura would make a phone fake a bold, or
 *  fall back to the system font, for a face that only comes in one weight. */
export function customTextStyle(style: PageStyle | undefined): { fontFamily: string; fontWeight: "400" } | null {
  return style?.custom ? { fontFamily: style.custom.textFont, fontWeight: "400" } : null;
}

/** True when the style draws a section straight on the page (no card behind it). */
export function sectionsSitOnPage(style: PageStyle | undefined): boolean {
  return style?.cards === "none" || style?.cards === "outline" || style?.cards === "open" || style?.cards === "oval" || style?.cards === "sheer" || style?.cards === "ruled" || style?.cards === "thickRule"
    // Stepped: straight on the page beside its rail.
    || style?.cards === "rail"
    // Velvet: its boxes are outlines with nothing behind them, so what's in
    // them is on the page (a Brown or Black page read dark-on-dark before).
    || style?.cards === "velvetTab"
    // Latte and Torn Paper: straight on their band.
    || style?.cards === "pour" || style?.cards === "torn" || style?.cards === "cocoa"
    // Brand board: straight on its tile.
    || style?.cards === "brandTiles"
    // Riviera: content straight on its strip, with no box.
    || (style?.cards === "stripes" && !!style.openStrips);
}

/** True when the style's services sit straight on the page, so the price
 *  list takes the page's ink: every style whose sections do, and Moodboard,
 *  whose sections are white prints but whose services are hairline rows. */
export function servicesSitOnPage(style: PageStyle | undefined): boolean {
  return sectionsSitOnPage(style) || style?.cards === "print";
}

/** How close the accent can sit to a content area before it's as good as gone. */
const ACCENT_LOST_BELOW = 1.5;

/** Their colour for a shape filled with it: exactly as picked (accentFill),
 *  where the page gave one; its words take onAccentInk of it. */
export function accentFillOf(palette: Pick<PageStylePalette, "accent" | "accentFill">): string {
  return palette.accentFill ?? palette.accent;
}

/** The accent the page draws with. With no content area the page itself is
 *  what the Book buttons and links sit on, so the accent must read on it
 *  (Outline, 2026-12-08: a brown accent on its own brown page). Where the
 *  sections sit straight on a content area it's kept as picked, unless it's
 *  so close to that colour that Book would vanish into it (2026-12-20, when
 *  Custom's content area became any colour). */
export function accentOnPage(style: PageStyle, accent: string, page: string): string {
  if (!isSolidHex(accent) || !isSolidHex(page)) return accent;
  if (style.barePage) return accentOnSheet(accent, page, 3);
  const lost = servicesSitOnPage(style) && contrastRatio(accent, page) < ACCENT_LOST_BELOW;
  return lost ? accentOnSheet(accent, page, 3) : accent;
}

/** Book with make-your-own colours on a page with no content card
 *  (colourParts.spreadsColoursByRole): the accent, whatever the style drew it
 *  in. A filled Book is filled with it and its word reads on it; an outlined
 *  or underlined one is lined with it; a word alone is written in it, lifted
 *  until it reads on `ground`, what the Book sits on. */
export function bookByRole(button: StyleProp<ViewStyle>, accent: string, ground: string): { button: ViewStyle; ink: string } {
  const drawn = StyleSheet.flatten(button) ?? {};
  if (isSolidHex(drawn.backgroundColor)) return { button: { backgroundColor: accent }, ink: onAccentInk(accent).text };
  const line = isSolidHex(accent) && isSolidHex(ground) ? accentOnSheet(accent, ground, 3) : accent;
  return {
    button: { ...(drawn.borderColor ? { borderColor: line } : null), ...(drawn.borderBottomColor ? { borderBottomColor: line } : null) },
    ink: line,
  };
}

/** A style's box colours with make-your-own colours on a page with no
 *  content card: the box is the card colour, its words read on it
 *  (colourParts.spreadsColoursByRole). With no `roleCard`, as the style drew them. */
export function inRoleBoxes<T extends { card: string; ink: string; soft: string }>(colours: T, roleCard: string | null | undefined): T {
  if (!roleCard || !isSolidHex(roleCard)) return colours;
  const ink = readableInk(roleCard);
  return { ...colours, card: roleCard, ink: ink.text, soft: ink.sub };
}

/** Sheer's see-through box on the content area: a hairline and a faint wash, never a solid card. */
function sheerBox(sheet: string): { borderColor: string; backgroundColor: string } {
  const ink = sheetInk(sheet);
  return {
    borderColor: withAlpha(ink.text, 0.42),
    backgroundColor: isDarkColor(sheet) ? "rgba(255,255,255,0.05)" : "rgba(255,255,255,0.38)",
  };
}

/** Dark ink for an outline on a card of this colour (Duet, Groovy, Apothecary). */
export function outlineInk(card: string): string {
  return isDarkColor(card) ? "#F2EDEA" : "#1F1A1C";
}

/** The colours content inside a section should use under this style. */
/** sheetInk, with the quieter line falling back to the main ink wherever it
 *  wouldn't read (a mid-tone ground: a Latte band, a gold accent box). */
export function readableInk(ground: string): { text: string; sub: string; border: string; separator: string } {
  const ink = sheetInk(ground);
  return contrastRatio(ink.sub, ground) >= 4.5 ? ink : { ...ink, sub: ink.text };
}

const HEX_COLOUR = /^#[0-9a-f]{6}$/i;

/** True for a solid #RRGGBB colour (not a see-through or named one). */
export function isSolidHex(colour: unknown): colour is string {
  return typeof colour === "string" && HEX_COLOUR.test(colour);
}

/** What a section's content is drawn on: the page, or its solid card. A
 *  see-through card stands in as white or black, whichever its ink reads on. */
export function sectionGround(palette: PageStylePalette): string {
  if (sectionsSitOnPage(palette.pageStyle) || !palette.pageStyle) return isSolidHex(palette.background) ? palette.background : "#FFFFFF";
  if (isSolidHex(palette.cardBackground)) return palette.cardBackground;
  return isDarkColor(palette.text) ? "#FFFFFF" : "#000000";
}

/** The accent for text drawn on a section (today's day, a number), moved until it reads there:
 *  3:1 for display type, 4.5:1 (pass it) for a line of body text. */
export function sectionAccent(palette: PageStylePalette, minContrast = 3): string {
  return isSolidHex(palette.accent) ? accentOnSheet(palette.accent, sectionGround(palette), minContrast) : palette.accent;
}

/** The accent for fine lines and icons drawn straight on a page with no
 *  content area (barePage: Monogram Rows' boxes, cards and policy circles),
 *  moved until it reads there at 3:1. On a page with a content area the
 *  accent is kept as it is, so the styles drawn on a sheet don't change. */
export function barePageLineAccent(style: PageStyle | undefined, accent: string, ground: string): string {
  // Outline is all fine lines in the accent on the page, so they're lifted the
  // same way (a black accent on a black page would leave no frames at all).
  const lifts = style?.barePage || style?.key === "outline";
  return lifts && isSolidHex(accent) && isSolidHex(ground) ? accentOnSheet(accent, ground, 3) : accent;
}

/** Storefront's quiet overline: the ink half way to the page, deepened until
 *  it reads at 3:1 (at half strength it was about 2.9:1). With no solid page
 *  to measure against (a heading on the accent band), the ink at half. */
export function slantOverInk(ink: string, ground: string | null): string {
  if (!ground || !isSolidHex(ground) || !isSolidHex(ink)) return withAlpha(ink, 0.5);
  return accentOnSheet(blend(ground, ink, 0.5), ground, 3);
}

export function sectionInk(palette: PageStylePalette): { text: string; sub: string; border: string; separator: string } {
  if (sectionsSitOnPage(palette.pageStyle)) return isSolidHex(palette.background) ? readableInk(palette.background) : sheetInk(palette.background);
  return { text: palette.text, sub: palette.sub, border: palette.border, separator: palette.separator };
}

// ── Headings ──────────────────────────────────────────────────────────────────

/** Gazette's section headlines: what a newspaper would call each section. */
const GAZETTE_HEADLINES: Record<PageSectionKey, string> = {
  about: "Meet the Artist",
  policies: "Booking Policies",
  services: "The Services",
  reviews: "Letters to the Editor",
  hours: "Business Hours",
  contact: "Contact",
  info: "Good to Know",
  portfolio: "My Portfolio",
  specialities: "My Specialities",
  policyPages: "Before You Book",
  keyInfo: "Key Information",
  faq: "Questions Answered",
  aftercare: "Aftercare",
  custom: "More Information",
  disclaimer: "Disclaimer",
};

/** Custom's Cards: each service card tilted a little, taking turns left and right. */
export function insertCardTilt(index: number): ViewStyle {
  const tilts = ["-1.2deg", "0.9deg", "-0.6deg", "1.3deg"] as const;
  return { transform: [{ rotate: tilts[index % tilts.length]! }], marginBottom: 14 };
}

/** The fine inner frame on Custom's Cards, inset from the card's edge. */
export function InsertCardFrame({ ink }: { ink: string }) {
  return <View pointerEvents="none" style={[insertFrameStyles.frame, { borderColor: withAlpha(ink, 0.4) }]} />;
}

const insertFrameStyles = StyleSheet.create({
  frame: { position: "absolute", top: 6, left: 6, right: 6, bottom: 6, borderWidth: StyleSheet.hairlineWidth * 2, borderRadius: 1 },
});

/** Collage's titles, in heavy caps: nikahairlab's own wording where it had one. */
export const COLLAGE_TITLES: Record<PageSectionKey, string> = {
  about: "MEET YOUR ARTIST",
  policies: "BOOKING POLICIES",
  services: "BOOK A SERVICE",
  reviews: "REVIEWS",
  hours: "OPEN HOURS",
  contact: "STAY IN TOUCH",
  info: "EXTRA INFO",
  portfolio: "OUR WORK",
  specialities: "SPECIALITIES",
  policyPages: "THE FULL POLICY",
  keyInfo: "KEY INFO",
  faq: "QUESTIONS",
  aftercare: "AFTERCARE",
  custom: "MORE",
  disclaimer: "DISCLAIMER",
};

/** Collage's thin spaced overline, over the titles that had one ("ALL ABOUT OUR").
 *  Reviews has none (owner, 2026-12-02: that line came off every style). */
export const COLLAGE_OVERLINES: Partial<Record<PageSectionKey, string>> = {
  policies: "ALL ABOUT OUR",
  faq: "FREQUENTLY ASKED",
  aftercare: "LOOKING AFTER IT",
};

/** Established's script word for each section, drawn over its small caps label. */
export const ESTABLISHED_WORDS: Record<PageSectionKey, string> = {
  about: "Hello",
  policies: "Important",
  services: "Treatments",
  reviews: "Reviews",
  hours: "Hours",
  contact: "Find Me",
  info: "Good to Know",
  portfolio: "My Work",
  specialities: "Favourites",
  policyPages: "In Full",
  keyInfo: "Key Info",
  faq: "Questions",
  aftercare: "Aftercare",
  custom: "More",
  disclaimer: "Please Note",
};

/** Established's small caps under each script word. */
export const ESTABLISHED_LABELS: Record<PageSectionKey, string> = {
  about: "ABOUT ME",
  policies: "KEY DETAILS",
  services: "THE MENU",
  reviews: "FROM MY CLIENTS",
  hours: "WHEN I'M IN",
  contact: "GET IN TOUCH",
  info: "BEFORE YOU BOOK",
  portfolio: "RECENT SETS",
  specialities: "WHAT I LOVE",
  policyPages: "THE FULL POLICY",
  keyInfo: "WORTH KNOWING",
  faq: "ASKED OFTEN",
  aftercare: "AFTER YOUR APPOINTMENT",
  custom: "AND ALSO",
  disclaimer: "THE SMALL PRINT",
};

/** Planner's labels on the right of each title, like a diary page's heading. */
export const PLANNER_LABELS: Record<PageSectionKey, string> = {
  about: "NOTES",
  policies: "BEFORE YOU COME",
  services: "TIMES & PRICES",
  reviews: "WHAT CLIENTS SAY",
  hours: "OPENING",
  contact: "GET IN TOUCH",
  info: "GOOD TO KNOW",
  portfolio: "MY WORK",
  specialities: "FAVOURITES",
  policyPages: "READ FIRST",
  keyInfo: "KEY INFO",
  faq: "Q & A",
  aftercare: "AFTERCARE",
  custom: "MORE",
  disclaimer: "PLEASE NOTE",
};

/** Studio's card tabs: a short label on the tab above each section's card. */
const STUDIO_TABS: Record<PageSectionKey, string> = {
  about: "Meet me",
  policies: "Read first",
  services: "Book in",
  reviews: "Reviews",
  hours: "Open",
  contact: "Say hi",
  info: "Good to know",
  portfolio: "My work",
  specialities: "What I love",
  policyPages: "Before you book",
  keyInfo: "Key info",
  faq: "Q&A",
  aftercare: "Aftercare",
  custom: "More info",
  disclaimer: "Disclaimer",
};

/** A section heading in the page style's voice. Classic's heading lives inside
 *  the card, so it's drawn by PageSection, not here. */
export function PageSectionHeading({
  section,
  palette,
  color,
  ground,
  accentColor,
  align,
  title: ownTitle,
}: {
  section: PageSectionKey;
  palette: PageStylePalette;
  /** Overrides the ink (the Scrapbook band draws its heading on the accent). */
  color?: string;
  /** What the heading is drawn on, when it isn't the page (a Stripes strip). */
  ground?: string;
  accentColor?: string;
  align?: "left" | "center";
  /** A Custom section's own name, drawn in place of the style's wording. */
  title?: string | undefined;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const style = palette.pageStyle;
  // A Custom section's name, or the provider's own name for this section
  // (Branding → Layout): either is drawn in the style's lettering in place
  // of its wording. Only a Custom section changes what a style draws around
  // the title (Blush's and Arc's Policies, Glam's Services band).
  const ownSection = Boolean(ownTitle?.trim());
  const custom = ownTitle?.trim() || ownSectionTitle(palette.sectionTitles, section);
  const title = custom ?? PAGE_SECTION_TITLES[section];
  // Two-part headings: a lead-in, then the name. A one-word Custom name has
  // no lead-in, so each style below draws the lead only when there is one.
  const pair: [string, string] = custom ? customHeadingPair(custom) : headingPair(section, style?.key);
  const words = pair.filter(Boolean).join(" ");
  // The accent as it reads on the same ground as the ink (a brown accent on
  // the Brown content area, a gold one on Milk).
  const accent = accentColor ?? (isSolidHex(palette.accent) && isSolidHex(palette.background) ? accentOnSheet(palette.accent, palette.background, 3) : palette.accent);
  // Make-your-own colours on a page with no content card: every title is
  // the accent (colourParts.spreadsColoursByRole).
  const ink = color ?? (palette.roleCard ? accent : sheetInk(palette.background).text);
  const a11y = { accessibilityRole: "header" as const, accessibilityLabel: title };

  switch (style?.heading) {
    case "bigLower":
      return (
        <Text {...a11y} style={[headingStyles.bigLower, { color: ink }]}>
          {title.toLowerCase()}
        </Text>
      );
    case "scriptPair": {
      const [lead, rest] = pair;
      return (
        <View {...a11y} accessible style={headingStyles.pairRow}>
          {lead ? <Text style={withScriptRoomOnLine([headingStyles.script, { color: ink }])}>{lead}</Text> : null}
          <Text style={[headingStyles.serif, { color: ink }]}>{rest}</Text>
        </View>
      );
    }
    case "capsScript": {
      const [lead, rest] = pair;
      return (
        <View
          {...a11y}
          accessible
          style={[headingStyles.capsRow, align === "center" && headingStyles.centerRow]}
        >
          {lead ? <Text style={[headingStyles.caps, { color: color ?? accent }]}>{lead.toUpperCase()}</Text> : null}
          <Text style={withScriptRoomOnLine([headingStyles.capsScript, { color: color ?? accent }])}>{rest.toLowerCase()}</Text>
        </View>
      );
    }
    case "spacedCaps":
      return (
        <Text {...a11y} style={[headingStyles.spaced, { color: color ?? sheetInk(palette.background).sub }]}>
          {title.toUpperCase()}
        </Text>
      );
    case "bubbly":
      return (
        <Text {...a11y} style={[headingStyles.bubbly, { color: accent }]}>
          {title.toLowerCase()}
        </Text>
      );
    case "legend":
      return (
        <Text {...a11y} style={[headingStyles.legend, { color: accent, backgroundColor: palette.background }]}>
          {title}
        </Text>
      );
    case "tabPair": {
      // Outline: a small outlined box set into the frame's top line (the page
      // colour behind it breaks the line), a handwritten word in the accent
      // beside tall narrow capitals in the ink. Policies reads capitals first,
      // "BOOKING Policies", as on the booking site it's drawn from. Each word
      // shrinks to one line, so a long title or a half-width frame never spills
      // past the box or wraps it over the frame's content.
      const [lead, rest] = pair;
      const capsFirst = section === "policies" && !custom;
      const script = capsFirst ? rest : lead;
      const caps = capsFirst ? lead : rest;
      // Contact and Opening hours always share the width side by side on
      // Outline, so their titles are set a size down to fit half a phone.
      const half = section === "hours" || section === "contact";
      const capsStyle = [headingStyles.tabCaps, half && headingStyles.tabCapsHalf, { color: ink }];
      const scriptStyle = [headingStyles.tabScript, half && headingStyles.tabScriptHalf, { color: accent }];
      return (
        <View {...a11y} accessible style={[headingStyles.tabBox, { borderColor: withAlpha(barePageLineAccent(style, palette.accent, palette.background), 0.6), backgroundColor: palette.background }]}>
          {capsFirst ? <Text style={capsStyle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{caps.toUpperCase()}</Text> : null}
          {script ? <Text style={scriptStyle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{script}</Text> : null}
          {!capsFirst && caps ? <Text style={capsStyle} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{caps.toUpperCase()}</Text> : null}
        </View>
      );
    }
    case "plannerTab":
      // Planner: a handwritten title on the left, a small caps label on the
      // right, a fine rule under both, like a diary page's heading.
      return (
        <View {...a11y} accessible style={[headingStyles.plannerRow, { borderBottomColor: withAlpha(ink, 0.25) }]}>
          <Text style={withScriptRoom([headingStyles.plannerTitle, { color: ink }])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{title}</Text>
          <Text style={[headingStyles.plannerLabel, { color: sheetInk(palette.background).sub }]} numberOfLines={1}>{PLANNER_LABELS[section]}</Text>
        </View>
      );
    case "swashScript":
      // Flourish: a big handwritten title, centred, with a pen swash under it.
      return (
        <View {...a11y} accessible style={headingStyles.swashStack}>
          <Text style={withScriptRoom([headingStyles.swashTitle, { color: ink }])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{title}</Text>
          <View style={headingStyles.swashLine}><FlourishSwash width={150} color={ink} strokeWidth={1.1} /></View>
        </View>
      );
    case "scriptLegend":
      // Monogram: a handwritten title in the ink, set into the box's top line
      // with the page colour behind it to break the line.
      return (
        <Text {...a11y} style={withScriptRoom([headingStyles.scriptLegend, palette.pageStyle?.legendScriptFont && { fontFamily: palette.pageStyle.legendScriptFont, fontSize: LEGEND_PINYON_SIZE }, { color: ink, backgroundColor: palette.background }])} numberOfLines={1}>
          {title}
        </Text>
      );
    case "dotCaps": {
      // Editorial: "The .SERVICES" between hairlines.
      const [lead, rest] = pair;
      const line = color ? withAlpha(color, 0.35) : sheetInk(palette.background).border;
      return (
        <View {...a11y} accessible style={headingStyles.ruledRow}>
          <View style={[headingStyles.rule, { backgroundColor: line }]} />
          <Text style={[headingStyles.dotLight, { color: ink }]} numberOfLines={1}>
            {lead ? `${lead} ` : ""}
            <Text style={headingStyles.dotBold}>
              <Text style={{ color: accent }}>.</Text>
              {rest.toUpperCase()}
            </Text>
          </Text>
          <View style={[headingStyles.rule, { backgroundColor: line }]} />
        </View>
      );
    }
    case "italicCaps": {
      // Heritage: an italic word between short rules, engraved caps under it.
      const [lead, rest] = pair;
      return (
        <View {...a11y} accessible style={headingStyles.stack}>
          {lead ? (
            <View style={headingStyles.shortRuleRow}>
              <View style={[headingStyles.shortRule, { backgroundColor: accent }]} />
              <Text style={[headingStyles.heritageScript, { color: accent }]}>{lead}</Text>
              <View style={[headingStyles.shortRule, { backgroundColor: accent }]} />
            </View>
          ) : null}
          <Text style={[headingStyles.heritageCaps, { color: ink }]}>{rest.toUpperCase()}</Text>
        </View>
      );
    }
    case "layered": {
      // Duet: a big script word with heavy caps over its foot.
      const [lead, rest] = pair;
      return (
        <View {...a11y} accessible style={headingStyles.stack}>
          {lead ? <Text style={withScriptRoom([headingStyles.layeredScript, { color: accent }])}>{lead}</Text> : null}
          <Text style={[headingStyles.layeredCaps, { color: ink }]}>{rest.toUpperCase()}</Text>
        </View>
      );
    }
    case "groovy":
      return (
        <View {...a11y} accessible style={headingStyles.groovyWrap}>
          <Text style={[headingStyles.groovy, { color: ink }]}>{words.toLowerCase()}</Text>
          <Squiggle color={accent} />
        </View>
      );
    case "serifTitle":
      return (
        <Text {...a11y} style={[headingStyles.serifTitle, { color: ink }]}>
          {words}
        </Text>
      );
    case "indexed":
      // Signature: "03 — The Services".
      return (
        <View {...a11y} accessible style={headingStyles.indexRow}>
          <Text style={[headingStyles.indexNumber, { color: accent }]}>{SECTION_NUMBERS[section]}</Text>
          <View style={[headingStyles.indexRule, { backgroundColor: accent }]} />
          <Text style={[headingStyles.indexTitle, { color: ink }]} numberOfLines={1}>{words}</Text>
        </View>
      );
    case "condensed":
      // Snapshot: huge condensed caps over a short accent bar.
      return (
        <View {...a11y} accessible style={headingStyles.condensedWrap}>
          <Text style={[headingStyles.condensed, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit>
            {words.toUpperCase()}
          </Text>
          <View style={[headingStyles.condensedBar, { backgroundColor: accent }]} />
        </View>
      );
    case "quietCaps": {
      // Quiet: Josefin Sans caps on the left, a hairline running out after them.
      const line = sheetInk(palette.background).border;
      return (
        <View {...a11y} accessible style={headingStyles.ruledRow}>
          <Text style={[headingStyles.quietCaps, { color: ink }]} numberOfLines={1}>
            {words.toUpperCase()}
          </Text>
          <View style={[headingStyles.rule, { backgroundColor: line }]} />
        </View>
      );
    }
    case "stickerCaps": {
      // Torn Paper: chunky Bricolage caps, the lead-in in the ink and the
      // rest in the accent, or underlined in the ink where the accent
      // wouldn't read (on the accent's own tint band).
      const accentReads = contrastRatio(accent, palette.background) >= 3;
      return (
        <Text {...a11y} style={[headingStyles.stickerCaps, { color: ink }]}>
          {pair[0] ? `${pair[0].toUpperCase()} ` : ""}
          <Text style={accentReads ? { color: accent } : headingStyles.stickerUnderline}>{pair[1].toUpperCase()}</Text>
        </Text>
      );
    }
    case "osBar":
      // Desktop: the title bar is drawn by the window (SectionFrame); anywhere
      // a section has no window, its file name in heavy caps.
      return (
        <Text {...a11y} style={[headingStyles.osTitle, { color: ink }]} numberOfLines={1}>
          {desktopWindowTitle(section, custom)}
        </Text>
      );
    case "railCaps":
      // Stepped: the title is turned on its rail (SectionRail); anywhere a
      // section has no rail (an accent band), the same tall condensed caps.
      return (
        <Text {...a11y} style={[headingStyles.railCaps, { color: ink }]} numberOfLines={2}>
          {title.toUpperCase()}
        </Text>
      );
    case "objectTitle":
      // Object: a big condensed title on the left; a small drop of chrome and
      // the section's number on the right; a hairline under.
      return (
        <View {...a11y} accessible style={[headingStyles.objectRow, { borderBottomColor: sheetInk(palette.background).border }]}>
          <Text style={[headingStyles.objectTitle, { color: ink }]} numberOfLines={2}>{title}</Text>
          <View style={headingStyles.objectMark}>
            <ChromeDrop size={12} />
            <Text style={[headingStyles.objectNumber, { color: ink }]}>{SECTION_NUMBERS[section]}</Text>
          </View>
        </View>
      );
    case "dollScript":
      // Chrome Doll: the title in a script of pale chrome tinted with the accent, rimmed in dark ink, centred.
      return (
        <View {...a11y} style={headingStyles.dollTitle}>
          <ChromeText
            text={title}
            fontFamily="Parisienne-Regular"
            fontSize={46}
            advance={0.42}
            lineRatio={1.55}
            descent={PARISIENNE_DESCENT}
            stops={dollStops(accent)}
            // A dark ink rim, as the name in the top has.
            outline="#1C1E22"
            depth={1}
          />
        </View>
      );
    case "chromeRule": {
      // Chrome: the words in a lowercase italic serif with a full stop,
      // between two lit neon tubes in the accent (owner, 12-01: "the lines
      // in section as well")
      const { tube, glow } = chromeGlow(accent, isDarkColor(palette.background));
      const line = [headingStyles.chromeLine, { backgroundColor: tube }, glowShadow(glow, 0.7)];
      return (
        <View {...a11y} accessible style={headingStyles.chromeRow}>
          <View style={line} />
          <Text style={[headingStyles.chromeTitle, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {`${words.toLowerCase()}.`}
          </Text>
          <View style={line} />
        </View>
      );
    }
    case "galleryBand":
      // Letterhead: spaced serif capitals on a soft band of the accent, the
      // section's number on the right.
      return (
        <View {...a11y} accessible style={[headingStyles.galleryBand, { backgroundColor: withAlpha(accent, isDarkColor(palette.background) ? 0.16 : 0.1) }]}>
          <Text style={[headingStyles.galleryTitle, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{title.toUpperCase()}</Text>
          <Text style={[headingStyles.galleryNumber, { color: accent }]}>{SECTION_NUMBERS[section]}</Text>
        </View>
      );
    case "backdropRule":
      // Backdrop: small spaced capitals over a fine rule.
      return <BackdropTitle title={title} ink={ink} rule={sheetInk(palette.background).border} />;
    case "spotlightScript":
      // Spotlight: a script word in the accent over serif capitals; the Work's own serif line.
      return <SpotlightTitle section={section} custom={custom} ink={ink} sub={sheetInk(palette.background).sub} accent={accent} label={title} />;
    case "blushCaps": {
      // Blush: heavy capitals in their colour with a white glow. Policies has
      // no title of its own: each policy carries one over its paper or box.
      if (section === "policies" && !ownSection) return null;
      const blush = blushColours(palette.accent, palette.background);
      return <BlushTitle section={section} custom={custom} title={title} colour={blush.title} glow={blush.glow} />;
    }
    case "bulletinLower":
      // Bulletin: heavy, tight lowercase; Policies' on the right.
      return <BulletinTitle section={section} custom={custom} title={title} ink={ink} />;
    case "cocoaGlow": {
      // Cocoa: a big script glowing in their colour; Policies spaced over big thin capitals.
      const ground = isSolidHex(palette.background) ? palette.background : "#3E2B23";
      return <CocoaTitle section={section} custom={custom} title={title} ink={ink} sub={sheetInk(ground).sub} glow={cocoaGlow(palette.accent, ground)} />;
    }
    case "mosaicCaps":
      // Mosaic: thin geometric capitals, centred; one word spaced right out.
      return <MosaicTitle section={section} custom={custom} title={title} ink={ink} />;
    case "signpostPair":
      // Signpost: a heavy spaced word over big thin capitals, centred.
      return <SignpostTitle section={section} custom={custom} title={title} ink={ink} />;
    case "tonalLower":
      // Tonal: bold lowercase, centred, in the one ink every word uses.
      return <TonalTitle section={section} custom={custom} title={title} ink={isSolidHex(palette.accent) && isSolidHex(palette.background) ? tonalColours(palette.accent, palette.background, palette.roleCard).ink : ink} />;
    case "glazeTitle":
      // Glaze: light geometric type on the left, a word or two leaning in italic.
      return <GlazeTitle section={section} custom={custom} title={title} ink={!palette.roleCard && isSolidHex(palette.accent) && isSolidHex(palette.background) ? glazeColours(palette.accent, palette.background).ink : ink} />;
    case "maisonSerif":
      // Maison: a light Garamond title on the left, like a shop's collection.
      return <MaisonTitle section={section} custom={custom} title={title} ink={ink} fontKey={palette.pageStyle?.titleFontKey} />;
    case "blurCaps":
      // Blur: small, widely spaced heavy capitals in their colour.
      return <BlurTitle title={title} colour={isSolidHex(palette.accent) && isSolidHex(palette.background) ? blurRed(palette.accent, palette.background) : accent} />;
    case "arcCaps":
      // Arc: condensed capitals, centred. Policies' title sits beside its
      // questions instead (arcQuestions), so here it's only what readers hear.
      if (section === "policies" && !ownSection) return <View {...a11y} accessible style={headingStyles.arcHidden} />;
      return <ArcTitle title={title} ink={ink} />;
    case "bentoCaps":
      // Bento: big condensed capitals in their colour, on the left.
      return <BentoTitle title={title} colour={isSolidHex(palette.accent) && isSolidHex(palette.background) ? bentoColours(palette.accent, palette.background).title : accent} />;
    case "hazePair":
      // Haze: a small light word over big thin capitals, hung from a hairline.
      return <HazeTitle section={section} custom={custom} title={title} ink={ink} sub={sheetInk(palette.background).sub} rule={hazeRule(ink)} />;
    case "glamCaps":
      // Glam: plain geometric capitals; Services is a band of the accent across the page.
      return (
        <GlamTitle
          title={title}
          words={!custom && section === "policies" ? tr("discover.page.glamReadPolicies") : undefined}
          ink={ink}
          accent={isSolidHex(palette.accent) && isSolidHex(palette.background) ? glamColour(palette.accent, palette.background) : accent}
          band={section === "services" && !ownSection}
        />
      );
    case "zineCaps":
      // Zine: heavy capitals, the last word in their colour.
      return <ZineTitle section={section} custom={custom} title={title} colours={zineColours(accentFillOf(palette), palette.background)} />;
    case "salonLabel":
      // Salon: small spaced capitals on the left, in a soft ink.
      // With make-your-own colours every title is their accent, as on every bare style.
      return <SalonTitle section={section} custom={custom} title={title} colours={{ soft: palette.roleCard ? accent : salonColours(palette.accent, palette.background).soft }} />;
    case "teahouseLower":
      // Teahouse: lowercase rounded type in their colour.
      return <TeahouseTitle section={section} custom={custom} title={title} colours={teahouseColours(palette.accent, palette.background)} />;
    case "brandLabel": {
      // Brand board: small spaced capitals in their colour, as it reads on the tile.
      const colours = brandBoardColoursOf(palette);
      const onTile = palette.background !== colours.page && isSolidHex(palette.background);
      return <BrandBoardTitle section={section} custom={custom} title={title} colour={color ?? boardLabelOn(colours, onTile ? { hex: palette.background, ink: palette.text } : null)} />;
    }
    case "linenPair":
      // Linen: a small spaced label over two light serif lines, the second in their colour.
      return <LinenTitle section={section} custom={custom} title={title} colours={linenColours(palette.accent, palette.background)} />;
    case "parlourCaps":
      // Parlour: tall light capitals on the left.
      return <ParlourTitle section={section} custom={custom} title={title} colours={parlourColours(palette.accent, palette.background)} />;
    case "pinstripePair":
      // Pinstripe: thin serif capitals with a signature script beside them, never crossing.
      return <PinstripeTitle section={section} custom={custom} title={title} colours={palette.roleCard ? { ...pinstripeColours(palette.accent, palette.background), ink, script: ink } : pinstripeColours(palette.accent, palette.background)} />;
    case "afterglowPair":
      // Afterglow: a chunky word with glowing handwriting across its foot.
      return <AfterglowTitle section={section} custom={custom} title={title} colours={afterglowColours(palette.accent, palette.background)} />;
    case "billboardCaps":
      // Billboard: wide heavy capitals, centred, "ALL ABOUT MY" over the
      // policies'. On the grey band white, as on the page it's after: large
      // heavy capitals read at the band's 3:1, where its smaller words take
      // the band's readable ink.
      return <BillboardTitle section={section} custom={custom} title={title} ink={color ?? (onBillboardBand(palette) ? "#FFFFFF" : ink)} />;
    case "zebraScript":
      // Zebra: a script, centred; Services' in heavy capitals.
      return <ZebraTitle section={section} custom={custom} title={title} ink={ink} />;
    case "afterDarkPair":
      // After Dark: a serif word beside a glowing script one.
      return <AfterDarkTitle section={section} custom={custom} title={title} colours={afterDarkColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#0A0909")} />;
    case "plushPair":
      // Plush: light spaced capitals, the last word in their colour.
      return <PlushTitle section={section} custom={custom} title={title} ink={ink} accent={isSolidHex(palette.accent) && isSolidHex(palette.background) ? plushColours(palette.accent, palette.background).text : accent} />;
    case "reelPair":
      // Reel: a big script word in their colour over heavy capitals, or the capitals over it.
      return <ReelTitle section={section} custom={custom} title={title} ink={ink} script={accent} />;
    case "statementPair":
      // Statement: a heavy capital word with a big script word over its foot.
      return <StatementTitle section={section} custom={custom} title={title} ink={ink} />;
    case "crossCaps":
      // Crossover: heavy caps with a handwritten word in the accent written through them.
      return <CrossoverTitle section={section} custom={custom} ink={ink} accent={accent} sheet={palette.background} label={title} />;
    case "heavyCaps": {
      // Collage: the title in heavy wide caps, centred, a thin spaced
      // overline over some. A Custom section's own name stands in for the title.
      const overline = custom ? null : COLLAGE_OVERLINES[section];
      return (
        <View {...a11y} accessible style={headingStyles.collageStack}>
          {overline ? <Text style={[headingStyles.collageOverline, { color: ink }]}>{overline}</Text> : null}
          <Text style={[headingStyles.collageTitle, { color: ink }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
            {(custom ?? COLLAGE_TITLES[section]).toUpperCase()}
          </Text>
        </View>
      );
    }
    case "scriptLabel":
      // Established: a big formal script word over tiny, very widely spaced
      // caps, centred. A Custom section's own name stands in for the word.
      return (
        <View {...a11y} accessible style={headingStyles.estStack}>
          <Text style={withScriptRoom([headingStyles.estScript, { color: ink }])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {custom ?? ESTABLISHED_WORDS[section]}
          </Text>
          <Text style={[headingStyles.estLabel, { color: ink }]}>{ESTABLISHED_LABELS[section]}</Text>
        </View>
      );
    case "artistCaps": {
      // Artist: the lead-in in a glowing script in the accent ("Booking"),
      // the rest in thin, widely spaced Cormorant caps, centred.
      const dark = isDarkColor(palette.background);
      return (
        <View {...a11y} accessible style={headingStyles.artistRow}>
          {pair[0] ? (
            <Text style={withScriptRoom([headingStyles.artistLead, { color: accent, textShadowColor: withAlpha(accent, dark ? 0.7 : 0.3), textShadowRadius: dark ? 10 : 6 }])}>
              {pair[0]}
            </Text>
          ) : null}
          <Text style={[headingStyles.artistCaps, { color: ink }]}>{pair[1].toUpperCase()}</Text>
        </View>
      );
    }
    case "sheerCaps":
      // Sheer: thin Bellefair caps, widely spaced, centred.
      return (
        <Text {...a11y} style={[headingStyles.sheerCaps, { color: ink }]}>
          {words.toUpperCase()}
        </Text>
      );
    case "embossCaps":
      // Embossed: the title pressed up out of the page, its face a shade off
      // the page's own colour so it still reads on Brown or Milk.
      return (
        <View {...a11y} accessible style={headingStyles.embossWrap}>
          <EmbossedText paper={palette.background} face={isSolidHex(palette.background) ? pressedFace(palette.background) : undefined} soft style={headingStyles.embossCaps} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {words.toUpperCase()}
          </EmbossedText>
        </View>
      );
    case "engravedCaps": {
      // Calling Card: engraved serif caps, centred between hairlines.
      const line = color ? withAlpha(color, 0.35) : sheetInk(palette.background).border;
      return (
        <View {...a11y} accessible style={headingStyles.ruledRow}>
          <View style={[headingStyles.rule, { backgroundColor: line }]} />
          <Text style={[headingStyles.engravedCaps, { color: ink }]} numberOfLines={1}>
            {words.toUpperCase()}
          </Text>
          <View style={[headingStyles.rule, { backgroundColor: line }]} />
        </View>
      );
    }
    case "newsRule":
      // Gazette: condensed caps between a thick rule and a thin one.
      return (
        <View {...a11y} accessible style={[headingStyles.newsRule, { borderColor: ink }]}>
          <Text style={[headingStyles.newsTitle, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
            {(custom ?? GAZETTE_HEADLINES[section]).toUpperCase()}
          </Text>
        </View>
      );
    case "chunkyCaps": {
      // Studio: a lowercase script word in the accent, then the title in
      // big Young Serif caps, on one centred line where it fits.
      const [lead, rest] = pair;
      return (
        <View {...a11y} accessible style={headingStyles.stack}>
          <Text style={[headingStyles.chunkyCaps, { color: ink }]}>
            {lead ? <Text style={withScriptRoom([headingStyles.chunkyScript, { color: accent }])}>{lead.toLowerCase()} </Text> : null}
            {rest.toUpperCase()}
          </Text>
        </View>
      );
    }
    case "chapter": {
      // Novel: "CHAPTER III" in small caps, the title in italic, a foil-style
      // ornament under it (rule, diamond, rule) in the accent.
      const [number, defaultChapterTitle] = chapterHeading(section);
      const chapterTitle = custom ?? defaultChapterTitle;
      return (
        <View {...a11y} accessible style={headingStyles.stack}>
          <Text style={[headingStyles.chapterNumber, { color: color ?? sheetInk(palette.background).sub }]}>
            {number.toUpperCase()}
          </Text>
          <Text style={[headingStyles.chapterTitle, { color: ink }]}>{chapterTitle}</Text>
          <Svg width={96} height={12} viewBox="0 0 120 14" pointerEvents="none">
            <Path d="M4 7h44M72 7h44" stroke={accent} strokeWidth={1.2} />
            <Path d="M60 1l6 6-6 6-6-6z" fill={accent} />
          </Svg>
        </View>
      );
    }
    case "labelCaps": {
      const line = sheetInk(palette.background).border;
      return (
        <View {...a11y} accessible style={headingStyles.ruledRow}>
          <View style={[headingStyles.rule, { backgroundColor: line }]} />
          <Text style={[headingStyles.labelCaps, { color: ink }]} numberOfLines={1}>
            {words.toUpperCase()}
          </Text>
          <View style={[headingStyles.rule, { backgroundColor: line }]} />
        </View>
      );
    }
    case "loungeCaps":
      // Lounge: tall condensed caps, centred, with "PLEASE REVIEW MY" over the policies.
      return (
        <View {...a11y} accessible style={headingStyles.stack}>
          {section === "policies" ? (
            <Text style={[headingStyles.loungeKicker, { color: color ?? sheetInk(palette.background).sub }]}>PLEASE REVIEW MY</Text>
          ) : null}
          <Text style={[headingStyles.loungeCaps, { color: ink }]}>{words.toUpperCase()}</Text>
        </View>
      );
    case "softCaps":
      // Soft Focus: heavy grotesk caps at the top left of the section's own card.
      return (
        <Text {...a11y} style={[headingStyles.softCaps, { color: ink }]}>
          {words.toUpperCase()}
        </Text>
      );
    case "hushRule": {
      // Hush: tiny spaced caps between hairlines, in its own quiet words.
      const line = color ? withAlpha(color, 0.3) : sheetInk(palette.background).border;
      return (
        <View {...a11y} accessible style={headingStyles.ruledRow}>
          <View style={[headingStyles.rule, { backgroundColor: line }]} />
          <Text style={[headingStyles.hushRule, { color: color ?? sheetInk(palette.background).sub }]} numberOfLines={1}>
            {(custom ?? HUSH_TITLES[section]).toUpperCase()}
          </Text>
          <View style={[headingStyles.rule, { backgroundColor: line }]} />
        </View>
      );
    }
    case "stripeCaps":
      // Stripes: spaced serif caps, centred at the top of the section's strip.
      return (
        <Text {...a11y} style={[headingStyles.stripeCaps, { color: ink }]}>
          {title.toUpperCase()}
        </Text>
      );
    case "bowSerif":
      // Bow: a small satin bow over an italic serif title.
      return (
        <View {...a11y} accessible style={headingStyles.stack}>
          <BowGlyph width={34} accent={accent} />
          <Text style={[headingStyles.bowTitle, { color: ink }]}>{words}</Text>
        </View>
      );
    case "appBold":
      // Pure: a bold sans title on the left, like an app's section.
      return (
        <Text {...a11y} style={[headingStyles.appBold, { color: ink }]}>
          {title}
        </Text>
      );
    case "gridIndex":
      // Grid: "03  Services", the number in the accent.
      return (
        <View {...a11y} accessible style={headingStyles.gridRow}>
          <Text style={[headingStyles.gridNumber, { color: accent }]}>{SECTION_NUMBERS[section]}</Text>
          <Text style={[headingStyles.appBold, headingStyles.gridTitle, { color: ink }]} numberOfLines={1}>{title}</Text>
        </View>
      );
    case "rawIndex":
      // Raw: heavy caps on the left, the section's number in typewriter type on the right.
      return (
        <View {...a11y} accessible style={headingStyles.rawRow}>
          <Text style={[headingStyles.rawTitle, { color: ink }]} numberOfLines={2}>{title.toUpperCase()}</Text>
          <Text style={[headingStyles.rawNumber, { color: accent }]}>{SECTION_NUMBERS[section]}</Text>
        </View>
      );
    case "lookLabel":
      // Lookbook: a tiny spaced label in the accent over the title in spaced serif caps.
      return (
        <View {...a11y} accessible style={headingStyles.lookStack}>
          <Text style={[headingStyles.lookLabel, { color: accent }]}>{LOOK_LABELS[section]}</Text>
          <Text style={[headingStyles.lookTitle, { color: ink }]} numberOfLines={2}>{title.toUpperCase()}</Text>
        </View>
      );
    case "mastRule":
      // Cover Story: a magazine's section title in a heavy serif over a thick
      // rule and a thin one. The sections are its pages ("Contents").
      return (
        <View {...a11y} accessible style={headingStyles.mastStack}>
          <Text style={[headingStyles.mastTitle, { color: ink }]} numberOfLines={2}>{title}</Text>
          <View style={[headingStyles.mastThick, { backgroundColor: ink }]} />
          <View style={[headingStyles.mastThin, { backgroundColor: ink }]} />
        </View>
      );
    case "custom": {
      // Custom: the title in the font the provider picked, drawn the way they
      // chose: as typed, in small spaced caps, after its number, over a short
      // bar of their colour, or under a handwritten word. On outlined boxes it
      // sits in the top line, so it carries the page colour behind it to break
      // the line.
      const picks = style.custom;
      if (!picks) break;
      const caps = picks.headingStyle === "caps";
      const size = caps ? 13 : Math.round((picks.headingStyle === "script" ? 18 : 22) * picks.headingScale);
      const centred = picks.centred || align === "center";
      // Custom's Tabbed boxes set the title into their top line the same way.
      const legend = (style.cards === "outline" || style.cards === "velvetTab") && [headingStyles.customLegend, { backgroundColor: palette.background }];
      const fontStyle = {
        color: ink,
        fontFamily: picks.headingFont,
        fontSize: size,
        lineHeight: Math.round(size * 1.4),
        letterSpacing: caps ? 3.5 : 0,
      };
      const text = () => (
        <Text style={[headingStyles.customText, fontStyle, centred && headingStyles.customCentred]}>
          {caps ? title.toUpperCase() : title}
        </Text>
      );
      if (picks.headingStyle === "numbered") {
        return (
          <View {...a11y} accessible style={[headingStyles.custom, headingStyles.customRow, centred && headingStyles.centerRow, legend]}>
            <Text style={[headingStyles.customNumber, { color: accent }]}>{SECTION_NUMBERS[section]}</Text>
            <View style={[headingStyles.customRule, { backgroundColor: accent }]} />
            {text()}
          </View>
        );
      }
      if (picks.headingStyle === "underlined") {
        return (
          <View {...a11y} accessible style={[headingStyles.custom, centred && headingStyles.customStackCentred, legend]}>
            {text()}
            <View style={[headingStyles.customBar, { backgroundColor: accent }]} />
          </View>
        );
      }
      if (picks.headingStyle === "silver") {
        // Silver Caps (Sky Badge's titles until that style was removed,
        // 2026-12-01): engraved Cinzel caps in polished silver chrome,
        // centred, rimmed in dark ink so the silver reads on a pale page too.
        return (
          <View {...a11y} style={[headingStyles.silverTitle, legend]}>
            <ChromeText text={title.toUpperCase()} fontFamily="Cinzel-Bold" fontSize={28} advance={0.78} letterSpacing={2} metal="silver" outline="#1B1E22" depth={1} />
          </View>
        );
      }
      if (picks.headingStyle === "script") {
        // The lead-in ("Meet", "The") handwritten in the accent, the rest in their font.
        const [lead, rest] = pair;
        return (
          <View {...a11y} accessible style={[headingStyles.custom, headingStyles.customStackCentred, legend]}>
            {lead ? (
              <Text style={withScriptRoom([headingStyles.customScript, picks.scriptFont ? { fontFamily: picks.scriptFont } : null, { color: accent }])}>
                {lead.toLowerCase()}
              </Text>
            ) : null}
            <Text style={[headingStyles.customText, fontStyle, headingStyles.customCentred, { letterSpacing: 2 }]}>{(rest || title).toUpperCase()}</Text>
          </View>
        );
      }
      return (
        <Text {...a11y} style={[headingStyles.custom, fontStyle, centred && headingStyles.customCentred, legend]}>
          {caps ? title.toUpperCase() : title}
        </Text>
      );
    }
    case "velvetTab": {
      // Velvet: an outlined pill, the lead-in in light caps and the name in
      // bold caps ("STUDIO HOURS"), filled with the page colour so it breaks
      // its box's top line.
      const [lead, rest] = pair;
      return (
        <View {...a11y} accessible style={[headingStyles.velvetPill, { borderColor: withAlpha(ink, 0.7), backgroundColor: palette.background }]}>
          <Text style={[headingStyles.velvetText, { color: color ?? ink }]} numberOfLines={1}>
            {lead ? <Text style={headingStyles.velvetLead}>{lead.toUpperCase()} </Text> : null}
            <Text style={headingStyles.velvetName}>{rest.toUpperCase()}</Text>
          </Text>
        </View>
      );
    }
    case "scriptTab":
      // Serenade: Velvet's outlined pill, filled with the page colour so it
      // breaks its box's top line, the whole title in script in the accent
      // (Duet's handwriting, as it reads on the page).
      return (
        <View {...a11y} accessible style={[headingStyles.scriptPill, (style?.cards !== "velvetTab" || section === "services" && style.key === "serenade") && headingStyles.scriptPillOpen, { borderColor: withAlpha(ink, 0.7), backgroundColor: palette.background }]}>
          <Text style={withScriptRoom([headingStyles.scriptTabText, { color: color ?? accent }])} numberOfLines={1}>{words}</Text>
        </View>
      );
    case "twoToneCaps": {
      // Poster: huge heavy caps on the left, the lead word in the ink and the
      // rest in the accent, lifted on a dark page so the pink still reads.
      const [lead, rest] = pair;
      const pop = isDarkColor(palette.background) ? blend(accent, "#FFFFFF", 0.5) : accent;
      return (
        <View {...a11y} accessible style={headingStyles.twoToneWrap}>
          {lead ? <Text style={[headingStyles.twoTone, { color: ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{lead.toUpperCase()}</Text> : null}
          <Text style={[headingStyles.twoTone, { color: color ?? pop }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.6}>{rest.toUpperCase()}</Text>
        </View>
      );
    }
    case "enjoyStack": {
      // Hibiscus: "T H E" thin and widely spaced, then the name in heavy
      // condensed caps, both centred, like a drink poster.
      const [lead, rest] = pair;
      return (
        <View {...a11y} accessible style={headingStyles.enjoyWrap}>
          {lead ? <Text style={[headingStyles.enjoyLead, { color: ink }]}>{lead.toUpperCase()}</Text> : null}
          <Text style={[headingStyles.enjoyTitle, { color: color ?? accent }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{rest.toUpperCase()}</Text>
        </View>
      );
    }
    case "slantCaps": {
      // Storefront: a tiny spaced overline, then heavy slanted caps, like a shop's banner.
      const [lead, rest] = pair;
      return (
        <View {...a11y} accessible style={headingStyles.slantWrap}>
          {lead ? <Text style={[headingStyles.slantOver, { color: slantOverInk(ink, ground ?? (color ? null : palette.background)) }]}>{lead.toUpperCase()}</Text> : null}
          <Text style={[headingStyles.slantTitle, { color: color ?? ink }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>{rest.toUpperCase()}</Text>
        </View>
      );
    }
    case "neonScript": {
      // Neon: the title as a lowercase script word in the accent. On a dark
      // page it's lifted and glows like the sign at the top (stacked glow,
      // owner 2026-11-23: "it isn't glowing that much"); on a pale page it's
      // deepened so it still reads, with no glow.
      const dark = isDarkColor(palette.background);
      if (dark && !color) {
        return (
          <View {...a11y} accessible style={headingStyles.neonWrap}>
            <GlowText style={withScriptRoom(headingStyles.neonScript)} tube={blend(accent, "#FFFFFF", 0.6)} glow={accent} strength={0.6} numberOfLines={1}>
              {words.toLowerCase()}
            </GlowText>
          </View>
        );
      }
      return (
        <Text {...a11y} style={withScriptRoom([headingStyles.neonScript, { color: color ?? blend(accent, "#000000", 0.25) }])} numberOfLines={1}>
          {words.toLowerCase()}
        </Text>
      );
    }
    case "captionCaps": {
      // Moodboard: tiny, very widely spaced caps in a quiet ink, like the
      // captions on its prints, with a hairline running out after them.
      const line = color ? withAlpha(color, 0.3) : sheetInk(palette.background).border;
      return (
        <View {...a11y} accessible style={headingStyles.ruledRow}>
          <Text style={[headingStyles.captionCaps, { color: color ?? sheetInk(palette.background).sub }]} numberOfLines={1}>
            {words.toUpperCase()}
          </Text>
          <View style={[headingStyles.rule, { backgroundColor: line }]} />
        </View>
      );
    }
    case "pillMark": {
      // Capsule: a small pill in one of the two quiet tones, then the title
      // soft and lowercase. The portfolio is "my work", as on the canvas.
      const tone = capsuleTones(palette.accent, palette.background, palette.cardBackground)[CAPSULE_MARK_TONE[section]];
      return (
        <View {...a11y} accessible style={headingStyles.pillMarkRow}>
          <View style={[headingStyles.pillMark, { backgroundColor: tone }]} />
          <Text style={[headingStyles.pillMarkTitle, { color: ink }]} numberOfLines={1}>
            {section === "portfolio" && !custom ? tr('discover.page.myWorkLower') : words.toLowerCase()}
          </Text>
        </View>
      );
    }
    case "pourSerif":
      // Latte: a plain serif title in the band's ink. The portfolio is "My work".
      return (
        <Text {...a11y} style={[headingStyles.pourSerif, { color: ink }]} numberOfLines={2}>
          {section === "portfolio" && !custom ? tr('discover.page.myWork') : title}
        </Text>
      );
    case "shopSerif":
      // Boutique: a big serif title on the left, like a shop's department.
      return (
        <Text {...a11y} style={[headingStyles.shopSerif, { color: ink }]}>
          {words}
        </Text>
      );
    default:
      break;
  }
  return (
        // Only ever drawn on the page: Classic's in-card title is PageSection's own Text.
        <Text {...a11y} style={[headingStyles.plain, { color: ink }]}>
          {title}
        </Text>
  );
}

// ── Section surface ───────────────────────────────────────────────────────────

/**
 * One profile section: its heading and the surface it sits on, both following
 * the page style. Classic is the frosted card with the title inside it.
 *
 * `bare` drops the surface but keeps the heading, for content that brings its
 * own tiles (the policy grids).
 */
/** Which of Stripes' sections sit on a tinted strip. Set by the order the
 *  profile actually draws them in (ProviderPageSheet): About, Policies,
 *  Services, Reviews, Contact, Hours, Portfolio, Additional Information, then
 *  the provider's own sections. Services and Portfolio never sit on a strip
 *  (they draw their own heading), so the tints step round them and the page
 *  takes turns, plain then tinted, under the hero's stronger strip. Owner,
 *  2026-11-19: the old table followed a different order, so two tinted
 *  strips met and Reviews jumped to the hero's shade halfway down. */
export const STRIPE_TINT: Record<PageSectionKey, "soft" | null> = {
  about: null,
  policies: "soft",
  services: null,
  policyPages: null,
  reviews: "soft",
  contact: null,
  hours: "soft",
  portfolio: null,
  info: "soft",
  specialities: null,
  keyInfo: null,
  faq: "soft",
  aftercare: null,
  disclaimer: "soft",
  custom: null,
};

interface PageSectionProps {
  section: PageSectionKey;
  palette: PageStylePalette;
  children: React.ReactNode;
  bare?: boolean;
  /** Something on the heading's line, at the right (Portfolio's "See all"). */
  headingRight?: React.ReactNode;
  /** A Custom section's own name, used for its heading in every style. */
  title?: string;
  style?: StyleProp<ViewStyle>;
}

/** Whether this section has the style's divider above it: every section but
 *  the one that opens the page (About, or the portfolio on a work-first page),
 *  judged by the place it holds in the provider's order. */
export function showsDividerAbove(palette: PageStylePalette, section: PageSectionKey): boolean {
  const pageStyle = palette.pageStyle;
  if (!pageStyle?.divider) return false;
  // Parlour: its top runs into the sections on one panel, so the first has a line above it too.
  if (pageStyle.parlourPage) return true;
  const place = slotOf(palette, section);
  if (place === "about") return !!pageStyle.portfolioFirst;
  if (place === "portfolio") return !pageStyle.portfolioFirst;
  return true;
}

/** Velvet: which side of its box each section's pill sits on, so they swap down the page. */
const VELVET_TAB_SIDE: Partial<Record<PageSectionKey, "left" | "right">> = {
  about: "left",
  // Owner, 2026-12-02: Services' pill on the left, after the policies' on the right.
  services: "left",
  portfolio: "left",
  policies: "right",
  reviews: "left",
  info: "right",
  policyPages: "left",
  faq: "right",
  aftercare: "left",
};

export function PageSection(props: PageSectionProps) {
  const pageStyle = props.palette.pageStyle;
  if (!pageStyle?.divider || !showsDividerAbove(props.palette, props.section)) return <PageSectionSurface {...props} />;
  return (
    <>
      <SectionDivider divider={pageStyle.divider} accent={isSolidHex(props.palette.accent) && isSolidHex(props.palette.background) ? accentOnSheet(props.palette.accent, props.palette.background, 3) : props.palette.accent} />
      <PageSectionSurface {...props} />
    </>
  );
}

function PageSectionSurface({
  section,
  palette,
  children,
  bare = false,
  headingRight,
  style,
  title,
}: PageSectionProps) {
  const pageStyle = palette.pageStyle;
  const square = !!palette.squareCards;

  if (!pageStyle || pageStyle.cards === "frosted") {
    return (
      <BlurView
        intensity={palette.blurIntensity}
        tint={palette.blurTint}
        style={[
          surfaceStyles.frosted,
          { backgroundColor: palette.cardBackground, borderColor: palette.border },
          square && surfaceStyles.square,
          style,
        ]}
      >
        <LinearGradient colors={palette.highlightColors} style={StyleSheet.absoluteFill} />
        <HeadingLine headingRight={headingRight}>
          <Text accessibilityRole="header" style={[headingStyles.plain, { color: palette.text }]}>
            {title?.trim() || sectionLabel(palette.sectionTitles, section)}
          </Text>
        </HeadingLine>
        {children}
      </BlurView>
    );
  }

  if (framesOwnSections(pageStyle)) {
    // Stepped: the section straight on the page beside its rail. Desktop:
    // the section in a window with a chrome title bar.
    return (
      <SectionFrame section={section} palette={palette} title={title} headingRight={headingRight} style={style}>
        {children}
      </SectionFrame>
    );
  }

  if (pageStyle.cards === "torn" || pageStyle.cards === "cocoa") {
    // Torn Paper: the section on its band, its top torn like paper over the
    // band above, the heading and content straight on it in the band's ink.
    // Cocoa: the same on its cocoa band (a tear only shows where the band
    // above is another colour).
    const band = pourPalette(palette, section);
    return (
      <View style={[surfaceStyles.torn, { backgroundColor: band.background }, style]}>
        <TornEdge colour={band.background} />
        <HeadingLine headingRight={headingRight}>
          <PageSectionHeading section={section} palette={band} title={title} />
        </HeadingLine>
        {children}
      </View>
    );
  }

  if (pageStyle.cards === "brandTiles" && !bare) {
    // Brand board: the section on its tile in one of the five colours, the
    // title and words inside it in the tile's ink. A section with no colour
    // of its own (the services) is outlined on the page.
    const tile = pourPalette(palette, section);
    const onPage = tile.background === (palette.pourSheet ?? palette.background);
    return (
      <View
        style={[
          surfaceStyles.brandTile,
          onPage ? { borderWidth: 1, borderColor: brandBoardColoursOf(palette).line } : { backgroundColor: tile.background },
          style,
        ]}
      >
        <HeadingLine headingRight={headingRight}>
          <PageSectionHeading section={section} palette={tile} title={title} />
        </HeadingLine>
        {children}
      </View>
    );
  }

  if (pageStyle.cards === "pour") {
    // Latte: the section on its band of the pour, the heading and content
    // straight on it in the band's ink, its rounded top over the band above.
    const band = pourPalette(palette, section);
    return (
      <View style={[surfaceStyles.pour, { backgroundColor: band.background }, style]}>
        <HeadingLine headingRight={headingRight}>
          <PageSectionHeading section={section} palette={band} title={title} />
        </HeadingLine>
        {children}
      </View>
    );
  }

  if (pageStyle.cards === "velvetTab") {
    // Velvet: hours and contact are rows of metal pills with no box, so
    // their pill sits centred over them; every other section is a rounded
    // box with its pill set into the top line, swapping sides as you go.
    if (bare || (pageStyle.metalRows && (section === "hours" || section === "contact"))) {
      return (
        <View style={[surfaceStyles.onPage, style]}>
          <View style={surfaceStyles.velvetOnPageTitle}>
            <PageSectionHeading section={section} palette={palette} title={title} />
          </View>
          {headingRight ? <View style={surfaceStyles.velvetOnPageRight}>{headingRight}</View> : null}
          {children}
        </View>
      );
    }
    const side = VELVET_TAB_SIDE[slotOf(palette, section)] ?? "left";
    const boxStyle = [surfaceStyles.velvetBox, { borderColor: withAlpha(sheetInk(palette.background).text, 0.6) }];
    if (!headingSitsInBoxLine(pageStyle)) {
      // A title made to stand on the page (Custom's Statement, Signpost and
      // the rest) sits inside the box, at its top, instead of in the line.
      return (
        <View style={[boxStyle, surfaceStyles.boxTitleInside, style]}>
          <HeadingLine headingRight={headingRight} centered={isCentredHeading(pageStyle)}>
            <PageSectionHeading section={section} palette={palette} title={title} />
          </HeadingLine>
          {children}
        </View>
      );
    }
    return (
      <View style={[boxStyle, surfaceStyles.boxTitleInLine, style]}>
        <View style={surfaceStyles.velvetTab} pointerEvents="box-none">
          <View style={[surfaceStyles.velvetTabRow, side === "right" ? surfaceStyles.velvetTabRight : surfaceStyles.velvetTabLeft]} pointerEvents="box-none">
            <PageSectionHeading section={section} palette={palette} title={title} />
          </View>
        </View>
        {headingRight ? <View style={side === "right" ? surfaceStyles.velvetRightLow : surfaceStyles.legendRight}>{headingRight}</View> : null}
        {children}
      </View>
    );
  }

  if (pageStyle.cards === "outline") {
    const inLine = headingSitsInBoxLine(pageStyle);
    return (
      <View
        style={[
          surfaceStyles.outline,
          { borderColor: withAlpha(barePageLineAccent(pageStyle, palette.accent, palette.background), 0.6) },
          bare && surfaceStyles.outlineBare,
          inLine ? surfaceStyles.boxTitleInLine : surfaceStyles.boxTitleInside,
          style,
        ]}
      >
        {inLine ? (
          <View style={[surfaceStyles.legendWrap, bare && surfaceStyles.legendWrapBare]} pointerEvents="box-none">
            <PageSectionHeading section={section} palette={palette} title={title} />
          </View>
        ) : (
          // A title made to stand on the page (Custom's Statement, Signpost
          // and the rest) sits inside the box, at its top, instead of in the line.
          <HeadingLine headingRight={headingRight} centered={isCentredHeading(pageStyle)}>
            <PageSectionHeading section={section} palette={palette} title={title} />
          </HeadingLine>
        )}
        {inLine && headingRight ? <View style={surfaceStyles.legendRight}>{headingRight}</View> : null}
        {children}
      </View>
    );
  }

  const heading = (
    <HeadingLine headingRight={headingRight} centered={isCentredHeading(pageStyle)}>
      <PageSectionHeading section={section} palette={palette} title={title} />
    </HeadingLine>
  );

  if (pageStyle.cards === "stripes") {
    // Stripes: the section on a full-width strip, bled out of the sheet's
    // 20pt side padding. Every other section is tinted, with fine rules along
    // its edges, so the page reads as bands; the content sits in an outlined box.
    const colours = stripeColours(palette.accent, isSolidHex(palette.background) ? palette.background : undefined);
    const strip = STRIPE_TINT[section] === "soft" ? colours.soft : null;
    return (
      <View
        style={[
          surfaceStyles.stripe,
          strip ? [surfaceStyles.stripeTinted, { backgroundColor: strip, borderColor: colours.line }] : null,
          style,
        ]}
      >
        <HeadingLine headingRight={headingRight} centered>
          <PageSectionHeading section={section} palette={palette} title={title} color={sheetInk(strip ?? palette.background).text} ground={strip ?? palette.background} />
        </HeadingLine>
        {bare || pageStyle.openStrips ? children : (
          <View style={[surfaceStyles.solid, surfaceStyles.stripeBox, { backgroundColor: palette.cardBackground, borderColor: colours.line }]}>
            {children}
          </View>
        )}
      </View>
    );
  }

  if (pageStyle.cards === "soft" && !bare) {
    // Soft Focus: the heading sits inside its own soft card, in the card's ink.
    return (
      <View style={[surfaceStyles.solid, surfaceStyles.softCard, { backgroundColor: palette.cardBackground }, square && surfaceStyles.square, style]}>
        <HeadingLine headingRight={headingRight}>
          <PageSectionHeading section={section} palette={palette} title={title} color={palette.text} />
        </HeadingLine>
        {children}
      </View>
    );
  }

  if (pageStyle.cards === "gridBox" && !bare) {
    // Grid: a square card in a fine ink outline, its numbered heading inside.
    return (
      <View
        style={[
          surfaceStyles.solid,
          surfaceStyles.gridBox,
          { backgroundColor: palette.cardBackground, borderColor: withAlpha(outlineInk(palette.cardBackground), 0.3) },
          style,
        ]}
      >
        <HeadingLine headingRight={headingRight}>
          <PageSectionHeading section={section} palette={palette} color={palette.text} />
        </HeadingLine>
        {children}
      </View>
    );
  }

  if (pageStyle.cards === "sheer") {
    // Sheer: the heading on the page, the content in a see-through hairline box.
    return (
      <View style={[surfaceStyles.block, style]}>
        {heading}
        {bare ? children : (
          <View style={[surfaceStyles.sheer, sheerBox(palette.background)]}>{children}</View>
        )}
      </View>
    );
  }

  if (bare || pageStyle.cards === "none" || pageStyle.cards === "open" || pageStyle.cards === "oval" || pageStyle.cards === "ruled" || pageStyle.cards === "thickRule") {
    return (
      <View
        style={[
          surfaceStyles.onPage,
          pageStyle.cards === "none" && { borderTopColor: sheetInk(palette.background).separator },
          pageStyle.cards === "none" && surfaceStyles.onPageRule,
          // Raw: a thick ink rule across the top of each section.
          pageStyle.cards === "thickRule" && [surfaceStyles.thickRule, { borderTopColor: sheetInk(palette.background).text }],
          // Billboard: "Before your appointment" on the grey band the page's width.
          onBillboardBand(palette) && [surfaceStyles.billboardBand, { backgroundColor: palette.background }],
          style,
        ]}
      >
        {heading}
        {children}
      </View>
    );
  }

  const radius = square || pageStyle.cards === "label" || pageStyle.cards === "topRule" || pageStyle.cards === "block"
    ? 0
    : pageStyle.cards === "clipped" ? 2
    : pageStyle.cards === "raised" ? 3
    : pageStyle.cards === "flat" || pageStyle.cards === "product" ? 6
    : pageStyle.cards === "gloss" || pageStyle.cards === "outlineRound" ? 28
    : pageStyle.cards === "bow" ? 22
    : pageStyle.cards === "chunky" ? 26
    : pageStyle.cards === "offset" ? 22
    : 18;

  if (pageStyle.cards === "tabbed") {
    // Studio: a square solid card with a little tab on its top edge, in the
    // card's own colour, naming the section.
    return (
      <View style={[surfaceStyles.block, style]}>
        {heading}
        <View style={[surfaceStyles.tab, { backgroundColor: palette.cardBackground }]}>
          <Text style={[surfaceStyles.tabText, { color: palette.text }]} numberOfLines={1}>
            {(title?.trim() || STUDIO_TABS[section]).toUpperCase()}
          </Text>
        </View>
        <View style={[surfaceStyles.solid, surfaceStyles.tabbedCard, { backgroundColor: palette.cardBackground }]}>
          {children}
        </View>
      </View>
    );
  }

  if (pageStyle.cards === "print") {
    // Moodboard: the heading on the page, the section on a white print with
    // square corners and a soft drop shadow, like the photos on its board.
    return (
      <View style={[surfaceStyles.block, style]}>
        {heading}
        <View style={[surfaceStyles.solid, surfaceStyles.print, { backgroundColor: palette.cardBackground }]}>
          {children}
        </View>
      </View>
    );
  }

  if (pageStyle.cards === "capsule") {
    // Capsule: the heading on the page, the section on a soft card in their
    // chosen card colour with big round corners and no shadow.
    return (
      <View style={[surfaceStyles.block, style]}>
        {heading}
        <View style={[surfaceStyles.solid, surfaceStyles.capsuleCard, { backgroundColor: palette.cardBackground }, square && surfaceStyles.square]}>
          {children}
        </View>
      </View>
    );
  }

  if (pageStyle.cards === "pages") {
    // Novel: a square card with two page edges peeking out below and to the
    // right of it, like the closed block of a book.
    const edge = withAlpha(sectionInk(palette).text, 0.14);
    return (
      <View style={[surfaceStyles.block, style]}>
        {heading}
        <View>
          <View style={[surfaceStyles.pageEdge, surfaceStyles.pageEdgeBack, { backgroundColor: palette.cardBackground, borderColor: edge }]} pointerEvents="none" />
          <View style={[surfaceStyles.pageEdge, { backgroundColor: palette.cardBackground, borderColor: edge }]} pointerEvents="none" />
          <View style={[surfaceStyles.solid, surfaceStyles.pageCard, { backgroundColor: palette.cardBackground, borderColor: edge }]}>
            {children}
          </View>
        </View>
      </View>
    );
  }

  if (pageStyle.cards === "offset" || pageStyle.cards === "chunky" || pageStyle.cards === "label") {
    // Duet and Groovy: an outlined card on a hard shadow (a backing block, so
    // Android draws it too). Apothecary: an outline with a fine inner rule.
    const outline = outlineInk(palette.cardBackground);
    const chunky = pageStyle.cards === "chunky";
    return (
      <View style={[surfaceStyles.block, style]}>
        {heading}
        <View>
          {pageStyle.cards !== "label" ? (
            <View
              style={[
                surfaceStyles.hardShadow,
                chunky ? surfaceStyles.hardShadowChunky : null,
                { borderRadius: radius, backgroundColor: chunky ? palette.accent : blend(palette.accent, "#FFFFFF", 0.55) },
              ]}
              pointerEvents="none"
            />
          ) : null}
          <View
            style={[
              surfaceStyles.solid,
              {
                backgroundColor: palette.cardBackground,
                borderRadius: radius,
                borderWidth: chunky ? 2 : pageStyle.cards === "offset" ? 1.5 : 1,
                borderColor: outline,
              },
            ]}
          >
            {pageStyle.cards === "label" ? (
              <View style={[surfaceStyles.innerRule, { borderColor: withAlpha(palette.accent, 0.7) }]} pointerEvents="none" />
            ) : null}
            {children}
          </View>
        </View>
      </View>
    );
  }

  return (
    <View style={[surfaceStyles.block, style]}>
      {heading}
      <View
        style={[
          surfaceStyles.solid,
          { backgroundColor: palette.cardBackground, borderRadius: radius },
          pageStyle.cards === "paper" && surfaceStyles.paper,
          pageStyle.cards === "topRule" && [surfaceStyles.topRule, { borderTopColor: outlineInk(palette.cardBackground) }],
          pageStyle.cards === "block" && [surfaceStyles.blockCard, { borderColor: outlineInk(palette.cardBackground) }],
          pageStyle.cards === "gloss" && [surfaceStyles.gloss, { borderColor: withAlpha(palette.accent, 0.35) }],
          pageStyle.cards === "raised" && [surfaceStyles.raised, raisedEdges(palette.cardBackground)],
          pageStyle.cards === "clipped" && [surfaceStyles.paper, surfaceStyles.clippedCard],
          pageStyle.cards === "product" && [surfaceStyles.product, { borderColor: withAlpha(outlineInk(palette.cardBackground), 0.14) }],
          pageStyle.cards === "outlineRound" && [surfaceStyles.outlineRound, { borderColor: outlineInk(palette.cardBackground) }],
          pageStyle.cards === "lit" && litSurface(palette.cardBackground, palette.accent, palette.background),
        ]}
      >
        {pageStyle.cards === "gloss" ? <GlossShine radius={radius} /> : null}
        {pageStyle.cards === "clipped" ? (
          <View style={[surfaceStyles.clippedRule, { borderColor: withAlpha(palette.accent, 0.28) }]} pointerEvents="none" />
        ) : null}
        {children}
        {/* Calling Card: a clip in the theme accent holds each card at the top. */}
        {pageStyle.cards === "clipped" ? <BulldogClip width={96} colour={palette.accent} style={surfaceStyles.clippedClip} /> : null}
      </View>
    </View>
  );
}

/** Whether the style draws each section inside a frame that carries its
 *  title (Stepped's rail, Desktop's window), so the price list and the
 *  portfolio, which draw their own headings elsewhere, wrap themselves in
 *  SectionFrame instead. */
export function framesOwnSections(style: PageStyle | undefined): boolean {
  return style?.cards === "rail" || style?.cards === "window";
}

/** Velvet frames the price list; Serenade places it straight on the page. */
export function boxesServices(style: PageStyle | undefined): boolean {
  // Outline frames its price list like every other section (owner, 2026-12-08).
  // Brand board: in its outlined tile, like every other section's tile.
  return (style?.cards === "velvetTab" && style.key !== "serenade") || style?.key === "outline" || !!style?.brandBoardPage;
}

/**
 * The frame round a section on a style that framesOwnSections:
 *   - Stepped: beside a solid rail in the page's ink, its title turned on its
 *     side up the rail.
 *   - Desktop: inside a window, its name as a file in the chrome title bar.
 */
export function SectionFrame({
  section,
  palette,
  title,
  headingRight,
  style,
  children,
}: {
  section: PageSectionKey;
  palette: PageStylePalette;
  title?: string | undefined;
  headingRight?: React.ReactNode;
  style?: StyleProp<ViewStyle> | undefined;
  children: React.ReactNode;
}) {
  useTranslation();
  // A Custom section's name, or the provider's own name for this one.
  const own = title?.trim() || ownSectionTitle(palette.sectionTitles, section) || undefined;
  if (palette.pageStyle?.cards === "window") {
    return (
      <View style={[surfaceStyles.window, style]}>
        <OsWindow title={desktopWindowTitle(section, own)} label={own ?? PAGE_SECTION_TITLES[section]} card={palette.cardBackground}>
          {headingRight ? <View style={surfaceStyles.windowRight}>{headingRight}</View> : null}
          {children}
        </OsWindow>
      </View>
    );
  }
  const ink = sheetInk(palette.background).text;
  return (
    <View style={style}>
      <StepRail label={own ?? PAGE_SECTION_TITLES[section]} ink={ink} sheet={palette.background} headingRight={headingRight}>
        {children}
      </StepRail>
    </View>
  );
}

/** The headings drawn to sit in an outlined or tabbed box's top line: each
 *  carries the page colour behind it to break the line. Every other heading
 *  (the page styles' own titles Custom can pick) is drawn to stand on the
 *  page, so on those boxes it sits inside, at the top. */
const BOX_LINE_HEADINGS: readonly PageHeading[] = ["legend", "tabPair", "scriptLegend", "velvetTab", "scriptTab", "custom"];

export function headingSitsInBoxLine(style: PageStyle): boolean {
  return BOX_LINE_HEADINGS.includes(style.heading);
}

function isCentredHeading(style: PageStyle): boolean {
  return (
    style.heading === "scriptPair" || style.heading === "spacedCaps" || style.heading === "bubbly"
    || style.heading === "italicCaps" || style.heading === "layered"
    || style.heading === "sheerCaps" || style.heading === "embossCaps" || style.heading === "chapter"
    || style.heading === "chunkyCaps" || style.heading === "loungeCaps" || style.heading === "stripeCaps"
    || style.heading === "bowSerif" || style.heading === "enjoyStack" || style.heading === "slantCaps"
    || style.heading === "scriptLegend" || style.heading === "tabPair" || style.heading === "swashScript" || style.heading === "artistCaps" || style.heading === "scriptLabel" || style.heading === "heavyCaps" || style.heading === "billboardCaps" || style.heading === "crossCaps" || style.heading === "chromeRule" || style.heading === "dollScript"
    || (style.heading === "custom" && !!style.custom?.centred)
  );
}

/** Embossed's raised card: a lit top and left edge, a shaded bottom and right. */
function raisedEdges(card: string): ViewStyle {
  const { high, shade } = pressEdges(card);
  return { borderTopColor: high, borderLeftColor: high, borderBottomColor: shade, borderRightColor: shade };
}

/** Groovy's wavy underline. */
function Squiggle({ color }: { color: string }) {
  return (
    <Svg width={132} height={12} viewBox="0 0 140 12" pointerEvents="none">
      <Path d="M2 8Q12 0 22 8T42 8T62 8T82 8T102 8T122 8T138 6" fill="none" stroke={color} strokeWidth={3} strokeLinecap="round" />
    </Svg>
  );
}

function HeadingLine({
  children,
  headingRight,
  centered = false,
}: {
  children: React.ReactNode;
  headingRight?: React.ReactNode;
  centered?: boolean;
}) {
  if (!headingRight) return <View style={centered ? surfaceStyles.centred : undefined}>{children}</View>;
  return (
    <View style={surfaceStyles.headingLine}>
      <View style={surfaceStyles.headingFlex}>{children}</View>
      {headingRight}
    </View>
  );
}

/** The shine strip along the top of a Glossy card. */
export function GlossShine({ radius }: { radius: number }) {
  return (
    <LinearGradient
      colors={["rgba(255,255,255,0.7)", "rgba(255,255,255,0)"]}
      style={[surfaceStyles.shine, { borderRadius: Math.min(radius, 100) }]}
      pointerEvents="none"
    />
  );
}

/** A wavy top or bottom edge for a full-width band (Scrapbook's policies). */
export function WaveEdge({ color, position, width }: { color: string; position: "top" | "bottom"; width: number }) {
  const d = position === "top"
    ? "M0 40 C90 0 180 40 260 18 S350 4 375 10 V40 Z"
    : "M0 0 H375 V20 C300 40 200 8 120 28 S30 30 0 22 Z";
  return (
    <Svg width={width} height={28} viewBox="0 0 375 40" preserveAspectRatio="none" pointerEvents="none">
      <Path d={d} fill={color} />
    </Svg>
  );
}

// ── Service cards ────────────────────────────────────────────────────────────

/**
 * How a service card's surface changes with the page style, laid over the
 * profile's own card style. Null for Classic, which keeps the frosted card.
 * Branding → Card Shape still wins on corners: the profile applies its square
 * style after this.
 */
/** Neon's lit card: rounded, outlined in the accent, and on a dark page
 *  glowing round its edge like a tube. On a pale page the glow would only
 *  read as a smudge, so it's the outline alone there. iOS draws the glow;
 *  Android draws the outline. */
/** Artist: the content sheet as one tall oval of glass, outlined in the
 *  accent with a soft glow, round at the top and the foot. Laid over the
 *  sheet's own style (ProviderPageSheet, ProfileStylePreview); the padding
 *  keeps the sections clear of the curves, and the margin lifts the foot of
 *  the oval above the bottom nav. */
/** Torn Paper: the content sheet's top is torn like its bands, not rounded,
 *  so square corners and no shadow line along it (owner, 2026-12-01). */
export const TORN_SHEET_STYLE: ViewStyle = {
  borderTopLeftRadius: 0,
  borderTopRightRadius: 0,
  shadowOpacity: 0,
  elevation: 0,
  overflow: "visible",
};

/** How round Artist's oval is at the top and the foot. */
export const OVAL_RADIUS = 190;
/** How far in the ring's second hairline sits. */
const OVAL_INNER_INSET = 6;

/**
 * Artist: everything under the name inside one tall ring, Sheer's double
 * line made big: a fine white line with a hairline just inside it
 * (OvalInnerRing), and no glass, so the veiled photo shows through
 * (owner, 2026-12-01, from the "Sheer Ring" mockup; it replaced the
 * oval of glass with a glowing accent edge).
 */
export function ovalSheetStyle(): ViewStyle {
  return {
    backgroundColor: "transparent",
    borderWidth: 1,
    borderBottomWidth: 1,
    borderColor: VEIL_INK.text,
    shadowOpacity: 0,
    elevation: 0,
    // Every corner spelt out: the sheet sets its own top corners (26–36pt),
    // and on a phone a longhand corner beats a borderRadius whatever the
    // order, which left the oval's top nearly flat (owner, 2026-12-01).
    borderTopLeftRadius: OVAL_RADIUS,
    borderTopRightRadius: OVAL_RADIUS,
    borderBottomLeftRadius: OVAL_RADIUS,
    borderBottomRightRadius: OVAL_RADIUS,
    paddingTop: 72,
    paddingHorizontal: 26,
    paddingBottom: 96,
    marginBottom: 120,
  };
}

/** The ring's second hairline, just inside ovalSheetStyle's line. Drawn first in the sheet. */
export function OvalInnerRing() {
  return <View pointerEvents="none" style={ovalInnerRingStyle} />;
}

const ovalInnerRingStyle: ViewStyle = {
  position: "absolute",
  top: OVAL_INNER_INSET,
  left: OVAL_INNER_INSET,
  right: OVAL_INNER_INSET,
  bottom: OVAL_INNER_INSET,
  borderTopLeftRadius: OVAL_RADIUS - OVAL_INNER_INSET,
  borderTopRightRadius: OVAL_RADIUS - OVAL_INNER_INSET,
  borderBottomLeftRadius: OVAL_RADIUS - OVAL_INNER_INSET,
  borderBottomRightRadius: OVAL_RADIUS - OVAL_INNER_INSET,
  borderWidth: StyleSheet.hairlineWidth,
  borderColor: VEIL_INK.line,
};

export function litSurface(card: string, accent: string, sheet: string): ViewStyle {
  const dark = isDarkColor(sheet);
  return {
    backgroundColor: card,
    borderWidth: 1.5,
    borderColor: dark ? blend(accent, "#FFFFFF", 0.2) : accent,
    borderRadius: 16,
    shadowColor: accent,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: dark ? 0.95 : 0,
    shadowRadius: 14,
    elevation: 0,
    overflow: "visible",
  };
}

/** Which of Capsule's two tones each heading's pill mark is in: they take
 *  turns, accent tint then card colour, in the order the profile draws its sections. */
const CAPSULE_MARK_TONE: Record<PageSectionKey, 0 | 1> = {
  about: 0,
  policies: 1,
  services: 0,
  policyPages: 1,
  reviews: 0,
  contact: 1,
  hours: 0,
  portfolio: 1,
  info: 0,
  specialities: 1,
  keyInfo: 0,
  faq: 1,
  aftercare: 0,
  custom: 1,
  disclaimer: 0,
};

/** Capsule's service pill: the whole row a capsule. The services take turns
 *  in the two tones, so the price list passes each row's place. */
export function capsuleServiceSurface(accent: string, sheet: string, card: string, index: number): ViewStyle {
  return {
    backgroundColor: capsuleTones(accent, sheet, card)[index % 2],
    borderWidth: 0,
    borderRadius: 45,
    shadowOpacity: 0,
    elevation: 0,
  };
}

/** Latte's foot: the deepest band of the pour (espresso; milk on a dark
 *  page), the lowest price and a Book pill in the top band's colour, which
 *  jumps to Services. It runs down over the sheet's bottom padding. */
export function LatteBookBar({
  palette,
  price,
  serviceName,
  onBook,
}: {
  palette: PageStylePalette;
  /** The lowest price on the menu, already formatted ("£22"); none yet says "Book in". */
  price?: string | undefined;
  serviceName?: string | undefined;
  onBook?: (() => void) | undefined;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const sheet = palette.pourSheet ?? palette.background;
  const bar = latteShade(palette.accent, sheet, 1);
  const top = latteShade(palette.accent, sheet, 0);
  const ink = latteInk(bar);
  return (
    <View style={[surfaceStyles.pour, surfaceStyles.pourBar, { backgroundColor: bar }]}>
      <View style={surfaceStyles.pourBarText}>
        <Text style={[surfaceStyles.pourBarPrice, { color: ink.text }]} numberOfLines={1}>{price ? tr('discover.page.fromPrice', { price }) : tr('discover.page.bookIn')}</Text>
        {serviceName ? <Text style={[surfaceStyles.pourBarSub, { color: ink.sub }]} numberOfLines={1}>{serviceName}</Text> : null}
      </View>
      <TouchableOpacity
        style={[surfaceStyles.pourBarButton, { backgroundColor: top }]}
        onPress={onBook}
        disabled={!onBook}
        accessibilityRole="button"
        accessibilityLabel={tr('beautyProfile.hello.book')}
        activeOpacity={0.85}
      >
        <Text style={[surfaceStyles.pourBarButtonText, { color: latteInk(top).text }]}>{tr('beautyProfile.hello.book')}</Text>
      </TouchableOpacity>
    </View>
  );
}

/** Raw's typewriter type: the phone's own monospaced face, so nothing new is bundled. */
export const RAW_MONO = Platform.select({ ios: "Menlo", default: "monospace" });

/** Below this contrast with the page, an accent box doesn't read as a box. */
const INK_ROW_BOX_MIN_CONTRAST = 1.5;

/** Below this, an accent is a black, grey or white rather than a colour. */
const INK_ROW_GREY_SATURATION = 0.08;

function isGreyAccent(accent: string): boolean {
  return saturation(accent) < INK_ROW_GREY_SATURATION;
}

/** Collage's and Typeset's service box: their accent, or black when the
 *  accent all but vanishes into a pale page (owner, 2026-12-02: on an
 *  all-white Collage "should make the service area black"). A grey accent
 *  takes the page's opposite instead: white boxes on a black page, black on a
 *  white one (owner, 2026-12-10: on an all-black Typeset the boxes were grey,
 *  the Black set's black lifted so it shows on the page). */
export function inkRowBox(accent: string, sheet: string): string {
  if (!isSolidHex(accent) || !isSolidHex(sheet)) return accent;
  if (isGreyAccent(accent)) return isDarkColor(sheet) ? "#FFFFFF" : "#000000";
  return !isDarkColor(sheet) && contrastRatio(accent, sheet) < INK_ROW_BOX_MIN_CONTRAST ? "#000000" : accent;
}

/** The word on Collage's square Book, which is drawn in the box's ink: their
 *  accent where it reads on that ink, or the box's own colour where it
 *  doesn't (a white accent on the white Book of a black box). */
export function inkRowBookWord(accent: string, bookFill: string, box: string): string {
  if (!isSolidHex(accent) || !isSolidHex(bookFill)) return accent;
  // A grey accent's box is the page's opposite, so its Book is the box's
  // opposite too: the word in the box's colour, never a grey.
  if (isGreyAccent(accent)) return box;
  return contrastRatio(accent, bookFill) >= 3 ? accent : box;
}

/** Glam's service boxes, rounded as its policy capsules are (policyStyles.capsule). */
export const GLAM_SERVICE_RADIUS = 22;

export function serviceCardSurface(
  style: PageStyle,
  colours: { card: string; accent: string; sheet: string; roleCard?: string | null },
): ViewStyle | null {
  const drawn = styleServiceCardSurface(style, colours);
  // Make-your-own colours on a page with no content card: every filled
  // service box is the card colour (colourParts.spreadsColoursByRole).
  return colours.roleCard && drawn && isSolidHex(drawn.backgroundColor) ? { ...drawn, backgroundColor: colours.roleCard } : drawn;
}

function styleServiceCardSurface(
  style: PageStyle,
  colours: { card: string; accent: string; sheet: string },
): ViewStyle | null {
  const flat = { borderWidth: 0, shadowOpacity: 0 } as const;
  if (style.serviceLayout === "galleryTiles") {
    // Letterhead: a square tile in a fine outline of the page's ink.
    return { ...flat, backgroundColor: "transparent", borderWidth: 1, borderColor: sheetInk(colours.sheet).border, borderRadius: 0, elevation: 0 };
  }
  if (style.serviceLayout === "blushBoxes") {
    // Blush: each box is filled or outlined in turn (blushServiceSurface, by index).
    return { ...flat, backgroundColor: "transparent", borderWidth: 0, borderRadius: 14, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "bulletinRows") {
    // Bulletin: a rounded row outlined in the page's ink.
    return { ...flat, backgroundColor: "transparent", borderWidth: 1.4, borderColor: sheetInk(colours.sheet).text, borderRadius: 12, marginBottom: 8, elevation: 0 };
  }
  if (style.serviceLayout === "cocoaRounds") {
    // Cocoa: each service straight on the band beside its round photo.
    return { ...flat, backgroundColor: "transparent", borderWidth: 0, borderRadius: 0, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "mosaicTiles") {
    // Mosaic: each tile straight on the page, its photo square-cornered.
    return { ...flat, backgroundColor: "transparent", borderWidth: 0, borderRadius: 0, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "signposts") {
    // Signpost: each service straight on the page under its sign.
    return { ...flat, backgroundColor: "transparent", borderRadius: 0, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "tonalCards") {
    // Tonal: each service on its own soft card in the wash of their colour.
    const card = isSolidHex(colours.accent) && isSolidHex(colours.sheet) ? tonalColours(colours.accent, colours.sheet).card : colours.card;
    return { ...flat, backgroundColor: card, borderRadius: TONAL_RADIUS, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "glazeRail") {
    // Glaze: each service a small white product card, no outline.
    const white = isSolidHex(colours.accent) && isSolidHex(colours.sheet) ? glazeColours(colours.accent, colours.sheet).white : "#FFFFFF";
    return { ...flat, backgroundColor: white, borderRadius: 18, borderWidth: 0, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "maisonMenu") {
    // Maison: each service a row on the page over a fine rule.
    const rule = isSolidHex(colours.accent) && isSolidHex(colours.sheet) ? maisonColours(colours.accent, colours.sheet).rule : sheetInk(colours.sheet).border;
    return { ...flat, backgroundColor: "transparent", borderRadius: 0, borderBottomWidth: 1, borderBottomColor: rule, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "blurRows") {
    // Blur: each service a row on the page over a fine rule in the ink.
    return { ...flat, backgroundColor: "transparent", borderRadius: 0, borderBottomWidth: 1, borderBottomColor: blurRule(colours.sheet), marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "priceTable") {
    // Custom's Table: each service a line of the table on the page, a fine rule under it.
    return { ...flat, backgroundColor: "transparent", borderRadius: 0, borderBottomWidth: 1, borderBottomColor: sheetInk(colours.sheet).border, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "letterBoard") {
    // Custom's Letter Board: each service a line of letters on the board, no card of its own.
    return { ...flat, backgroundColor: "transparent", borderRadius: 0, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "deck") {
    // Custom's Card Deck: the front card is solid, so the two tilted behind it
    // don't show through, with a fine edge in case it matches the page.
    const card = isSolidHex(colours.card) ? colours.card : colours.sheet;
    return { ...flat, backgroundColor: card, borderWidth: 1, borderColor: sheetInk(card).border, borderRadius: 22, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "arcPlans") {
    // Arc: three across like price plans, each a card with a fine edge.
    return { ...flat, backgroundColor: arcCardColour(colours.sheet), borderWidth: 1, borderColor: withAlpha(sheetInk(colours.sheet).text, 0.18), borderRadius: 8, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "bentoMenu") {
    // Bento: each service in full in its own rounded outlined tile, like the policies.
    const line = isSolidHex(colours.accent) && isSolidHex(colours.sheet) ? bentoColours(colours.accent, colours.sheet).line : sheetInk(colours.sheet).text;
    return { ...flat, backgroundColor: "transparent", borderWidth: 1.5, borderColor: line, borderRadius: 20, marginBottom: 8, elevation: 0 };
  }
  if (style.serviceLayout === "hazeMenu") {
    // Haze: two across, straight on the blurred page, with no box.
    return { ...flat, backgroundColor: "transparent", borderRadius: 0, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "glamRows") {
    // Glam: each service in a square box outlined and glowing in their
    // colour, the same line as the policy capsules (owner, 2026-12-13: "same
    // coloured boxes as the deposit section"). Custom's Square Boxes keep the
    // page's ink, the line of their own policy boxes.
    if (style.policies === "glamCapsules" && isSolidHex(colours.accent) && isSolidHex(colours.sheet)) {
      const line = glamLine(colours.accent, colours.sheet);
      return {
        ...flat,
        backgroundColor: "transparent",
        borderWidth: 2,
        borderColor: line,
        // Rounded like the capsules too (owner, 2026-12-13: "yes it should be rounded").
        borderRadius: GLAM_SERVICE_RADIUS,
        marginBottom: 14,
        elevation: 0,
        // The glow, as on the capsules; a clipped card would cut it off.
        overflow: "visible",
        shadowColor: line,
        shadowOpacity: 0.3,
        shadowRadius: 8,
        shadowOffset: { width: 0, height: 0 },
      };
    }
    return { ...flat, backgroundColor: "transparent", borderWidth: 1.5, borderColor: sheetInk(colours.sheet).text, borderRadius: 0, marginBottom: 14, elevation: 0 };
  }
  if (style.serviceLayout === "zineStrips") {
    // Zine: no box of its own; the torn paper strip is drawn inside the card.
    return { ...flat, backgroundColor: "transparent", borderWidth: 0, borderBottomWidth: 0, borderRadius: 0, marginBottom: 14, elevation: 0 };
  }
  if (style.serviceLayout === "salonCards") {
    // Salon: its cards and rows draw their own outlines and rules (heroes/SalonHero).
    return { ...flat, backgroundColor: "transparent", borderWidth: 0, borderBottomWidth: 0, borderRadius: 0, marginBottom: 0, elevation: 0, shadowOpacity: 0 };
  }
  if (style.serviceLayout === "teahouseRows") {
    // Teahouse: rows straight on the brown panel, a faint rule drawn between them.
    return { ...flat, backgroundColor: "transparent", borderWidth: 0, borderBottomWidth: 0, borderRadius: 0, marginBottom: 0, elevation: 0, shadowOpacity: 0 };
  }
  if (style.serviceLayout === "brandRows") {
    // Brand board: ruled rows in the services' outlined tile.
    return { ...flat, backgroundColor: "transparent", borderWidth: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: brandBoardColours(colours.sheet, colours.card, colours.accent).line, borderRadius: 0, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "linenSwipe") {
    // Linen: no box of its own; the framed photo and the words sit on the band.
    return { ...flat, backgroundColor: "transparent", borderWidth: 0, borderBottomWidth: 0, borderRadius: 0, marginBottom: 0, elevation: 0, shadowOpacity: 0 };
  }
  if (style.serviceLayout === "parlourRadios") {
    // Parlour: rows straight on the panel, as on a form.
    return { ...flat, backgroundColor: "transparent", borderRadius: 0, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "pinstripeRows") {
    // Pinstripe: an outlined box a shade paler than the page.
    const pin = pinstripeColours(colours.accent, colours.sheet);
    return { ...flat, backgroundColor: pin.card, borderWidth: 1, borderBottomWidth: 1, borderColor: pin.line, borderRadius: 0, marginBottom: 10, elevation: 0 };
  }
  if (style.serviceLayout === "afterglowCards") {
    // Afterglow: a card a shade off the page, lifted by a soft shadow.
    const glow = afterglowColours(colours.accent, colours.sheet);
    return { ...flat, backgroundColor: glow.card, borderWidth: 0, borderBottomWidth: 0, borderRadius: 2, marginBottom: 14, shadowColor: "#000000", shadowOpacity: glow.dark ? 0.35 : 0.12, shadowRadius: 9, shadowOffset: { width: 0, height: 3 }, elevation: 3 };
  }
  if (style.serviceLayout === "zebraRows") {
    // Zebra: an outlined row on paper, the outline in the ink.
    const zebra = zebraColours(colours.accent, colours.sheet);
    return { ...flat, backgroundColor: zebra.card, borderWidth: 1, borderColor: zebra.ink, borderRadius: 4, marginBottom: 8, elevation: 0 };
  }
  if (style.serviceLayout === "afterDarkArches") {
    // After Dark: the arch is the frame, so the card is the bare page.
    return { ...flat, backgroundColor: "transparent", borderWidth: 0, borderBottomWidth: 0, borderRadius: 0, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "plushPills") {
    // Plush: a rounded pill, filled in their colour or outlined in turn (plushServiceSurface, by index).
    return { ...flat, backgroundColor: "transparent", borderWidth: 0, borderRadius: 28, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "billboardList") {
    // Billboard: each service a block on one white panel, a fine rule under it.
    const billboard = billboardColours(colours.accent, colours.sheet);
    return { ...flat, backgroundColor: billboard.card, borderWidth: 0, borderRadius: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: billboard.rule, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "reelRows") {
    // Reel: each service a row on the page over a fine rule.
    return { ...flat, backgroundColor: "transparent", borderRadius: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: sheetInk(colours.sheet).border, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "statementRows") {
    // Statement: each service a row on the page under a thick rule in the ink.
    return { ...flat, backgroundColor: "transparent", borderRadius: 0, borderTopWidth: 2, borderTopColor: sheetInk(colours.sheet).text, marginBottom: 0, elevation: 0 };
  }
  if (style.serviceLayout === "inkRows") {
    // Collage: each service a rounded box in their accent.
    return { ...flat, backgroundColor: inkRowBox(colours.accent, colours.sheet), borderRadius: 12, elevation: 0 };
  }
  if (style.serviceLayout === "insertCards") {
    // Custom's Cards: each service on a small card in their card colour,
    // square-ish corners and a soft drop shadow; the inner frame and the
    // tilt are drawn by the list (insertCardTilt, InsertCardFrame).
    return {
      backgroundColor: colours.card,
      borderWidth: 0,
      borderRadius: 3,
      shadowColor: "#000000",
      shadowOffset: { width: 0, height: 6 },
      shadowOpacity: 0.1,
      shadowRadius: 10,
      elevation: 3,
    };
  }
  if (style.serviceLayout === "slots") {
    // Planner: each service a diary slot, its card on the page with an accent edge.
    return {
      backgroundColor: colours.card,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: sheetInk(colours.sheet).separator,
      borderLeftWidth: 3,
      borderLeftColor: colours.accent,
      borderRadius: 10,
      shadowOpacity: 0,
      elevation: 0,
    };
  }
  switch (style.cards) {
    case "lit":
      return litSurface(colours.card, colours.accent, colours.sheet);
    case "oval":
      // Artist: each service in a lit outline on the glass, see-through.
      return { ...litSurface(colours.card, colours.accent, colours.sheet), backgroundColor: isDarkColor(colours.sheet) ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.5)", shadowOpacity: 0 };
    case "pour": {
      // Latte: each service in a soft see-through pill on the services band.
      const band = latteBand(colours.accent, colours.sheet, "services");
      return { backgroundColor: latteGlass(band), borderWidth: 0, borderRadius: 28, shadowOpacity: 0, elevation: 0 };
    }
    case "cocoa":
      // Cocoa: straight on the band (serviceCardSurface's cocoaRounds sets the rest).
      return { backgroundColor: "transparent", borderWidth: 0, borderRadius: 0, shadowOpacity: 0, elevation: 0 };
    case "torn": {
      // Torn Paper: each service on a see-through card on the services band.
      const band = tornBand(colours.accent, colours.sheet, "services");
      return { backgroundColor: latteGlass(band), borderWidth: 0, borderRadius: 14, shadowOpacity: 0, elevation: 0 };
    }
    case "capsule":
      return capsuleServiceSurface(colours.accent, colours.sheet, colours.card, 0);
    case "thickRule":
      // Raw: each service a row on the page over a fine ink rule.
      return {
        ...flat,
        backgroundColor: "transparent",
        borderRadius: 0,
        borderTopWidth: 1,
        borderTopColor: sheetInk(colours.sheet).text,
        marginBottom: 0,
        elevation: 0,
      };
    case "print":
      // Moodboard: each service a row on the page, a hairline under it.
      return {
        ...flat,
        backgroundColor: "transparent",
        borderRadius: 0,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: sheetInk(colours.sheet).border,
        marginBottom: 0,
        elevation: 0,
      };
    case "window":
      // Desktop: each service a row in its window, a fine lilac line under it.
      return {
        ...flat,
        backgroundColor: "transparent",
        borderRadius: 0,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: "rgba(128,110,160,0.45)",
        marginBottom: 0,
      };
    case "none":
    case "open":
    case "rail":
      return {
        ...flat,
        backgroundColor: "transparent",
        borderRadius: 0,
        borderBottomWidth: StyleSheet.hairlineWidth,
        borderBottomColor: sheetInk(colours.sheet).separator,
        marginBottom: 0,
      };
    case "flat":
      return { ...flat, backgroundColor: colours.card, borderRadius: 6 };
    case "outline":
      return {
        backgroundColor: "transparent",
        borderWidth: 1.5,
        borderColor: withAlpha(barePageLineAccent(style, colours.accent, colours.sheet), 0.6),
        borderRadius: 0,
        shadowOpacity: 0,
      };
    case "paper":
      return {
        backgroundColor: colours.card,
        borderWidth: 0,
        borderRadius: 18,
        shadowColor: "#26201E",
        shadowOpacity: 0.12,
        shadowRadius: 12,
      };
    case "gloss":
      return {
        backgroundColor: blend(colours.accent, "#FFFFFF", 0.86),
        borderWidth: 1.5,
        borderColor: withAlpha(colours.accent, 0.35),
        borderRadius: 28,
      };
    // The hard shadows below are iOS shadows with no blur; Android draws the
    // outline alone (its elevation shadow can't be offset or solid).
    case "offset":
      return {
        backgroundColor: colours.card,
        borderWidth: 1.5,
        borderColor: outlineInk(colours.card),
        borderRadius: 22,
        shadowColor: blend(colours.accent, "#FFFFFF", 0.55),
        shadowOffset: { width: 4, height: 5 },
        shadowOpacity: 1,
        shadowRadius: 0,
        elevation: 0,
        // The card clips by default, which would cut the shadow off.
        overflow: "visible",
      };
    case "chunky":
      return {
        backgroundColor: colours.card,
        borderWidth: 2,
        borderColor: outlineInk(colours.card),
        borderRadius: 26,
        shadowColor: colours.accent,
        shadowOffset: { width: 4, height: 5 },
        shadowOpacity: 1,
        shadowRadius: 0,
        elevation: 0,
        // The card clips by default, which would cut the shadow off.
        overflow: "visible",
      };
    case "label":
      return { ...flat, backgroundColor: colours.card, borderWidth: 1, borderColor: outlineInk(colours.card), borderRadius: 0 };
    case "block":
      return { ...flat, backgroundColor: colours.card, borderRadius: 0, borderWidth: 2, borderColor: outlineInk(colours.card) };
    case "topRule":
      return { ...flat, backgroundColor: colours.card, borderRadius: 0, borderTopWidth: 3, borderTopColor: outlineInk(colours.card) };
    case "sheer":
      return { ...flat, ...sheerBox(colours.sheet), borderWidth: 1, borderRadius: 0 };
    case "raised":
      return {
        backgroundColor: colours.card,
        borderRadius: 3,
        borderWidth: 1,
        ...raisedEdges(colours.card),
        shadowColor: "#463428",
        shadowOffset: { width: 1, height: 4 },
        shadowOpacity: 0.12,
        shadowRadius: 8,
        // The card clips by default, which would cut the shadow off.
        overflow: "visible",
      };
    case "clipped":
      // Calling Card: a near-square card on a soft drop shadow.
      return {
        backgroundColor: colours.card,
        borderRadius: 2,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: withAlpha(colours.accent, 0.3),
        shadowColor: "#14040A",
        shadowOffset: { width: 0, height: 6 },
        shadowOpacity: 0.14,
        shadowRadius: 10,
        overflow: "visible",
      };
    case "product":
      // Boutique: a clean product tile, a fine outline and small corners.
      return {
        ...flat,
        backgroundColor: colours.card,
        borderWidth: 1,
        borderColor: withAlpha(outlineInk(colours.card), 0.14),
        borderRadius: 6,
      };
    case "ruled":
      // Gazette: classified rows straight on the page, each over a printed rule.
      return {
        ...flat,
        backgroundColor: "transparent",
        borderRadius: 0,
        borderBottomWidth: 1,
        borderBottomColor: withAlpha(sheetInk(colours.sheet).text, 0.4),
        marginBottom: 0,
      };
    case "tabbed":
      // Studio: a square solid block, no outline, like a studio's class card.
      return { ...flat, backgroundColor: colours.card, borderRadius: 0 };
    case "outlineRound":
      // Lounge: a fine dark outline and big round corners.
      return { backgroundColor: colours.card, borderWidth: 1, borderColor: outlineInk(colours.card), borderRadius: 24, shadowOpacity: 0 };
    case "soft":
      return { ...flat, backgroundColor: colours.card, borderRadius: 22 };
    case "stripes":
      // Riviera: the strips are open, so the services are plain solid cards.
      if (style.openStrips) return { ...flat, backgroundColor: colours.card, borderRadius: 18 };
      // Stripes: a fine outlined box, like the section boxes.
      return { backgroundColor: colours.card, borderWidth: 1, borderColor: stripeColours(colours.accent).line, borderRadius: 16, shadowOpacity: 0 };
    case "bow":
      return { ...flat, backgroundColor: colours.card, borderRadius: 22 };
    case "grouped":
      // Pure: a plain solid card, round corners, no shadow.
      return { ...flat, backgroundColor: colours.card, borderRadius: 18 };
    case "gridBox":
      // Grid: square, in the same fine ink outline as the section boxes.
      return { ...flat, backgroundColor: colours.card, borderRadius: 0, borderWidth: 1, borderColor: withAlpha(outlineInk(colours.card), 0.3) };
    case "pages":
      // A page: square, a fine edge, a little lift off the paper under it.
      return {
        backgroundColor: colours.card,
        borderRadius: 2,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: withAlpha(outlineInk(colours.card), 0.25),
        shadowColor: "#26201E",
        shadowOffset: { width: 2, height: 3 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
      };
    default:
      return null;
  }
}

// ── Ruled section links ──────────────────────────────────────────────────────

/**
 * Lounge's section links: the titles in tall caps between two fine rules
 * across the sheet, short dividers between them, instead of a filled pill
 * (owner, 2026-11-17, option C on https://claude.ai/artifact/L6KZ2rjSqidNWQ7r9sd8ee).
 * `onJump` is left out in Branding's preview, where the links do nothing.
 */
export function RuledJumpBar({
  sections,
  sheet,
  onJump,
  titles,
}: {
  sections: readonly PageSectionKey[];
  sheet: string;
  /** The provider's own section names (Branding → Layout). */
  titles?: SectionTitles | null | undefined;
  onJump?: ((section: PageSectionKey) => void) | undefined;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const ink = sheetInk(sheet);
  const rule = outlineInk(sheet);
  return (
    <View style={[ruledBarStyles.bar, { borderColor: rule }]}>
      {sections.map((section, index) => {
        const label = (
          <Text style={[ruledBarStyles.text, { color: ink.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {sectionLabel(titles, section).toUpperCase()}
          </Text>
        );
        return (
          <React.Fragment key={section}>
            {index > 0 ? <View style={[ruledBarStyles.divider, { backgroundColor: ink.border }]} /> : null}
            {onJump ? (
              <TouchableOpacity
                style={ruledBarStyles.item}
                onPress={() => onJump(section)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={tr('discover.page.goToA11y', { name: sectionLabel(titles, section) })}
              >
                {label}
              </TouchableOpacity>
            ) : (
              <View style={ruledBarStyles.item}>{label}</View>
            )}
          </React.Fragment>
        );
      })}
    </View>
  );
}

const ruledBarStyles = StyleSheet.create({
  // Edge to edge across the sheet's 20pt side padding.
  bar: { flexDirection: "row", borderTopWidth: 1, borderBottomWidth: 1, marginHorizontal: -20, marginBottom: 24 },
  item: { flex: 1, minHeight: 50, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  divider: { width: StyleSheet.hairlineWidth, marginVertical: 14 },
  text: { fontFamily: "LeagueGothic-Regular", fontSize: 20, lineHeight: 26, letterSpacing: 0.8 },
});

// ── Accent bands ─────────────────────────────────────────────────────────────

/** A section on a full-width band of the accent colour, heading and all:
 *  Scrapbook's Policies (with wavy edges) and Editorial's About (straight).
 *  Bleeds out of the content sheet's 20pt side padding. Content inside reads
 *  onAccentInk(palette.accent). */
export function AccentBandSection({
  section,
  palette,
  waves = true,
  children,
}: {
  section: PageSectionKey;
  palette: PageStylePalette;
  waves?: boolean;
  children: React.ReactNode;
}) {
  const { width } = useWindowDimensions();
  const fill = accentFillOf(palette);
  const ink = onAccentInk(fill);
  return (
    <View style={bandStyles.wrap}>
      {waves ? <WaveEdge color={fill} position="top" width={width} /> : null}
      <View style={[bandStyles.band, !waves && bandStyles.straight, { backgroundColor: fill }]}>
        <HeadingLine centered={palette.pageStyle ? isCentredHeading(palette.pageStyle) : false}>
          <PageSectionHeading section={section} palette={palette} color={ink.text} accentColor={ink.sub} />
        </HeadingLine>
        {children}
      </View>
      {waves ? <WaveEdge color={fill} position="bottom" width={width} /> : null}
    </View>
  );
}

const bandStyles = StyleSheet.create({
  wrap: { marginHorizontal: -20, marginBottom: 24 },
  band: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 14, marginVertical: -1 },
  straight: { paddingTop: 22, paddingBottom: 22, marginVertical: 0 },
});

/** Pinyon Script's lowercase stands taller than Great Vibes' (x-height 0.37
 *  of the size against 0.33), so its titles are set a touch smaller to match. */
const LEGEND_PINYON_SIZE = 31;

// ── About sign-off ───────────────────────────────────────────────────────────

/** Monogram: their About signed in script, "yours truly, Halo", like the
 *  close of a note. Nothing when the name gives nothing to sign with. */
export function AboutSignOff({ name, palette }: { name: string; palette: PageStylePalette }) {
  const signer = signOffName(name);
  if (!signer) return null;
  if (palette.pageStyle?.heading === "crossCaps") {
    // Crossover: "Love, Halo xx" in its handwritten face in the accent, like bbukks's "Love Bukola xx".
    const colour = accentOnSheet(palette.accent, palette.background, 3);
    return <CrossoverScript text={tr("discover.page.loveSignOff", { name: signer })} colour={colour} sheet={palette.background} style={signOffStyles.love} />;
  }
  return <Text style={withScriptRoom([signOffStyles.text, { color: sectionInk(palette).text }])}>yours truly, {signer}</Text>;
}

const signOffStyles = StyleSheet.create({
  // Room for the script's loops on both sides (RN clips outside the text box);
  // the right side room is taken back so the line still ends at the edge.
  text: { fontFamily: "PinyonScript_400Regular", fontSize: 24, lineHeight: 38, textAlign: "right", marginTop: 0, paddingHorizontal: 10, marginRight: -10 },
  love: { fontFamily: "MrsSaintDelafield-Regular", fontSize: 32, lineHeight: 50, textAlign: "right", paddingHorizontal: 14, marginRight: -6 },
});

// ── Policies ─────────────────────────────────────────────────────────────────

/** Whether this style's policy list brings its own tiles (so its section drops the card). */
export function policiesBringOwnSurface(style: PageStyle | undefined): boolean {
  const layout = style?.policies;
  return (
    layout === "boxes" || layout === "discTiles" || layout === "bubbles" || layout === "band"
    || layout === "tiles" || layout === "divided" || layout === "stickers"
    || layout === "outlined" || layout === "recessed" || layout === "ribbon" || layout === "accordion" || layout === "columns"
    || layout === "membership" || layout === "loungeGrid" || layout === "heavyColumns" || layout === "iconPairs" || layout === "boldIcons" || layout === "glamCapsules" || layout === "glamBoxes" || layout === "hazeColumns" || layout === "bentoTiles" || layout === "arcQuestions" || layout === "blurLines" || layout === "signposts" || layout === "mosaicTable" || layout === "cocoaSteps" || layout === "bulletinIcons" || layout === "blushPaper" || layout === "maisonRows" || layout === "tonalRows" || layout === "glazeRows" || layout === "plushCells" || layout === "afterDarkGrid" || layout === "zebraBoxes" || layout === "billboardCircles" || layout === "afterglowPlain" || layout === "pinstripeBoxes" || layout === "parlourRadios" || layout === "linenFolds" || layout === "teahouseRows" || layout === "salonLines" || layout === "brandTiles" || layout === "zineNotes" || layout === "dieCutNumbered" || layout === "reelCross" || layout === "ribbonBand" || layout === "checker"
  );
}

/**
 * The policy rows in the page style's layout. Classic keeps its own list
 * inside the About/Policy card, so this is only used once a style is picked.
 * `ink` is the text colour for wherever the list sits (the page, a card, or
 * the accent band).
 */
export function StyledPolicyList(props: {
  rows: PolicyDisplayRow[];
  palette: PageStylePalette;
  ink: { text: string; sub: string };
}) {
  // A long section folds the provider's own notes behind "Read more"; every
  // rule line (deposit, fees, notice) always shows (owner, 2026-12-08).
  useTranslation();
  const [open, setOpen] = useState(false);
  const fold = useMemo(() => foldPolicyNotes(props.rows), [props.rows]);
  if (!fold.folded) return <PolicyRowsLayout {...props} />;
  return (
    <View>
      <PolicyRowsLayout {...props} rows={open ? props.rows : fold.rows} />
      <TouchableOpacity
        onPress={() => {
          Haptics.selectionAsync().catch(() => {});
          setOpen(!open);
        }}
        activeOpacity={0.7}
        hitSlop={8}
        accessibilityRole="button"
        style={surfaceStyles.policyReadMore}
      >
        <Text style={[surfaceStyles.policyReadMoreText, { color: props.ink.text }]}>
          {open ? tr('common.showLess') : tr('common.readMore')}
        </Text>
      </TouchableOpacity>
    </View>
  );
}

function PolicyRowsLayout({
  rows,
  palette,
  ink,
}: {
  rows: PolicyDisplayRow[];
  palette: PageStylePalette;
  ink: { text: string; sub: string };
}) {
  const layout = palette.pageStyle?.policies ?? "hairline";
  // The accent for words in the list (a label, a numeral, a tag), moved until
  // it reads on whatever the list's ink reads on (a brown accent on Brown).
  const onPage = isSolidHex(palette.background) && isDarkColor(ink.text) === isDarkColor(sheetInk(palette.background).text);
  const listGround = onPage ? palette.background : isDarkColor(ink.text) ? "#FFFFFF" : "#000000";
  const accentText = isSolidHex(palette.accent) ? accentOnSheet(palette.accent, listGround, 3) : palette.accent;
  const square = !!palette.squareCards;
  const page = sheetInk(palette.background);
  // Custom's text font, on the policy layouts Custom uses.
  const tf = customTextStyle(palette.pageStyle);

  if (layout === "numerals") {
    // Heritage's House Rules (I, II…) and Apothecary's "Before your visit" (i., ii.).
    const lower = !!palette.pageStyle?.numeralsLower;
    return (
      <View>
        {rows.map((row, index) => (
          <View
            key={row.label}
            style={[policyStyles.numeralRow, { borderTopColor: page.separator }, index === 0 && policyStyles.hairFirst]}
          >
            <Text style={[lower ? policyStyles.numeralLower : policyStyles.numeral, { color: accentText }]}>
              {romanNumeral(index, lower)}
            </Text>
            <View style={policyStyles.numeralBody}>
              <Text style={[policyStyles.numeralLabel, { color: ink.text }]}>{row.label}</Text>
              <Text style={[policyStyles.value, { color: ink.sub }]}>{row.value}</Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, { color: ink.sub }]}>{note}</Text>
              ))}
            </View>
          </View>
        ))}
      </View>
    );
  }

  if (layout === "blushPaper") {
    // Blush: each policy under its own glowing title on a card of torn
    // watercolour paper, three across, the deposit and fees the same as the
    // rest (owner, 2026-12-14: "all the deposit sections need to look the
    // same, i don't like the ring in deposit, i like it like the rest").
    const blush = blushColours(palette.accent, palette.background);
    const wordsOf = (row: PolicyDisplayRow): string[] => [row.value, ...(row.notes ?? []), ...(row.tag ? [row.tag] : [])].filter(Boolean);
    const inThrees: PolicyDisplayRow[][] = [];
    for (let i = 0; i < rows.length; i += 3) inThrees.push(rows.slice(i, i + 3));
    return (
      <View style={policyStyles.blushWrap}>
        {inThrees.map(group => (
          <View key={group[0]!.label} style={policyStyles.blushPaperRow}>
            {group.map(row => (
              <View key={row.label} style={policyStyles.blushPaperCell}>
                <BlushTitle section="policies" custom={row.label} title={row.label} colour={blush.title} glow={blush.glow} size={15} />
                <BlushPaper colour={blush.card}>
                  {wordsOf(row).map(words => (
                    <Text key={words} style={[policyStyles.blushPaperText, { color: blush.onCard }]}>{words.toUpperCase()}</Text>
                  ))}
                </BlushPaper>
              </View>
            ))}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "dieCutNumbered") {
    // Custom's Numbered Stickers: two across on die-cut white stickers.
    return <StickerPolicies rows={rows} colours={stickerColours(accentFillOf(palette), palette.background)} />;
  }

  if (layout === "zineNotes") {
    // Zine: notes two across, outlined and taped on.
    return <ZineNotes rows={rows} colours={zineColours(accentFillOf(palette), palette.background)} />;
  }

  if (layout === "salonLines") {
    // Salon: plain lines, the label in a medium weight, then its words.
    return <SalonPolicies rows={rows} colours={salonColours(palette.accent, palette.background)} />;
  }
  if (layout === "teahouseRows") {
    // Teahouse: mint rows stacked, the name in a fixed column; their Card
    // colour with make-your-own colours.
    return <TeahousePolicies rows={rows} box={inRoleBoxes(teahousePolicyBox(teahouseColours(palette.accent, palette.background)), palette.roleCard)} />;
  }
  if (layout === "brandTiles") {
    // Brand board: tiles two across in the five colours in turn.
    return <BrandBoardPolicies rows={rows} colours={brandBoardColoursOf(palette)} />;
  }

  if (layout === "linenFolds") {
    // Linen: ruled rows numbered 01, 02…, every one open with its words.
    return (
      <LinenFolds
        rows={rows.map(row => ({ key: row.label, label: row.label, value: row.value, notes: row.notes, tag: row.tag }))}
        colours={linenColours(palette.accent, palette.background)}
        allOpen
      />
    );
  }

  if (layout === "parlourRadios") {
    // Parlour: each beside a filled round button, as on a filled-in form.
    return <ParlourPolicies rows={rows} colours={parlourColours(palette.accent, palette.background)} />;
  }

  if (layout === "pinstripeBoxes") {
    // Pinstripe: three outlined boxes, any more under "FINAL Policies".
    return <PinstripePolicies rows={rows} colours={inRoleBoxes(pinstripeColours(palette.accent, palette.background), palette.roleCard)} />;
  }

  if (layout === "afterglowPlain") {
    // Afterglow: two across, centred, straight on the page.
    return <AfterglowPolicies rows={rows} colours={afterglowColours(palette.accent, palette.background)} />;
  }

  if (layout === "billboardCircles") {
    // Billboard: two across, each under a round circle of the ink with its icon.
    return <BillboardCircles rows={rows} colours={billboardColours(accentFillOf(palette), isSolidHex(palette.background) ? palette.background : BILLBOARD_PAGE)} />;
  }

  if (layout === "zebraBoxes") {
    // Zebra: boxes two across, each icon on a small square of their colour.
    return <ZebraBoxes rows={rows} colours={inRoleBoxes(zebraColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#ECEAE7"), palette.roleCard)} />;
  }

  if (layout === "afterDarkGrid") {
    // After Dark: two across, split by fine rules, each icon in a fine circle.
    return <AfterDarkGrid rows={rows} colours={afterDarkColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#0A0909")} fill={palette.roleCard} />;
  }

  if (layout === "plushCells") {
    // Plush: boxed cells three across, each icon in a small square of their colour.
    return <PlushCells rows={rows} ink={ink.text} sub={ink.sub} colours={plushColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#0E0B0C")} />;
  }

  if (layout === "reelCross") {
    // Reel: two across, split by lines of their colour.
    return <ReelCross rows={rows} ink={ink.text} sub={ink.sub} colours={reelColours(palette.accent, isSolidHex(palette.background) ? palette.background : "#FFFFFF")} />;
  }

  if (layout === "bulletinIcons") {
    // Bulletin: thin icons four across, the name in small capitals, the words small under.
    return (
      <View style={policyStyles.bulletinGrid}>
        {rows.map(row => (
          <View key={row.label} style={policyStyles.bulletinCell}>
            <Ionicons name={row.icon} size={28} color={ink.text} />
            <Text style={[policyStyles.bulletinLabel, { color: ink.text }]}>{row.label.toUpperCase()}</Text>
            <Text style={[policyStyles.bulletinValue, { color: ink.sub }]}>{row.value}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.bulletinValue, { color: ink.sub }]}>{note}</Text>
            ))}
            {row.tag ? <Text style={[policyStyles.bulletinValue, policyStyles.bulletinTag, { color: accentText }]}>{row.tag}</Text> : null}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "cocoaSteps") {
    // Cocoa: three across, a cream circle with the icon over the name glowing
    // and the words in small capitals, the money lit up, arrows between.
    const ground = isSolidHex(palette.background) ? palette.background : "#3E2B23";
    const glow = cocoaGlow(palette.accent, ground);
    const lines: PolicyDisplayRow[][] = [];
    for (let at = 0; at < rows.length; at += 3) lines.push(rows.slice(at, at + 3));
    return (
      <View style={policyStyles.cocoaRows}>
        {lines.map(line => (
          <View key={line.map(row => row.label).join("|")} style={policyStyles.cocoaRow}>
            {line.map((row, index) => (
              <React.Fragment key={row.label}>
                {index > 0 ? <Ionicons name="chevron-forward" size={12} color={withAlpha(ink.sub, 0.6)} style={policyStyles.cocoaChevron} /> : null}
                <View style={policyStyles.cocoaStep}>
                  <View style={[policyStyles.cocoaCircle, { backgroundColor: COCOA_CREAM }]}>
                    <Ionicons name={row.icon} size={22} color={COCOA_CREAM_INK} />
                  </View>
                  <Text style={[policyStyles.cocoaLabel, glowStyle(glow, 6)]}>{row.label.toUpperCase()}</Text>
                  <CocoaMoneyText text={row.value.toUpperCase()} lit={glow} style={[policyStyles.cocoaValue, { color: ink.sub }]} />
                  {row.notes?.map(note => (
                    <CocoaMoneyText key={note} text={note.toUpperCase()} lit={glow} style={[policyStyles.cocoaValue, { color: ink.sub }]} />
                  ))}
                  {row.tag ? <Text style={[policyStyles.cocoaValue, policyStyles.cocoaTag, { color: glow }]}>{row.tag.toUpperCase()}</Text> : null}
                </View>
              </React.Fragment>
            ))}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "mosaicTable") {
    // Mosaic: three across under a fine rule, upright rules between the columns.
    return (
      <MosaicTable
        cells={rows.map(row => ({ key: row.label, label: row.label, lines: [row.value, ...(row.notes ?? [])].filter(Boolean) }))}
        ink={ink.text}
        sub={ink.sub}
        rule={mosaicRule(ink.text)}
      />
    );
  }

  if (layout === "signposts") {
    // Signpost: each policy under a cream pill on a long line, swapping sides.
    return <SignpostPolicies rows={rows} accent={isSolidHex(palette.accent) ? palette.accent : "#978672"} page={isSolidHex(palette.background) ? palette.background : "#978672"} sub={ink.sub} ownCard={palette.roleCard} />;
  }

  if (layout === "blurLines") {
    // Blur: the name in heavy capitals, its words light under it, a fine rule between.
    return <BlurPolicies rows={rows} ink={ink.text} sub={ink.sub} />;
  }

  if (layout === "arcQuestions") {
    // Arc: the title big on the left, each policy a line that opens.
    // Arc's own titles hide Policies' so it can sit here beside the questions;
    // under any other titles (a Custom page) the section already has one.
    const title = palette.pageStyle?.heading === "arcCaps" ? sectionLabel(palette.sectionTitles, "policies") : null;
    return <ArcQuestions title={title} rows={rows} ink={ink.text} sub={ink.sub} />;
  }

  if (layout === "bentoTiles") {
    // Bento: outlined tiles two across, each "1/" over the policy's name and
    // its words, with a soft glow and a heart in their colour mixed in.
    const colours = isSolidHex(palette.accent) && isSolidHex(palette.background) ? bentoColours(accentFillOf(palette), palette.background) : null;
    const line = colours?.line ?? page.text;
    const soft = colours?.soft ?? ink.sub;
    return (
      <View style={policyStyles.bentoGrid}>
        {bentoPolicyCells(rows).map((cell, index) =>
          cell.kind === "glow" ? (
            <View key="glow" style={policyStyles.bentoCell}><BentoGlow accent={palette.accent} /></View>
          ) : cell.kind === "heart" ? (
            <View key="heart" style={policyStyles.bentoCell}><BentoHeart colour={colours?.title ?? palette.accent} /></View>
          ) : (
            <View key={cell.row.label} style={[policyStyles.bentoCell, policyStyles.bentoTile, { borderColor: line }]}>
              <Text style={[policyStyles.bentoNumber, { color: ink.text }]}>{`${cell.number}/`}</Text>
              <Text style={[policyStyles.bentoLabel, { color: ink.text }]}>{cell.row.label.toLowerCase()}</Text>
              <Text style={[policyStyles.bentoValue, { color: soft }]}>{cell.row.value}</Text>
              {cell.row.notes?.map(note => (
                <Text key={note} style={[policyStyles.bentoValue, { color: soft }]}>{note}</Text>
              ))}
              {cell.row.tag ? (
                <View style={[policyStyles.tag, { backgroundColor: accentFillOf(palette) }]}>
                  <Text style={[policyStyles.tagText, { color: onAccentInk(accentFillOf(palette)).text }]}>{cell.row.tag}</Text>
                </View>
              ) : null}
            </View>
          ),
        )}
      </View>
    );
  }

  if (layout === "hazeColumns") {
    // Haze: two-up and centred, a thin capital label over each policy, a
    // fine line down between the columns, as on raehair's booking policies.
    const rule = hazeRule(ink.text);
    return (
      <View style={policyStyles.hazeGrid}>
        {rows.map((row, index) => (
          <View key={row.label} style={[policyStyles.hazeCell, index % 2 === 0 && [policyStyles.hazeCellLeft, { borderRightColor: rule }]]}>
            <Text style={[policyStyles.hazeLabel, { color: ink.text }]}>{row.label.toUpperCase()}</Text>
            <Text style={[policyStyles.hazeValue, { color: ink.sub }]}>{row.value}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.hazeValue, { color: ink.sub }]}>{note}</Text>
            ))}
            {row.tag ? (
              <View style={[policyStyles.tag, { backgroundColor: accentFillOf(palette) }]}>
                <Text style={[policyStyles.tagText, { color: onAccentInk(accentFillOf(palette)).text }]}>{row.tag}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "glamBoxes") {
    // Custom's Glam Boxes: each policy in a square box outlined in the
    // page's ink, the same box as Glam's services (owner, 2026-12-10).
    return (
      <View>
        {rows.map(row => (
          <View key={row.label} style={[policyStyles.glamBox, { borderColor: page.text }]}>
            <Text style={[policyStyles.glamBoxLabel, { color: ink.text }]}>{row.label}</Text>
            <Text style={[policyStyles.glamBoxValue, { color: ink.sub }]}>{row.value}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.glamBoxValue, { color: ink.sub }]}>{note}</Text>
            ))}
            {row.tag ? (
              <View style={[policyStyles.tag, { backgroundColor: accentFillOf(palette) }]}>
                <Text style={[policyStyles.tagText, { color: onAccentInk(accentFillOf(palette)).text }]}>{row.tag}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "glamCapsules") {
    // Glam: tall capsules outlined in the accent and glowing, the policy's
    // icon in a ringed badge on the top edge, its words in small capitals.
    const line = isSolidHex(palette.accent) && isSolidHex(palette.background) ? glamLine(palette.accent, palette.background) : palette.accent;
    // A capsule a quarter of the page holds about a sentence; longer
    // policies go two across so their small capitals stay a readable size.
    const long = rows.some(row => `${row.value} ${(row.notes ?? []).join(" ")}`.length > 110);
    return (
      <View style={policyStyles.capsuleGrid}>
        {rows.map(row => (
          <View key={row.label} style={[policyStyles.capsule, long && policyStyles.capsuleWide, { borderColor: line, shadowColor: line }]}>
            <View style={[policyStyles.capsuleBadge, { borderColor: line, backgroundColor: palette.background }]}>
              <Ionicons name={row.icon} size={15} color={line} />
            </View>
            <Text style={[policyStyles.capsuleLabel, { color: ink.text }]}>{row.label.toUpperCase()}</Text>
            <Text style={[policyStyles.capsuleValue, { color: ink.sub }]}>{row.value.toUpperCase()}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.capsuleValue, { color: ink.sub }]}>{note.toUpperCase()}</Text>
            ))}
            {row.tag ? (
              <View style={[policyStyles.tag, { backgroundColor: accentFillOf(palette) }]}>
                <Text style={[policyStyles.tagText, { color: onAccentInk(accentFillOf(palette)).text }]}>{row.tag}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "boldIcons") {
    // Statement: two-up and centred, a bold icon over the label in heavy
    // caps and the policy small under it, like wispylash's booking policies.
    return (
      <View style={[policyStyles.grid, policyStyles.boldGrid]}>
        {rows.map(row => (
          <View key={row.label} style={[policyStyles.cell, policyStyles.boldCell]}>
            <Ionicons name={row.icon} size={34} color={ink.text} />
            <Text style={[policyStyles.boldLabel, { color: ink.text }]}>{row.label.toUpperCase()}</Text>
            <Text style={[policyStyles.boldValue, { color: ink.sub }]}>{row.value}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.boldValue, { color: ink.sub }]}>{note}</Text>
            ))}
            {row.tag ? (
              <View style={[policyStyles.tag, { backgroundColor: accentFillOf(palette) }]}>
                <Text style={[policyStyles.tagText, { color: onAccentInk(accentFillOf(palette)).text }]}>{row.tag}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "iconPairs") {
    // Crossover: two-up, a spaced label over each, the policy's icon beside
    // its words, centred, like bbukks's booking policies.
    return (
      <View style={policyStyles.grid}>
        {rows.map(row => (
          <View key={row.label} style={[policyStyles.cell, policyStyles.iconPairCell]}>
            <Text style={[policyStyles.iconPairLabel, { color: ink.text }]}>{row.label}</Text>
            <View style={policyStyles.iconPairBody}>
              <Ionicons name={row.icon} size={22} color={ink.text} />
              <View style={policyStyles.iconPairText}>
                <Text style={[policyStyles.iconPairValue, { color: ink.sub }]}>{row.value}</Text>
                {row.notes?.map(note => (
                  <Text key={note} style={[policyStyles.iconPairValue, { color: ink.sub }]}>{note}</Text>
                ))}
              </View>
            </View>
            {row.tag ? (
              <View style={[policyStyles.tag, { backgroundColor: accentFillOf(palette) }]}>
                <Text style={[policyStyles.tagText, { color: onAccentInk(accentFillOf(palette)).text }]}>{row.tag}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "loungeGrid" || layout === "heavyColumns") {
    // Lounge: two-up columns straight on the page, a condensed caps label over
    // each. Collage: the same columns under a heavy wide caps label.
    // Collage centres each column under its centred title (owner,
    // 2026-12-02: "centre the policies a bit more"); Lounge stays left.
    const heavy = layout === "heavyColumns";
    const labelStyle = heavy ? policyStyles.heavyLabel : policyStyles.loungeLabel;
    const centre = heavy ? policyStyles.centredText : null;
    return (
      <View style={policyStyles.grid}>
        {rows.map(row => (
          <View key={row.label} style={[policyStyles.cell, policyStyles.loungeCell, heavy && policyStyles.centredCell]}>
            <Text style={[labelStyle, { color: ink.text }, centre]}>{row.label.toUpperCase()}</Text>
            <Text style={[policyStyles.smallValue, { color: ink.sub }, centre]}>{row.value}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.note, { color: ink.sub }, centre]}>{note}</Text>
            ))}
            {row.tag ? (
              <View style={[policyStyles.tag, heavy ? null : policyStyles.tagLeft, { backgroundColor: accentFillOf(palette) }]}>
                <Text style={[policyStyles.tagText, { color: onAccentInk(accentFillOf(palette)).text }]}>{row.tag}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "softTiles") {
    // Soft Focus: round tiles tinted with the accent, inside the section's card.
    const tile = blend(palette.accent, palette.cardBackground, isDarkColor(palette.cardBackground) ? 0.72 : 0.8);
    const tileInk = onAccentInk(tile);
    return (
      <View style={policyStyles.grid}>
        {rows.map(row => (
          <View key={row.label} style={[policyStyles.cell, policyStyles.softTile, { backgroundColor: tile }, square && policyStyles.square]}>
            <Text style={[policyStyles.softLabel, { color: tileInk.text }, tf]}>{row.label}</Text>
            <Text style={[policyStyles.smallValue, { color: tileInk.sub }, tf]}>{row.value}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.note, { color: tileInk.sub }, tf]}>{note}</Text>
            ))}
            {row.tag ? (
              <View style={[policyStyles.tag, policyStyles.tagLeft, { backgroundColor: palette.text }]}>
                <Text style={[policyStyles.tagText, { color: palette.cardBackground }]}>{row.tag}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "gentleNotes") {
    // Hush: centred notes, a small caps label over the policy in a light italic.
    return (
      <View style={policyStyles.gentleList}>
        {rows.map(row => (
          <View key={row.label} style={policyStyles.gentleRow}>
            <Text style={[policyStyles.gentleLabel, { color: ink.text }]}>{row.label.toUpperCase()}</Text>
            <Text style={[policyStyles.gentleValue, { color: ink.sub }]}>{row.value}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.note, policyStyles.centreText, { color: ink.sub }]}>{note}</Text>
            ))}
            {row.tag ? (
              <Text style={[policyStyles.gentleLabel, { color: accentText }]}>{row.tag.toUpperCase()}</Text>
            ) : null}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "pearlNotes") {
    // Stripes: rows in the outlined box, each beside a single pearl.
    return (
      <View style={policyStyles.pearlList}>
        {rows.map(row => (
          <View key={row.label} style={policyStyles.pearlRow}>
            <Pearl size={10} onDark={isDarkColor(palette.cardBackground)} style={policyStyles.pearlBullet} />
            <View style={policyStyles.numeralBody}>
              <Text style={[policyStyles.pearlLabel, { color: ink.text }]}>{row.label.toUpperCase()}</Text>
              <Text style={[policyStyles.value, { color: ink.sub }]}>{row.value}</Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, { color: ink.sub }]}>{note}</Text>
              ))}
              {row.tag ? (
                <Text style={[policyStyles.pearlLabel, { color: accentText }]}>{row.tag.toUpperCase()}</Text>
              ) : null}
            </View>
          </View>
        ))}
      </View>
    );
  }

  if (layout === "ribbonBand") {
    // Bow: one card with a satin ribbon across its top, two-up italic titles.
    const ribbon = ribbonColours(palette.accent);
    return (
      <View style={[policyStyles.ribbonBandCard, { backgroundColor: palette.cardBackground }, square && policyStyles.square]}>
        <View style={[policyStyles.ribbonBand, { backgroundColor: ribbon.satin, borderBottomColor: ribbon.edge }]} />
        <View style={[policyStyles.ribbonGrid, policyStyles.ribbonBandGrid]}>
          {rows.map(row => (
            <View key={row.label} style={policyStyles.ribbonCell}>
              <Text style={[policyStyles.bowLabel, { color: palette.text }]}>{row.label}</Text>
              <Text style={[policyStyles.smallValue, { color: palette.sub }]}>{row.value}</Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, { color: palette.sub }]}>{note}</Text>
              ))}
              {row.tag ? (
                <View style={[policyStyles.tag, policyStyles.tagLeft, { backgroundColor: ribbon.soft }]}>
                  <Text style={[policyStyles.tagText, { color: "#2E2224" }]}>{row.tag}</Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      </View>
    );
  }

  if (layout === "recessed") {
    // Embossed: a panel pressed down into the page, shaded along its top and
    // left inner edge and lit along the bottom and right, with the policies
    // as label-and-value rows inside it.
    const { high, shade } = pressEdges(palette.background);
    return (
      <View
        style={[
          policyStyles.recessed,
          {
            backgroundColor: blend(palette.background, "#000000", 0.035),
            borderTopColor: shade, borderLeftColor: shade, borderBottomColor: high, borderRightColor: high,
          },
          square && policyStyles.square,
        ]}
      >
        {rows.map((row, index) => (
          <View
            key={row.label}
            style={[policyStyles.defRow, { borderTopColor: page.separator }, index === 0 && policyStyles.hairFirst]}
          >
            <Text style={[policyStyles.recessedLabel, { color: ink.text }]}>{row.label.toUpperCase()}</Text>
            <View style={policyStyles.hairValueCol}>
              <Text style={[policyStyles.defValue, { color: ink.sub }]}>{row.value}</Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, { color: ink.sub }]}>{note}</Text>
              ))}
            </View>
          </View>
        ))}
      </View>
    );
  }

  if (layout === "numberedRules") {
    // Novel's policies: numbered paragraphs, the rule's name in small caps
    // running straight into what it says.
    return (
      <View style={policyStyles.rulesList}>
        {rows.map((row, index) => (
          <View key={row.label} style={policyStyles.ruleRow}>
            <Text style={[policyStyles.ruleNumber, { color: accentText }]}>{index + 1}</Text>
            <View style={policyStyles.numeralBody}>
              <Text style={[policyStyles.ruleText, { color: ink.sub }]}>
                <Text style={[policyStyles.ruleLabel, { color: ink.text }]}>{row.label}. </Text>
                {row.value}
              </Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, { color: ink.sub }]}>{note}</Text>
              ))}
              {row.tag ? (
                <Text style={[policyStyles.ruleTag, { color: accentText }]}>{row.tag}</Text>
              ) : null}
            </View>
          </View>
        ))}
      </View>
    );
  }

  if (layout === "definition") {
    // Gallery's visitor information: a small caps label beside each value.
    return (
      <View>
        {rows.map((row, index) => (
          <View
            key={row.label}
            style={[policyStyles.defRow, { borderTopColor: page.separator }, index === 0 && policyStyles.hairFirst]}
          >
            <Text style={[policyStyles.defLabel, { color: ink.sub }, tf]}>{row.label.toUpperCase()}</Text>
            <View style={policyStyles.hairValueCol}>
              <Text style={[policyStyles.defValue, { color: ink.text }, tf]}>{row.value}</Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, { color: ink.sub }, tf]}>{note}</Text>
              ))}
            </View>
          </View>
        ))}
      </View>
    );
  }

  if (layout === "columns") {
    // Gazette: two-up newspaper columns boxed by ink rules.
    return (
      <View style={[policyStyles.columnsGrid, { borderColor: ink.text }]}>
        {rows.map(row => (
          <View key={row.label} style={[policyStyles.columnCell, { borderColor: ink.text }]}>
            <Text style={[policyStyles.columnLabel, { color: ink.text }]}>{row.label.toUpperCase()}</Text>
            <Text style={[policyStyles.value, { color: ink.sub }]}>{row.value}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.note, { color: ink.sub }]}>{note}</Text>
            ))}
            {row.tag ? (
              <View style={[policyStyles.columnTag, { borderColor: ink.text }]}>
                <Text style={[policyStyles.columnTagText, { color: ink.text }]}>{row.tag.toUpperCase()}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "dialog") {
    // Desktop: a warning dialog, a yellow warning sign beside the policies
    // and a chrome OK under them. The OK is only the dialog's look: the
    // policies are there to read, so it isn't a button.
    return (
      <View style={policyStyles.dialog}>
        <View style={policyStyles.warnSign} accessible={false} importantForAccessibility="no-hide-descendants">
          <Svg width={34} height={30} viewBox="0 0 34 30">
            <Defs>
              <SvgLinearGradient id="osWarn" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor="#FFE27A" />
                <Stop offset="1" stopColor="#E0A400" />
              </SvgLinearGradient>
            </Defs>
            <Path d="M17 1L33 29H1Z" fill="url(#osWarn)" stroke={OS_FRAME} strokeWidth={1.2} strokeLinejoin="round" />
          </Svg>
          <Text style={policyStyles.warnMark}>!</Text>
        </View>
        <View style={policyStyles.dialogBody}>
          {rows.map(row => (
            <View key={row.label} style={policyStyles.dialogRow}>
              <Text style={[policyStyles.value, { color: ink.text }]}>
                <Text style={policyStyles.dialogLabel}>{row.label}: </Text>
                {row.value}
              </Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, { color: ink.sub }]}>{note}</Text>
              ))}
            </View>
          ))}
          <View style={policyStyles.okButton} accessible={false} importantForAccessibility="no-hide-descendants">
            <ChromeSheen radius={6} colours={OS_CHROME} />
            <Text style={policyStyles.okText}>OK</Text>
          </View>
        </View>
      </View>
    );
  }

  if (layout === "steps") {
    // Stepped: each policy in an outlined box, a condensed caps label over
    // it, the boxes lined up (owner, 2026-12-01: they used to step in from
    // the left, and asked for them aligned).
    return (
      <View style={policyStyles.steps}>
        {rows.map(row => (
          <View key={row.label} style={[policyStyles.stepBox, { borderColor: ink.text }]}>
            <Text style={[policyStyles.stepLabel, { color: ink.text }]}>{row.label.toUpperCase()}</Text>
            <Text style={[policyStyles.smallValue, { color: ink.text }]}>{row.value}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.note, { color: ink.sub }]}>{note}</Text>
            ))}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "checklist") {
    // Planner: each policy beside an empty tick box, like a to-do list
    // (owner, 2026-12-01: no icons here).
    return (
      <View style={policyStyles.checklist}>
        {rows.map(row => (
          <View key={row.label} style={policyStyles.checkRow}>
            <View style={[policyStyles.checkBox, { borderColor: ink.text }]} />
            <View style={policyStyles.checkText}>
              <Text style={[policyStyles.value, { color: ink.text }]}>
                <Text style={policyStyles.checkLabel}>{row.label}: </Text>
                {row.value}
              </Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, { color: ink.sub }]}>{note}</Text>
              ))}
            </View>
          </View>
        ))}
      </View>
    );
  }

  if (layout === "divided") {
    // Duet: a grid split by accent lines, each policy under its icon.
    const lastRowStart = rows.length - (rows.length % 2 === 0 ? 2 : 1);
    return (
      <View style={policyStyles.dividedGrid}>
        {rows.map((row, index) => (
          <View
            key={row.label}
            style={[
              policyStyles.dividedCell,
              { borderColor: palette.accent },
              index % 2 === 0 && index < rows.length - 1 && policyStyles.dividedRight,
              index < lastRowStart && policyStyles.dividedBottom,
            ]}
          >
            <Ionicons name={row.icon} size={22} color={ink.text} />
            <Text style={[policyStyles.dividedLabel, { color: ink.text }]}>{row.label.toUpperCase()}</Text>
            <Text style={[policyStyles.smallValue, policyStyles.centreText, { color: ink.sub }]}>{row.value}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.note, policyStyles.centreText, { color: ink.sub }]}>{note}</Text>
            ))}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "ribbon") {
    // Calling Card: every policy on one card, two-up, with a ribbon in the
    // accent across its top corner. The card brings its own colours.
    const labelInk = isDarkColor(palette.cardBackground) ? palette.text : (isDarkColor(palette.accent) ? palette.accent : palette.text);
    return (
      // The shadow sits on an outer box: the inner one clips the ribbon, and a
      // clipping view on iOS clips its own shadow too.
      <View style={[policyStyles.ribbonShadow, { backgroundColor: palette.cardBackground }, square && policyStyles.square]}>
      <View style={[policyStyles.ribbonCard, square && policyStyles.square]}>
        <LinearGradient
          colors={[palette.accent, blend(palette.accent, "#000000", 0.35)]}
          style={policyStyles.ribbon}
          pointerEvents="none"
        />
        <View style={policyStyles.ribbonGrid}>
          {rows.map(row => (
            <View key={row.label} style={policyStyles.ribbonCell}>
              <Text style={[policyStyles.ribbonLabel, { color: labelInk }]}>{row.label.toUpperCase()}</Text>
              <Text style={[policyStyles.value, { color: palette.sub }]}>{row.value}</Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, { color: palette.sub }]}>{note}</Text>
              ))}
              {row.tag ? (
                <View style={[policyStyles.tag, policyStyles.tagLeft, { backgroundColor: accentFillOf(palette) }]}>
                  <Text style={[policyStyles.tagText, { color: onAccentInk(accentFillOf(palette)).text }]}>{row.tag}</Text>
                </View>
              ) : null}
            </View>
          ))}
        </View>
      </View>
      </View>
    );
  }

  if (layout === "accordion") {
    return <AccordionPolicies rows={rows} ink={ink} separator={page.separator} />;
  }

  if (layout === "tonalRows") {
    // Tonal: rhode's ruled rows in bold lowercase, the open one in the ink
    // and the rest softer, on the card its section sits on.
    if (isSolidHex(palette.background) && isSolidHex(palette.accent)) {
      const tone = tonalColours(palette.accent, palette.background, palette.roleCard);
      return <AccordionPolicies rows={rows} ink={{ text: tone.ink, sub: tone.ink }} closedInk={tone.soft} separator={tone.rule} labelStyle={policyStyles.tonalLabel} labelCase="lower" />;
    }
    return <AccordionPolicies rows={rows} ink={ink} separator={page.separator} labelStyle={policyStyles.tonalLabel} labelCase="lower" />;
  }

  if (layout === "glazeRows") {
    // Glaze: the policy on the left and its words on the right over fine
    // rules; a long one (their own words) goes under its name the full width.
    const line = withAlpha(ink.text, 0.16);
    return (
      <View>
        {rows.map((row, index) => {
          const long = !!row.ownWords || row.value.length > 34;
          return (
            <View key={row.label} style={[policyStyles.glazeRow, index > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: line }, long && policyStyles.glazeRowLong]}>
              <Text style={[policyStyles.glazeLabel, { color: ink.text }, !long && policyStyles.glazeLabelSide]}>
                {row.label}
                {row.tag ? <Text style={[policyStyles.glazeTag, { color: ink.sub }]}>{`  ${row.tag}`}</Text> : null}
              </Text>
              <View style={long ? undefined : policyStyles.glazeValueSide}>
                <Text style={[policyStyles.glazeValue, { color: ink.text }, !long && policyStyles.alignRight]}>{row.value}</Text>
                {row.notes?.map(note => (
                  <Text key={note} style={[policyStyles.glazeNote, { color: ink.sub }, !long && policyStyles.alignRight]}>{note}</Text>
                ))}
              </View>
            </View>
          );
        })}
      </View>
    );
  }

  if (layout === "maisonRows") {
    // Maison: the same rows that open, in spaced capitals over its fine rules.
    const rule = isSolidHex(palette.background) && isSolidHex(palette.accent) ? maisonColours(palette.accent, palette.background).rule : page.separator;
    return <AccordionPolicies rows={rows} ink={ink} separator={rule} labelStyle={policyStyles.maisonLabel} />;
  }

  if (layout === "settingsRows") {
    // Pure: like a phone's settings list, the label on the left and the
    // policy on the right, a fine line between rows.
    const line = withAlpha(ink.text, 0.12);
    return (
      <View>
        {rows.map((row, index) => (
          <View
            key={row.label}
            style={[policyStyles.settingsRow, index > 0 && [policyStyles.settingsRule, { borderTopColor: line }]]}
          >
            <Text style={[policyStyles.settingsLabel, { color: ink.sub }]}>{row.label}</Text>
            <View style={[policyStyles.hairValueCol, policyStyles.settingsValueCol]}>
              <Text style={[policyStyles.settingsValue, { color: ink.text }]}>{row.value}</Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, policyStyles.alignRight, { color: ink.sub }]}>{note}</Text>
              ))}
              {row.tag ? <Text style={[policyStyles.settingsTag, { color: ink.text }]}>{row.tag}</Text> : null}
            </View>
          </View>
        ))}
      </View>
    );
  }

  if (layout === "gridCells") {
    // Grid: two-up cells split by fine lines, a small caps label over each policy.
    const line = withAlpha(ink.text, 0.22);
    return (
      <View style={policyStyles.gridCells}>
        {rows.map((row, index) => (
          <View
            key={row.label}
            style={[
              policyStyles.gridCell,
              { borderColor: line },
              index % 2 === 0 ? policyStyles.gridCellLeft : policyStyles.gridCellRight,
              index >= 2 && policyStyles.gridCellBelow,
            ]}
          >
            <Text style={[policyStyles.gridLabel, { color: ink.sub }]}>{row.label.toUpperCase()}</Text>
            <Text style={[policyStyles.smallValue, { color: ink.text }]}>{row.value}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.note, { color: ink.sub }]}>{note}</Text>
            ))}
            {row.tag ? <Text style={[policyStyles.gridLabel, policyStyles.gridTag, { color: ink.text }]}>{row.tag.toUpperCase()}</Text> : null}
          </View>
        ))}
      </View>
    );
  }

  if (layout === "hairline" || layout === "rows") {
    return (
      <View>
        {rows.map((row, index) => (
          <View
            key={row.label}
            style={[policyStyles.hairRow, { borderTopColor: page.separator }, index === 0 && policyStyles.hairFirst]}
          >
            <Text style={[policyStyles.hairLabel, { color: ink.text }, tf]}>{row.label}</Text>
            <View style={policyStyles.hairValueCol}>
              <Text style={[policyStyles.hairValue, { color: ink.sub }, tf]}>{row.value}</Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, policyStyles.alignRight, { color: ink.sub }, tf]}>{note}</Text>
              ))}
            </View>
          </View>
        ))}
      </View>
    );
  }

  if (layout === "circleRow") {
    // Artist: every policy in one straight row, each under its circle, the
    // same width whatever it says; the row swipes sideways when there are
    // more than fit, and the next circle peeking at the edge says so.
    const circleAccent = barePageLineAccent(palette.pageStyle, palette.accent, palette.background);
    return (
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={policyStyles.circleRow}
      >
        {rows.map(row => (
          <View key={row.label} style={[policyStyles.circleCell, policyStyles.circleRowCell]}>
            <View style={[policyStyles.outlineCircle, { borderColor: withAlpha(circleAccent, 0.6) }]}>
              <Ionicons name={row.icon} size={22} color={circleAccent} />
            </View>
            <Text style={[policyStyles.capsLabel, policyStyles.centreText, { color: accentText }]}>{row.label.toUpperCase()}</Text>
            <Text style={[policyStyles.smallValue, policyStyles.centreText, { color: ink.sub }]}>{row.value}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.note, policyStyles.centreText, { color: ink.sub }]}>{note}</Text>
            ))}
            {row.tag ? (
              <View style={[policyStyles.tag, { backgroundColor: accentFillOf(palette) }]}>
                <Text style={[policyStyles.tagText, { color: onAccentInk(accentFillOf(palette)).text }]}>{row.tag}</Text>
              </View>
            ) : null}
          </View>
        ))}
      </ScrollView>
    );
  }

  return (
    <View style={[policyStyles.grid, layout === "circles" && policyStyles.circlesGrid]}>
      {rows.map((row, index) => {
        const tag = row.tag ? (
          <View style={[policyStyles.tag, { backgroundColor: accentFillOf(palette) }]}>
            <Text style={[policyStyles.tagText, { color: onAccentInk(accentFillOf(palette)).text }]}>{row.tag}</Text>
          </View>
        ) : null;
        const notes = row.notes?.map(note => (
          <Text key={note} style={[policyStyles.note, { color: ink.sub }, layout !== "boxes" && policyStyles.centreText, tf]}>{note}</Text>
        ));

        if (layout === "boxes") {
          return (
            <View
              key={row.label}
              style={[policyStyles.cell, policyStyles.box, { borderColor: page.border }, square && policyStyles.square]}
            >
              <View style={policyStyles.boxLabelRow}>
                <Text style={[policyStyles.capsLabel, { color: ink.sub }, tf]}>{row.label.toUpperCase()}</Text>
                {tag}
              </View>
              <Text style={[policyStyles.value, { color: ink.text }, tf]}>{row.value}</Text>
              {notes}
            </View>
          );
        }

        if (layout === "checker") {
          // Established: square tiles in the ink, filled and outlined in a
          // checkerboard (filled, outlined / outlined, filled), spaced caps over each.
          const filled = index % 4 === 0 || index % 4 === 3;
          const text = filled ? palette.background : ink.text;
          return (
            <View key={row.label} style={[policyStyles.cell, policyStyles.checker, { borderColor: ink.text }, filled && { backgroundColor: ink.text }]}>
              <Text style={[policyStyles.checkerLabel, { color: text }]}>{row.label.toUpperCase()}</Text>
              <Text style={[policyStyles.smallValue, policyStyles.centreText, { color: text }]}>{row.value}</Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, policyStyles.centreText, { color: text }]}>{note}</Text>
              ))}
              {tag}
            </View>
          );
        }

        if (layout === "outlined") {
          // Sheer: square hairline boxes, a fine icon over thin serif caps.
          return (
            <View key={row.label} style={[policyStyles.cell, policyStyles.outlined, sheerBox(palette.background)]}>
              <Ionicons name={row.icon} size={22} color={ink.text} />
              <Text style={[policyStyles.outlinedLabel, { color: ink.text }]}>{row.label.toUpperCase()}</Text>
              <Text style={[policyStyles.smallValue, policyStyles.centreText, { color: ink.sub }]}>{row.value}</Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, policyStyles.centreText, { color: ink.sub }]}>{note}</Text>
              ))}
              {tag}
            </View>
          );
        }

        if (layout === "discTiles") {
          return (
            <View key={row.label} style={[policyStyles.cell, policyStyles.discCell]}>
              <View style={[policyStyles.disc, { backgroundColor: palette.text }]}>
                <Ionicons name={row.icon} size={18} color={palette.cardBackground} />
              </View>
              <View style={[policyStyles.discTile, { backgroundColor: palette.cardBackground }, square && policyStyles.square]}>
                <Text style={[policyStyles.capsLabel, policyStyles.centreText, { color: palette.text }]}>{row.label.toUpperCase()}</Text>
                <Text style={[policyStyles.smallValue, policyStyles.centreText, { color: palette.sub }]}>{row.value}</Text>
                {row.notes?.map(note => (
                  <Text key={note} style={[policyStyles.note, policyStyles.centreText, { color: palette.sub }]}>{note}</Text>
                ))}
                {tag}
              </View>
            </View>
          );
        }

        if (layout === "circles") {
          const circleAccent = barePageLineAccent(palette.pageStyle, palette.accent, palette.background);
          return (
            <View key={row.label} style={[policyStyles.cell, policyStyles.circleCell, policyStyles.circlePairCell]}>
              <View style={[policyStyles.outlineCircle, { borderColor: withAlpha(circleAccent, 0.6) }]}>
                <Ionicons name={row.icon} size={22} color={circleAccent} />
              </View>
              <Text style={[policyStyles.capsLabel, policyStyles.centreText, { color: accentText }]}>{row.label.toUpperCase()}</Text>
              <Text style={[policyStyles.smallValue, policyStyles.centreText, { color: ink.sub }]}>{row.value}</Text>
              {notes}
              {tag}
            </View>
          );
        }

        if (layout === "tiles") {
          // Editorial: tiles tinted with the accent.
          return (
            <View
              key={row.label}
              style={[policyStyles.cell, policyStyles.tile, { backgroundColor: withAlpha(palette.accent, 0.1) }, square && policyStyles.square]}
            >
              <View style={policyStyles.boxLabelRow}>
                <Text style={[policyStyles.tileLabel, { color: ink.text }]}>{row.label.toUpperCase()}</Text>
                {tag}
              </View>
              <Text style={[policyStyles.value, { color: ink.sub }]}>{row.value}</Text>
              {notes}
            </View>
          );
        }

        if (layout === "membership") {
          // Studio: square tiles like a studio's price plans, cycling blush,
          // the card colour and a deep shade of the accent.
          const index = rows.indexOf(row);
          const fills = [blend(palette.accent, "#FFFFFF", 0.72), palette.cardBackground, blend(palette.accent, "#000000", 0.35)];
          const fill = fills[index % 3]!;
          const tileInk = onAccentInk(fill);
          return (
            <View key={row.label} style={[policyStyles.cell, policyStyles.membership, { backgroundColor: fill }]}>
              <Text style={[policyStyles.membershipLabel, { color: tileInk.text }]}>{row.label.toUpperCase()}</Text>
              <Text style={[policyStyles.smallValue, policyStyles.centreText, { color: tileInk.sub }]}>{row.value}</Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, policyStyles.centreText, { color: tileInk.sub }]}>{note}</Text>
              ))}
              {row.tag ? (
                <View style={[policyStyles.membershipTag, { borderColor: tileInk.text }]}>
                  <Text style={[policyStyles.membershipTagText, { color: tileInk.text }]}>{row.tag.toUpperCase()}</Text>
                </View>
              ) : null}
            </View>
          );
        }

        if (layout === "stickers") {
          // Groovy: filled tiles, each tilted a little, cycling through the accent,
          // a pale accent, an outlined card and the ink.
          const index = rows.indexOf(row);
          const fills = [palette.accent, blend(palette.accent, "#FFFFFF", 0.7), palette.cardBackground, page.text];
          const fill = fills[index % 4]!;
          const stickerInk = onAccentInk(fill);
          return (
            <View
              key={row.label}
              style={[
                policyStyles.cell,
                policyStyles.sticker,
                { backgroundColor: fill, transform: [{ rotate: index % 2 === 0 ? "-2deg" : "2deg" }] },
                index % 4 === 2 && { borderWidth: 2, borderColor: outlineInk(fill) },
                square && policyStyles.square,
              ]}
            >
              <Text style={[policyStyles.stickerLabel, { color: stickerInk.text }]}>{row.label.toLowerCase()}</Text>
              <Text style={[policyStyles.smallValue, { color: stickerInk.sub }]}>{row.value}</Text>
              {row.notes?.map(note => (
                <Text key={note} style={[policyStyles.note, { color: stickerInk.sub }]}>{note}</Text>
              ))}
              {tag}
            </View>
          );
        }

        if (layout === "band") {
          return (
            <View key={row.label} style={[policyStyles.cell, policyStyles.circleCell]}>
              <Ionicons name={row.icon} size={26} color={ink.text} />
              <Text style={[policyStyles.capsLabel, policyStyles.centreText, { color: ink.text }]}>{row.label.toUpperCase()}</Text>
              <Text style={[policyStyles.smallValue, policyStyles.centreText, { color: ink.sub }]}>{row.value}</Text>
              {notes}
              {tag}
            </View>
          );
        }

        // bubbles
        return (
          <View
            key={row.label}
            style={[
              policyStyles.cell,
              policyStyles.bubble,
              { backgroundColor: palette.cardBackground, borderColor: withAlpha(palette.accent, 0.35) },
              square && policyStyles.square,
            ]}
          >
            <Text style={[policyStyles.bubbleLabel, { color: accentText }]}>{row.label}</Text>
            <Text style={[policyStyles.smallValue, policyStyles.centreText, { color: palette.sub }]}>{row.value}</Text>
            {row.notes?.map(note => (
              <Text key={note} style={[policyStyles.note, policyStyles.centreText, { color: palette.sub }]}>{note}</Text>
            ))}
            {tag}
          </View>
        );
      })}
    </View>
  );
}

/**
 * Boutique's policies: rows that open and close like a shop's "Delivery &
 * returns". The first is open so a client sees how it works without tapping.
 */
function AccordionPolicies({
  rows,
  ink,
  separator,
  labelStyle,
  labelCase = "upper",
  closedInk,
}: {
  rows: PolicyDisplayRow[];
  ink: { text: string; sub: string };
  separator: string;
  /** A style's own lettering for the row names (Maison's spaced capitals). */
  labelStyle?: TextStyle;
  /** The row names in capitals (the usual) or lowercase (Tonal). */
  labelCase?: "upper" | "lower";
  /** The closed rows' names, softer than the open one's (Tonal). */
  closedInk?: string;
}) {
  const [open, setOpen] = useState<string | null>(rows[0]?.label ?? null);
  return (
    <View style={[policyStyles.accordion, { borderBottomColor: separator }]}>
      {rows.map(row => {
        const isOpen = open === row.label;
        return (
          <View key={row.label} style={[policyStyles.accordionRow, { borderTopColor: separator }]}>
            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setOpen(isOpen ? null : row.label)}
              style={policyStyles.accordionHead}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              accessibilityLabel={row.label}
            >
              <Text style={[policyStyles.accordionLabel, labelStyle, { color: isOpen ? ink.text : closedInk ?? ink.text }]}>{labelCase === "lower" ? row.label.toLowerCase() : row.label.toUpperCase()}</Text>
              <Ionicons name={isOpen ? "remove" : "add"} size={18} color={isOpen ? ink.text : closedInk ?? ink.text} />
            </TouchableOpacity>
            {isOpen ? (
              <View style={policyStyles.accordionBody}>
                <Text style={[policyStyles.value, { color: ink.sub }]}>{row.value}</Text>
                {row.notes?.map(note => (
                  <Text key={note} style={[policyStyles.note, { color: ink.sub }]}>{note}</Text>
                ))}
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const headingStyles = StyleSheet.create({
  arcHidden: { height: 0, overflow: "hidden" },
  // Velvet: the pill and its two weights of caps.
  velvetPill: { alignSelf: "center", borderWidth: 1.2, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5 },
  velvetText: { fontSize: 13, lineHeight: 18, letterSpacing: 1.2 },
  velvetLead: { fontFamily: "Jost-Light" },
  velvetName: { fontFamily: "Montserrat-Medium" },
  // Serenade: the same pill, a little less padding so the script's loops keep it the same height.
  scriptPill: { alignSelf: "center", borderWidth: 1.2, borderRadius: 999, paddingHorizontal: 16, paddingVertical: 1 },
  // Typeset with script titles: the pill sits on the open page, so it needs room under it.
  scriptPillOpen: { marginBottom: 14 },
  scriptTabText: { fontFamily: "GreatVibes_400Regular", fontSize: 21, lineHeight: 27, paddingHorizontal: 4 },
  // Raw, Lookbook and Cover Story (2026-11-29).
  rawRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12, marginBottom: 12, alignSelf: "stretch" },
  rawTitle: { fontFamily: "Archivo-ExtraBold", fontSize: 15, lineHeight: 19, letterSpacing: 0.2, flexShrink: 1 },
  rawNumber: { fontFamily: RAW_MONO, fontSize: 12, lineHeight: 19 },
  lookStack: { marginBottom: 14 },
  lookLabel: { fontFamily: "HankenGrotesk-Medium", fontSize: 9, lineHeight: 12, letterSpacing: 4 },
  lookTitle: { fontFamily: "Bellefair-Regular", fontSize: 26, lineHeight: 32, letterSpacing: 4, marginTop: 2 },
  mastStack: { alignSelf: "stretch", marginBottom: 14 },
  mastTitle: { fontFamily: "Gloock-Regular", fontSize: 30, lineHeight: 38 },
  mastThick: { height: 3, marginTop: 4 },
  mastThin: { height: 1, marginTop: 2 },
  twoToneWrap: { marginBottom: 14 },
  twoTone: { fontFamily: "LeagueSpartan-ExtraBold", fontSize: 40, lineHeight: 42, letterSpacing: -1, paddingTop: 4 },
  enjoyWrap: { alignItems: "center", marginBottom: 16 },
  enjoyLead: { fontFamily: "Manrope-Bold", fontSize: 11, letterSpacing: 7, marginBottom: 2, paddingLeft: 7 },
  enjoyTitle: { fontFamily: "Oswald-Bold", fontSize: 38, lineHeight: 48, letterSpacing: 0.5 },
  slantWrap: { alignItems: "center", marginBottom: 16 },
  slantOver: { fontFamily: "Manrope-Bold", fontSize: 9, letterSpacing: 4, marginBottom: 4, paddingLeft: 4 },
  slantTitle: { fontFamily: "Archivo-ExtraBold", fontSize: 24, lineHeight: 32, letterSpacing: -0.3, transform: [{ skewX: "-10deg" }] },
  plain: { fontFamily: "BakbakOne-Regular", fontSize: 20, marginBottom: 16 },
  custom: { marginBottom: 12 },
  customCentred: { textAlign: "center" },
  customText: { marginBottom: 0 },
  customRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  customNumber: { fontFamily: "Jura-VariableFont_wght", fontWeight: "700", fontSize: 13, letterSpacing: 1 },
  customRule: { width: 22, height: 1 },
  customBar: { width: 30, height: 3, borderRadius: 2, marginTop: 8 },
  customStackCentred: { alignItems: "center" },
  customScript: { fontFamily: "PinyonScript_400Regular", fontSize: 28, lineHeight: 40, paddingHorizontal: 6, marginBottom: -6 },
  customLegend: { paddingHorizontal: 12, marginBottom: 0 },
  bigLower: { fontFamily: "Syne_700Bold", fontSize: 38, lineHeight: 49, letterSpacing: -1.2, marginBottom: 14 },
  pairRow: { flexDirection: "row", alignItems: "baseline", justifyContent: "center", gap: 6, marginBottom: 14 },
  script: { fontFamily: "PinyonScript_400Regular", fontSize: 32, lineHeight: 47, paddingHorizontal: 6 },
  serif: { fontFamily: "PlayfairDisplay_700Bold", fontSize: 24, lineHeight: 32 },
  capsRow: { flexDirection: "row", alignItems: "baseline", gap: 4, marginBottom: 12 },
  centerRow: { justifyContent: "center" },
  // Each style has a heading face of its own: Syne (Cover), Pinyon + Playfair
  // (Arch), Limelight (Framed), Bebas Neue + Sacramento (Scrapbook), Tenor Sans
  // (Spa), Shrikhand (Glossy).
  caps: { fontFamily: "BebasNeue_400Regular", fontSize: 32, lineHeight: 41, letterSpacing: 0.5 },
  capsScript: { fontFamily: "Sacramento_400Regular", fontSize: 34, lineHeight: 50, paddingHorizontal: 6 },
  spaced: { fontFamily: "TenorSans_400Regular", fontSize: 11, letterSpacing: 4, textAlign: "center", marginBottom: 16 },
  bubbly: { fontFamily: "Shrikhand_400Regular", fontSize: 26, lineHeight: 34, textAlign: "center", marginBottom: 12 },
  legend: { fontFamily: "Limelight_400Regular", fontSize: 20, lineHeight: 28, paddingHorizontal: 12 },
  plannerRow: { flexDirection: "row", alignItems: "flex-end", alignSelf: "stretch", gap: 10, borderBottomWidth: StyleSheet.hairlineWidth * 2, marginBottom: 12 },
  // Room either side for the loops (RN clips outside the text box), the left taken back.
  plannerTitle: { fontFamily: "GreatVibes_400Regular", fontSize: 34, lineHeight: 52, paddingHorizontal: 10, marginLeft: -10, flexShrink: 1 },
  plannerLabel: { marginLeft: "auto", flexShrink: 0, fontFamily: "JosefinSans_600SemiBold", fontSize: 9, lineHeight: 13, letterSpacing: 2.2, paddingBottom: 9 },
  swashStack: { alignItems: "center", alignSelf: "stretch", marginBottom: 10 },
  // Loops past the letters: a 1.5x line and room either side (RN clips outside the box).
  swashTitle: { fontFamily: "GreatVibes_400Regular", fontSize: 44, lineHeight: 66, paddingHorizontal: 18, textAlign: "center" },
  swashLine: { marginTop: -12 },
  // Great Vibes needs the taller line for its loops; pulled up so the line
  // runs through the middle of the word, not over its head.
  // A taller line again for its loops (half the extra taken back off the top).
  galleryBand: { flexGrow: 1, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, paddingHorizontal: 14, paddingVertical: 11 },
  galleryTitle: { fontFamily: "GildaDisplay-Regular", fontSize: 14, lineHeight: 20, letterSpacing: 4.5, flexShrink: 1 },
  galleryNumber: { fontFamily: "HankenGrotesk-Medium", fontSize: 9.5, lineHeight: 14, letterSpacing: 2 },
  // Outline: the box sits across the frame's top line (legendWrap pins it 16 above the line; the box is about 40 tall).
  tabBox: { alignSelf: "center", flexDirection: "row", alignItems: "baseline", gap: 10, borderWidth: 1, paddingHorizontal: 12, marginTop: -4, maxWidth: "92%" },
  tabScript: { flexShrink: 1, fontFamily: "MrsSaintDelafield-Regular", fontSize: 30, lineHeight: 40, paddingRight: 4 },
  tabCaps: { flexShrink: 1, fontFamily: "LeagueGothic-Regular", fontSize: 27, lineHeight: 36, letterSpacing: 1 },
  tabScriptHalf: { fontSize: 23, lineHeight: 32 },
  tabCapsHalf: { fontSize: 20, lineHeight: 28 },
  scriptLegend: { fontFamily: "GreatVibes_400Regular", fontSize: 34, lineHeight: 52, marginTop: -11, paddingHorizontal: 16 },
  // 2026-11-14 styles: League Spartan (Editorial), Libre Baskerville italic +
  // Cinzel (Heritage), Ms Madi + Montserrat (Duet), Fraunces (Groovy),
  // Instrument Serif (Gallery), Marcellus (Apothecary): no two styles share a face.
  ruledRow: { flexDirection: "row", alignItems: "center", gap: 12, marginBottom: 14 },
  rule: { flex: 1, height: StyleSheet.hairlineWidth * 2, minWidth: 12 },
  dotLight: { fontFamily: "LeagueSpartan-Light", fontSize: 26, lineHeight: 34, flexShrink: 1 },
  dotBold: { fontFamily: "LeagueSpartan-ExtraBold" },
  stack: { alignItems: "center", marginBottom: 14 },
  shortRuleRow: { flexDirection: "row", alignItems: "center", gap: 12 },
  shortRule: { width: 36, height: 1 },
  heritageScript: { fontFamily: "LibreBaskerville-Italic", fontSize: 20, lineHeight: 30 },
  heritageCaps: { fontFamily: "Cinzel-Bold", fontSize: 20, letterSpacing: 4, marginTop: 2, textAlign: "center" },
  // Script swashes reach past the text box and get clipped at its edges, so
  // the word has room either side.
  layeredScript: { fontFamily: "MsMadi-Regular", fontSize: 54, lineHeight: 79, paddingHorizontal: 16 },
  // Overlaps the script's foot. Tuned by the owner on 2026-11-15: -32 too
  // much, -12 too far apart, -17 and -20 wanted the script a bit lower.
  layeredCaps: { fontFamily: "Montserrat-ExtraBold", fontSize: 21, letterSpacing: 1, marginTop: -24, textAlign: "center" },
  groovyWrap: { marginBottom: 14 },
  groovy: { fontFamily: "Fraunces-SoftBlackItalic", fontSize: 36, lineHeight: 47, letterSpacing: -0.8 },
  serifTitle: { fontFamily: "InstrumentSerif-Regular", fontSize: 32, lineHeight: 41, marginBottom: 14 },
  labelCaps: { fontFamily: "MarcellusSC-Regular", fontSize: 14, letterSpacing: 4 },
  // Quiet's own face, so it no longer reads as Apothecary (owner, 2026-11-15).
  quietCaps: { fontFamily: "JosefinSans_600SemiBold", fontSize: 14, lineHeight: 20, letterSpacing: 4, flexShrink: 1 },
  // Calling Card's engraved caps (Forum), its own face.
  engravedCaps: { fontFamily: "Forum-Regular", fontSize: 19, lineHeight: 25, letterSpacing: 4, flexShrink: 1 },
  shopSerif: { fontFamily: "DMSerifDisplay-Regular", fontSize: 28, lineHeight: 37, marginBottom: 12 },
  // Ms Madi draws small for its size, and its loops need the tall line.
  // Its loops reach outside the letters: a tall line and room either side so
  // nothing is cut off (owner, 2026-11-23).
  neonScript: { fontFamily: "MsMadi-Regular", fontSize: 44, lineHeight: 68, paddingHorizontal: 8, marginBottom: 2, includeFontPadding: false },
  neonWrap: { alignSelf: "flex-start", marginLeft: -8 },
  captionCaps: { fontFamily: "Jost-Light", fontSize: 11, letterSpacing: 4 },
  pourSerif: { fontFamily: "InstrumentSerif-Regular", fontSize: 26, lineHeight: 32, marginBottom: 10 },
  pillMarkRow: { flexDirection: "row", alignItems: "center", gap: 8, marginBottom: 12 },
  pillMark: { width: 18, height: 8, borderRadius: 999 },
  pillMarkTitle: { fontFamily: "Figtree-SemiBold", fontSize: 18, lineHeight: 24 },
  // Gazette: Oswald, between a thick rule and a thin one.
  newsRule: { borderTopWidth: 4, borderBottomWidth: 1, paddingTop: 4, paddingBottom: 3, marginBottom: 12, alignSelf: "stretch" },
  newsTitle: { fontFamily: "Oswald-Bold", fontSize: 24, lineHeight: 31, letterSpacing: 0.3 },
  // Studio: the title in Young Serif caps, the face of the business name in
  // the hero (owner, 2026-11-16), with an Ephesis lead word. The line is set
  // for the script (≥1.45× its size) so its loops aren't cropped.
  chunkyCaps: { fontFamily: "YoungSerif-Regular", fontSize: 28, lineHeight: 50, letterSpacing: 0.6, textAlign: "center", paddingHorizontal: 8 },
  chunkyScript: { fontFamily: "Ephesis-Regular", fontSize: 34, letterSpacing: 0 },
  // The demure set (2026-11-16): League Gothic (Lounge), Archivo (Soft Focus),
  // Hanken Grotesk (Hush), Castoro (Stripes), Sorts Mill Goudy (Bow).
  loungeKicker: { fontFamily: "HankenGrotesk-Medium", fontSize: 10, lineHeight: 14, letterSpacing: 3.4, textAlign: "center", marginBottom: 2 },
  loungeCaps: { fontFamily: "LeagueGothic-Regular", fontSize: 32, lineHeight: 41, letterSpacing: 0.6, textAlign: "center" },
  appBold: { fontFamily: "Manrope-Bold", fontSize: 19, lineHeight: 26, letterSpacing: -0.2, marginBottom: 12 },
  gridRow: { flexDirection: "row", alignItems: "baseline", gap: 10, marginBottom: 12 },
  gridNumber: { fontFamily: "Manrope-Bold", fontSize: 12, letterSpacing: 0.4 },
  gridTitle: { marginBottom: 0, flexShrink: 1 },
  softCaps: { fontFamily: "Archivo-ExtraBold", fontSize: 15, lineHeight: 20, letterSpacing: -0.1, marginBottom: 12 },
  hushRule: { fontFamily: "HankenGrotesk-Medium", fontSize: 10, lineHeight: 14, letterSpacing: 3.2, flexShrink: 1 },
  stripeCaps: { fontFamily: "Castoro-Regular", fontSize: 15, lineHeight: 20, letterSpacing: 4, textAlign: "center" },
  bowTitle: { fontFamily: "SortsMillGoudy-Italic", fontSize: 25, lineHeight: 34, textAlign: "center", marginTop: 2 },
  // Novel: IM Fell English, an old book face no other style uses.
  chapterNumber: { fontFamily: "IMFellEnglishSC-Regular", fontSize: 13, lineHeight: 17, letterSpacing: 3.6 },
  chapterTitle: { fontFamily: "IMFellEnglish-Italic", fontSize: 28, lineHeight: 37, textAlign: "center", marginBottom: 2 },
  condensedWrap: { marginBottom: 14 },
  condensed: { fontFamily: "Anton-Regular", fontSize: 38, lineHeight: 49, letterSpacing: 0.3 },
  condensedBar: { width: 36, height: 5, marginTop: 4 },
  embossWrap: { alignSelf: "stretch", marginBottom: 14 },
  // Libre Caslon Display's caps are tall: 1.28x keeps their tops whole.
  embossCaps: { fontFamily: "GildaDisplay-Regular", fontSize: 28, lineHeight: 37, letterSpacing: 2, textAlign: "center" },
  indexRow: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 14 },
  indexNumber: { fontFamily: "Gloock-Regular", fontSize: 15 },
  indexRule: { width: 22, height: 1.5 },
  indexTitle: { fontFamily: "Gloock-Regular", fontSize: 28, lineHeight: 36, flexShrink: 1 },
  // Sheer (round 4): Bellefair, thin and widely spaced.
  silverTitle: { alignSelf: "stretch", marginBottom: 6 },
  // Bodoni has no italic here, so the italic word is Cormorant's.
  osTitle: { fontFamily: "Montserrat-ExtraBold", fontSize: 15, lineHeight: 22, letterSpacing: 0.6, marginBottom: 12 },
  railCaps: { fontFamily: "Anton-Regular", fontSize: 26, lineHeight: 34, letterSpacing: 1.6, marginBottom: 12 },
  // Anton's full line (1.51) or iOS clips its tops; the room is taken back with margins.
  objectRow: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 10, paddingBottom: 8, marginBottom: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  objectTitle: { flex: 1, fontFamily: "Anton-Regular", fontSize: 34, lineHeight: 42 },
  objectMark: { flexDirection: "row", alignItems: "center", gap: 6, paddingBottom: 6 },
  objectNumber: { fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 11, letterSpacing: 1.6, opacity: 0.7 },
  dollTitle: { alignSelf: "stretch", marginBottom: 6 },
  stickerCaps: { fontFamily: "BricolageGrotesque-ExtraBold", fontSize: 19, lineHeight: 26, letterSpacing: 0.4, marginBottom: 14 },
  stickerUnderline: { textDecorationLine: "underline" },
  chromeRow: { flexDirection: "row", alignItems: "center", alignSelf: "stretch", gap: 12, marginBottom: 14 },
  chromeLine: { flex: 1, height: 2, borderRadius: 1, minWidth: 18 },
  chromeTitle: { fontFamily: "CormorantGaramond-MediumItalic", fontSize: 30, lineHeight: 40, paddingHorizontal: 4, flexShrink: 1 },
  collageStack: { alignItems: "center", alignSelf: "stretch", marginBottom: 14 },
  collageOverline: { fontFamily: "Jost-Light", fontSize: 11, lineHeight: 15, letterSpacing: 1, textAlign: "center" },
  collageTitle: { fontFamily: "Archivo-ExtraBold", fontSize: 24, lineHeight: 28, letterSpacing: -0.2, textAlign: "center", marginTop: 1 },
  estStack: { alignItems: "center", alignSelf: "stretch", marginBottom: 14 },
  // Pinyon's loops need a 1.5× line and room either side (RN clips outside the box).
  estScript: { fontFamily: "PinyonScript_400Regular", fontSize: 42, lineHeight: 64, paddingHorizontal: 18, textAlign: "center" },
  estLabel: { fontFamily: "TenorSans_400Regular", fontSize: 9.5, lineHeight: 13, letterSpacing: 4, textAlign: "center", marginTop: -6 },
  artistRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", alignSelf: "stretch", columnGap: 2, marginBottom: 14 },
  // Allura's loops need a 1.5× line and room either side (RN clips outside the box).
  artistLead: { fontFamily: "Allura-Regular", fontSize: 36, lineHeight: 54, paddingHorizontal: 10 },
  artistCaps: { fontFamily: "CormorantGaramond-Light", fontSize: 25, lineHeight: 32, letterSpacing: 4.5, textAlign: "center" },
  sheerCaps: { fontFamily: "Bellefair-Regular", fontSize: 26, lineHeight: 34, letterSpacing: 3.2, textAlign: "center", marginBottom: 16 },
});

const surfaceStyles = StyleSheet.create({
  policyReadMore: { alignSelf: "flex-start", marginTop: 10, paddingVertical: 2 },
  policyReadMoreText: { fontSize: 13, fontWeight: "600", textDecorationLine: "underline" },
  frosted: {
    padding: 22,
    borderRadius: 26,
    marginBottom: 20,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  square: { borderRadius: 0 },
  // Studio: the tab sits on the card's top edge, left of centre.
  tab: { alignSelf: "flex-start", marginLeft: 22, paddingHorizontal: 16, paddingTop: 7, paddingBottom: 5 },
  tabText: { fontFamily: "LilitaOne-Regular", fontSize: 10, lineHeight: 14, letterSpacing: 1.6 },
  tabbedCard: { borderRadius: 0 },
  capsuleCard: { borderRadius: 32 },
  // Latte: a full-width band, bled out of the sheet's 20pt side padding, its
  // rounded top lapping over the band above (which reaches down under it).
  // Torn Paper: full width like Latte's bands, square, the torn edge drawn above it (TornEdge).
  // Billboard: the grey band the page's width (the sheet's sides are 20).
  billboardBand: { marginHorizontal: -20, paddingHorizontal: 18, paddingTop: 40, paddingBottom: 22, marginTop: 4, marginBottom: 30 },
  // Brand board: a rounded tile, 16 from the page's sides (the sheet's are 20).
  brandTile: { borderRadius: BOARD_RADIUS, marginHorizontal: -4, paddingHorizontal: 18, paddingTop: 20, paddingBottom: 18, marginBottom: 12, overflow: "hidden" },
  // Linen: the sand band the page's width, a fine rule along its top and foot.
  // Salon: the nude band the page's width under the services; its cards come a little nearer the sides.
  salonBand: { marginHorizontal: -20, paddingHorizontal: 14, paddingTop: 36, paddingBottom: 40, marginTop: 4, marginBottom: 40 },
  // Teahouse: the brown panel under the services, inside the page's own sides.
  teahousePanel: { paddingHorizontal: 22, paddingTop: 24, paddingBottom: 10, marginTop: 4, marginBottom: 34 },
  linenBand: { marginHorizontal: -20, paddingHorizontal: 20, paddingTop: 48, paddingBottom: 40, marginTop: 4, marginBottom: 44, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth },
  torn: {
    marginHorizontal: -20,
    paddingHorizontal: 24,
    paddingTop: 26,
    paddingBottom: 30 + LATTE_OVERLAP,
    marginBottom: -LATTE_OVERLAP,
  },
  pour: {
    marginHorizontal: -20,
    paddingHorizontal: 24,
    paddingTop: 22,
    paddingBottom: 30 + LATTE_OVERLAP,
    marginBottom: -LATTE_OVERLAP,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  // Down over the sheet's 130pt bottom padding, so the page ends in espresso.
  pourBar: { flexDirection: "row", alignItems: "center", gap: 12, paddingTop: 18, paddingBottom: 130 + 18, marginBottom: -130 },
  pourBarText: { flex: 1 },
  pourBarPrice: { fontFamily: "InstrumentSerif-Regular", fontSize: 22, lineHeight: 28 },
  pourBarSub: { fontFamily: "HankenGrotesk-Medium", fontSize: 12 },
  pourBarButton: { minHeight: 44, borderRadius: 999, paddingHorizontal: 26, alignItems: "center", justifyContent: "center" },
  pourBarButtonText: { fontFamily: "HankenGrotesk-Medium", fontSize: 14 },
  print: {
    borderRadius: 2,
    shadowColor: "#3C2819",
    shadowOpacity: 0.12,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 5 },
    elevation: 3,
  },
  onPage: { marginBottom: 26 },
  // Desktop: a window on the page; See all at the top right inside it.
  window: { marginBottom: 18 },
  windowRight: { alignSelf: "flex-end", marginBottom: 6 },
  onPageRule: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 22 },
  thickRule: { borderTopWidth: 2, paddingTop: 14 },
  block: { marginBottom: 24 },
  solid: { padding: 20, overflow: "hidden" },
  paper: {
    shadowColor: "#26201E",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 3,
    overflow: "visible",
  },
  gloss: { borderWidth: 1.5 },
  shine: { position: "absolute", top: 5, left: 16, right: 16, height: 18 },
  outline: {
    borderWidth: 1.5,
    paddingHorizontal: 16,
    paddingTop: 30,
    paddingBottom: 18,
    marginTop: 14,
    marginBottom: 30,
  },
  outlineBare: { paddingHorizontal: 10 },
  // Velvet: a rounded box, its pill set into the top line on one side.
  velvetBox: { borderWidth: 1.2, borderRadius: 28, paddingHorizontal: 16, paddingTop: 30, paddingBottom: 16, marginTop: 16, marginBottom: 30 },
  velvetTab: { marginTop: -15, minHeight: 45, paddingBottom: 5 },
  velvetTabRow: { flexDirection: "row" },
  velvetTabLeft: { justifyContent: "flex-start", marginLeft: 2 },
  velvetTabRight: { justifyContent: "flex-end", marginRight: 2 },
  velvetRightLow: { position: "absolute", top: 6, left: 14 },
  velvetOnPageTitle: { alignItems: "center", marginBottom: 14 },
  velvetOnPageRight: { alignSelf: "flex-end", marginBottom: 6 },
  // A title in an outlined or tabbed box's top line takes its own height in
  // the box, so a tall one (a handwritten word over capitals) pushes the
  // content down rather than over it. One that fits keeps the 30 it always had.
  boxTitleInLine: { paddingTop: 0 },
  legendWrap: { marginTop: -16, marginHorizontal: -16, minHeight: 46, paddingBottom: 5, alignItems: "center" },
  legendWrapBare: { marginHorizontal: -10 },
  // A title made to stand on the page, inside the box at its top; it brings
  // the space under it that it has on an open page.
  boxTitleInside: { paddingTop: 20 },
  legendRight: { position: "absolute", top: 6, right: 10 },
  centred: { alignItems: "center" },
  headingLine: { flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 12 },
  topRule: { borderTopWidth: 3 },
  blockCard: { borderWidth: 2 },
  product: { borderWidth: 1 },
  outlineRound: { borderWidth: 1 },
  // Stripes: each section a full-width strip, butting onto the next.
  stripe: { marginHorizontal: -20, paddingHorizontal: 20, paddingTop: 18, paddingBottom: 20 },
  stripeTinted: { borderTopWidth: 1, borderBottomWidth: 1, marginVertical: -0.5 },
  stripeBox: { borderWidth: 1, borderRadius: 16, padding: 16 },
  softCard: { borderRadius: 26, padding: 18, marginBottom: 16 },
  gridBox: { borderRadius: 0, borderWidth: 1, padding: 18, marginBottom: 16 },
  hardShadow: { position: "absolute", top: 5, left: 4, right: -4, bottom: -5 },
  hardShadowChunky: { top: 6, left: 5, right: -5, bottom: -6 },
  innerRule: { position: "absolute", top: 6, left: 6, right: 6, bottom: 6, borderWidth: 1 },
  headingFlex: { flexShrink: 1 },
  // Calling Card: room at the top for the clip, and a fine rule inset from the edge.
  clippedCard: { marginTop: 22, paddingTop: 34 },
  clippedRule: { position: "absolute", top: 6, left: 6, right: 6, bottom: 6, borderWidth: 1, borderRadius: 1 },
  clippedClip: { position: "absolute", top: -34, alignSelf: "center" },
  pageCard: { borderRadius: 2, borderWidth: StyleSheet.hairlineWidth },
  pageEdge: { position: "absolute", top: 3, left: 3, right: -3, bottom: -3, borderRadius: 2, borderWidth: StyleSheet.hairlineWidth },
  pageEdgeBack: { top: 6, left: 6, right: -6, bottom: -6 },
  sheer: { borderWidth: 1, padding: 18 },
  raised: {
    borderWidth: 1,
    shadowColor: "#463428",
    shadowOffset: { width: 1, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 2,
    overflow: "visible",
  },
});

const policyStyles = StyleSheet.create({
  // Blush: watercolour paper three across, rounded boxes two across.
  blushWrap: { gap: 22, marginTop: 4 },
  blushPaperRow: { flexDirection: "row", justifyContent: "center", gap: 6, marginHorizontal: -8 },
  // Each keeps its share of the row, so one on its own sits centred at that size.
  blushPaperCell: { width: "32%" },
  // Clean capitals, not a serif (owner, 2026-12-14: "i dont like the fonts for the boxes and deposit sections").
  blushPaperText: { fontFamily: "Montserrat-Medium", fontSize: 9, lineHeight: 13, letterSpacing: 0.3, textAlign: "center" },
  // Bulletin: thin icons four across.
  bulletinGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 16, marginTop: 4 },
  bulletinCell: { width: "25%", alignItems: "center", gap: 6, paddingHorizontal: 3 },
  bulletinLabel: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 13, letterSpacing: 0.2, textAlign: "center" },
  bulletinValue: { fontFamily: "Montserrat-Medium", fontSize: 8.5, lineHeight: 12, textAlign: "center" },
  bulletinTag: { fontFamily: "Montserrat-ExtraBold" },
  // Cocoa: three across, cream icon circles joined by arrows.
  cocoaRows: { gap: 18, marginTop: 4 },
  cocoaRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "center" },
  cocoaStep: { flex: 1, maxWidth: "33%", alignItems: "center", gap: 7 },
  cocoaCircle: { width: 46, height: 46, borderRadius: 23, alignItems: "center", justifyContent: "center" },
  cocoaChevron: { marginTop: 17, marginHorizontal: 1 },
  cocoaLabel: { fontFamily: "Montserrat-Medium", fontSize: 9, lineHeight: 13, letterSpacing: 0.6, textAlign: "center" },
  cocoaValue: { fontFamily: "Montserrat-Medium", fontSize: 8.5, lineHeight: 13, letterSpacing: 0.5, textAlign: "center" },
  cocoaTag: { fontFamily: "Montserrat-ExtraBold" },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  cell: { flexBasis: "46%", flexGrow: 1 },
  square: { borderRadius: 0 },
  box: { borderWidth: 1, borderRadius: 14, padding: 12, gap: 4 },
  checker: { borderWidth: 1, paddingVertical: 14, paddingHorizontal: 10, gap: 5, alignItems: "center" },
  checkerLabel: { fontFamily: "TenorSans_400Regular", fontSize: 10.5, lineHeight: 14, letterSpacing: 2.4, textAlign: "center" },
  boxLabelRow: { flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" },
  capsLabel: { fontFamily: "BakbakOne-Regular", fontSize: 10, letterSpacing: 1.3 },
  value: { fontSize: 13, lineHeight: 18 },
  smallValue: { fontSize: 12, lineHeight: 17, marginTop: 4 },
  checklist: { gap: 12 },
  // Desktop: a warning dialog.
  dialog: { flexDirection: "row", gap: 12, alignItems: "flex-start" },
  warnSign: { width: 34, height: 30, alignItems: "center", justifyContent: "flex-end" },
  warnMark: { position: "absolute", bottom: 2, fontFamily: "Montserrat-ExtraBold", fontSize: 15, lineHeight: 18, color: OS_INK },
  dialogBody: { flex: 1, minWidth: 0, gap: 8 },
  dialogRow: {},
  dialogLabel: { fontWeight: "700" },
  okButton: { alignSelf: "flex-start", marginTop: 4, paddingHorizontal: 26, paddingVertical: 6, borderRadius: 6, borderWidth: 1.5, borderColor: OS_FRAME, overflow: "hidden" },
  okText: { fontFamily: "Montserrat-ExtraBold", fontSize: 12, lineHeight: 16, color: OS_INK },
  // Stepped: outlined boxes, lined up.
  steps: { gap: 8 },
  stepBox: { borderWidth: 1.5, borderRadius: 4, paddingVertical: 11, paddingHorizontal: 13 },
  stepLabel: { fontFamily: "Anton-Regular", fontSize: 17, lineHeight: 24, letterSpacing: 0.9 },
  checkRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  checkBox: { width: 16, height: 16, borderWidth: 1.3, borderRadius: 3, marginTop: 1 },
  checkText: { flex: 1, minWidth: 0 },
  checkLabel: { fontWeight: "700" },
  note: { fontSize: 11, lineHeight: 15, marginTop: 3 },
  centreText: { textAlign: "center" },
  alignRight: { textAlign: "right" },
  tag: { alignSelf: "center", borderRadius: 100, paddingHorizontal: 7, paddingVertical: 2, marginTop: 4 },
  tagText: { fontFamily: "BakbakOne-Regular", fontSize: 9, letterSpacing: 0.8 },
  discCell: { alignItems: "center" },
  disc: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", zIndex: 1, marginBottom: -20 },
  discTile: { alignSelf: "stretch", borderRadius: 6, paddingTop: 28, paddingHorizontal: 10, paddingBottom: 14, alignItems: "center", flexGrow: 1 },
  circleCell: { alignItems: "center", gap: 6, paddingVertical: 4 },
  // Circles (Framed, Monogram, Monogram Rows): always in pairs, and an odd
  // one out stays half width, centred under the pair above, instead of
  // stretching across the whole section (owner, 2026-12-07: the section went
  // from side by side to one across as you scrolled).
  circlesGrid: { justifyContent: "center" },
  circlePairCell: { flexGrow: 0 },
  // Artist's row: every circle the same width, so about two and a half show
  // in the ring and the half one says the row swipes.
  circleRow: { gap: 14, alignItems: "flex-start" },
  circleRowCell: { width: 112 },
  outlineCircle: { width: 54, height: 54, borderRadius: 27, borderWidth: 1.5, alignItems: "center", justifyContent: "center", marginBottom: 2 },
  bubble: { borderRadius: 22, borderWidth: 1.5, padding: 14, alignItems: "center" },
  bubbleLabel: { fontFamily: "Fredoka_600SemiBold", fontSize: 14 },
  hairRow: { flexDirection: "row", gap: 16, paddingVertical: 14, borderTopWidth: StyleSheet.hairlineWidth },
  numeralRow: { flexDirection: "row", gap: 14, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  numeral: { fontFamily: "Cinzel-Bold", fontSize: 16, width: 30 },
  numeralLower: { fontFamily: "Marcellus-Regular", fontSize: 16, width: 30 },
  numeralBody: { flex: 1, gap: 2 },
  numeralLabel: { fontSize: 14, fontWeight: "600" },
  defRow: { flexDirection: "row", gap: 12, paddingVertical: 11, borderTopWidth: StyleSheet.hairlineWidth },
  defLabel: { fontFamily: "DidactGothic-Regular", fontSize: 10.5, letterSpacing: 1.2, width: 104, paddingTop: 2 },
  defValue: { fontSize: 13, lineHeight: 18 },
  dividedGrid: { flexDirection: "row", flexWrap: "wrap" },
  dividedCell: { width: "50%", alignItems: "center", paddingHorizontal: 10, paddingVertical: 14, gap: 4 },
  dividedRight: { borderRightWidth: 1.5 },
  dividedBottom: { borderBottomWidth: 1.5 },
  dividedLabel: { fontFamily: "Montserrat-ExtraBold", fontSize: 10, letterSpacing: 1.6, marginTop: 4, textAlign: "center" },
  tile: { borderRadius: 14, padding: 14, gap: 6 },
  membership: { borderRadius: 0, paddingHorizontal: 12, paddingVertical: 16, alignItems: "center", gap: 2 },
  membershipLabel: { fontFamily: "LilitaOne-Regular", fontSize: 15, lineHeight: 20, letterSpacing: 0.6, textAlign: "center" },
  membershipTag: { borderWidth: 1, borderRadius: 100, paddingHorizontal: 8, paddingVertical: 2, marginTop: 6 },
  membershipTagText: { fontFamily: "LilitaOne-Regular", fontSize: 9, lineHeight: 12, letterSpacing: 0.8 },
  tileLabel: { fontFamily: "LeagueSpartan-ExtraBold", fontSize: 13, letterSpacing: 1 },
  sticker: { borderRadius: 22, padding: 14 },
  stickerLabel: { fontFamily: "Fraunces-SoftBlackItalic", fontSize: 16 },
  outlined: { borderWidth: 1, paddingVertical: 16, paddingHorizontal: 10, alignItems: "center", gap: 6 },
  outlinedLabel: { fontFamily: "Bellefair-Regular", fontSize: 15, lineHeight: 20, letterSpacing: 2, textAlign: "center" },
  hairFirst: { borderTopWidth: 0 },
  recessed: { borderWidth: 1.5, borderRadius: 4, paddingHorizontal: 16, paddingVertical: 6 },
  recessedLabel: { fontFamily: "LibreCaslonDisplay-Regular", fontSize: 11, lineHeight: 15, letterSpacing: 1.8, width: 116, paddingTop: 2 },
  hairLabel: { fontFamily: "TenorSans_400Regular", fontSize: 14, flexShrink: 0, maxWidth: "45%" },
  hairValueCol: { flex: 1 },
  settingsRow: { flexDirection: "row", gap: 16, paddingVertical: 13 },
  settingsRule: { borderTopWidth: StyleSheet.hairlineWidth },
  settingsLabel: { fontFamily: "HankenGrotesk-Medium", fontSize: 14, lineHeight: 19, flexShrink: 0, maxWidth: "45%" },
  settingsValueCol: { alignItems: "flex-end" },
  settingsValue: { fontFamily: "HankenGrotesk-Medium", fontSize: 14, lineHeight: 19, textAlign: "right" },
  settingsTag: { fontFamily: "Manrope-Bold", fontSize: 11, marginTop: 4, textAlign: "right" },
  gridCells: { flexDirection: "row", flexWrap: "wrap" },
  gridCell: { width: "50%", paddingVertical: 12, gap: 2 },
  gridCellLeft: { borderRightWidth: 1, paddingRight: 12 },
  gridCellRight: { paddingLeft: 12 },
  gridCellBelow: { borderTopWidth: 1 },
  gridLabel: { fontFamily: "HankenGrotesk-Medium", fontSize: 10, lineHeight: 14, letterSpacing: 1.4 },
  gridTag: { marginTop: 4 },
  hairValue: { fontSize: 13, lineHeight: 18, textAlign: "right" },
  columnsGrid: { flexDirection: "row", flexWrap: "wrap", borderTopWidth: 1, borderLeftWidth: 1 },
  columnCell: { width: "50%", borderRightWidth: 1, borderBottomWidth: 1, paddingHorizontal: 10, paddingVertical: 10, gap: 4 },
  columnLabel: { fontFamily: "Oswald-Medium", fontSize: 14, lineHeight: 19, letterSpacing: 0.8, textAlign: "center" },
  columnTag: { alignSelf: "center", borderWidth: 1, paddingHorizontal: 6, paddingVertical: 1, marginTop: 4 },
  columnTagText: { fontFamily: "Oswald-Medium", fontSize: 9, lineHeight: 12, letterSpacing: 0.8 },
  ribbonCard: { borderRadius: 2, overflow: "hidden", paddingHorizontal: 18, paddingTop: 46, paddingBottom: 20 },
  ribbonShadow: {
    borderRadius: 2,
    shadowColor: "#14040A",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.16,
    shadowRadius: 14,
    elevation: 4,
  },
  ribbon: { position: "absolute", top: 20, right: -54, width: 190, height: 26, transform: [{ rotate: "45deg" }] },
  ribbonGrid: { flexDirection: "row", flexWrap: "wrap", rowGap: 16, columnGap: 16, paddingRight: 18 },
  ribbonCell: { flexBasis: "44%", flexGrow: 1, gap: 4 },
  ribbonLabel: { fontFamily: "Forum-Regular", fontSize: 14, lineHeight: 19, letterSpacing: 2.2 },
  tagLeft: { alignSelf: "flex-start" },
  // The demure set (2026-11-16).
  loungeCell: { gap: 2, paddingVertical: 4 },
  centredCell: { alignItems: "center" },
  centredText: { textAlign: "center" },
  bentoGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 8 },
  bentoCell: { width: "48.8%", minHeight: 112 },
  bentoTile: { borderWidth: 1.5, borderRadius: 20, padding: 12, justifyContent: "flex-end" },
  bentoNumber: { fontFamily: "Montserrat-ExtraBold", fontSize: 12, lineHeight: 15 },
  bentoLabel: { fontFamily: "Montserrat-ExtraBold", fontSize: 11.5, lineHeight: 15 },
  bentoValue: { fontFamily: "Montserrat-Medium", fontSize: 11, lineHeight: 15, marginTop: 3 },
  hazeGrid: { flexDirection: "row", flexWrap: "wrap" },
  hazeCell: { width: "50%", alignItems: "center", paddingHorizontal: 10, paddingTop: 8, paddingBottom: 14 },
  hazeCellLeft: { borderRightWidth: StyleSheet.hairlineWidth * 2 },
  hazeLabel: { fontFamily: "Jost-Light", fontSize: 15, lineHeight: 20, letterSpacing: 1.2, textAlign: "center", marginBottom: 3 },
  hazeValue: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 11.5, lineHeight: 16, textAlign: "center" },
  // Glam: four across like the Style & Grace page.
  capsuleGrid: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", columnGap: 8, rowGap: 26, paddingTop: 16 },
  capsule: { width: "22.5%", minHeight: 124, borderWidth: 2, borderRadius: GLAM_SERVICE_RADIUS, paddingTop: 22, paddingBottom: 12, paddingHorizontal: 5, alignItems: "center", shadowOpacity: 0.3, shadowRadius: 8, shadowOffset: { width: 0, height: 0 } },
  capsuleWide: { width: "47%", minHeight: 0 },
  capsuleBadge: { position: "absolute", top: -16, width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: "center", justifyContent: "center" },
  capsuleLabel: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 9, lineHeight: 13, letterSpacing: 0.3, textAlign: "center", marginBottom: 3 },
  capsuleValue: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 8.6, lineHeight: 12.5, textAlign: "center" },
  // Custom's Glam Boxes: the box and lettering of Glam's services (glamRows, serviceNameGlam, statementLength).
  glamBox: { borderWidth: 1.5, borderRadius: 0, padding: 15, marginBottom: 14 },
  glamBoxLabel: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 14, lineHeight: 19, marginBottom: 4 },
  glamBoxValue: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 11.5, lineHeight: 16 },
  boldGrid: { rowGap: 20 },
  boldCell: { alignItems: "center", paddingHorizontal: 6 },
  boldLabel: { fontFamily: "Archivo-ExtraBold", fontSize: 13, lineHeight: 17, letterSpacing: 0.2, textAlign: "center", marginTop: 6, marginBottom: 4 },
  boldValue: { fontFamily: "Montserrat-Medium", fontWeight: "400", fontSize: 10.5, lineHeight: 15, textAlign: "center" },
  iconPairCell: { alignItems: "center", gap: 8, paddingVertical: 6 },
  iconPairLabel: { fontFamily: "Montserrat-Medium", fontSize: 11, lineHeight: 15, letterSpacing: 2.2, textAlign: "center" },
  iconPairBody: { flexDirection: "row", alignItems: "center", gap: 8 },
  iconPairText: { flexShrink: 1, gap: 2 },
  iconPairValue: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 16, letterSpacing: 1, textAlign: "center" },
  heavyLabel: { fontFamily: "Archivo-ExtraBold", fontSize: 11, lineHeight: 15, letterSpacing: 0.2 },
  loungeLabel: { fontFamily: "LeagueGothic-Regular", fontSize: 19, lineHeight: 25, letterSpacing: 0.5 },
  softTile: { borderRadius: 18, padding: 12 },
  softLabel: { fontFamily: "Archivo-ExtraBold", fontSize: 13, lineHeight: 18 },
  gentleList: { gap: 18, paddingTop: 2 },
  gentleRow: { alignItems: "center", gap: 4, paddingHorizontal: 8 },
  gentleLabel: { fontFamily: "HankenGrotesk-Medium", fontSize: 9.5, lineHeight: 13, letterSpacing: 3, textAlign: "center" },
  gentleValue: { fontFamily: "Newsreader-LightItalic", fontSize: 16, lineHeight: 24, textAlign: "center" },
  pearlList: { gap: 14 },
  pearlRow: { flexDirection: "row", alignItems: "flex-start", gap: 12 },
  pearlBullet: { marginTop: 3 },
  pearlLabel: { fontFamily: "Figtree-SemiBold", fontSize: 10, lineHeight: 14, letterSpacing: 2.4 },
  ribbonBandCard: { borderRadius: 26, overflow: "hidden" },
  ribbonBand: { height: 12, borderBottomWidth: 1 },
  ribbonBandGrid: { padding: 18 },
  bowLabel: { fontFamily: "SortsMillGoudy-Italic", fontSize: 17, lineHeight: 24 },
  accordion: { borderBottomWidth: StyleSheet.hairlineWidth },
  accordionRow: { borderTopWidth: StyleSheet.hairlineWidth },
  accordionHead: { minHeight: 50, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  accordionLabel: { fontFamily: "Manrope-Bold", fontSize: 13, letterSpacing: 0.8, flexShrink: 1 },
  glazeRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 14, paddingVertical: 12 },
  glazeRowLong: { flexDirection: "column", gap: 4 },
  glazeLabel: { fontFamily: GLAZE_REGULAR, fontSize: 15, lineHeight: 22 },
  glazeLabelSide: { flexShrink: 1, maxWidth: "48%" },
  glazeTag: { fontFamily: GLAZE_LIGHT, fontSize: 11, letterSpacing: 0.6 },
  glazeValueSide: { flex: 1, alignItems: "flex-end" },
  glazeValue: { fontFamily: GLAZE_LIGHT, fontSize: 15, lineHeight: 22 },
  glazeNote: { fontFamily: GLAZE_LIGHT, fontSize: 13, lineHeight: 19, marginTop: 3 },
  tonalLabel: { fontFamily: TONAL_TITLE, fontSize: 19, lineHeight: 24, letterSpacing: 0 },
  maisonLabel: { fontFamily: MAISON_SANS, fontWeight: "400", letterSpacing: 1.8 },
  accordionBody: { paddingBottom: 14 },
  rulesList: { gap: 14 },
  ruleRow: { flexDirection: "row", gap: 12 },
  ruleNumber: { fontFamily: "IMFellEnglish-Regular", fontSize: 22, lineHeight: 29, width: 18 },
  ruleText: { fontSize: 14, lineHeight: 21 },
  ruleLabel: { fontFamily: "IMFellEnglishSC-Regular", fontSize: 15, letterSpacing: 0.6 },
  ruleTag: { fontFamily: "IMFellEnglishSC-Regular", fontSize: 12, letterSpacing: 1, marginTop: 4 },
});
