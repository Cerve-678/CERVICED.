// src/features/providers/pageParts.tsx
//
// The page parts the 2026-11-19 page styles are built from (owner, from the
// parts canvas https://claude.ai/artifact/WwkYqZPakxfN8wXMhemBfv and the styles
// canvas https://claude.ai/artifact/3kCvU1EuLzUqpUaH9jBsCd): the mark between
// sections and the pattern printed across the page. A page style turns each
// on with a switch (pageStyles: divider, pagePattern), so later styles reuse
// them rather than drawing their own.

import React, { useId } from "react";
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import Svg, { Circle, Defs, Ellipse, Path, Pattern, RadialGradient, Rect, Stop } from "react-native-svg";

import type { PagePattern as PagePatternKey, SectionDivider as SectionDividerKey } from "../../constants/pageStyles";
import { withAlpha } from "../../constants/providerThemes";
import { ovalGradient } from "./ovalGradient";

/** The small mark between two sections, centred, in the accent. */
export function SectionDivider({ divider, accent }: { divider: SectionDividerKey; accent: string }) {
  switch (divider) {
    case "stars":
      return (
        <View style={styles.starsRow} accessible={false} importantForAccessibility="no-hide-descendants">
          <View style={[styles.starsRule, { backgroundColor: withAlpha(accent, 0.3) }]} />
          <Text style={[styles.stars, { color: accent }]}>✦ ✦ ✦</Text>
          <View style={[styles.starsRule, { backgroundColor: withAlpha(accent, 0.3) }]} />
        </View>
      );
    case "dots":
      return (
        <View style={styles.divider} accessible={false} importantForAccessibility="no-hide-descendants">
          <Text style={[styles.dots, { color: withAlpha(accent, 0.7) }]}>•  •  •</Text>
        </View>
      );
    case "line":
      return <View style={[styles.line, { backgroundColor: withAlpha(accent, 0.3) }]} accessible={false} />;
    case "sparkles":
      // Poster: a hand-drawn loop, a little uneven, with a sparkle at each end.
      return (
        <View style={styles.divider} accessible={false} importantForAccessibility="no-hide-descendants">
          <Svg width={150} height={26} viewBox="0 0 150 26">
            <Path
              d="M14 14 C 30 2, 118 1, 136 11 C 146 17, 120 24, 75 24 C 34 24, 6 20, 16 10"
              fill="none"
              stroke={accent}
              strokeWidth={1.4}
              strokeLinecap="round"
            />
            <Path d="M8 13 L10 9 L12 13 L16 14 L12 15 L10 19 L8 15 L4 14 Z" fill={accent} />
            <Path d="M140 4 L141.6 1 L143.2 4 L146.4 5 L143.2 6 L141.6 9 L140 6 L136.8 5 Z" fill={accent} />
          </Svg>
        </View>
      );
    case "wave":
      return (
        <View style={styles.divider} accessible={false} importantForAccessibility="no-hide-descendants">
          <Svg width={132} height={12} viewBox="0 0 132 12">
            <Path
              d="M0 6 Q 5.5 0 11 6 T 22 6 T 33 6 T 44 6 T 55 6 T 66 6 T 77 6 T 88 6 T 99 6 T 110 6 T 121 6 T 132 6"
              fill="none"
              stroke={accent}
              strokeWidth={1.4}
            />
          </Svg>
        </View>
      );
  }
}

/** How far down the page the Glow pattern's wash reaches. */
const GLOW_REACH = 560;

/** How strong each pattern's ink is on a pale page and on a dark one. */
const PATTERN_ALPHA: Record<PagePatternKey, { pale: number; dark: number }> = {
  gingham: { pale: 0.06, dark: 0.08 },
  glow: { pale: 0.16, dark: 0.22 },
  lined: { pale: 0.12, dark: 0.14 },
  dotGrid: { pale: 0.3, dark: 0.24 },
  osGrid: { pale: 0.12, dark: 0.08 },
  columns: { pale: 0.07, dark: 0.07 },
  marble: { pale: 0.07, dark: 0.06 },
  pinstripes: { pale: 0.05, dark: 0.045 },
  chalk: { pale: 0.09, dark: 0.08 },
};

/**
 * A fine pattern across the whole content sheet, under everything on it.
 * Fills its parent; the parent's own colour shows between the marks.
 */
