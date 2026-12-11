// src/features/providers/ProfileHeroCartoons.tsx
// The cartoon moving backgrounds (owner's picks, 2026-12-07, from
// .claude/mockups/hero-cartoons.html): little characters that live in the top
// of a provider's page and do something, then do it again. Drawn by
// ProfileHeroMotion, like the other moving backgrounds.
//
// They move the way hand animation does: they squash when they land, stretch
// when they jump, look round before they go, and settle with a wobble. Each
// character is drawn on the options page's 220-wide hero and scaled from
// there. The ones that live on the edge of the page (Polish, Powder Puff,
// Sleepy Cat, Bird, Snail) stand on `ground`, the top of the content sheet.
//
// Every loop runs on the UI thread (Reanimated). With Reduce Motion on, each
// one draws a single still frame of itself at rest.
import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  cancelAnimation,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import Svg, { Circle, Ellipse, Path, Rect } from 'react-native-svg';
import { isDarkColor } from '../../constants/providerThemes';

/** The width the characters were drawn on (the options page's hero). */
const DRAWN_WIDTH = 220;
/** Where the content sheet started on the options page: the line the
 *  characters on the edge stand on. */
const DRAWN_GROUND = 232;

/** The characters' own colours. Their outline takes a dark shade of the
 *  provider's colour, so they belong to the page. */
const C = {
  cream: '#FFF7F0',
  rose: '#E07A8C',
  blush: '#F7B9C3',
  gold: '#E9C46A',
  bee: '#F5CF55',
  cat: '#F2D3B5',
  bird: '#B98B6E',
  birdWing: '#9C6F55',
  snail: '#EBD6C2',
} as const;

export interface CartoonProps {
  width: number;
  /** The height that shows as the hero. */
  hero: number;
  /** Where the content sheet starts: the characters on the edge stand here. */
  ground: number;
  /** The hero's first colour. */
  from: string;
  still: boolean;
}

function darken(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const ch = (shift: number) => Math.round(((n >> shift) & 255) * (1 - amount));
  return `#${[16, 8, 0].map(s => ch(s).toString(16).padStart(2, '0')).join('')}`;
}

// ── Timing ───────────────────────────────────────────────────────────────────

/** Easing for the stretch of time that starts at a stop. */
export const EASE = { linear: 0, inOut: 1, out: 2, in: 3 } as const;

/** One value over a loop: [time 0→1, value, easing to the next stop]. */
export type Stops = readonly (readonly number[])[];

/** The value of `stops` at time `t` (0 → 1). Exported for the test. */
export function track(t: number, stops: Stops): number {
  'worklet';
  const first = stops[0]!;
  if (t <= first[0]!) return first[1]!;
  for (let i = 0; i < stops.length - 1; i++) {
    const a = stops[i]!;
    const b = stops[i + 1]!;
    if (t <= b[0]!) {
      const span = b[0]! - a[0]!;
      let u = span > 0 ? (t - a[0]!) / span : 1;
      const ease = a[2] ?? 0;
      if (ease === 1) u = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      else if (ease === 2) u = 1 - Math.pow(1 - u, 3);
      else if (ease === 3) u = u * u * u;
      return a[1]! + (b[1]! - a[1]!) * u;
    }
  }
  return stops[stops.length - 1]![1]!;
}

/** A pose at a moment in the loop, in percent. Left out: x and opacity carry
 *  on from the pose before; y, turn and squash go back to rest. */
export interface Beat { at: number; x?: number; y?: number; r?: number; sx?: number; sy?: number; s?: number; o?: number; e?: number }
export interface Channels { x: Stops; y: Stops; r: Stops; sx: Stops; sy: Stops; o: Stops }

/** Splits a list of poses into one track per value. Exported for the test. */
export function channels(beats: readonly Beat[]): Channels {
  const out = { x: [] as number[][], y: [] as number[][], r: [] as number[][], sx: [] as number[][], sy: [] as number[][], o: [] as number[][] };
  let x = 0;
  let o = 1;
  for (const b of beats) {
    x = b.x ?? x;
    o = b.o ?? o;
    const at = b.at / 100;
    const e = b.e ?? EASE.linear;
    out.x.push([at, x, e]);
    out.y.push([at, b.y ?? 0, e]);
    out.r.push([at, b.r ?? 0, e]);
    out.sx.push([at, b.sx ?? b.s ?? 1, e]);
    out.sy.push([at, b.sy ?? b.s ?? 1, e]);
    out.o.push([at, o, e]);
  }
  return out;
}

/** A hop from x0 to x1: crouch, stretch up, land squashed, settle. */
function hop(beats: Beat[], at: number, length: number, x0: number, x1: number, height = 15): void {
  beats.push(
    { at, x: x0, sx: 1.1, sy: 0.88, e: EASE.out },
    { at: at + length * 0.42, x: (x0 + x1) / 2, y: -height, sx: 0.92, sy: 1.1, e: EASE.in },
    { at: at + length * 0.82, x: x1, sx: 1.13, sy: 0.86, e: EASE.out },
    { at: at + length, x: x1 },
  );
}

/** A blink: eyes shut briefly a little after halfway through the loop. */
const BLINK: Stops = [[0, 1], [0.55, 1], [0.57, 0.1], [0.59, 1], [1, 1]];

/** A 0 → 1 clock that loops for as long as the character shows. With Reduce
 *  Motion on it holds at `rest`. */
function useClock(duration: number, still: boolean, rest = 0, backAndForth = false): SharedValue<number> {
  const t = useSharedValue(rest);
  useEffect(() => {
    if (still) {
      t.value = rest;
      return;
    }
    t.value = 0;
    t.value = withRepeat(withTiming(1, { duration, easing: Easing.linear }), -1, backAndForth);
    return () => cancelAnimation(t);
  }, [duration, still, rest, backAndForth, t]);
  return t;
}

