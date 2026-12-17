// src/features/providers/SectionNameSheet.tsx
//
// Branding → Layout → Order of your page → ✎: the provider names a section of
// their page in their own words, or taps a ready-made name (owner,
// 2026-12-11). A row that holds two sections (Opening hours & contact,
// Classic's About & policies) gets a box for each. An empty box keeps the page
// style's heading. Nothing changes until Save; the Branding screen's own Save
// then keeps it. Mount it only while it's open. The names are worked out in page/sectionTitles.ts.

import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';

import { FloatingSheet } from '../../components/FloatingSheet';
import { PAGE_SECTION_TITLES } from '../../constants/pageStyles';
import { useTheme } from '../../contexts/ThemeContext';
import { tr, useTranslation } from '../../i18n';
import {
  SECTION_NAME_LABELS,
  SECTION_NAME_SUGGESTIONS,
  SECTION_TITLE_MAX_LENGTH,
  withSectionTitle,
  type RenamableSection,
  type SectionTitles,
} from './page/sectionTitles';

export function SectionNameSheet({
  visible,
  sections,
  titles,
  onClose,
  onSave,
}: {
  visible: boolean;
  /** The sections the row holds, a box each. */
  sections: readonly RenamableSection[];
  titles: SectionTitles | null;
  onClose: () => void;
  /** Every name, with this row's as typed. */
  onSave: (next: SectionTitles | null) => void;
}): React.ReactElement {
  useTranslation();
  const { palette: P } = useTheme();
  // Mounted each time it opens, so the boxes start from the names already given.
  const [drafts, setDrafts] = useState<Partial<Record<RenamableSection, string>>>(
    () => Object.fromEntries(sections.map(section => [section, titles?.[section] ?? ''])),
  );

  const save = () => {
    const next = sections.reduce<SectionTitles | null>(
      (all, section) => withSectionTitle(all, section, drafts[section] ?? ''),
      titles,
    );
    Haptics.selectionAsync().catch(() => {});
    onSave(next);
  };

  const two = sections.length > 1;
  return (
    <FloatingSheet visible={visible} onClose={onClose} avoidKeyboard>
      <ScrollView keyboardShouldPersistTaps="handled" bounces={false} style={styles.scroll}>
        <Text style={[styles.title, { color: P.text }]}>{tr('providerProfile.sectionTitles.title')}</Text>
        {sections.map(section => (
          <View key={section} style={styles.box} testID={`section-name-${section}`}>
            {two ? (
              <Text style={[styles.label, { color: P.sub }]}>{tr(SECTION_NAME_LABELS[section])}</Text>
            ) : null}
            <TextInput
              testID={`section-name-input-${section}`}
              value={drafts[section] ?? ''}
              onChangeText={text => setDrafts(current => ({ ...current, [section]: text }))}
              // The plain heading every style starts from.
              placeholder={PAGE_SECTION_TITLES[section]}
              placeholderTextColor={P.sub}
              maxLength={SECTION_TITLE_MAX_LENGTH}
              autoCapitalize="words"
              returnKeyType="done"
              accessibilityLabel={tr(SECTION_NAME_LABELS[section])}
              style={[styles.input, { color: P.text, borderColor: P.border, backgroundColor: P.surface }]}
            />
            <Text style={[styles.hint, { color: P.sub }]}>{tr('providerProfile.sectionTitles.emptyHint')}</Text>
            <Text style={[styles.pickHead, { color: P.sub }]}>{tr('providerProfile.sectionTitles.orPick')}</Text>
            <View style={styles.chips}>
              {SECTION_NAME_SUGGESTIONS[section].map(key => {
                const name = tr(key);
                const picked = (drafts[section] ?? '').trim() === name;
                return (
                  <TouchableOpacity
                    key={key}
                    testID={`section-name-chip-${section}`}
                    activeOpacity={0.7}
                    accessibilityRole="button"
                    accessibilityState={{ selected: picked }}
                    onPress={() => {
                      Haptics.selectionAsync().catch(() => {});
                      setDrafts(current => ({ ...current, [section]: name }));
                    }}
                    style={[
                      styles.chip,
                      { borderColor: picked ? P.accent : P.border, backgroundColor: picked ? P.accentDim : 'transparent' },
                    ]}
                  >
                    <Text style={[styles.chipText, { color: picked ? P.accentText : P.text }]}>{name}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </View>
        ))}
        <TouchableOpacity
          testID="section-name-save"
          activeOpacity={0.7}
          accessibilityRole="button"
          onPress={save}
          style={[styles.save, { backgroundColor: P.accent }]}
        >
          <Text style={[styles.saveText, { color: P.onAccent }]}>{tr('providerProfile.sectionTitles.save')}</Text>
        </TouchableOpacity>
      </ScrollView>
    </FloatingSheet>
  );
}

const styles = StyleSheet.create({
  scroll: { maxHeight: 560 },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center', marginBottom: 14 },
  box: { marginBottom: 16 },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 6 },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
  },
  hint: { fontSize: 12, lineHeight: 16, marginTop: 6 },
  pickHead: { fontSize: 12, fontWeight: '600', marginTop: 12, marginBottom: 8 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 999, paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { fontSize: 14 },
  save: { borderRadius: 14, paddingVertical: 14, alignItems: 'center', marginTop: 4 },
  saveText: { fontSize: 16, fontWeight: '600' },
});
