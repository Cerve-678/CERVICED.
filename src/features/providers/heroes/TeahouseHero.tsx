// src/features/providers/heroes/TeahouseHero.tsx
//
// The Teahouse page style (owner, 2026-12-30, round eight: "build them"; the
// first Teahouse on the canvas "Page styles: round eight", after a brown and
// pink tea-house brand board, .claude/handoffs/round8/ref-4-brown-pink.jpg).
// The board's whole palette shows on the page, each as a real surface (owner,
// 2026-12-30: "these designs were supposed to use multiple colours like the
// inspos"): near-black brown for the page, a brown panel under the services,
// soft pink for the About panel, the tiles and Book, mint for the policy rows
// and a tile of their logo, and white for the hours and contact card. The
// name and titles are in Kufam, the words in Encode Sans.
//
// The top (hero 'teahouseTop'): a wide photo with the name in their colour in
// big lowercase over it and what they do and where in spaced capitals under
// it; six square tiles three across (the name small on their colour, three of
// their photos, their logo on mint, and the name pressed into a dusty tile);
// then a strip of the five colours. Section titles are lowercase (heading
// 'teahouseLower'); the services (serviceLayout 'teahouseRows') are rows on
// the brown panel that book when tapped; the policies (policies
// 'teahouseRows') are mint rows with the name in a fixed column. The About
// is a big panel of their colour beside their initials, the work is two
// across (photoLayout 'teahouseTall'), and the page ends on a pill the page's
// width: "book with {name}".

