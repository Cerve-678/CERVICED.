// Branding → Layout → Page Intro: what plays over a provider's page the first
// time a client opens it in a visit (owner's picks 2026-12-09: Name window,
// Marquee, Flip-through; 2026-12-10: Open from the line and Soft focus;
// mockups .claude/mockups/profile-intros.html and provider-page-openings.html).
//
// Each one covers the whole screen and then clears away, so it works the same
// over every page style. A tap anywhere skips it. usePageIntro decides whether
// it plays; this file only draws it.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Image } from 'expo-image';
import Animated, {
  Easing,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, Mask, Rect, Text as SvgText } from 'react-native-svg';
import { accentOnSheet, blend, isDarkColor } from '../../../../constants/providerThemes';
import { introLines, type PageIntro } from '../../../../constants/pageMotion';
import { tr } from '../../../../i18n/translate';
import { withScriptRoom } from '../../heroes/scriptRoom';

export type PlayingIntro = Exclude<PageIntro, 'none'>;

/** holding: covering the page while Flip-through's photos load. */
export type IntroStatus = 'holding' | 'playing' | 'cancelled';

export interface PageIntroColours {
  /** The top of their page: the first colour of their gradient. */
  hero: string;
  /** Their content area's colour, which Open from the line's screen is made of. */
  sheet: string;
  /** Name window's screen, which their name is cut out of: see nameWindowScreen. */
  nameWindow: string;
  /** Their accent: Open from the line's line and name. */
  accent: string;
}

interface PageIntroOverlayProps {
  intro: PlayingIntro;
  status: IntroStatus;
  name: string;
  fontFamily: string;
  colours: PageIntroColours;
  /** Flip-through's photos, already loaded. */
  photos: readonly string[];
  /** Where the middle of their top sits on screen, for the word and the photos. */
  focusY: number;
  /** The intro has started to clear: the page underneath can settle in. */
  onClearing: () => void;
  /** The intro has gone. */
  onDone: () => void;
}

/** Deal times for Flip-through, faster and faster, like flicking through prints. */
const DEAL_AT = [0, 300, 520, 700, 840, 950, 1040];
const DEAL_FOR = 380;
const GROW_AFTER = 460;
const GROW_FOR = 850;

/** When each intro starts to clear and when it has gone, in ms. */
export function introTiming(intro: PlayingIntro, photoCount: number): { clearAt: number; doneAt: number } {
  switch (intro) {
    case 'softFocus':
      return { clearAt: 0, doneAt: SOFT_FOCUS_FOR };
    case 'nameWindow':
      return { clearAt: NAME_RUSH_AT + NAME_RUSH_FOR - NAME_FADE_FOR, doneAt: NAME_RUSH_AT + NAME_RUSH_FOR };
    case 'marquee':
      return { clearAt: 1350, doneAt: 2200 };
    case 'openFromLine':
      return { clearAt: LINE_PART_AT + 100, doneAt: LINE_PART_AT + LINE_PART_FOR };
    case 'flipThrough': {
      const grow = DEAL_AT[Math.max(0, Math.min(photoCount, DEAL_AT.length) - 1)]! + GROW_AFTER;
      return { clearAt: grow + GROW_FOR, doneAt: grow + GROW_FOR + 400 };
    }
  }
}

const SKIP_FADE = 200;
const CANCEL_FADE = 250;

