// src/features/providers/heroes/StickerHero.tsx
//
// The Sticker top and its numbered sticker policies, after the "steal my
// fonts" collage the owner sent on 2026-12-19 (design canvas "Page styles:
// round five", artboard Sticker; references in .claude/handoffs/round5/). The
// owner asked for its top and its deposit section in Custom ("stick top for
// customd its deposit section"), so these are Custom picks, not a page style.
//
// The top (hero 'dieCutTop'): a wall of their photos, darkened, behind the
// name in thin lowercase cut out like a die-cut sticker with a white edge,
// "@handle xoxo" on a sticker of the second colour, what they do and where, a
// white "book now" ringed in their colour, a halftone burst, and their cut-out
// (Branding → A cut-out of you) in the corner, else their photo of them.
// The policies (policies 'dieCutNumbered'): two across on die-cut white
// stickers, tilting in turn, each numbered in a circle of their colour.
//
// The second colour is Zine's: their colour turned round the colour wheel.

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type StyleProp, type TextStyle, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { blend, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { glazeCutout } from "./GlazeHero";
import { Halftone, zineHeavyLines, zineSecond } from "./ZineHero";

export const STICKER_THIN = "Jost-Light";
export const STICKER_BODY = "Jost-Regular";
export const STICKER_MEDIUM = "Jost-Medium";

/** The wall's ground, and the tones it shows where there are no photos. */
const WALL_GROUND = "#2C2B2E";
const WALL_TONES = ["#6E5A52", "#8A7A70", "#4E4A55", "#7B6F80", "#5B5048", "#9A8C82", "#59545E", "#80706A", "#4A4650", "#776A63", "#5E5866", "#8C7F76"];
/** The wall's tiles: three across, four down. */
const WALL_TILES = 12;
/** The grey line round the thin letters, so white reads on the white edge. */
const STICKER_STROKE = "#8B8B92";

const HEX = /^#[0-9a-f]{6}$/i;

const inkOn = (fill: string) => (isDarkColor(fill) ? "#FFFFFF" : "#1C1B1F");

export interface StickerColours {
  dark: boolean;
  ink: string;
  soft: string;
  /** A sticker's face; its edge is always white. */
  card: string;
  accent: string;
  onAccent: string;
  second: string;
}

/** Sticker's colours from their colour and the page's. */
export function stickerColours(accent: string, page: string): StickerColours {
  const ground = HEX.test(page) ? page : "#E9E8EC";
  const theirs = HEX.test(accent) ? accent : "#5FE1E8";
  const dark = isDarkColor(ground);
  return {
    dark,
    ink: dark ? "#F2F1F4" : "#1C1B1F",
    soft: dark ? "#B9B7BF" : "#55535B",
    card: dark ? blend(ground, "#FFFFFF", 0.08) : "#FFFFFF",
    accent: theirs,
    onAccent: inkOn(theirs),
    second: zineSecond(theirs),
  };
}

/** Offsets round a letter: a ring at each distance, with copies about 2pt
 *  apart round it, so a wide edge comes out smooth rather than stepped. */
function ring(...distances: number[]): [number, number][] {
  return distances.flatMap(d => {
    const count = Math.max(8, Math.ceil((2 * Math.PI * d) / 2));
    return Array.from({ length: count }, (_, i) => {
      const angle = (2 * Math.PI * i) / count;
      return [Math.round(Math.cos(angle) * d * 10) / 10, Math.round(Math.sin(angle) * d * 10) / 10] as [number, number];
    });
  });
}

/** The rings that fill an edge `edge` wide: one every 2.5pt in from its
 *  outside, so thin letters get a solid edge, not an outline with a gap. */
function edgeDistances(edge: number): number[] {
  const distances: number[] = [];
  for (let d = edge; d > 0.5; d -= 2.5) distances.push(Math.round(d * 10) / 10);
  return distances;
}

/** Words cut out like a die-cut sticker: a white edge `edge` wide all round,
 *  a fine grey line when the words are white, then the words. */
export function DieCut({ text, type, colour, edge, stroke, style }: {
  text: string;
  type: TextStyle;
  colour: string;
  edge: number;
  /** A fine line round the words, so white words show on their white edge. */
  stroke?: string | undefined;
  style?: StyleProp<ViewStyle>;
}) {
  const copy = (key: string, fill: string, x: number, y: number) => (
    <Text
      key={key}
      accessibilityElementsHidden
      importantForAccessibility="no"
      // Absolute children ignore the padding, so each copy starts where the words do.
      style={[type, styles.copy, { left: edge, right: edge, top: edge, color: fill, transform: [{ translateX: x }, { translateY: y }] }]}
    >
      {text}
    </Text>
  );
  return (
    <View style={[{ padding: edge }, style]}>
      {ring(...edgeDistances(edge)).map(([x, y]) => copy(`e${x},${y}`, "#FFFFFF", x, y))}
      {stroke ? ring(1.2).map(([x, y]) => copy(`s${x},${y}`, stroke, x, y)) : null}
      <Text style={[type, { color: colour }]}>{text}</Text>
    </View>
  );
}

/** The poster's own width; the top is laid out on it and scaled to the page. */
const DESIGN_WIDTH = 390;

export function StickerHero({
  name,
  phrase,
  location,
  accent,
  page,
  handle,
  photoUris,
  cutoutUri,
  portraitUri,
  onOpenPhoto,
  onBookNow,
  pickedNameStyle,
  tick,
  details,
}: {
  name: string;
  /** What they do as a phrase ("Lashes & brows"). */
  phrase: string;
  location: string;
  accent: string;
  page: string;
  /** Their Instagram handle, for the "@handle xoxo" sticker. */
  handle?: string | undefined;
  /** Their photos for the wall; the wall shows soft tones without any. */
  photoUris?: readonly string[] | undefined;
  /** Their cut-out (Branding → A cut-out of you), in the corner with a white edge. */
  cutoutUri?: string | null | undefined;
  /** Without a cut-out, their photo of them in a white arch in the corner. */
  portraitUri?: string | null | undefined;
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** Left out where nothing can be booked here (a link-only page). */
  onBookNow?: (() => void) | undefined;
  /** The Business Name Font, once one is picked, at a 64pt base. */
  pickedNameStyle?: TextStyle | null | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  useTranslation();
  const nameCase = useHeroNameCase();
  const colours = stickerColours(accent, page);
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const full = width > 0 ? width : DESIGN_WIDTH;
  const k = full / DESIGN_WIDTH;
  // The white edge takes 11pt each side of the words.
  const named = zineHeavyLines(letterName(name, "lower", nameCase), full - 40 - 22, 70);
  const scale = pickedNameStyle?.fontSize ? pickedNameStyle.fontSize / 64 : 1;
  const nameType: TextStyle = {
    ...styles.name,
    ...(pickedNameStyle?.fontFamily ? { fontFamily: pickedNameStyle.fontFamily } : null),
    fontSize: Math.round(named.size * scale),
    lineHeight: Math.round(named.size * scale * (pickedNameStyle ? 1.3 : 1.12)),
  };
  const what = [phrase.trim().toLowerCase(), location.trim().toLowerCase()].filter(Boolean).join(" · ");
  const cutout = glazeCutout(cutoutUri);
  const portrait = cutout ? null : portraitUri ?? null;
  const photos = (photoUris ?? []).filter(Boolean);
  const tileWidth = (full + 16 - 12) / 3;
  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <View style={[styles.stage, { minHeight: 600 * k }]}>
        <View style={[styles.wall, { transform: [{ rotate: "-2deg" }, { scale: 1.06 }] }]} pointerEvents="box-none">
          {Array.from({ length: WALL_TILES }, (_, index) => {
            const uri = photos.length > 0 ? photos[index % photos.length]! : null;
            const tile = <View style={[styles.tile, { width: tileWidth, height: 186 * k, backgroundColor: WALL_TONES[index]! }]}>
              {uri ? <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} recyclingKey={uri} /> : null}
              <View style={styles.tileMark} />
            </View>;
            return uri && onOpenPhoto ? (
              <TouchableOpacity
                key={index}
                activeOpacity={0.9}
                onPress={() => onOpenPhoto(index % photos.length)}
                accessibilityRole="imagebutton"
                accessibilityLabel={tr("discover.page.featuredWork", { name })}
              >
                {tile}
              </TouchableOpacity>
            ) : <View key={index}>{tile}</View>;
          })}
        </View>
        <View style={[StyleSheet.absoluteFill, styles.shade]} pointerEvents="none" />
        <Halftone colour={colours.second} width={300 * k} height={300 * k} cx={165 * k} cy={165 * k} step={10} style={{ right: -70 * k, bottom: -50 * k }} />
        <View style={styles.words} pointerEvents="box-none">
          <View accessible accessibilityRole="header" accessibilityLabel={name} style={styles.nameBlock}>
            {named.lines.map((line, index) => (
              <DieCut
                key={`${index}-${line}`}
                text={line}
                type={nameType}
                colour="#FFFFFF"
                stroke={STICKER_STROKE}
                edge={9}
                style={index > 0 ? { marginTop: -Math.round(named.size * scale * 0.38) } : undefined}
              />
            ))}
          </View>
          {handle ? (
            <DieCut
              text={tr("discover.page.stickerHandle", { handle })}
              type={styles.handle}
              colour={colours.second}
              edge={6}
              style={styles.handleSticker}
            />
          ) : null}
          {what || tick ? (
            <View style={styles.what}>
              <Text style={styles.whatText}>{what}</Text>
              {tick}
            </View>
          ) : null}
          {onBookNow ? (
            <TouchableOpacity
              onPress={onBookNow}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={tr("discover.page.bookNowGoToServices")}
              style={[styles.book, { borderColor: colours.accent }]}
            >
              <Text style={styles.bookText}>{tr("maintenance.countdown.bookNow").toLowerCase()}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
        {cutout ? (
          <View style={[styles.corner, { width: 124 * k, height: 150 * k }]} accessible accessibilityRole="image" accessibilityLabel={name} pointerEvents="none">
            {ring(6, 3).map(([x, y]) => (
              <Image
                key={`${x},${y}`}
                source={{ uri: cutout }}
                tintColor="#FFFFFF"
                style={[StyleSheet.absoluteFill, { transform: [{ translateX: x }, { translateY: y }] }]}
                contentFit="contain"
                contentPosition="bottom"
                transition={0}
                recyclingKey={`${cutout}-edge`}
              />
            ))}
            <Image source={{ uri: cutout }} style={StyleSheet.absoluteFill} contentFit="contain" contentPosition="bottom" transition={0} recyclingKey={cutout} />
          </View>
        ) : portrait ? (
          <View
            style={[styles.corner, styles.arch, { width: 124 * k, height: 150 * k, borderTopLeftRadius: 62 * k, borderTopRightRadius: 62 * k }]}
            accessible
            accessibilityRole="image"
            accessibilityLabel={name}
            pointerEvents="none"
          >
            <Image source={{ uri: portrait }} style={[StyleSheet.absoluteFill, { borderTopLeftRadius: 62 * k - 7, borderTopRightRadius: 62 * k - 7 }]} contentFit="cover" transition={0} recyclingKey={portrait} />
          </View>
        ) : null}
      </View>
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

export interface StickerPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
}

const STICKER_TILTS = ["-1.5deg", "1.2deg", "1deg", "-1.2deg"] as const;

/** The policies two across on die-cut white stickers, tilting in turn, each
 *  numbered in a circle of their colour (the deposit, as on the poster, first
 *  when it's first). */
export function StickerPolicies({ rows, colours }: { rows: readonly StickerPolicyRow[]; colours: StickerColours }) {
  return (
    <View style={styles.stickers}>
      {rows.map((row, index) => (
        <View
          key={row.label}
          style={[styles.sticker, { backgroundColor: colours.card, transform: [{ rotate: STICKER_TILTS[index % STICKER_TILTS.length]! }] }]}
        >
          <View style={[styles.number, { backgroundColor: colours.accent }]}>
            <Text style={[styles.numberText, { color: colours.onAccent }]}>{index + 1}</Text>
          </View>
          <Text style={[styles.stickerTitle, { color: colours.ink }]}>{row.label}</Text>
          <Text style={[styles.stickerText, { color: colours.soft }]}>{row.value}</Text>
          {row.notes?.map(note => <Text key={note} style={[styles.stickerText, { color: colours.soft }]}>{note}</Text>)}
          {row.tag ? <Text style={[styles.stickerText, styles.stickerTag, { color: colours.ink }]}>{row.tag}</Text> : null}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  stage: { overflow: "hidden", backgroundColor: WALL_GROUND },
  wall: { position: "absolute", left: -8, right: -8, top: -8, bottom: -8, flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tile: { overflow: "hidden" },
  tileMark: { position: "absolute", right: 8, top: 8, width: 9, height: 9, borderWidth: 1.5, borderColor: withAlpha("#FFFFFF", 0.7), borderRadius: 2 },
  shade: { backgroundColor: "rgba(20,19,22,0.42)" },
  words: { alignItems: "center", paddingTop: 84, paddingHorizontal: 20, paddingBottom: 170 },
  nameBlock: { alignItems: "center" },
  name: { fontFamily: STICKER_THIN, fontWeight: "400", letterSpacing: -1.5, textAlign: "center" },
  copy: { position: "absolute", textAlign: "center" },
  handle: { fontFamily: STICKER_BODY, fontSize: 21, lineHeight: 28, letterSpacing: -0.4, textAlign: "center" },
  handleSticker: { marginTop: 4, transform: [{ rotate: "-3deg" }] },
  what: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 18 },
  whatText: {
    flexShrink: 1, fontFamily: STICKER_BODY, fontSize: 15, lineHeight: 21, letterSpacing: -0.3, color: "#FFFFFF", textAlign: "center",
    textShadowColor: "rgba(0,0,0,0.5)", textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 6,
  },
  book: {
    minHeight: 48, marginTop: 24, paddingHorizontal: 30, borderRadius: 999, borderWidth: 4, backgroundColor: "#FFFFFF",
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000000", shadowOpacity: 0.3, shadowRadius: 10, shadowOffset: { width: 0, height: 10 }, elevation: 6,
  },
  bookText: { fontFamily: STICKER_MEDIUM, fontSize: 15, lineHeight: 20, color: "#1C1B1F" },
  corner: { position: "absolute", right: 20, bottom: -6 },
  arch: {
    borderWidth: 7, borderBottomWidth: 0, borderColor: "#FFFFFF", backgroundColor: "#6A6670", overflow: "hidden",
  },
  details: { paddingHorizontal: 18, paddingTop: 14, alignItems: "center" },
  stickers: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", rowGap: 30, paddingTop: 18 },
  sticker: {
    width: "47.5%", borderWidth: 6, borderColor: "#FFFFFF", borderRadius: 28, paddingTop: 30, paddingHorizontal: 14, paddingBottom: 16,
    shadowColor: "#000000", shadowOpacity: 0.14, shadowRadius: 11, shadowOffset: { width: 0, height: 10 }, elevation: 4,
  },
  number: {
    position: "absolute", left: 12, top: -18, width: 34, height: 34, borderRadius: 17, borderWidth: 3, borderColor: "#FFFFFF",
    alignItems: "center", justifyContent: "center",
  },
  numberText: { fontFamily: STICKER_MEDIUM, fontSize: 15, lineHeight: 19 },
  stickerTitle: { fontFamily: STICKER_MEDIUM, fontSize: 14, lineHeight: 19 },
  stickerText: { fontFamily: STICKER_BODY, fontSize: 12.5, lineHeight: 18, marginTop: 6 },
  stickerTag: { fontFamily: STICKER_MEDIUM },
});
