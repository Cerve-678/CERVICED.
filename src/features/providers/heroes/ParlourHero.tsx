// src/features/providers/heroes/ParlourHero.tsx
//
// The Parlour page style (owner, 2026-12-20, round six): after the cocoa
// serif intake form they sent, with the thin capitals of the pink "What to
// Expect" page. The owner picked font 11 of the options for the capitals,
// Cormorant Garamond Light (design canvas "Page styles: round six", artboard
// Parlour; references in .claude/handoffs/round6/).
//
// The whole page is one fine-edged panel on their colour (barePage, flag
// `parlourPage`): the top draws the panel's head and the sheet its sides and
// foot, in the same fill, so the two read as one. The top (hero
// 'parlourTop'): a small round photo of them (their logo when there isn't
// one), the name in tall light capitals, what they do and where in italic,
// and a flat Book now the panel's width. Sections are split by a hairline,
// each under the same capitals (heading 'parlourCaps'). Services
// (serviceLayout 'parlourRadios') are rows beside a drawn round button like a
// form's, and policies (policies 'parlourRadios') are the same with the
// button filled. Hours and contact are two columns, the work is plain
// squares (photoLayout 'squares'), and the page ends with a thank-you.

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { type PageSectionKey } from "../../../constants/pageStyles";
import { accentOnSheet, blend, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";

export const PARLOUR_CAPS = "CormorantGaramond-Light";
export const PARLOUR_BODY = "Castoro-Regular";
export const PARLOUR_ITALIC = "Castoro-Italic";

/** Opens in plum with blush (owner, 2026-12-20): the cocoa of the form it's after was too close to the Cocoa style's own brown. */
export const PARLOUR_PLUM = "#3A2433";
export const PARLOUR_BLUSH = "#E8C6D2";

const HEX = /^#[0-9a-f]{6}$/i;

export interface ParlourColours {
  ground: string;
  dark: boolean;
  /** The panel's fill as painted: see-through, so a moving background shows under it. */
  panelFill: string;
  /** The panel as it looks over the ground, which the words are measured on. */
  panel: string;
  /** The panel's edge, the hairlines and the photos' edges. */
  edge: string;
  ink: string;
  soft: string;
  /** The capitals, in their colour: large, so 3:1. */
  title: string;
  /** Prices, Book and the round buttons' rings, in their colour: 4.5:1. */
  accent: string;
  /** Inside a round button. */
  dot: string;
  button: string;
  onButton: string;
}

/** Parlour's colours from their colour and the page's. */
export function parlourColours(accent: string, page: string): ParlourColours {
  const ground = HEX.test(page) ? page : PARLOUR_PLUM;
  const theirs = HEX.test(accent) ? accent : PARLOUR_BLUSH;
  const dark = isDarkColor(ground);
  const lift = dark ? 0.035 : 0.5;
  const panel = blend(ground, "#FFFFFF", lift);
  const ink = dark ? "#EFE6DA" : "#2E2420";
  const small = accentOnSheet(theirs, panel, 4.5);
  return {
    ground,
    dark,
    panelFill: withAlpha("#FFFFFF", lift),
    panel,
    edge: withAlpha(ink, 0.18),
    ink,
    soft: dark ? "#CDBFAF" : "#5E4E44",
    title: accentOnSheet(theirs, panel, 3),
    accent: small,
    dot: dark ? "#FFFFFF" : small,
    button: dark ? "#FFFFFF" : ink,
    onButton: dark ? "#2E2420" : "#FFFFFF",
  };
}

/** How far the panel sits in from the page's sides. */
const PANEL_INSET = 14;
/** Inside the panel: the sheet's usual 20pt, so a row that runs to the sheet's edge stops at the panel's. */
const PANEL_PADDING = 20;

/** The sheet as the panel's sides and foot, under the head the top draws.
 *  The room for the app's tab bar goes under the panel, not inside it. */
export function parlourSheetStyle(colours: ParlourColours): ViewStyle {
  return {
    marginHorizontal: PANEL_INSET,
    paddingHorizontal: PANEL_PADDING,
    paddingTop: 0,
    paddingBottom: 34,
    marginBottom: 130,
    borderTopLeftRadius: 0,
    borderTopRightRadius: 0,
    borderWidth: 1,
    borderTopWidth: 0,
    borderColor: colours.edge,
    backgroundColor: colours.panelFill,
  };
}

// Cormorant Garamond Light's capitals, as a share of their size (measured from
// the font with fontTools, 2026-12-20).
const ADVANCE: Record<string, number> = {
  A: 0.7, B: 0.55, C: 0.69, D: 0.69, E: 0.53, F: 0.51, G: 0.71, H: 0.76, I: 0.33, J: 0.32, K: 0.65, L: 0.53, M: 0.83,
  N: 0.72, O: 0.77, P: 0.54, Q: 0.77, R: 0.67, S: 0.48, T: 0.63, U: 0.7, V: 0.67, W: 0.94, X: 0.65, Y: 0.61, Z: 0.59,
  " ": 0.23, "&": 0.69, "'": 0.14, ".": 0.2, "-": 0.32,
};
const OTHER_ADVANCE = 0.5;
/** The space between the capitals, as a share of their size. */
const TRACKING = 0.02;

/** How wide a line of the capitals runs, as a share of its size. */
export function parlourWidth(text: string): number {
  return [...text.toUpperCase()].reduce((sum, letter) => sum + (ADVANCE[letter] ?? OTHER_ADVANCE) + TRACKING, 0);
}

/** The words over `count` lines, split where the longest line is shortest. */
function evenLines(words: readonly string[], count: number): string[] {
  if (count <= 1 || words.length <= 1) return [words.join(" ")];
  let best: string[] = [words.join(" ")];
  let bestWidth = Infinity;
  for (let cut = 1; cut <= words.length - count + 1; cut += 1) {
    const lines = [words.slice(0, cut).join(" "), ...evenLines(words.slice(cut), count - 1)];
    const width = Math.max(...lines.map(parlourWidth));
    if (width < bestWidth) {
      best = lines;
      bestWidth = width;
    }
  }
  return best;
}

/** The capitals fitted to `room`: up to `most`, on as few lines (three at
 *  most) as keep them at least `least`; a word too long for that is drawn
 *  smaller, so no word is ever broken. */
export function parlourCapsType(text: string, room: number, most: number, least: number): { lines: string[]; size: number } {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const fit = (lines: readonly string[]) => Math.min(most, Math.floor(room / Math.max(0.3, ...lines.map(parlourWidth))));
  let best = { lines: [words.join(" ")], size: fit([words.join(" ")]) };
  for (let count = 2; count <= Math.min(3, words.length) && best.size < least; count += 1) {
    const lines = evenLines(words, count);
    if (fit(lines) > best.size) best = { lines, size: fit(lines) };
  }
  return best;
}

export function ParlourHero({
  name,
  phrase,
  location,
  accent,
  page,
  portraitUri,
  logo,
  onBookNow,
  tick,
  details,
}: {
  name: string;
  /** What they do as a phrase ("Lash extensions & lifts"). */
  phrase: string;
  location: string;
  accent: string;
  page: string;
  /** "A photo of you"; their logo stands in without one. */
  portraitUri?: string | null | undefined;
  logo: React.ReactNode;
  /** Left out where nothing can be booked here (a link-only page). */
  onBookNow?: (() => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  useTranslation();
  const nameCase = useHeroNameCase();
  const colours = parlourColours(accent, page);
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const room = (width > 0 ? width : 390) - (PANEL_INSET + PANEL_PADDING + 1) * 2;
  // Their lettering pick is never wider than the capitals, which are what's measured.
  const { lines, size } = parlourCapsType(letterName(name, "upper", nameCase), room, 62, 50);
  const place = [phrase, location.trim()].filter(Boolean).join(" · ");
  return (
    <View onLayout={onLayout} style={styles.wrap}>
      <View style={[styles.head, { backgroundColor: colours.panelFill, borderColor: colours.edge }]}>
        {portraitUri ? (
          <Image
            source={{ uri: portraitUri }}
            style={[styles.portrait, { borderColor: colours.edge }]}
            contentFit="cover"
            transition={0}
            accessibilityLabel={name}
          />
        ) : <View style={styles.logo}>{logo}</View>}
        <View accessible accessibilityRole="header" accessibilityLabel={name} style={styles.name}>
          {lines.map(line => (
            <Text key={line} style={[styles.caps, { color: colours.title, fontSize: size, lineHeight: Math.round(size * 1.02), letterSpacing: size * TRACKING }]} numberOfLines={1}>{line}</Text>
          ))}
        </View>
        {place || tick ? (
          <View style={styles.place}>
            <Text style={[styles.placeText, { color: colours.soft }]}>{place}</Text>
            {tick}
          </View>
        ) : null}
        {onBookNow ? (
          <TouchableOpacity
            onPress={onBookNow}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={tr("discover.page.bookNowGoToServices")}
            style={[styles.book, { backgroundColor: colours.button }]}
          >
            <Text style={[styles.bookText, { color: colours.onButton }]}>{tr("maintenance.countdown.bookNow").toUpperCase()}</Text>
          </TouchableOpacity>
        ) : null}
        {details ? <View style={styles.details}>{details}</View> : null}
      </View>
    </View>
  );
}

/** Parlour's own words for its titles, where they differ from the usual ones. */
const PARLOUR_TITLES: Partial<Record<PageSectionKey, string>> = {
  policies: "Booking Policies",
  keyInfo: "Before Your Appointment",
  faq: "Questions",
  hours: "Hours",
  contact: "Find me",
  portfolio: "Recent Work",
};

/** A Parlour title: the light capitals on the left. `small` is for the two
 *  columns of hours and contact, at `room` across. */
export function ParlourTitle({ section, custom, title, colours, small = false }: {
  section: PageSectionKey;
  /** The name the provider gave the section, if they did. */
  custom: string | null;
  /** The usual title. */
  title: string;
  colours: ParlourColours;
  small?: boolean;
}) {
  const words = custom ?? PARLOUR_TITLES[section] ?? title;
  // The longest word always fits, so a title wraps between words only.
  const most = small ? 30 : 42;
  const room = small ? 128 : 296;
  const longest = Math.max(...words.split(/\s+/).map(parlourWidth));
  const size = Math.max(18, Math.min(most, Math.floor(room / Math.max(0.3, longest))));
  return (
    <Text
      accessibilityRole="header"
      accessibilityLabel={words}
      style={[styles.caps, small ? styles.titleSmall : styles.title, { color: colours.title, fontSize: size, lineHeight: Math.round(size * 1.02), letterSpacing: size * TRACKING }]}
    >
      {words.toUpperCase()}
    </Text>
  );
}

/** A round button like a form's, drawn: open beside a service, filled beside a policy. */
export function ParlourRadio({ colours, filled = false }: { colours: ParlourColours; filled?: boolean }) {
  return (
    <View
      testID={filled ? "parlour-radio-filled" : "parlour-radio"}
      accessible={false}
      importantForAccessibility="no-hide-descendants"
      style={[styles.radio, { borderColor: colours.accent, backgroundColor: filled || colours.dark ? colours.dot : "transparent" }]}
    >
      {filled ? <View style={[styles.radioCentre, { backgroundColor: colours.panel }]} /> : null}
    </View>
  );
}

export interface ParlourPolicyRow {
  label: string;
  value: string;
  notes?: readonly string[] | undefined;
  tag?: string | undefined;
}

/** The policies as a filled-in form: each beside a filled round button. */
export function ParlourPolicies({ rows, colours }: { rows: readonly ParlourPolicyRow[]; colours: ParlourColours }) {
  return (
    <View style={styles.policies}>
      {rows.map(row => (
        <View key={row.label} style={styles.policy}>
          <ParlourRadio colours={colours} filled />
          <View style={styles.policyWords}>
            <Text style={[styles.policyLabel, { color: colours.soft }]}>{row.label}</Text>
            <Text style={[styles.body, { color: colours.ink }]}>{row.value}</Text>
            {row.notes?.map(note => <Text key={note} style={[styles.note, { color: colours.soft }]}>{note}</Text>)}
            {row.tag ? <Text style={[styles.note, { color: colours.accent }]}>{row.tag}</Text> : null}
          </View>
        </View>
      ))}
    </View>
  );
}

/** The foot: "Thank you for choosing me", and their handle when they have an Instagram. */
export function ParlourThankYou({ handle, colours, onInstagram }: {
  handle: string;
  colours: ParlourColours;
  onInstagram: () => void;
}) {
  useTranslation();
  return (
    <View style={styles.thanks}>
      <Text style={[styles.thanksText, { color: colours.soft }]}>{tr("discover.page.parlourThankYou")}</Text>
      {handle ? (
        <TouchableOpacity onPress={onInstagram} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 8 }} accessibilityRole="link" accessibilityLabel={`Instagram: @${handle}`}>
          <Text style={[styles.thanksText, { color: colours.accent }]}>{`@${handle}`}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%" },
  head: { marginHorizontal: PANEL_INSET, paddingHorizontal: PANEL_PADDING, paddingTop: 32, paddingBottom: 30, borderWidth: 1, borderBottomWidth: 0 },
  portrait: { width: 96, height: 96, borderRadius: 48, borderWidth: 1 },
  logo: { alignSelf: "flex-start" },
  name: { marginTop: 20 },
  caps: { fontFamily: PARLOUR_CAPS, fontWeight: "400" },
  place: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 10 },
  placeText: { flexShrink: 1, fontFamily: PARLOUR_ITALIC, fontSize: 16, lineHeight: 24 },
  book: { marginTop: 24, minHeight: 58, alignItems: "center", justifyContent: "center", paddingHorizontal: 16 },
  bookText: { fontFamily: PARLOUR_BODY, fontSize: 15, lineHeight: 21, letterSpacing: 2.1 },
  details: { marginTop: 20, alignItems: "center" },
  title: { marginBottom: 12 },
  titleSmall: { marginBottom: 6 },
  radio: { width: 24, height: 24, borderRadius: 12, borderWidth: 1, alignItems: "center", justifyContent: "center" },
  radioCentre: { width: 9, height: 9, borderRadius: 4.5 },
  policies: { gap: 18, paddingTop: 4 },
  policy: { flexDirection: "row", gap: 14 },
  policyWords: { flex: 1, minWidth: 0 },
  policyLabel: { fontFamily: PARLOUR_ITALIC, fontSize: 14, lineHeight: 20 },
  body: { fontFamily: PARLOUR_BODY, fontSize: 16, lineHeight: 24 },
  note: { fontFamily: PARLOUR_ITALIC, fontSize: 14, lineHeight: 21, marginTop: 3 },
  thanks: { alignItems: "center", gap: 4, marginTop: 4 },
  thanksText: { fontFamily: PARLOUR_ITALIC, fontSize: 16, lineHeight: 24, textAlign: "center" },
});
