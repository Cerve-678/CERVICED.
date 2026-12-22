import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { tr } from '../../i18n';
import { useTheme } from '../../contexts/ThemeContext';
import { LOGO_CARD_SIZES } from '../../utils/logoFraming';
import type { LogoFraming, ServiceCategory } from '../../types/database';
import { ProviderLogoField } from './ProviderCard';

/**
 * Option A, "Wide", from the Home card family mockup, used by Top rated
 * (owner, 2026-12-22: "the second option but in the card design you made
 * recently"). The provider's own wide logo, in the framing they set for
 * Home's large cards, sits on top; under it a strip carries the name with
 * the rating on the right, then area · distance, then what they do. One
 * card with a 20pt radius, a hairline border and a warm shadow, so the row
 * reads as cards rather than loose logos.
 */

const BAKBAK = 'BakbakOne-Regular';
const JURA = 'Jura-VariableFont_wght';
const FIELD = LOGO_CARD_SIZES.large;
const RADIUS = 20;

/** The category names Home can show; the rest leave the line out. */
const CATEGORY_KEY: Partial<Record<ServiceCategory, Parameters<typeof tr>[0]>> = {
  HAIR: 'discover.category.hair',
  NAILS: 'discover.category.nails',
  LASHES: 'discover.category.lashes',
  BROWS: 'discover.category.brows',
  MUA: 'discover.category.mua',
  AESTHETICS: 'discover.category.aesthetics',
};

/** "★ 4.9 (88)": the rating to one place, with how many reviews it rests on. */
export function ratingLine(rating: number, reviewCount: number | null | undefined): string | null {
  if (!(rating > 0)) return null;
  const stars = `★ ${rating.toFixed(1)}`;
  return reviewCount && reviewCount > 0 ? `${stars} (${reviewCount})` : stars;
}

interface Props {
  provider: {
    id: string;
    name: string;
    service: string;
    logo: any;
    logoFraming: LogoFraming | null;
    rating: number;
    reviewCount?: number | undefined;
  };
  /** "Peckham · 1.2 mi"; parts that aren't known are left out. */
  fact: string | null;
  onPress: () => void;
}

export const WideProviderCard = memo<Props>(function WideProviderCard({ provider, fact, onPress }) {
  const { palette: P, isDarkMode } = useTheme();
  const rating = ratingLine(provider.rating, provider.reviewCount);
  const categoryKey = CATEGORY_KEY[provider.service as ServiceCategory];
  const category = categoryKey ? tr(categoryKey) : null;
  return (
    // The shadow sits on an outer view: the inner one clips to the radius,
    // which would cut a shadow drawn on the same view.
    <View style={[styles.shadow, isDarkMode ? styles.shadowDark : null]}>
      <TouchableOpacity
        style={[styles.card, { backgroundColor: P.card, borderColor: P.border }]}
        onPress={onPress}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel={[provider.name, rating, fact, category].filter(Boolean).join(', ')}
      >
        <ProviderLogoField provider={provider} blurStyle={styles.field} logoSlot="large" square />
        <View style={styles.body}>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: P.text }]} numberOfLines={1}>{provider.name}</Text>
            {rating ? <Text style={[styles.rating, { color: P.text }]} numberOfLines={1}>{rating}</Text> : null}
          </View>
          {fact ? <Text style={[styles.fact, { color: P.sub }]} numberOfLines={1}>{fact}</Text> : null}
          {category ? <Text style={[styles.category, { color: P.sub }]} numberOfLines={1}>{category}</Text> : null}
        </View>
      </TouchableOpacity>
    </View>
  );
});

const styles = StyleSheet.create({
  shadow: {
    width: FIELD.width,
    borderRadius: RADIUS,
    shadowColor: '#B87E92',
    // Kept light (owner, 2026-12-22: "too much shadow").
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 8,
    elevation: 1,
  },
  shadowDark: { shadowColor: '#000000', shadowOpacity: 0.22 },
  card: {
    width: FIELD.width,
    borderRadius: RADIUS,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  // The card clips the corners; the field itself stays square so the
  // provider's framing for this size lines up exactly.
  field: { width: FIELD.width, height: FIELD.height, overflow: 'hidden' },
  body: { paddingTop: 10, paddingHorizontal: 13, paddingBottom: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'baseline', gap: 8 },
  name: { flex: 1, fontFamily: BAKBAK, fontSize: 16, lineHeight: 20 },
  rating: { fontFamily: JURA, fontWeight: '700', fontSize: 12, lineHeight: 16 },
  fact: { fontFamily: JURA, fontWeight: '700', fontSize: 11.5, lineHeight: 15, marginTop: 2 },
  category: { fontSize: 11.5, lineHeight: 15, marginTop: 2 },
});
