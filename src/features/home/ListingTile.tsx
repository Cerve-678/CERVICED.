import React, { memo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { tr } from '../../i18n';
import { useTheme } from '../../contexts/ThemeContext';

/**
 * Option D from the Home card family mockup (owner's pick, 2026-12-22): a
 * square-ish tile for a "Not on CERVICED yet" listing. The field is the
 * listing's own logo, blurred and stretched behind a clean round copy of it,
 * so a small profile picture reads as a business rather than a blurry photo.
 * The white "Not on CERVICED yet" badge sits in the corner, and the name and
 * a fact line (area · distance, whichever are known) sit over a dark fade at
 * the bottom. Used by Home's area rows (East, South, North, West London and
 * the client's own area).
 *
 * The round logo is 84pt (owner, 2026-12-22: "make the circle logos bigger";
 * it was 56). It sits a fixed distance below the badge rather than at a
 * percentage of the height, so it clears the badge in the rail and in the
 * taller See more grid alike. A wide wordmark (some listings' logos are
 * 600×153 banners) is shown whole on white instead of cropped to its middle
 * letters.
 */

export const LISTING_TILE_WIDTH = 150;
export const LISTING_TILE_HEIGHT = 184;

const BAKBAK = 'BakbakOne-Regular';
const JURA = 'Jura-VariableFont_wght';
const LOGO = 84;
/** Wider than this and a logo is a wordmark, shown whole rather than cropped. */
const WORDMARK_ASPECT = 1.3;

interface Props {
  name: string;
  logoUri: string | null;
  /** "Peckham · 1.2 mi"; parts that aren't known are left out. */
  fact: string | null;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}

export const ListingTile = memo<Props>(function ListingTile({ name, logoUri, fact, onPress, style }) {
  const { palette: P } = useTheme();
  const [wordmark, setWordmark] = useState(false);
  return (
    <TouchableOpacity
      style={[styles.tile, { backgroundColor: P.surface }, style]}
      onPress={onPress}
      activeOpacity={0.85}
      accessibilityRole="button"
      accessibilityLabel={[name, tr('discover.notOnCerviced'), fact].filter(Boolean).join(', ')}
    >
      {logoUri ? (
        <>
          <Image source={{ uri: logoUri }} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={22} transition={0} />
          <View style={[StyleSheet.absoluteFill, styles.wash]} />
          <View style={styles.logoRing}>
            <Image
              source={{ uri: logoUri }}
              style={styles.logo}
              contentFit={wordmark ? 'contain' : 'cover'}
              transition={0}
              onLoad={event => setWordmark(event.source.width / Math.max(event.source.height, 1) > WORDMARK_ASPECT)}
            />
          </View>
        </>
      ) : null}

      <View style={styles.badge}>
        <Text style={styles.badgeText} numberOfLines={1}>{tr('discover.notOnCerviced')}</Text>
      </View>

      <LinearGradient
        colors={['rgba(24,12,20,0)', 'rgba(24,12,20,0.82)']}
        style={styles.overlay}
        pointerEvents="none"
      >
        <Text style={styles.name} numberOfLines={2}>{name}</Text>
        {fact ? <Text style={styles.fact} numberOfLines={1}>{fact}</Text> : null}
      </LinearGradient>
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  tile: {
    width: LISTING_TILE_WIDTH,
    height: LISTING_TILE_HEIGHT,
    borderRadius: 18,
    overflow: 'hidden',
  },
  // Softens the blurred field so the round logo stands out from it.
  wash: { backgroundColor: 'rgba(255,255,255,0.14)' },
  logoRing: {
    position: 'absolute',
    top: 36,
    left: '50%',
    width: LOGO,
    height: LOGO,
    marginLeft: -LOGO / 2,
    borderRadius: LOGO / 2,
    borderWidth: 3,
    borderColor: 'rgba(255,255,255,0.85)',
    overflow: 'hidden',
    backgroundColor: '#FFFFFF',
  },
  logo: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute',
    top: 8,
    left: 8,
    right: 8,
    alignSelf: 'flex-start',
    flexDirection: 'row',
  },
  badgeText: {
    fontFamily: JURA,
    fontWeight: '700',
    fontSize: 10.5,
    color: '#3F1E36',
    backgroundColor: 'rgba(255,255,255,0.92)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 100,
    overflow: 'hidden',
  },
  overlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: 30,
    paddingHorizontal: 10,
    paddingBottom: 10,
  },
  name: { fontFamily: BAKBAK, fontSize: 14, lineHeight: 17, color: '#FFFFFF' },
  fact: { fontFamily: JURA, fontWeight: '700', fontSize: 11.5, lineHeight: 15, color: 'rgba(255,255,255,0.88)', marginTop: 2 },
});
