import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  HOME_SNAPSHOT_AVAILABILITY_MAX_AGE_MS,
  HOME_SNAPSHOT_MAX_AGE_MS,
  HOME_SNAPSHOT_VERSION,
  homeSnapshotKey,
  readHomeSnapshot,
  usableHomeSnapshot,
  writeHomeSnapshot,
  type HomeSnapshot,
} from '../features/home/homeSnapshot';

type Card = { id: string; name: string };
type Availability = { availableThisWeek: boolean };

const NOW = 1_800_000_000_000;

function snapshot(overrides: Partial<HomeSnapshot<Card, Availability>> = {}): HomeSnapshot<Card, Availability> {
  return {
    version: HOME_SNAPSHOT_VERSION,
    savedAt: NOW - 60_000,
    userId: 'user-1',
    providers: [{ id: 'p1', name: 'Lash Lab' }],
    newProviders: [],
    topRated: [],
    trending: [],
    recommended: [{ id: 'p1', name: 'Lash Lab' }],
    services: ['HAIR', 'NAILS'],
    availability: [['lash-lab', { availableThisWeek: true }]],
    artistsToKnow: [{ id: 'l1', name: 'Listed Lashes' }],
    treatmentRows: { acrylics: [{ id: 'l2', name: 'Acrylic Room' }] },
    areaListings: { 'south-london': [{ id: 'l3', name: 'Peckham Plaits' }] },
    homeAreaKey: 'south-london',
    ...overrides,
  };
}

describe('Home opens on what it showed last time', () => {
  it('uses a recent copy as saved', () => {
    expect(usableHomeSnapshot(snapshot(), 'user-1', NOW)).toEqual(snapshot());
  });

  it("never shows another account's copy", () => {
    expect(usableHomeSnapshot(snapshot(), 'user-2', NOW)).toBeNull();
  });

  it('ignores a copy that is too old, from an older shape, or from the future', () => {
    expect(usableHomeSnapshot(snapshot({ savedAt: NOW - HOME_SNAPSHOT_MAX_AGE_MS - 1 }), 'user-1', NOW)).toBeNull();
    expect(usableHomeSnapshot(snapshot({ version: HOME_SNAPSHOT_VERSION - 1 }), 'user-1', NOW)).toBeNull();
    expect(usableHomeSnapshot(snapshot({ savedAt: NOW + 1 }), 'user-1', NOW)).toBeNull();
  });

  it('ignores a copy with no providers in it, or one that is not a snapshot at all', () => {
    expect(usableHomeSnapshot(snapshot({ providers: [] }), 'user-1', NOW)).toBeNull();
    expect(usableHomeSnapshot(null, 'user-1', NOW)).toBeNull();
    expect(usableHomeSnapshot({ version: HOME_SNAPSHOT_VERSION, userId: 'user-1', savedAt: NOW }, 'user-1', NOW)).toBeNull();
  });

  it('ignores a copy from before the listing rows were saved, or with rows in the wrong shape', () => {
    const { artistsToKnow: _a, treatmentRows: _t, areaListings: _l, homeAreaKey: _h, ...older } = snapshot();
    expect(usableHomeSnapshot(older, 'user-1', NOW)).toBeNull();
    expect(usableHomeSnapshot({ ...snapshot(), treatmentRows: [] }, 'user-1', NOW)).toBeNull();
    expect(usableHomeSnapshot({ ...snapshot(), areaListings: { 'south-london': 'x' } }, 'user-1', NOW)).toBeNull();
    expect(usableHomeSnapshot({ ...snapshot(), homeAreaKey: 3 }, 'user-1', NOW)).toBeNull();
    expect(usableHomeSnapshot(snapshot({ homeAreaKey: null }), 'user-1', NOW)?.homeAreaKey).toBeNull();
  });

  it('keeps the providers but drops availability once it is a few hours old', () => {
    const old = snapshot({ savedAt: NOW - HOME_SNAPSHOT_AVAILABILITY_MAX_AGE_MS - 1 });
    const usable = usableHomeSnapshot(old, 'user-1', NOW);
    expect(usable?.providers).toEqual(old.providers);
    expect(usable?.availability).toEqual([]);
  });

  it('reads back what it saved, under a key for that account only', async () => {
    await AsyncStorage.clear();
    await writeHomeSnapshot(snapshot());
    expect(await AsyncStorage.getItem(homeSnapshotKey('user-1'))).not.toBeNull();
    expect(await readHomeSnapshot<Card, Availability>('user-1', NOW)).toEqual(snapshot());
    expect(await readHomeSnapshot<Card, Availability>('user-2', NOW)).toBeNull();
  });

  it('treats a broken stored copy as no copy', async () => {
    await AsyncStorage.setItem(homeSnapshotKey('user-1'), '{not json');
    expect(await readHomeSnapshot('user-1', NOW)).toBeNull();
  });
});
