// src/features/providers/page/AboutPortrait.tsx
//
// Branding → "A photo of you" (providers.portrait_url, owner 2026-12-01: some
// providers want to show their face). A round photo of the provider beside
// their About, on every page style: in the About section, on the Classic card,
// and in the top for the styles that carry their About there. Without a photo
// the About is drawn exactly as before.

import React from "react";
import { Image, StyleSheet, View } from "react-native";

export function AboutWithPortrait({
  uri,
  name,
  ringColor,
  children,
  tall = false,
}: {
  uri: string | null | undefined;
  /** Their business name, for screen readers. */
  name: string;
  /** The fine ring round the photo: the ink of wherever the About sits. */
  ringColor: string;
  children: React.ReactNode;
  /** A tall rounded photo beside a centred About, like nikahairlab's "Meet your artist" (Collage). */
  tall?: boolean;
}) {
  if (!uri) return <>{children}</>;
  return (
    <View style={[styles.row, tall && styles.tallRow]}>
      <Image
        source={{ uri }}
        style={tall ? styles.tallPhoto : [styles.photo, { borderColor: ringColor }]}
        fadeDuration={0}
        accessible
        accessibilityRole="image"
        accessibilityLabel={`Photo of ${name}`}
      />
      <View style={[styles.text, tall && styles.tallText]}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-start", gap: 14 },
  photo: { width: 76, height: 76, borderRadius: 38, borderWidth: 1.5 },
  text: { flex: 1, minWidth: 0 },
  tallRow: { alignItems: "center", gap: 16 },
  tallPhoto: { width: "42%", aspectRatio: 0.7, borderRadius: 22 },
  // The About's lines are centred by the caller's text style.
  tallText: { alignItems: "center" },
});
