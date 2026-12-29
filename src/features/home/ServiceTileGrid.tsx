// Home's Choose a service (owner, 2026-12-29: words only, no icons): every
// service at once as a three-column grid of plain tiles, in the client's own
// order (userLearningService). Tapping one opens that service's providers.

import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { AppTheme } from '../../constants/theme';
import { useTranslation } from '../../i18n';
import { SERVICE_LABEL_KEYS } from './ServiceButton';
import { mixCardShadow } from './mixStyles';

interface Props {
  services: readonly string[];
  onServicePress: (service: string) => void;
  P: AppTheme;
  isDark: boolean;
}

export const ServiceTileGrid = memo(function ServiceTileGrid({ services, onServicePress, P, isDark }: Props) {
  const { t } = useTranslation();
  return (
    <View style={styles.grid}>
      {services.map(service => {
        const labelKey = SERVICE_LABEL_KEYS[service];
        return (
          <TouchableOpacity
            key={service}
            style={[styles.tile, mixCardShadow(isDark), { backgroundColor: P.card }]}
            onPress={() => onServicePress(service)}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <Text style={[styles.label, { color: P.text }]} numberOfLines={1}>{labelKey ? t(labelKey) : service}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
});

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tile: {
    // Three to a row with two 10pt gaps between them.
    width: '31.5%',
    flexGrow: 1,
    height: 52,
    borderRadius: 14,
    borderCurve: 'continuous',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  label: {
    fontSize: 15,
    fontWeight: '600',
  },
});
