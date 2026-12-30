// src/features/providers/heroes/StatementHero.tsx
//
// The Statement page style (pageStyles hero 'statementTop', heading
// 'statementPair', policies 'boldIcons', serviceLayout 'statementRows'), from
// the wispylashlondon.as.me booking page the owner sent on 2026-12-09 (mockup
// .claude/handoffs/acuity-round2/AcuityRound2.html, "Statement"). One plain
// page: the name very heavy in capitals on the left, its last word underlined
// with a full stop after it, what they do in spaced bold capitals under it.
// Titles pair a heavy word with a big script word written over its foot
// ("CONTACT" / "Information"), the About sits beside a tall rounded photo of
// the provider under "YOUR LASH ARTIST" and their name in script, and the
// ways to get in touch each sit beside an icon in a solid circle.

import React, { useState } from "react";
import { Image, StyleSheet, Text, View, type LayoutChangeEvent, type TextStyle } from "react-native";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

/** Archivo ExtraBold's capitals, as a share of the size: measured in the
 *  browser at 0.66 to 0.74 ("HALO LASH" 0.71), with room to spare. */
const CAPS_ADVANCE = 0.75;
/** The biggest the name is drawn. */
const NAME_MAX = 52;
/** Small enough that one long word (a name written as a handle) stays on the page. */
const NAME_MIN = 16;

/** The name as Statement sets it: the words wrapping as they fall, the last
 *  word (with an "&" before it) underlined, then a full stop. A one-word
 *  name is all underlined. */
export function statementName(name: string, nameCase: NameCase | null = null): { lead: string; under: string } {
  const upper = (text: string) => letterName(text, "upper", nameCase);
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return { lead: "", under: upper((words[0] ?? "").replace(/[.!]+$/, "")) };
  let cut = words.length - 1;
  // "& BROW", not "&" left hanging on the first line.
  if (cut > 1 && /^(&|and|\+)$/i.test(words[cut - 1]!)) cut -= 1;
  return {
    lead: upper(words.slice(0, cut).join(" ")),
    under: upper(words.slice(cut).join(" ").replace(/[.!]+$/, "")),
  };
}

/** The size the name is drawn at in a box `width` wide: its longest word,
 *  and the underlined end with its full stop, each fit on a line. */
export function statementNameSize(name: string, width: number, nameCase: NameCase | null = null): number {
  const { lead, under } = statementName(name, nameCase);
  const longestLead = Math.max(0, ...lead.split(" ").map(word => word.length));
  const longest = Math.max(longestLead, under.length + 1, 1);
  return Math.floor(Math.max(NAME_MIN, Math.min(NAME_MAX, width / (longest * CAPS_ADVANCE))));
}

/** "LASHES · BROWS" as Statement's spaced line under the name: "LASHES & BROWS". */
export function statementTagline(kicker: string): string {
  const what = kicker.split("·").map(part => part.trim()).filter(Boolean);
  if (what.length < 2) return (what[0] ?? "").toUpperCase();
  return `${what.slice(0, -1).join(", ")} & ${what[what.length - 1]}`.toUpperCase();
}

/** "YOUR LASH ARTIST" from what they do first ("LASHES" → LASH, "BROWS" →
 *  BROW, "NAILS" → NAIL); "YOUR ARTIST" when that isn't one word. */
export function statementArtistTitle(kicker: string): string {
  const first = (kicker.split("·")[0] ?? "").trim().toUpperCase();
  if (!first || /\s/.test(first)) return "YOUR ARTIST";
  const one = /SHES$/.test(first) ? first.slice(0, -2) : /[^S]S$/.test(first) ? first.slice(0, -1) : first;
  return `YOUR ${one} ARTIST`;
}

export function StatementHero({
  name,
  kicker,
  heroText,
  details,
  pickedNameStyle,
}: {
  name: string;
  /** What they do ("LASHES · BROWS"). */
  kicker: string;
  heroText: string;
  details: React.ReactNode;
  /** The Business Name Font they picked, which replaces Archivo. */
  pickedNameStyle: TextStyle | null;
}) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const { lead, under } = statementName(name, nameCase);
  const size = statementNameSize(name, width, nameCase);
  const tagline = statementTagline(kicker);
  const font = pickedNameStyle ? { fontFamily: pickedNameStyle.fontFamily } : null;
  const line = { fontSize: size, lineHeight: Math.round(size * 1.02), color: heroText };
  return (
    <View style={styles.wrap}>
      <View style={styles.name} onLayout={onLayout} accessible accessibilityRole="header" accessibilityLabel={name}>
        {width > 0 ? (
          <View style={[styles.nameWords, { columnGap: Math.round(size * 0.26) }]}>
            {lead ? lead.split(" ").map((word, i) => (
              <NameText dropCap={i === 0} key={`${i}-${word}`} style={withScriptRoom([styles.caps, line, font])}>{word}</NameText>
            )) : null}
            {/* The underlined end and its full stop wrap together. */}
            <View style={styles.underRow}>
              <View style={{ borderBottomColor: heroText, borderBottomWidth: Math.max(4, Math.round(size * 0.09)) }}>
                <NameText dropCap={!lead} style={withScriptRoom([styles.caps, line, font])} numberOfLines={1}>{under}</NameText>
              </View>
              <Text style={withScriptRoom([styles.caps, line, font])}>.</Text>
            </View>
          </View>
        ) : null}
      </View>
      {tagline ? <Text style={[styles.tagline, { color: heroText }]} numberOfLines={2}>{tagline}</Text> : null}
      <View style={styles.details}>{details}</View>
    </View>
  );
}

