// src/features/providers/HeroPhotoPicker.tsx
//
// Branding → Your Photos: the provider picks the portfolio photos their page
// style's hero opens on (Editorial 1, Snapshot 3, Hush 3; board "Branding ·
// pick the photos for any style that shows them" on
// https://claude.ai/artifact/L6KZ2rjSqidNWQ7r9sd8ee). Each pick carries the
// number of the slot it fills, in the order the hero shows them. Controlled:
// Branding keeps the picks and saves them with everything else
// (setHeroPortfolioPhotos).
//
// For the top, it can also add a photo from their phone (owner, 2026-12-20:
// a provider can choose something that isn't in their portfolio). Each photo
// added that way gets "Also show it in my portfolio" under the grid, ticked to
// start with; unticked it stays at the top only (portfolio_items.in_portfolio),
// and stays unticked. A photo added there has a minus that removes it
// (owner, 2026-12-20); the rest are removed in their portfolio.

import React, { useMemo } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Haptics from 'expo-haptics';

import { isDarkColor } from '../../constants/providerThemes';
import type { DbPortfolioItem } from '../../types/database';
import { heroPhotos, markHeroPicks, toggleHeroPhotoPick } from './heroPhotos';
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';

export function HeroPhotoPicker({
  items,
  picked,
  onChange,
  limit,
  accent,
  subColor,
  textColor,
  onAddPhoto,
  adding = false,
  inPortfolio,
  onToggleInPortfolio,
  onRemove,
}: {
  /** Their work photos, newest first. */
  items: readonly DbPortfolioItem[];
  /** The ids picked. */
  picked: readonly string[];
  onChange: (next: string[]) => void;
  /** How many the hero shows. */
  limit: number;
  accent: string;
  subColor: string;
  textColor?: string;
  /** The top's picker only: a last tile that adds a photo from their phone. */
  onAddPhoto?: () => void;
  /** A photo is uploading from that tile. */
  adding?: boolean;
  /** The photos with the "Also show it in my portfolio" tick, by id. */
  inPortfolio?: Readonly<Record<string, boolean>>;
  onToggleInPortfolio?: (id: string, next: boolean) => void;
  /** Removes a photo added here (one with the tick). */
  onRemove?: (item: DbPortfolioItem) => void;
}) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  // The slot each picked photo fills: the hero shows the picks in the order
  // they were tapped (owner, 2026-12-02).
  const slotOf = useMemo(() => {
    const marked = markHeroPicks(items, picked);
    const slots = new Map<string, number>();
    heroPhotos(marked, limit).forEach((item, index) => {
      if (item.is_featured) slots.set(item.id, index + 1);
    });
    return slots;
  }, [items, picked, limit]);
  const onAccent = isDarkColor(accent) ? '#FFFFFF' : '#1F1A1C';
  const ticked = useMemo(
    () => (inPortfolio ? items.filter(item => item.id in inPortfolio) : []),
    [items, inPortfolio],
  );

  if (items.length === 0 && !onAddPhoto) {
    return (
      <Text style={[styles.empty, { color: subColor }]}>
        {tr('discover.page.addPhotosToYourPortfolioIn')}
      </Text>
    );
  }

  return (
    <View>
      <View style={styles.grid}>
        {items.map(item => {
          const slot = slotOf.get(item.id);
          const on = slot !== undefined;
          const full = !on && picked.length >= limit;
          const removable = !!onRemove && !!inPortfolio && item.id in inPortfolio;
          return (
            <View key={item.id} style={styles.cell}>
            <TouchableOpacity
              style={[styles.tile, on && { borderColor: accent }, full && styles.tileFull]}
              activeOpacity={0.85}
              onPress={() => {
                if (full) {
                  Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(() => {});
                  return;
                }
                Haptics.selectionAsync().catch(() => {});
                onChange(toggleHeroPhotoPick(picked, item.id, limit));
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: on, disabled: full }}
              accessibilityLabel={`${item.caption ? `Portfolio photo: ${item.caption}` : 'Portfolio photo'}${on ? `, shows ${limit === 1 ? 'at the top' : `in place ${slot}`}` : ''}`}
              accessibilityHint={full ? tr('discover.page.pickedLimit', { limit }) : undefined}
            >
              <Image source={{ uri: item.image_url }} style={styles.photo} contentFit="cover" transition={0} recyclingKey={item.id} />
              <View style={[styles.badge, on ? { backgroundColor: accent, borderColor: accent } : styles.badgeOff]}>
                {on ? <Text style={[styles.badgeText, { color: onAccent }]}>{slot}</Text> : null}
              </View>
            </TouchableOpacity>
            {removable ? (
              // Beside the photo, not in it: a button inside the photo's own
              // button can't be reached with VoiceOver.
              <TouchableOpacity
                style={styles.remove}
                hitSlop={8}
                activeOpacity={0.75}
                onPress={() => {
                  Haptics.selectionAsync().catch(() => {});
                  onRemove?.(item);
                }}
                accessibilityRole="button"
                accessibilityLabel={tr('providerProfile.portfolio.removeA11y')}
              >
                <Ionicons name="remove" size={16} color="#FFFFFF" />
              </TouchableOpacity>
            ) : null}
            </View>
          );
        })}
        {onAddPhoto ? (
          <TouchableOpacity
            style={[styles.tile, styles.cell, styles.addTile, { borderColor: accent }]}
            activeOpacity={0.75}
            disabled={adding}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onAddPhoto();
            }}
            accessibilityRole="button"
            accessibilityLabel={adding ? tr('discover.page.addingYourPhoto') : tr('discover.page.addFromYourPhone')}
            accessibilityState={{ busy: adding, disabled: adding }}
          >
            {adding ? (
              <ActivityIndicator color={accent} />
            ) : (
              <>
                <Ionicons name="add" size={26} color={accent} />
                <Text style={[styles.addText, { color: accent }]}>{tr('discover.page.addFromYourPhone')}</Text>
              </>
            )}
          </TouchableOpacity>
        ) : null}
      </View>
      {ticked.map(item => {
        const on = inPortfolio?.[item.id] ?? true;
        return (
          <TouchableOpacity
            key={item.id}
            style={styles.tickRow}
            activeOpacity={0.75}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onToggleInPortfolio?.(item.id, !on);
            }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on }}
            accessibilityLabel={tr('discover.page.alsoShowInMyPortfolio')}
          >
            <Image source={{ uri: item.image_url }} style={styles.tickPhoto} contentFit="cover" transition={0} recyclingKey={item.id} />
            <View style={[styles.tickBox, on ? { backgroundColor: accent, borderColor: accent } : { borderColor: subColor }]}>
              {on ? <Ionicons name="checkmark" size={15} color={onAccent} /> : null}
            </View>
            <Text style={[styles.tickText, { color: textColor ?? subColor }]}>{tr('discover.page.alsoShowInMyPortfolio')}</Text>
          </TouchableOpacity>
        );
      })}
      <View style={styles.footer}>
        <Text style={[styles.count, { color: subColor }]}>
          {picked.length === 0 ? tr('discover.page.showingYourNewest') : tr('discover.page.pickedOf', { n: picked.length, total: limit })}
        </Text>
        {picked.length > 0 ? (
          <TouchableOpacity
            style={[styles.clear, { borderColor: accent }]}
            onPress={() => {
              Haptics.selectionAsync().catch(() => {});
              onChange([]);
            }}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={tr('discover.page.clearYourPickedPhotos')}
          >
            <Text style={[styles.clearText, { color: accent }]}>{tr('common.clear')}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { fontSize: 13, lineHeight: 18 },
  // alignItems: a stretched tile draws flat on a phone (see archGrid in ProviderProfileSections).
  grid: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', gap: 6 },
  cell: { width: '31.8%' },
  tile: { width: '100%', aspectRatio: 1, borderRadius: 12, borderWidth: 3, borderColor: 'transparent', overflow: 'hidden' },
  remove: {
    position: 'absolute', top: -6, left: -6, width: 26, height: 26, borderRadius: 13,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#2A2426', borderWidth: 2, borderColor: '#FFFFFF',
  },
  tileFull: { opacity: 0.5 },
  addTile: { borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 4, paddingHorizontal: 8 },
  addText: { fontSize: 12, lineHeight: 15, fontWeight: '600', textAlign: 'center' },
  tickRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 10, minHeight: 44 },
  tickPhoto: { width: 40, height: 40, borderRadius: 8 },
  tickBox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tickText: { flex: 1, fontSize: 14, lineHeight: 19 },
  photo: { width: '100%', height: '100%' },
  badge: {
    position: 'absolute', top: 6, right: 6, width: 24, height: 24, borderRadius: 12,
    alignItems: 'center', justifyContent: 'center', borderWidth: 2,
  },
  badgeOff: { borderColor: '#FFFFFF', backgroundColor: 'rgba(0,0,0,0.2)' },
  badgeText: { fontSize: 12, fontWeight: '700' },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, minHeight: 36 },
  count: { fontSize: 13, fontWeight: '600' },
  clear: { minHeight: 36, paddingHorizontal: 16, borderRadius: 18, borderWidth: 1, justifyContent: 'center' },
  clearText: { fontSize: 13, fontWeight: '600' },
});
