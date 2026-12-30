// src/features/providers/heroes/SpineHero.tsx
//
// The Spine page style, after a "best of 2026" beauty email the owner sent on
// 2026-12-30 (round nine, Spine board). A bare page in their own colour. The
// top (hero 'spineTop'): their photo across the page with rounded lower
// corners, the name huge in pale heavy condensed capitals over it, what they
// do in a white line under it and a white box to book. Titles (heading
// 'spineCaps') are heavy condensed capitals in their colour over a rule.
// The services (serviceLayout 'spineRows') hang off a fine line down the
// middle of the page, photo and words swapping sides row by row; the policies
// (policies 'spineGrid') are cells two across split by fine rules.

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { HeroPhoto } from "../HeroPhoto";
import { blend, contrastRatio, isDarkColor } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";
import { pickedFaceOnly, pickedFitSize } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

export const SPINE_FONT = "Oswald-Bold";
const SPINE_LABEL_FONT = "Oswald-Medium";
const SPINE_TEXT_FONT = "Jost-Light";
const PHOTO_HEIGHT = 520;
/** Oswald Bold's capitals run about this wide for their size, a space less. */
const CAP_ADVANCE = 0.56;
const SPACE_ADVANCE = 0.22;

export interface SpineColours {
  /** Titles, service names and policy labels: their colour, made to read on the page. */
  ink: string;
  /** The rules under titles and the line down the middle. */
  rule: string;
  /** Body words on the page. */
  text: string;
}

/** Their colour, stepped towards black (on a pale page) or white (on a dark
 *  one) until it reads at `target` against the page. */
function readableOn(colour: string, page: string, target: number): string {
  const toward = isDarkColor(page) ? "#FFFFFF" : "#000000";
  let ink = colour;
  for (let step = 1; step <= 10 && contrastRatio(ink, page) < target; step++) ink = blend(colour, toward, step * 0.1);
  return ink;
}

/** Spine's colours from the provider's accent and page. */
export function spineColours(accent: string, page: string): SpineColours {
  const ink = readableOn(accent, page, 4.5);
  return {
    ink,
    rule: blend(ink, page, 0.45),
    text: isDarkColor(page) ? "#EFE4E6" : "#3A2E31",
  };
}

function lineUnits(line: string): number {
  let units = 0;
  for (const letter of line) units += letter === " " ? SPACE_ADVANCE : CAP_ADVANCE;
  return units;
}

/**
 * The name's lines and size: on one line when it fits big, else split into
 * two or three lines as even as they come, at the largest size the longest
 * line allows, between 44 and 96.
 */
export function spineNameLines(caps: string, width: number): { lines: string[]; size: number } {
  const words = caps.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0 || width <= 0) return { lines: words.length ? [words.join(" ")] : [], size: 44 };
  const fit = (lines: string[]) => Math.floor(width / Math.max(...lines.map(lineUnits)));
  const options: string[][] = [[words.join(" ")]];
  for (let i = 1; i < words.length; i++) options.push([words.slice(0, i).join(" "), words.slice(i).join(" ")]);
  for (let i = 1; i < words.length; i++) {
    for (let j = i + 1; j < words.length; j++) {
      options.push([words.slice(0, i).join(" "), words.slice(i, j).join(" "), words.slice(j).join(" ")]);
    }
  }
  let best = options[0]!;
  let bestSize = fit(best);
  for (const lines of options) {
    const size = fit(lines);
    // A line more only for a clearly bigger name.
    if (size > bestSize * (lines.length > best.length ? 1.15 : 1)) { best = lines; bestSize = size; }
  }
  return { lines: best, size: Math.max(44, Math.min(96, bestSize)) };
}