export function PageIntroOverlay({
  intro, status, name, fontFamily, colours, photos, focusY, onClearing, onDone,
}: PageIntroOverlayProps) {
  const { width, height } = useWindowDimensions();
  const cover = useSharedValue(1);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const cleared = useRef(false);
  const finished = useRef(false);
  const [skipped, setSkipped] = useState(false);

  const clear = useCallback(() => {
    if (cleared.current) return;
    cleared.current = true;
    onClearing();
  }, [onClearing]);
  const done = useCallback(() => {
    if (finished.current) return;
    finished.current = true;
    onDone();
  }, [onDone]);

  // Fade the whole cover out now: a tap, or Flip-through giving up on its photos.
  const fadeOut = useCallback((ms: number) => {
    timers.current.forEach(clearTimeout);
    cover.value = withTiming(0, { duration: ms });
    clear();
    timers.current = [setTimeout(done, ms)];
  }, [clear, cover, done]);

  useEffect(() => {
    if (status === 'cancelled') fadeOut(CANCEL_FADE);
  }, [fadeOut, status]);

  useEffect(() => {
    if (status !== 'playing') return;
    const { clearAt, doneAt } = introTiming(intro, photos.length);
    timers.current.push(
      setTimeout(() => {
        clear();
        // Marquee and Open from the line clear by moving themselves away; the others fade.
        if (intro !== 'marquee' && intro !== 'openFromLine') cover.value = withTiming(0, { duration: doneAt - clearAt, easing: Easing.in(Easing.quad) });
      }, clearAt),
      setTimeout(done, doneAt),
    );
  }, [clear, cover, done, intro, photos.length, status]);

  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const coverStyle = useAnimatedStyle(() => ({ opacity: cover.value }));
  // Name window and Marquee let the page show through; Flip-through deals onto their colour.
  const solid = intro === 'flipThrough';
  const playing = status === 'playing' || (status === 'cancelled' && !solid);

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.cover, solid && { backgroundColor: colours.hero }, coverStyle]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={() => {
          if (skipped) return;
          setSkipped(true);
          fadeOut(SKIP_FADE);
        }}
        accessibilityLabel={tr('providerProfile.ui.skipIntroA11y')}
      >
        {playing && intro === 'nameWindow' ? (
          <NameWindow lines={introLines(name)} fontFamily={fontFamily} screen={colours.nameWindow} focusY={focusY} width={width} height={height} />
        ) : null}
        {playing && intro === 'marquee' ? (
          <Marquee name={name} fontFamily={fontFamily} hero={colours.hero} width={width} height={height} />
        ) : null}
        {playing && intro === 'softFocus' ? (
          <SoftFocus sheet={colours.sheet} />
        ) : null}
        {playing && intro === 'openFromLine' ? (
          <OpenFromLine name={name} sheet={colours.sheet} accent={colours.accent} width={width} height={height} />
        ) : null}
        {status === 'playing' && intro === 'flipThrough' ? (
          <FlipThrough photos={photos} focusY={focusY} width={width} height={height} />
        ) : null}
      </Pressable>
    </Animated.View>
  );
}

// ── Name window ──────────────────────────────────────────────────────────────
// The screen is their content area's colour (their ink on a page with no
// content area: nameWindowScreen) with their whole name cut out of
// it, on up to three lines, so their page shows through the letters (the page
// is there under it from the first frame, drifting back: usePageIntro). It
// eases forward, holds so the name can be read, then rushes at the client
// while the screen dissolves onto the page. Slowed 2026-12-10 (owner: too
// quick), closer to the mockup's hold before the rush.

const NAME_GROW_FOR = 1000;
/** The rush starts here, after the name has held still for a moment. */
const NAME_RUSH_AT = 1600;
const NAME_RUSH_FOR = 900;
/** The screen dissolves over the end of the rush. */
const NAME_FADE_FOR = 400;

/** Roughly how wide a letter is, as a share of the font size. On the wide
 *  side, so a broad face still keeps the name inside the screen. */
const LETTER_WIDTH = 0.62;
const LINE_HEIGHT = 1.08;

