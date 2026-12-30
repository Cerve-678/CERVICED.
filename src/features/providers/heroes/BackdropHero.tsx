// src/features/providers/heroes/BackdropHero.tsx
//
// The Backdrop page style, from the "POV: I designed your booking site"
// video the owner sent on 2026-12-04 ("Nails by Nara"). A plain page with no
// content area (barePage). The top (hero 'backdropTop'): one chosen photo in
// the middle whose edges melt into the page colour, so it reads as shot on
// the same seamless backdrop, then the name under it in tall Instrument Serif
// capitals on two lines, a small joining word ("by", "&") set beside the
// second ("BY NARA"), one spaced line of what they do and where, and their
// About. Section titles (heading 'backdropRule') are small spaced capitals
// over a fine rule. Services (serviceLayout 'backdropRows', drawn by
// ProviderPageServices) keep the group tabs, the chosen group's services
// split into up to four rows that each scroll sideways (owner, 12-04).

import React, { useState } from "react";
import { StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { HeroPhoto } from "../HeroPhoto";
import { withAlpha } from "../../../constants/providerThemes";
import { tr } from "../../../i18n";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { pickedFace } from "./pickedFace";
import { withScriptRoom } from "./scriptRoom";
import { NameText } from "./NameText";

/** The small words that join two parts of a name, set small beside the second line. */
const JOINERS = new Set(["by", "&", "and", "the", "x", "with", "at"]);

/**
 * The name as Backdrop sets it: two lines of capitals, a joining word set
 * small before the second ("NAILS" / "by" "NARA"). Without one, the last word
 * is the second line; one word is a single line.
 */
export function backdropName(name: string, nameCase: NameCase | null = null): { first: string; joiner: string; second: string } {
  const caps = (text: string) => letterName(text, "upper", nameCase);
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length < 2) return { first: caps(words[0] ?? ""), joiner: "", second: "" };
  // The last joining word with words on both sides of it.
  for (let i = words.length - 2; i >= 1; i--) {
    if (JOINERS.has(words[i]!.toLowerCase())) {
      return {
        first: caps(words.slice(0, i).join(" ")),
        joiner: words[i]!.toLowerCase() === "&" ? "&" : caps(words[i]!),
        second: caps(words.slice(i + 1).join(" ")),
      };
    }
  }
  return { first: caps(words.slice(0, -1).join(" ")), joiner: "", second: caps(words[words.length - 1]!) };
}

/** Most rows the chosen group's services are split into. */
export const BACKDROP_MAX_ROWS = 4;

/**
 * The chosen group's services split into Backdrop's rows, in order: up to
 * four rows, at least two cards a row where there are enough, the rows as
 * even as they can be (10 services: 3, 3, 2, 2).
 */
export function backdropRowSplit<T>(services: readonly T[]): T[][] {
  if (services.length === 0) return [];
  const rows = Math.min(BACKDROP_MAX_ROWS, Math.ceil(services.length / 2));
  const base = Math.floor(services.length / rows);
  const extra = services.length % rows;
  const out: T[][] = [];
  let start = 0;
  for (let r = 0; r < rows; r++) {
    const size = base + (r < extra ? 1 : 0);
    out.push(services.slice(start, start + size));
    start += size;
  }
  return out;
}

/** Instrument Serif's capitals, as a share of the size, with room to spare. */
const CAPS_ADVANCE = 0.5;
const CAPS_MAX = 64;
const CAPS_MIN = 30;

/** The size the name's lines are drawn at in a box `width` wide: the longer line fits. */
export function backdropNameSize(name: string, width: number, nameCase: NameCase | null = null): number {
  const { first, joiner, second } = backdropName(name, nameCase);
  // The joining word is drawn at a fifth of the size, beside the second line.
  const longest = Math.max(first.length, second.length + (joiner ? joiner.length * 0.25 + 0.5 : 0));
  if (longest === 0 || width <= 0) return CAPS_MAX;
  return Math.floor(Math.max(CAPS_MIN, Math.min(CAPS_MAX, width / (longest * CAPS_ADVANCE))));
}

/** "LASHES · BROWS · HACKNEY": what they do and where, as one spaced line. */
export function backdropTagLine(kicker: string, location: string): string {
  const place = location.trim();
  return [kicker.trim().toUpperCase(), place.toUpperCase()].filter(Boolean).join(" · ");
}

const STAGE_HEIGHT = 400;
/** How far in from each edge the photo melts into the page. */
const MELT = 0.3;

