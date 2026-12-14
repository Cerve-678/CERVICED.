// src/features/providers/heroes/BlushHero.tsx
//
// The Blush page style, after mercicosmetixs.square.site, one of the pages
// the owner sent on 2026-12-14 (round three, mockup
// .claude/handoffs/acuity-round3/AcuityRound3.html, "Blush"; reference
// 7.png). A plain page (barePage). The top (hero 'blushSlides'): a soft block
// of their colour with their name as a wordmark, and a slideshow they swipe
// through: "WELCOME" huge in heavy white capitals over what they do, then
// their name and area, then each of their photos, with arrows and dots.
// Titles (heading 'blushCaps') are heavy capitals in their colour with a
// white glow. Policies (policies 'blushPaper'): the ones with money in them
// in rounded boxes two across, filled and outlined in turn, and the rest on
// cards of watercolour paper with torn edges, three across. Services
// (serviceLayout 'blushBoxes') carry the same pattern on, two across, filled
// and outlined like a chequerboard, with a pill to book (button 'blushPill').

import React, { useMemo, useRef, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  type LayoutChangeEvent,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
} from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { Ionicons } from "@expo/vector-icons";
import { HeroPhoto } from "../HeroPhoto";
import { PAGE_SECTION_TITLES, type PageSectionKey } from "../../../constants/pageStyles";
import { blend, contrastRatio, isDarkColor, withAlpha } from "../../../constants/providerThemes";
import { letterName } from "../../../constants/nameCase";
import { tr, useTranslation } from "../../../i18n";
import { useHeroNameCase } from "./heroNameCase";

const HEX = /^#[0-9a-f]{6}$/i;

function toHsl(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h / 6, s, l];
}

function fromHsl(h: number, s: number, l: number): string {
  const channel = (n: number) => {
    const k = (n + h * 12) % 12;
    const a = s * Math.min(l, 1 - l);
    const v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
    return Math.round(v * 255).toString(16).padStart(2, "0");
  };
  return `#${channel(0)}${channel(8)}${channel(4)}`.toUpperCase();
}

/** Their colour at another lightness, its hue and strength kept, so a pink
 *  deepens into a stronger pink rather than greying towards brown. */
function atLightness(hex: string, l: number): string {
  const [h, s] = toHsl(hex);
  return fromHsl(h, s, Math.max(0, Math.min(1, l)));
}

/** Their colour moved lighter or darker, a step at a time, until `ok`. */
function stepUntil(hex: string, direction: 1 | -1, ok: (colour: string) => boolean): string {
  let l = toHsl(hex)[2];
  let colour = hex;
  for (let step = 0; step < 40 && !ok(colour); step++) {
    l += direction * 0.02;
    colour = atLightness(hex, l);
  }
  return colour;
}

/** Blush's colours, worked from their colour and the page:
 *  `card` fills the boxes and the paper (white reads on it), `block` is the
 *  softer top, `title` the titles' colour on the page, `onCard` the ink on a
 *  filled box. */
export function blushColours(accent: string, page: string): { block: string; card: string; onCard: string; title: string; glow: string } {
  // On a bare page the accent reaching here was darkened towards black to
  // read on the page (accentOnSheet), which greys a pink into mauve. Blush
  // gives the colour its strength back in its own hue; greys stay grey.
  const given = HEX.test(accent) ? accent.toUpperCase() : "#E99AD6";
  const [hue, strength, lightness] = toHsl(given);
  const base = strength > 0.08 ? fromHsl(hue, Math.min(0.72, Math.max(strength, strength * 2.2)), lightness) : given;
  const ground = HEX.test(page) ? page : "#F6F4F5";
  const dark = isDarkColor(ground);
  // The card: their colour, deepened in its own hue until white reads on it.
  const card = stepUntil(base, -1, colour => contrastRatio(colour, "#FFFFFF") >= 3);
  const onCard = contrastRatio(card, "#FFFFFF") >= 3 ? "#FFFFFF" : "#1F1A1C";
  // The block: a soft tint of it, as pale as it can go while the big white
  // WELCOME still reads (on a dark page, a deep shade of it).
  const cardL = toHsl(card)[2];
  const block = dark
    ? blend(card, ground, 0.5)
    : stepUntil(atLightness(card, cardL + (1 - cardL) * 0.62), -1, colour => contrastRatio(colour, "#FFFFFF") >= 1.5);
  // The titles: their colour as it reads on the page, lighter on a dark one.
  const title = dark
    ? stepUntil(atLightness(card, cardL + (1 - cardL) * 0.45), 1, colour => contrastRatio(colour, ground) >= 3)
    : stepUntil(card, -1, colour => contrastRatio(colour, ground) >= 3);
  const glow = dark ? withAlpha(title, 0.45) : "rgba(255,255,255,0.95)";
  return { block, card, onCard, title, glow };
}

