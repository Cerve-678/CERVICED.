// Home's Male services and Kids services, drawn unlike each other and unlike
// the rails around them (owner, 2026-12-29: "a visual difference between men
// and kids"):
//
// - Male services: a plain list card with a slate edge down its left side,
//   one row per artist.
// - Kids services: a soft panel of round, bright bubbles, swiped sideways.

import React, { memo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SectionHead } from './MixParts';
import { mixCardShadow } from './mixStyles';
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
  seeAllLabel: string;
  showLessLabel: string;
  items: readonly T[];
  onItemPress: (item: T) => void;
  P: AppTheme;
  isDark: boolean;
}

function MaleServicesListInner<T extends AudienceItem>({ title, seeAllLabel, showLessLabel, items, onItemPress, P, isDark }: SectionProps<T>) {
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? items : items.slice(0, MALE_LIST_ROWS);
  const slate = isDark ? SLATE.dark : SLATE.light;
  return (
    <View>
      <SectionHead
        title={title}
        link={items.length > MALE_LIST_ROWS ? (expanded ? showLessLabel : seeAllLabel) : undefined}
        onLink={() => setExpanded(value => !value)}
        P={P}
      />
      <View style={[styles.list, mixCardShadow(isDark), { backgroundColor: P.card, borderLeftColor: slate }]}>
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

function KidsServicesPanelInner<T extends AudienceItem>({ title, seeAllLabel, showLessLabel, items, onItemPress, P, isDark }: SectionProps<T>) {
  const [expanded, setExpanded] = useState(false);
  // See all lays the bubbles out in as many even columns as the panel fits.
  // A fixed bubble width with gaps used to leave the last column empty down
  // the right-hand side when a fourth one didn't quite fit.
  const [gridWidth, setGridWidth] = useState(0);
  const columns = Math.max(1, Math.floor((gridWidth + BUBBLE_GAP) / (BUBBLE + BUBBLE_GAP)));
  const cellWidth = gridWidth > 0 ? gridWidth / columns : BUBBLE;
  const ink = isDark ? KIDS_INK.dark : KIDS_INK.light;
  const bubbles = items.map((item, i) => (
    <TouchableOpacity key={item.id} style={[styles.bubbleItem, expanded && { width: cellWidth }]} onPress={() => onItemPress(item)} activeOpacity={0.7} accessibilityRole="button">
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
      <View style={styles.panelInset}>
        <SectionHead
          title={title}
          link={expanded ? showLessLabel : seeAllLabel}
          onLink={() => setExpanded(value => !value)}
          P={P}
          titleColour={ink}
          linkColour={ink}
          titleFont="BakbakOne-Regular"
        />
      </View>
      {expanded ? (
        <View style={styles.panelInset}>
          <View style={styles.bubbleGrid} onLayout={event => setGridWidth(event.nativeEvent.layout.width)}>{bubbles}</View>
        </View>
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
const BUBBLE_GAP = 14;

const styles = StyleSheet.create({
  list: {
    borderRadius: 20,
    borderCurve: 'continuous',
    borderLeftWidth: 4,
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
    paddingVertical: 20,
  },
  panelInset: {
    paddingHorizontal: 18,
  },
  bubbleRail: {
    gap: BUBBLE_GAP,
  },
  bubbleGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: BUBBLE_GAP,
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
