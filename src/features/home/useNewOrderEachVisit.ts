// Home's order (the mix of sections, and the Trending, Just joined and Top
// rated rails) stays the same for a whole visit, so opening a provider or
// another tab and coming back finds everything where it was (owner,
// 2026-12-29: "I don't like how home keeps changing after every action").
//
// A new visit is a fresh launch (Home mounts with a new order) or coming back
// to the app after NEW_VISIT_AFTER_MS away. A glance at another app, Control
// Centre or the app switcher ('inactive') is the same visit.

import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';

export const NEW_VISIT_AFTER_MS = 30 * 60 * 1000;

export interface NewVisitClock {
  /** The app's state changed at `now`; true when this starts a new visit. */
  changed: (state: AppStateStatus, now: number) => boolean;
}

/** The decision itself, free of React so it can be tested directly. */
export function createNewVisitClock(awayFor: number = NEW_VISIT_AFTER_MS): NewVisitClock {
  let leftAt: number | null = null;
  return {
    changed: (state, now) => {
      if (state === 'background') {
        if (leftAt === null) leftAt = now;
        return false;
      }
      if (state !== 'active') return false;
      const away = leftAt;
      leftAt = null;
      return away !== null && now - away >= awayFor;
    },
  };
}

/** Calls `newOrder` once each time the client comes back for a new visit. */
export function useNewOrderEachVisit(newOrder: () => void): void {
  const newOrderRef = useRef(newOrder);
  newOrderRef.current = newOrder;

  useEffect(() => {
    const clock = createNewVisitClock();
    const subscription = AppState.addEventListener('change', state => {
      if (clock.changed(state, Date.now())) newOrderRef.current();
    });
    return () => subscription.remove();
  }, []);
}
