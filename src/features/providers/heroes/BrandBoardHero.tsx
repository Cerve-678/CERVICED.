// src/features/providers/heroes/BrandBoardHero.tsx
//
// The Brand board page style (owner, 2026-12-30, round eight: "build them,
// merge when done"; mockup .claude/handoffs/round8/project/BrandBoard.dc.html,
// references ref-2/3/4 in .claude/handoffs/round8/). The page laid out like a
// brand identity board: a bento of rounded tiles on their page colour, built
// only from what the app already knows about the artist, so every board looks
// like their own brand. Nothing on it is set by hand for this style.
//
// Its five colours (heroes/brandBoardColours) are worked out from theirs and
// every tile sits on one of them, with ink that reads on it.
//
// The top (hero 'brandBoardTop'): a tall rounded tile of their top photo (a
// wash of their colours without one) with the name centred over it in their
// Business Name Font (Shrikhand until they pick one), fitted so it's never
// cut off, what they do and where in small spaced capitals near its foot, and
// Book. Under it two tiles: the five colours stacked with their hex codes, and
// a type sample ("Aa", the font's name, its letters and figures); then three
// squares: their logo (or their initial on their accent), a round stamp with
// their name and area running round it, and their photo.
//
// Below the top: About on a tile, the photos as one big and two small tiles
// (photoLayout 'brandBento'), the services as ruled rows in an outlined tile
// (serviceLayout 'brandRows'), the policies as tiles two across in the five
// colours in turn (policies 'brandTiles'), Hours and Find me side by side on a
// tile, and a Book pill the page's width in their accent as picked.

import React, { useId, useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Defs, Path, Text as SvgText, TextPath } from "react-native-svg";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { DEFAULT_PROVIDER_FONT, PROVIDER_FONTS, resolveProviderFontFamily, resolveProviderNameLineHeight } from "../../../constants/providerFonts";
import { withAlpha } from "../../../constants/providerThemes";
import { tr, useTranslation } from "../../../i18n";
import { HeroPhoto } from "../HeroPhoto";
import { nameInkUnits } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";
import { boardLabelOn, brandBoardColours, brandBoardPolicyTile, type BoardSwatch, type BrandBoardColours } from "./brandBoardColours";

export const BOARD_SANS = "Jost-Regular";
export const BOARD_SANS_MEDIUM = "Jost-Medium";
/** The name's face until they pick a Business Name Font: a fat rounded
 *  display face, like the mockup's. */
export const BOARD_DEFAULT_FONT = "shrikhand";

/** The tiles' corners and the gaps between them. */
export const BOARD_RADIUS = 18;
export const BOARD_GAP = 12;
/** The board's sides. */
const SIDE = 16;

/** The face the board letters the name in: their pick, else its own. */
export interface BoardFace {
  key: string;
  family: string;
  /** Its name in the font list, for the type sample. */
  name: string;
}

/** Classic (the default) counts as no pick, as on every style that keeps its
 *  own lettering until one is picked. */
export function brandBoardFace(pickedFont: string | null | undefined): BoardFace {
  const picked = pickedFont && pickedFont !== DEFAULT_PROVIDER_FONT && PROVIDER_FONTS.some(font => font.key === pickedFont);
  const key = picked ? pickedFont : BOARD_DEFAULT_FONT;
  const font = PROVIDER_FONTS.find(option => option.key === key);
  return { key, family: resolveProviderFontFamily(key), name: font?.name ?? key };
}

/** How wide a line is in `family` at size 1, ink to ink; a fair guess for a
 *  face that wasn't measured. */
function lineUnits(family: string, line: string): number {
  return nameInkUnits(family, line) ?? Array.from(line).length * 0.62;
}

/**
 * The name broken into up to three lines and the largest size that fits
 * every line in `room` across and `height` down, in the face's own line
 * height, never above `most`. Lines break only between words, so a long
 * one-word name gets smaller rather than split.
 */