function NameWindow({ lines, fontFamily, screen, focusY, width, height }: {
  lines: readonly string[]; fontFamily: string; screen: string; focusY: number; width: number; height: number;
}) {
  const scale = useSharedValue(0.84);
  useEffect(() => {
    scale.value = withSequence(
      withTiming(1, { duration: NAME_GROW_FOR, easing: Easing.out(Easing.quad) }),
      withDelay(NAME_RUSH_AT - NAME_GROW_FOR, withTiming(17, { duration: NAME_RUSH_FOR, easing: Easing.in(Easing.exp) })),
    );
  }, [scale]);
  const zoom = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  // Three screens wide and tall, centred on the word, so the cover still
  // fills the screen while it's drawn smaller than it.
  const w = width * 3;
  const h = height * 3;
  const longest = Math.max(1, ...lines.map(line => line.length));
  const fontSize = Math.min(
    (width * 0.86) / (longest * LETTER_WIDTH),
    (height * 0.5) / (Math.max(lines.length, 1) * LINE_HEIGHT),
    width * 0.42,
  );
  const lineGap = fontSize * LINE_HEIGHT;
  return (
    <Animated.View style={[{ position: 'absolute', left: -width, top: focusY - h / 2, width: w, height: h }, zoom]} pointerEvents="none">
      <Svg width={w} height={h}>
        <Defs>
          <Mask id="pageIntroWindow" maskUnits="userSpaceOnUse" x={0} y={0} width={w} height={h}>
            <Rect x={0} y={0} width={w} height={h} fill="#FFFFFF" />
            {lines.map((line, i) => (
              <SvgText
                key={i}
                x={w / 2}
                y={h / 2 + (i - (lines.length - 1) / 2) * lineGap + fontSize * 0.35}
                textAnchor="middle"
                fontSize={fontSize}
                fontFamily={fontFamily}
                fill="#000000"
              >
                {line}
              </SvgText>
            ))}
          </Mask>
        </Defs>
        <Rect x={0} y={0} width={w} height={h} fill={screen} mask="url(#pageIntroWindow)" />
      </Svg>
    </Animated.View>
  );
}

// ── Marquee ──────────────────────────────────────────────────────────────────
// Their name runs across their colour in four slanted ribbons going opposite
// ways, then the cover lifts away from the bottom up, leaving the page.

const MARQUEE_ROWS = [0, 1, 2, 3];

function Marquee({ name, fontFamily, hero, width, height }: {
  name: string; fontFamily: string; hero: string; width: number; height: number;
}) {
  const drift = useSharedValue(0);
  const lift = useSharedValue(height);
  useEffect(() => {
    drift.value = withTiming(1, { duration: 2200, easing: Easing.linear });
    lift.value = withDelay(1350, withTiming(0, { duration: 850, easing: Easing.inOut(Easing.exp) }));
  }, [drift, lift]);
  const coverStyle = useAnimatedStyle(() => ({ height: lift.value }));
  const ink = isDarkColor(hero) ? blend(hero, '#FFFFFF', 0.55) : blend(hero, '#000000', 0.4);
  const text = Array.from({ length: 6 }, () => `${name} · `).join('');
  const fontSize = Math.round(width * 0.13);
  return (
    <Animated.View style={[styles.marquee, { backgroundColor: hero }, coverStyle]} pointerEvents="none">
      {MARQUEE_ROWS.map(row => (
        <MarqueeRow key={row} row={row} text={text} fontFamily={fontFamily} fontSize={fontSize} ink={ink} drift={drift} width={width} height={height} />
      ))}
    </Animated.View>
  );
}

function MarqueeRow({ row, text, fontFamily, fontSize, ink, drift, width, height }: {
  row: number; text: string; fontFamily: string; fontSize: number; ink: string;
  drift: SharedValue<number>; width: number; height: number;
}) {
  const travel = width * 1.1;
  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: row % 2 ? -travel * (1 - drift.value) : -travel * drift.value },
      { rotate: '-12deg' },
    ],
  }));
  return (
    <Animated.View style={[styles.marqueeRow, { top: height * 0.06 + row * height * 0.24, left: -1.5 * width, width: 4 * width }, style]}>
      {/* withScriptRoom: a script's loops and tops stand out of a 1.15 line, and a phone cuts them off. */}
      <Text numberOfLines={1} ellipsizeMode="clip" style={withScriptRoom({ fontFamily, fontSize, lineHeight: fontSize * 1.15, color: ink, opacity: row % 2 ? 0.5 : 1 })}>
        {text}
      </Text>
    </Animated.View>
  );
}

// ── Soft focus ───────────────────────────────────────────────────────────────
// The page comes softly into place: it fades in through their content colour
// and settles from a little larger (usePageIntro does the settle). It had a
// native blur over the page too, until the owner saw it garble the page on a
// phone (2026-12-10): iOS draws a blur view wrongly while anything around it
// is fading, and the page is fading the whole time. No blur now.

