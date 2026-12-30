// Home's Beauty Profile and Maintenance, side by side and small (owner,
// 2026-12-29: kept from the "organised" design; the profile mustn't take up
// the top of Home). The profile card shows how complete it is, overall and
// per section, with the client's own look ("Glam & Dewy") and the sections
// they still have to fill in (owner, 2026-12-30); the maintenance card the
// next few things due, an overdue one
// in red. Either card fills the row on its own when the other has nothing.
// Drawn to the "the mix" mockup: the look sections' rings in one row, and Due soon
// with a bar under each thing showing how far through its gap it is.

import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PressableScale } from '../../components/PressableScale';
import Svg, { Circle } from 'react-native-svg';
import type { AppTheme } from '../../constants/theme';
import { tr } from '../../i18n/translate';
import { CATEGORY_ORDER, categoryName, type BeautyProfileStats } from '../../utils/beautyProfileStats';
import type { CategoryKey } from '../../types/beautyProfile';
import type { MaintenancePillCard } from './maintenancePills';
import { mixCardShadow } from './mixStyles';

/**
 * The sections that get a small ring on Home: the five about your look
 * (owner, 2026-12-30: fewer of the small circles). All nine sections still
 * count towards the big ring's percentage, and all of them are on the Beauty
 * Profile page itself.
 */
export const HOME_RING_SECTIONS: readonly CategoryKey[] = ['skin', 'hair', 'nails', 'lashesBrows', 'makeup'];

/** Things the maintenance card lists at most. */
export const UPKEEP_ROWS = 3;

/** Sections the "Still to do" line names before it says "and N more". */
const TO_DO_NAMED = 2;

/** The sections not yet filled in, in the Beauty Profile's own order. */
export function profileToDo(stats: BeautyProfileStats): CategoryKey[] {
  return CATEGORY_ORDER.filter(key => !stats.byCategory[key].complete);
}

/** "Still to do: Health & safety, Nails and 3 more", or "All filled in". */
export function profileToDoLine(stats: BeautyProfileStats): string {
  const left = profileToDo(stats);
  if (left.length === 0) return tr('discover.home.profileAllDone');
  const named = left.slice(0, TO_DO_NAMED).map(key => categoryName(key, tr)).join(', ');
  const rest = left.length - TO_DO_NAMED;
  const sections = rest > 0 ? tr('discover.home.profileToDoMore', { sections: named, count: rest }) : named;
  return tr('discover.home.profileToDo', { sections });
}

interface Props {
  stats: BeautyProfileStats | null;
  /** Their look in two of their own answers ("Glam & Dewy"), when there are any. */
  look: string | null;
  upkeep: readonly MaintenancePillCard[];
  onOpenProfile: () => void;
  onOpenItem: (itemId: string) => void;
  /** The card's title opens Maintenance as a whole. */
  onOpenMaintenance: () => void;
  P: AppTheme;
  /** Overdue / today, in the app's own "needs you" red. */
  urgentColour: string;
  /** The ring's colour on the track. */
  ringColour: string;
  isDark: boolean;
}

function Ring({ size, stroke, percent, track, colour }: { size: number; stroke: number; percent: number; track: string; colour: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const filled = (Math.max(0, Math.min(100, percent)) / 100) * c;
  return (
    <Svg width={size} height={size}>
      <Circle cx={size / 2} cy={size / 2} r={r} stroke={track} strokeWidth={stroke} fill="none" />
      {filled > 0 ? (
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colour}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={`${filled} ${c}`}
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      ) : null}
    </Svg>
  );
}