export function brandBoardNameFit(
  name: string,
  face: BoardFace,
  room: number,
  height: number,
  most = 72,
): { lines: string[]; size: number } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return { lines: [""], size: most };
  const lineRatio = resolveProviderNameLineHeight(face.key, 100) / 100;
  let best: { lines: string[]; size: number } | null = null;
  const consider = (lines: string[]) => {
    const widest = Math.max(...lines.map(line => lineUnits(face.family, line)), 0.3);
    const size = Math.floor(Math.min(most, room / widest, height / (lines.length * lineRatio)));
    if (!best || size > best.size) best = { lines, size };
  };
  consider([words.join(" ")]);
  for (let a = 1; a < words.length; a++) {
    consider([words.slice(0, a).join(" "), words.slice(a).join(" ")]);
    for (let b = a + 1; b < words.length; b++) {
      consider([words.slice(0, a).join(" "), words.slice(a, b).join(" "), words.slice(b).join(" ")]);
    }
  }
  const fit = best as { lines: string[]; size: number } | null;
  return fit ? { lines: fit.lines, size: Math.max(14, fit.size) } : { lines: [words.join(" ")], size: most };
}

/** The ring's words: their name (already lettered: capitals unless they
 *  picked AA / Ab / aa) and area, round and round, sized so a whole number of
 *  turns fills the ring. */
export function brandBoardRing(name: string, area: string, circumference: number): { text: string; fontSize: number; letterSpacing: number } {
  const unit = `${[name.trim(), area.trim().toUpperCase()].filter(Boolean).join(" · ")} · `;
  // Jost's capitals average a little over half the size across.
  const glyph = 0.62;
  for (const fontSize of [8.5, 7.5, 6.5]) {
    const perChar = fontSize * glyph + 1.2;
    const turns = Math.floor(circumference / (unit.length * perChar));
    if (turns >= 1) {
      const text = unit.repeat(turns);
      const letterSpacing = Math.max(0.6, (circumference - text.length * fontSize * glyph) / text.length);
      return { text, fontSize, letterSpacing };
    }
  }
  // Too long for one turn even small: the name alone, cut to fit.
  const fontSize = 6.5;
  const fits = Math.max(4, Math.floor(circumference / (fontSize * glyph + 0.6)) - 2);
  const text = `${name.trim().slice(0, fits)} · `;
  return { text, fontSize, letterSpacing: 0.6 };
}

/** Their first letter, for the logo tile and the stamp. */
export function boardInitial(name: string): string {
  return Array.from(name.trim())[0] ?? "";
}

// ---------------------------------------------------------------------------
// The top
// ---------------------------------------------------------------------------

const TOP_HEIGHT = 440;

