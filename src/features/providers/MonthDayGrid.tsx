// src/features/providers/MonthDayGrid.tsx
// The month calendar on DidYouBookSheet's "When is it?" step: month name
// with arrows, Monday-first weekday letters, and the days as numerals. The
// picked day sits in an accent circle; days outside the window the database
// accepts are faded and can't be tapped.
import React, { memo, useMemo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { dayName, formatShortDayDate, monthName } from '../../utils/dateUtils';
import { useTranslation } from '../../i18n';
import {
  MONDAY_FIRST_DAY_INDEXES,
  addMonths,
  canShowMonth,
  isInEntryWindow,
  isSameDay,
  monthGrid,
} from './whenIsItDates';

interface MonthDayGridProps {
  month: Date;
  selected: Date;
  today: Date;
  onSelect: (day: Date) => void;
  onMonthChange: (month: Date) => void;
  colors: { text: string; sub: string; accent: string; onAccent: string; card: string };
}

const MonthDayGridBase: React.FC<MonthDayGridProps> = ({
  month,
  selected,
  today,
  onSelect,
  onMonthChange,
  colors,
}) => {
  const { t } = useTranslation();
  const cells = useMemo(() => monthGrid(month), [month]);
  const previous = addMonths(month, -1);
  const next = addMonths(month, 1);
  const canGoBack = canShowMonth(previous, today);
  const canGoForward = canShowMonth(next, today);

  const step = (target: Date) => {
    Haptics.selectionAsync().catch(() => {});
    onMonthChange(target);
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card }]}>
      <View style={styles.monthRow}>
        <TouchableOpacity
          onPress={() => step(previous)}
          disabled={!canGoBack}
          style={[styles.arrow, !canGoBack && styles.faded]}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('providerProfile.didYouBook.previousMonth')}
        >
          <Ionicons name="chevron-back" size={18} color={colors.sub} />
        </TouchableOpacity>
        <Text style={[styles.monthName, { color: colors.text }]}>
          {monthName(month.getMonth())}{' '}
          <Text style={{ color: colors.sub }}>{month.getFullYear()}</Text>
        </Text>
        <TouchableOpacity
          onPress={() => step(next)}
          disabled={!canGoForward}
          style={[styles.arrow, styles.arrowRight, !canGoForward && styles.faded]}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel={t('providerProfile.didYouBook.nextMonth')}
        >
          <Ionicons name="chevron-forward" size={18} color={colors.text} />
        </TouchableOpacity>
      </View>

      <View style={styles.grid}>
        {MONDAY_FIRST_DAY_INDEXES.map(dayIndex => (
          <Text key={`head-${dayIndex}`} style={[styles.head, { color: colors.sub }]}>
            {dayName(dayIndex, 'short').charAt(0).toUpperCase()}
          </Text>
        ))}
        {cells.map((day, index) => {
          if (!day) return <View key={`blank-${month.getMonth()}-${index}`} style={styles.cell} />;
          const isSelected = isSameDay(day, selected);
          const isToday = isSameDay(day, today);
          const enabled = isInEntryWindow(day, today);
          return (
            <TouchableOpacity
              key={day.toDateString()}
              style={styles.cell}
              disabled={!enabled}
              onPress={() => { Haptics.selectionAsync().catch(() => {}); onSelect(day); }}
              activeOpacity={0.75}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected, disabled: !enabled }}
              accessibilityLabel={formatShortDayDate(day)}
            >
              <View
                style={[
                  styles.dayCircle,
                  isToday && !isSelected && { borderColor: colors.accent, borderWidth: 1.5 },
                  isSelected && { backgroundColor: colors.accent },
                  !enabled && styles.faded,
                ]}
              >
                <Text style={[styles.dayNumber, { color: isSelected ? colors.onAccent : colors.text }]}>
                  {day.getDate()}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

/** Memoised: the sheet re-renders when the time or treatment changes, and
 *  the month doesn't need to redraw for either. */
export const MonthDayGrid = memo(MonthDayGridBase);

const styles = StyleSheet.create({
  card: { borderRadius: 24, paddingHorizontal: 10, paddingTop: 8, paddingBottom: 8 },
  monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 },
  arrow: { width: 44, height: 44, justifyContent: 'center', paddingLeft: 6 },
  arrowRight: { alignItems: 'flex-end', paddingLeft: 0, paddingRight: 6 },
  monthName: { fontFamily: 'BakbakOne-Regular', fontSize: 19 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  head: { width: `${100 / 7}%`, textAlign: 'center', fontFamily: 'Jura-VariableFont_wght', fontSize: 11, fontWeight: '700', letterSpacing: 1, marginBottom: 4 },
  cell: { width: `${100 / 7}%`, height: 42, alignItems: 'center', justifyContent: 'center' },
  dayCircle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  dayNumber: { fontFamily: 'BakbakOne-Regular', fontSize: 16 },
  faded: { opacity: 0.3 },
});