/** Filled or outlined, in turn like a chequerboard two across: filled first. */
export function blushFilled(index: number): boolean {
  return (Math.floor(index / 2) + (index % 2)) % 2 === 0;
}

/** A service box's surface: filled in their colour, or outlined in it on the page. */
export function blushServiceSurface(accent: string, page: string, index: number): { backgroundColor: string; borderWidth: number; borderColor: string } {
  const { card } = blushColours(accent, page);
  return blushFilled(index)
    ? { backgroundColor: card, borderWidth: 0, borderColor: card }
    : { backgroundColor: HEX.test(page) ? page : "transparent", borderWidth: 3, borderColor: card };
}

/** What's written in a service box, and its Book pill, filled or outlined. */
export function blushServiceInk(accent: string, page: string, index: number): { text: string; sub: string; pill: string; pillInk: string } {
  const { card, onCard, title } = blushColours(accent, page);
  return blushFilled(index)
    ? { text: onCard, sub: withAlpha(onCard, 0.85), pill: onCard, pillInk: card }
    : { text: title, sub: title, pill: card, pillInk: onCard };
}

/** True for a policy whose words carry money (a deposit, a late fee), which
 *  goes in a rounded box rather than on the paper. */
export function blushHasMoney(texts: readonly string[]): boolean {
  return texts.some(text => /£\s?\d|\d\s?%/.test(text));
}

/** What they do, as the line under WELCOME ("LASHES & BROWS"). */
export function blushTagline(kicker: string): string {
  const parts = kicker.split("·").map(part => part.trim()).filter(Boolean);
  if (parts.length === 0) return "";
  return (parts.length === 1 ? parts[0]! : `${parts.slice(0, -1).join(", ")} & ${parts[parts.length - 1]}`).toUpperCase();
}

/** The name as a wordmark: the first word big, the rest small and spaced under it. */
export function blushWordmark(name: string): { big: string; small: string } {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return { big: words[0] ?? "", small: words.slice(1).join(" ") };
}