export function PagePattern({
  pattern,
  accent,
  onDark,
  style,
}: {
  pattern: PagePatternKey;
  accent: string;
  onDark: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const id = `page-pattern-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const alpha = PATTERN_ALPHA[pattern];
  const strength = onDark ? alpha.dark : alpha.pale;
  // Arc's column lines and Blur's marble are in the page's ink, not the accent.
  const pageInk = pattern === "columns" || pattern === "marble" || pattern === "pinstripes" || pattern === "chalk";
  const ink = withAlpha(pageInk ? (onDark ? "#FFFFFF" : "#000000") : accent, strength);
  const solid = onDark ? "#FFFFFF" : "#000000";
  return (
    <View style={[StyleSheet.absoluteFill, style]} pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width="100%" height="100%">
        <Defs>
          {pattern === "gingham" ? (
            // Two half-stripes crossing: where they overlap the check is twice as deep.
            <Pattern id={id} patternUnits="userSpaceOnUse" width={22} height={22}>
              <Rect x={0} y={0} width={11} height={22} fill={ink} />
              <Rect x={0} y={0} width={22} height={11} fill={ink} />
            </Pattern>
          ) : pattern === "lined" ? (
            // A rule every 30pt, the full width of the page.
            <Pattern id={id} patternUnits="userSpaceOnUse" width={30} height={30}>
              <Rect x={0} y={29} width={30} height={1} fill={ink} />
            </Pattern>
          ) : pattern === "dotGrid" ? (
            // A dot every 16pt each way, like planner paper.
            <Pattern id={id} patternUnits="userSpaceOnUse" width={16} height={16}>
              <Circle cx={8} cy={8} r={0.9} fill={ink} />
            </Pattern>
          ) : pattern === "osGrid" ? (
            // A fine line every 26pt each way, like a computer desktop.
            <Pattern id={id} patternUnits="userSpaceOnUse" width={26} height={26}>
              <Rect x={0} y={25} width={26} height={1} fill={ink} />
              <Rect x={25} y={0} width={1} height={26} fill={ink} />
            </Pattern>
          ) : pattern === "columns" ? (
            // A fine line down the page every 60pt, the first 20pt in (Arc).
            <Pattern id={id} patternUnits="userSpaceOnUse" width={60} height={10} x={20}>
              <Rect x={0} y={0} width={1} height={10} fill={ink} />
            </Pattern>
          ) : pattern === "pinstripes" ? (
            // A fine line down the page every 22pt (Pinstripe).
            <Pattern id={id} patternUnits="userSpaceOnUse" width={22} height={10}>
              <Rect x={0} y={0} width={1} height={10} fill={ink} />
            </Pattern>
          ) : pattern === "chalk" ? (
            // A fine uneven grain of dots, like chalk dust on a blackboard (Zine).
            <Pattern id={id} patternUnits="userSpaceOnUse" width={9} height={9}>
              <Circle cx={1.5} cy={1.5} r={0.8} fill={ink} />
              <Circle cx={6} cy={5.5} r={0.6} fill={ink} />
              <Circle cx={3.5} cy={7.5} r={0.45} fill={ink} />
            </Pattern>
          ) : pattern === "marble" ? (
            // Soft smudges and a few fine veins wandering down a 360 by 520
            // tile, so the page reads as pale marble rather than a print (Blur).
            <>
              <RadialGradient id={`${id}-smudge`} cx="50%" cy="50%" rx="50%" ry="50%">
                <Stop offset="0" stopColor={solid} stopOpacity={strength * 0.7} />
                <Stop offset="1" stopColor={solid} stopOpacity={0} />
              </RadialGradient>
              <Pattern id={id} patternUnits="userSpaceOnUse" width={360} height={520}>
                <Ellipse cx={72} cy={312} rx={150} ry={40} fill={`url(#${id}-smudge)`} />
                <Ellipse cx={288} cy={96} rx={130} ry={30} fill={`url(#${id}-smudge)`} />
                <Ellipse cx={210} cy={450} rx={110} ry={34} fill={`url(#${id}-smudge)`} />
                <Path d="M-10 120 C 60 150 90 230 160 250 S 260 330 300 420 S 340 500 372 530" fill="none" stroke={ink} strokeWidth={3} strokeOpacity={0.45} />
                <Path d="M-10 120 C 60 150 90 230 160 250 S 260 330 300 420 S 340 500 372 530" fill="none" stroke={ink} strokeWidth={0.8} />
                <Path d="M160 250 C 190 230 230 236 250 200 S 300 150 372 160" fill="none" stroke={ink} strokeWidth={0.6} />
                <Path d="M40 -10 C 70 60 50 90 96 130 S 120 200 80 260" fill="none" stroke={ink} strokeWidth={0.5} strokeOpacity={0.8} />
                <Path d="M240 330 C 220 380 250 420 210 470 S 190 510 200 530" fill="none" stroke={ink} strokeWidth={0.5} strokeOpacity={0.8} />
              </Pattern>
            </>
          ) : pattern === "glow" ? (
            // One soft wash from the top left, gone a screen or so down: sized
            // in points (the Rect below), not by the sheet, which runs the
            // whole page long.
            <RadialGradient id={id} {...ovalGradient({ cx: 0.15, cy: 0, rx: 1.2, ry: 1 })}>
              <Stop offset="0" stopColor={accent} stopOpacity={strength} />
              <Stop offset="1" stopColor={accent} stopOpacity={0} />
            </RadialGradient>
          ) : null}
        </Defs>
        <Rect x={0} y={0} width="100%" height={pattern === "glow" ? GLOW_REACH : "100%"} fill={`url(#${id})`} />
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  divider: { alignItems: "center", marginTop: 4, marginBottom: 20 },
  line: { height: StyleSheet.hairlineWidth * 2, marginTop: 4, marginBottom: 22 },
  dots: { fontSize: 12, lineHeight: 16, letterSpacing: 4 },
  starsRow: { flexDirection: "row", alignItems: "center", gap: 10, marginHorizontal: 24, marginTop: 4, marginBottom: 20 },
  starsRule: { flex: 1, height: StyleSheet.hairlineWidth * 2 },
  stars: { fontSize: 11, lineHeight: 16, letterSpacing: 5 },
});
