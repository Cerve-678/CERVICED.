// src/features/maintenance/AskCard.tsx
//
// "After your appointments": one card per completed appointment that is
// waiting for the client's answer to "want us to remember when it's next
// due?". Nothing becomes a reminder until she says yes (owner, 2026-12-06:
// "it should ask after the appointment"). She can change the timing first;
// "Not this one" removes it. Unanswered, the server removes it after two
// weeks (process_maintenance_reminders).

import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import type { AppTheme } from '../../constants/theme';
import { MAINTENANCE_MAX_WEEKS, MAINTENANCE_MIN_WEEKS } from '../../constants/maintenanceServiceTypes';
import type { MaintenanceItem } from '../../types/maintenance';
import type { TranslationKey, TranslationParams, useTranslation } from '../../i18n';
import { formatShortDayDate } from '../../utils/dateUtils';
import { iconFor } from './MaintenanceItemCard';
import { askTimingLine } from './presentation';
import { FONT_BODY, FONT_DISPLAY, GhostButton, PrimaryButton, WeekStepper, ui, hapticLight } from './ui';

type T = (key: TranslationKey, params?: TranslationParams) => string;
type TP = ReturnType<typeof useTranslation>['tp'];

interface Props {
  item: MaintenanceItem;
  P: AppTheme;
  t: T;
  tp: TP;
  highlighted?: boolean;
  busy?: boolean;
  /** Yes, at this many weeks (the suggested interval unless she changed it). */
  onKeep: (item: MaintenanceItem, weeks: number) => void;
  onDecline: (item: MaintenanceItem) => void;
}

function AskCardImpl({ item, P, t, tp, highlighted, busy, onKeep, onDecline }: Props) {
  const suggested = item.repeatWeeks ?? 4;
  const [weeks, setWeeks] = useState(suggested);
  const [changing, setChanging] = useState(false);
  const line = askTimingLine(item, weeks);
  const who = item.providerName ?? t('maintenance.item.noProvider');

  const timing = line.kind === 'provider'
    ? t('maintenance.rhythm.provider', { provider: line.provider, weeks: line.weeks })
    : line.kind === 'learned'
      ? t('maintenance.rhythm.learned', { from: line.from, weeks: line.weeks })
      : t('maintenance.ask.every', { weeks: tp('maintenance.weeks', line.weeks) });

  return (
    <View style={[ui.card, styles.card, { backgroundColor: P.card, borderColor: highlighted ? P.accent : P.border }]}>
      <View style={styles.top}>
        <View style={[styles.ico, { backgroundColor: P.accentDim }]}>
          <Ionicons name={iconFor(item)} size={18} color={P.accentText} />
        </View>
        <View style={styles.main}>
          <Text style={[styles.title, { color: P.text }]} numberOfLines={2}>{item.title}</Text>
          <Text style={[styles.sub, { color: P.sub }]} numberOfLines={1}>
            {item.lastDoneOn
              ? t('maintenance.ask.on', { who, date: formatShortDayDate(item.lastDoneOn) })
              : who}
          </Text>
        </View>
      </View>

      <Text style={[styles.question, { color: P.text }]}>{t('maintenance.ask.question')}</Text>

      {changing ? (
        <WeekStepper
          value={weeks}
          min={MAINTENANCE_MIN_WEEKS}
          max={MAINTENANCE_MAX_WEEKS}
          onChange={setWeeks}
          P={P}
          unit={n => t('maintenance.ask.every', { weeks: tp('maintenance.weeks', n) })}
        />
      ) : (
        <View style={styles.timingRow}>
          <Ionicons name="repeat-outline" size={14} color={P.sub} />
          <Text style={[styles.timing, { color: P.sub }]} numberOfLines={2}>{timing}</Text>
          <GhostButton
            small
            P={P}
            label={t('maintenance.ask.change')}
            disabled={busy}
            onPress={() => { hapticLight(); setChanging(true); }}
          />
        </View>
      )}

      <View style={styles.foot}>
        <GhostButton small P={P} label={t('maintenance.ask.no')} disabled={busy} onPress={() => onDecline(item)} />
        <View style={{ flex: 1 }} />
        <PrimaryButton small P={P} label={t('maintenance.ask.yes')} disabled={busy} onPress={() => onKeep(item, weeks)} />
      </View>
    </View>
  );
}

export const AskCard = React.memo(AskCardImpl);

const styles = StyleSheet.create({
  card: { padding: 14, gap: 10 },
  top: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  ico: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  main: { flex: 1, minWidth: 0 },
  title: { fontFamily: FONT_DISPLAY, fontSize: 15, letterSpacing: 0.8, lineHeight: 19 },
  sub: { fontFamily: FONT_BODY, fontSize: 12.5, marginTop: 2, lineHeight: 17 },
  question: { fontFamily: FONT_BODY, fontSize: 14, lineHeight: 19, fontWeight: '600' },
  timingRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  timing: { flex: 1, fontFamily: FONT_BODY, fontSize: 12.5, lineHeight: 17 },
  foot: { flexDirection: 'row', alignItems: 'center', gap: 8 },
});
