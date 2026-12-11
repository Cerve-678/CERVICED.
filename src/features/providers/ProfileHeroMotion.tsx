// src/features/providers/ProfileHeroMotion.tsx
// The moving background a provider picks in Branding & Style: something that
// keeps moving gently behind the top of their profile, over the hero finish,
// while the name, buttons and services stay still. Drawn by
// ProfileHeroBackdrop, so every screen that shows the profile top gets it.
//
// Every loop runs on the UI thread (Reanimated), so it doesn't slow the page
// down, and it stops with the app in the background. With Reduce Motion on it
// draws one still frame instead.
import React, { useEffect, useId, useState } from 'react';
import { StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Defs, G, Path, RadialGradient, Rect, Stop } from 'react-native-svg';
import type { HeroMotion } from '../../constants/providerThemes';
import { CARTOONS } from './ProfileHeroCartoons';

const TAU = Math.PI * 2;

/** The motions were drawn on a 220-wide hero (the options page); everything
 *  scales from there. */
const DRAWN_WIDTH = 220;

/** How tall the part that shows as the hero is, against its width: the same
 *  share ProfileHeroBackdrop lays its finishes over. */
const HERO_HEIGHT_PER_WIDTH = 1.25;

/** Pseudo-random numbers from a seed, so the bubbles and stars land in the
 *  same places on every render and every phone. Exported for the test. */
export function seededRandoms(count: number, seed: number): number[] {
  let state = (seed * 16807) % 2147483647 || 1;
  return Array.from({ length: count }, () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  });
}

function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}

/** A 0→1 clock that loops for as long as the motion shows. Still at 0 with
 *  Reduce Motion on. */
function useLoop(duration: number, still: boolean, backAndForth = false): SharedValue<number> {
  const progress = useSharedValue(0);
  useEffect(() => {
    if (still) {
      progress.value = 0;
      return;
    }
    progress.value = 0;
    progress.value = withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1, backAndForth);
    return () => cancelAnimation(progress);
  }, [duration, still, backAndForth, progress]);
  return progress;
}

/** A soft round glow, solid in the middle and fading at the edge. */
function SoftDisc({ size, color, opacity, core = 0.6 }: { size: number; color: string; opacity: number; core?: number }) {
  const id = `disc${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <Svg width={size} height={size}>
      <Defs>
        <RadialGradient id={id} cx="50%" cy="50%" r="50%" fx="50%" fy="50%">
          <Stop offset="0" stopColor={color} stopOpacity={opacity} />
          <Stop offset={String(core)} stopColor={color} stopOpacity={opacity * 0.85} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Rect x="0" y="0" width="100%" height="100%" fill={`url(#${id})`} />
    </Svg>
  );
}

// ── Lava ─────────────────────────────────────────────────────────────────────

function LavaBlob({ size, left, top, color, opacity, duration, ampX, ampY, still }: {
  size: number; left: number; top: number; color: string; opacity: number; duration: number; ampX: number; ampY: number; still: boolean;
}) {
  const clock = useLoop(duration, still);
  const moving = useAnimatedStyle(() => {
    const a = TAU * clock.value;
    return {
      transform: [
        { translateX: ampX * Math.sin(a) },
        { translateY: ampY * Math.sin(a + 1.3) },
        { rotate: `${Math.sin(a) * 40}deg` },
        { scaleX: 1 + 0.16 * Math.sin(a * 2) },
        { scaleY: 1 - 0.14 * Math.sin(a * 2 + 0.8) },
      ],
    };
  });
  return (
    <Animated.View style={[styles.abs, { left, top, width: size, height: size }, moving]}>
      <SoftDisc size={size} color={color} opacity={opacity} />
    </Animated.View>
  );
}

function Lava({ width, hero, second, light, still }: Drawn) {
  return (
    <>
      <LavaBlob size={width * 0.75} left={-width * 0.15} top={-hero * 0.08} color={second} opacity={0.9} duration={26000} ampX={width * 0.18} ampY={hero * 0.2} still={still} />
      <LavaBlob size={width * 0.65} left={width * 0.55} top={hero * 0.35} color={light} opacity={0.85} duration={34000} ampX={-width * 0.16} ampY={-hero * 0.18} still={still} />
    </>
  );
}