// Owner, 2026-12-11: "too fast, I can't see it". It ran 1.2s on an ease-out,
// so the wash was nearly gone in the first quarter second. Now 2.4s, eased in
// and out so the change is spread across it, the wash lifting over most of it.
export const SOFT_FOCUS_FOR = 2400;
/** The share of Soft focus over which the wash of their content colour lifts. */
export const SOFT_FOCUS_WASH_UNTIL = 0.75;

function SoftFocus({ sheet }: { sheet: string }) {
  const focus = useSharedValue(0);
  useEffect(() => {
    focus.value = withTiming(1, { duration: SOFT_FOCUS_FOR, easing: Easing.inOut(Easing.quad) });
  }, [focus]);
  const washStyle = useAnimatedStyle(() => ({ opacity: interpolate(focus.value, [0, SOFT_FOCUS_WASH_UNTIL], [1, 0], 'clamp') }));
  return <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: sheet }, washStyle]} pointerEvents="none" />;
}

// ── Open from the line ───────────────────────────────────────────────────────
// A fine line in their accent draws across the middle of their content
// colour, and their name spreads out above it in spaced capitals, letters
// gathering in. Then the screen parts along the line, the top half up and the
// bottom half down, and the page is behind it.

const LINE_DRAW_AT = 100;
const LINE_DRAW_FOR = 800;
const LINE_NAME_AT = 450;
const LINE_NAME_FOR = 900;
const LINE_PART_AT = 1350;
const LINE_PART_FOR = 950;
/** Letters on one line of the name before it breaks onto another. */
const LINE_NAME_LETTERS = 18;
/** The name's letter spacing, as a share of its size: wide, then gathered. */
const LINE_SPACING_FROM = 0.9;
const LINE_SPACING_TO = 0.35;

function OpenFromLine({ name, sheet, accent, width, height }: {
  name: string; sheet: string; accent: string; width: number; height: number;
}) {
  const draw = useSharedValue(0);
  const gather = useSharedValue(0);
  const part = useSharedValue(0);
  useEffect(() => {
    draw.value = withDelay(LINE_DRAW_AT, withTiming(1, { duration: LINE_DRAW_FOR, easing: Easing.inOut(Easing.exp) }));
    gather.value = withDelay(LINE_NAME_AT, withTiming(1, { duration: LINE_NAME_FOR, easing: Easing.out(Easing.exp) }));
    part.value = withDelay(LINE_PART_AT, withTiming(1, { duration: LINE_PART_FOR, easing: Easing.inOut(Easing.exp) }));
  }, [draw, gather, part]);

  const ink = accentOnSheet(accent, sheet, 3);
  const half = height / 2;
  // Every word, on up to three even lines, never cut short.
  const lines = introLines(name.toUpperCase(), LINE_NAME_LETTERS);
  const longest = Math.max(1, ...lines.map(line => line.length));
  // A spaced capital takes about a font size once the letters have gathered.
  const fontSize = Math.min(width * 0.046, (width * 0.84) / (longest * (0.7 + LINE_SPACING_TO)));

  const topStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -part.value * half }] }));
  const bottomStyle = useAnimatedStyle(() => ({ transform: [{ translateY: part.value * half }] }));
  const lineStyle = useAnimatedStyle(() => ({
    opacity: interpolate(part.value, [0, 0.3], [1, 0], 'clamp'),
    transform: [{ scaleX: draw.value }],
  }));
  const nameStyle = useAnimatedStyle(() => ({
    opacity: gather.value,
    letterSpacing: fontSize * interpolate(gather.value, [0, 1], [LINE_SPACING_FROM, LINE_SPACING_TO]),
  }));

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {/* A pixel taller than half, so no seam of the page shows where the halves meet before they part. */}
      <Animated.View style={[styles.lineHalf, { top: 0, height: half + 1, backgroundColor: sheet }, topStyle]}>
        {/* Each line is three screens wide, so while the letters start spread
            out they run off both edges evenly instead of wrapping. */}
        <View style={[styles.lineNameBlock, { bottom: height * 0.035, left: -width, right: -width }]}>
          {lines.map((line, i) => (
            <Animated.Text
              key={i}
              numberOfLines={1}
              ellipsizeMode="clip"
              style={[styles.lineName, { color: ink, fontSize, lineHeight: fontSize * 1.6 }, nameStyle]}
            >
              {line}
            </Animated.Text>
          ))}
        </View>
      </Animated.View>
      <Animated.View style={[styles.lineHalf, { top: half, height: height - half, backgroundColor: sheet }, bottomStyle]} />
      <Animated.View style={[styles.line, { top: half - 0.75, left: width * 0.1, right: width * 0.1, backgroundColor: ink }, lineStyle]} />
    </View>
  );
}

