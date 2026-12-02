// src/features/providers/heroes/SerenadeHero.tsx
//
// The Serenade page style's top (pageStyles hero 'serenadeCard'): Velvet and
// Duet together, in cursive (owner, 2026-12-02: "another one cursive, Velvet
// and Duet merge"). Duet's welcome card in the theme's card colour on a soft
// accent shadow, the logo in an accent ring beside "HEY GORGEOUS, WELCOME
// TO", and the whole name in Velvet's brushed-metal script. The page round it
// is Velvet's: the curtain of light, script titles in pills set into rounded
// boxes, and brushed-metal hours, contact and Book buttons.

import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { blend, isDarkColor } from "../../../constants/providerThemes";
import { cardInk } from "./BoutiqueHero";
import { ChromeText } from "./ChromeText";
import { velvetLineWidth, velvetNameStops } from "./VelvetHero";

/** Room round the name for the script's swashes, which the phone's SVG would otherwise crop. */
const NAME_BLEED = 20;

export function SerenadeHero({
  name,
  location,
  accent,
  cardColour,
  renderLogo,
  tick,
  details,
}: {
  name: string;
  location: string;
  accent: string;
  /** The theme's card colour: the welcome card is drawn in it, as on Duet. */
  cardColour: string;
  renderLogo: (size: number) => React.ReactNode;
  tick: React.ReactNode;
  /** Stars, years and the slots pill, inked for the card (detailsSitOnCard). */
  details: React.ReactNode;
}) {
  const ink = cardInk(cardColour);
  const cardIsDark = isDarkColor(cardColour);
  return (
    <View style={styles.wrap}>
      <View>
        <View style={[styles.shadow, { backgroundColor: blend(accent, cardIsDark ? "#000000" : "#FFFFFF", 0.45) }]} pointerEvents="none" />
        <View style={[styles.card, { backgroundColor: cardColour, borderColor: ink.text }]}>
          <View style={styles.row}>
            <View style={styles.logo}>{renderLogo(84)}</View>
            <View style={styles.text} accessible accessibilityRole="header" accessibilityLabel={name}>
              <Text style={[styles.hey, { color: ink.sub }]}>HEY GORGEOUS, WELCOME TO</Text>
              <ChromeText
                text={name.trim()}
                fontFamily="GreatVibes_400Regular"
                fontSize={48}
                align="left"
                measure={velvetLineWidth}
                stops={velvetNameStops(accent, cardIsDark)}
                depth={0}
                lineRatio={1.6}
                maxLines={2}
                bleed={NAME_BLEED}
              />
              {location ? (
                <Text style={[styles.located, { color: ink.sub }]} numberOfLines={2}>{location.toUpperCase()}</Text>
              ) : null}
              {tick}
            </View>
          </View>
          <View style={styles.infoRow}>{details}</View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Duet's card, with the same drop under the buttons over the page.
  wrap: { paddingHorizontal: 22, marginTop: 72, marginBottom: 26 },
  shadow: { position: "absolute", top: 8, left: 7, right: -7, bottom: -8, borderRadius: 28 },
  card: { borderWidth: 1.5, borderRadius: 28, paddingVertical: 20, paddingHorizontal: 16 },
  row: { flexDirection: "row", alignItems: "center", gap: 16 },
  logo: { marginBottom: -20 },
  text: { flex: 1, minWidth: 0 },
  hey: { fontFamily: "Montserrat-Medium", fontSize: 8.5, letterSpacing: 2, marginBottom: 2 },
  located: { fontFamily: "Montserrat-Medium", fontSize: 8.5, letterSpacing: 2, marginTop: 4 },
  infoRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "center", alignItems: "center", columnGap: 10, rowGap: 12, marginTop: 18 },
});
