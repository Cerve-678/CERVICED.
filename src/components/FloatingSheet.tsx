import React from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { ComponentProps } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../contexts/ThemeContext';
import { readableSheet } from '../constants/readableWidth';
import { SlideUpOnMount } from './SlideUpOnMount';

/**
 * The client booking detail's "⋯" card: it floats inset from the edges,
 * rounded on all four corners, and slides up over a dim backdrop that fades
 * in. The chat's "⋯" menu (both hats) and the People you follow sheet use the
 * same card, so they look like the booking detail's menu.
 *
 * Tapping the backdrop, or the Android back button, calls `onClose`. With
 * `avoidKeyboard`, a card that holds a text box rises above the keyboard.
 */
export function FloatingSheet({
  visible,
  onClose,
  children,
  avoidKeyboard = false,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  avoidKeyboard?: boolean;
}) {
  const { palette: P, isDarkMode } = useTheme();
  const insets = useSafeAreaInsets();
  const backdrop = (
    <Pressable style={styles.backdrop} onPress={onClose}>
      <SlideUpOnMount>
        <Pressable
          style={[styles.card, { backgroundColor: P.surfaceRaised, marginBottom: Math.max(insets.bottom, 10) }]}
          onPress={(e) => e.stopPropagation()}
        >
          <View style={[styles.handle, { backgroundColor: isDarkMode ? 'rgba(255,255,255,0.18)' : 'rgba(0,0,0,0.14)' }]} />
          {children}
        </Pressable>
      </SlideUpOnMount>
    </Pressable>
  );
  return (
    <Modal visible={visible} animationType="fade" transparent statusBarTranslucent navigationBarTranslucent onRequestClose={onClose}>
      {avoidKeyboard ? (
        <KeyboardAvoidingView style={styles.fill} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          {backdrop}
        </KeyboardAvoidingView>
      ) : backdrop}
    </Modal>
  );
}

export interface FloatingSheetAction {
  key: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  title: string;
  subtitle?: string | undefined;
  onPress: () => void;
}

/**
 * A FloatingSheet of option rows: an icon tile, a title, a line under it, and
 * "›". An optional title and line sit above the rows; while `loading`, a
 * spinner stands in for them.
 */
export function FloatingActionSheet({
  visible,
  onClose,
  actions,
  title,
  subtitle,
  loading = false,
}: {
  visible: boolean;
  onClose: () => void;
  actions: readonly FloatingSheetAction[];
  title?: string | undefined;
  subtitle?: string | undefined;
  loading?: boolean;
}) {
  const { palette: P } = useTheme();
  return (
    <FloatingSheet visible={visible} onClose={onClose}>
      {title ? <Text style={[styles.title, { color: P.text }]}>{title}</Text> : null}
      {subtitle ? <Text style={[styles.subtitle, { color: P.sub }]}>{subtitle}</Text> : null}
      {loading ? <ActivityIndicator color={P.accent} style={{ marginVertical: 24 }} /> : (
      <View style={{ gap: 8 }}>
        {actions.map((action) => (
          <TouchableOpacity
            key={action.key}
            style={[styles.row, { backgroundColor: P.card, borderColor: P.border }]}
            activeOpacity={0.7}
            accessibilityRole="button"
            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {}); action.onPress(); }}
          >
            <View style={[styles.icon, { backgroundColor: P.accent + '22' }]}>
              <Ionicons name={action.icon} size={20} color={P.accentText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ fontWeight: '600', color: P.text }}>{action.title}</Text>
              {action.subtitle ? <Text style={{ color: P.sub, fontSize: 12 }}>{action.subtitle}</Text> : null}
            </View>
            <Text style={{ color: P.sub, fontSize: 20 }}>›</Text>
          </TouchableOpacity>
        ))}
      </View>
      )}
    </FloatingSheet>
  );
}

const styles = StyleSheet.create({
  // The 10pt side gap is the backdrop's padding, so on an iPad the card can
  // centre at the column's width instead of pinning to the left margin.
  fill: { flex: 1 },
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end', paddingHorizontal: 10 },
  card: { ...readableSheet, borderRadius: 28, padding: 18 },
  handle: { width: 38, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 16 },
  title: { fontSize: 18, fontWeight: '700', textAlign: 'center', marginBottom: 4 },
  subtitle: { fontSize: 13, textAlign: 'center', marginBottom: 16 },
  row: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 12 },
  icon: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
});
