// src/features/providers/LogoZoomViewer.tsx
//
// A tap on a provider's logo circle: the same circle grows out of its place
// on the page to the middle of the screen, over the page, which stays visible
// behind a light blur. Nothing else on screen; a tap anywhere shrinks it back
// into place and closes it. (FullImageViewer is the full-screen viewer for
// documents and photos; this is only for the logo.)

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Platform, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { BlurView } from 'expo-blur';
import * as Haptics from 'expo-haptics';
import { LogoCircle } from '../../components/FramedLogo';
import type { LogoFraming } from '../../types/database';
import { tr } from '../../i18n';
import { useTranslation } from '../../i18n';

/** Where the tapped logo sits on screen (measureInWindow), so the zoom can
 *  grow out of it and shrink back into it. */
export interface LogoOrigin {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Props {
  uri: string | null | undefined;
  framing?: LogoFraming | null | undefined;
  visible: boolean;
  onClose: () => void;
  /** The logo that was tapped. Without it the circle grows from the middle. */
  origin?: LogoOrigin | null;
  /** Read out with the logo, e.g. the provider's name. */
  accessibilityName: string;
}

/** Widest the zoomed circle gets, so it stays a logo on a tablet. */
const MAX_SIZE = 360;
const OPEN_MS = 280;
const CLOSE_MS = 220;

// The website's blur, set straight in CSS: expo-blur's web version adds a
// 180% saturation boost on top of the blur, which made the page behind jump
// in colour as well as go soft.
const WEB_BLUR = { backdropFilter: 'blur(4px)', WebkitBackdropFilter: 'blur(4px)' } as object;

export function LogoZoomViewer({ uri, framing, visible, onClose, origin, accessibilityName }: Props) {
  // Re-render when the language changes (the text below uses tr()).
  useTranslation();
  const { width, height } = useWindowDimensions();
  const size = Math.min(width * 0.78, MAX_SIZE);
  // 0 = the logo in its place on the page, 1 = zoomed in the middle. One value
  // drives the backdrop and the circle, so they move as one.
  const progress = useRef(new Animated.Value(0)).current;
  // Stays mounted while it shrinks back, after the parent has asked to close.
  const [shown, setShown] = useState(false);
  const closing = useRef(false);

  useEffect(() => {
    if (!visible) {
      // Closed by the parent rather than a tap here: no shrink to wait for.
      if (!closing.current) setShown(false);
      return;
    }
    closing.current = false;
    setShown(true);
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: OPEN_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: true,
    }).start();
  }, [visible, progress]);

  const close = useCallback(() => {
    if (closing.current) return;
    closing.current = true;
    Haptics.selectionAsync().catch(() => {});
    Animated.timing(progress, {
      toValue: 0,
      duration: CLOSE_MS,
      easing: Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(() => {
      setShown(false);
      onClose();
    });
  }, [progress, onClose]);

  if (!uri) return null;

  // From the tapped logo's centre and size to the middle of the screen.
  const fromX = origin ? origin.x + origin.width / 2 - width / 2 : 0;
  const fromY = origin ? origin.y + origin.height / 2 - height / 2 : 0;
  const fromScale = origin && origin.width > 0 ? origin.width / size : 0.6;

  return (
    <Modal
      visible={visible || shown}
      transparent
      // The fade is drawn here, in step with the circle; the Modal's own fade
      // ran separately and brought the blur in at full strength first.
      animationType="none"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={close}
    >
      <Pressable
        style={StyleSheet.absoluteFill}
        onPress={close}
        accessibilityRole="button"
        accessibilityLabel={tr('shared.newc2.logoClose', { name: accessibilityName })}
      >
        {/* Half blurred: the profile still reads behind it. */}
        <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { opacity: progress }]}>
          {Platform.OS === 'web' ? (
            <View style={[StyleSheet.absoluteFill, WEB_BLUR]} />
          ) : (
            <BlurView intensity={20} tint="default" style={StyleSheet.absoluteFill} />
          )}
          <View style={[StyleSheet.absoluteFill, st.dim]} />
        </Animated.View>
        <View style={st.center} pointerEvents="none">
          <Animated.View
            style={[
              st.shadow,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                transform: [
                  { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [fromX, 0] }) },
                  { translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [fromY, 0] }) },
                  { scale: progress.interpolate({ inputRange: [0, 1], outputRange: [fromScale, 1] }) },
                ],
              },
            ]}
          >
            <LogoCircle
              uri={uri}
              framing={framing}
              style={[st.circle, { width: size, height: size, borderRadius: size / 2 }]}
            />
          </Animated.View>
        </View>
      </Pressable>
    </Modal>
  );
}

const st = StyleSheet.create({
  dim: { backgroundColor: 'rgba(0,0,0,0.18)' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  shadow: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.25,
    shadowRadius: 24,
    elevation: 12,
  },
  circle: {
    borderWidth: 4,
    borderColor: 'rgba(255, 253, 251, 0.9)',
    backgroundColor: '#FFFFFF',
  },
});
