import React, { useEffect, useRef } from 'react';
import { Animated, Modal, Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '../contexts/ThemeContext';
import { useSystemBottomInset } from '../utils/bottomSafeGap';
import { readableSheet } from '../constants/readableWidth';
import { KeyboardDismissView } from './KeyboardDismissView';
import { tr } from '../i18n';

/**
 * The spring a pop-up rises on. The app dialog (the chat's "⋯" menu, every
 * confirm) and PopSheet both use it, so a sheet a screen builds itself comes
 * up exactly like one the dialog system shows.
 */
export const POP_SPRING = { useNativeDriver: true, speed: 18, bounciness: 4 } as const;

/** How far below its resting place a pop-up starts, in points. */
export const POP_RISE = 40;

/**
 * A bottom sheet with the app dialog's look and entrance: anchored to the
 * bottom edge, rounded top, a grabber, and a small spring up as it fades in.
 * For a pop-up whose content is the screen's own (a form, a list, rows of
 * options), where `useAppDialog().showConfirm` only takes a title and buttons.
 *
 * Tapping the backdrop calls `onClose`, as does the Android back button. Keep
 * the keyboard clear by default: a sheet with a text field rises above it, and
 * a tap on the sheet outside the field puts the keyboard away.
 */
export function PopSheet({
  visible,
  onClose,
  children,
  style,
}: {
  visible: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Extra style for the sheet itself, e.g. its own padding or height. */
  style?: StyleProp<ViewStyle>;
}) {
  const { palette: P } = useTheme();
  const bottomInset = useSystemBottomInset();
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!visible) return;
    anim.setValue(0);
    Animated.spring(anim, { toValue: 1, ...POP_SPRING }).start();
  }, [anim, visible]);

  return (
    <Modal visible={visible} transparent statusBarTranslucent navigationBarTranslucent animationType="none" onRequestClose={onClose}>
      <KeyboardDismissView style={styles.fill} dismissOnTap>
        <Pressable style={[StyleSheet.absoluteFill, styles.backdrop]} onPress={onClose} accessibilityLabel={tr('common.close')} />
        <Animated.View
          style={[
            styles.sheet,
            { backgroundColor: P.surfaceRaised, paddingBottom: bottomInset + 20 },
            {
              opacity: anim,
              transform: [{ translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [POP_RISE, 0] }) }],
            },
            style,
          ]}
        >
          <View style={[styles.handle, { backgroundColor: P.border }]} />
          {children}
        </Animated.View>
      </KeyboardDismissView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, justifyContent: 'flex-end' },
  backdrop: { backgroundColor: 'rgba(0,0,0,0.45)' },
  sheet: {
    ...readableSheet,
    maxHeight: '88%',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
    paddingHorizontal: 20,
    paddingTop: 12,
  },
  handle: { width: 36, height: 4, borderRadius: 2, alignSelf: 'center', marginBottom: 20 },
});
