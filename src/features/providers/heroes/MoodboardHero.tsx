// Moodboard's top (owner's pick 13 from the 2026-11-23 clean-girl round of
// the "range of branding templates" canvas): a soft Pinterest board. Up to
// four of their chosen photos are layered at easy angles, each in a white
// print border with a tiny spaced-caps caption, the fourth one round. Their
// whole name runs in huge thin lowercase across the foot of the collage (on
// two lines when it's long; owner, 2026-12-01: the first word big with the
// rest in the italic line read as two names); under it, what they do and
// where in an italic serif line, beside an outline Book pill.

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import type { TextStyle } from "react-native";

import { blend, isDarkColor } from "../../../constants/providerThemes";
import { HeroPhoto } from "../HeroPhoto";
import { balancedLines } from "./ChromeText";
import { tr } from '../../../i18n';
import { useTranslation } from '../../../i18n';
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";

/** The four prints, as placed on the canvas's 320pt-wide board: left or
 *  right edge, top, size and tilt. The fourth is the round one. */
const PRINTS = [
  { side: "left", inset: 4, top: 6, width: 150, height: 190, tilt: "-4deg" },
  { side: "right", inset: 6, top: 0, width: 140, height: 150, tilt: "3deg" },
  { side: "left", inset: 120, top: 120, width: 120, height: 140, tilt: "2deg" },
  { side: "right", inset: 14, top: 160, width: 96, height: 96, tilt: "0deg" },
] as const;

/** A print's white border: 6pt round the photo, 20pt under it for the caption. */
const PRINT_EDGE = 6;
const PRINT_FOOT = 20;

/** How far the name's line hangs below the board's foot. */
const NAME_DROP = 52;

/** The shape (width ÷ height) of the photo inside each print, for Branding's adjust sheet. */
export function moodboardPhotoAspect(index: number): number {
  const print = PRINTS[index] ?? PRINTS[0];
  if (index === 3) return 1;
  return (print.width - PRINT_EDGE * 2) / (print.height - PRINT_EDGE - PRINT_FOOT);
}

/** The print paper: white on a pale page, a warm dark card on a dark one. */
export function moodboardPrint(sheet: string): { paper: string; shadow: string } {
  return isDarkColor(sheet)
    ? { paper: "#2A241F", shadow: "rgba(0,0,0,0.45)" }
    : { paper: "#FFFFFF", shadow: "rgba(60,40,25,0.16)" };
}

/** The biggest the name is drawn. */
const NAME_MAX = 76;
/** About how wide one thin Jost lowercase letter is under the tight spacing,
 *  as a share of the size (a little over, so nothing runs off). */
const JOST_ADVANCE = 0.48;
/** Room kept beside the last line for the verified tick. */
const TICK_ROOM = 30;

/** The whole name in lowercase as the board sets it, for a board `width`
 *  wide: on one line while that keeps it big, otherwise split evenly onto
 *  two, both at the size the longer one fits. */
export function moodboardNameLines(name: string, width: number, nameCase: NameCase | null = null): { lines: string[]; size: number } {
  const text = letterName(name.trim(), "lower", nameCase);
  const room = Math.max(1, width - TICK_ROOM);
  const fit = (line: string) => Math.min(NAME_MAX, room / Math.max(1, line.length * JOST_ADVANCE));
  let lines = [text];
  if (fit(text) < NAME_MAX * 0.7) lines = balancedLines(text, 2);
  return { lines, size: Math.floor(Math.min(...lines.map(fit))) };
}

/** "LASHES" → "LASH", "BROWS" → "BROW": the tag on a service and a print's caption. */
export function moodboardTag(type: string): string {
  const word = type.trim().toUpperCase();
  if (word.endsWith("SHES")) return word.slice(0, -2);
  if (word.endsWith("S") && !word.endsWith("SS")) return word.slice(0, -1);
  return word;
}