export function BrandBoardHero({
  pickedFont = null,
  name,
  ringName,
  kicker,
  location,
  accent,
  page,
  card,
  hasLogo,
  logo,
  photoUri,
  portraitUri,
  onOpenPhoto,
  onBookNow,
  tick,
  details,
}: {
  /** Their Business Name Font, once they pick one (pickedNameFont). */
  pickedFont?: string | null;
  name: string;
  /** Their name for the stamp's ring: in capitals unless they picked a
   *  lettering (ProfileHero's cased(name, "upper")). */
  ringName: string;
  /** What they do ("LASHES · BROWS"). */
  kicker: string;
  location: string;
  /** Their colour exactly as picked. */
  accent: string;
  page: string;
  card: string;
  /** Whether they have a logo; without one the tile shows their initial. */
  hasLogo: boolean;
  /** Their logo at the size given (the hero's renderLogo). */
  logo: (size: number) => React.ReactNode;
  /** Their top photo (Branding → Your Photos, one). */
  photoUri: string | null | undefined;
  /** "A photo of you", for the third square. */
  portraitUri: string | null | undefined;
  onOpenPhoto?: (() => void) | undefined;
  /** Left out where nothing can be booked here (a link-only page). */
  onBookNow?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  useTranslation();
  const colours = brandBoardColours(page, card, accent);
  const face = brandBoardFace(pickedFont);
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const inner = (width > 0 ? width : 390) - SIDE * 2;
  const half = Math.floor((inner - BOARD_GAP) / 2);
  const third = Math.floor((inner - BOARD_GAP * 2) / 3);
  const fit = brandBoardNameFit(name, face, inner - 48, 220);
  const lineHeight = resolveProviderNameLineHeight(face.key, fit.size);
  // Over a photo the name is in their pale colour on a veil of their deep
  // one; over the wash of their colours, in whichever ink reads on it.
  const onTop = photoUri ? colours.light.hex : colours.accent.ink;
  const trade = [kicker.trim(), location.trim()].filter(Boolean).join(" · ");
  return (
    <View onLayout={onLayout} style={styles.board}>
      <TouchableOpacity
        activeOpacity={0.9}
        disabled={!photoUri || !onOpenPhoto}
        onPress={onOpenPhoto}
        accessibilityRole={photoUri && onOpenPhoto ? "imagebutton" : undefined}
        style={[styles.tile, styles.top]}
      >
        {photoUri ? (
          <>
            <HeroPhoto uri={photoUri} />
            <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: withAlpha(colours.deep.hex, 0.38) }]} />
          </>
        ) : (
          <LinearGradient colors={[colours.accent.hex, colours.deep.hex]} start={{ x: 0.2, y: 0 }} end={{ x: 0.8, y: 1 }} style={StyleSheet.absoluteFill} />
        )}
        <View pointerEvents="box-none" style={styles.topWords}>
          <View accessible accessibilityRole="header" accessibilityLabel={name} style={styles.name}>
            {fit.lines.map((line, index) => (
              <Text
                key={`${index}-${line}`}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
                style={withScriptRoom([styles.nameLine, { color: onTop, fontFamily: face.family, fontSize: fit.size, lineHeight }])}
              >
                {line}
              </Text>
            ))}
          </View>
        </View>
        <View pointerEvents="box-none" style={styles.topFoot}>
          {trade || tick ? (
            <View style={styles.tradeRow}>
              {trade ? <Text style={[styles.trade, { color: onTop }]} numberOfLines={2}>{trade.toUpperCase()}</Text> : null}
              {tick}
            </View>
          ) : null}
          {onBookNow ? (
            <TouchableOpacity
              onPress={onBookNow}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={tr("discover.page.bookNowGoToServices")}
              style={[styles.topBook, { backgroundColor: colours.accent.hex, borderColor: withAlpha(colours.accent.ink, 0.25) }]}
            >
              <Text style={[styles.topBookText, { color: colours.accent.ink, fontFamily: face.family }]} numberOfLines={1}>{tr("maintenance.countdown.bookNow")}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </TouchableOpacity>

      {details ? <View style={styles.details}>{details}</View> : null}

      <View style={styles.row}>
        <View style={[styles.tile, { width: half, borderColor: colours.line, borderWidth: StyleSheet.hairlineWidth }]}>
          {colours.five.map((swatch, index) => (
            <View key={`${index}-${swatch.hex}`} style={[styles.swatch, { backgroundColor: swatch.hex }]}>
              <Text style={[styles.hex, { color: swatch.ink }]}>{swatch.hex}</Text>
            </View>
          ))}
        </View>
        <TypeSample face={face} swatch={colours.light} width={half} />
      </View>

      <View style={styles.squares}>
        <View style={[styles.tile, styles.square, { width: third, height: third, backgroundColor: colours.accent.hex }]}>
          {hasLogo ? logo(Math.round(third * 0.74)) : (
            <Text style={withScriptRoom([styles.initial, { color: colours.accent.ink, fontFamily: face.family, fontSize: Math.round(third * 0.5), lineHeight: resolveProviderNameLineHeight(face.key, Math.round(third * 0.5)) }])}>
              {boardInitial(name)}
            </Text>
          )}
        </View>
        <View style={[styles.tile, styles.square, { width: third, height: third, backgroundColor: colours.blush.hex }]}>
          <BrandBoardStamp name={ringName} area={location} face={face} ink={colours.blush.ink} size={Math.round(third * 0.86)} />
        </View>
        <View style={[styles.tile, { width: third, height: third, backgroundColor: colours.warm.hex }]}>
          {portraitUri ? (
            <Image source={{ uri: portraitUri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={portraitUri} accessibilityLabel={name} />
          ) : null}
        </View>
      </View>
    </View>
  );
}

/** "Aa" big in their face, the face's name, and its letters and figures. */
function TypeSample({ face, swatch, width }: { face: BoardFace; swatch: BoardSwatch; width: number }) {
  const room = width - 28;
  const big = Math.max(32, Math.min(76, Math.floor(room / lineUnits(face.family, "Aa"))));
  const small = Math.max(10, Math.min(15, Math.floor(room / lineUnits(face.family, "abcdefghijklm"))));
  return (
    <View style={[styles.tile, styles.type, { width, backgroundColor: swatch.hex }]}>
      <Text style={withScriptRoom([{ color: swatch.ink, fontFamily: face.family, fontSize: big, lineHeight: resolveProviderNameLineHeight(face.key, big) }])} numberOfLines={1}>Aa</Text>
      <Text style={[styles.faceName, { color: swatch.ink }]} numberOfLines={1}>{face.name}</Text>
      <Text style={withScriptRoom([{ color: swatch.ink, fontFamily: face.family, fontSize: small, lineHeight: resolveProviderNameLineHeight(face.key, small) }])}>
        {"abcdefghijklm\nnopqrstuvwxyz\n0123456789"}
      </Text>
    </View>
  );
}

/** A round stamp: their name and area round a ring, their initial in the middle. */
export function BrandBoardStamp({ name, area, face, ink, size }: { name: string; area: string; face: BoardFace; ink: string; size: number }) {
  const id = `ring${useId().replace(/[^a-zA-Z0-9]/g, "")}`;
  const r = 34;
  const ring = brandBoardRing(name, area, 2 * Math.PI * r);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={[name, area].filter(Boolean).join(", ")}>
      <Svg width={size} height={size} viewBox="0 0 96 96">
        <Defs>
          {/* A full turn from the left, clockwise. */}
          <Path id={id} d={`M${48 - r} 48 a${r} ${r} 0 1 1 ${r * 2} 0 a${r} ${r} 0 1 1 ${-r * 2} 0`} fill="none" />
        </Defs>
        <Circle cx={48} cy={48} r={46} fill="none" stroke={ink} strokeWidth={1.5} />
        <SvgText fill={ink} fontSize={ring.fontSize} letterSpacing={ring.letterSpacing} fontFamily={BOARD_SANS_MEDIUM}>
          <TextPath href={`#${id}`}>{ring.text}</TextPath>
        </SvgText>
        <SvgText x={48} y={55} fill={ink} fontSize={20} fontFamily={face.family} textAnchor="middle">{boardInitial(name)}</SvgText>
      </Svg>
    </View>
  );
}

// ---------------------------------------------------------------------------
// The titles
// ---------------------------------------------------------------------------

/** Brand board's own words for its titles, where they differ from the usual ones. */
const BOARD_TITLES: Partial<Record<PageSectionKey, string>> = {
  hours: "Hours",
  contact: "Find me",
};

/** A title: small spaced capitals in their colour, as a board labels its tiles. */
export function BrandBoardTitle({ section, custom, title, colour }: {
  section: PageSectionKey;
  /** The name the provider gave the section, if they did. */
  custom: string | null;
  /** The usual title. */
  title: string;
  colour: string;
}) {
  const words = custom ?? BOARD_TITLES[section] ?? title;
  return (
    <Text accessibilityRole="header" accessibilityLabel={words} style={[styles.label, { color: colour }]}>
      {words.toUpperCase()}
    </Text>
  );
}

// ---------------------------------------------------------------------------
// The policies
// ---------------------------------------------------------------------------

export interface BoardPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | null | undefined;
}