function usePose(clock: SharedValue<number>, ch: Channels, k: number, phase = 0) {
  return useAnimatedStyle(() => {
    const t = (clock.value + phase) % 1;
    return {
      opacity: track(t, ch.o),
      transform: [
        { translateX: track(t, ch.x) * k },
        { translateY: track(t, ch.y) * k },
        { rotate: `${track(t, ch.r)}deg` },
        { scaleX: track(t, ch.sx) },
        { scaleY: track(t, ch.sy) },
      ],
    };
  });
}

function useTurn(clock: SharedValue<number>, stops: Stops) {
  return useAnimatedStyle(() => ({ transform: [{ rotate: `${track(clock.value, stops)}deg` }] }));
}

function useBlink(clock: SharedValue<number>, phase = 0) {
  return useAnimatedStyle(() => ({ transform: [{ scaleY: track((clock.value + phase) % 1, BLINK) }] }));
}

// ── Drawing ──────────────────────────────────────────────────────────────────

/** A patch of the options page, in its coordinates. */
interface Box { vx: number; vy: number; vw: number; vh: number }

/** Where the profile's row of buttons (Stay updated, Instagram and the like)
 *  sits just above the sheet on Classic and most styles, across the options
 *  page's 220 width. The characters on the edge stay outside it, either side,
 *  or they stood behind a button (owner, 2026-12-07). */
export const BUTTON_ROW = { left: 55, right: 166 } as const;

/** Puts a patch on the page: its bottom edge lines up with `ground` the way
 *  the options page's lined up with its sheet; `shift` moves it sideways.
 *  `scale` draws it smaller
 *  about the point `anchor` (an x on the ground), so a character can shrink
 *  where it stands; the parts inside are then drawn at `k * scale`. */
function Grounded({ box, k, ground, scale = 1, anchor = 0, shift = 0, children }: {
  box: Box; k: number; ground: number; scale?: number; anchor?: number; shift?: number; children: React.ReactNode;
}) {
  const ks = k * scale;
  return (
    <View style={[styles.abs, { left: (anchor + (box.vx - anchor) * scale + shift) * k, top: ground - (DRAWN_GROUND - box.vy) * ks, width: box.vw * ks, height: box.vh * ks }]}>
      {children}
    </View>
  );
}

/** One moving part of a character: drawn in the patch's coordinates, turning
 *  and squashing about `pivot`. Parts nest, so the eyes move with the head. */
function Part({ box, k, pivot, style, art, children }: {
  box: Box;
  k: number;
  pivot: readonly [number, number];
  style?: React.ComponentProps<typeof Animated.View>['style'];
  art?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <Animated.View style={[StyleSheet.absoluteFill, { transformOrigin: [(pivot[0] - box.vx) * k, (pivot[1] - box.vy) * k, 0] }, style]}>
      {art ? (
        <Svg width={box.vw * k} height={box.vh * k} viewBox={`${box.vx} ${box.vy} ${box.vw} ${box.vh}`}>
          {art}
        </Svg>
      ) : null}
      {children}
    </Animated.View>
  );
}

const heartPath = (x: number, y: number, s = 1) =>
  `M${x} ${y + 4 * s} C ${x - 9 * s} ${y - 2 * s}, ${x - 5 * s} ${y - 9 * s}, ${x} ${y - 4 * s} C ${x + 5 * s} ${y - 9 * s}, ${x + 9 * s} ${y - 2 * s}, ${x} ${y + 4 * s} Z`;

function Eyes({ a, b, y, ink, rx = 1.9, ry = 2.6 }: { a: number; b: number; y: number; ink: string; rx?: number; ry?: number }) {
  return (
    <>
      <Ellipse cx={a} cy={y} rx={rx} ry={ry} fill={ink} />
      <Ellipse cx={b} cy={y} rx={rx} ry={ry} fill={ink} />
    </>
  );
}

// ── Polish ───────────────────────────────────────────────────────────────────

const POLISH_BOX: Box = { vx: 150, vy: 158, vw: 46, vh: 78 };
const POLISH_WALK = (() => {
  const b: Beat[] = [{ at: 0, x: 80 }];
  // It stops at x 10, just right of the buttons (its body starts at 158).
  hop(b, 2, 6, 80, 57); hop(b, 8, 6, 57, 33); hop(b, 14, 6, 33, 10);
  b.push({ at: 24, x: 10, e: EASE.inOut }, { at: 30, r: -10, e: EASE.inOut }, { at: 36, r: 8, e: EASE.inOut }, { at: 42 }, { at: 62 });
  hop(b, 66, 6, 10, 33); hop(b, 72, 6, 33, 57); hop(b, 78, 6, 57, 80);
  b.push({ at: 100, x: 80 });
  return channels(b);
})();
const POLISH_HEART = channels([
  { at: 0, o: 0, s: 0.2 }, { at: 43, o: 0, s: 0.2 }, { at: 47, y: -12, o: 1, s: 1.2 }, { at: 51, y: -15, s: 1 },
  { at: 60, y: -32, o: 0, s: 0.9 }, { at: 100, y: -32, o: 0, s: 0.9 },
]);

