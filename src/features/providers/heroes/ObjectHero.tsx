// src/features/providers/heroes/ObjectHero.tsx
//
// The Object page style (pageStyles hero 'objectTop', heading 'objectTitle'),
// picked by the owner on 2026-12-01 from the Pinterest-led chrome mockups
// (the "OBJECT" landing pages with metallic elements). The owner asked for it
// WITHOUT the chrome blob over the name, so the top is the editorial part
// alone: a small logo and their area on one line, the whole name enormous in
// condensed caps the width of the page, then what they do in small type
// underneath. The chrome stays as a small drop of metal beside each
// section's number (ProfilePageStyle).
//
// Owner, 2026-12-01: the first word alone big, with the rest small under it,
// read as two names, and the big word was cut off at the top on a phone.
// So the whole name is drawn, broken evenly onto up to three lines, each
// line its own Text sized from the page's width (adjustsFontSizeToFit does
// nothing on the web). Anton is tall: its ascent is 1.18 of the size and
// its descent 0.33, and iOS clips the tops of the letters when the line
// height is less than that, so each line gets the full height and is pulled
// up against the next with negative margins instead.

import React, { useState } from "react";
import { StyleSheet, Text, View, type LayoutChangeEvent, type TextStyle } from "react-native";
import { balancedLines } from "./ChromeText";

/** The biggest the name is drawn. */
const MAX_SIZE = 168;
/** About how wide one Anton capital is, as a share of the size (a little over, so nothing runs off). */
const ANTON_ADVANCE = 0.47;
/** Anton's own line height (its ascent plus descent), as a share of the size. */
const ANTON_LINE = 1.51;

/** The name's lines and the size they share, for a box `width` wide. */
export function objectNameLayout(name: string, width: number): { lines: string[]; size: number } {
  const text = name.trim().toUpperCase();
  const fit = (line: string) => Math.min(MAX_SIZE, width / Math.max(1, line.length * ANTON_ADVANCE));
  // The fewest lines that keep the letters big; a short name stays on one.
  let lines = [text];
  for (const count of [2, 3]) {
    if (Math.min(...lines.map(fit)) >= MAX_SIZE * 0.55) break;
    lines = balancedLines(text, count);
  }
  return { lines, size: Math.floor(Math.min(...lines.map(fit))) };
}

export function ObjectHero({
  name,
  kicker,
  location,
  heroText,
  renderLogo,
  details,
  tick,
  pickedNameStyle,
}: {
  name: string;
  kicker: string;
  location: string;
  heroText: string;
  renderLogo: (size: number) => React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
  /** Their Business Name Font for the name, once they pick one. */
  pickedNameStyle: TextStyle | null;
}) {
  const area = location.split(",")[0]?.trim() ?? "";
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const { lines, size } = objectNameLayout(name, width);
  const lineHeight = Math.ceil(size * ANTON_LINE);
  // Pull the lines together: the empty room above the capitals and the
  // descent under them, so the block sits tight like a poster.
  const lineStyle = { fontSize: size, lineHeight, marginTop: -Math.round(size * 0.4), marginBottom: -Math.round(size * 0.27) };
  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        <View style={styles.logo}>{renderLogo(34)}</View>
        {area ? <Text style={[styles.small, { color: heroText }]} numberOfLines={1}>{area.toUpperCase()}</Text> : null}
      </View>
      <View style={styles.name} onLayout={onLayout} accessible accessibilityRole="header" accessibilityLabel={name}>
        {width > 0
          ? lines.map((line, i) => (
              <Text
                key={`${i}-${line}`}
                style={[styles.big, lineStyle, { color: heroText }, pickedNameStyle ? { fontFamily: pickedNameStyle.fontFamily } : null]}
                numberOfLines={1}
              >
                {line}
              </Text>
            ))
          : null}
      </View>
      <View style={styles.metaRow}>
        <View style={styles.metaLeft}>
          {kicker ? <Text style={[styles.meta, { color: heroText }]} numberOfLines={2}>{kicker}</Text> : null}
        </View>
        {tick}
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingTop: 6, marginBottom: 22, paddingHorizontal: 18 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  logo: { width: 34, height: 34 },
  small: { fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 11, letterSpacing: 2.4, opacity: 0.8 },
  // The block of the name: the room the negative margins take back is given
  // here, so the letters clear the logo row and the line under them.
  name: { alignSelf: "stretch", paddingTop: 30, paddingBottom: 10 },
  big: { fontFamily: "Anton-Regular", letterSpacing: -1, textAlign: "center" },
  metaRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginTop: 2 },
  metaLeft: { flex: 1 },
  meta: { fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 13, lineHeight: 19, opacity: 0.8 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 16 },
});
