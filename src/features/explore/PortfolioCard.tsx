import React, { useRef, useEffect, useCallback, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Animated,
} from 'react-native';
import { PressableScale } from '../../components/PressableScale';
import type { ViewInstance } from 'react-native';
// expo-image instead of RN's Image — Explore's masonry grid is unvirtualized
// (every card mounts at once, see MasonryGrid.tsx), so disk/memory caching
// matters even more here than elsewhere: without it, every image on every
// visit to the same feed re-downloads from network from scratch.
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../contexts/ThemeContext';
import { useBookmarkStore } from '../../stores/useBookmarkStore';
import { useCollectionsStore } from '../../stores/useCollectionsStore';
import { PortfolioItem } from '../../types/providers';
import TabIcon from '../../components/TabIcon';
import { dimensions } from '../../constants/PlatformDimensions';
import { CircleStack } from '../../components/CircleStack';

interface PortfolioCardProps {
  item: PortfolioItem;
  columnWidth: number;
  // The exact pixel height MasonryGrid reserved for this card. Supplied by
  // the screen rather than recomputed here, because the reserved slot and
  // the rendered box must be identical (see masonryHeight.ts) and only the
  // screen has the measured-ratio cache that resolves a real ratio for
  // service/provider photos.
  imageHeight: number;
  onPress: (item: PortfolioItem) => void;
  index: number;
  // Coach-mark targets. Supplied for exactly one card in the Explore feed
  // (see ExploreScreen's tourCardId) so the first-visit tour can spotlight a
  // real heart button and a real price badge, rather than a guessed rect.
  // Every other card gets neither and is unaffected.
  heartRef?: React.RefObject<ViewInstance | null>;
  priceRef?: React.RefObject<ViewInstance | null>;
  // After a heart, slide up Explore's "Add to a collection" bar. Only the
  // Explore grid draws that bar, so other screens leave this off.
  offersCollections?: boolean;
  // Off for a card a collection's look is flying onto: the look is its
  // entrance. Only read when the card mounts, so the memo below skips it.
  entrance?: boolean;
  // Overrides the fade-in's wait, for cards that arrive after a collection's
  // looks have landed and should follow straight on. Read on mount only.
  entranceDelayMs?: number;
  // Told once this card's fade-in starts, so a grid that unmounts cards
  // scrolled far away (Explore's MasonryGrid) can mount them again later
  // without the fade-in playing a second time.
  onEntrance?: (itemId: string) => void;
}

const PortfolioCardInner = ({ item, columnWidth, imageHeight, onPress, index, heartRef, priceRef, offersCollections = false, entrance = true, entranceDelayMs, onEntrance }: PortfolioCardProps) => {
  const { theme, palette: P } = useTheme();
  // Blue-grey secondary — the highlight for the saved-heart and category chip
  // over photos. Hat-aware via palette; on the client hat this is the blue-grey
  // secondary, on the provider hat it falls back to that hat's own accent.
  const HIGHLIGHT_COLOR = P.secondary;
  // A short entrance on the initial viewport keeps the intended polish.
  // Animating every offscreen card in an unvirtualized masonry ScrollView
  // creates dozens of native animation nodes for work the user cannot see.
  // Decided once, when the card mounts: a later render (its photo's real
  // ratio arriving, say) must not cut a fade-in short or start another.
  const [shouldAnimate] = useState(() => entrance && index < 10);
  const fadeAnim = useRef(new Animated.Value(shouldAnimate ? 0 : 1)).current;
  const slideAnim = useRef(new Animated.Value(shouldAnimate ? 30 : 0)).current;
  const { isPortfolioSaved, savePortfolioItem, unsavePortfolioItem } = useBookmarkStore();

  const isSaved = isPortfolioSaved(item.id);
  // aspectRatio is stored as width/height, so height = width / ratio.

  const [delay] = useState(() => entranceDelayMs ?? (index % 10) * 80);
  useEffect(() => {
    if (!shouldAnimate) {
      fadeAnim.setValue(1);
      slideAnim.setValue(0);
      return;
    }
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 400,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 400,
        delay,
        useNativeDriver: true,
      }),
    ]).start();
    onEntrance?.(item.id);
    // Mount-only: shouldAnimate and delay are fixed at mount, and a new
    // onEntrance identity must not replay the fade.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [delay, fadeAnim, shouldAnimate, slideAnim]);

  const handleBookmark = useCallback(() => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    if (isSaved) {
      unsavePortfolioItem(item.id);
    } else {
      savePortfolioItem(item.id);
      if (offersCollections) useCollectionsStore.getState().offerFor(item.id, 'explore');
    }
  }, [isSaved, item.id, offersCollections, savePortfolioItem, unsavePortfolioItem]);

  return (
    <Animated.View
      style={[
        styles.container,
        {
          opacity: fadeAnim,
          transform: [{ translateY: slideAnim }],
        },
      ]}
    >
      <PressableScale
        onPress={() => onPress(item)}
        style={[
          styles.card,
          {
            backgroundColor: theme.cardBackground,
            borderRadius: dimensions.card.smallBorderRadius,
          },
        ]}
      >
        {/* Image */}
        {/* item.image is typed as RN's ImageSourcePropType (broad union) but
            is always constructed as { uri: string } (see ExploreScreen.tsx's
            mapDb*ToCard helpers) — narrowed here since expo-image's stricter
            ImageSource type doesn't structurally match the wider RN union
            under exactOptionalPropertyTypes. */}
        <Image
          source={{ uri: (item.image as { uri: string }).uri }}
          style={[
            styles.image,
            {
              width: '100%',
              height: imageHeight,
              borderRadius: dimensions.card.smallBorderRadius,
            },
          ]}
          contentFit="cover"
          cachePolicy="memory-disk"
          priority={index < 8 ? "high" : "normal"}
          transition={0}
        />

        {/* Gradient overlay at bottom of image */}
        <LinearGradient
          colors={['transparent', 'rgba(0,0,0,0.7)']}
          style={[
            styles.gradient,
            {
              height: imageHeight * 0.5,
              borderBottomLeftRadius: dimensions.card.smallBorderRadius,
              borderBottomRightRadius: dimensions.card.smallBorderRadius,
            },
          ]}
        />

        {/* Price badge */}
        {item.price && (
          <View ref={priceRef} collapsable={false} style={styles.priceBadge}>
            <Text style={styles.priceBadgeText}>{item.price}</Text>
          </View>
        )}

        {/* Save button — heart, standardized to match the same save/unsave
            action's icon in ImageDetailModal (was a bookmark glyph here,
            a heart there, for the identical underlying action). */}
        <TouchableOpacity
          ref={heartRef}
          style={styles.bookmarkButton}
          onPress={handleBookmark}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <TabIcon
            name="heart"
            size={16}
            // HIGHLIGHT_COLOR (pale blue-grey, same as the category chip's fill)
            // barely reads against a photo or the unsaved white heart. Saved
            // state uses a fixed bright pink instead — the conventional
            // "favourited" colour, independent of theme/mode.
            color={isSaved ? '#FF2D78' : '#FFFFFF'}
          />
        </TouchableOpacity>

        {/* Faces of people you follow who've been here, just left of the
            heart on the same line (renders nothing otherwise). */}
        <CircleStack
          providerId={item.providerId}
          providerName={item.providerName}
          cardWidth={columnWidth}
          style={styles.circle}
        />

        {/* Bottom overlay info */}
        <View style={styles.overlay}>
          {/* Category chip — the blue-grey secondary fill (always pale, both
              modes) needs a fixed dark label; plum ties the two colours together */}
          <View style={[styles.categoryChip, { backgroundColor: HIGHLIGHT_COLOR }]}>
            <Text style={[styles.categoryText, { color: '#3F1E36' }]}>{item.category}</Text>
          </View>

          {/* Provider name */}
          {item.providerName && (
            <Text style={styles.providerName} numberOfLines={1}>
              {item.providerName}
            </Text>
          )}
        </View>
      </PressableScale>
    </Animated.View>
  );
};

