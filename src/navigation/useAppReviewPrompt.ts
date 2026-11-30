import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import { navigationRef } from './navigationRef';
import { isReviewPromptDue, isReviewPromptRoute } from '../utils/appReviewSchedule';
import { storage, STORAGE_KEYS } from '../utils/storage';
import { logger } from '../utils/logger';

type StoreReviewModule = {
  hasAction: () => Promise<boolean>;
  requestReview: () => Promise<void>;
};

// Loaded lazily: the native module only exists in builds made after it was
// added, and a top-level import would crash an older development build on
// launch instead of just never asking.
function loadStoreReview(): StoreReviewModule | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-store-review') as StoreReviewModule;
  } catch {
    return null;
  }
}

// Long enough that the sheet never appears over the splash or a screen still
// loading; someone who opened the app to do one quick thing has usually moved
// off Home by then, and they're asked on a later visit instead.
const SETTLE_DELAY_MS = 8000;

/**
 * Asks for an App Store / Play Store rating every few weeks
 * (see appReviewSchedule.ts), only while someone is signed in and sitting on
 * their Home screen. Checked a few seconds after launch and each time the app
 * comes back to the foreground, and asked at most once per app session.
 */
export function useAppReviewPrompt(enabled: boolean): void {
  const askedThisSession = useRef(false);

  useEffect(() => {
    if (!enabled) return undefined;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const maybeAsk = async () => {
      if (askedThisSession.current || AppState.currentState !== 'active') return;
      try {
        const now = Date.now();
        const [firstSeenAt, lastAskedAt] = await Promise.all([
          storage.getItem<number>(STORAGE_KEYS.REVIEW_PROMPT_FIRST_SEEN_AT),
          storage.getItem<number>(STORAGE_KEYS.REVIEW_PROMPT_LAST_ASKED_AT),
        ]);
        if (firstSeenAt === null) {
          await storage.setItem(STORAGE_KEYS.REVIEW_PROMPT_FIRST_SEEN_AT, now);
          return;
        }
        if (!isReviewPromptDue({ firstSeenAt, lastAskedAt }, now)) return;
        const route = navigationRef.isReady() ? navigationRef.getCurrentRoute()?.name : undefined;
        if (!isReviewPromptRoute(route)) return;
        const storeReview = loadStoreReview();
        if (!storeReview || !(await storeReview.hasAction())) return;
        askedThisSession.current = true;
        await storage.setItem(STORAGE_KEYS.REVIEW_PROMPT_LAST_ASKED_AT, now);
        await storeReview.requestReview();
      } catch (error) {
        logger.warn('App review prompt failed:', error);
      }
    };

    const schedule = () => {
      if (askedThisSession.current || timer) return;
      timer = setTimeout(() => {
        timer = null;
        void maybeAsk();
      }, SETTLE_DELAY_MS);
    };

    schedule();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') schedule();
    });
    return () => {
      subscription.remove();
      if (timer) clearTimeout(timer);
    };
  }, [enabled]);
}
