// Home's Kids services: a soft panel of round, bright bubbles, swiped
// sideways, so it never looks like Male services (owner, 2026-12-29: "a
// visual difference between men and kids"). Male services is the small
// rectangle rail in HomeScreen (features/home/ProviderRail.tsx).

import React, { memo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '../../components/PressableScale';
import { SectionHead } from './MixParts';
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
    <PressableScale key={item.id} style={[styles.bubbleItem, expanded && { width: cellWidth }]} onPress={() => onItemPress(item)} accessibilityRole="button">
      <View style={[styles.bubble, { backgroundColor: KIDS_BUBBLES[i % KIDS_BUBBLES.length] }]}>
        {item.logoUri ? (
          <LogoCircle uri={item.logoUri} framing={item.logoFraming} style={styles.bubbleImage} />
        ) : (
          <Text style={[styles.bubbleInitials, { color: KIDS_BUBBLE_INK[i % KIDS_BUBBLE_INK.length] }]}>{initialsFor(item.name)}</Text>
        )}
      </View>
      <Text style={[styles.bubbleName, { color: P.text }]} numberOfLines={1}>{item.name}</Text>
      {item.note ? <Text style={[styles.bubbleNote, { color: P.sub }]} numberOfLines={1}>{item.note}</Text> : null}
    </PressableScale>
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
