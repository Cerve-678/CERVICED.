// Picking the photos further down a page (owner, 2026-12-19: "wherever an
// image shows up I should be able to pick it"): the "Tag me" feet, After
// Dark's About and policies photos, and the phone beside Glaze's menu. Picked
// in the Preview's Options drawer, which a tap on the page puts away.

import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { getPageStyle } from '../constants/pageStyles';
import { BrandingPreviewFrame } from '../features/providers/BrandingPreviewFrame';
import {
  PAGE_PHOTO_SPOTS,
  PAGE_PHOTO_SPOT_MAX,
  glazeCategoryStandIn,
  normalizePagePhotoPicks,
  pageSpotPhotoSet,
  pagePhotoSpots,
  pickedSpotPhotos,
  spotPhotos,
  withSpotPicks,
} from '../features/providers/page/pagePhotoPicks';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const C = '33333333-3333-4333-8333-333333333333';
const GONE = '99999999-9999-4999-8999-999999999999';

const items = [
  { id: A, image_url: 'a.jpg' },
  { id: B, image_url: 'b.jpg' },
  { id: C, image_url: 'c.jpg' },
];

describe('normalizePagePhotoPicks', () => {
  it('keeps the four spots, portfolio ids only, each to its limit', () => {
    expect(normalizePagePhotoPicks({
      tagMe: [A, B, C],
      policies: [B, C],
      menu: [A, 'not-an-id', A, 4],
      header: [A],
    })).toEqual({ tagMe: [A, B], policies: [B], menu: [A] });
  });

  it('reads nothing usable as null', () => {
    expect(normalizePagePhotoPicks(null)).toBeNull();
    expect(normalizePagePhotoPicks([A])).toBeNull();
    expect(normalizePagePhotoPicks({ tagMe: [] })).toBeNull();
    expect(normalizePagePhotoPicks({ tagMe: A })).toBeNull();
  });
});

describe('withSpotPicks', () => {
  it('sets one spot and leaves the others', () => {
    expect(withSpotPicks({ about: [C] }, 'tagMe', [A, B, C])).toEqual({ about: [C], tagMe: [A, B] });
  });

  it('takes an emptied spot out, and no picks at all is null', () => {
    expect(withSpotPicks({ about: [C], tagMe: [A] }, 'tagMe', [])).toEqual({ about: [C] });
    expect(withSpotPicks({ tagMe: [A] }, 'tagMe', [])).toBeNull();
  });
});

describe('pagePhotoSpots', () => {
  const spots = (key: Parameters<typeof getPageStyle>[0], selfies = false) =>
    pagePhotoSpots(getPageStyle(key), selfies);

  it('lists the spots each style draws, with how many it shows', () => {
    expect(spots('afterDark')).toEqual([
      { spot: 'about', count: 2 },
      { spot: 'policies', count: 1 },
      { spot: 'tagMe', count: 1 },
    ]);
    expect(spots('glaze')).toEqual([{ spot: 'menu', count: 4 }, { spot: 'tagMe', count: 1 }]);
    expect(spots('zebra')).toEqual([{ spot: 'tagMe', count: 1 }]);
    expect(spots('plush')).toEqual([{ spot: 'tagMe', count: 1 }]);
    expect(spots('pinstripe')).toEqual([{ spot: 'tagMe', count: 1 }]);
    expect(spots('cocoa')).toEqual([{ spot: 'tagMe', count: 2 }]);
    expect(spots('reel')).toEqual([{ spot: 'tagMe', count: 2 }]);
    // Linen's two above its About (owner, 2026-12-24).
    expect(spots('linen')).toEqual([{ spot: 'about', count: 2 }]);
  });

  it('adds the "Tag me" foot to any style with the selfie sign-off on', () => {
    expect(spots('classic')).toEqual([]);
    expect(spots('classic', true)).toEqual([{ spot: 'tagMe', count: 2 }]);
    expect(spots('zebra', true)).toEqual([{ spot: 'tagMe', count: 2 }]);
  });

  it('never asks for more than a spot can save', () => {
    for (const key of ['afterDark', 'glaze', 'zebra', 'plush', 'cocoa', 'reel', 'outline', 'linen'] as const) {
      for (const { spot, count } of spots(key, true)) expect(count).toBeLessThanOrEqual(PAGE_PHOTO_SPOT_MAX[spot]);
    }
  });
});

describe('spotPhotos', () => {
  it('puts the picks first, in the order tapped, then the usual photos', () => {
    expect(spotPhotos(items, { tagMe: [C, B] }, 'tagMe', ['a.jpg', 'b.jpg'])).toEqual(['c.jpg', 'b.jpg', 'a.jpg']);
  });

  it('skips a picked photo since deleted, so the spot still fills', () => {
    expect(spotPhotos(items, { tagMe: [GONE] }, 'tagMe', ['a.jpg', 'b.jpg']).slice(0, 2)).toEqual(['a.jpg', 'b.jpg']);
    expect(pickedSpotPhotos(items, { policies: [GONE] }, 'policies')).toEqual([]);
  });

  it('with no picks is the usual photos, as before', () => {
    expect(spotPhotos(items, null, 'about', ['a.jpg', 'b.jpg'])).toEqual(['a.jpg', 'b.jpg']);
  });
});

