// Home's occasion panel (owner, 2026-12-30; inspired by a "Celebrate New
// Year" panel): one full-width panel in the occasion's colour, titled with its
// name, holding cards that swipe sideways. Each card is one treatment, with
// an arrow to Search for it, and a 2×2 grid of looks to book: a real service
// photo, its price, the artist and a +. Which looks: occasionLooks.ts. Which
// occasion: src/config/occasions.ts.

import React, { memo, useCallback } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PressableScale } from '../../components/PressableScale';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import type { AppTheme } from '../../constants/theme';
import type { Occasion } from '../../config/occasions';
import type { ServiceCategory } from '../../types/database';
import { useTranslation, type TranslationKey } from '../../i18n';
import { pounds } from '../messaging/chatContext';
import { SERVICE_LABEL_KEYS } from './ServiceButton';
import { MIX_PAGE_INSET, mixCardShadow, mixText } from './mixStyles';
import type { OccasionCard, OccasionLook } from './occasionLooks';

// The plain treatment name on each card: Makeup and Skin rather than the
// pills' MUA and Aesthetics.
const CARD_TITLE_KEYS: Partial<Record<ServiceCategory, TranslationKey>> = {
  MUA: 'discover.occasion.card.mua',
  AESTHETICS: 'discover.occasion.card.aesthetics',
};

const CARD_GAP = 12;
const CARD_PADDING = 12;
const GRID_GAP = 10;
/** How much of the screen one card takes, leaving the next one peeking in. */
const CARD_SHARE = 0.84;
/** The + on each photo, bottom right. */
const PLUS = 30;

interface OccasionPanelProps {
  occasion: Occasion;
  cards: readonly OccasionCard[];
  screenWidth: number;
  onOpenTreatment: (category: ServiceCategory) => void;
  onOpenLook: (look: OccasionLook) => void;
  P: AppTheme;
  isDark: boolean;
}

export const OccasionPanel = memo(function OccasionPanel({ occasion, cards, screenWidth, onOpenTreatment, onOpenLook, P, isDark }: OccasionPanelProps) {
  const { t } = useTranslation();
  const colours = isDark ? occasion.colours.dark : occasion.colours.light;
  const cardWidth = Math.round(screenWidth * CARD_SHARE);
  const cellWidth = (cardWidth - CARD_PADDING * 2 - GRID_GAP) / 2;
  const cardTitle = (category: ServiceCategory): string => {
    const key = CARD_TITLE_KEYS[category] ?? SERVICE_LABEL_KEYS[category];
    return key ? t(key) : category;
  };
  return (
    <View style={[styles.panel, { backgroundColor: colours.panel }]}>
      <Text style={[mixText.title, styles.title, { color: colours.ink }]} numberOfLines={1} accessibilityRole="header">
        {t(occasion.nameKey)}
      </Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        nestedScrollEnabled
        decelerationRate="fast"
        snapToInterval={cardWidth + CARD_GAP}
        snapToAlignment="start"
        contentContainerStyle={styles.rail}
      >
        {cards.map(card => (
          <View key={card.category} style={[styles.card, mixCardShadow(isDark), { width: cardWidth, backgroundColor: P.card }]}>
            <TouchableOpacity
              style={styles.cardHead}
              onPress={() => onOpenTreatment(card.category)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={cardTitle(card.category)}
              hitSlop={6}
            >
              <Text style={[styles.cardTitle, { color: P.text }]} numberOfLines={1}>{cardTitle(card.category)}</Text>
              <Ionicons name="arrow-forward" size={20} color={P.text} />
            </TouchableOpacity>
            <View style={styles.grid}>
              {card.looks.map(look => (
                <LookCell key={look.serviceId} look={look} width={cellWidth} onOpen={onOpenLook} bookLabel={t('discover.image.bookNow')} P={P} />
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </View>
  );
});

const LookCell = memo(function LookCell({ look, width, onOpen, bookLabel, P }: {
  look: OccasionLook;
  width: number;
  onOpen: (look: OccasionLook) => void;
  bookLabel: string;
  P: AppTheme;
}) {
  const open = useCallback(() => onOpen(look), [onOpen, look]);
  const price = pounds(look.price);
  const photoHeight = Math.round(width * 0.8);
  return (
    <View style={{ width }}>
      <PressableScale onPress={open} accessibilityRole="button" accessibilityLabel={`${look.artistName}, ${price}`}>
        <View style={[styles.photo, { height: photoHeight, backgroundColor: P.surface }]}>
          <Image source={{ uri: look.photoUri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={0} />
        </View>
        <Text style={[styles.price, { color: P.text }]} numberOfLines={1}>{price}</Text>
        <Text style={[styles.artist, { color: P.sub }]} numberOfLines={1}>{look.artistName}</Text>
      </PressableScale>
      <TouchableOpacity
        style={[styles.plus, { top: photoHeight - PLUS - 6, backgroundColor: P.card }]}
        onPress={open}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${bookLabel}, ${look.artistName}, ${price}`}
        hitSlop={6}
      >
        <Ionicons name="add" size={20} color={P.text} />
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  panel: {
    // Full width: out past Home's page padding to the screen's edges.
    marginHorizontal: -MIX_PAGE_INSET,
    paddingVertical: 20,
  },
  title: {
    paddingHorizontal: MIX_PAGE_INSET,
    marginBottom: 14,
  },
  rail: {
    paddingHorizontal: MIX_PAGE_INSET,
    gap: CARD_GAP,
  },
  card: {
    borderRadius: 20,
    borderCurve: 'continuous',
    padding: CARD_PADDING,
  },
  cardHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  cardTitle: {
    flex: 1,
    fontSize: 18,
    fontWeight: '700',
    marginRight: 8,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    columnGap: GRID_GAP,
    rowGap: 12,
  },
  photo: {
    borderRadius: 12,
    borderCurve: 'continuous',
    overflow: 'hidden',
  },
  price: {
    fontSize: 14,
    fontWeight: '700',
    marginTop: 6,
  },
  artist: {
    fontSize: 12,
    marginTop: 1,
  },
  plus: {
    position: 'absolute',
    right: 6,
    width: PLUS,
    height: PLUS,
    borderRadius: PLUS / 2,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.15,
    shadowRadius: 3,
    elevation: 2,
  },
});
