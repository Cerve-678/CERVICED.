// src/features/providers/heroes/DesktopHero.tsx
//
// The Desktop page style (pageStyles hero 'desktopWindow', cards 'window',
// heading 'osBar', serviceLayout 'osRows', buttonShape 'osPill', photoLayout
// 'files', policies 'dialog', pagePattern 'osGrid'), picked by the owner on
// 2026-12-01 from the chrome layout mockups ("Y2K Maximalism Web Design",
// "FLWRSHRK", "Y2K PINK Shopify Theme"). The page is a Y2K computer screen:
// the name in bubble chrome inside a chrome window called "<name>.exe", a
// starburst sticker, a chrome ticker, every section a window with a chrome
// title bar named like a file ("services.txt"), the work as a folder of files,
// the policies as a warning dialog and the reviews as a chat. The name is in
// polished silver chrome, and the left bubble and the sticker are a fixed
// lilac (owner, 2026-12-01: they took the provider's accent at first, then
// the name was lilac chrome, and the owner wanted it metallic silver).

import React, { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, Text, TouchableOpacity, View, type LayoutChangeEvent } from "react-native";
import Svg, { Circle, Defs, Polygon, RadialGradient, Stop } from "react-native-svg";
import type { PageSectionKey } from "../../../constants/pageStyles";
import { blend } from "../../../constants/providerThemes";
import { ChromeSheen, ChromeText } from "./ChromeText";
import { CHROME_LILAC, CHROME_LILAC_DEEP } from "./ChromeHero";
import { artistNameParts } from "./ArtistHero";
import { tr } from "../../../i18n";
import { letterName, type NameCase } from "../../../constants/nameCase";
import { useHeroNameCase } from "./heroNameCase";
import { pickedChromeBox, pickedFamily, pickedMeasure } from "./pickedFace";

/** The mockup's chrome bar (`.chromebar`), top to foot. */
export const OS_CHROME: [string, string, string, string, string, string] = ["#FFFFFF", "#D6DCE2", "#8C95A0", "#4A525B", "#B9C0C8", "#F4F6F8"];
/** The window's dark frame, its silver ring and the ink on the chrome. */
export const OS_FRAME = "#2B2F36";
const OS_RING = "#C9CFD6";
export const OS_INK = "#1B1E22";

/** Each section's window, named like a file on the desktop. */
export const DESKTOP_WINDOW_TITLES: Record<PageSectionKey, string> = {
  about: "about_me.txt",
  policies: "before you book",
  services: "services.txt",
  reviews: "reviews ♡",
  hours: "opening_hours.txt",
  contact: "contact.exe",
  info: "more_info.txt",
  portfolio: "my_work",
  specialities: "specialities.txt",
  policyPages: "policies.pdf",
  keyInfo: "key_info.txt",
  faq: "faq.txt",
  aftercare: "aftercare.txt",
  custom: "notes.txt",
  disclaimer: "disclaimer.txt",
};

/** The window's name: the provider's own section name as typed (lowercase), or the file name. */
export function desktopWindowTitle(section: PageSectionKey, own?: string | null): string {
  return own?.trim() ? own.trim().toLowerCase() : DESKTOP_WINDOW_TITLES[section];
}

/** The top window's name: the first word of the business name as a program. */
export function desktopProgramName(name: string): string {
  const lead = artistNameParts(name).lead.toLowerCase().replace(/[^a-z0-9]/g, "");
  return `${lead || "hello"}.exe`;
}

/** The three bubbles in a title bar: lilac, blue and grey glass. */
export const OS_BUBBLES: readonly [string, string, string] = [CHROME_LILAC, "#9FD3FF", "#C9CFD6"];

const TICKER_HEIGHT = 34;

const BUBBLE_DEEP = (colour: string) => blend(colour, "#000000", 0.55);

/** A window's chrome title bar: three glass bubbles and its name. With a
 *  `label` the bar is the section's header and screen readers hear that
 *  plain title ("Services"), not the file name; without one it's decoration. */