function Polish({ width, ground, from, still }: CartoonProps) {
  const k = width / DRAWN_WIDTH;
  const ink = darken(from, 0.72);
  const clock = useClock(8000, still, 0.5);
  const walk = usePose(clock, POLISH_WALK, k);
  const heart = usePose(clock, POLISH_HEART, k);
  const blink = useBlink(clock);
  const box = POLISH_BOX;
  return (
    <Grounded box={box} k={k} ground={ground}>
      <Part box={box} k={k} pivot={[172, 233]} style={walk} art={
        <>
          <Rect x={165} y={176} width={14} height={23} rx={3.5} fill={ink} />
          <Rect x={167} y={197} width={10} height={7} fill={C.cream} stroke={ink} strokeWidth={2} />
          <Rect x={158} y={202} width={28} height={31} rx={8} fill={C.rose} stroke={ink} strokeWidth={2.2} />
          <Rect x={162} y={208} width={20} height={18} rx={5} fill={C.cream} />
          <Path d="M169.5 220 Q172 222.6 174.5 220" stroke={ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
          <Path d="M168.5 179 V194" stroke="#FFFFFF" strokeOpacity={0.35} strokeWidth={2} strokeLinecap="round" />
        </>
      }>
        <Part box={box} k={k} pivot={[172, 215]} style={blink} art={<Eyes a={168} b={176} y={215} ink={ink} rx={1.7} ry={2.3} />} />
      </Part>
      <Part box={box} k={k} pivot={[172, 172]} style={heart} art={<Path d={heartPath(172, 168)} fill={C.rose} stroke={ink} strokeWidth={1.8} />} />
    </Grounded>
  );
}

// ── Powder Puff ──────────────────────────────────────────────────────────────

const PUFF_BOX: Box = { vx: 128, vy: 190, vw: 72, vh: 46 };
/** Moved right so the puff (147-181) lands clear of the buttons. */
const PUFF_SHIFT = 20;
const PUFF_BOUNCE = channels([
  { at: 0, y: -250, sx: 0.94, sy: 1.08, e: EASE.in },
  { at: 13, sx: 0.95, sy: 1.06 },
  { at: 15, sx: 1.28, sy: 0.74, e: EASE.out },
  { at: 23, y: -62, sx: 0.95, sy: 1.06, e: EASE.in },
  { at: 30, sx: 1.16, sy: 0.84, e: EASE.out },
  { at: 36, y: -22, sx: 0.97, sy: 1.03, e: EASE.in },
  { at: 41, sx: 1.07, sy: 0.93, e: EASE.out },
  { at: 45, e: EASE.inOut }, { at: 52, r: -7, e: EASE.inOut }, { at: 56, r: 6, e: EASE.inOut }, { at: 60, r: -4, e: EASE.inOut },
  { at: 64, e: EASE.out },
  { at: 72, y: 2, sx: 1.12, sy: 0.86, e: EASE.out },
  { at: 86, y: -150, sx: 0.9, sy: 1.12, e: EASE.in },
  { at: 100, y: -260, sx: 0.95, sy: 1.05 },
]);
const dust = (side: 1 | -1) => channels([
  { at: 0, x: 0, o: 0, s: 0.3 }, { at: 14, x: 0, o: 0, s: 0.3, e: EASE.out },
  { at: 15.5, x: 4 * side, o: 0.95, s: 0.8, e: EASE.out }, { at: 27, x: 18 * side, y: -7, o: 0, s: 1.7 },
  { at: 29.9, x: 0, o: 0, s: 0.3 }, { at: 31, x: 3 * side, o: 0.8, s: 0.6, e: EASE.out },
  { at: 40, x: 12 * side, y: -4, o: 0, s: 1.3 }, { at: 100, x: 12 * side, y: -4, o: 0, s: 1.3 },
]);
const DUST_LEFT = dust(-1);
const DUST_RIGHT = dust(1);

function Puff({ width, ground, from, still }: CartoonProps) {
  const k = width / DRAWN_WIDTH;
  const ink = darken(from, 0.72);
  const clock = useClock(6500, still, 0.5);
  const bounce = usePose(clock, PUFF_BOUNCE, k);
  const left = usePose(clock, DUST_LEFT, k);
  const right = usePose(clock, DUST_RIGHT, k);
  const blink = useBlink(clock, 0.15);
  const box = PUFF_BOX;
  const cloud = (x: number, d: number) => (
    <>
      <Circle cx={x} cy={228} r={5} fill={C.cream} />
      <Circle cx={x + 7 * d} cy={224} r={3.5} fill={C.cream} />
      <Circle cx={x - 5 * d} cy={222} r={3} fill={C.cream} />
    </>
  );
  return (
    <Grounded box={box} k={k} ground={ground} shift={PUFF_SHIFT}>
      <Part box={box} k={k} pivot={[140, 226]} style={left} art={cloud(142, -1)} />
      <Part box={box} k={k} pivot={[188, 226]} style={right} art={cloud(186, 1)} />
      <Part box={box} k={k} pivot={[164, 232]} style={bounce} art={
        <>
          <Circle cx={164} cy={215} r={17} fill={C.cream} stroke={ink} strokeWidth={2.2} strokeDasharray="3.2 1.4" />
          <Circle cx={164} cy={215} r={13} fill={C.cream} />
          <Path d="M150 205 Q164 199 178 205" stroke={C.rose} strokeWidth={4} fill="none" strokeLinecap="round" />
          <Ellipse cx={159.5} cy={199.5} rx={4} ry={2.8} fill={C.rose} stroke={ink} strokeWidth={1.4} />
          <Ellipse cx={168.5} cy={199.5} rx={4} ry={2.8} fill={C.rose} stroke={ink} strokeWidth={1.4} />
          <Circle cx={164} cy={200} r={2} fill={C.rose} stroke={ink} strokeWidth={1.4} />
          <Ellipse cx={155.5} cy={220.5} rx={2.6} ry={1.5} fill={C.blush} />
          <Ellipse cx={172.5} cy={220.5} rx={2.6} ry={1.5} fill={C.blush} />
          <Path d="M161.5 220 Q164 223 166.5 220" stroke={ink} strokeWidth={1.5} fill="none" strokeLinecap="round" />
        </>
      }>
        <Part box={box} k={k} pivot={[164, 215]} style={blink} art={<Eyes a={159} b={169} y={215} ink={ink} />} />
      </Part>
    </Grounded>
  );
}

// ── Sleepy Cat ───────────────────────────────────────────────────────────────

const CAT_BOX: Box = { vx: 138, vy: 180, vw: 74, vh: 58 };
const Z_BOX: Box = { vx: 110, vy: 140, vw: 50, vh: 70 };
const CAT_BREATHE: Stops = [[0, 1, EASE.inOut], [0.5, 1.07, EASE.inOut], [1, 1]];
const CAT_TAIL: Stops = [[0, 0], [0.58, 0, EASE.inOut], [0.62, -16, EASE.inOut], [0.66, 7, EASE.inOut], [0.7, -9, EASE.inOut], [0.75, 0], [1, 0]];
const CAT_EAR: Stops = [[0, 0], [0.8, 0], [0.81, -20], [0.825, 0], [0.84, -15], [0.855, 0], [1, 0]];
const ZED = channels([{ at: 0, o: 0, s: 0.5 }, { at: 15, x: -2.4, y: -6.9, o: 0.9, s: 0.61 }, { at: 100, x: -16, y: -46, o: 0, s: 1.25 }]);

/** A Z the cat breathes out: cream inside the cat's own outline, so it reads
 *  on a dark top and on a light panel alike. It was plain white or black from
 *  the hero's colour, which went faint where the cat sits on a light block
 *  (Lounge, Latte; owner, 2026-12-11). */
function Zed({ clock, phase, index, k, ink }: { clock: SharedValue<number>; phase: number; index: number; k: number; ink: string }) {
  const pose = usePose(clock, ZED, k, phase);
  const x = 142 - index * 2;
  const s = 7 + index * 1.5;
  const d = `M${x} ${200 - s} H${x + s * 0.8} L${x} 200 H${x + s * 0.8}`;
  return (
    <Part box={Z_BOX} k={k} pivot={[x + s * 0.4, 200 - s / 2]} style={pose} art={
      <>
        <Path d={d} stroke={ink} strokeWidth={3.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
        <Path d={d} stroke={C.cream} strokeWidth={1.6} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </>
    } />
  );
}

/** The cat is drawn this much smaller than on the options page (owner,
 *  2026-12-07: "a bit smaller"), lying at the right-hand end, right of the
 *  buttons. */
const CAT_SCALE = 0.7;
/** The point it shrinks about, chosen so it lies between the buttons (its
 *  head starts at 138, here 166) and the edge (its tail ends at 212, here
 *  218). */
const CAT_ANCHOR = 232;

function Cat({ width, ground, from, still }: CartoonProps) {
  const k0 = width / DRAWN_WIDTH;
  const k = k0 * CAT_SCALE;
  const ink = darken(from, 0.72);
  const breath = useClock(4000, still, 0);
  const tailClock = useClock(6000, still, 0);
  const earClock = useClock(7000, still, 0);
  const zClock = useClock(4500, still, 0.3);
  const body = useAnimatedStyle(() => ({ transform: [{ scaleY: track(breath.value, CAT_BREATHE) }] }));
  const head = useAnimatedStyle(() => {
    const lift = track(breath.value, CAT_BREATHE) - 1;
    return { transform: [{ translateY: -lift * 17 * k }, { rotate: `${-lift * 28}deg` }] };
  });
  const tail = useTurn(tailClock, CAT_TAIL);
  const ear = useTurn(earClock, CAT_EAR);
  const box = CAT_BOX;
  const tailPath = 'M192 228 Q208 224 206 208 Q205 199 197 201';
  return (
    <>
      <Grounded box={box} k={k0} ground={ground} scale={CAT_SCALE} anchor={CAT_ANCHOR}>
        <Part box={box} k={k} pivot={[192, 228]} style={tail} art={
          <>
            <Path d={tailPath} fill="none" stroke={ink} strokeWidth={8} strokeLinecap="round" />
            <Path d={tailPath} fill="none" stroke={C.cat} strokeWidth={4} strokeLinecap="round" />
          </>
        } />
        <Part box={box} k={k} pivot={[176, 241]} style={body} art={
          <>
            <Ellipse cx={176} cy={227} rx={26} ry={14} fill={C.cat} stroke={ink} strokeWidth={2.2} />
            <Path d="M181 214 q3 5 0 10 M189 216 q3 4 0 8 M173 214 q3 5 0 9" stroke={ink} strokeOpacity={0.55} strokeWidth={1.8} fill="none" strokeLinecap="round" />
          </>
        } />
        <Part box={box} k={k} pivot={[164, 231]} art={<Ellipse cx={164} cy={231} rx={6} ry={3.5} fill={C.cream} stroke={ink} strokeWidth={1.8} />} />
        <Part box={box} k={k} pivot={[154, 230]} style={head} art={
          <Path d="M144.5 213 L143 198 L153 206.5 Z" fill={C.cat} stroke={ink} strokeWidth={2} strokeLinejoin="round" />
        }>
          <Part box={box} k={k} pivot={[158, 212]} style={ear} art={
            <Path d="M155 206.5 L165 198 L164.5 213 Z" fill={C.cat} stroke={ink} strokeWidth={2} strokeLinejoin="round" />
          } />
          <Part box={box} k={k} pivot={[154, 230]} art={
            <>
              <Circle cx={154} cy={218} r={12} fill={C.cat} stroke={ink} strokeWidth={2.2} />
              <Path d="M146.5 218 q3 3 6 0 M155.5 218 q3 3 6 0" stroke={ink} strokeWidth={1.8} fill="none" strokeLinecap="round" />
              <Path d="M152.5 222 l1.5 1.3 l1.5 -1.3 Z" fill={C.rose} stroke={ink} strokeWidth={1} />
              <Ellipse cx={146} cy={223} rx={2.4} ry={1.4} fill={C.blush} />
              <Ellipse cx={162} cy={223} rx={2.4} ry={1.4} fill={C.blush} />
            </>
          } />
        </Part>
      </Grounded>
      {still ? null : (
        <Grounded box={Z_BOX} k={k0} ground={ground} scale={CAT_SCALE} anchor={CAT_ANCHOR}>
          {[0, 1, 2].map(i => <Zed key={i} clock={zClock} phase={i / 3} index={i} k={k} ink={ink} />)}
        </Grounded>
      )}
    </>
  );
}

// ── Bee ──────────────────────────────────────────────────────────────────────

/** The bee's flight: a loop down the left-hand side of the top, out past the
 *  edge, then the same down the right. It used to fly a loop across the
 *  middle, where it went behind the logo and big names (owner, 2026-12-07),
 *  so it keeps to the sides, clear of the logo (about 70-150 across here)
 *  and below the header buttons. Drawn on the options page's 220 width. */
const BEE_LEFT: readonly (readonly [number, number])[][] = [
  [[-25, 78], [6, 58], [50, 66], [47, 104]],
  [[47, 104], [44, 140], [10, 158], [-25, 140]],
];
const BEE_PATH: readonly (readonly [number, number])[][] = [
  ...BEE_LEFT,
  // The right-hand loop is the left one mirrored, flown the same way round.
  ...BEE_LEFT.map(seg => seg.map(([x, y]) => [DRAWN_WIDTH - x, y] as const)),
];
/** Along the flight 0 → 1: each loop, with a moment's hover at its far point.
 *  The jumps from the end of one loop to the start of the next happen off the
 *  edge, out of sight. */
const BEE_ALONG: Stops = [
  [0, 0, EASE.inOut], [0.2, 0.25], [0.28, 0.25, EASE.inOut], [0.5, 0.5, EASE.inOut],
  [0.7, 0.75], [0.78, 0.75, EASE.inOut], [1, 1],
];
const BEE_SIZE = { w: 34, h: 30 };
const BEE_BOX: Box = { vx: 0, vy: 0, vw: 34, vh: 30 };

/** Where the bee is for a point 0 → 1 along its flight. Exported for the test. */
export function beeAt(s: number): [number, number] {
  'worklet';
  const n = BEE_PATH.length;
  const f = Math.min(Math.max(s, 0), 0.99999) * n;
  const seg = BEE_PATH[Math.floor(f)]!;
  const q = f - Math.floor(f);
  const m = 1 - q;
  const [p0, p1, p2, p3] = seg;
  const x = m * m * m * p0![0] + 3 * m * m * q * p1![0] + 3 * m * q * q * p2![0] + q * q * q * p3![0];
  const y = m * m * m * p0![1] + 3 * m * m * q * p1![1] + 3 * m * q * q * p2![1] + q * q * q * p3![1];
  return [x, y];
}

function Bee({ width, ground, from, still }: CartoonProps) {
  const k = width / DRAWN_WIDTH;
  // Down the page in the same points as across, but no further than a short
  // top (My Profile) has room for.
  const ky = Math.min(k, ground / DRAWN_GROUND);
  const ink = darken(from, 0.72);
  const flight = useClock(10000, still, 0.5);
  const bob = useClock(500, still, 0.5, true);
  const flap = useClock(90, still, 0.5, true);
  const blinkClock = useClock(4000, still, 0);
  const flying = useAnimatedStyle(() => {
    const [x, y] = beeAt(track(flight.value, BEE_ALONG));
    const b = 0.5 - 0.5 * Math.cos(Math.PI * bob.value);
    return { transform: [{ translateX: (x - BEE_SIZE.w / 2) * k }, { translateY: y * ky + (-BEE_SIZE.h / 2 + (b * 4 - 2)) * k }] };
  });
  const leftWing = useAnimatedStyle(() => ({ transform: [{ rotate: `${14 - 36 * flap.value}deg` }] }));
  const rightWing = useAnimatedStyle(() => ({ transform: [{ rotate: `${-14 + 36 * flap.value}deg` }] }));
  const blink = useBlink(blinkClock);
  const box = BEE_BOX;
  return (
    <Animated.View style={[styles.abs, { left: 0, top: 0, width: box.vw * k, height: box.vh * k }, flying]}>
      <Part box={box} k={k} pivot={[13, 13]} style={leftWing} art={<Ellipse cx={7} cy={10} rx={7} ry={5} fill="#FFFFFF" fillOpacity={0.85} stroke={ink} strokeWidth={1.5} />} />
      <Part box={box} k={k} pivot={[21, 13]} style={rightWing} art={<Ellipse cx={27} cy={10} rx={7} ry={5} fill="#FFFFFF" fillOpacity={0.85} stroke={ink} strokeWidth={1.5} />} />
      <Part box={box} k={k} pivot={[17, 16]} art={
        <>
          <Path d="M13 6 Q11 1 8 0.5 M21 6 Q23 1 26 0.5" stroke={ink} strokeWidth={1.4} fill="none" strokeLinecap="round" />
          <Circle cx={17} cy={16} r={9.5} fill={C.bee} stroke={ink} strokeWidth={2} />
          <Path d="M8.8 20 Q17 23 25.2 20 M10.5 23.6 Q17 26 23.5 23.6" stroke={ink} strokeWidth={2.2} fill="none" />
          <Ellipse cx={11.5} cy={17.5} rx={1.8} ry={1.1} fill={C.blush} />
          <Ellipse cx={22.5} cy={17.5} rx={1.8} ry={1.1} fill={C.blush} />
        </>
      } />
      <Part box={box} k={k} pivot={[17, 14]} style={blink} art={<Eyes a={14} b={20} y={14} ink={ink} rx={1.6} ry={2.2} />} />
    </Animated.View>
  );
}

// ── Bird ─────────────────────────────────────────────────────────────────────

const BIRD_BOX: Box = { vx: -2, vy: 200, vw: 42, vh: 36 };
const NOTE_BOX: Box = { vx: 100, vy: 184, vw: 20, vh: 22 };
/** The note was drawn over the bird where it sang at x 82; it sings at 17 now. */
const NOTE_SHIFT = -65;
/** The bird is drawn as it was on the options page, coming in from the left,
 *  then mirrored on the page (Bird below): it hops in from the right-hand
 *  edge, rests where the cat lies, and flies off to the top left. On the
 *  left it stood behind "Stay updated" on every style with its buttons on the
 *  left (Typeset, Arc, Blur, Bento, Pure, Pinboard; owner, 2026-12-11). */
const BIRD_HOPS = (() => {
  const b: Beat[] = [{ at: 0, x: -50, o: 1 }];
  // It stays clear of the buttons: its body is 0-36, so no further than 17
  // (184-220 once mirrored).
  hop(b, 2, 5, -50, -28, 11); hop(b, 7, 5, -28, -6, 11); hop(b, 12, 5, -6, 17, 11);
  b.push(
    { at: 25, x: 17, e: EASE.in }, { at: 27, r: 24 }, { at: 29, e: EASE.in }, { at: 31, r: 24 }, { at: 33 },
    { at: 42, e: EASE.inOut }, { at: 45, r: -7, e: EASE.inOut }, { at: 50 },
  );
  hop(b, 52, 5, 17, 17, 9); hop(b, 57, 5, 17, 17, 11);
  b.push(
    { at: 70, x: 17, e: EASE.out }, { at: 72, y: 2, sx: 1.12, sy: 0.86, e: EASE.out },
    { at: 76, x: 43, y: -40, r: -14, sx: 0.94, sy: 1.08 }, { at: 81, x: 105, y: -100, r: -20 },
    // Off the top corner, it goes out of sight there and only then moves
    // back to where it starts, off the edge, so it never slides back across
    // the page (owner, 2026-12-07).
    { at: 86, x: 260, y: -170, r: -20, o: 1 }, { at: 86.01, x: 260, y: -170, r: -20, o: 0 },
    { at: 86.02, x: -50, o: 0 }, { at: 99.99, x: -50, o: 0 }, { at: 100, x: -50, o: 1 },
  );
  return channels(b);
})();
const BIRD_WING: Stops = (() => {
  const s: number[][] = [[0, 0], [0.72, 0]];
  let up = true;
  for (let p = 0.73; p <= 0.86; p += 0.0075) {
    s.push([p, up ? -55 : 18]);
    up = !up;
  }
  s.push([0.87, 0], [1, 0]);
  return s;
})();
const BIRD_TAIL: Stops = [[0, 0], [0.63, 0], [0.65, -25], [0.67, 10], [0.69, -18], [0.71, 0], [1, 0]];
const BIRD_NOTE = channels([{ at: 0, o: 0 }, { at: 63, o: 0, e: EASE.out }, { at: 66, y: -6, o: 1, e: EASE.out }, { at: 75, x: 7, y: -22, o: 0 }, { at: 100, x: 7, y: -22, o: 0 }]);

function Bird({ width, ground, from, still }: CartoonProps) {
  const k = width / DRAWN_WIDTH;
  const ink = darken(from, 0.72);
  const clock = useClock(10000, still, 0.45);
  const body = usePose(clock, BIRD_HOPS, k);
  const wing = useTurn(clock, BIRD_WING);
  const tail = useTurn(clock, BIRD_TAIL);
  const note = usePose(clock, BIRD_NOTE, k);
  const blink = useBlink(clock, 0.12);
  const box = BIRD_BOX;
  return (
    <View style={[StyleSheet.absoluteFill, styles.mirrored]}>
      <Grounded box={box} k={k} ground={ground}>
        <Part box={box} k={k} pivot={[19, 233]} style={body} art={<Path d="M17 228 v5 M23 228 v5" stroke={ink} strokeWidth={1.6} strokeLinecap="round" />}>
          <Part box={box} k={k} pivot={[10, 219]} style={tail} art={<Path d="M10 219 L0 213 L2 223 Z" fill={C.bird} stroke={ink} strokeWidth={1.8} strokeLinejoin="round" />} />
          <Part box={box} k={k} pivot={[20, 219]} art={
            <>
              <Circle cx={20} cy={219} r={11} fill={C.bird} stroke={ink} strokeWidth={2.2} />
              <Ellipse cx={25} cy={223} rx={5} ry={5.5} fill={C.rose} />
              <Path d="M30 215.5 L36.5 218 L30 220.5 Z" fill={C.gold} stroke={ink} strokeWidth={1.4} strokeLinejoin="round" />
            </>
          } />
          <Part box={box} k={k} pivot={[15, 215]} style={wing} art={<Path d="M11 216 Q18 209 24 218 Q17 225 11 216 Z" fill={C.birdWing} stroke={ink} strokeWidth={1.6} strokeLinejoin="round" />} />
          <Part box={box} k={k} pivot={[24.5, 215]} style={blink} art={<Circle cx={24.5} cy={215} r={1.8} fill={ink} />} />
        </Part>
      </Grounded>
      <Grounded box={NOTE_BOX} k={k} ground={ground} shift={NOTE_SHIFT}>
        {/* Turned back the right way round inside the mirror. */}
        <View style={[StyleSheet.absoluteFill, styles.mirrored]}>
        <Part box={NOTE_BOX} k={k} pivot={[108, 196]} style={note} art={
          <>
            {/* Cream inside the bird's outline, like the cat's Zs. */}
            <Path d="M108.6 199.5 V188 Q114 190 113.5 195" stroke={ink} strokeWidth={3.4} fill="none" strokeLinecap="round" />
            <Ellipse cx={106} cy={200} rx={3} ry={2.3} fill={C.cream} stroke={ink} strokeWidth={1.4} />
            <Path d="M108.6 199.5 V188 Q114 190 113.5 195" stroke={C.cream} strokeWidth={1.4} fill="none" strokeLinecap="round" />
          </>
        } />
        </View>
      </Grounded>
    </View>
  );
}

// ── Snail ────────────────────────────────────────────────────────────────────

const SNAIL_BOX: Box = { vx: -4, vy: 190, vw: 54, vh: 48 };
const SNAIL_INCH_X: Stops = [[0, 1, EASE.inOut], [0.5, 1.1, EASE.inOut], [1, 1]];
const SNAIL_INCH_Y: Stops = [[0, 1, EASE.inOut], [0.5, 0.96, EASE.inOut], [1, 1]];

function Snail({ width, ground, from, still }: CartoonProps) {
  const k = width / DRAWN_WIDTH;
  const ink = darken(from, 0.72);
  const go = useClock(26000, still, 0.5);
  const inch = useClock(2400, still, 0);
  const sway = useClock(1800, still, 0.5, true);
  const blinkClock = useClock(5000, still, 0);
  const crossing = useAnimatedStyle(() => ({ transform: [{ translateX: (-60 + 310 * go.value) * k }] }));
  const body = useAnimatedStyle(() => ({ transform: [{ scaleX: track(inch.value, SNAIL_INCH_X) }, { scaleY: track(inch.value, SNAIL_INCH_Y) }] }));
  const stalks = useAnimatedStyle(() => {
    const u = 0.5 - 0.5 * Math.cos(Math.PI * sway.value);
    return { transform: [{ rotate: `${-8 + 16 * u}deg` }] };
  });
  const blink = useBlink(blinkClock);
  const box = SNAIL_BOX;
  return (
    <Grounded box={box} k={k} ground={ground}>
      <Animated.View style={[StyleSheet.absoluteFill, crossing]}>
        <Part box={box} k={k} pivot={[0, 236]} style={body} art={
          <>
            <Rect x={0} y={222} width={46} height={14} rx={7} fill={C.snail} stroke={ink} strokeWidth={2.2} />
            <Ellipse cx={42} cy={215} rx={6.5} ry={9.5} fill={C.snail} stroke={ink} strokeWidth={2.2} />
            <Path d="M40 217 q2.3 2.3 4.6 0" stroke={ink} strokeWidth={1.4} fill="none" strokeLinecap="round" />
          </>
        }>
          <Part box={box} k={k} pivot={[42, 207]} style={stalks} art={<Path d="M40 207 L37 196 M44 207 L47 196" stroke={ink} strokeWidth={1.8} strokeLinecap="round" />}>
            <Part box={box} k={k} pivot={[42, 195]} style={blink} art={
              <>
                <Circle cx={37} cy={195} r={2.4} fill={ink} />
                <Circle cx={47} cy={195} r={2.4} fill={ink} />
              </>
            } />
          </Part>
          <Part box={box} k={k} pivot={[20, 211]} art={
            <>
              <Circle cx={20} cy={211} r={13} fill={C.gold} stroke={ink} strokeWidth={2.2} />
              <Path d="M20 211 Q24 208 21 204.5 Q15 203.5 14 210 Q13.5 218 21.5 218.5 Q29 218.5 29.5 210" stroke={ink} strokeWidth={1.8} fill="none" strokeLinecap="round" />
            </>
          } />
        </Part>
      </Animated.View>
    </Grounded>
  );
}

// ── Doodles ──────────────────────────────────────────────────────────────────

/** Hearts, a sparkle, a swirl and a squiggle, each with when it starts and
 *  finishes being drawn (percent of the loop). */
const DOODLES: readonly { d: string; from: number; to: number }[] = [
  { d: 'M30 104 C14 92 18 78 30 88 C42 78 46 92 30 104', from: 2, to: 12 },
  { d: 'M190 100 C177 90 180 79 190 87 C200 79 203 90 190 100', from: 10, to: 20 },
  { d: 'M180 24 Q181 35 192 36 Q181 37 180 48 Q179 37 168 36 Q179 35 180 24', from: 18, to: 26 },
  { d: 'M30 44 Q30 36 37 37 Q44 39 42 46 Q39 52 32 50 Q24 47 26 38 Q29 30 40 30', from: 25, to: 35 },
  { d: 'M150 200 Q160 192 170 200 Q180 208 190 200 Q200 192 206 198', from: 33, to: 43 },
];
/** When the drawing fades, so it can start again. */
const DOODLE_FADE = [0.8, 0.88] as const;

/** The same path with every number nudged a little: three of these, shown in
 *  turn, make the line wobble like a hand-drawn cartoon. Exported for the
 *  test. */
export function wobbled(d: string, seed: number, amount = 0.9): string {
  let state = (seed * 16807) % 2147483647 || 1;
  return d.replace(/-?\d+(\.\d+)?/g, n => {
    state = (state * 16807) % 2147483647;
    return (parseFloat(n) + (state / 2147483647 - 0.5) * 2 * amount).toFixed(2);
  });
}

/** The length of a path made of M, L, Q and C (absolute), by walking along
 *  it. Exported for the test. */
export function pathLength(d: string): number {
  const tokens = d.match(/[MLQC]|-?\d+(\.\d+)?/g) ?? [];
  let i = 0;
  let cmd = 'M';
  let x = 0;
  let y = 0;
  let length = 0;
  const num = () => parseFloat(tokens[i++]!);
  const walk = (at: (t: number) => [number, number]) => {
    let [px, py] = [x, y];
    for (let s = 1; s <= 24; s++) {
      const [nx, ny] = at(s / 24);
      length += Math.hypot(nx - px, ny - py);
      [px, py] = [nx, ny];
    }
    [x, y] = [px, py];
  };
  while (i < tokens.length) {
    if (/[MLQC]/.test(tokens[i]!)) cmd = tokens[i++]!;
    if (cmd === 'M') {
      x = num(); y = num();
      cmd = 'L';
    } else if (cmd === 'L') {
      const nx = num(); const ny = num();
      length += Math.hypot(nx - x, ny - y);
      x = nx; y = ny;
    } else if (cmd === 'Q') {
      const [x0, y0, cx, cy, ex, ey] = [x, y, num(), num(), num(), num()];
      walk(t => [(1 - t) ** 2 * x0 + 2 * (1 - t) * t * cx + t * t * ex, (1 - t) ** 2 * y0 + 2 * (1 - t) * t * cy + t * t * ey]);
    } else {
      const [x0, y0, c1x, c1y, c2x, c2y, ex, ey] = [x, y, num(), num(), num(), num(), num(), num()];
      walk(t => {
        const m = 1 - t;
        return [m ** 3 * x0 + 3 * m * m * t * c1x + 3 * m * t * t * c2x + t ** 3 * ex, m ** 3 * y0 + 3 * m * m * t * c1y + 3 * m * t * t * c2y + t ** 3 * ey];
      });
    }
  }
  return length;
}

const DOODLE_VARIANTS = [1, 2, 3].map(seed =>
  DOODLES.map(({ d, from, to }) => {
    const path = wobbled(d, seed * 31);
    return { path, length: pathLength(path), drawn: [[0, 0], [from / 100, 0, EASE.inOut], [to / 100, 1], [1, 1]] as Stops };
  }),
);

const AnimatedPath = Animated.createAnimatedComponent(Path);

function DoodleLine({ clock, path, length, drawn, ink }: { clock: SharedValue<number>; path: string; length: number; drawn: Stops; ink: string }) {
  const props = useAnimatedProps(() => {
    const t = clock.value;
    const fade = t < DOODLE_FADE[0] ? 1 : t > DOODLE_FADE[1] ? 0 : 1 - (t - DOODLE_FADE[0]) / (DOODLE_FADE[1] - DOODLE_FADE[0]);
    return { strokeDashoffset: length * (1 - track(t, drawn)), strokeOpacity: fade };
  });
  return (
    <AnimatedPath d={path} stroke={ink} strokeWidth={2.3} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={[length, length]} animatedProps={props} />
  );
}

function DoodleFrame({ index, wobble, clock, k, ink, still }: { index: number; wobble: SharedValue<number>; clock: SharedValue<number>; k: number; ink: string; still: boolean }) {
  const shown = useAnimatedStyle(() => ({ opacity: still ? (index === 0 ? 1 : 0) : Math.min(2, Math.floor(wobble.value * 3)) === index ? 1 : 0 }));
  return (
    <Animated.View style={[StyleSheet.absoluteFill, shown]}>
      <Svg width={DRAWN_WIDTH * k} height={DRAWN_GROUND * k} viewBox={`0 0 ${DRAWN_WIDTH} ${DRAWN_GROUND}`}>
        {DOODLE_VARIANTS[index]!.map((line, i) => <DoodleLine key={i} clock={clock} ink={ink} {...line} />)}
      </Svg>
    </Animated.View>
  );
}

function Doodles({ width, from, still }: CartoonProps) {
  const k = width / DRAWN_WIDTH;
  const ink = isDarkColor(from) ? '#FFFFFF' : '#1F1D1A';
  const clock = useClock(9000, still, 0.6);
  const wobble = useClock(360, still, 0);
  return (
    <View style={[styles.abs, { left: 0, top: 0, width: DRAWN_WIDTH * k, height: DRAWN_GROUND * k }]}>
      {[0, 1, 2].map(i => <DoodleFrame key={i} index={i} wobble={wobble} clock={clock} k={k} ink={ink} still={still} />)}
    </View>
  );
}

/** Where Polish, Powder Puff, Sleepy Cat and Bird rest on the edge, across
 *  the options page's 220 width: each should be clear of BUTTON_ROW.
 *  Exported for the test. */
export function edgeRestSpans(): Record<'polish' | 'puff' | 'cat' | 'bird', [number, number]> {
  const polishX = track(0.3, POLISH_WALK.x);
  const birdX = track(0.3, BIRD_HOPS.x);
  const shrink = (x: number) => CAT_ANCHOR + (x - CAT_ANCHOR) * CAT_SCALE;
  return {
    polish: [158 + polishX, 186 + polishX],
    puff: [147 + PUFF_SHIFT, 181 + PUFF_SHIFT],
    cat: [shrink(138), shrink(212)],
    // Mirrored on the page: it rests at the right-hand edge.
    bird: [DRAWN_WIDTH - 36 - birdX, DRAWN_WIDTH - birdX],
  };
}

export const CARTOONS = {
  polish: Polish,
  puff: Puff,
  cat: Cat,
  bee: Bee,
  bird: Bird,
  snail: Snail,
  doodles: Doodles,
} as const;

const styles = StyleSheet.create({
  abs: { position: 'absolute' },
  mirrored: { transform: [{ scaleX: -1 }] },
});