// ── Bokeh ────────────────────────────────────────────────────────────────────

function BokehLight({ size, left, top, color, duration, phase, travel, still }: {
  size: number; left: number; top: number; color: string; duration: number; phase: number; travel: number; still: boolean;
}) {
  const clock = useLoop(duration, still);
  const moving = useAnimatedStyle(() => {
    const t = (clock.value + phase) % 1;
    const swell = 0.5 - 0.5 * Math.cos(TAU * t);
    return {
      opacity: 0.25 + 0.5 * swell,
      transform: [{ translateX: travel * 0.64 * swell }, { translateY: -travel * swell }, { scale: 0.9 + 0.25 * swell }],
    };
  });
  return (
    <Animated.View style={[styles.abs, { left, top, width: size, height: size }, moving]}>
      <SoftDisc size={size} color={color} opacity={0.75} core={0.72} />
    </Animated.View>
  );
}

function Bokeh({ width, hero, second, light, still }: Drawn) {
  const k = width / DRAWN_WIDTH;
  const r = seededRandoms(45, 7);
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => (
        <BokehLight
          key={i}
          size={(18 + r[i * 5]! * 46) * k}
          left={r[i * 5 + 1]! * width - width * 0.05}
          top={r[i * 5 + 2]! * hero * 0.75}
          color={i % 2 ? light : second}
          duration={7000 + r[i * 5 + 3]! * 5000}
          phase={r[i * 5 + 4]!}
          travel={22 * k}
          still={still}
        />
      ))}
    </>
  );
}

// ── Bubbles ──────────────────────────────────────────────────────────────────

function Bubble({ size, left, hero, color, duration, phase, sway, still }: {
  size: number; left: number; hero: number; color: string; duration: number; phase: number; sway: number; still: boolean;
}) {
  const clock = useLoop(duration, still);
  const moving = useAnimatedStyle(() => {
    const t = (clock.value + phase) % 1;
    const opacity = t < 0.1 ? (t / 0.1) * 0.9 : t > 0.9 ? ((1 - t) / 0.1) * 0.6 : 0.9 - ((t - 0.1) / 0.8) * 0.3;
    return {
      opacity,
      transform: [{ translateX: sway * Math.sin(TAU * t) }, { translateY: -t * hero * 1.15 }],
    };
  });
  return (
    <Animated.View
      style={[
        styles.abs,
        {
          left,
          top: hero * 0.95,
          width: size,
          height: size,
          borderRadius: size / 2,
          borderWidth: 1.2,
          borderColor: rgba(color, 0.9),
          backgroundColor: rgba(color, 0.12),
        },
        moving,
      ]}
    />
  );
}

function Bubbles({ width, hero, light, still }: Drawn) {
  const k = width / DRAWN_WIDTH;
  const r = seededRandoms(36, 11);
  return (
    <>
      {Array.from({ length: 9 }, (_, i) => (
        <Bubble
          key={i}
          size={(6 + r[i * 4]! * 16) * k}
          left={r[i * 4 + 1]! * width * 0.92}
          hero={hero}
          color={light}
          duration={7000 + r[i * 4 + 2]! * 6000}
          phase={r[i * 4 + 3]!}
          sway={8 * k}
          still={still}
        />
      ))}
    </>
  );
}

// ── Butterfly ────────────────────────────────────────────────────────────────

/** The butterfly's flight: two curves, drawn on a 220 × 232 hero (the
 *  options page). In from the bottom left, past the name, to rest beside the
 *  logo on the right (on the options page it rested where the profile's
 *  bigger logo covers it), then off the top right. */
const FLIGHT: readonly (readonly [number, number])[][] = [
  [[-30, 250], [30, 170], [120, 140], [178, 80]],
  [[178, 80], [236, 20], [240, -10], [260, -40]],
];
const FLIGHT_DRAWN_HEIGHT = 232;