// ── Flip-through ─────────────────────────────────────────────────────────────
// Their photos are dealt onto their colour faster and faster, each a little
// tilted. The last one grows to fill the screen, then the cover fades onto
// the page.

const TILT_FROM = [-24, 18, -14, 20, -16, 12, -6];
const TILT_TO = [-8, 6, -3, 7, -5, 3, 0];

function FlipThrough({ photos, focusY, width, height }: {
  photos: readonly string[]; focusY: number; width: number; height: number;
}) {
  const cardW = width * 0.56;
  const cardH = cardW * 1.33;
  const card = { left: (width - cardW) / 2, top: Math.max(60, focusY - cardH / 2), width: cardW, height: cardH };
  const last = photos.length - 1;
  const growAt = DEAL_AT[last]! + GROW_AFTER;
  return (
    <View style={StyleSheet.absoluteFill} pointerEvents="none">
      {photos.map((uri, i) => (
        <DealtPhoto
          key={`${i}-${uri}`}
          uri={uri}
          dealAt={DEAL_AT[i]!}
          tiltFrom={i === last ? -6 : TILT_FROM[i]!}
          tiltTo={i === last ? 0 : TILT_TO[i]!}
          isLast={i === last}
          growAt={growAt}
          card={card}
          screen={{ width, height }}
        />
      ))}
    </View>
  );
}

function DealtPhoto({ uri, dealAt, tiltFrom, tiltTo, isLast, growAt, card, screen }: {
  uri: string; dealAt: number; tiltFrom: number; tiltTo: number; isLast: boolean; growAt: number;
  card: { left: number; top: number; width: number; height: number };
  screen: { width: number; height: number };
}) {
  const dealt = useSharedValue(0);
  const grow = useSharedValue(0);
  const fade = useSharedValue(1);
  useEffect(() => {
    dealt.value = withDelay(dealAt, withTiming(1, { duration: DEAL_FOR, easing: Easing.out(Easing.cubic) }));
    if (isLast) grow.value = withDelay(growAt, withTiming(1, { duration: GROW_FOR, easing: Easing.inOut(Easing.exp) }));
    else fade.value = withDelay(growAt + 150, withTiming(0, { duration: 300 }));
  }, [dealAt, dealt, fade, grow, growAt, isLast]);
  const style = useAnimatedStyle(() => ({
    left: interpolate(grow.value, [0, 1], [card.left, 0]),
    top: interpolate(grow.value, [0, 1], [card.top, 0]),
    width: interpolate(grow.value, [0, 1], [card.width, screen.width]),
    height: interpolate(grow.value, [0, 1], [card.height, screen.height]),
    borderRadius: interpolate(grow.value, [0, 1], [14, 0]),
    opacity: fade.value,
    transform: [
      { translateY: (1 - dealt.value) * screen.height },
      { rotate: `${interpolate(dealt.value, [0, 1], [tiltFrom, tiltTo]) * (1 - grow.value)}deg` },
    ],
  }));
  return (
    <Animated.View style={[styles.photo, style]}>
      <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  cover: { zIndex: 50, elevation: 50 },
  marquee: { position: 'absolute', left: 0, right: 0, top: 0, overflow: 'hidden' },
  marqueeRow: { position: 'absolute' },
  photo: { position: 'absolute', overflow: 'hidden' },
  lineHalf: { position: 'absolute', left: 0, right: 0 },
  lineNameBlock: { position: 'absolute' },
  lineName: { textAlign: 'center', fontFamily: 'Manrope-Bold' },
  line: { position: 'absolute', height: 1.5 },
});
