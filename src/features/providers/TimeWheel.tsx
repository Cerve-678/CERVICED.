// src/features/providers/TimeWheel.tsx
// The time wheel on DidYouBookSheet's "When is it?" step, drawn in the app's
// own type instead of the phone's spinner. Quarter-hour rows snap into a
// centre band; the centre row is large, the rows either side fade out.
// Tapping a row scrolls it into the band.
import React, { useCallback, useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  ScrollView,
  type ScrollViewInstance,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { formatTime12 } from '../../utils/dateUtils';
import { WHEEL_MINUTES, minutesOnDay, wheelIndexForOffset } from './whenIsItDates';

const ROW_HEIGHT = 32;
const VISIBLE_ROWS = 5;
const WHEEL_HEIGHT = ROW_HEIGHT * VISIBLE_ROWS;
const EDGE_PADDING = ROW_HEIGHT * Math.floor(VISIBLE_ROWS / 2);

interface TimeWheelProps {
  /** Minutes after midnight; must be one of WHEEL_MINUTES. */
  value: number;
  day: Date;
  onChange: (minutes: number) => void;
  colors: { text: string; sub: string; line: string; card: string };
}

export const TimeWheel: React.FC<TimeWheelProps> = ({ value, day, onChange, colors }) => {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const startIndex = Math.max(0, WHEEL_MINUTES.indexOf(value));
  // The row in the band while the finger is still moving, so the big type
  // follows the scroll rather than waiting for it to settle.
  const [liveIndex, setLiveIndex] = useState(startIndex);
  const liveIndexRef = useRef(startIndex);

  const handleScroll = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = wheelIndexForOffset(event.nativeEvent.contentOffset.y, ROW_HEIGHT);
    if (index === liveIndexRef.current) return;
    liveIndexRef.current = index;
    Haptics.selectionAsync().catch(() => {});
    setLiveIndex(index);
  }, []);

  const settle = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = wheelIndexForOffset(event.nativeEvent.contentOffset.y, ROW_HEIGHT);
    const minutes = WHEEL_MINUTES[index];
    if (minutes !== undefined) onChange(minutes);
  }, [onChange]);

  const scrollToIndex = (index: number) => {
    scrollRef.current?.scrollTo({ y: index * ROW_HEIGHT, animated: true });
    const minutes = WHEEL_MINUTES[index];
    if (minutes !== undefined) onChange(minutes);
  };

  return (
    <View style={[styles.wheel, { backgroundColor: colors.card }]}>
      <View pointerEvents="none" style={[styles.band, { borderColor: colors.line }]} />
      <ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        contentOffset={{ x: 0, y: startIndex * ROW_HEIGHT }}
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW_HEIGHT}
        decelerationRate="fast"
        nestedScrollEnabled
        scrollEventThrottle={16}
        onScroll={handleScroll}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={settle}
      >
        {WHEEL_MINUTES.map((minutes, index) => {
          const distance = Math.abs(index - liveIndex);
          const isCentre = distance === 0;
          return (
            <TouchableOpacity
              key={minutes}
              style={styles.row}
              onPress={() => scrollToIndex(index)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityState={{ selected: isCentre }}
            >
              <Text
                style={[
                  isCentre ? styles.centreText : styles.rowText,
                  { color: isCentre ? colors.text : colors.sub, opacity: isCentre ? 1 : distance === 1 ? 0.8 : 0.45 },
                ]}
              >
                {formatTime12(minutesOnDay(day, minutes))}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  wheel: { height: WHEEL_HEIGHT, borderRadius: 24, overflow: 'hidden' },
  band: {
    position: 'absolute',
    left: 16,
    right: 16,
    top: EDGE_PADDING,
    height: ROW_HEIGHT,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  scroll: { flex: 1 },
  content: { paddingVertical: EDGE_PADDING },
  row: { height: ROW_HEIGHT, alignItems: 'center', justifyContent: 'center' },
  rowText: { fontFamily: 'BakbakOne-Regular', fontSize: 16 },
  centreText: { fontFamily: 'BakbakOne-Regular', fontSize: 23 },
});