export function SpineHero({
  pickedFont = null,
  name,
  phrase,
  accent,
  page,
  photoUri,
  onOpenPhoto,
  onBookNow,
  tick,
  details,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do, as a phrase ("Lashes & brows"). */
  phrase: string;
  accent: string;
  /** The page colour the top sits on. */
  page: string;
  photoUri?: string | undefined;
  onOpenPhoto?: (() => void) | undefined;
  onBookNow?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const caps = letterName(name, "upper", nameCase);
  const { lines, size: ownSize } = spineNameLines(caps, Math.max(0, width - 20 - 24));
  // A picked font takes the room Oswald was measured for.
  const size = pickedFitSize(ownSize, lines, pickedFont, SPINE_FONT);
  const colours = spineColours(accent, page);
  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <TouchableOpacity
        activeOpacity={0.95}
        disabled={!photoUri || !onOpenPhoto}
        onPress={onOpenPhoto}
        accessibilityRole={photoUri ? "imagebutton" : undefined}
        accessibilityLabel={photoUri ? tr("discover.page.featuredWork", { name }) : undefined}
        style={[styles.stage, { backgroundColor: blend(colours.ink, "#000000", 0.25) }]}
      >
        {photoUri ? <HeroPhoto uri={photoUri} /> : null}
        <LinearGradient
          colors={["rgba(0,0,0,0.12)", "rgba(0,0,0,0)", "rgba(0,0,0,0.45)"]}
          locations={[0, 0.4, 1]}
          style={StyleSheet.absoluteFill}
          pointerEvents="none"
        />
        <View accessible accessibilityRole="header" accessibilityLabel={name} style={styles.nameBlock} pointerEvents="none">
          {width > 0
            ? lines.map((line, index) => (
                <NameText dropCap={index === 0}
                  key={`${index}-${line}`}
                  style={withScriptRoom([
                    styles.name,
                    { fontSize: size, lineHeight: Math.round(size * 1.2), marginTop: index === 0 ? 0 : -Math.round(size * 0.3) },
                    pickedFaceOnly(pickedFont),
                  ])}
                  numberOfLines={1}
                >
                  {line}
                </NameText>
              ))
            : null}
        </View>
        <View style={styles.foot} pointerEvents="box-none">
          {tick ? <View style={styles.tick}>{tick}</View> : null}
          {phrase ? <Text style={styles.phrase} numberOfLines={3}>{phrase}</Text> : null}
          {onBookNow ? (
            <TouchableOpacity
              onPress={onBookNow}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityLabel={tr("discover.page.bookNowGoToServices")}
              style={styles.bookBox}
            >
              <Text style={styles.bookText}>{tr("maintenance.countdown.bookNow").toLowerCase()}</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </TouchableOpacity>
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** A section's title as Spine sets it: heavy condensed capitals in their colour over a rule. */
export function SpineTitle({ title, colours }: { title: string; colours: SpineColours }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={[styles.titleWrap, { borderBottomColor: colours.rule }]}>
      <Text style={[styles.title, { color: colours.ink }]} numberOfLines={2}>{title.toUpperCase()}</Text>
    </View>
  );
}

export interface SpineGridRow {
  key: string;
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
}

/** Spine's policies: cells two across split by fine rules, the label in condensed capitals over its words. */
export function SpineGrid({ rows, colours }: { rows: readonly SpineGridRow[]; colours: SpineColours }) {
  const lastRow = Math.floor((rows.length - 1) / 2);
  return (
    <View style={styles.grid}>
      {rows.map((row, index) => {
        const left = index % 2 === 0;
        const bottom = Math.floor(index / 2) < lastRow;
        return (
          <View
            key={row.key}
            style={[
              styles.cell,
              left ? styles.cellLeft : styles.cellRight,
              left && index + 1 < rows.length && { borderRightWidth: 1, borderRightColor: colours.rule },
              bottom && { borderBottomWidth: 1, borderBottomColor: colours.rule },
            ]}
          >
            <Text style={[styles.cellLabel, { color: colours.ink }]}>{row.label.toUpperCase()}</Text>
            <Text style={[styles.cellText, { color: colours.text }]}>{row.value}</Text>
            {row.notes?.map(note => <Text key={note} style={[styles.cellText, { color: colours.text }]}>{note}</Text>)}
          </View>
        );
      })}
    </View>
  );
}

/** The fine line down the middle of the services, behind the rows. */
export function SpineLine({ colour }: { colour: string }) {
  return <View pointerEvents="none" style={[styles.line, { backgroundColor: colour }]} />;
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  stage: { marginHorizontal: 10, height: PHOTO_HEIGHT, borderBottomLeftRadius: 22, borderBottomRightRadius: 22, overflow: "hidden" },
  nameBlock: { position: "absolute", left: 12, right: 12, top: 96, alignItems: "center" },
  name: { fontFamily: SPINE_FONT, color: "rgba(255,255,255,0.5)", textAlign: "center", includeFontPadding: false },
  foot: { position: "absolute", left: 24, right: 24, bottom: 40, alignItems: "center" },
  tick: { marginBottom: 8 },
  phrase: { fontFamily: SPINE_TEXT_FONT, fontSize: 19, lineHeight: 25, color: "#FFFFFF", textAlign: "center" },
  bookBox: { marginTop: 18, minHeight: 46, paddingHorizontal: 30, justifyContent: "center", alignItems: "center", backgroundColor: "#FFFFFF" },
  bookText: { fontFamily: SPINE_TEXT_FONT, fontSize: 17, lineHeight: 22, color: "#2B2124" },
  details: { paddingHorizontal: 18, paddingTop: 16, alignItems: "center" },
  titleWrap: { alignSelf: "stretch", borderBottomWidth: 2, paddingBottom: 6, marginBottom: 14 },
  title: { fontFamily: SPINE_FONT, fontSize: 24, lineHeight: 30, letterSpacing: 0.3 },
  grid: { flexDirection: "row", flexWrap: "wrap" },
  cell: { width: "50%", paddingVertical: 14 },
  cellLeft: { paddingRight: 14 },
  cellRight: { paddingLeft: 14 },
  cellLabel: { fontFamily: SPINE_LABEL_FONT, fontSize: 15, lineHeight: 20, letterSpacing: 0.4 },
  cellText: { fontFamily: SPINE_TEXT_FONT, fontSize: 13, lineHeight: 19, marginTop: 3 },
  line: { position: "absolute", top: 0, bottom: 0, left: "50%", width: 2, marginLeft: -1 },
});