export const PortfolioCard = React.memo(PortfolioCardInner, (prev, next) => {
  return (
    prev.item.id === next.item.id &&
    prev.columnWidth === next.columnWidth &&
    // Must be compared: imageHeight changes when the photo's true ratio is
    // measured (see useMeasuredAspectRatios), and without this the card
    // would keep rendering at its initial placeholder height while the
    // grid's packer had already re-laid-out around the corrected one.
    prev.imageHeight === next.imageHeight &&
    prev.index === next.index &&
    // Ref objects are stable per screen, so this only differs when the tour
    // target moves to a different card — which must re-render both the card
    // losing the refs and the one gaining them.
    prev.heartRef === next.heartRef &&
    prev.priceRef === next.priceRef &&
    prev.offersCollections === next.offersCollections
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: 2,
  },
  // elevation: 0 (Android only — the shadow* props above are iOS-only and
  // stay as-is). overflow:'hidden' + borderRadius + a non-zero elevation on
  // the same Android view is its own well-known RN bug independent of fill
  // opacity: Android clips the shadow to the same rounded outline it uses
  // for content clipping, so instead of a soft shadow fading outward it
  // collapses into a thin dark ring right at the rounded edge — most
  // visible against the flat #F0F0F0 loading placeholder before the photo
  // paints over it and hides it. Same family of bug as the ghost
  // ActionButton and the Bookings map's appointment cards, different
  // trigger (clipped-outline shadow vs. shadow bleeding through a
  // translucent fill).
  card: {
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 6,
    elevation: 0,
  },
  image: {
    backgroundColor: '#F0F0F0',
  },
  gradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  bookmarkButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(0,0,0,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  // Vertically centred on the 30px heart (top 8) and 6px to its left.
  circle: {
    position: 'absolute',
    top: 13,
    right: 44,
  },
  priceBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.55)',
  },
  priceBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'BakbakOne-Regular',
  },
  overlay: {
    position: 'absolute',
    bottom: 8,
    left: 8,
    right: 8,
  },
  categoryChip: {
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    marginBottom: 4,
  },
  categoryText: {
    fontSize: 9,
    fontWeight: '700',
    fontFamily: 'Jura-VariableFont_wght',
    letterSpacing: 0.5,
  },
  providerName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
    fontFamily: 'BakbakOne-Regular',
    textShadowColor: 'rgba(0,0,0,0.5)',
    textShadowOffset: { width: 0, height: 1 },
    textShadowRadius: 3,
  },
});
