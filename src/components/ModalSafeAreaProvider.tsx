import React from 'react';
import { Platform } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

/**
 * The safe-area provider for what a <Modal> shows.
 *
 * On a phone a Modal is its own native surface, so the app root's provider
 * can't measure it and the Modal needs one of its own.
 *
 * On the web a Modal is part of the same page, so the page's own provider
 * already gives the right insets. A provider of its own there measures the
 * Modal while it is still sliding up from below the screen and takes the
 * part still off-screen as a bottom inset (about 650px on a phone). It
 * never measures again once the slide ends, so a SafeAreaView inside pads
 * its content away: Safari sometimes showed All Reviews with no reviews
 * until it was closed and opened again.
 */
export function ModalSafeAreaProvider({ children }: { children: React.ReactNode }) {
  if (Platform.OS === 'web') return <>{children}</>;
  return <SafeAreaProvider>{children}</SafeAreaProvider>;
}
