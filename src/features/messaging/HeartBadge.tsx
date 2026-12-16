// The small heart on a hearted chat message (20261216120000_chat_message_heart).
// It sits on the bubble's bottom corner that faces the middle of the chat:
// the right of the other person's bubble, the left of yours. The bubble's row
// leaves room under it (HEART_BADGE_CLEARANCE) so it never covers the next one.
import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../contexts/ThemeContext';
import { tr } from '../../i18n';

const SIZE = 20;
/** Space under a hearted bubble for the half of the badge that hangs below it. */
export const HEART_BADGE_CLEARANCE = 10;

export function HeartBadge({ mine }: { mine: boolean }) {
  const { palette: P } = useTheme();
  return (
    <View
      accessible
      accessibilityLabel={tr('shared.chat.heart.label')}
      style={[
        styles.badge,
        mine ? styles.mine : styles.theirs,
        { backgroundColor: P.surface, borderColor: P.border },
      ]}
    >
      <Ionicons name="heart" size={11} color={P.accent} />
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    position: 'absolute',
    bottom: -HEART_BADGE_CLEARANCE,
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    justifyContent: 'center',
  },
  theirs: { right: -6 },
  mine: { left: -6 },
});
