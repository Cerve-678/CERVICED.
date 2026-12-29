// Home's Male services and Kids services, drawn unlike each other and unlike
// the rails around them (owner, 2026-12-29: "a visual difference between men
// and kids"):
//
// - Male services: a plain list card with a slate edge down its left side,
//   one row per artist.
// - Kids services: a soft panel of round, bright bubbles, swiped sideways.

import React, { memo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { AppTheme } from '../../constants/theme';
import { LogoCircle } from '../../components/FramedLogo';
import type { LogoFraming } from '../../types/database';
import { initialsFor } from '../social/presentation';

export interface AudienceItem {
  id: string;
  name: string;
  logoUri: string | null;
  logoFraming: LogoFraming | null;
  /** "Not on CERVICED yet", or null for an artist on CERVICED. */
  note: string | null;
}

/** Rows the Male list shows before View all. */
export const MALE_LIST_ROWS = 4;

const SLATE = { light: '#3B4658', dark: '#9FB3CF' } as const;
const KIDS_PANEL = { light: '#FBE3EC', dark: '#2A2233' } as const;
const KIDS_INK = { light: '#6E2B45', dark: '#F3BECF' } as const;
const KIDS_BUBBLES = ['#F3BECF', '#C0E2CA', '#BAD3EF', '#F6E3A8'] as const;
const KIDS_BUBBLE_INK = ['#6E2B45', '#275A3B', '#24456F', '#5C4033'] as const;

interface SectionProps<T extends AudienceItem> {
  title: string;
  viewAllLabel: string;
  viewLessLabel: string;
  items: readonly T[];
  onItemPress: (item: T) => void;
  P: AppTheme;
  isDark: boolean;
  titleStyle: object;
  viewAllStyle: object;
}

function MaleServicesListInner<T extends AudienceItem>({ title, viewAllLabel, viewLessLabel, items, onItemPress, P, isDark, titleStyle, viewAllStyle }: SectionProps<T>) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? items : items.slice(0, MALE_LIST_ROWS);
  const slate = isDark ? SLATE.dark : SLATE.light;
  return (
    <View>
      <View style={styles.header}>
        <Text style={[titleStyle, { color: P.text }]}>{title}</Text>
        {items.length > MALE_LIST_ROWS ? (
          <TouchableOpacity onPress={() => setExpanded(value => !value)} activeOpacity={0.7} accessibilityRole="button">
            <Text style={[viewAllStyle, { color: P.sub }]}>{expanded ? viewLessLabel : viewAllLabel}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={[styles.list, { backgroundColor: P.card, borderColor: P.border, borderLeftColor: slate }]}>
        {shown.map((item, i) => (
          <TouchableOpacity
            key={item.id}
            style={[styles.row, i < shown.length - 1 && { borderBottomColor: P.border, borderBottomWidth: StyleSheet.hairlineWidth }]}
            onPress={() => onItemPress(item)}
            activeOpacity={0.7}
            accessibilityRole="button"
          >
            <View style={[styles.square, { backgroundColor: P.surface }]}>
              {item.logoUri ? (
                <LogoCircle uri={item.logoUri} framing={item.logoFraming} style={styles.squareImage} />
              ) : (
                <Text style={[styles.squareInitials, { color: slate }]}>{initialsFor(item.name)}</Text>
              )}
            </View>
            <View style={styles.rowText}>
              <Text style={[styles.rowName, { color: P.text }]} numberOfLines={1}>{item.name}</Text>
              {item.note ? <Text style={[styles.rowNote, { color: P.sub }]} numberOfLines={1}>{item.note}</Text> : null}
            </View>
            <Text style={[styles.chevron, { color: P.sub }]}>›</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}
export const MaleServicesList = memo(MaleServicesListInner) as typeof MaleServicesListInner;

function KidsServicesPanelInner<T extends AudienceItem>({ title, viewAllLabel, viewLessLabel, items, onItemPress, P, isDark, titleStyle, viewAllStyle }: SectionProps<T>) {
  const [expanded, setExpanded] = useState(false);
  const ink = isDark ? KIDS_INK.dark : KIDS_INK.light;
  const bubbles = items.map((item, i) => (
    <TouchableOpacity key={item.id} style={styles.bubbleItem} onPress={() => onItemPress(item)} activeOpacity={0.7} accessibilityRole="button">
      <View style={[styles.bubble, { backgroundColor: KIDS_BUBBLES[i % KIDS_BUBBLES.length] }]}>
        {item.logoUri ? (
          <LogoCircle uri={item.logoUri} framing={item.logoFraming} style={styles.bubbleImage} />
        ) : (
          <Text style={[styles.bubbleInitials, { color: KIDS_BUBBLE_INK[i % KIDS_BUBBLE_INK.length] }]}>{initialsFor(item.name)}</Text>
        )}
      </View>
      <Text style={[styles.bubbleName, { color: P.text }]} numberOfLines={1}>{item.name}</Text>
      {item.note ? <Text style={[styles.bubbleNote, { color: P.sub }]} numberOfLines={1}>{item.note}</Text> : null}
    </TouchableOpacity>
  ));
  return (
    <View style={[styles.panel, { backgroundColor: isDark ? KIDS_PANEL.dark : KIDS_PANEL.light }]}>
      <View style={[styles.header, styles.panelHeader]}>
        <Text style={[titleStyle, { color: ink }]}>{title}</Text>
        <TouchableOpacity onPress={() => setExpanded(value => !value)} activeOpacity={0.7} accessibilityRole="button">
          <Text style={[viewAllStyle, { color: ink }]}>{expanded ? viewLessLabel : viewAllLabel}</Text>
        </TouchableOpacity>
      </View>
      {expanded ? (
        <View style={[styles.bubbleGrid, styles.panelInset]}>{bubbles}</View>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[styles.bubbleRail, styles.panelInset]} nestedScrollEnabled>
          {bubbles}
        </ScrollView>
      )}
    </View>
  );
}
export const KidsServicesPanel = memo(KidsServicesPanelInner) as typeof KidsServicesPanelInner;

const BUBBLE = 84;

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  list: {
    borderRadius: 20,
    borderCurve: 'continuous',
    borderWidth: StyleSheet.hairlineWidth,
    borderLeftWidth: 4,
    overflow: 'hidden',
  },
  row: {
    height: 76,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  square: {
    width: 52,
    height: 52,
    borderRadius: 12,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  squareImage: {
    width: 52,
    height: 52,
    borderRadius: 12,
  },
  squareInitials: {
    fontSize: 16,
    fontWeight: '700',
  },
  rowText: {
    flex: 1,
    minWidth: 0,
  },
  rowName: {
    fontSize: 17,
    fontWeight: '600',
  },
  rowNote: {
    fontSize: 13,
    marginTop: 1,
  },
  chevron: {
    fontSize: 22,
    fontWeight: '300',
  },
  panel: {
    borderRadius: 28,
    borderCurve: 'continuous',
    paddingVertical: 18,
  },
  panelHeader: {
    paddingHorizontal: 18,
  },
  panelInset: {
    paddingHorizontal: 18,
  },
  bubbleRail: {
    gap: 14,
  },
  bubbleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  bubbleItem: {
    width: BUBBLE,
    alignItems: 'center',
  },
  bubble: {
    width: BUBBLE,
    height: BUBBLE,
    borderRadius: BUBBLE / 2,
    borderWidth: 4,
    borderColor: '#FFFFFF',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  bubbleImage: {
    width: BUBBLE - 8,
    height: BUBBLE - 8,
    borderRadius: (BUBBLE - 8) / 2,
  },
  bubbleInitials: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 20,
  },
  bubbleName: {
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
    textAlign: 'center',
  },
  bubbleNote: {
    fontSize: 11,
    textAlign: 'center',
  },
});
