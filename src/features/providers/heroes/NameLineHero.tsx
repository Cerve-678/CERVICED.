// src/features/providers/heroes/NameLineHero.tsx
//
// The top of the two styles with no content area (pageStyles hero
// 'nameLine', barePage), Typeset and Serenade. Owner, 2026-12-02: "a template
// without a content area, like Floating", "section design from the start,
// like getting to the point": no big top, just one small line (the logo, the
// name, the tick) with the stars and the rest in a row under it, and no rule
// after it; the sections follow straight away on the page.
//
// Typeset letters the name in Collage's thin, spaced capitals (or the
// provider's picked font); Serenade in Velvet's brushed-metal script.

import React from "react";
import { StyleSheet, Text, View, type TextStyle } from "react-native";
import { ChromeText } from "./ChromeText";
import { velvetLineWidth, velvetNameStops } from "./VelvetHero";

export function NameLineHero({
  name,
  script,
  heroText,
  heroIsDark,
  accent,
  pickedNameStyle,
  pickedNameScript = false,
  renderLogo,
  tick,
  details,
}: {
  name: string;
  /** Serenade: the name in brushed-metal script rather than spaced capitals. */
  script: boolean;
  heroText: string;
  heroIsDark: boolean;
  accent: string;
  /** Their Business Name Font, once they pick one (Typeset). */
  pickedNameStyle: TextStyle | null;
  /** The picked font is a handwritten script: the name as they wrote it, without the spaced capitals. */
  pickedNameScript?: boolean;
  renderLogo: (size: number) => React.ReactNode;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const asTyped = !!pickedNameStyle && pickedNameScript;
  return (
    <View style={styles.wrap}>
      <View style={styles.line}>
        {renderLogo(40)}
        <View style={styles.name} accessible accessibilityRole="header" accessibilityLabel={name}>
          {script ? (
            <ChromeText
              text={name.trim()}
              fontFamily="GreatVibes_400Regular"
              fontSize={34}
              align="left"
              measure={velvetLineWidth}
              stops={velvetNameStops(accent, heroIsDark)}
              depth={0}
              lineRatio={1.6}
              bleed={16}
            />
          ) : (
            <Text
              style={[
                styles.caps,
                { color: heroText },
                pickedNameStyle && (asTyped ? pickedNameStyle : { fontFamily: pickedNameStyle.fontFamily }),
                asTyped && styles.asTyped,
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
            >
              {asTyped ? name : name.toUpperCase()}
            </Text>
          )}
        </View>
        {tick}
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingHorizontal: 20, paddingTop: 4, paddingBottom: 18 },
  line: { flexDirection: "row", alignItems: "center", gap: 12 },
  name: { flex: 1, minWidth: 0 },
  caps: { fontFamily: "Jost-Light", fontSize: 19, lineHeight: 26, letterSpacing: 5 },
  asTyped: { letterSpacing: 0, paddingHorizontal: 4 },
  details: { marginTop: 12, alignItems: "flex-start" },
});
