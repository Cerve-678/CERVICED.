import AsyncStorage from '@react-native-async-storage/async-storage';
import { logger } from '../../utils/logger';

/**
 * What Home showed last time, kept on this phone so the next launch can show
 * it at once instead of a skeleton while ten-odd reads come back. The fresh
 * reads still run every launch; HomeScreen merges them in with
 * keepShownOrder so nothing already on screen moves.
 *
 * Only public provider cards (live, client-facing data) and this account's own
 * ordering go in here. The key is per account and is removed on log out
 * (AuthContext.logout), so a handed-on phone never opens on someone else's
 * Recommended.
 */

/** Bump when the stored shape changes; older snapshots are then ignored. */
export const HOME_SNAPSHOT_VERSION = 1;

/** A snapshot older than this is not worth showing; Home loads as before. */
export const HOME_SNAPSHOT_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * "Available today / this week" goes stale fastest. Past this age the saved
 * answers are dropped and Home waits for the fresh ones, as it always did.
 */
export const HOME_SNAPSHOT_AVAILABILITY_MAX_AGE_MS = 6 * 60 * 60 * 1000;

export function homeSnapshotKey(userId: string): string {
  return `@home_snapshot_${userId}`;
}

export interface HomeSnapshot<P extends { id: string }, A> {
  version: number;
  savedAt: number;
  userId: string;
  providers: P[];
  newProviders: P[];
  topRated: P[];
  trending: P[];
  recommended: P[];
  services: string[];
  /** [slug, info] pairs; a Map does not survive JSON. */
  availability: [string, A][];
}

/**
 * The snapshot to show, or null when there isn't a usable one. Availability
 * is emptied when it has gone stale, leaving the rest of the snapshot usable.
 */
export function usableHomeSnapshot<P extends { id: string }, A>(
  raw: unknown,
  userId: string,
  now: number,
): HomeSnapshot<P, A> | null {
  if (!raw || typeof raw !== 'object') return null;
  const snapshot = raw as Partial<HomeSnapshot<P, A>>;
  if (snapshot.version !== HOME_SNAPSHOT_VERSION) return null;
  if (snapshot.userId !== userId) return null;
  if (typeof snapshot.savedAt !== 'number') return null;
  const age = now - snapshot.savedAt;
  if (age < 0 || age > HOME_SNAPSHOT_MAX_AGE_MS) return null;
  const lists = [snapshot.providers, snapshot.newProviders, snapshot.topRated, snapshot.trending, snapshot.recommended];
  if (!lists.every(Array.isArray) || !Array.isArray(snapshot.services) || !Array.isArray(snapshot.availability)) return null;
  // Nothing to show: let Home's own empty state handle it.
  if ((snapshot.providers as P[]).length === 0) return null;
  return {
    ...(snapshot as HomeSnapshot<P, A>),
    availability: age > HOME_SNAPSHOT_AVAILABILITY_MAX_AGE_MS ? [] : (snapshot.availability as [string, A][]),
  };
}

export async function readHomeSnapshot<P extends { id: string }, A>(
  userId: string,
  now: number = Date.now(),
): Promise<HomeSnapshot<P, A> | null> {
  try {
    const stored = await AsyncStorage.getItem(homeSnapshotKey(userId));
    if (!stored) return null;
    return usableHomeSnapshot<P, A>(JSON.parse(stored), userId, now);
  } catch (error) {
    // A broken snapshot only costs the instant start; Home loads as before.
    logger.warn('[Home] saved snapshot could not be read', error);
    return null;
  }
}

export async function writeHomeSnapshot<P extends { id: string }, A>(
  snapshot: HomeSnapshot<P, A>,
): Promise<void> {
  try {
    await AsyncStorage.setItem(homeSnapshotKey(snapshot.userId), JSON.stringify(snapshot));
  } catch (error) {
    logger.warn('[Home] snapshot could not be saved', error);
  }
}
