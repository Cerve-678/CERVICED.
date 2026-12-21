import React from 'react';
import { Text, TouchableOpacity, View, StyleSheet, ScrollView } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';

export type Suggestion = { label: string; query: string };
export function SearchChoices({
  groups,
  choose,
  clear,
}: {
  groups: [string, Suggestion[]][];
  choose: (query: string) => void;
  clear?: (() => void) | undefined;
}) {
  const { palette: P } = useTheme();
  if (!groups.some(([, items]) => items.length)) return null;
  return (
    <ScrollView
      horizontal
      keyboardShouldPersistTaps="handled"
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.choices}
    >
      {groups.map(([title, items]) =>
        items.length ? (
          <View key={title}>
            <Text style={[styles.title, { color: P.sub }]}>{title}</Text>
            <View style={styles.row}>
              {items.map(({ label, query }) => (
                <TouchableOpacity
                  key={query}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  style={[styles.pill, { backgroundColor: P.card, borderColor: P.sep }]}
                  onPress={() => choose(query)}
                >
                  <Text numberOfLines={1} style={{ color: P.text, maxWidth: 200 }}>
                    {label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ) : null,
      )}
      {clear && (
        <TouchableOpacity onPress={clear}>
          <Text style={{ color: P.accent }}>Clear history</Text>
        </TouchableOpacity>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  choices: { alignItems: 'center', gap: 18, paddingTop: 8 },
  title: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  row: { flexDirection: 'row', gap: 6 },
  pill: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18, borderWidth: 1 },
});
