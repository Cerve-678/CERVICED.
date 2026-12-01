// src/features/providers/heroes/SteppedRail.tsx
//
// The Stepped page style (pageStyles cards 'rail', heading 'railCaps',
// serviceLayout 'stepRows', photoLayout 'stairs', policies 'steps'), picked by
// the owner on 2026-12-01 from the chrome layout mockups ("WELCOME TO
// TYPOCRACY", the stepped and echoed type posters). The owner asked for it
// WITHOUT the diagonal stepped-letter top, so the top is the plain centred one
// with the name in Anton caps; the stepping lives in the body:
//   - each section beside a solid rail in the page's ink, its title turned on
//     its side and reading upwards from the foot (StepRail)
//   - each service numbered in big outlined condensed figures (OutlineNumber)
//   - the first three photos stepping down to the right like a staircase
//   - the policies in outlined boxes stepping in from the left (stepIndent)

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Text as SvgText } from "react-native-svg";

/** The rail's width and the gap between it and the section's content. */
export const RAIL_WIDTH = 44;
const RAIL_GAP = 12;
/** Room at the rail's foot before the turned title starts. */
const RAIL_PAD = 12;
const RAIL_FONT = 22;
const RAIL_SPACING = 2;
/** The longest the turned title can run; a longer one shrinks to fit. */
const RAIL_TEXT_MAX = 300;
const RAIL_LINE = 30;

/** How long the turned title runs, from Anton's capitals (about 0.44em each,
 *  measured from the font; 0.5 leaves room) and the spacing between them. */
export function railTitleLength(label: string): number {
  return Math.min(RAIL_TEXT_MAX, Math.ceil(label.length * (RAIL_FONT * 0.5 + RAIL_SPACING)));
}

/**
 * A section beside its rail. The rail is a solid block in the page's ink as
 * tall as the content (never shorter than its title), and the title reads up
 * from its foot in the page's own colour.
 */
export function StepRail({
  label,
  ink,
  sheet,
  headingRight,
  children,
}: {
  /** The section's title, as it should read (put in capitals here). */
  label: string;
  /** The rail's colour: the page's ink. */
  ink: string;
  /** The title's colour on the rail: the page's own colour. */
  sheet: string;
  headingRight?: React.ReactNode;
  children: React.ReactNode;
}) {
  const title = label.toUpperCase();
  const run = railTitleLength(title);
  return (
    <View style={[styles.row, { minHeight: run + RAIL_PAD * 2 }]}>
      <View style={[styles.rail, { backgroundColor: ink }]} accessible accessibilityRole="header" accessibilityLabel={label}>
        {/* A box as long as the title can run, turned a quarter to the left
            about its middle, so its start sits RAIL_PAD above the rail's foot
            whatever the rail's height. The box, not the text, is sized: on
            the web a one-line text is held to its parent's width. */}
        <View
          pointerEvents="none"
          style={[styles.turn, { left: (RAIL_WIDTH - RAIL_TEXT_MAX) / 2, bottom: RAIL_PAD + RAIL_TEXT_MAX / 2 - RAIL_LINE / 2 }]}
        >
          <Text
            style={[styles.title, { color: sheet }]}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.6}
            importantForAccessibility="no"
          >
            {title}
          </Text>
        </View>
      </View>
      <View style={styles.body}>
        {headingRight ? <View style={styles.right}>{headingRight}</View> : null}
        {children}
      </View>
    </View>
  );
}

/** A service's number in big outlined condensed figures ("01"). */
export function OutlineNumber({ value, ink, size = 40 }: { value: string; ink: string; size?: number }) {
  // Anton's figures are 0.49em wide and 0.87em tall (measured from the font).
  const width = Math.ceil(value.length * size * 0.5) + 4;
  const height = Math.ceil(size * 0.9) + 4;
  return (
    <Svg width={width} height={height} accessible={false}>
      <SvgText
        x={2}
        y={Math.ceil(size * 0.87) + 2}
        fontFamily="Anton-Regular"
        fontSize={size}
        fill="none"
        stroke={ink}
        strokeWidth={1.2}
      >
        {value}
      </SvgText>
    </Svg>
  );
}

/** How far a policy box steps in from the left: one step further each time,
 *  back to the wall after three. */
export function stepIndent(index: number): number {
  return (index % 3) * 22;
}

/** The staircase: each photo's place as fractions of the column (left, top
 *  in points), the next one a step down and to the right. */
export const STAIR_PHOTOS = [
  { left: "0%", top: 0 },
  { left: "27%", top: 56 },
  { left: "54%", top: 112 },
] as const;
export const STAIR_PHOTO_WIDTH = "46%";
export const STAIR_PHOTO_HEIGHT = 180;
export const STAIR_HEIGHT = 112 + STAIR_PHOTO_HEIGHT + 8;

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: RAIL_GAP, marginBottom: 30 },
  rail: { width: RAIL_WIDTH, borderRadius: 4 },
  turn: {
    position: "absolute",
    width: RAIL_TEXT_MAX,
    height: RAIL_LINE,
    transform: [{ rotate: "-90deg" }],
  },
  title: {
    fontFamily: "Anton-Regular",
    fontSize: RAIL_FONT,
    lineHeight: RAIL_LINE,
    letterSpacing: RAIL_SPACING,
    textAlign: "left",
  },
  body: { flex: 1, minWidth: 0 },
  right: { alignSelf: "flex-end", marginBottom: 6 },
});
