// src/features/providers/heroes/MosaicHero.tsx
//
// The Mosaic page style, after stylezbyjordy.as.me, one of the pages the
// owner sent on 2026-12-14 (round three, mockup
// .claude/handoffs/acuity-round3/AcuityRound3.html, "Mosaic"; reference 5.png).
// A plain page (barePage) in the provider's own page colour. The top (hero
// 'mosaicAbout'): the name and area in small capitals, then their photos
// tiled edge to edge, two across and one beside a square that holds "ABOUT"
// huge in thin capitals, the name in italic under it and their About in
// small capitals. Titles (heading 'mosaicCaps') are thin geometric capitals,
// a one-word title spaced right out ("S E R V I C E S"). The policies, the
// hours and the contact (the flag `mosaicPage`) are each a table three across
// under a fine rule with upright rules between the columns (policies
// 'mosaicTable'). Services are numbered tiles two across (serviceLayout
// 'mosaicTiles') with a small outlined BOOK (button 'mosaicBox'); a tile with
// no photo shows the service's initials in ABOUT's thin capitals.

import React, { useState } from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import { HeroPhoto } from "../HeroPhoto";
import { PAGE_SECTION_TITLES, type PageSectionKey } from "../../../constants/pageStyles";
import { withAlpha } from "../../../constants/providerThemes";
import { nameLines } from "./nameLines";
import { letterName } from "../../../constants/nameCase";
import { tr } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { pickedFace } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

/** Jost Light's capitals run about 0.66 of the size; ABOUT's five letters
 *  fit the square at this share of its width. */
const ABOUT_ADVANCE = 0.7;
const ABOUT_MAX = 58;
const ABOUT_MIN = 34;

/** Mosaic's section titles, in capitals as the page it's after sets them. */
export const MOSAIC_TITLES: Record<PageSectionKey, string> = {
  about: "ABOUT",
  policies: "BOOKING POLICIES",
  services: "SERVICES",
  reviews: "REVIEWS",
  hours: "HOURS",
  contact: "CONTACT",
  info: "ADDITIONAL INFORMATION",
  portfolio: "PORTFOLIO",
  specialities: "SPECIALITIES",
  policyPages: "BEFORE YOU BOOK",
  keyInfo: "KEY INFORMATION",
  faq: "QUESTIONS",
  aftercare: "AFTERCARE",
  custom: "MORE INFORMATION",
  disclaimer: "DISCLAIMER",
};

/** The table's fine rules: the ink, a little soft, as the page it's after. */
export function mosaicRule(ink: string): string {
  return withAlpha(ink, 0.6);
}

/** The line over the photos: the name and area in small capitals. */
export function mosaicTopLine(name: string, location: string): string {
  return [name.trim(), location.trim()].filter(Boolean).join(" · ");
}

/** ABOUT's size in a square `width` wide, inside its side padding. */
export function mosaicAboutSize(width: number): number {
  if (width <= 0) return ABOUT_MIN;
  return Math.floor(Math.max(ABOUT_MIN, Math.min(ABOUT_MAX, (width - 28) / (5 * ABOUT_ADVANCE))));
}

/** "10:00am - 6:00pm" → "10am–6pm": the table's cells are a third of the
 *  page wide, so a whole day's hours fit on one line. */
export function mosaicHours(hours: string): string {
  return hours.replace(/:00(?=\s*[ap]m)/gi, "").replace(/\s*[-–]\s*/g, "–");
}

/** "Tuesday – Wednesday" → "Tue–Wed", in the same spirit. */
export function mosaicDays(label: string): string {
  return label.split(/\s*[-–]\s*/).map(day => day.slice(0, 3)).join("–");
}

/** A service tile with no photo shows the service's initials: the first
 *  letter of its first two words ("Classic Full Set" → "CF"), passing over
 *  "&" and the like (owner, 2026-12-14: "for empty images it should have the
 *  initials"). */
export function mosaicInitials(serviceName: string): string {
  return serviceName
    .split(/\s+/)
    .map(word => word.replace(/[^\p{L}\p{N}]/gu, ""))
    .filter(Boolean)
    .slice(0, 2)
    .map(word => word.charAt(0).toUpperCase())
    .join("");
}

/** Which photo sits where: the top two side by side, and the one beside the
 *  About (their portrait when they have one, else the third photo). */
export function mosaicTiles(photoUris: readonly string[], portraitUri: string | null | undefined): { top: string[]; side: string | null; sideIsPortrait: boolean } {
  const top = photoUris.slice(0, 2);
  if (portraitUri) return { top, side: portraitUri, sideIsPortrait: true };
  return { top, side: photoUris[2] ?? null, sideIsPortrait: false };
}

