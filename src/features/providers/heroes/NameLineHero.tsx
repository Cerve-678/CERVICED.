// src/features/providers/heroes/NameLineHero.tsx
//
// The top of the two styles with no content area (pageStyles hero
// 'nameLine', barePage), Typeset and Serenade. Owner, 2026-12-02: "a template
// without a content area, like Floating", "section design from the start,
// like getting to the point": no big top, just one small line (the logo, the
// name, the tick) with the stars and the rest in a row under it, and no rule
// after it; the sections follow straight away on the page.
//
// Typeset letters the name in the same heavy capitals as its section titles
// and service names (Archivo ExtraBold; owner, 2026-12-11: "typeset business
// name needs to match the rest"), or the provider's picked font; Serenade uses
// plain script that follows the page's ink.

import React from "react";
import { StyleSheet, Text, View, type TextStyle } from "react-native";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

export function NameLineHero({
  name,
  script,
  heroText,
  pickedNameStyle,
  pickedNameScript = false,
  renderLogo,
  tick,
  details,
}: {
  name: string;
  /** Serenade: the name in plain script rather than spaced capitals. */
  script: boolean;
  heroText: string;
  /** Their Business Name Font, once they pick one. */
  pickedNameStyle: TextStyle | null;
  /** The picked font is a handwritten script: the name as they wrote it, without the spaced capitals. */
  pickedNameScript?: boolean;
  renderLogo: (size: number) => React.ReactNode;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  const nameCase = useHeroNameCase();
  const asTyped = !!pickedNameStyle && pickedNameScript;
  return (
    <View style={styles.wrap}>
      <View style={styles.line}>
        {renderLogo(40)}
        <View style={styles.name} accessible accessibilityRole="header" accessibilityLabel={name}>
          {script && !pickedNameStyle ? (
            <NameText style={withScriptRoom([styles.script, { color: heroText }])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
              {name.trim()}
            </NameText>
          ) : (
            <NameText
              style={withScriptRoom([
                styles.caps,
                { color: heroText },
                pickedNameStyle && (asTyped || script ? pickedNameStyle : { fontFamily: pickedNameStyle.fontFamily }),
                (asTyped || script) && styles.asTyped,
              ])}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={0.6}
            >
              {asTyped || script ? name : letterName(name, "upper", nameCase)}
            </NameText>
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
  caps: { fontFamily: "Archivo-ExtraBold", fontSize: 22, lineHeight: 28, letterSpacing: -0.2 },
  script: { fontFamily: "GreatVibes_400Regular", fontSize: 34, lineHeight: 52 },
  asTyped: { letterSpacing: 0, paddingHorizontal: 4 },
  details: { marginTop: 12, flexDirection: "row", alignItems: "center", flexWrap: "wrap", columnGap: 12, rowGap: 8 },
});
