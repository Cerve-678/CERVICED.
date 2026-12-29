// Home's Beauty Profile and Maintenance, side by side and small (owner,
// 2026-12-29: kept from the "organised" design; the profile mustn't take up
// the top of Home). The profile card shows how complete it is, overall and
// per section; the maintenance card the next few things due, an overdue one
// in red. Either card fills the row on its own when the other has nothing.

import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import type { AppTheme } from '../../constants/theme';
import { tr } from '../../i18n/translate';
import { CATEGORY_ORDER, type BeautyProfileStats } from '../../utils/beautyProfileStats';
import type { MaintenancePillCard } from './maintenancePills';

/** Things the maintenance card lists at most. */
export const UPKEEP_ROWS = 3;

interface Props {
  stats: BeautyProfileStats | null;
  upkeep: readonly MaintenancePillCard[];
  onOpenProfile: () => void;
  onOpenItem: (itemId: string) => void;
  P: AppTheme;
  /** Overdue / today, in the app's own "needs you" red. */
  urgentColour: string;
  /** The ring's colour on the track. */
  ringColour: string;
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

export const ProfileUpkeepPair = memo(function ProfileUpkeepPair({ stats, upkeep, onOpenProfile, onOpenItem, P, urgentColour, ringColour }: Props) {
  const rows = upkeep.slice(0, UPKEEP_ROWS);
  return (
    <View style={styles.row}>
      {stats ? (
        <TouchableOpacity
          style={[styles.card, { backgroundColor: P.card, borderColor: P.border }]}
          onPress={onOpenProfile}
          activeOpacity={0.7}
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
              <Text style={[styles.cardSub, { color: P.sub }]} numberOfLines={1}>
                {tr('beautyProfile.sectionsStarted', { started: stats.categoriesStarted, total: stats.categoriesTotal })}
              </Text>
            </View>
          </View>
          <View style={styles.miniRings}>
            {CATEGORY_ORDER.map(key => (
              <Ring key={key} size={20} stroke={3} percent={stats.byCategory[key].percent} track={P.sep} colour={stats.byCategory[key].complete ? P.accent : ringColour} />
            ))}
          </View>
        </TouchableOpacity>
      ) : null}

      {rows.length > 0 ? (
        <View style={[styles.card, { backgroundColor: P.card, borderColor: P.border }]}>
          <Text style={[styles.cardTitle, { color: P.text }]} numberOfLines={1}>{tr('maintenance.title')}</Text>
          {rows.map(item => (
            <TouchableOpacity
              key={item.id}
              style={styles.upkeepRow}
              onPress={() => onOpenItem(item.id)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`${item.title}, ${item.when}`}
            >
              <Text style={[styles.upkeepName, { color: P.text }]} numberOfLines={1}>{item.title}</Text>
              <Text style={[styles.upkeepWhen, { color: item.urgent ? urgentColour : P.sub }]} numberOfLines={1}>{item.when}</Text>
            </TouchableOpacity>
          ))}
        </View>
      ) : null}
    </View>
  );
});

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
    borderWidth: StyleSheet.hairlineWidth,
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
  miniRings: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  upkeepRow: {
    gap: 1,
  },
  upkeepName: {
    fontSize: 13,
  },
  upkeepWhen: {
    fontSize: 13,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
});