export function MosaicHero({
  pickedFont = null,
  name,
  kicker,
  location,
  heroText,
  heroSub,
  photoUris,
  portraitUri,
  onOpenPhoto,
  about,
  aboutTitle,
  tick,
  details,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do ("LASHES · BROWS"), shown in the square when there's no About. */
  kicker: string;
  location: string;
  heroText: string;
  heroSub: string;
  photoUris: readonly string[];
  /** "A photo of you": beside the About, as the page it's after. */
  portraitUri?: string | null | undefined;
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** Their About, set in small capitals; null when they haven't written one. */
  about: React.ReactNode;
  /** The provider's own name for About (Branding → Layout); the square says ABOUT without one. */
  aboutTitle?: string | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const nameCase = useHeroNameCase();
  const [squareWidth, setSquareWidth] = useState(0);
  const onSquare = (e: LayoutChangeEvent) => setSquareWidth(Math.round(e.nativeEvent.layout.width));
  const { top, side, sideIsPortrait } = mosaicTiles(photoUris, portraitUri);
  const aboutSize = mosaicAboutSize(squareWidth);
  const line = letterName(mosaicTopLine(name, location), "upper", nameCase);
  const what = kicker.split("·").map(part => part.trim()).filter(Boolean).join(" · ");
  const tone = withAlpha(heroText, 0.07);
  const photo = (uri: string, index: number, style: object) => (
    <TouchableOpacity
      key={`${index}-${uri}`}
      activeOpacity={0.95}
      disabled={!onOpenPhoto}
      onPress={onOpenPhoto ? () => onOpenPhoto(index) : undefined}
      accessibilityRole="imagebutton"
      accessibilityLabel={tr("discover.page.featuredWork", { name })}
      style={[styles.tile, { backgroundColor: tone }, style]}
    >
      <HeroPhoto uri={uri} />
    </TouchableOpacity>
  );
  return (
    <View style={styles.wrap}>
      <View style={styles.topLine} accessible accessibilityRole="header" accessibilityLabel={name}>
        <NameText style={withScriptRoom([styles.topText, { color: heroText }, pickedFace(styles.topText, pickedFont)])} numberOfLines={2}>{line}</NameText>
        {tick}
      </View>
      {top.length > 0 ? (
        <View style={styles.row}>
          {top.map((uri, index) => photo(uri, index, top.length > 1 ? styles.topTile : styles.topTileWide))}
        </View>
      ) : null}
      <View style={styles.row}>
        <View style={[styles.square, !side && styles.squareWide]} onLayout={onSquare}>
          <Text style={[styles.about, { color: heroText, fontSize: aboutSize, lineHeight: Math.round(aboutSize * 1.16) }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.3}>
            {(aboutTitle ?? PAGE_SECTION_TITLES.about).toUpperCase()}
          </Text>
          <Text style={[styles.sig, { color: heroText }]} numberOfLines={nameLines(name, 2)} adjustsFontSizeToFit minimumFontScale={0.5}>{name}</Text>
          {about ?? (what ? <Text style={[styles.what, { color: heroSub }]}>{what.toUpperCase()}</Text> : null)}
        </View>
        {side ? (
          sideIsPortrait ? (
            <View style={[styles.tile, styles.sideTile, { backgroundColor: tone }]}>
              <Image source={{ uri: side }} style={StyleSheet.absoluteFill} fadeDuration={0} accessible accessibilityRole="image" accessibilityLabel={`Photo of ${name}`} />
            </View>
          ) : photo(side, 2, styles.sideTile)
        ) : null}
      </View>
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** Thin geometric capitals, centred; a title of one word spaced right out. */
/** The initials' look, for a service tile with no photo. */
export const MOSAIC_INITIALS_STYLE = { fontFamily: "Jost-Light", fontSize: 54, lineHeight: 64, letterSpacing: 4, paddingLeft: 4 } as const;

export function MosaicTitle({
  section,
  custom,
  title,
  ink,
}: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title, which screen readers hear. */
  title: string;
  ink: string;
}) {
  const caps = custom ? custom.toUpperCase() : MOSAIC_TITLES[section];
  const oneWord = !/\s/.test(caps.trim());
  // A wide-spaced word carries its spacing after the last letter too; the
  // same on the left keeps it centred.
  const spacing = oneWord ? 12 : 2.6;
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleWrap}>
      <Text
        style={[styles.title, { color: ink, letterSpacing: spacing, paddingLeft: spacing }]}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {caps}
      </Text>
    </View>
  );
}

export interface MosaicCell {
  /** Keys the cell (a policy's name, "contact", "hours"). */
  key: string;
  label: string;
  /** The cell's words, a line each. */
  lines: readonly string[];
  /** Tapping the cell opens this, when it's a way to get in touch. */
  onPress?: (() => void) | undefined;
}

/** Cells three across under a fine rule, upright rules between the columns:
 *  the name in heavy capitals over its words in small capitals. */
export function MosaicTable({
  cells,
  ink,
  sub,
  rule,
}: {
  cells: readonly MosaicCell[];
  ink: string;
  sub: string;
  rule: string;
}) {
  const rows: MosaicCell[][] = [];
  for (let i = 0; i < cells.length; i += 3) rows.push(cells.slice(i, i + 3));
  return (
    <View style={[styles.table, { borderTopWidth: 1, borderTopColor: rule }]}>
      {rows.map((row, r) => (
        <View key={row.map(cell => cell.key).join("|") || String(r)} style={styles.tableRow}>
          {[0, 1, 2].map(c => {
            const cell = row[c];
            const edge = c > 0 ? { borderLeftWidth: 1, borderLeftColor: rule } : null;
            if (!cell) return <View key={`empty-${c}`} style={[styles.cell, edge]} />;
            const body = (
              <>
                <Text style={[styles.cellLabel, { color: ink }]} numberOfLines={nameLines(cell.label, 2)} adjustsFontSizeToFit minimumFontScale={0.7}>{cell.label.toUpperCase()}</Text>
                {cell.lines.map((text, i) => (
                  <Text key={`${i}-${text}`} style={[styles.cellText, { color: sub }]}>{text}</Text>
                ))}
              </>
            );
            return cell.onPress ? (
              <TouchableOpacity key={cell.key} style={[styles.cell, edge]} onPress={cell.onPress} activeOpacity={0.7} accessibilityRole="link" accessibilityLabel={`${cell.label}: ${cell.lines.join(", ")}`}>
                {body}
              </TouchableOpacity>
            ) : (
              <View key={cell.key} style={[styles.cell, edge]} accessible accessibilityLabel={`${cell.label}: ${cell.lines.join(", ")}`}>
                {body}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingTop: 6 },
  topLine: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingHorizontal: 24, paddingBottom: 12 },
  topText: { fontFamily: "Montserrat-Medium", fontSize: 11.5, lineHeight: 16, letterSpacing: 1.3, textAlign: "center", flexShrink: 1 },
  row: { flexDirection: "row", alignItems: "stretch" },
  tile: { overflow: "hidden" },
  topTile: { width: "50%", aspectRatio: 1.1 },
  topTileWide: { width: "100%", aspectRatio: 2.2 },
  square: { width: "50%", paddingHorizontal: 14, paddingTop: 16, paddingBottom: 16 },
  squareWide: { width: "100%", paddingHorizontal: 22 },
  sideTile: { width: "50%", minHeight: 160 },
  // Jost needs its full line, or a phone clips the capitals' tops.
  about: { fontFamily: "Jost-Light", letterSpacing: 1, includeFontPadding: false },
  sig: { fontFamily: "CormorantGaramond-MediumItalic", fontSize: 17, lineHeight: 22, textAlign: "right", marginTop: 0, marginBottom: 10, paddingRight: 2 },
  what: { fontFamily: "Montserrat-Medium", fontSize: 10, lineHeight: 15, letterSpacing: 0.6 },
  details: { alignItems: "center", paddingHorizontal: 20, paddingTop: 16 },
  titleWrap: { alignItems: "center", paddingTop: 8, marginBottom: 18 },
  title: { fontFamily: "Jost-Light", fontSize: 26, lineHeight: 34, textAlign: "center" },
  table: { alignSelf: "stretch" },
  tableRow: { flexDirection: "row", alignItems: "stretch" },
  cell: { flex: 1, minWidth: 0, paddingHorizontal: 9, paddingTop: 14, paddingBottom: 16 },
  cellLabel: { fontFamily: "Montserrat-ExtraBold", fontSize: 10.5, lineHeight: 14, letterSpacing: 0.4, marginBottom: 6 },
  cellText: { fontFamily: "Montserrat-Medium", fontSize: 9.5, lineHeight: 14, letterSpacing: 0.5, textTransform: "uppercase" },
});
