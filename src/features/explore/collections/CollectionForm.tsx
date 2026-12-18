import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useTheme } from '../../../contexts/ThemeContext';
import { COLLECTION_PALETTES } from '../../../constants/collectionColors';
import {
  COLLECTION_MATERIALS,
  COLLECTION_NAME_MAX,
  COLLECTION_PLAIN_COLORS,
  type CollectionColor,
} from '../../../types/collections';
import { CollectionFolder } from './CollectionFolder';
import { tr } from '../../../i18n';
import { useTranslation } from '../../../i18n';

interface CollectionFormProps {
  name: string;
  color: CollectionColor;
  onChangeName: (name: string) => void;
  onChangeColor: (color: CollectionColor) => void;
  onSubmit?: () => void;
  autoFocus?: boolean;
}

/**
 * Name box plus the folders to pick a look from: the three pastels on top,
 * the four materials (dalmatian, cow, zebra, croc) in a row below.
 */
export function CollectionForm({ name, color, onChangeName, onChangeColor, onSubmit, autoFocus }: CollectionFormProps) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { palette: P } = useTheme();
  return (
    <View style={styles.wrap}>
      <TextInput
        value={name}
        onChangeText={onChangeName}
        placeholder={tr('shared.newc.nameItLikeNailsOrWedding')}
        placeholderTextColor={P.sub}
        maxLength={COLLECTION_NAME_MAX}
        autoFocus={autoFocus}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        style={[styles.input, { backgroundColor: P.surface, color: P.text, borderColor: P.border }]}
        accessibilityLabel={tr('shared.newc.collectionName')}
      />
      <View style={styles.rows}>
        {[COLLECTION_PLAIN_COLORS, COLLECTION_MATERIALS].map(row => (
          <View key={row[0]} style={styles.colours} accessibilityRole="radiogroup">
            {row.map(option => {
              const selected = option === color;
              return (
                <Pressable
                  key={option}
                  onPress={() => onChangeColor(option)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={COLLECTION_PALETTES[option].label}
                  style={[
                    styles.colour,
                    { borderColor: selected ? P.accent : 'transparent', backgroundColor: selected ? P.accentDim : 'transparent' },
                  ]}
                >
                  <CollectionFolder name="" count={0} color={option} photos={[]} width={52} hideLabel />
                  <Text style={[styles.colourLabel, { color: selected ? P.text : P.sub }]} numberOfLines={1}>
                    {COLLECTION_PALETTES[option].label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 14 },
  input: {
    height: 48,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    fontSize: 16,
    fontFamily: 'Jura-VariableFont_wght',
    fontWeight: '600',
  },
  // Four to a row, so the pastels and the materials line up; the three
  // pastels sit centred above the four.
  rows: { gap: 8 },
  colours: { flexDirection: 'row', justifyContent: 'center', gap: 8 },
  colour: {
    width: '23%',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 16,
    borderWidth: 1.5,
  },
  colourLabel: { fontSize: 13, fontFamily: 'Jura-VariableFont_wght', fontWeight: '700' },
});
