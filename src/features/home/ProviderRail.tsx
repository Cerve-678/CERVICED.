// A sideways rail of Home's rectangle provider cards (ProviderCard). Owner,
// 2026-12-29: Your providers, Male services, Trending this week and Browse
// by provider keep these rectangles rather than the mix's round logos or
// picture cards.

import React, { memo } from 'react';
import { FlatList, Platform, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { ProviderCard } from './ProviderCard';
import type { LogoCardSlot, LogoFraming } from '../../types/database';
import { tr } from '../../i18n/translate';

export interface RailProvider {
  id: string;
  name: string;
  service: string;
  logo: any;
  logoFraming?: LogoFraming | null;
  isListing?: boolean;
}

interface ProviderRailProps<T extends RailProvider> {
  providers: readonly T[];
  keyPrefix: string;
  onProviderPress: (provider: T) => void;
  cardStyle: StyleProp<ViewStyle>;
  blurStyle: StyleProp<ViewStyle>;
  /** Which of the provider's framed card shapes these cards are. */
  logoSlot: LogoCardSlot;
}

function ProviderRailInner<T extends RailProvider>({ providers, keyPrefix, onProviderPress, cardStyle, blurStyle, logoSlot }: ProviderRailProps<T>) {
  return (
    <FlatList
      horizontal
      data={providers}
      keyExtractor={provider => `${keyPrefix}-${provider.id}`}
      renderItem={({ item }) => (
        <ProviderCard
          provider={item}
          onPress={() => onProviderPress(item)}
          style={cardStyle}
          blurStyle={blurStyle}
          logoSlot={logoSlot}
          subLine={item.isListing ? tr('discover.notOnCerviced') : undefined}
          wholeLogo={item.isListing}
        />
      )}
      showsHorizontalScrollIndicator={false}
      style={styles.rail}
      initialNumToRender={4}
      maxToRenderPerBatch={4}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'}
    />
  );
}

export const ProviderRail = memo(ProviderRailInner) as typeof ProviderRailInner;

/** The two rectangle sizes: small (Your providers, Male) and large. */
export const providerRailStyles = StyleSheet.create({
  smallCard: { marginRight: 12, width: 160 },
  smallBlur: { borderRadius: 12, width: 160, height: 70, overflow: 'hidden' },
  largeCard: { width: 282, marginRight: 15 },
  largeBlur: { borderRadius: 16, width: 282, height: 147, overflow: 'hidden' },
});

const styles = StyleSheet.create({
  rail: { marginBottom: 10 },
});
