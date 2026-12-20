import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ScrollView, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import {
  PROVIDER_THEMES,
  SHEET_OPTIONS,
  THEME_COLLECTIONS,
  isDarkColor,
} from '../../constants/providerThemes';
import ColourWheelPicker from './ColourWheelPicker';
import { colourPartsFor, type ColourPart } from './colourParts';
import { isStyleColourSet, type PageStyle } from '../../constants/pageStyles';
import type { TranslationKey } from '../../i18n/types';
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';

const PART_LABELS: Readonly<Record<ColourPart, TranslationKey>> = {
  accent: 'providerProfile.ui.accent',
  card: 'providerProfile.opt.pay.card',
  backdrop: 'providerProfile.ui.backdrop',
  sheet: 'providerProfile.ui.contentArea',
};

export interface ThemeSelection {
  themeChoice: string;      // preset key or 'custom'
  customBackdrop: string;
  customCard: string;
  customAccent: string;
  sheetColor: string;       // content-area colour, any hex
}

interface ProviderThemePickerProps {
  value: ThemeSelection;
  onChange: (next: ThemeSelection) => void;
  /** The page style they're on: Custom offers the colours it draws (colourParts). */
  pageStyle: PageStyle;
  /** Called alongside onChange with the colours other form state may need. */
  onColorsResolved?: (colors: { accent: string; backdrop: string }) => void;
  textColor: string;
  subColor: string;
  borderColor: string;
  sepColor: string;
  /** Only these sets (by key) can be picked; the rest, and Custom, show locked
   *  and call onLockedPress instead. Leave out for every option. */
  unlockedThemes?: readonly string[] | undefined;
  onLockedPress?: () => void;
  /** Colours found in the provider's own logo and background photo, offered
   *  as one-tap swatches in Custom. */
  photoColours?: readonly string[];
  photoColoursLoading?: boolean;
  /** Pick any photo to take colours from. Leave out to hide the button. */
  onChoosePhoto?: () => void;
  /** Forwarded from the colour square/bar, so the screen can stop scrolling
   *  while a finger drags on them. */
  onColourDraggingChange?: (dragging: boolean) => void;
}

/** One theme option's swatch: a small gradient chip (the real backdrop blend)
 *  plus the accent as a dot overlaid on it, so the picker shows what the
 *  profile will actually look like instead of three disconnected dots. */
const ThemeSwatch: React.FC<{ accent: string; gradient: [string, string]; borderColor: string; locked?: boolean }> = (
  { accent, gradient, borderColor, locked }
) => (
  <View style={[styles.swatchChip, { borderColor }]}>
    <LinearGradient
      colors={gradient}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
      style={StyleSheet.absoluteFill}
    />
    {locked ? (
      <View style={styles.lockBadge}>
        <Ionicons name="lock-closed" size={10} color="#FFFFFF" />
      </View>
    ) : (
      <View style={[styles.accentDot, { backgroundColor: accent, borderColor }]} />
    )}
  </View>
);

