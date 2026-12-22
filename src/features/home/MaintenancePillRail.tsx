// Home's maintenance pills: one rounded pill per reminder, scrolling
// sideways, under Your Providers (maintenancePills.ts says what each shows).
// Tapping a pill opens that reminder in Maintenance.

import React, { memo, useCallback } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { AppTheme } from '../../constants/theme';
import type { MaintenancePillCard } from './maintenancePills';

interface Props {
  cards: readonly MaintenancePillCard[];
  onPillPress: (itemId: string) => void;
  P: AppTheme;
}

const PILL_WIDTH = 276;
const PILL_HEIGHT = 76;

const Pill = memo(function Pill({ card, onPillPress, P }: { card: MaintenancePillCard; onPillPress: (itemId: string) => void; P: AppTheme }) {
  const handlePress = useCallback(() => onPillPress(card.id), [card.id, onPillPress]);
  const line = card.providerName ? `${card.providerName} · ${card.when}` : card.when;
  return (
    <TouchableOpacity
      style={[styles.pill, { backgroundColor: P.card, borderColor: P.border }]}
      onPress={handlePress}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={[card.title, card.providerName, card.when].filter(Boolean).join(', ')}
    >
      <View style={[styles.badge, { backgroundColor: card.urgent ? P.accent : P.accentDim }]}>
        <Text style={[styles.badgeText, { color: card.urgent ? P.onAccent : P.accentText }]}>{card.initials}</Text>
      </View>
      <View style={styles.words}>
        <Text style={[styles.title, { color: P.text }]} numberOfLines={1}>{card.title}</Text>
        <Text style={[styles.line, { color: card.urgent ? P.accentText : P.sub }, card.urgent && styles.lineUrgent]} numberOfLines={1}>{line}</Text>
      </View>
      <Text style={[styles.chevron, { color: P.sub }]}>›</Text>
    </TouchableOpacity>
  );
});

export const MaintenancePillRail = memo(function MaintenancePillRail({ cards, onPillPress, P }: Props) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.rail}
      decelerationRate="fast"
      snapToInterval={PILL_WIDTH + 10}
      snapToAlignment="start"
    >
      {cards.map(card => (
        <Pill key={card.id} card={card} onPillPress={onPillPress} P={P} />
      ))}
    </ScrollView>
  );
});

const styles = StyleSheet.create({
  rail: {
    gap: 10,
  },
  pill: {
    width: PILL_WIDTH,
    height: PILL_HEIGHT,
    borderRadius: PILL_HEIGHT / 2,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingLeft: 12,
    paddingRight: 16,
  },
  badge: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: {
    fontSize: 14,
    fontWeight: '700',
  },
  words: {
    flex: 1,
    minWidth: 0,
    gap: 3,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
  },
  line: {
    fontSize: 12,
  },
  lineUrgent: {
    fontWeight: '600',
  },
  chevron: {
    fontSize: 22,
    fontWeight: '300',
  },
});
