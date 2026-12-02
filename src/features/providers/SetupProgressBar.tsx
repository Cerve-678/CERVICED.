/**
 * The setup bar: "YOUR SETUP" on the left, what's left on the right, and the
 * progress track underneath. Shared by My Profile's setup card and the Setup
 * checklist page so the two always read the same. No "x/17" counts — only
 * what's left (user, 2026-12-02).
 */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { withAlpha } from '../../constants/providerThemes';
import { useTranslation } from '../../i18n';
import { setupLeftWords, type SetupChecklist } from './setupChecklist';

interface Props {
  checklist: SetupChecklist;
  /** Amber while not live, the accent once live. A hex colour. */
  tone: string;
  labelColor: string;
}

export const SetupProgressBar = React.memo(({ checklist, tone, labelColor }: Props) => {
  const { t } = useTranslation();
  const percent = Math.round(checklist.ratio * 100);
  return (
    <View>
      <View style={st.head}>
        <Text style={[st.eyebrow, { color: labelColor }]}>{t('providerProfile.setup.yourSetup').toUpperCase()}</Text>
        <Text style={[st.eyebrow, st.words, { color: labelColor }]} numberOfLines={1}>
          {setupLeftWords(checklist)}
        </Text>
      </View>
      <View
        style={[st.track, { backgroundColor: withAlpha(tone, 0.16) }]}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: percent }}
      >
        <View style={[st.fill, { backgroundColor: tone, width: `${percent}%` }]} />
      </View>
    </View>
  );
});
SetupProgressBar.displayName = 'SetupProgressBar';

const st = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 8 },
  eyebrow: { fontFamily: 'Jura-VariableFont_wght', fontWeight: '800', fontSize: 10, letterSpacing: 1.1 },
  words: { flexShrink: 1, textAlign: 'right' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
});