const ProviderThemePicker: React.FC<ProviderThemePickerProps> = ({
  value, onChange, pageStyle, onColorsResolved, textColor, subColor, borderColor, sepColor, unlockedThemes, onLockedPress,
  photoColours = [], photoColoursLoading = false, onChoosePhoto, onColourDraggingChange,
}) => {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const [pickedPart, setPickedPart] = useState<ColourPart>('accent');
  const parts = colourPartsFor(pageStyle);
  // The style can change under the picker, taking the colour being edited with it.
  const editingPart = parts.includes(pickedPart) ? pickedPart : 'accent';
  const { themeChoice, customBackdrop, customCard, customAccent, sheetColor } = value;
  const isUnlocked = (key: string) => !unlockedThemes || unlockedThemes.includes(key);
  const customLocked = !!unlockedThemes;
  // What they can pick comes first, both the rail and its place in the rail,
  // so it isn't behind every locked set.
  const unlockedFirst = (a: string, b: string) => Number(isUnlocked(b)) - Number(isUnlocked(a));
  const collections = THEME_COLLECTIONS
    .map(collection => ({
      ...collection,
      themes: PROVIDER_THEMES.filter(t => t.collection === collection.key).sort((a, b) => unlockedFirst(a.key, b.key)),
    }))
    .filter(collection => collection.themes.length > 0)
    .sort((a, b) => unlockedFirst(a.themes[0]!.key, b.themes[0]!.key));

  const pressLocked = () => {
    Haptics.selectionAsync().catch(() => {});
    onLockedPress?.();
  };

  const select = (patch: Partial<ThemeSelection>, resolved: { accent: string; backdrop: string }) => {
    Haptics.selectionAsync().catch(() => {});
    onChange({ ...value, ...patch });
    onColorsResolved?.(resolved);
  };

  // The style's own sets (Parlour) lay all four colours on as their own.
  const styleSets = pageStyle.colourSets ?? [];
  const pickedStyleSet = styleSets.find(set => isStyleColourSet(value, set));
  const customSelected = themeChoice === 'custom' && !pickedStyleSet;

  return (
    <View>
      {styleSets.length > 0 && (
        <View style={styles.collection}>
          <View style={styles.collectionHead}>
            {customLocked && <Ionicons name="lock-closed" size={10} color={subColor} />}
            <Text style={[styles.collectionName, { color: textColor }]}>{pageStyle.name.toUpperCase()}</Text>
            <Text style={[styles.collectionDesc, { color: subColor }]} numberOfLines={1}>{tr('providerProfile.ui.coloursMadeForThisStyle')}</Text>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
            {styleSets.map(set => {
              const { colours } = set;
              const isSelected = pickedStyleSet?.key === set.key;
              return (
                <TouchableOpacity
                  key={set.key}
                  onPress={() => customLocked
                    ? pressLocked()
                    : select(
                      { themeChoice: 'custom', customBackdrop: colours.backdrop, customCard: colours.card, customAccent: colours.accent, sheetColor: colours.sheet },
                      { accent: colours.accent, backdrop: colours.backdrop }
                    )}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isSelected }}
                  accessibilityLabel={`${set.name}${customLocked ? ', locked' : ''}`}
                  style={[
                    styles.option,
                    { borderColor: 'transparent' },
                    isSelected && { borderColor: colours.accent },
                    customLocked && styles.lockedOption,
                  ]}
                >
                  <ThemeSwatch accent={colours.accent} gradient={[colours.backdrop, colours.card]} borderColor={borderColor} locked={customLocked} />
                  <Text style={[styles.optionName, { color: isSelected ? textColor : subColor }]} numberOfLines={2}>
                    {set.name}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      )}

      {/* Preset sets, one swipeable rail per collection */}
      {collections.map(collection => {
        const { themes } = collection;
        const allLocked = !themes.some(t => isUnlocked(t.key));
        return (
          <View key={collection.key} style={styles.collection}>
            <View style={styles.collectionHead}>
              {allLocked && <Ionicons name="lock-closed" size={10} color={subColor} />}
              <Text style={[styles.collectionName, { color: textColor }]}>{collection.name.toUpperCase()}</Text>
              <Text style={[styles.collectionDesc, { color: subColor }]} numberOfLines={1}>{collection.description}</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.rail}>
              {themes.map(t => {
                const isSelected = themeChoice === t.key;
                const locked = !isUnlocked(t.key);
                return (
                  <TouchableOpacity
                    key={t.key}
                    onPress={() => {
                      if (locked) { pressLocked(); return; }
                      // Switching theme also defaults the content-area colour to
                      // whichever one best complements this palette — still
                      // overridable afterwards via the CONTENT AREA row below.
                      const suggested = SHEET_OPTIONS.find(o => o.key === t.suggestedSheet);
                      select(
                        { themeChoice: t.key, ...(suggested ? { sheetColor: suggested.color } : {}) },
                        { accent: t.tokens.accent, backdrop: t.tokens.hero }
                      );
                    }}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityState={{ selected: isSelected }}
                    accessibilityLabel={`${t.name}: ${t.description}${locked ? ', locked' : ''}`}
                    style={[
                      styles.option,
                      { borderColor: 'transparent' },
                      isSelected && { borderColor: t.tokens.accent },
                      locked && styles.lockedOption,
                    ]}
                  >
                    <ThemeSwatch accent={t.tokens.accent} gradient={t.tokens.gradient} borderColor={borderColor} locked={locked} />
                    <Text style={[styles.optionName, { color: isSelected ? textColor : subColor }]} numberOfLines={2}>
                      {t.name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        );
      })}

      <View style={styles.collection}>
        <View style={styles.collectionHead}>
          {customLocked && <Ionicons name="lock-closed" size={10} color={subColor} />}
          <Text style={[styles.collectionName, { color: textColor }]}>MAKE YOUR OWN</Text>
          <Text style={[styles.collectionDesc, { color: subColor }]} numberOfLines={1}>{tr('providerProfile.ui.pickEachColourYourself')}</Text>
        </View>
        <View style={styles.rail}>
          <TouchableOpacity
            onPress={() => customLocked
              ? pressLocked()
              : select(
                { themeChoice: 'custom' },
                { accent: customAccent, backdrop: customBackdrop }
              )}
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityState={{ selected: customSelected }}
            accessibilityLabel={customLocked ? tr('providerProfile.ui.customLocked') : tr('providerProfile.themePicker.custom')}
            style={[
              styles.option,
              { borderColor: 'transparent' },
              customSelected && { borderColor: customAccent },
              customLocked && styles.lockedOption,
            ]}
          >
            <ThemeSwatch accent={customAccent} gradient={[customBackdrop, customCard]} borderColor={borderColor} locked={customLocked} />
            <Text style={[styles.optionName, { color: customSelected ? textColor : subColor }]} numberOfLines={1}>
              {tr('providerProfile.themePicker.custom')}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {/* Custom builder: pick which of this style's colours to set, then set it
          from the provider's own photos, the shade square and hue bar, or a
          typed hex code. */}
      {themeChoice === 'custom' && !customLocked && (() => {
        const partColour = { accent: customAccent, card: customCard, backdrop: customBackdrop, sheet: sheetColor };
        const setPart = (hex: string) => {
          if (editingPart === 'accent') onChange({ ...value, customAccent: hex });
          else if (editingPart === 'card') onChange({ ...value, customCard: hex });
          else if (editingPart === 'sheet') onChange({ ...value, sheetColor: hex });
          // With no content area the page is one colour, so the content area
          // follows it: their loyalty card and My Profile draw with it, and
          // it has no control of its own on this style.
          else onChange({ ...value, customBackdrop: hex, ...(pageStyle.barePage ? { sheetColor: hex } : {}) });
          onColorsResolved?.({
            accent: editingPart === 'accent' ? hex : customAccent,
            backdrop: editingPart === 'backdrop' ? hex : customBackdrop,
          });
        };
        return (
          <View style={[styles.customPanel, { borderTopColor: sepColor }]}>
            <View style={styles.partRow}>
              {parts.map(part => {
                const active = editingPart === part;
                const label = tr(PART_LABELS[part]);
                return (
                  <TouchableOpacity
                    key={part}
                    onPress={() => { Haptics.selectionAsync().catch(() => {}); setPickedPart(part); }}
                    style={[styles.partChip, { borderColor: active ? textColor : borderColor }, parts.length === 4 && styles.partChipHalf, active && styles.partChipOn]}
                    activeOpacity={0.8}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                    accessibilityLabel={tr('providerProfile.ui.editColourA11y', { part: label })}
                  >
                    <View style={[styles.partDot, { backgroundColor: partColour[part], borderColor }]} />
                    <Text style={[styles.partLabel, { color: active ? textColor : subColor }]}>{label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {(photoColours.length > 0 || photoColoursLoading || onChoosePhoto) && (
              <>
                <Text style={[styles.rowLabel, { color: subColor }]}>FROM YOUR PHOTOS</Text>
                <View style={styles.swatchRow}>
                  {photoColours.map(c => (
                    <TouchableOpacity
                      key={`photo-${c}`}
                      onPress={() => { Haptics.selectionAsync().catch(() => {}); setPart(c); }}
                      style={[
                        styles.swatch,
                        { backgroundColor: c, borderColor },
                        partColour[editingPart] === c && { borderColor: textColor, borderWidth: 2.5 },
                      ]}
                      accessibilityRole="button"
                      accessibilityLabel={tr('providerProfile.ui.useFromPhotosA11y', { colour: c })}
                    />
                  ))}
                  {photoColoursLoading && <ActivityIndicator size="small" color={subColor} style={styles.swatchSpinner} />}
                  {onChoosePhoto && (
                    <TouchableOpacity
                      onPress={() => { Haptics.selectionAsync().catch(() => {}); onChoosePhoto(); }}
                      style={[styles.choosePhoto, { borderColor }]}
                      activeOpacity={0.8}
                      accessibilityRole="button"
                      accessibilityLabel={tr('providerProfile.ui.chooseAPhotoToTakeColours')}
                    >
                      <Ionicons name="image-outline" size={14} color={textColor} />
                      <Text style={[styles.choosePhotoText, { color: textColor }]}>{tr('providerProfile.ui.chooseAPhoto')}</Text>
                    </TouchableOpacity>
                  )}
                </View>
              </>
            )}

            <ColourWheelPicker
              value={partColour[editingPart]}
              onChange={setPart}
              onDraggingChange={onColourDraggingChange}
              textColor={textColor}
              subColor={subColor}
              borderColor={borderColor}
            />
          </View>
        );
      })()}

      {/* Content-area colour (the page behind the cards). A style with no
          content area never draws it, so the row isn't offered there. */}
      {parts.includes('sheet') && (
      <View style={[styles.customPanel, { borderTopColor: sepColor }]}>
        <Text style={[styles.rowLabel, { color: subColor }]}>{tr('providerProfile.themePicker.contentArea')}</Text>
        <View style={styles.swatchRow}>
          {SHEET_OPTIONS.map(opt => {
            const selected = sheetColor === opt.color;
            return (
            <TouchableOpacity
              key={opt.key}
              onPress={() => select(
                { sheetColor: opt.color },
                { accent: themeChoice === 'custom' ? customAccent : (PROVIDER_THEMES.find(t => t.key === themeChoice)?.tokens.accent ?? customAccent),
                  backdrop: themeChoice === 'custom' ? customBackdrop : (PROVIDER_THEMES.find(t => t.key === themeChoice)?.tokens.hero ?? customBackdrop) }
              )}
              style={styles.sheetOption}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              accessibilityLabel={opt.name}
            >
              <View style={[
                styles.sheetSwatch,
                { backgroundColor: opt.color, borderColor },
                selected && { borderColor: textColor, borderWidth: 2.5 },
              ]}>
                {/* On Black, Brown, Wine and other dark areas the text-coloured
                    border can vanish into the swatch, so the pick also gets a
                    white ring inside it. */}
                {selected && isDarkColor(opt.color) && (
                  <View testID="sheet-dark-selected-ring" style={styles.sheetDarkRing} />
                )}
              </View>
              <Text style={[styles.optionName, { color: selected ? textColor : subColor }]}>
                {opt.name}
              </Text>
            </TouchableOpacity>
            );
          })}
        </View>
      </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  collection: {
    marginBottom: 14,
  },
  collectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 8,
    marginBottom: 6,
  },
  collectionName: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 11,
    letterSpacing: 1.2,
  },
  collectionDesc: {
    flex: 1,
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 11,
  },
  rail: {
    flexDirection: 'row',
    gap: 8,
  },
  option: {
    width: 84,
    borderRadius: 14,
    borderWidth: 2,
    paddingVertical: 6,
    paddingHorizontal: 6,
    alignItems: 'center',
    gap: 5,
  },
  swatchChip: {
    width: 68,
    height: 48,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    alignItems: 'flex-end',
    padding: 3,
  },
  lockedOption: {
    opacity: 0.55,
  },
  lockBadge: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  optionName: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 10,
    textAlign: 'center',
  },
  customPanel: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  rowLabel: {
    fontFamily: 'BakbakOne-Regular',
    fontSize: 10,
    letterSpacing: 1,
    marginBottom: 8,
    marginTop: 6,
  },
  swatchRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  // Three sit in one row; four go two by two, so "Content area" has room.
  partRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  partChip: {
    flexGrow: 1,
    flexBasis: '30%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  partChipHalf: { flexBasis: '45%' },
  partChipOn: { borderWidth: 2 },
  partDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: StyleSheet.hairlineWidth,
  },
  partLabel: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 12,
  },
  swatchSpinner: { marginHorizontal: 6 },
  choosePhoto: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
  },
  choosePhotoText: {
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '700',
    fontSize: 12,
  },
  swatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sheetOption: {
    alignItems: 'center',
    gap: 4,
    marginRight: 6,
  },
  sheetSwatch: {
    width: 46,
    height: 34,
    borderRadius: 10,
    borderWidth: StyleSheet.hairlineWidth,
  },
  sheetDarkRing: {
    position: 'absolute',
    top: 1.5, left: 1.5, right: 1.5, bottom: 1.5,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#FFFFFF',
  },
});

export default ProviderThemePicker;