export function BlushHero({
  name,
  kicker,
  location,
  accent,
  page,
  photoUris,
  onOpenPhoto,
  tick,
  details,
}: {
  name: string;
  kicker: string;
  location: string;
  accent: string;
  /** The page colour, which the block is worked against. */
  page: string;
  photoUris: readonly string[];
  onOpenPhoto?: ((index: number) => void) | undefined;
  tick: React.ReactNode;
  details: React.ReactNode;
}) {
  useTranslation();
  const nameCase = useHeroNameCase();
  const colours = useMemo(() => blushColours(accent, page), [accent, page]);
  const mark = blushWordmark(letterName(name, "upper", nameCase));
  const tagline = blushTagline(kicker);
  const [width, setWidth] = useState(0);
  const [at, setAt] = useState(0);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const slideCount = 2 + photoUris.length;
  const onLayout = (e: LayoutChangeEvent) => setWidth(Math.round(e.nativeEvent.layout.width));
  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (width > 0) setAt(Math.round(e.nativeEvent.contentOffset.x / width));
  };
  const go = (to: number) => {
    const next = Math.max(0, Math.min(slideCount - 1, to));
    scroller.current?.scrollTo({ x: next * width, animated: true });
    setAt(next);
  };
  const slide = { width: width || 1 };
  return (
    <View style={styles.wrap}>
      <View style={[styles.block, { backgroundColor: colours.block }]}>
        <View style={styles.mark} accessible accessibilityRole="header" accessibilityLabel={name}>
          <View style={styles.markRow}>
            <Text style={[styles.markBig, { color: "#FFFFFF" }]} numberOfLines={1}>{mark.big}</Text>
            {tick}
          </View>
          {mark.small ? <Text style={[styles.markSmall, { color: "#FFFFFF" }]} numberOfLines={1}>{mark.small}</Text> : null}
        </View>
        <View style={styles.stageRow}>
        <View style={styles.arrowSlot}>
          {at > 0 ? (
            <TouchableOpacity onPress={() => go(at - 1)} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr("common.back")}>
              <Ionicons name="chevron-back" size={22} color="#FFFFFF" style={styles.arrowShadow} />
            </TouchableOpacity>
          ) : null}
        </View>
        <View style={styles.stage} onLayout={onLayout}>
          <ScrollView
            ref={scroller}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            onMomentumScrollEnd={onScroll}
            onScroll={onScroll}
            scrollEventThrottle={64}
          >
            <View style={[styles.slide, slide]}>
              <Text style={[styles.welcome, { textShadowColor: withAlpha(colours.card, 0.35) }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5}>
                {tr("discover.page.blushWelcome").toUpperCase()}
              </Text>
              {tagline ? <Text style={[styles.tagline, { color: colours.card }]} numberOfLines={2}>{tagline}</Text> : null}
              <Text style={styles.swipe}>{tr("discover.page.blushSwipe").toUpperCase()}</Text>
            </View>
            <View style={[styles.slide, slide]}>
              <Text style={[styles.name, { textShadowColor: withAlpha(colours.card, 0.35) }]} numberOfLines={3} adjustsFontSizeToFit minimumFontScale={0.5}>
                {letterName(name, "upper", nameCase)}
              </Text>
              {location ? <Text style={[styles.tagline, { color: colours.card }]} numberOfLines={1}>{location.toUpperCase()}</Text> : null}
            </View>
            {photoUris.map((uri, index) => (
              <View key={`${index}-${uri}`} style={[styles.slide, slide]}>
                <TouchableOpacity
                  activeOpacity={0.95}
                  disabled={!onOpenPhoto}
                  onPress={onOpenPhoto ? () => onOpenPhoto(index) : undefined}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={tr("discover.page.featuredWork", { name })}
                  style={[styles.photo, { backgroundColor: withAlpha("#FFFFFF", 0.3) }]}
                >
                  <HeroPhoto uri={uri} />
                </TouchableOpacity>
                <Text style={styles.swipe}>{tr("discover.page.blushMyWork").toUpperCase()}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
        <View style={styles.arrowSlot}>
          {at < slideCount - 1 ? (
            <TouchableOpacity onPress={() => go(at + 1)} hitSlop={10} accessibilityRole="button" accessibilityLabel={tr("discover.page.blushSwipe")}>
              <Ionicons name="chevron-forward" size={22} color="#FFFFFF" style={styles.arrowShadow} />
            </TouchableOpacity>
          ) : null}
        </View>
        </View>
        <View style={styles.dots}>
          {Array.from({ length: slideCount }, (_, index) => (
            <View key={index} style={[styles.dot, { opacity: index === at ? 1 : 0.45 }]} />
          ))}
        </View>
      </View>
      {details ? <View style={styles.details}>{details}</View> : null}
    </View>
  );
}

/** Blush's words for a few titles, as the page it's after has them. */
const BLUSH_TITLES: Partial<Record<PageSectionKey, string>> = {
  policies: "Booking",
};

/** A title in heavy capitals in their colour, with a soft white glow. */
export function BlushTitle({
  section,
  custom,
  title,
  colour,
  glow,
  size = 26,
}: {
  section: PageSectionKey;
  custom: string | null;
  /** The plain title, which screen readers hear. */
  title: string;
  colour: string;
  glow: string;
  size?: number;
}) {
  const words = (custom ?? BLUSH_TITLES[section] ?? PAGE_SECTION_TITLES[section]).toUpperCase();
  return (
    <View accessible accessibilityRole="header" accessibilityLabel={title} style={styles.titleWrap}>
      <Text
        style={[styles.title, { fontSize: size, lineHeight: Math.round(size * 1.2), color: colour, textShadowColor: glow }]}
        numberOfLines={2}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {words}
      </Text>
    </View>
  );
}

/** A card of watercolour paper in their colour: torn edges all round and a
 *  little white speckle in the wash, drawn the same every time. */
export function BlushPaper({ colour, children }: { colour: string; children: React.ReactNode }) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (Math.round(width) !== size.w || Math.round(height) !== size.h) setSize({ w: Math.round(width), h: Math.round(height) });
  };
  const paper = useMemo(() => tornPaper(size.w, size.h), [size.w, size.h]);
  return (
    <View style={styles.paper} onLayout={onLayout}>
      {size.w > 0 ? (
        <View style={StyleSheet.absoluteFill} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Svg width={size.w} height={size.h}>
            <Path d={paper.outer} fill={colour} opacity={0.82} />
            <Path d={paper.inner} fill={colour} />
            {paper.specks.map(speck => (
              <Circle key={`${speck.x}-${speck.y}`} cx={speck.x} cy={speck.y} r={speck.r} fill="#FFFFFF" opacity={speck.o} />
            ))}
          </Svg>
        </View>
      ) : null}
      {children}
    </View>
  );
}

