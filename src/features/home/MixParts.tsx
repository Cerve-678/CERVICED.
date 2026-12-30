// The building blocks of Home's sections, drawn to the "the mix" mockup
// (owner, 2026-12-29): the title row, the 160 × 120 card rail, round and
// rounded-square logo rails, and the row of buttons that switches a section
// (Popular treatments, Around London).

import React, { memo } from 'react';
import { FlatList, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { PressableScale } from '../../components/PressableScale';
import { Image } from 'expo-image';
import type { AppTheme } from '../../constants/theme';
import type { LogoFraming } from '../../types/database';
import { LogoCircle } from '../../components/FramedLogo';
import { initialsFor } from '../social/presentation';
import { MIX_PAGE_INSET, MIX_TITLE_GAP, mixCardShadow, mixText } from './mixStyles';

/** What a Home card needs from a provider or a listing. */
export interface MixProvider {
  id: string;
  name: string;
  logo: { uri: string } | null;
  logoFraming: LogoFraming | null;
}

// ── Title row ────────────────────────────────────────────────────────────

interface SectionHeadProps {
  title: string;
  /** "See all", "Hackney · Change"; left out when it goes nowhere. */
  link?: string | undefined;
  onLink?: (() => void) | undefined;
  P: AppTheme;
  /** Colours for a section drawn on its own panel (Kids'). */
  titleColour?: string | undefined;
  linkColour?: string | undefined;
  titleFont?: string | undefined;
}

export const SectionHead = memo(function SectionHead({ title, link, onLink, P, titleColour, linkColour, titleFont }: SectionHeadProps) {
  return (
    <View style={styles.head}>
      <Text
        style={[mixText.title, styles.headTitle, { color: titleColour ?? P.text }, titleFont ? { fontFamily: titleFont, fontWeight: '400' } : null]}
        numberOfLines={1}
        accessibilityRole="header"
      >
        {title}
      </Text>
      {link && onLink ? (
        <TouchableOpacity onPress={onLink} activeOpacity={0.7} accessibilityRole="button" hitSlop={8}>
          <Text style={[mixText.link, { color: linkColour ?? P.accentText }]} numberOfLines={1}>{link}</Text>
        </TouchableOpacity>
      ) : null}
    </View>
  );
});

// ── 160 × 120 cards ──────────────────────────────────────────────────────

export const CARD_W = 160;
export const CARD_H = 120;

/**
 * The mockup's card: a 160 × 120 picture with the name and one line under it.
 * The whole logo shows over a blurred copy of itself, so a wordmark is never
 * cut off: the providers' own framing is set for Home's older card shapes
 * (160 × 70 and 282 × 147), not this one.
 */
export const PictureCard = memo(function PictureCard<T extends MixProvider>({
  item,
  meta,
  onPress,
  P,
  isDark,
}: {
  item: T;
  meta: string | null;
  onPress: (item: T) => void;
  P: AppTheme;
  isDark: boolean;
}) {
  return (
    <PressableScale
      style={styles.pictureCard}
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityLabel={[item.name, meta].filter(Boolean).join(', ')}
    >
      <View style={[styles.pictureShadow, mixCardShadow(isDark)]}>
        <View style={[styles.picture, { backgroundColor: P.surface }]}>
          {item.logo?.uri ? (
            <>
              <Image source={item.logo} style={StyleSheet.absoluteFill} contentFit="cover" blurRadius={18} transition={0} />
              <Image source={item.logo} style={StyleSheet.absoluteFill} contentFit="contain" transition={0} />
            </>
          ) : (
            <Text style={[styles.pictureInitials, { color: P.sub }]}>{initialsFor(item.name)}</Text>
          )}
        </View>
      </View>
      <Text style={[styles.cardName, { color: P.text }]} numberOfLines={1}>{item.name}</Text>
      {meta ? <Text style={[styles.cardMeta, { color: P.sub }]} numberOfLines={1}>{meta}</Text> : null}
    </PressableScale>
  );
}) as <T extends MixProvider>(props: { item: T; meta: string | null; onPress: (item: T) => void; P: AppTheme; isDark: boolean }) => React.ReactElement;

export function PictureCardRail<T extends MixProvider>({
  items,
  keyPrefix,
  metaOf,
  onPress,
  P,
  isDark,
}: {
  items: readonly T[];
  keyPrefix: string;
  metaOf: (item: T) => string | null;
  onPress: (item: T) => void;
  P: AppTheme;
  isDark: boolean;
}) {
  return (
    <FlatList
      horizontal
      data={items as T[]}
      keyExtractor={item => `${keyPrefix}-${item.id}`}
      renderItem={({ item }) => <PictureCard item={item} meta={metaOf(item)} onPress={onPress} P={P} isDark={isDark} />}
      showsHorizontalScrollIndicator={false}
      style={styles.bleed}
      contentContainerStyle={styles.railContent}
      initialNumToRender={3}
      maxToRenderPerBatch={4}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'}
    />
  );
}

// ── Round and square logos ───────────────────────────────────────────────

/** One logo, round or rounded-square, with its name and a line under it. */
export const LogoTile = memo(function LogoTile<T extends MixProvider>({
  item,
  size,
  shape,
  sub,
  onPress,
  P,
  ring = true,
  nameWeight = '600',
  width,
}: {
  item: T;
  size: number;
  shape: 'circle' | 'square';
  sub: string | null;
  onPress: (item: T) => void;
  P: AppTheme;
  /** The white ring and hairline round a circle. */
  ring?: boolean;
  nameWeight?: '400' | '600';
  /** The column's width; the logo's size when left out. */
  width?: number;
}) {
  const radius = shape === 'circle' ? size / 2 : 16;
  return (
    <PressableScale
      style={[styles.logoTile, { width: width ?? size }]}
      onPress={() => onPress(item)}
      accessibilityRole="button"
      accessibilityLabel={[item.name, sub].filter(Boolean).join(', ')}
    >
      <View
        style={[
          styles.logoBox,
          { width: size, height: size, borderRadius: radius, backgroundColor: P.surface },
          shape === 'circle' && ring ? { borderWidth: 3, borderColor: P.card } : null,
        ]}
      >
        {item.logo?.uri ? (
          <LogoCircle uri={item.logo.uri} framing={item.logoFraming} style={{ width: '100%', height: '100%', borderRadius: radius }} />
        ) : (
          <Text style={[styles.logoInitials, { color: P.sub }]}>{initialsFor(item.name)}</Text>
        )}
      </View>
      <Text style={[styles.logoName, { color: P.text, fontWeight: nameWeight }]} numberOfLines={1}>{item.name}</Text>
      {sub ? <Text style={[styles.logoSub, { color: P.sub }]} numberOfLines={1}>{sub}</Text> : null}
    </PressableScale>
  );
}) as <T extends MixProvider>(props: {
  item: T;
  size: number;
  shape: 'circle' | 'square';
  sub: string | null;
  onPress: (item: T) => void;
  P: AppTheme;
  ring?: boolean;
  nameWeight?: '400' | '600';
  width?: number;
}) => React.ReactElement;

export function LogoRail<T extends MixProvider>({
  items,
  keyPrefix,
  size,
  shape,
  gap,
  width,
  subOf,
  onPress,
  P,
  ring,
  nameWeight,
}: {
  items: readonly T[];
  keyPrefix: string;
  size: number;
  shape: 'circle' | 'square';
  gap: number;
  /** Each column's width; the logo's size when left out. */
  width?: number;
  subOf: (item: T) => string | null;
  onPress: (item: T) => void;
  P: AppTheme;
  ring?: boolean;
  nameWeight?: '400' | '600';
}) {
  return (
    <FlatList
      horizontal
      data={items as T[]}
      keyExtractor={item => `${keyPrefix}-${item.id}`}
      renderItem={({ item }) => (
        <LogoTile item={item} size={size} shape={shape} sub={subOf(item)} onPress={onPress} P={P} {...(ring != null ? { ring } : {})} {...(nameWeight ? { nameWeight } : {})} {...(width ? { width } : {})} />
      )}
      showsHorizontalScrollIndicator={false}
      style={styles.bleed}
      contentContainerStyle={[styles.railContent, { gap }]}
      initialNumToRender={5}
      maxToRenderPerBatch={5}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'}
    />
  );
}

/**
 * Near you: two rows of circles swiped sideways a column at a time, 78pt
 * circles in 104pt columns as the mockup draws them.
 */
export function TwoRowLogoRail<T extends MixProvider>({
  items,
  keyPrefix,
  subOf,
  onPress,
  P,
}: {
  items: readonly T[];
  keyPrefix: string;
  subOf: (item: T) => string | null;
  onPress: (item: T) => void;
  P: AppTheme;
}) {
  const columns: T[][] = [];
  for (let i = 0; i < items.length; i += 2) columns.push(items.slice(i, i + 2) as T[]);
  return (
    <FlatList
      horizontal
      data={columns}
      // A column is keyed by its top provider, never by its place in the row.
      keyExtractor={column => `${keyPrefix}-${column[0]!.id}`}
      renderItem={({ item: column }) => (
        <View style={styles.twoRowColumn}>
          {column.map(item => (
            <LogoTile key={item.id} item={item} size={NEAR_CIRCLE} shape="circle" sub={subOf(item)} onPress={onPress} P={P} width={NEAR_COLUMN} />
          ))}
        </View>
      )}
      showsHorizontalScrollIndicator={false}
      style={styles.bleed}
      contentContainerStyle={[styles.railContent, { gap: 14 }]}
      initialNumToRender={4}
      maxToRenderPerBatch={4}
      windowSize={5}
      removeClippedSubviews={Platform.OS === 'android'}
    />
  );
}
const NEAR_CIRCLE = 78;
const NEAR_COLUMN = 104;

// ── Buttons that switch a section ────────────────────────────────────────

export function PillRow<K extends string>({
  options,
  selected,
  onSelect,
  P,
  isDark,
}: {
  options: readonly { key: K; label: string }[];
  selected: K;
  onSelect: (key: K) => void;
  P: AppTheme;
  isDark: boolean;
}) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.bleed} contentContainerStyle={[styles.railContent, styles.pillRow]}>
      {options.map(option => {
        const on = option.key === selected;
        return (
          <TouchableOpacity
            key={option.key}
            style={[styles.pill, on ? { backgroundColor: P.accent } : [{ backgroundColor: P.card }, mixCardShadow(isDark)]]}
            onPress={() => onSelect(option.key)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
          >
            <Text style={[styles.pillText, { color: on ? P.onAccent : P.text }]} numberOfLines={1}>{option.label}</Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: MIX_TITLE_GAP,
  },
  headTitle: {
    flexShrink: 1,
  },
  // Rails run to the screen's edges and start in line with the page.
  bleed: {
    marginHorizontal: -MIX_PAGE_INSET,
  },
  railContent: {
    paddingHorizontal: MIX_PAGE_INSET,
    gap: 12,
  },
  pictureCard: {
    width: CARD_W,
  },
  pictureShadow: {
    borderRadius: 16,
  },
  picture: {
    width: CARD_W,
    height: CARD_H,
    borderRadius: 16,
    borderCurve: 'continuous',
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  pictureInitials: {
    fontSize: 20,
    fontWeight: '700',
  },
  cardName: {
    fontSize: 15,
    fontWeight: '600',
    marginTop: 8,
  },
  cardMeta: {
    fontSize: 13,
    marginTop: 1,
  },
  logoTile: {
    alignItems: 'center',
  },
  logoBox: {
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoInitials: {
    fontSize: 17,
    fontWeight: '700',
  },
  logoName: {
    fontSize: 13,
    marginTop: 6,
    textAlign: 'center',
    alignSelf: 'stretch',
  },
  logoSub: {
    fontSize: 12,
    textAlign: 'center',
    alignSelf: 'stretch',
  },
  twoRowColumn: {
    gap: 14,
  },
  pillRow: {
    gap: 8,
    // Room for the unselected pills' shadow.
    paddingVertical: 3,
  },
  pill: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 18,
    justifyContent: 'center',
  },
  pillText: {
    fontSize: 15,
    fontWeight: '600',
  },
});
