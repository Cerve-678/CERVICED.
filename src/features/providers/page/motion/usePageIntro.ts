// Decides whether a provider's page intro plays, and settles the page in
// underneath it. It plays the first time a client opens that page in a visit
// (a visit = this run of the app), never on the web page for now, and never
// with Reduce Motion on.
//
// Flip-through needs their photos, which load separately from the page: the
// cover holds on their colour for up to HOLD_FOR while they load, and if
// they're not in by then the cover fades and the page simply shows.
import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import { Image } from 'expo-image';
import {
  Easing,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withTiming,
  type AnimatedStyle,
  type SharedValue,
} from 'react-native-reanimated';
import type { ViewStyle } from 'react-native';
import { flipThroughPhotos, type PageIntro, type PageReveal } from '../../../../constants/pageMotion';
import { introTiming, SOFT_FOCUS_FOR, type IntroStatus, type PlayingIntro } from './PageIntroOverlay';

/** Providers whose intro has played in this run of the app. */
const playedThisVisit = new Set<string>();

/** Test hook: forget which intros have played. */
export function resetPlayedIntros(): void {
  playedThisVisit.clear();
}

/** The longest the cover waits for Flip-through's photos. */
export const HOLD_FOR = 1200;
const SETTLE_BY = 18;
/** Soft focus settles from this much larger instead of rising. */
export const SOFT_FOCUS_SCALE = 1.1;
/** Name window shows the page through its letters from the first frame, so
 *  the page is there all along, drifting back from this much larger. */
const NAME_WINDOW_SCALE = 1.25;

interface UsePageIntroArgs {
  /** Null while the page itself is still loading. */
  providerId: string | null;
  intro: PageIntro;
  reveal: PageReveal;
  /** The portfolio's photo addresses, or null while it's still loading. */
  photos: readonly (string | null | undefined)[] | null;
}

interface PageIntroRun {
  id: string;
  intro: PlayingIntro;
  status: IntroStatus | 'done';
  photos: string[];
}

export interface PageIntroState {
  /** The intro to draw, or null when none is showing. */
  overlay: { intro: PlayingIntro; status: IntroStatus; photos: string[] } | null;
  /** On the page's content while an intro runs: hidden, then settling in. */
  contentStyle: AnimatedStyle<ViewStyle> | undefined;
  /** 1 once the sections below may play their reveal. */
  revealEnabled: SharedValue<number>;
  /** False when the rest of the page should stay still (Still, Reduce Motion, web). */
  revealsMove: boolean;
  onClearing: () => void;
  onDone: () => void;
}

export function usePageIntro({ providerId, intro, reveal, photos }: UsePageIntroArgs): PageIntroState {
  const reduceMotion = useReducedMotion();
  const moves = Platform.OS !== 'web' && !reduceMotion;
  const [run, setRun] = useState<PageIntroRun | null>(null);
  const settle = useSharedValue(0);
  const revealEnabled = useSharedValue(0);

  // Decided during render, the moment the page first has a provider, so the
  // cover is there from the page's very first frame.
  let current = run && run.id === providerId ? run : null;
  if (!current && providerId && moves && intro !== 'none' && !playedThisVisit.has(providerId)) {
    current = { id: providerId, intro, status: intro === 'flipThrough' ? 'holding' : 'playing', photos: [] };
    setRun(current);
  }
  // Counted as played once the cover is actually up, not in a render React
  // might throw away.
  const runId = current?.id ?? null;
  useEffect(() => {
    if (runId) playedThisVisit.add(runId);
  }, [runId]);
  const status = current?.status ?? null;
  const holdingFor = status === 'holding' ? current!.id : null;

  // No intro on this visit: the sections may play straight away.
  useEffect(() => {
    if (!current) revealEnabled.value = 1;
  }, [current, revealEnabled]);

  // Flip-through: wait for the portfolio, then for its photos, but not for long.
  useEffect(() => {
    if (!holdingFor) return;
    const timer = setTimeout(() => {
      setRun(prev => (prev && prev.id === holdingFor && prev.status === 'holding' ? { ...prev, status: 'cancelled' } : prev));
    }, HOLD_FOR);
    return () => clearTimeout(timer);
  }, [holdingFor]);
  useEffect(() => {
    if (!holdingFor || photos === null) return;
    const deal = flipThroughPhotos(photos);
    if (!deal) {
      setRun(prev => (prev && prev.id === holdingFor && prev.status === 'holding' ? { ...prev, status: 'cancelled' } : prev));
      return;
    }
    let live = true;
    Image.prefetch(deal)
      .then(ok => {
        if (!live) return;
        setRun(prev => (prev && prev.id === holdingFor && prev.status === 'holding'
          ? { ...prev, status: ok ? 'playing' : 'cancelled', photos: deal }
          : prev));
      })
      .catch(() => {
        if (live) setRun(prev => (prev && prev.id === holdingFor && prev.status === 'holding' ? { ...prev, status: 'cancelled' } : prev));
      });
    return () => {
      live = false;
    };
  }, [holdingFor, photos]);

  const softFocus = current?.intro === 'softFocus';
  const nameWindow = current?.intro === 'nameWindow';
  // Name window: the page drifts back the whole time the name is up, rather
  // than waiting for the intro to clear (owner, 2026-12-10: it didn't show
  // properly, because the letters showed an empty screen, not the page).
  const nameWindowRun = nameWindow && status === 'playing' ? current!.id : null;
  useEffect(() => {
    if (!nameWindowRun) return;
    const { doneAt } = introTiming('nameWindow', 0);
    settle.value = withTiming(1, { duration: doneAt, easing: Easing.out(Easing.quad) });
  }, [nameWindowRun, settle]);
  const onClearing = useCallback(() => {
    revealEnabled.value = 1;
    if (nameWindow) return;
    settle.value = withTiming(1, softFocus
      ? { duration: SOFT_FOCUS_FOR, easing: Easing.inOut(Easing.quad) }
      : { duration: 600, easing: Easing.out(Easing.cubic) });
  }, [nameWindow, revealEnabled, settle, softFocus]);
  const onDone = useCallback(() => {
    setRun(prev => (prev ? { ...prev, status: 'done' } : prev));
  }, []);

  const settleStyle = useAnimatedStyle(() => (nameWindow ? {
    opacity: 1,
    transform: [{ scale: NAME_WINDOW_SCALE - (NAME_WINDOW_SCALE - 1) * settle.value }],
  } : {
    opacity: settle.value,
    transform: softFocus
      ? [{ scale: SOFT_FOCUS_SCALE - (SOFT_FOCUS_SCALE - 1) * settle.value }]
      : [{ translateY: (1 - settle.value) * SETTLE_BY }],
  }));

  return {
    overlay: current && current.status !== 'done' ? { intro: current.intro, status: current.status, photos: current.photos } : null,
    // Dropped once the intro has gone, so the page doesn't scroll inside an extra animated layer.
    contentStyle: current && current.status !== 'done' ? settleStyle : undefined,
    revealEnabled,
    revealsMove: moves && reveal !== 'still',
    onClearing,
    onDone,
  };
}
