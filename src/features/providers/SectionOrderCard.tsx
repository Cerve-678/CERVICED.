// src/features/providers/SectionOrderCard.tsx
//
// Branding → Layout: "Order of your page". The provider holds and drags the
// sections of their page into their own order (owner, 2026-12-07). Sections a
// style keeps in its top stay put, greyed, with a word on why. The order itself
// is worked out in page/sectionOrder.ts. The ✎ on a row names its sections in
// the provider's own words (owner, 2026-12-11; page/sectionTitles.ts), pinned
// rows included: they can't move, but they can be renamed.

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Animated, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

import type { PageStyle } from '../../constants/pageStyles';
import { tr, useTranslation } from '../../i18n';
import { useVerticalDragReorder } from '../provider-registration/useVerticalDragReorder';
import {
  fromRows,
  isClassicCombined,
  pinnedBlocks,
  toRows,
  type PageBlockKey,
  type PolicyPicturePlacement,
  type SectionRowKey,
} from './page/sectionOrder';
import { rowSections, type SectionTitles } from './page/sectionTitles';
import { SectionNameSheet } from './SectionNameSheet';

export interface SectionOrderColours {
  text: string;
  sub: string;
  card: string;
  border: string;
  accent: string;
}

/** Rows not listed at all: Reviews on a link-only page (it has none), and the
 *  policy pictures on Classic (a button on its About card). */
function hiddenRows(style: PageStyle, isLinkOnly: boolean): ReadonlySet<SectionRowKey> {
  const hidden = new Set<SectionRowKey>();
  if (isLinkOnly) hidden.add('reviews');
  if (isClassicCombined(style)) hidden.add('policyPictures');
  return hidden;
}

/** The rows that stay where they are, as rows (Classic's About is its combined row). */
function pinnedRows(style: PageStyle, policyPlacement: PolicyPicturePlacement): SectionRowKey[] {
  return pinnedBlocks(style, policyPlacement).map(block =>
    block === 'about' && isClassicCombined(style) ? 'aboutPolicies' : block,
  );
}

/** The rows the provider can drag, in the page's order. */
export function draggableRows(
  order: readonly PageBlockKey[],
  style: PageStyle,
  policyPlacement: PolicyPicturePlacement,
  isLinkOnly: boolean,
): SectionRowKey[] {
  const fixed = new Set<SectionRowKey>([...pinnedRows(style, policyPlacement), ...hiddenRows(style, isLinkOnly)]);
  return toRows(order, style).filter(row => !fixed.has(row));
}

/** The whole order after a drag: the dragged rows in their new order, every
 *  row that can't move left at its own place. */
export function orderAfterDrag(
  order: readonly PageBlockKey[],
  style: PageStyle,
  policyPlacement: PolicyPicturePlacement,
  isLinkOnly: boolean,
  nextDraggable: readonly SectionRowKey[],
): PageBlockKey[] {
  const movable = new Set(draggableRows(order, style, policyPlacement, isLinkOnly));
  const queue = [...nextDraggable];
  const rows = toRows(order, style).map(row => (movable.has(row) ? queue.shift() ?? row : row));
  return fromRows(rows, style);
}

function rowLabel(row: SectionRowKey, isLinkOnly: boolean): string {
  if (row === 'services' && isLinkOnly) return tr('providerProfile.sectionOrder.row.specialities');
  return tr(`providerProfile.sectionOrder.row.${row}` as const);
}