describe('the Preview drawer', () => {
  const palette = { bg: '#FFFFFF', card: '#FFFFFF', surface: '#F4F4F4', text: '#111111', sub: '#666666', border: '#DDDDDD' };
  const frame = () => render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 390, height: 844 }, insets: { top: 47, left: 0, right: 0, bottom: 34 } }}>
    <BrandingPreviewFrame
      onClose={jest.fn()}
      pageStyle="classic"
      onPickStyle={jest.fn()}
      isLocked={() => false}
      onLockedPress={jest.fn()}
      options={<Text>Drawer settings</Text>}
      palette={palette}
      thumb={{ gradient: ['#000000', '#FFFFFF'], accent: '#8E5664', sheet: '#FFFFFF', cardColour: '#FFFFFF', backgroundImage: null }}
    >
      <Text>The page</Text>
    </BrandingPreviewFrame>
    </SafeAreaProvider>,
  );

  it('goes back down with a tap on the page', () => {
    frame();
    expect(screen.queryByTestId('preview-options-scrim')).toBeNull();
    fireEvent.press(screen.getByLabelText(/Options$/));
    expect(screen.getByTestId('preview-options-scrim')).toBeTruthy();
    fireEvent.press(screen.getByTestId('preview-options-scrim'));
    expect(screen.queryByTestId('preview-options-scrim')).toBeNull();
  });
});

describe('pageSpotPhotoSet', () => {
  it('fills every spot from the first two work photos with nothing picked', () => {
    const set = pageSpotPhotoSet(items, null);
    expect(set.tagMe).toEqual(['a.jpg', 'b.jpg']);
    expect(set.about).toEqual(['a.jpg', 'b.jpg']);
    expect(set.policies).toBe('b.jpg');
    expect(set.menu).toEqual(['b.jpg', 'c.jpg']);
    expect(set.glazeTagMe).toBe('a.jpg');
    expect(set.aboutPicks).toEqual([]);
  });

  it('puts each spot\'s picks first', () => {
    const set = pageSpotPhotoSet(items, { tagMe: [C], about: [C, B], policies: [A], menu: [C] });
    expect(set.tagMe).toEqual(['c.jpg', 'a.jpg']);
    expect(set.about).toEqual(['c.jpg', 'b.jpg']);
    expect(set.aboutPicks).toEqual(['c.jpg', 'b.jpg']);
    expect(set.policies).toBe('a.jpg');
    expect(set.menu).toEqual(['c.jpg', 'b.jpg']);
    expect(set.glazeTagMe).toBe('c.jpg');
  });

  it('gives a Glaze category with no photo a picked one, or else one of their work', () => {
    expect(glazeCategoryStandIn(pageSpotPhotoSet(items, { menu: [B] }), 2)).toBe('b.jpg');
    expect(glazeCategoryStandIn(pageSpotPhotoSet(items, null), 0)).toBe('a.jpg');
    expect(glazeCategoryStandIn(pageSpotPhotoSet([], null), 0)).toBeNull();
  });
});

describe('picks are saved and read everywhere the page draws', () => {
  const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8');

  it('saves with Branding, in the Options drawer only', () => {
    const branding = read('screens/provider/BrandingScreen.tsx');
    expect(branding).toContain('page_photo_picks: pagePhotoPicks');
    expect(branding.match(/\{pagePhotosSection\}/g)).toHaveLength(1);
  });

  it('reads with the public page and draws on every spot', () => {
    expect(read('services/database/providers.ts')).toMatch(/section_titles,\n\s+page_photo_picks,/);
    expect(read('features/providers/profileMapper.ts')).toContain('normalizePagePhotoPicks(provider.page_photo_picks)');
    const sheet = read('features/providers/page/ProviderPageSheet.tsx');
    // After Dark's taped photos are drawn by the shared About part.
    expect(sheet).toContain('aboutPhotos={aboutPhotos}');
    expect(read('features/providers/page/ProviderPageStyleAbout.tsx')).toContain('photos={aboutPhotos}');
    expect(sheet).toContain('uri={policiesPhoto}');
    expect(sheet).toContain('photoUris={glazeMenuPhotos}');
    expect(sheet).toContain('photoUri={glazeTagMePhoto}');
  });

  it('shows in Branding\'s Preview as they will on the page (owner, 2026-12-24)', () => {
    expect(read('screens/provider/BrandingScreen.tsx')).toContain('photoPicks={pagePhotoPicks}');
    const sheet = read('features/providers/page/ProviderPageSheet.tsx');
    const preview = read('features/providers/ProfileStylePreview.tsx');
    // One rule for both, so the two can't pick differently.
    expect(sheet).toContain('pageSpotPhotoSet(workPortfolio, provider.pagePhotoPicks)');
    expect(preview).toContain('pageSpotPhotoSet(');
    expect(preview).toContain('aboutPhotos={spotSet.about}');
    expect(preview).toContain('uri={spotSet.policies}');
    expect(preview).toContain('photoUris={spotSet.menu}');
    expect(preview).toContain('photoUri={spotSet.glazeTagMe}');
  });

  it('keeps the database to the same spots and the same limits', () => {
    const sql = read('../supabase/migrations/20261219160000_providers_page_photo_picks.sql');
    for (const spot of PAGE_PHOTO_SPOTS) expect(sql).toContain(`'${spot}'`);
    expect(sql).toContain(
      `CASE e.key WHEN 'tagMe' THEN ${PAGE_PHOTO_SPOT_MAX.tagMe} WHEN 'about' THEN ${PAGE_PHOTO_SPOT_MAX.about} WHEN 'policies' THEN ${PAGE_PHOTO_SPOT_MAX.policies} ELSE ${PAGE_PHOTO_SPOT_MAX.menu} END`,
    );
  });
});