import React, { useState } from "react";
import { Pressable, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import { Image } from "expo-image";
import { type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { nameTextUnits, pickedFaceOnly, pickedFitSize } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";

export const TEAHOUSE_HEAVY = "Kufam-ExtraBold";
export const TEAHOUSE_MEDIUM = "Kufam-Medium";
export const TEAHOUSE_BODY = "EncodeSans-Regular";
export const TEAHOUSE_BODY_MEDIUM = "EncodeSans-Medium";

/** The board's five colours. */
export const TEAHOUSE_GROUND = "#231509";
export const TEAHOUSE_PANEL = "#482B2B";
export const TEAHOUSE_PINK = "#E7C4C5";
export const TEAHOUSE_MINT = "#EAF1DC";
export const TEAHOUSE_WHITE = "#FDFDFD";
/** The words on the mint rows, as on the mockup. */
const MINT_INK = "#2E2016";

const HEX = /^#[0-9a-f]{6}$/i;

export interface TeahouseColours {
  ground: string;
  dark: boolean;
  /** The brown panel under the services, and the tiles that wait for a photo. */
  panel: string;
  /** On the panel: the service's name, its length, its price, the rule between rows. */
  onPanel: { name: string; sub: string; price: string; rule: string };
  /** Their colour exactly as picked: the About panel, the name tile, Book. */
  pink: string;
  /** The words on it (the brown, wherever it reads). */
  onPink: string;
  /** Titles and the name in their colour on the page: large, so 3:1. */
  title: string;
  /** Small words in their colour on the page: 4.5:1. */
  accent: string;
  /** Words on the page. */
  ink: string;
  soft: string;
  /** The rule over the hours and contact. */
  rule: string;
  mint: string;
  onMint: string;
  white: string;
  onWhite: string;
  /** The pressed tile, between their colour and the panel. */
  dusty: string;
  /** The strip under the tiles: the page, the panel, their colour, mint and white. */
  swatches: readonly [string, string, string, string, string];
}

/** The ink that reads best on `ground` of the brown, the page's near-black and white. */
function inkOn(ground: string): string {
  if (contrastRatio(TEAHOUSE_PANEL, ground) >= 4.5) return TEAHOUSE_PANEL;
  return contrastRatio(TEAHOUSE_WHITE, ground) >= contrastRatio(TEAHOUSE_GROUND, ground) ? TEAHOUSE_WHITE : TEAHOUSE_GROUND;
}

/** Teahouse's colours from their colour, the page's and, with make-your-own
 *  colours, their Card colour (the panel, as every box is). */
export function teahouseColours(accent: string, page: string, card?: string | null): TeahouseColours {
  const ground = HEX.test(page) ? page : TEAHOUSE_GROUND;
  const theirs = HEX.test(accent) ? accent : TEAHOUSE_PINK;
  const dark = isDarkColor(ground);
  const panel = card && HEX.test(card)
    ? card
    : ground.toUpperCase() === TEAHOUSE_GROUND
      ? TEAHOUSE_PANEL
      : blend(ground, dark ? "#FFFFFF" : "#000000", dark ? 0.12 : 0.72);
  const panelDark = isDarkColor(panel);
  const panelName = panelDark ? TEAHOUSE_WHITE : TEAHOUSE_GROUND;
  const price = accentOnSheet(theirs, panel, 4.5);
  const ink = dark ? TEAHOUSE_WHITE : TEAHOUSE_GROUND;
  return {
    ground,
    dark,
    panel,
    onPanel: {
      name: panelName,
      sub: accentOnSheet(blend(theirs, panelName, 0.35), panel, 4.5),
      price,
      rule: withAlpha(price, 0.25),
    },
    pink: theirs,
    onPink: inkOn(theirs),
    title: accentOnSheet(theirs, ground, 3),
    accent: accentOnSheet(theirs, ground, 4.5),
    ink,
    soft: accentOnSheet(dark ? "#D9C3C0" : "#5A4440", ground, 4.5),
    rule: dark ? blend(ground, "#FFFFFF", 0.14) : withAlpha(TEAHOUSE_PANEL, 0.4),
    mint: TEAHOUSE_MINT,
    onMint: MINT_INK,
    white: TEAHOUSE_WHITE,
    onWhite: TEAHOUSE_PANEL,
    dusty: blend(theirs, panel, 0.4),
    swatches: [ground, panel, theirs, TEAHOUSE_MINT, TEAHOUSE_WHITE],
  };
}

// ---------------------------------------------------------------------------
// The name, fitted
// ---------------------------------------------------------------------------

/** How tightly Kufam's letters sit, as a share of the size (-0.04em). */
const TRACKING = -0.04;

/** How wide a line is in Kufam ExtraBold, as a share of its size, measured
 *  with no tracking so a picked font has the room it was fitted to. */
export function teahouseWidth(text: string): number {
  return nameTextUnits(TEAHOUSE_HEAVY, text) ?? text.length * 0.6;
}

/** The words over `count` lines, split where the longest line is shortest. */
function evenLines(words: readonly string[], count: number): string[] {
  if (count <= 1 || words.length <= 1) return [words.join(" ")];
  let best: string[] = [words.join(" ")];
  let bestWidth = Infinity;
  for (let cut = 1; cut <= words.length - count + 1; cut += 1) {
    const lines = [words.slice(0, cut).join(" "), ...evenLines(words.slice(cut), count - 1)];
    const width = Math.max(...lines.map(teahouseWidth));
    if (width < bestWidth) {
      best = lines;
      bestWidth = width;
    }
  }
  return best;
}

/** The name fitted to `room`: up to `most`, on as few lines (three at most) as
 *  keep it at least `least`; a word too long for that is drawn smaller, so no
 *  word is ever cut off or broken. */
export function teahouseNameType(text: string, room: number, most: number, least: number): { lines: string[]; size: number } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { lines: [""], size: most };
  const fit = (lines: readonly string[]) => Math.min(most, Math.floor(room / Math.max(0.3, ...lines.map(teahouseWidth))));
  let best = { lines: [words.join(" ")], size: fit([words.join(" ")]) };
  for (let count = 2; count <= Math.min(3, words.length) && best.size < least; count += 1) {
    const lines = evenLines(words, count);
    if (fit(lines) > best.size) best = { lines, size: fit(lines) };
  }
  return best;
}

/** "Mira" → "Mi": the first two letters of the name, the first a capital. */
export function teahouseInitials(name: string): string {
  const letters = Array.from(name.replace(/[^\p{L}\p{N}]/gu, ""));
  if (letters.length === 0) return "";
  return `${letters[0]!.toUpperCase()}${(letters[1] ?? "").toLowerCase()}`;
}

/** The name in lines, fitted and lettered, in Kufam or their picked font. */
function FittedName({
  name,
  room,
  most,
  least,
  colour,
  pickedFont,
  header,
}: {
  name: string;
  room: number;
  most: number;
  least: number;
  colour: string;
  pickedFont: string | null;
  /** Their name as typed, read out as the page's header. Without it the
   *  lettering is hidden from screen readers (the tile's copy). */
  header?: string;
}) {
  const { lines, size: ownSize } = teahouseNameType(name, room, most, least);
  const size = pickedFitSize(ownSize, lines, pickedFont, TEAHOUSE_HEAVY);
  const face = pickedFaceOnly(pickedFont);
  return (
    <View
      accessible={Boolean(header)}
      accessibilityRole={header ? "header" : undefined}
      accessibilityLabel={header || undefined}
      importantForAccessibility={header ? "yes" : "no-hide-descendants"}
      accessibilityElementsHidden={!header}
    >
      {lines.map(line => (
        <Text
          key={line}
          style={withScriptRoom([
            styles.name,
            { color: colour, fontSize: size, lineHeight: Math.round(size * 1.08), letterSpacing: face ? 0 : size * TRACKING },
            face,
          ])}
        >
          {line}
        </Text>
      ))}
    </View>
  );
}

/** The name pressed into the dusty tile: a lit edge under it, a shadow over it. */
function PressedName({ name, room, colours }: { name: string; room: number; colours: TeahouseColours }) {
  const { lines, size } = teahouseNameType(name, room, 30, 16);
  const line = (key: string, colour: string, dx: number) => (
    <View key={key} style={dx === 0 ? null : [StyleSheet.absoluteFill, { transform: [{ translateX: dx }, { translateY: dx }] }]}>
      {lines.map(text => (
        <Text key={text} style={[styles.name, { color: colour, fontSize: size, lineHeight: Math.round(size * 1.08), letterSpacing: size * TRACKING }]}>{text}</Text>
      ))}
    </View>
  );
  return (
    <View testID="teahouse-pressed" accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {line("light", "rgba(255,255,255,0.28)", 1)}
      {line("shadow", "rgba(0,0,0,0.30)", -1)}
      {line("face", colours.dusty, 0)}
    </View>
  );
}

// ---------------------------------------------------------------------------
// The top
// ---------------------------------------------------------------------------

/** How far in from the page's sides the top sits. */
const SIDE = 20;
/** The gap between the tiles. */
const GAP = 8;
/** Inside the wide photo, the room each side of the name. */
const NAME_INSET = 16;

export function TeahouseHero({
  pickedFont = null,
  name,
  phrase,
  location,
  accent,
  page,
  logo,
  photoUris,
  onOpenPhoto,
  tick,
  details,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do as a phrase ("Brows"). */
  phrase: string;
  location: string;
  /** Their colour exactly as picked. */
  accent: string;
  page: string;
  /** Their logo at the size given (the hero's renderLogo), on the mint tile. */
  logo: (size: number) => React.ReactNode;
  /** Up to four of their photos: the wide one, then three tiles. */
  photoUris: readonly string[];
  onOpenPhoto?: ((index: number) => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  useTranslation();
  const picked = useHeroNameCase();
  const colours = teahouseColours(accent, page);
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const across = (width > 0 ? width : 390) - SIDE * 2;
  const tile = Math.floor((across - GAP * 2) / 3);
  // Lowercase, as the board's wordmark, until they pick their own lettering.
  const lettered = letterName(name, "lower", picked);
  const place = [phrase, location.trim()].filter(Boolean).join(" · ").toUpperCase();
  const tiles: React.ReactNode[] = [
    <View key="name" style={[styles.tile, styles.tileCentre, { width: tile, backgroundColor: colours.pink }]}>
      <FittedName name={lettered} room={tile - 16} most={30} least={16} colour={colours.onPink} pickedFont={pickedFont} />
    </View>,
    ...[1, 2, 3].map(index => {
      const uri = photoUris[index];
      return uri ? (
        <Pressable
          key={`photo-${index}`}
          onPress={onOpenPhoto ? () => onOpenPhoto(index) : undefined}
          disabled={!onOpenPhoto}
          accessibilityRole="imagebutton"
          accessibilityLabel={tr("discover.page.linenTopPhoto")}
          style={[styles.tile, { width: tile, backgroundColor: colours.panel }]}
        >
          <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
        </Pressable>
      ) : (
        // No photo for this tile yet: the panel's brown, as on the board.
        <View key={`photo-${index}`} style={[styles.tile, { width: tile, backgroundColor: colours.panel }]} />
      );
    }),
    <View key="logo" style={[styles.tile, styles.tileCentre, { width: tile, backgroundColor: colours.mint }]}>{logo(Math.round(tile * 0.62))}</View>,
    <View key="pressed" style={[styles.tile, styles.tileCentre, { width: tile, backgroundColor: colours.dusty }]}>
      <PressedName name={lettered} room={tile - 16} colours={colours} />
    </View>,
  ];
  return (
    <View onLayout={onLayout} style={styles.top}>
      <View style={[styles.wide, { backgroundColor: colours.panel }]}>
        {photoUris[0] ? (
          <Pressable
            onPress={onOpenPhoto ? () => onOpenPhoto(0) : undefined}
            disabled={!onOpenPhoto}
            accessibilityRole="imagebutton"
            accessibilityLabel={tr("discover.page.linenTopPhoto")}
            style={StyleSheet.absoluteFill}
          >
            <Image source={{ uri: photoUris[0] }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
            {/* A light shade, so the name reads over any photo. */}
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(TEAHOUSE_GROUND, 0.28) }]} />
          </Pressable>
        ) : null}
        <View pointerEvents="box-none" style={styles.wideWords}>
          <FittedName name={lettered} room={across - NAME_INSET * 2} most={74} least={40} colour={colours.pink} pickedFont={pickedFont} header={name} />
          {place || tick ? (
            <View pointerEvents="none" style={styles.placeRow}>
              {place ? <Text style={[styles.place, { color: colours.pink }]}>{place}</Text> : null}
              {tick}
            </View>
          ) : null}
        </View>
      </View>
      <View style={styles.tiles}>{tiles}</View>
      <View testID="teahouse-swatches" style={styles.swatches} accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
        {colours.swatches.map((colour, index) => (
          <View key={`swatch-${index}`} style={[styles.swatch, { backgroundColor: colour }, index === 0 && { borderWidth: 1, borderColor: colours.rule }]} />
        ))}
      </View>
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Titles
// ---------------------------------------------------------------------------

/** Teahouse's words for its titles, where they differ from the usual ones
 *  (the same words Parlour uses), lowercased as every title here is. */
const TEAHOUSE_TITLES: Partial<Record<PageSectionKey, string>> = {
  portfolio: "Recent Work",
  hours: "Hours",
  contact: "Find me",
};

/** A Teahouse title: lowercase Kufam in their colour. `small` is the label
 *  over the hours and contact columns: spaced capitals. */
export function TeahouseTitle({ section, custom, title, colours, small = false }: {
  section: PageSectionKey;
  /** The name the provider gave the section, if they did. */
  custom: string | null;
  /** The usual title. */
  title: string;
  colours: TeahouseColours;
  small?: boolean;
}) {
  const words = custom ?? TEAHOUSE_TITLES[section] ?? title;
  return small ? (
    <Text accessibilityRole="header" accessibilityLabel={words} style={[styles.label, { color: colours.onWhite }]}>
      {words.toUpperCase()}
    </Text>
  ) : (
    <Text accessibilityRole="header" accessibilityLabel={words} style={[styles.title, { color: colours.title }]}>
      {words.toLowerCase()}
    </Text>
  );
}

// ---------------------------------------------------------------------------
// About
// ---------------------------------------------------------------------------

/** Their About on a big panel of their colour, their initials huge on the left. */
export function TeahouseAbout({ name, label, colours, children }: {
  name: string;
  /** The About's title (their own, if they named it). */
  label: string;
  colours: TeahouseColours;
  children: React.ReactNode;
}) {
  const initials = teahouseInitials(name);
  return (
    <View style={[styles.about, { backgroundColor: colours.pink }]}>
      {initials ? (
        <Text accessible={false} importantForAccessibility="no" style={[styles.initials, { color: colours.onPink }]}>{initials}</Text>
      ) : null}
      <View style={styles.aboutWords}>
        <Text accessibilityRole="header" style={[styles.label, { color: colours.onPink }]}>{label.toUpperCase()}</Text>
        <View style={styles.aboutBody}>{children}</View>
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------
// Policies
// ---------------------------------------------------------------------------

export interface TeahousePolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
}

/** The policies as mint rows stacked, the name in a fixed column on the left.
 *  With make-your-own colours the rows are their Card colour (`box`). */
export function TeahousePolicies({ rows, box }: {
  rows: readonly TeahousePolicyRow[];
  /** The rows' fill and words. */
  box: { card: string; ink: string; soft: string };
}) {
  return (
    <View style={styles.policies}>
      {rows.map(row => (
        <View key={row.label} style={[styles.policy, { backgroundColor: box.card }]}>
          <Text style={[styles.policyLabel, { color: box.ink }]}>{row.label.toLowerCase()}</Text>
          <View style={styles.policyWords}>
            <Text style={[styles.policyText, { color: box.ink }]}>{row.value}</Text>
            {row.notes?.map(note => <Text key={note} style={[styles.policyNote, { color: box.soft }]}>{note}</Text>)}
            {row.tag ? <Text style={[styles.policyNote, { color: box.soft }]}>{row.tag}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/** The mint rows' own colours, before any Card colour of theirs. */
export function teahousePolicyBox(colours: TeahouseColours): { card: string; ink: string; soft: string } {
  return { card: colours.mint, ink: colours.onMint, soft: colours.onMint };
}

// ---------------------------------------------------------------------------
// The foot
// ---------------------------------------------------------------------------

/** The page's last word: a pill of their colour the page's width, "book with {name}". */
export function TeahouseFoot({ name, colours, onBook }: {
  name: string;
  colours: TeahouseColours;
  /** Left out where nothing can be booked here (a link-only page). */
  onBook?: (() => void) | undefined;
}) {
  useTranslation();
  const picked = useHeroNameCase();
  if (!onBook) return null;
  return (
    <TouchableOpacity
      onPress={onBook}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={tr("discover.profile.bookWithA11y", { name })}
      style={[styles.footBook, { backgroundColor: colours.pink }]}
    >
      <Text style={[styles.footBookText, { color: colours.onPink }]} numberOfLines={2}>
        {tr("discover.page.teahouseBookWith", { name: letterName(name, "lower", picked) })}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  top: { width: "100%", paddingTop: 8 },
  wide: { marginHorizontal: SIDE, minHeight: 250, overflow: "hidden", justifyContent: "center" },
  wideWords: { alignItems: "center", paddingHorizontal: NAME_INSET, paddingVertical: 24 },
  name: { fontFamily: TEAHOUSE_HEAVY, fontWeight: "400", textAlign: "center" },
  placeRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 10 },
  place: { flexShrink: 1, fontFamily: TEAHOUSE_BODY, fontSize: 12, lineHeight: 17, letterSpacing: 2.9, textAlign: "center" },
  // alignItems flex-start: a phone draws stretched aspect-ratio tiles flat.
  tiles: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", gap: GAP, marginHorizontal: SIDE, marginTop: 14 },
  tile: { aspectRatio: 1, overflow: "hidden" },
  tileCentre: { alignItems: "center", justifyContent: "center", paddingHorizontal: 8 },
  swatches: { flexDirection: "row", height: 54, marginHorizontal: SIDE, marginTop: 34 },
  swatch: { flex: 1 },
  details: { marginTop: 22, alignItems: "center", paddingHorizontal: SIDE },
  title: { fontFamily: TEAHOUSE_MEDIUM, fontWeight: "400", fontSize: 26, lineHeight: 32, marginBottom: 14 },
  label: { fontFamily: TEAHOUSE_BODY_MEDIUM, fontWeight: "400", fontSize: 11, lineHeight: 15, letterSpacing: 2.2, marginBottom: 8 },
  about: { flexDirection: "row", alignItems: "flex-start", gap: 18, paddingTop: 26, paddingBottom: 28, paddingHorizontal: 22, marginBottom: 14 },
  initials: { fontFamily: TEAHOUSE_MEDIUM, fontWeight: "400", fontSize: 92, lineHeight: 96, marginTop: -8, flexShrink: 0 },
  aboutWords: { flex: 1, minWidth: 0 },
  aboutBody: { marginTop: 2 },
  policies: { gap: 8 },
  policy: { flexDirection: "row", alignItems: "flex-start", gap: 14, paddingVertical: 14, paddingHorizontal: 16 },
  policyLabel: { width: 84, flexShrink: 0, fontFamily: TEAHOUSE_HEAVY, fontWeight: "400", fontSize: 15, lineHeight: 20 },
  policyWords: { flex: 1, minWidth: 0 },
  policyText: { fontFamily: TEAHOUSE_BODY, fontWeight: "400", fontSize: 13, lineHeight: 21 },
  policyNote: { fontFamily: TEAHOUSE_BODY, fontWeight: "400", fontSize: 12, lineHeight: 18, marginTop: 4 },
  footBook: { minHeight: 58, alignItems: "center", justifyContent: "center", paddingHorizontal: 20, paddingVertical: 12, marginTop: 26, marginBottom: 8 },
  footBookText: { fontFamily: TEAHOUSE_HEAVY, fontWeight: "400", fontSize: 20, lineHeight: 26, letterSpacing: -0.4, textAlign: "center" },
});