export function BackdropHero({
  pickedFont = null,
  name,
  kicker,
  location,
  groundColour,
  heroText,
  heroSub,
  photoUri,
  onOpenPhoto,
  renderLogo,
  tick,
  about,
  details,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  /** What they do ("LASHES · BROWS"). */
  kicker: string;
  location: string;
  /** The page's colour, which the photo melts into. */
  groundColour: string;
  heroText: string;
  heroSub: string;
  /** Their one chosen photo. */
  photoUri?: string | undefined;
  onOpenPhoto?: (() => void) | undefined;
  renderLogo: (size: number) => React.ReactNode;
  tick: React.ReactNode;
  about: React.ReactNode;
  details: React.ReactNode;
}) {
  const nameCase = useHeroNameCase();
  const [width, setWidth] = useState(0);
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const { first, joiner, second } = backdropName(name, nameCase);
  const size = backdropNameSize(name, Math.max(0, width - 32), nameCase);
  const line = Math.round(size * 1.05);
  const tagLine = backdropTagLine(kicker, location);
  return (
    <View style={styles.wrap} onLayout={onLayout}>
      <View style={styles.logoRow}>
        <View style={styles.logo}><View style={styles.logoNoGap}>{renderLogo(30)}</View></View>
      </View>
      {photoUri ? <MeltingPhoto uri={photoUri} groundColour={groundColour} name={name} onOpen={onOpenPhoto} /> : null}
      <View style={[styles.name, photoUri ? styles.nameOverPhoto : null]} accessible accessibilityRole="header" accessibilityLabel={name}>
        {width > 0 ? (
          <>
            <NameText style={withScriptRoom([styles.caps, { color: heroText, fontSize: size, lineHeight: line }, pickedFace({ fontSize: size }, pickedFont, { lines: [first, second], ownFamily: "InstrumentSerif-Regular" })])} numberOfLines={1}>{first}</NameText>
            {second ? (
              <View style={[styles.second, joiner ? { marginLeft: Math.round(size * 0.35) } : null]}>
                {joiner ? <Text style={[styles.joiner, { color: heroText, fontSize: Math.max(11, Math.round(size * 0.2)) }]}>{joiner}</Text> : null}
                <Text style={withScriptRoom([styles.caps, { color: heroText, fontSize: size, lineHeight: line }, pickedFace({ fontSize: size }, pickedFont, { lines: [first, second], ownFamily: "InstrumentSerif-Regular" })])} numberOfLines={1}>{second}</Text>
              </View>
            ) : null}
          </>
        ) : null}
        {tick ? <View style={styles.tick}>{tick}</View> : null}
      </View>
      {tagLine ? <Text style={[styles.tagLine, { color: heroSub }]} numberOfLines={2}>{tagLine}</Text> : null}
      <View style={styles.about}>{about}</View>
      <View style={styles.details}>{details}</View>
    </View>
  );
}

/**
 * Backdrop's photo: one chosen photo whose edges melt into the page colour at
 * every side, so it reads as shot on the same seamless backdrop. Monogram
 * Rows puts its monogram over the foot of it (owner, 2026-12-04).
 */
export function MeltingPhoto({
  uri,
  groundColour,
  name,
  onOpen,
}: {
  uri: string;
  /** The page's colour, which the photo melts into. */
  groundColour: string;
  /** Their name, for the photo's spoken label. */
  name: string;
  onOpen?: (() => void) | undefined;
}) {
  const clear = withAlpha(groundColour, 0);
  const ease = (alpha: number) => withAlpha(groundColour, alpha);
  // The photo fades to the page at every edge: one gradient across, one down.
  // Stops, not a short start/end: on the web expo-linear-gradient keeps only
  // the angle of start/end and runs the colours over the whole box, which
  // laid the page colour over the middle of the photo too.
  // Eased rather than straight, so where the two cross there's no hard
  // square edge on a bright photo over a dark page.
  const melt = (vertical: boolean, near: number) => (
    <LinearGradient
      colors={[groundColour, ease(0.7), ease(0.3), ease(0.08), clear, clear, ease(0.08), ease(0.3), ease(0.7), groundColour]}
      locations={[0, near * 0.3, near * 0.6, near * 0.85, near, 1 - MELT, 1 - MELT * 0.85, 1 - MELT * 0.6, 1 - MELT * 0.3, 1]}
      start={{ x: 0, y: 0 }}
      end={vertical ? { x: 0, y: 1 } : { x: 1, y: 0 }}
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
    />
  );
  return (
    <TouchableOpacity
      activeOpacity={0.95}
      disabled={!onOpen}
      onPress={onOpen}
      accessibilityRole={onOpen ? "imagebutton" : "image"}
      accessibilityLabel={tr("discover.page.featuredWork", { name })}
      style={styles.stage}
    >
      <HeroPhoto uri={uri} />
      {melt(false, MELT)}
      {melt(true, MELT * 0.7)}
    </TouchableOpacity>
  );
}

/** A section's title as Backdrop sets it: spaced capitals over a fine rule. */
export function BackdropTitle({ title, ink, rule }: { title: string; ink: string; rule: string }) {
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={[styles.titleRow, { borderBottomColor: rule }]}>
      <Text style={[styles.title, { color: ink }]} numberOfLines={2}>{title.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingBottom: 8 },
  logoRow: { alignItems: "center", paddingHorizontal: 16 },
  logo: { width: 30, height: 30 },
  // HeroLogo keeps 20pt under itself; taken back so it sits in the row.
  logoNoGap: { marginBottom: -20 },
  stage: { height: STAGE_HEIGHT, marginTop: 6, marginHorizontal: 6, overflow: "hidden" },
  name: { alignItems: "center", paddingHorizontal: 16, marginTop: 18 },
  // Over the foot of the photo, where it has already melted into the page.
  nameOverPhoto: { marginTop: -38 },
  caps: { fontFamily: "InstrumentSerif-Regular", letterSpacing: -0.4, textAlign: "center", includeFontPadding: false, transform: [{ scaleY: 1.12 }] },
  second: { flexDirection: "row", alignItems: "baseline", justifyContent: "center", gap: 6 },
  joiner: { fontFamily: "InstrumentSerif-Regular", letterSpacing: 1, includeFontPadding: false },
  tick: { marginTop: 6 },
  tagLine: { fontFamily: "Montserrat-Medium", fontSize: 8.5, lineHeight: 14, letterSpacing: 3, textAlign: "center", marginTop: 16, paddingHorizontal: 18 },
  about: { paddingHorizontal: 32, marginTop: 16, alignItems: "center" },
  details: { alignItems: "center", marginTop: 12, paddingHorizontal: 18 },
  titleRow: { borderBottomWidth: StyleSheet.hairlineWidth, paddingBottom: 10, marginBottom: 14 },
  title: { fontFamily: "Montserrat-Medium", fontSize: 11, lineHeight: 16, letterSpacing: 3.2 },
});
