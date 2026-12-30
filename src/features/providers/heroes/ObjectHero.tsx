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
// So the whole name is drawn, each line its own Text sized from the page's
// width (adjustsFontSizeToFit does nothing on the web). Anton is tall: its
// ascent is 1.18 of the size and its descent 0.33, and iOS clips the tops of
// the letters when the line height is less than that, so each line gets the
// full height and is pulled up against the next with negative margins instead.
//
// Owner, 2026-12-01 (later): the second word in script. It gets a line of its
// own in Great Vibes, between the first word and the rest in capitals, so the
// two fonts never have to share a baseline ("HALO" / "Lash" / "& BROW"). A
// one-word name is unchanged.

import React, { useState } from "react";
import { StyleSheet, Text, View, type LayoutChangeEvent, type TextStyle } from "react-native";
import { balancedLines } from "./ChromeText";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

/** The biggest the name is drawn. */
const MAX_SIZE = 168;
/** How wide Anton's characters are, as a share of the size, measured from
 *  the font. Most capitals are about 0.49; these are the ones that aren't. */
const ANTON_WIDE: Record<string, number> = { M: 0.75, W: 0.71, "&": 0.52, I: 0.23, " ": 0.23, ".": 0.23, "'": 0.21, ",": 0.23, "-": 0.31, "1": 0.33, E: 0.41, F: 0.4, L: 0.4, T: 0.4, Z: 0.41 };
/** How wide a line of capitals is at size 1, with a little to spare so nothing runs off. */
export function antonWidth(line: string): number {
  return [...line].reduce((sum, ch) => sum + (ANTON_WIDE[ch] ?? 0.5), 0) * 1.04;
}
/** Anton's own line height (its ascent plus descent), as a share of the size. */
const ANTON_LINE = 1.51;
/** The script word's size against the capitals', so its capital stands about as tall as theirs. */
const SCRIPT_SCALE = 1.15;
/** The biggest the script word is drawn. */
const SCRIPT_MAX = 150;
/** How wide a word in Great Vibes is at size 1, measured from the font: its
 *  capitals are swashes about a whole size wide, its small letters about a third. */
export function scriptWidth(word: string): number {
  return [...word].reduce((sum, ch) => sum + (/[A-Z]/.test(ch) ? 1.1 : /[mw]/.test(ch) ? 0.52 : 0.38), 0) * 1.04;
}
/** Great Vibes' swashes reach well past its line, so it gets this much room each way. */
const SCRIPT_LINE = 1.7;

/** One line of the name: capitals, or the second word in script. */
export type ObjectNameLine = { text: string; script: boolean };