export function OsBar({ title, label }: { title: string; label?: string | undefined }) {
  const bubbles = OS_BUBBLES;
  return (
    <View
      style={styles.bar}
      {...(label
        ? { accessible: true, accessibilityRole: "header" as const, accessibilityLabel: label }
        : { accessible: false, importantForAccessibility: "no-hide-descendants" as const })}
    >
      <ChromeSheen radius={0} colours={OS_CHROME} />
      {/* In a view of its own: on the web an svg would sit under the chrome, which is placed absolutely. */}
      <View style={styles.bubbles}>
      <Svg width={46} height={13} accessible={false}>
        <Defs>
          {bubbles.map((colour, i) => (
            <RadialGradient key={i} id={`osb${i}`} cx="35%" cy="30%" r="70%">
              <Stop offset="0" stopColor="#FFFFFF" />
              <Stop offset="0.4" stopColor={colour} />
              <Stop offset="1" stopColor={BUBBLE_DEEP(colour)} />
            </RadialGradient>
          ))}
        </Defs>
        {bubbles.map((_, i) => (
          <Circle key={i} cx={6.5 + i * 16} cy={6.5} r={5.5} fill={`url(#osb${i})`} stroke={OS_FRAME} strokeWidth={1} />
        ))}
      </Svg>
      </View>
      <Text style={styles.barTitle} numberOfLines={1}>{title}</Text>
    </View>
  );
}

/**
 * A window: a silver ring, a dark frame, a chrome title bar, then its content
 * on the card colour.
 */
export function OsWindow({
  title,
  card,
  children,
  padded = true,
  label,
}: {
  title: string;
  card: string;
  children: React.ReactNode;
  padded?: boolean;
  /** The section's plain title, for screen readers (see OsBar). */
  label?: string | undefined;
}) {
  return (
    <View style={styles.ring}>
      <View style={[styles.frame, { backgroundColor: card }]}>
        <OsBar title={title} label={label} />
        <View style={padded ? styles.inner : null}>{children}</View>
      </View>
    </View>
  );
}

/** The starburst sticker's points, in a 100 box (the mockup's clip-path). */
const BURST = "50,0 61,18 82,10 80,32 100,40 85,56 96,76 74,78 68,100 50,86 32,100 26,78 4,76 15,56 0,40 20,32 18,10 39,18";

export function StarburstSticker({ colour, label, size = 78 }: { colour: string; label: string; size?: number }) {
  return (
    <View style={[styles.sticker, { width: size, height: size }]} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={size} height={size} viewBox="0 0 100 100" style={StyleSheet.absoluteFill}>
        <Polygon points={BURST} fill={colour} />
      </Svg>
      <Text style={styles.stickerText}>{label}</Text>
    </View>
  );
}

/** A chrome ticker that scrolls its words along, or sits still when the phone asks for less motion. */
export function OsTicker({ words }: { words: string }) {
  const [segment, setSegment] = useState(0);
  const [still, setStill] = useState(false);
  const shift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled().then(reduce => { if (live) setStill(reduce); }).catch(() => {});
    return () => { live = false; };
  }, []);
  useEffect(() => {
    if (segment <= 0 || still) return;
    shift.setValue(0);
    const loop = Animated.loop(
      Animated.timing(shift, { toValue: -segment, duration: segment * 28, easing: Easing.linear, useNativeDriver: Platform.OS !== "web" }),
    );
    loop.start();
    return () => loop.stop();
  }, [segment, still, shift]);
  const line = ` ★ ${words}`;
  return (
    <View style={styles.ticker} accessible accessibilityLabel={words}>
      <ChromeSheen radius={0} colours={OS_CHROME} />
      <Animated.View style={[styles.tickerRow, { transform: [{ translateX: shift }] }]} importantForAccessibility="no-hide-descendants">
        <Text style={styles.tickerText} onLayout={(e: LayoutChangeEvent) => setSegment(Math.round(e.nativeEvent.layout.width))}>{line.repeat(2)}</Text>
        <Text style={styles.tickerText}>{line.repeat(2)}</Text>
      </Animated.View>
    </View>
  );
}

