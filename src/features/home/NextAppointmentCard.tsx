// Home's "Coming up" card (owner's pick, 2026-12-29: the formal design's
// next-appointment card in "the mix"). The soonest booking, with its date,
// time and area set out in columns and three actions under them. Every action goes
// through the booking's own screens, so the reschedule window and chat rules
// stay in one place.

import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { AppTheme } from '../../constants/theme';
import { tr } from '../../i18n/translate';
import { ProviderLogoCircle } from '../providers/ProviderLogoCircle';
import type { ComingUpCard } from './comingUp';
import { mixCardShadow } from './mixStyles';

interface Props {
  card: ComingUpCard;
  onMessage: (card: ComingUpCard) => void;
  onChange: (card: ComingUpCard) => void;
  onDetails: (card: ComingUpCard) => void;
  P: AppTheme;
  isDark: boolean;
}

export const NextAppointmentCard = memo(function NextAppointmentCard({ card, onMessage, onChange, onDetails, P, isDark }: Props) {
  const actions = [
    { key: 'message', label: tr('discover.home.next.message'), onPress: () => onMessage(card) },
    { key: 'change', label: tr('discover.home.next.change'), onPress: () => onChange(card) },
    { key: 'details', label: tr('discover.home.next.details'), onPress: () => onDetails(card) },
  ];
  return (
    <View style={[styles.card, mixCardShadow(isDark), { backgroundColor: P.card }]}>
      <TouchableOpacity
        style={styles.top}
        onPress={() => onDetails(card)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={[card.providerName, card.serviceName, card.when, card.where, card.soon].filter(Boolean).join(', ')}
      >
        {card.logoUri ? (
          <ProviderLogoCircle providerId={card.providerId} uri={card.logoUri} style={styles.logo} />
        ) : (
          <View style={[styles.logo, styles.initials, { backgroundColor: P.accentDim }]}>
            <Text style={[styles.initialsText, { color: P.accentText }]}>{card.initials}</Text>
          </View>
        )}
        <View style={styles.names}>
          <Text style={[styles.provider, { color: P.text }]} numberOfLines={1}>{card.providerName}</Text>
          <Text style={[styles.service, { color: P.sub }]} numberOfLines={1}>{card.serviceName}</Text>
        </View>
        {card.soon ? (
          <View style={[styles.soon, { backgroundColor: P.accent }]}>
            <Text style={[styles.soonText, { color: P.onAccent }]} numberOfLines={1}>{card.soon}</Text>
          </View>
        ) : null}
      </TouchableOpacity>

      <View style={[styles.facts, { borderColor: P.border }]}>
        <View style={styles.fact}>
          <Text style={[styles.factLabel, { color: P.sub }]}>{tr('discover.home.next.date')}</Text>
          <Text style={[styles.factValue, { color: P.text }]} numberOfLines={1}>{card.day}</Text>
        </View>
        {card.time ? (
          <View style={[styles.fact, styles.factDivided, { borderLeftColor: P.border }]}>
            <Text style={[styles.factLabel, { color: P.sub }]}>{tr('discover.home.next.time')}</Text>
            <Text style={[styles.factValue, styles.tabular, { color: P.text }]} numberOfLines={1}>{card.time}</Text>
          </View>
        ) : null}
        {card.where ? (
          <View style={[styles.fact, styles.factDivided, { borderLeftColor: P.border }]}>
            <Text style={[styles.factLabel, { color: P.sub }]}>{tr('discover.home.next.where')}</Text>
            <Text style={[styles.factValue, { color: P.text }]} numberOfLines={1}>{card.where}</Text>
          </View>
        ) : null}
      </View>

      <View style={styles.actions}>
        {actions.map((action, i) => (
          <TouchableOpacity
            key={action.key}
            style={[styles.action, i > 0 && [styles.actionDivided, { borderLeftColor: P.border }]]}
            onPress={action.onPress}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Text style={[styles.actionText, { color: P.accentText }]}>{action.label}</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderCurve: 'continuous',
  },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
  },
  logo: {
    width: 44,
    height: 44,
    borderRadius: 22,
    overflow: 'hidden',
  },
  initials: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    fontSize: 15,
    fontWeight: '700',
  },
  names: {
    flex: 1,
    minWidth: 0,
  },
  provider: {
    fontSize: 17,
    fontWeight: '600',
  },
  service: {
    fontSize: 15,
    marginTop: 1,
  },
  soon: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 14,
    justifyContent: 'center',
  },
  soonText: {
    fontSize: 13,
    fontWeight: '600',
  },
  facts: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  fact: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  factDivided: {
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  factLabel: {
    fontSize: 11,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  factValue: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 2,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  actions: {
    flexDirection: 'row',
  },
  action: {
    flex: 1,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionDivided: {
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
  actionText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