export function SectionOrderCard({
  order,
  hasSavedOrder,
  style,
  policyPlacement,
  isLinkOnly,
  styleName,
  colours,
  onChange,
  onReset,
  onDraggingChange,
  titles = null,
  onChangeTitles,
}: {
  /** The resolved order, for display. */
  order: readonly PageBlockKey[];
  /** Shows the way back to the style's own order. */
  hasSavedOrder: boolean;
  style: PageStyle;
  policyPlacement: PolicyPicturePlacement;
  isLinkOnly: boolean;
  styleName: string;
  colours: SectionOrderColours;
  onChange: (next: PageBlockKey[]) => void;
  onReset: () => void;
  /** So the screen can stop scrolling while a row is carried. */
  onDraggingChange?: (dragging: boolean) => void;
  /** The provider's own section names; null keeps the style's headings. */
  titles?: SectionTitles | null;
  /** Left out, the rows have no ✎. */
  onChangeTitles?: (next: SectionTitles | null) => void;
}): React.ReactElement {
  useTranslation();
  const pinned = useMemo(() => {
    const hidden = hiddenRows(style, isLinkOnly);
    return pinnedRows(style, policyPlacement).filter(row => !hidden.has(row));
  }, [style, policyPlacement, isLinkOnly]);
  const movable = useMemo(
    () => draggableRows(order, style, policyPlacement, isLinkOnly),
    [order, style, policyPlacement, isLinkOnly],
  );
  const onReorder = useCallback(
    (next: string[]) => onChange(orderAfterDrag(order, style, policyPlacement, isLinkOnly, next as SectionRowKey[])),
    [onChange, order, style, policyPlacement, isLinkOnly],
  );
  const drag = useVerticalDragReorder({ keys: movable, onReorder });
  const dragging = drag.draggingKey !== null;
  useEffect(() => {
    onDraggingChange?.(dragging);
  }, [dragging, onDraggingChange]);
  // The row whose sections are being named.
  const [naming, setNaming] = useState<SectionRowKey | null>(null);
  const namingSections = useMemo(() => (naming ? rowSections(naming) : []), [naming]);

  /** The row's own names, under its name; null when it has none. */
  const ownNames = (row: SectionRowKey): string | null => {
    const names = rowSections(row).map(section => titles?.[section]).filter((name): name is string => !!name);
    return names.length > 0 ? names.join(' · ') : null;
  };
  /** The ✎ for a row that has a section to name. */
  const pencil = (row: SectionRowKey) => (onChangeTitles && rowSections(row).length > 0 ? (
    <TouchableOpacity
      testID={`section-rename-${row}`}
      onPress={() => setNaming(row)}
      activeOpacity={0.7}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={tr('providerProfile.sectionTitles.editA11y', { name: rowLabel(row, isLinkOnly) })}
      style={styles.pencil}
    >
      <Ionicons name="pencil-outline" size={17} color={colours.accent} />
    </TouchableOpacity>
  ) : null);

  return (
    <View style={[styles.card, { backgroundColor: colours.card, borderColor: colours.border }]}>
      <Text style={[styles.title, { color: colours.text }]}>{tr('providerProfile.sectionOrder.title')}</Text>
      <Text style={[styles.help, { color: colours.sub }]}>{tr('providerProfile.sectionOrder.help')}</Text>

      {pinned.map(row => (
        <View key={row} testID={`section-row-${row}`} style={[styles.row, { borderColor: colours.border }]}>
          <View style={[styles.rowText, styles.pinned]}>
            <Text style={[styles.rowName, { color: colours.text }]}>{rowLabel(row, isLinkOnly)}</Text>
            {ownNames(row) ? <Text style={[styles.rowTag, { color: colours.sub }]} numberOfLines={1}>{ownNames(row)}</Text> : null}
            <Text style={[styles.rowTag, { color: colours.sub }]}>
              {row === 'policyPictures' ? tr('providerProfile.sectionOrder.pinnedStory') : tr('providerProfile.sectionOrder.pinnedTop')}
            </Text>
          </View>
          {pencil(row)}
          <Ionicons name="lock-closed-outline" size={16} color={colours.sub} style={styles.pinned} />
        </View>
      ))}

      {drag.orderedKeys.map(key => {
        const row = key as SectionRowKey;
        const carried = drag.draggingKey === key;
        return (
          <Animated.View
            key={row}
            testID={`section-row-${row}`}
            onLayout={drag.onItemLayout(row)}
            {...(movable.length > 1 ? drag.getHandlers(row) : {})}
            accessibilityLabel={tr('providerProfile.sectionOrder.dragA11y', { name: rowLabel(row, isLinkOnly) })}
            style={[
              styles.row,
              { borderColor: carried ? colours.accent : colours.border, backgroundColor: colours.card },
              carried && styles.carriedRow,
              drag.getItemStyle(row),
            ]}
          >
            <View style={styles.rowText}>
              <Text style={[styles.rowName, { color: colours.text }]}>{rowLabel(row, isLinkOnly)}</Text>
              {ownNames(row) ? <Text style={[styles.rowTag, { color: colours.sub }]} numberOfLines={1}>{ownNames(row)}</Text> : null}
            </View>
            {pencil(row)}
            <Ionicons name="reorder-three-outline" size={22} color={colours.sub} />
          </Animated.View>
        );
      })}

      {hasSavedOrder ? (
        <TouchableOpacity onPress={onReset} activeOpacity={0.7} hitSlop={8} style={styles.reset} accessibilityRole="button">
          <Ionicons name="chevron-back" size={14} color={colours.accent} />
          <Text style={[styles.resetText, { color: colours.accent }]}>
            {tr('providerProfile.sectionOrder.reset', { style: styleName })}
          </Text>
        </TouchableOpacity>
      ) : null}

      {onChangeTitles && naming ? (
        <SectionNameSheet
          visible
          sections={namingSections}
          titles={titles}
          onClose={() => setNaming(null)}
          onSave={next => {
            onChangeTitles(next);
            setNaming(null);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 18,
    marginBottom: 16,
  },
  title: { fontSize: 16, fontWeight: '600', marginBottom: 4 },
  help: { fontSize: 13, lineHeight: 18, marginBottom: 12 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    marginBottom: 8,
  },
  pinned: { opacity: 0.6 },
  pencil: { paddingHorizontal: 10, paddingVertical: 4 },
  carriedRow: {
    zIndex: 2,
    shadowColor: '#000000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
    elevation: 4,
  },
  rowText: { flex: 1 },
  rowName: { fontSize: 15 },
  rowTag: { fontSize: 12, marginTop: 2 },
  reset: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 4, paddingVertical: 4 },
  resetText: { fontSize: 14, fontWeight: '600' },
});