/** Statement's section titles: a heavy word, then a script word over its
 *  foot. The script word is the style's own; a Custom section's name is
 *  all heavy. */
export const STATEMENT_TITLES: Record<PageSectionKey, [string, string]> = {
  about: ["MEET THE", "Artist"],
  policies: ["BOOKING", "Policies"],
  services: ["BOOK A", "Service"],
  reviews: ["CLIENT", "Reviews"],
  hours: ["OPENING", "Hours"],
  contact: ["CONTACT", "Information"],
  info: ["GOOD TO", "Know"],
  portfolio: ["MY", "Portfolio"],
  specialities: ["MY", "Specialities"],
  policyPages: ["BEFORE", "You Book"],
  keyInfo: ["KEY", "Information"],
  faq: ["COMMON", "Questions"],
  aftercare: ["YOUR", "Aftercare"],
  custom: ["", ""],
  disclaimer: ["THE", "Disclaimer"],
};

/** A heavy word with a big script word written over its foot, centred. */
export function StatementTitle({
  section,
  custom,
  title,
  ink,
  heavy,
  script,
  size = "section",
}: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title, which screen readers hear. */
  title: string;
  ink: string;
  /** Overrides for the About beside the photo ("YOUR LASH ARTIST" / "Halo"). */
  heavy?: string;
  script?: string;
  size?: "section" | "artist";
}) {
  const [ownHeavy, ownScript] = custom ? [custom.toUpperCase(), ""] : STATEMENT_TITLES[section];
  const caps = heavy ?? ownHeavy;
  const pen = script ?? ownScript;
  const artist = size === "artist";
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={[styles.titleWrap, artist && styles.titleWrapArtist]}>
      <Text style={[styles.titleCaps, artist && styles.titleCapsArtist, { color: ink }]} numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7}>
        {caps}
      </Text>
      {pen ? (
        <Text style={withScriptRoom([styles.titleScript, artist && styles.titleScriptArtist, { color: ink }])} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
          {pen}
        </Text>
      ) : null}
    </View>
  );
}

/** Statement's About: a tall rounded photo of the provider on the left; on
 *  the right "YOUR LASH ARTIST", the first word of their name in script, and
 *  their words centred under it. With no photo, all of it sits centred. */
export function StatementAbout({
  uri,
  name,
  kicker,
  ink,
  children,
}: {
  uri: string | null | undefined;
  name: string;
  kicker: string;
  ink: string;
  children: React.ReactNode;
}) {
  const first = name.trim().split(/\s+/)[0] ?? "";
  const title = (
    <StatementTitle section="about" custom={null} title={statementArtistTitle(kicker)} ink={ink} heavy={statementArtistTitle(kicker)} script={first} size="artist" />
  );
  if (!uri) {
    return (
      <View>
        {title}
        <View style={styles.artistText}>{children}</View>
      </View>
    );
  }
  return (
    <View style={styles.artistRow}>
      <Image source={{ uri }} style={styles.artistPhoto} fadeDuration={0} accessible accessibilityRole="image" accessibilityLabel={`Photo of ${name}`} />
      <View style={styles.artistSide}>
        {title}
        <View style={styles.artistText}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingHorizontal: 22, paddingTop: 30, paddingBottom: 8 },
  name: { alignSelf: "stretch" },
  caps: { fontFamily: "Archivo-ExtraBold", letterSpacing: -1, includeFontPadding: false },
  nameWords: { flexDirection: "row", flexWrap: "wrap", alignItems: "flex-start" },
  // The underline sits just under the letters, as on the page it's after.
  underRow: { flexDirection: "row", alignItems: "flex-start" },
  tagline: { fontFamily: "Archivo-ExtraBold", fontSize: 13, lineHeight: 18, letterSpacing: 2.8, marginTop: 14 },
  details: { marginTop: 16, alignItems: "flex-start" },
  titleWrap: { alignItems: "center", marginBottom: 18, paddingTop: 4 },
  titleWrapArtist: { marginBottom: 0, paddingTop: 0 },
  titleCaps: { fontFamily: "Archivo-ExtraBold", fontSize: 26, lineHeight: 30, letterSpacing: -0.4, textAlign: "center", zIndex: 1 },
  titleCapsArtist: { fontSize: 16, lineHeight: 19, letterSpacing: -0.2 },
  // Written over the foot of the heavy word, as on the page it's after.
  // Parisienne's loops need the room each side and above, or phones clip them.
  titleScript: { fontFamily: "Parisienne-Regular", fontSize: 46, lineHeight: 70, marginTop: -17, marginBottom: -14, paddingHorizontal: 14, textAlign: "center", zIndex: 2 },
  titleScriptArtist: { fontSize: 44, lineHeight: 66, marginTop: -16, marginBottom: -10 },
  artistRow: { flexDirection: "row", alignItems: "center", gap: 18 },
  artistPhoto: { width: "32%", aspectRatio: 0.68, borderRadius: 22 },
  artistSide: { flex: 1, minWidth: 0, alignItems: "center" },
  artistText: { marginTop: 10, alignItems: "center", alignSelf: "stretch" },
});