/** The policies as tiles two across, in the five colours in turn. */
export function BrandBoardPolicies({ rows, colours }: { rows: readonly BoardPolicyRow[]; colours: BrandBoardColours }) {
  return (
    <View style={styles.policies}>
      {rows.map((row, index) => {
        const tile = brandBoardPolicyTile(colours, index);
        return (
          <View key={row.label} style={[styles.tile, styles.policy, { backgroundColor: tile.hex }]}>
            <Text style={[styles.label, { color: tile.ink }]}>{row.label.toUpperCase()}</Text>
            <Text style={[styles.policyText, { color: tile.ink }]}>{row.value}</Text>
            {row.notes?.map(note => <Text key={note} style={[styles.policyNote, { color: tile.ink }]}>{note}</Text>)}
            {row.tag ? <Text style={[styles.policyNote, { color: boardLabelOn(colours, tile) }]}>{row.tag}</Text> : null}
          </View>
        );
      })}
    </View>
  );
}

// ---------------------------------------------------------------------------
// The photos
// ---------------------------------------------------------------------------

export interface BoardPhoto {
  key: string;
  uri: string;
  label: string;
}

/** One big photo beside two small ones, then two across under them. */
export function BrandBoardPhotos({ photos, onOpen, disabled }: {
  photos: readonly BoardPhoto[];
  onOpen: (index: number) => void;
  disabled: boolean;
}) {
  const tile = (photo: BoardPhoto, index: number, style: object) => (
    <TouchableOpacity
      key={photo.key}
      activeOpacity={0.88}
      disabled={disabled}
      onPress={() => onOpen(index)}
      accessibilityRole="imagebutton"
      accessibilityLabel={photo.label}
      style={[styles.tile, style]}
    >
      <Image source={{ uri: photo.uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={photo.key} />
    </TouchableOpacity>
  );
  const [first, second, third] = photos;
  const rest = photos.slice(3);
  return (
    <View style={styles.photos}>
      {first ? (
        <View style={styles.photoTop}>
          {tile(first, 0, second ? styles.photoBig : styles.photoWhole)}
          {second ? (
            <View style={styles.photoSide}>
              {tile(second, 1, styles.photoSmall)}
              {third ? tile(third, 2, styles.photoSmall) : null}
            </View>
          ) : null}
        </View>
      ) : null}
      {rest.length > 0 ? (
        <View style={styles.photoRest}>
          {rest.map((photo, index) => tile(photo, index + 3, styles.photoHalf))}
        </View>
      ) : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// The foot
// ---------------------------------------------------------------------------

/** Book now, a pill the page's width in their accent as picked, its word in their face. */
export function BrandBoardBook({ colours, pickedFont, onBook }: {
  colours: BrandBoardColours;
  pickedFont: string | null | undefined;
  onBook: () => void;
}) {
  useTranslation();
  const face = brandBoardFace(pickedFont);
  return (
    <TouchableOpacity
      onPress={onBook}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={tr("discover.page.bookNowGoToServices")}
      style={[styles.footBook, { backgroundColor: colours.accent.hex }]}
    >
      <Text style={withScriptRoom([styles.footBookText, { color: colours.accent.ink, fontFamily: face.family, lineHeight: resolveProviderNameLineHeight(face.key, 22) }])} numberOfLines={1}>
        {tr("maintenance.countdown.bookNow")}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  board: { width: "100%", paddingHorizontal: SIDE, paddingBottom: BOARD_GAP, gap: BOARD_GAP },
  tile: { borderRadius: BOARD_RADIUS, overflow: "hidden" },
  top: { height: TOP_HEIGHT, width: "100%" },
  topWords: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, paddingBottom: 90 },
  name: { alignItems: "center" },
  nameLine: { textAlign: "center", fontWeight: "400" },
  topFoot: { position: "absolute", left: 16, right: 16, bottom: 18, alignItems: "center", gap: 14 },
  tradeRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
  trade: { fontFamily: BOARD_SANS_MEDIUM, fontWeight: "400", fontSize: 11, lineHeight: 16, letterSpacing: 2, textAlign: "center" },
  topBook: { minHeight: 44, minWidth: 150, paddingHorizontal: 26, borderRadius: 22, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  topBookText: { fontWeight: "400", fontSize: 17 },
  details: { alignItems: "center" },
  row: { flexDirection: "row", alignItems: "stretch", gap: BOARD_GAP },
  squares: { flexDirection: "row", alignItems: "flex-start", gap: BOARD_GAP },
  square: { alignItems: "center", justifyContent: "center" },
  swatch: { height: 50, justifyContent: "flex-end", paddingHorizontal: 12, paddingBottom: 7 },
  hex: { fontFamily: BOARD_SANS, fontWeight: "400", fontSize: 11, lineHeight: 14 },
  type: { paddingHorizontal: 14, paddingVertical: 16 },
  faceName: { fontFamily: BOARD_SANS_MEDIUM, fontWeight: "400", fontSize: 14, lineHeight: 19, marginTop: 8, marginBottom: 6 },
  initial: { fontWeight: "400", textAlign: "center" },
  label: { fontFamily: BOARD_SANS_MEDIUM, fontWeight: "400", fontSize: 11, lineHeight: 15, letterSpacing: 2 },
  policies: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", rowGap: BOARD_GAP },
  policy: { width: "48%", paddingHorizontal: 14, paddingVertical: 16, gap: 8 },
  policyText: { fontFamily: BOARD_SANS, fontWeight: "400", fontSize: 13, lineHeight: 19 },
  policyNote: { fontFamily: BOARD_SANS, fontWeight: "400", fontSize: 12, lineHeight: 17 },
  photos: { gap: BOARD_GAP },
  photoTop: { flexDirection: "row", alignItems: "stretch", gap: BOARD_GAP, height: 300 },
  photoBig: { flex: 2 },
  photoWhole: { flex: 1 },
  photoSide: { flex: 1, gap: BOARD_GAP },
  photoSmall: { flex: 1 },
  photoRest: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start", justifyContent: "space-between", rowGap: BOARD_GAP },
  photoHalf: { width: "48%", aspectRatio: 1 },
  footBook: { height: 60, borderRadius: 30, alignItems: "center", justifyContent: "center", paddingHorizontal: 24, marginTop: 6, marginBottom: 30 },
  footBookText: { fontWeight: "400", fontSize: 22 },
});
