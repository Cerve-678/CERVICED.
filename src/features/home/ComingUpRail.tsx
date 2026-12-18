// Home's "Coming up" cards (option A of the 2026-12-18 mockup): one card per
// upcoming booking, scrolling sideways, soonest first. Tapping a card opens
// that booking on the Bookings tab.

import React, { memo, useCallback } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { AppTheme } from '../../constants/theme';
import { ProviderLogoCircle } from '../providers/ProviderLogoCircle';
import type { ComingUpCard } from './comingUp';

interface Props {
  cards: readonly ComingUpCard[];
  onCardPress: (bookingId: string) => void;
  P: AppTheme;
}

const CARD_WIDTH = 258;

const Card = memo(function Card({ card, onCardPress, P }: { card: ComingUpCard; onCardPress: (bookingId: string) => void; P: AppTheme }) {
  const handlePress = useCallback(() => onCardPress(card.id), [card.id, onCardPress]);
  return (
    <TouchableOpacity
      style={[styles.card, { backgroundColor: P.card, borderColor: P.border }]}
      onPress={handlePress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={[card.providerName, card.serviceName, card.when, card.soon].filter(Boolean).join(', ')}
    >
      <View style={styles.topRow}>
        {card.logoUri ? (
          <ProviderLogoCircle providerId={card.providerId} uri={card.logoUri} style={styles.logo} />
        ) : (
          <View style={[styles.logo, styles.initialsCircle, { backgroundColor: P.accent }]}>
            <Text style={[styles.initialsText, { color: P.onAccent }]}>{card.initials}</Text>
          </View>
        )}
        <View style={styles.names}>
          <Text style={[styles.providerName, { color: P.text }]} numberOfLines={1}>{card.providerName}</Text>
          <Text style={[styles.serviceName, { color: P.sub }]} numberOfLines={1}>{card.serviceName}</Text>
        </View>
      </View>
      <View style={styles.bottomRow}>
        <Text style={[styles.when, { color: P.accentText }]} numberOfLines={1}>{card.when}</Text>
        {card.soon ? (
          <View style={[styles.soonPill, { backgroundColor: P.accentDim }]}>
            <Text style={[styles.soonText, { color: P.accentText }]} numberOfLines={1}>{card.soon}</Text>
          </View>
        ) : null}
      </View>
    </TouchableOpacity>
  );
});

export const ComingUpRail = memo(function ComingUpRail({ cards, onCardPress, P }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.rail}
      decelerationRate="fast"
      snapToInterval={CARD_WIDTH + 12}
      snapToAlignment="start"
    >
      {cards.map(card => (
        <Card key={card.id} card={card} onCardPress={onCardPress} P={P} />
      ))}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  rail: {
    gap: 12,
  },
  card: {
    width: CARD_WIDTH,
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 12,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 20,
    overflow: 'hidden',
  },
  initialsCircle: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontSize: 14,
    fontWeight: '700',
  },
  names: {
    flex: 1,
    minWidth: 0,
  },
  providerName: {
    fontSize: 15,
    fontWeight: '600',
  },
  serviceName: {
    fontSize: 13,
    marginTop: 1,
  },
  bottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  when: {
    flexShrink: 1,
    fontSize: 14,
    fontWeight: '600',
  },
  soonPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  soonText: {
    fontSize: 11,
    fontWeight: '600',
  },
});
