import React from 'react';
import { Keyboard, Pressable, StyleSheet } from 'react-native';
import { tr } from '../i18n';

interface SheetBackdropProps {
  onClose: () => void;
  /** While the sheet is sending something, a tap outside does nothing. */
  disabled?: boolean;
}

/**
 * The space around a sheet: tapping it closes the sheet. With the keyboard up
 * the first tap only puts the keyboard away. Goes inside the Modal's overlay,
 * before the sheet itself, so taps on the sheet never reach it.
 */
export function SheetBackdrop({ onClose, disabled = false }: SheetBackdropProps) {
  return (
    <Pressable
      style={StyleSheet.absoluteFill}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={tr('common.close')}
      onPress={() => {
        if (Keyboard.isVisible()) Keyboard.dismiss();
        else onClose();
      }}
    />
  );
}