/** The name's lines and the sizes they're drawn at, for a box `width` wide. */
export function objectNameLayout(name: string, width: number, nameCase: NameCase | null = null): { lines: ObjectNameLine[]; size: number; scriptSize: number } {
  const upper = (text: string) => letterName(text, "upper", nameCase);
  const words = name.trim().split(/\s+/).filter(Boolean);
  const fit = (line: string) => Math.min(MAX_SIZE, width / Math.max(0.01, antonWidth(line)));
  // The fewest lines (up to `most`) that keep the capitals big; a short run stays on one.
  const capsLines = (text: string, most: number) => {
    let lines = [text];
    for (let count = 2; count <= most; count++) {
      if (Math.min(...lines.map(fit)) >= MAX_SIZE * 0.55) break;
      lines = balancedLines(text, count);
    }
    return lines;
  };
  if (words.length < 2) {
    const lines = capsLines(upper(words.join(" ")), 3);
    return { lines: lines.map(text => ({ text, script: false })), size: Math.floor(Math.min(...lines.map(fit))), scriptSize: 0 };
  }
  // The first word, the second in script, then the rest in capitals on up to two lines.
  const first = upper(words[0]!);
  const second = words[1]!;
  const rest = upper(words.slice(2).join(" "));
  const after = rest ? capsLines(rest, 2) : [];
  const caps = [first, ...after];
  const size = Math.floor(Math.min(...caps.map(fit)));
  const scriptFit = (width - 24) / Math.max(0.01, scriptWidth(second));
  const scriptSize = Math.floor(Math.min(SCRIPT_MAX, size * SCRIPT_SCALE, scriptFit));
  return {
    lines: [{ text: first, script: false }, { text: second, script: true }, ...after.map(text => ({ text, script: false }))],
    size,
    scriptSize,
  };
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
  const nameCase = useHeroNameCase();
  const place = location.trim();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const { lines, size: laidOutSize, scriptSize } = objectNameLayout(name, width, nameCase);
  // The sizes above are worked out from Anton's letters. A picked Business
  // Name Font can draw wider (Bungee, Shrikhand…), and a line too wide for the
  // page ended in "…" (owner, 2026-12-08). So each line of capitals is also
  // drawn unseen at that size and measured, and the name shrinks until the
  // widest one fits. The web can't shrink text to fit itself, so it's measured.
  const pickedFont = pickedNameStyle ? { fontFamily: pickedNameStyle.fontFamily } : null;
  const fitKey = `${width}|${laidOutSize}|${pickedFont?.fontFamily ?? ""}|${lines.map(line => line.text).join("/")}`;
  const [measured, setMeasured] = useState<{ key: string; widths: Record<number, number> }>({ key: "", widths: {} });
  const widths = measured.key === fitKey ? measured.widths : {};
  const onMeasure = (index: number) => (e: LayoutChangeEvent) => {
    const drawn = e.nativeEvent.layout.width;
    setMeasured(prev => {
      const base = prev.key === fitKey ? prev.widths : {};
      return base[index] === drawn ? prev : { key: fitKey, widths: { ...base, [index]: drawn } };
    });
  };
  const fit = Object.values(widths).reduce((low, drawn) => (drawn > width ? Math.min(low, width / drawn) : low), 1);
  const size = Math.max(1, Math.floor(laidOutSize * fit));
  const lineHeight = Math.ceil(size * ANTON_LINE);
  // Pull the lines together: the empty room above the capitals and the
  // descent under them, so the block sits tight like a poster.
  const lineStyle = { fontSize: size, lineHeight, marginTop: -Math.round(size * 0.4), marginBottom: -Math.round(size * 0.27) };
  // The script word's room is taken back the same way, so it tucks in
  // between the capitals with its swashes reaching over them.
  const scriptLine = Math.ceil(scriptSize * SCRIPT_LINE);
  const scriptStyle = { fontSize: scriptSize, lineHeight: scriptLine, marginTop: -Math.round(scriptSize * 0.42), marginBottom: -Math.round(scriptSize * 0.36) };
  return (
    <View style={styles.wrap}>
      <View style={styles.topRow}>
        <View style={styles.logo}>{renderLogo(34)}</View>
        {place ? <Text style={[styles.small, { color: heroText }]} numberOfLines={1}>{place.toUpperCase()}</Text> : null}
      </View>
      <View style={styles.name} onLayout={onLayout} accessible accessibilityRole="header" accessibilityLabel={name}>
        {width > 0
          ? lines.map((line, i) => (
              <NameText dropCap={i === 0}
                key={`${i}-${line.text}`}
                testID={`object-name-line-${i}`}
                style={
                  line.script
                    ? withScriptRoom([styles.script, scriptStyle, { color: heroText }])
                    : withScriptRoom([styles.big, lineStyle, { color: heroText }, pickedFont])
                }
                numberOfLines={1}
              >
                {line.text}
              </NameText>
            ))
          : null}
        {width > 0 ? (
          // The unseen copy each line of capitals is measured from, at the
          // laid-out size with room to run as wide as it draws.
          <View style={styles.measureClip} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={styles.measureRoom}>
              {lines.map((line, i) => (line.script ? null : (
                <Text
                  key={`${i}-${line.text}`}
                  testID={`object-name-measure-${i}`}
                  onLayout={onMeasure(i)}
                  style={[styles.big, { fontSize: laidOutSize, lineHeight: Math.ceil(laidOutSize * ANTON_LINE) }, pickedFont]}
                  numberOfLines={1}
                >
                  {line.text}
                </Text>
              )))}
            </View>
          </View>
        ) : null}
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
  measureClip: { position: "absolute", left: 0, top: 0, width: 0, height: 0, overflow: "hidden", opacity: 0 },
  measureRoom: { width: 4000, alignItems: "flex-start" },
  wrap: { width: "100%", paddingTop: 6, marginBottom: 22, paddingHorizontal: 18 },
  topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  logo: { width: 34, height: 34 },
  small: { fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 11, letterSpacing: 2.4, opacity: 0.8 },
  // The block of the name: the room the negative margins take back is given
  // here, so the letters clear the logo row and the line under them.
  name: { alignSelf: "stretch", paddingTop: 30, paddingBottom: 10 },
  big: { fontFamily: "Anton-Regular", letterSpacing: -1, textAlign: "center" },
  // Its own position: in front of the capitals either side, which it overlaps.
  script: { fontFamily: "GreatVibes_400Regular", textAlign: "center", paddingHorizontal: 12, zIndex: 1, includeFontPadding: false },
  metaRow: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8, marginTop: 2 },
  metaLeft: { flex: 1 },
  meta: { fontFamily: "Jura-VariableFont_wght", fontWeight: "600", fontSize: 13, lineHeight: 19, opacity: 0.8 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 16 },
});