export function DesktopHero({
  pickedFont = null,
  name,
  kicker,
  location,
  heroIsDark,
  renderLogo,
  details,
  tick,
  onBookNow,
}: {
  /** The Business Name Font, over this top's own lettering once picked (pickedFace). */
  pickedFont?: string | null;
  name: string;
  kicker: string;
  location: string;
  heroIsDark: boolean;
  renderLogo: (size: number) => React.ReactNode;
  details: React.ReactNode;
  tick: React.ReactNode;
  onBookNow?: (() => void) | undefined;
}) {
  const nameCase = useHeroNameCase();
  const place = location.trim();
  const line = [kicker, place].filter(Boolean).join(" · ").toUpperCase();
  const windowCard = heroIsDark ? "#14111C" : "#FFFFFF";
  const windowInk = heroIsDark ? "#F2ECFA" : "#1F1A2B";
  const tickerWords = [name, kicker, place].filter(Boolean).join(" ★ ").toUpperCase();
  return (
    <View style={styles.wrap}>
      <OsWindow title={desktopProgramName(name)} card={windowCard} padded={false}>
        <View style={styles.top}>
          <View style={styles.logo}>{renderLogo(40)}</View>
          <ChromeText
            // The whole name, on two lines when it's long (owner, 2026-12-01:
            // a big first word over the rest in small caps read as two names).
            text={letterName(name.trim(), "lower", nameCase)}
            accessibilityLabel={name}
            dropCap
            maxLines={2}
            fontFamily={pickedFamily(pickedFont, "LilitaOne-Regular")}
            // A picked font is fitted from its own widths.
            measure={pickedMeasure(pickedFont)}
            // A picked font whose letters reach higher or lower gets a box they fit.
            {...pickedChromeBox(pickedFont, { lineRatio: 1.3, descent: 0.3 })}
            // Owner, 2026-12-01: smaller than the page's width allows.
            fontSize={60}
            advance={0.5}
            // Polished silver, rimmed in the window's dark ink so it reads on a white window.
            metal="silver"
            outline={OS_INK}
            puff={1}
            depth={3}
            glints={[[0.22, 0.22, 24], [0.84, 0.74, 14]]}
          />
          <View style={styles.lineRow}>
            {line ? <Text style={[styles.line, { color: windowInk }]} numberOfLines={2}>{line}</Text> : null}
            {tick}
          </View>
          <View style={styles.details}>{details}</View>
        </View>
        <View style={styles.stickerSpot}>
          <StarburstSticker colour={CHROME_LILAC_DEEP} label={"HELLO!"} size={64} />
        </View>
      </OsWindow>
      <View style={styles.tickerWrap}>
        <OsTicker words={tickerWords} />
      </View>
      {onBookNow ? (
        <TouchableOpacity style={styles.book} onPress={onBookNow} activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={tr("maintenance.countdown.bookNow")}>
          <ChromeSheen radius={999} colours={OS_CHROME} />
          <Text style={styles.bookText}>book now ✦</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: "100%", paddingHorizontal: 16, paddingTop: 4, marginBottom: 22 },
  ring: {
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: OS_RING,
    shadowColor: "#281450",
    shadowOpacity: 0.25,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 12 },
    elevation: 6,
  },
  frame: { borderRadius: 12, borderWidth: 2, borderColor: OS_FRAME, overflow: "hidden" },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderBottomWidth: 2,
    borderBottomColor: OS_FRAME,
    overflow: "hidden",
  },
  bubbles: { width: 46, height: 13 },
  barTitle: { flex: 1, fontFamily: "Montserrat-ExtraBold", fontSize: 11, letterSpacing: 0.7, color: OS_INK },
  inner: { padding: 14 },
  top: { alignItems: "stretch", paddingHorizontal: 12, paddingTop: 12, paddingBottom: 16 },
  logo: { alignSelf: "flex-start", width: 40, height: 40, marginBottom: 2 },
  lineRow: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, marginTop: 2, paddingHorizontal: 8 },
  line: { fontFamily: "Montserrat-ExtraBold", fontSize: 11, lineHeight: 16, letterSpacing: 2.6, textAlign: "center", flexShrink: 1 },
  details: { alignItems: "center", alignSelf: "stretch", marginTop: 14 },
  // In the top corner, level with the logo, clear of the whole name now it runs the full width.
  stickerSpot: { position: "absolute", right: 8, top: 6, transform: [{ rotate: "14deg" }] },
  sticker: { alignItems: "center", justifyContent: "center" },
  stickerText: { fontFamily: "Montserrat-ExtraBold", fontSize: 11, lineHeight: 13, color: "#FFFFFF", textAlign: "center" },
  tickerWrap: { marginTop: 16, marginHorizontal: -16, borderTopWidth: 2, borderBottomWidth: 2, borderColor: OS_FRAME },
  // The words run on one line however long: the row is far wider than the screen.
  ticker: { overflow: "hidden", height: TICKER_HEIGHT },
  tickerRow: { position: "absolute", left: 0, top: (TICKER_HEIGHT - 18) / 2, width: 4000, flexDirection: "row" },
  tickerText: { flexShrink: 0, fontFamily: "Montserrat-ExtraBold", fontSize: 13, lineHeight: 18, letterSpacing: 1.8, color: OS_INK },
  book: {
    marginTop: 16,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: "center",
    borderWidth: 2,
    borderColor: OS_FRAME,
    overflow: "hidden",
    shadowColor: "#281450",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 8 },
  },
  bookText: { fontFamily: "LilitaOne-Regular", fontSize: 22, lineHeight: 28, letterSpacing: 1.2, color: OS_INK },
});