export function MoodboardHero({
  name,
  kicker,
  location,
  accent,
  sheetColour,
  heroText,
  pickedNameStyle,
  photos,
  captions,
  renderLogo,
  tick,
  details,
  onBookNow,
  onOpenPhoto,
  photosOff = false,
}: {
  name: string;
  /** What they do, "LASHES · BROWS": the italic line, and the captions a photo without its own falls back to. */
  kicker: string;
  location: string;
  accent: string;
  sheetColour: string;
  heroText: string;
  /** Their Business Name Font at the name's size, once they pick one other
   *  than Classic (pickedNameFont); null keeps the thin Jost. */
  pickedNameStyle: TextStyle | null;
  /** Up to four chosen photos (Branding → Your Photos). */
  photos: readonly string[];
  /** Each photo's own portfolio caption, when it has one. */
  captions: readonly string[];
  renderLogo: (size: number) => React.ReactNode;
  tick: React.ReactNode;
  details: React.ReactNode;
  /** Jumps to Services. Left out for a link-only provider, and then there's no button. */
  onBookNow?: (() => void) | undefined;
  onOpenPhoto?: ((index: number) => void) | undefined;
  /** Branding → Your Photos switched off: only the round print, with the logo. */
  photosOff?: boolean;
}) {
  const nameCase = useHeroNameCase();
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { paper, shadow } = moodboardPrint(sheetColour);
  const types = kicker.split("·").map(part => part.trim()).filter(Boolean);
  const emptyFill = blend(accent, paper, 0.55);
  const caption = (index: number): string => {
    const own = captions[index]?.trim();
    if (own) return own.toUpperCase();
    return types.length ? moodboardTag(types[index % types.length]!) : "";
  };
  const [boardWidth, setBoardWidth] = useState(0);
  const onBoardLayout = (e: LayoutChangeEvent) => setBoardWidth(Math.round(e.nativeEvent.layout.width));
  const { lines: nameLines, size: nameSize } = moodboardNameLines(name, boardWidth, nameCase);
  // A second line hangs lower still, so the first stays where a one-line
  // name sits and doesn't climb onto the white of the prints.
  const extraDrop = nameLines.length > 1 ? Math.round(nameSize * (1.32 - 0.3)) : 0;
  // What they do, then where.
  const line = [types.map(type => type.toLowerCase()).join(" & "), location].filter(Boolean).join(", ").toLowerCase();

  return (
    <View style={styles.wrap}>
      <View style={[styles.board, extraDrop ? { marginBottom: NAME_DROP - 6 + extraDrop } : null]} onLayout={onBoardLayout}>
        {PRINTS.map((print, index) => {
          const photo = photos[index];
          const round = index === 3;
          if (photosOff && !round) return null;
          const place = print.side === "left" ? { left: print.inset } : { right: print.inset };
          return (
            <TouchableOpacity
              key={index}
              style={[
                round ? styles.roundPrint : styles.print,
                place,
                { top: print.top, width: print.width, height: print.height, backgroundColor: paper, shadowColor: shadow, transform: [{ rotate: print.tilt }] },
              ]}
              disabled={!photo || !onOpenPhoto}
              onPress={() => onOpenPhoto?.(index)}
              accessibilityRole={photo && onOpenPhoto ? "imagebutton" : undefined}
              accessibilityLabel={photo ? tr('discover.page.workPhotoN', { name, n: index + 1 }) : undefined}
              accessibilityElementsHidden={!photo}
              importantForAccessibility={photo ? "auto" : "no-hide-descendants"}
              activeOpacity={0.88}
            >
              {round ? (
                <View style={[styles.roundPhoto, { backgroundColor: emptyFill }]}>
                  {photo ? <HeroPhoto uri={photo} /> : <View style={styles.roundLogo}>{renderLogo(72)}</View>}
                </View>
              ) : (
                <>
                  <View style={[styles.photo, { backgroundColor: emptyFill }]}>{photo ? <HeroPhoto uri={photo} /> : null}</View>
                  <Text style={[styles.caption, { color: heroSubOn(paper) }]} numberOfLines={1}>{caption(index)}</Text>
                </>
              )}
            </TouchableOpacity>
          );
        })}
        <View accessible accessibilityRole="header" accessibilityLabel={name} style={[styles.nameBlock, extraDrop ? { bottom: -NAME_DROP - extraDrop } : null]} pointerEvents="none">
          {boardWidth > 0
            ? nameLines.map((text, index) => (
                // Each line pulled up into the empty room above the next one's letters.
                <View key={`${index}-${text}`} style={[styles.nameRow, index > 0 && { marginTop: -Math.round(nameSize * 0.3) }]}>
                  <Text
                    style={withScriptRoom([styles.name, pickedNameStyle, { color: heroText, fontSize: nameSize, lineHeight: Math.round(nameSize * 1.32) }])}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.6}
                  >
                    {text}
                  </Text>
                  {index === nameLines.length - 1 ? tick : null}
                </View>
              ))
            : null}
        </View>
      </View>
      <View style={styles.under}>
        <View style={styles.underText}>
          {line ? <Text style={[styles.line, { color: heroText }]} numberOfLines={2}>{line}</Text> : null}
        </View>
        {onBookNow ? (
          <TouchableOpacity
            style={[styles.book, { borderColor: heroText }]}
            onPress={onBookNow}
            accessibilityRole="button"
            accessibilityLabel={tr('beautyProfile.hello.book')}
            activeOpacity={0.8}
          >
            <Text style={[styles.bookText, { color: heroText }]}>BOOK</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={styles.foot}>{details}</View>
    </View>
  );
}

/** A caption's quiet ink on the print paper. */
function heroSubOn(paper: string): string {
  return isDarkColor(paper) ? "#B9AC9F" : "#6E6259";
}

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 24, gap: 16 },
  // The name hangs below the board's foot (owner, 11-23: "lower the business
  // name", then "move it down and don't cut it off"), so the board keeps that
  // much room under it.
  board: { height: 300, marginBottom: NAME_DROP - 6 },
  print: {
    position: "absolute",
    paddingTop: PRINT_EDGE,
    paddingHorizontal: PRINT_EDGE,
    paddingBottom: PRINT_FOOT,
    shadowOpacity: 1,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  roundPrint: {
    position: "absolute",
    borderRadius: 999,
    padding: 5,
    shadowOpacity: 1,
    shadowRadius: 9,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  photo: { flex: 1, overflow: "hidden" },
  roundPhoto: { flex: 1, borderRadius: 999, overflow: "hidden" },
  roundLogo: { flex: 1, alignItems: "center", justifyContent: "center" },
  caption: { position: "absolute", left: PRINT_EDGE, right: PRINT_EDGE, bottom: 5, fontFamily: "Jost-Light", fontSize: 8, letterSpacing: 2 },
  // Over the prints: zIndex on iOS, and above their elevation on Android.
  nameBlock: { position: "absolute", zIndex: 2, elevation: 6, left: 0, right: 0, bottom: -NAME_DROP },
  nameRow: { flexDirection: "row", alignItems: "flex-end", gap: 6 },
  // A line tall enough for the whole letter, top and tail: at 80 the thin
  // Jost's ascenders were clipped off on iOS. The small right pad keeps the
  // last letter whole under the tight spacing.
  name: { flexShrink: 1, fontFamily: "Jost-Light", fontSize: NAME_MAX, lineHeight: 100, letterSpacing: -2, paddingRight: 4 },
  under: { flexDirection: "row", alignItems: "center", gap: 10 },
  underText: { flex: 1 },
  line: { fontFamily: "InstrumentSerif-Italic", fontSize: 19, lineHeight: 24 },
  book: { minHeight: 44, borderRadius: 999, borderWidth: 1, paddingHorizontal: 22, alignItems: "center", justifyContent: "center" },
  bookText: { fontFamily: "Jost-Light", fontSize: 12, letterSpacing: 3 },
  foot: { alignItems: "center" },
});