/** Where the butterfly is along its flight, 0 → 1, for a time 0 → 1: it
 *  flies in, rests a moment near the name, then flies off. Exported for the
 *  test. */
export function flightProgress(u: number): number {
  'worklet';
  const ease = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);
  if (u < 0.45) return ease(u / 0.45) * 0.5;
  if (u < 0.55) return 0.5;
  return 0.5 + ease((u - 0.55) / 0.45) * 0.5;
}

function Butterfly({ width, hero, light, still }: Drawn) {
  const k = width / DRAWN_WIDTH;
  const sx = width / DRAWN_WIDTH;
  const sy = (hero * 0.9) / FLIGHT_DRAWN_HEIGHT;
  const w = 34 * k;
  const h = 26 * k;
  const flight = useLoop(9000, still);
  const flap = useLoop(320, still, true);

  const flying = useAnimatedStyle(() => {
    const u = flight.value;
    const s = flightProgress(u);
    const seg = s < 0.5 ? 0 : 1;
    const q = seg === 0 ? s * 2 : (s - 0.5) * 2;
    const [p0, p1, p2, p3] = FLIGHT[seg]!;
    const m = 1 - q;
    const x = m * m * m * p0![0] + 3 * m * m * q * p1![0] + 3 * m * q * q * p2![0] + q * q * q * p3![0];
    const y = m * m * m * p0![1] + 3 * m * m * q * p1![1] + 3 * m * q * q * p2![1] + q * q * q * p3![1];
    const dx = 3 * m * m * (p1![0] - p0![0]) + 6 * m * q * (p2![0] - p1![0]) + 3 * q * q * (p3![0] - p2![0]);
    const dy = 3 * m * m * (p1![1] - p0![1]) + 6 * m * q * (p2![1] - p1![1]) + 3 * q * q * (p3![1] - p2![1]);
    const heading = (Math.atan2(dy * sy, dx * sx) * 180) / Math.PI + 90;
    const opacity = still ? 0 : u < 0.08 ? u / 0.08 : u > 0.92 ? (1 - u) / 0.08 : 1;
    return {
      opacity,
      transform: [{ translateX: x * sx - w / 2 }, { translateY: y * sy - h / 2 }, { rotate: `${heading}deg` }],
    };
  });
  const flapping = useAnimatedStyle(() => ({ transform: [{ scaleX: 1 - 0.75 * flap.value }] }));

  return (
    <Animated.View style={[styles.abs, { left: 0, top: 0, width: w, height: h }, flying]}>
      <Animated.View style={flapping}>
        <Svg width={w} height={h} viewBox="0 0 34 26">
          <G fill={rgba(light, 0.55)} stroke={light} strokeWidth={1.2}>
            <Path d="M17 13 C 9 0, 0 4, 3 12 C 0 20, 10 24, 17 14 Z" />
            <Path d="M17 13 C 25 0, 34 4, 31 12 C 34 20, 24 24, 17 14 Z" />
          </G>
          <Path d="M17 6 V20" stroke={light} strokeWidth={1.4} strokeLinecap="round" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}

// ── Sparkle ──────────────────────────────────────────────────────────────────

function Star({ size, left, top, color, phase, still }: {
  size: number; left: number; top: number; color: string; phase: number; still: boolean;
}) {
  const clock = useLoop(3600, still);
  const twinkle = useAnimatedStyle(() => {
    const t = (clock.value + phase) % 1;
    const on = 0.5 - 0.5 * Math.cos(TAU * t);
    return { opacity: on, transform: [{ scale: on }, { rotate: `${45 * on}deg` }] };
  });
  return (
    <Animated.View style={[styles.abs, { left, top, width: size, height: size }, twinkle]}>
      <Svg width={size} height={size} viewBox="0 0 14 14">
        <Path d="M7 0 C7.8 5 9 6.2 14 7 C9 7.8 7.8 9 7 14 C6.2 9 5 7.8 0 7 C5 6.2 6.2 5 7 0Z" fill={color} />
      </Svg>
    </Animated.View>
  );
}

function Sparkle({ width, hero, light, still }: Drawn) {
  const k = width / DRAWN_WIDTH;
  const r = seededRandoms(30, 23);
  return (
    <>
      {Array.from({ length: 10 }, (_, i) => (
        <Star
          key={i}
          size={14 * k}
          left={r[i * 3]! * width * 0.92}
          top={r[i * 3 + 1]! * hero * 0.8}
          color={light}
          phase={r[i * 3 + 2]!}
          still={still}
        />
      ))}
    </>
  );
}

// ── Flowing finish ───────────────────────────────────────────────────────────

function Flow({ width, height, hero, from, second, still }: Drawn) {
  const clock = useLoop(20000, still);
  const flowing = useAnimatedStyle(() => {
    const drift = 0.5 - 0.5 * Math.cos(TAU * clock.value);
    return { transform: [{ translateX: -width * 1.2 * drift }, { translateY: -hero * 1.2 * drift }] };
  });
  return (
    <Animated.View style={[styles.abs, { left: 0, top: 0, width: width * 2.2, height: height + hero * 1.2 }, flowing]}>
      <LinearGradient colors={[from, second, from, second]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
    </Animated.View>
  );
}

// ── The layer ────────────────────────────────────────────────────────────────

interface Drawn {
  width: number;
  height: number;
  /** The height that shows as the hero. */
  hero: number;
  /** Where the content sheet starts; the cartoons on the edge stand on it. */
  ground: number;
  from: string;
  second: string;
  light: string;
  still: boolean;
}

const MOTIONS: Record<Exclude<HeroMotion, 'none'>, (props: Drawn) => React.ReactElement> = {
  lava: Lava,
  bokeh: Bokeh,
  bubbles: Bubbles,
  butterfly: Butterfly,
  sparkle: Sparkle,
  flow: Flow,
  ...CARTOONS,
};

export default function ProfileHeroMotion({ motion, from, second, light, ground, cartoonsLeft, inkOn }: {
  motion: HeroMotion;
  /** The colour the motion is actually drawn over, where that isn't the
   *  hero's first colour (a page with no content area draws its own). The
   *  cartoons take their outline and their notes and Zs from it, so a white
   *  Z doesn't land on a cream page. */
  inkOn?: string | undefined;
  /** Where the cartoons' stage starts, across; left out, the whole width.
   *  The rest of the moving backgrounds always fill it. */
  cartoonsLeft?: number | undefined;
  /** How far down the content sheet starts, when the screen has measured it.
   *  Left out, a guess from the width. */
  ground?: number | undefined;
  /** The hero's first colour. */
  from: string;
  /** The second colour the newer finishes draw with (finishSecondColour). */
  second: string;
  /** Their light (finishLight). */
  light: string;
}) {
  const still = useReducedMotion();
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size?.width || height !== size?.height) setSize({ width, height });
  };
  if (motion === 'none') return null;
  const Draw = MOTIONS[motion];
  // The part that shows as the hero: down to the sheet when the screen has
  // measured it, otherwise the same guess from the width as the finishes.
  const hero = size ? Math.min(size.height, ground !== undefined && ground > 0 ? ground : size.width * HERO_HEIGHT_PER_WIDTH) : 0;
  const edge = hero;
  // A cartoon on a stage to the right of a card's words: drawn to that
  // stage's width. It isn't clipped there, so the Bird and the Snail come out
  // from behind the words rather than appearing at a hard edge.
  const left = cartoonsLeft !== undefined && motion in CARTOONS && size ? Math.min(Math.max(cartoonsLeft, 0), size.width * 0.6) : 0;
  return (
    <View style={[StyleSheet.absoluteFill, styles.clip]} pointerEvents="none" onLayout={onLayout}>
      {size ? (
        <View style={[styles.abs, { left, top: 0, width: size.width - left, height: size.height }]}>
          <Draw width={size.width - left} height={size.height} hero={hero} ground={edge} from={motion in CARTOONS && inkOn ? inkOn : from} second={second} light={light} still={still} />
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  clip: { overflow: 'hidden' },
});
