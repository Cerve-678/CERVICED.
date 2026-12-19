import React, { memo, useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image, type ImageLoadEventData } from 'expo-image';

// The logo on a business that isn't on CERVICED yet. Most came from small
// Instagram pictures, so stretched across a Search card they read as blurry
// (product owner, 2026-12-19: "logos are too blury", "ensure it still fits in
// search and other card shapes nicely"). In a card the logo sits whole in the
// middle, no bigger than its pixels allow, and a soft blur of its own colours
// fills whatever shape the card is.

/** The tallest a logo is drawn in a card, in points. */
export const LISTING_LOGO_MAX = 88;
const GROUND_BLUR = 40;
const WIDE = 1.15;
/** Past this, a logo at full height would run to the card's sides. */
const WIDEST_BY_HEIGHT = 1.6;

/** Oblong enough that a round or square crop would cut into it. */
export function listingLogoIsWide(width: number, height: number): boolean {
  if (!width || !height) return false;
  return Math.max(width / height, height / width) > WIDE;
}

interface Props {
  uri: string;
  name: string;
  /** A small box (a list row, the listing page's header): the logo fills it. */
  fill?: boolean;
  /** The box to fill, the same one ListingInitialBadge would take. */
  style?: StyleProp<ViewStyle>;
}

export const ListingLogo = memo<Props>(({ uri, name, fill = false, style }) => {
  const [loaded, setLoaded] = useState<{ uri: string; wide: boolean; ratio: number } | null>(null);
  const shape = loaded?.uri === uri ? loaded : null;

  const logo = (
    <Image
      testID="listing-logo-image"
      source={{ uri }}
      style={styles.image}
      contentFit={shape?.wide ? 'contain' : 'cover'}
      transition={0}
      onLoad={({ source }: ImageLoadEventData) =>
        setLoaded({ uri, wide: listingLogoIsWide(source.width, source.height), ratio: source.width / source.height })
      }
    />
  );

  return (
    <View style={[styles.box, style]} accessible accessibilityRole="image" accessibilityLabel={`${name} logo`}>
      {!fill || shape?.wide ? (
        <Image
          testID="listing-logo-ground"
          source={{ uri }}
          style={styles.ground}
          contentFit="cover"
          blurRadius={GROUND_BLUR}
          transition={0}
        />
      ) : null}
      {fill ? (
        logo
      ) : (
        <View
          testID="listing-logo-plate"
          style={[
            styles.plate,
            shape?.wide ? { borderRadius: 10, aspectRatio: shape.ratio } : null,
            shape && shape.ratio > WIDEST_BY_HEIGHT ? styles.plateByWidth : null,
          ]}
        >
          {logo}
        </View>
      )}
    </View>
  );
});
ListingLogo.displayName = 'ListingLogo';

const styles = StyleSheet.create({
  box: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    // Some logos are see-through and made for a white page.
    backgroundColor: '#FFFFFF',
  },
  image: { width: '100%', height: '100%' },
  // Past the edges, so the blur's soft border never shows.
  ground: { position: 'absolute', top: '-30%', left: '-30%', right: '-30%', bottom: '-30%' },
  plate: {
    height: '64%',
    maxHeight: LISTING_LOGO_MAX,
    aspectRatio: 1,
    borderRadius: 999,
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  plateByWidth: { width: '82%', height: 'auto' },
});