/** The paper's torn outline (a lighter wash just past it) and its speckle. */
export function tornPaper(w: number, h: number): { outer: string; inner: string; specks: { x: number; y: number; r: number; o: number }[] } {
  let seed = 11;
  const next = () => (seed = (seed * 9301 + 49297) % 233280) / 233280;
  const edge = (inset: number, rough: number): string => {
    const points: string[] = [];
    const step = 6;
    for (let x = inset; x <= w - inset; x += step) points.push(`${x.toFixed(1)},${(inset + next() * rough).toFixed(1)}`);
    for (let y = inset; y <= h - inset; y += step) points.push(`${(w - inset - next() * rough).toFixed(1)},${y.toFixed(1)}`);
    for (let x = w - inset; x >= inset; x -= step) points.push(`${x.toFixed(1)},${(h - inset - next() * rough).toFixed(1)}`);
    for (let y = h - inset; y >= inset; y -= step) points.push(`${(inset + next() * rough).toFixed(1)},${y.toFixed(1)}`);
    return `M${points.join("L")}Z`;
  };
  const outer = w > 0 ? edge(0, 4) : "";
  const inner = w > 0 ? edge(3, 4) : "";
  const specks = w > 0 ? Array.from({ length: Math.round((w * h) / 900) }, () => ({
    x: Math.round(6 + next() * (w - 12)),
    y: Math.round(6 + next() * (h - 12)),
    r: Number((0.4 + next() * 1.2).toFixed(1)),
    o: Number((0.08 + next() * 0.22).toFixed(2)),
  })) : [];
  return { outer, inner, specks };
}

const styles = StyleSheet.create({
  wrap: { alignSelf: "stretch", paddingBottom: 14 },
  block: { alignSelf: "stretch", paddingTop: 22, paddingBottom: 18, alignItems: "center" },
  mark: { alignItems: "center" },
  markRow: { flexDirection: "row", alignItems: "center" },
  markBig: { fontFamily: "Archivo-ExtraBold", fontSize: 24, lineHeight: 30, letterSpacing: -0.8 },
  markSmall: { fontFamily: "Montserrat-Medium", fontSize: 8, lineHeight: 11, letterSpacing: 4, paddingLeft: 4 },
  stageRow: { alignSelf: "stretch", flexDirection: "row", alignItems: "center", marginTop: 16, paddingHorizontal: 6 },
  stage: { flex: 1, height: 170 },
  arrowSlot: { width: 28, alignItems: "center" },
  arrowShadow: { textShadowColor: "rgba(0,0,0,0.12)", textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 4 },
  slide: { height: 170, alignItems: "center", justifyContent: "center", paddingHorizontal: 4 },
  welcome: { fontFamily: "Archivo-ExtraBold", fontSize: 58, lineHeight: 64, letterSpacing: -3, color: "#FFFFFF", textAlign: "center", textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 12 },
  name: { fontFamily: "Archivo-ExtraBold", fontSize: 44, lineHeight: 48, letterSpacing: -2, color: "#FFFFFF", textAlign: "center", textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 12 },
  tagline: { marginTop: 8, fontFamily: "PlayfairDisplay_700Bold", fontSize: 17, lineHeight: 22, textAlign: "center" },
  swipe: { marginTop: 8, fontFamily: "BodoniModa-Regular", fontSize: 11, lineHeight: 14, letterSpacing: 0.6, color: "#FFFFFF", textAlign: "center" },
  photo: { width: 130, height: 130, borderRadius: 12, overflow: "hidden" },
  dots: { flexDirection: "row", gap: 9, marginTop: 10 },
  dot: { width: 7, height: 7, borderRadius: 4, backgroundColor: "#FFFFFF" },
  details: { marginTop: 14, alignItems: "center" },
  titleWrap: { alignSelf: "stretch", paddingBottom: 10 },
  title: { fontFamily: "Archivo-ExtraBold", letterSpacing: -1.2, textAlign: "center", textShadowOffset: { width: 0, height: 0 }, textShadowRadius: 6 },
  paper: { flex: 1, minHeight: 132, paddingVertical: 18, paddingHorizontal: 9, alignItems: "center", justifyContent: "center", gap: 6 },
});
