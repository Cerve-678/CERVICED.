import React, { useRef, useState } from 'react';
import { Text, TouchableOpacity, View, StyleSheet, ScrollView } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import type { SearchBounds, Point } from './discovery';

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

export function SearchMap<T extends Point & { id: string; name: string }>({
  cards,
  apply,
  open,
  center,
}: {
  cards: T[];
  apply: (area: SearchBounds) => void;
  open: (card: T) => void;
  center: { latitude: number; longitude: number } | null;
}) {
  const { default: MapView, Marker } = require('react-native-maps') as typeof import('react-native-maps');
  const { palette: P } = useTheme();
  const points = cards.filter((c) => c.latitude != null && c.longitude != null);
  const first = points[0];
  const [initial] = useState<SearchBounds>(() => ({
    latitude: first?.latitude ?? center?.latitude ?? 54,
    longitude: first?.longitude ?? center?.longitude ?? -2,
    latitudeDelta: first || center ? 0.18 : 11,
    longitudeDelta: first || center ? 0.18 : 9,
  }));
  const region = useRef(initial);
  return (
    <View style={{ height: 260 }}>
      <MapView
        style={StyleSheet.absoluteFill}
        initialRegion={initial}
        onRegionChangeComplete={(area) => {
          region.current = area;
        }}
      >
        {points.slice(0, 150).map((card) => (
          <Marker
            key={card.id}
            title={card.name}
            coordinate={{
              latitude: Number(card.latitude!.toFixed(2)),
              longitude: Number(card.longitude!.toFixed(2)),
            }}
            onCalloutPress={() => open(card)}
          />
        ))}
      </MapView>
      <TouchableOpacity
        accessibilityRole="button"
        style={[styles.mapButton, { backgroundColor: P.card }]}
        onPress={() => apply(region.current)}
      >
        <Text style={{ color: P.text }}>Search this area</Text>
      </TouchableOpacity>
      <Text
        style={{ position: 'absolute', top: 8, left: 8, color: P.text, backgroundColor: P.card, padding: 5 }}
      >
        {points.length ? 'Approximate locations' : 'No mapped results'}
      </Text>
    </View>
  );
}
const styles = StyleSheet.create({
  choices: { alignItems: 'center', gap: 18, paddingTop: 8 },
  title: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  row: { flexDirection: 'row', gap: 6 },
  pill: { paddingHorizontal: 12, paddingVertical: 9, borderRadius: 18, borderWidth: 1 },
  mapButton: {
    position: 'absolute',
    bottom: 26,
    alignSelf: 'center',
    borderRadius: 22,
    paddingHorizontal: 18,
    paddingVertical: 12,
  },
});