export const ProfileUpkeepPair = memo(function ProfileUpkeepPair({ stats, look, upkeep, onOpenProfile, onOpenItem, onOpenMaintenance, P, urgentColour, ringColour, isDark }: Props) {
  const rows = upkeep.slice(0, UPKEEP_ROWS);
  return (
    <View style={styles.row}>
      {stats ? (
        <PressableScale
          style={[styles.card, mixCardShadow(isDark), { backgroundColor: P.card }]}
          onPress={onOpenProfile}
          accessibilityRole="button"
          accessibilityLabel={`${tr('profile.forYou.beauty.title')}, ${stats.overallPercent}%`}
        >
          <View style={styles.profileTop}>
            <View style={styles.bigRing}>
              <Ring size={56} stroke={7} percent={stats.overallPercent} track={P.sep} colour={ringColour} />
              <View style={styles.ringCentre}>
                <Text style={[styles.ringText, { color: P.text }]}>{stats.overallPercent}%</Text>
              </View>
            </View>
            <View style={styles.profileNames}>
              <Text style={[styles.cardTitle, { color: P.text }]} numberOfLines={1}>{tr('profile.forYou.beauty.title')}</Text>
              {look ? (
                <Text style={[styles.cardLook, { color: P.text }]} numberOfLines={2}>{look}</Text>
              ) : (
                <Text style={[styles.cardSub, { color: P.sub }]} numberOfLines={1}>
                  {tr('beautyProfile.sectionsStarted', { started: stats.categoriesStarted, total: stats.categoriesTotal })}
                </Text>
              )}
            </View>
          </View>
          <View style={styles.miniRings}>
            {HOME_RING_SECTIONS.map(key => (
              <Ring key={key} size={MINI_RING} stroke={3} percent={stats.byCategory[key].percent} track={P.sep} colour={stats.byCategory[key].complete ? P.accent : ringColour} />
            ))}
          </View>
          <Text style={[styles.cardSub, { color: P.sub }]} numberOfLines={2}>{profileToDoLine(stats)}</Text>
        </PressableScale>
      ) : null}

      {rows.length > 0 ? (
        <View style={[styles.card, mixCardShadow(isDark), { backgroundColor: P.card }]}>
          <TouchableOpacity onPress={onOpenMaintenance} activeOpacity={0.7} accessibilityRole="button" hitSlop={8}>
            <Text style={[styles.cardTitle, { color: P.text }]} numberOfLines={1}>{tr('discover.home.dueSoon')}</Text>
          </TouchableOpacity>
          {rows.map(item => (
            <TouchableOpacity
              key={item.id}
              style={styles.upkeepRow}
              onPress={() => onOpenItem(item.id)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, ${item.when}`}
            >
              <View style={styles.upkeepLine}>
                <Text style={[styles.upkeepName, { color: P.text }]} numberOfLines={1}>{item.title}</Text>
                <Text style={[styles.upkeepWhen, { color: item.urgent ? urgentColour : P.text }]} numberOfLines={1}>{item.when}</Text>
              </View>
              {item.progressPercent != null ? (
                <View style={[styles.bar, { backgroundColor: P.sep }]}>
                  <View style={[styles.bar, { width: `${Math.max(0, Math.min(100, item.progressPercent))}%`, backgroundColor: item.urgent ? urgentColour : ringColour }]} />
                </View>
              ) : null}
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  );
});

/** Small enough that every section's ring fits on one line of a half-width card. */
const MINI_RING = 16;

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    flex: 1,
    minWidth: 0,
    borderRadius: 20,
    borderCurve: 'continuous',
    padding: 16,
    gap: 12,
  },
  profileTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  bigRing: {
    width: 56,
    height: 56,
  },
  ringCentre: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringText: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 14,
  },
  profileNames: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
  },
  cardSub: {
    fontSize: 12,
    marginTop: 1,
  },
  cardLook: {
    fontSize: 13,
    fontWeight: '500',
    marginTop: 1,
  },
  miniRings: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  upkeepRow: {
    gap: 6,
  },
  upkeepLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 6,
  },
  upkeepName: {
    flex: 1,
    fontSize: 13,
  },
  bar: {
    height: 5,
    borderRadius: 3,
  },
  upkeepWhen: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
