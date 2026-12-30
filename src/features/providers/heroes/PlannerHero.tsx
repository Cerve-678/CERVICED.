// src/features/providers/heroes/PlannerHero.tsx
//
// The Planner page style's hero (pageStyles hero 'plannerCover'), the fifth
// of the stationery mockups the owner picked on 2026-12-01: the page as a
// diary. What they do as a small overline, the name in a big script on the
// left, their area, their About, then the usual details. Tabs run down the
// right edge like a diary's section tabs, each naming a section of the page
// and jumping to it (owner, 2026-12-01: "the side tab names are missing").

import React from "react";
import { StyleSheet, Text, TouchableOpacity, View, type TextStyle } from "react-native";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { sectionLabel, type SectionTitles } from "../page/sectionTitles";
import { blend } from "../../../constants/providerThemes";
import { onAccentInk } from "../ProfilePageStyle";
import { tr } from "../../../i18n";

import { withScriptRoom } from "./scriptRoom";
import { nameLines } from "./nameLines";
import { pickedFace } from "./pickedFace";
import { NameText } from "./NameText";
/** The tabs Branding's preview shows, where there's no page to jump to. */
const PREVIEW_TABS: readonly PageSectionKey[] = ["services", "policies", "reviews"];

/** How far each tab down the edge is blended toward white, so they step lighter like a diary's. */
const TAB_LIGHTEN = [0, 0.3, 0.5, 0.65] as const;

/** A tab's thickness, and the length its word needs. */
const TAB_WIDTH = 22;
function tabLength(label: string): number {
  return Math.round(label.length * 8.2 + 26);
}

export function PlannerHero({
  pickedFont = null,
  name,
  kicker,
  location,
  heroText,
  heroSub,
  accent,
  shadow,
  about,
  details,
  tick,
  tabs,
  sectionTitles,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do ("LASHES · BROWS"). */
  kicker: string;
  location: string;
  heroText: string;
  heroSub: string;
  /** The accent, lifted on a dark hero: the tabs. */
  accent: string;
  /** The hero's text shadow over a dark photo, or null. */
  shadow: TextStyle | null;
  /** Their About: Planner carries it on the cover. */
  about: React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
  /** Each tab's section and its jump; left out in the preview. */
  tabs?: readonly { key: PageSectionKey; onPress: () => void }[] | undefined;
  /** The provider's own section names, for the links. */
  sectionTitles?: SectionTitles | null | undefined;
}) {
  const shown = tabs ?? PREVIEW_TABS.map(key => ({ key, onPress: undefined }));
  return (
    <View style={styles.wrap}>
      <View style={styles.cover}>
        <View style={styles.text}>
          {kicker ? <Text style={[styles.overline, { color: heroSub }, shadow]} numberOfLines={2}>{kicker}</Text> : null}
          <View style={styles.nameRow} accessible accessibilityRole="header" accessibilityLabel={name}>
            <NameText style={withScriptRoom([styles.name, { color: heroText }, pickedFace(styles.name, pickedFont), shadow])} numberOfLines={nameLines(name, 2)} adjustsFontSizeToFit minimumFontScale={0.5}>
              {name}
            </NameText>
            {tick}
          </View>
          {location ? <Text style={[styles.location, { color: heroSub }, shadow]} numberOfLines={2}>{location.toUpperCase()}</Text> : null}
          <View style={styles.about}>{about}</View>
        </View>
        <View style={styles.tabs}>
          {shown.map(({ key, onPress }, index) => {
            const label = sectionLabel(sectionTitles, key).toUpperCase();
            const length = tabLength(label);
            const colour = blend(accent, "#FFFFFF", TAB_LIGHTEN[Math.min(index, TAB_LIGHTEN.length - 1)]!);
            return (
              <TouchableOpacity
                key={key}
                disabled={!onPress}
                onPress={onPress}
                activeOpacity={0.75}
                accessibilityRole="button"
                accessibilityLabel={tr("discover.page.goToA11y", { name: sectionLabel(sectionTitles, key) })}
                accessibilityElementsHidden={!onPress}
                importantForAccessibility={onPress ? "auto" : "no-hide-descendants"}
                hitSlop={{ top: 2, bottom: 2, left: 10, right: 6 }}
                style={[styles.tab, { height: length, backgroundColor: colour }]}
              >
                {/* The word runs down the tab: drawn across, then turned a quarter. */}
                <Text
                  style={[
                    styles.tabText,
                    { color: onAccentInk(colour).text, width: length, left: (TAB_WIDTH - length) / 2, top: (length - TAB_WIDTH) / 2 },
                  ]}
                  // No numberOfLines: on the web it caps the text at its
                  // parent's width, the tab's 22pt, and the word vanished.
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", marginTop: 4, marginBottom: 26 },
  // The tabs share the cover's row, so they sit at its right edge wherever
  // the top is drawn (the profile, Branding's preview, the website).
  cover: { flexDirection: "row", alignItems: "flex-start", paddingLeft: 8 },
  text: { flex: 1, minWidth: 0, paddingRight: 12 },
  tabs: { gap: 6, marginTop: 6 },
  tab: { width: TAB_WIDTH, borderTopLeftRadius: 8, borderBottomLeftRadius: 8, overflow: "hidden" },
  tabText: {
    position: "absolute",
    height: TAB_WIDTH,
    lineHeight: TAB_WIDTH,
    textAlign: "center",
    fontFamily: "JosefinSans_600SemiBold",
    fontSize: 8.5,
    letterSpacing: 1.6,
    transform: [{ rotate: "90deg" }],
  },
  overline: { fontFamily: "JosefinSans_600SemiBold", fontSize: 9.5, lineHeight: 14, letterSpacing: 3 },
  nameRow: { flexDirection: "row", alignItems: "center", gap: 4, marginTop: 2 },
  // Great Vibes' loops reach past its letters and RN clips outside the box:
  // a 1.5× line and room either side, the left room taken back.
  name: { fontFamily: "GreatVibes_400Regular", fontSize: 62, lineHeight: 94, paddingHorizontal: 14, marginLeft: -14, flexShrink: 1 },
  location: { fontFamily: "JosefinSans_400Regular", fontSize: 10, lineHeight: 15, letterSpacing: 2.4, marginTop: -4 },
  about: { marginTop: 14 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 18 },
});
