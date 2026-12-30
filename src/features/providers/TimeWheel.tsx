// src/features/providers/TimeWheel.tsx
// The time wheel on DidYouBookSheet's "When is it?" step, drawn in the app's
// own type instead of the phone's spinner. Quarter-hour rows snap into a
// centre band; the centre row is large, the rows either side fade out.
// Tapping a row scrolls it into the band.
//
// Smoothness: the fade and the size follow the scroll on the native driver,
// so no row re-renders while the wheel moves. React only hears about the
// time once the wheel has come to rest.
import React, { memo, useCallback, useMemo, useRef, useState } from 'react';
import {
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  type ScrollViewInstance,
  StyleSheet,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { formatTime12 } from '../../utils/dateUtils';
import { WHEEL_MINUTES, minutesToHHMM, wheelIndexForOffset } from './whenIsItDates';

const ROW_HEIGHT = 32;
const VISIBLE_ROWS = 5;
const WHEEL_HEIGHT = ROW_HEIGHT * VISIBLE_ROWS;
const EDGE_PADDING = ROW_HEIGHT * Math.floor(VISIBLE_ROWS / 2);
/** Below this, a lifted finger leaves no momentum to wait for. */
const AT_REST_VELOCITY = 0.05;

/** "2:30pm" for every row, worked out once. */
const WHEEL_LABELS: readonly string[] = WHEEL_MINUTES.map(minutes => formatTime12(minutesToHHMM(minutes)));

interface TimeWheelProps {
  /** Minutes after midnight; must be one of WHEEL_MINUTES. */
  value: number;
  onChange: (minutes: number) => void;
  colors: { text: string; line: string; card: string };
}

interface WheelRowProps {
  index: number;
  label: string;
  scrollY: Animated.Value;
  color: string;
  onPress: (index: number) => void;
}

const WheelRow = memo(function WheelRow({ index, label, scrollY, color, onPress }: WheelRowProps) {
  const centre = index * ROW_HEIGHT;
  const inputRange = [centre - 2 * ROW_HEIGHT, centre - ROW_HEIGHT, centre, centre + ROW_HEIGHT, centre + 2 * ROW_HEIGHT];
  const opacity = scrollY.interpolate({ inputRange, outputRange: [0.3, 0.6, 1, 0.6, 0.3], extrapolate: 'clamp' });
  const scale = scrollY.interpolate({ inputRange, outputRange: [0.86, 0.92, 1.35, 0.92, 0.86], extrapolate: 'clamp' });
  return (
    <TouchableOpacity
      style={styles.row}
      onPress={() => onPress(index)}
      activeOpacity={0.7}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Animated.Text style={[styles.rowText, { color, opacity, transform: [{ scale }] }]}>{label}</Animated.Text>
    </TouchableOpacity>
  );
});

const TimeWheelBase: React.FC<TimeWheelProps> = ({ value, onChange, colors }) => {
  const scrollRef = useRef<ScrollViewInstance>(null);
  const startIndex = Math.max(0, WHEEL_MINUTES.indexOf(value));
  const [scrollY] = useState(() => new Animated.Value(startIndex * ROW_HEIGHT));
  // The row in the band as the wheel moves, for the haptic tick only.
  const tickIndexRef = useRef(startIndex);
  // The last time handed to onChange, so a drag end and a momentum end that
  // land on the same row don't both re-render the sheet.
  const settledRef = useRef(value);

  const tickAsRowsPass = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = wheelIndexForOffset(event.nativeEvent.contentOffset.y, ROW_HEIGHT);
    if (index === tickIndexRef.current) return;
    tickIndexRef.current = index;
    Haptics.selectionAsync().catch(() => {});
  }, []);

  const onScroll = useMemo(
    () => Animated.event([{ nativeEvent: { contentOffset: { y: scrollY } } }], {
      useNativeDriver: true,
      listener: tickAsRowsPass,
    }),
    [scrollY, tickAsRowsPass],
  );

  const commit = useCallback((index: number) => {
    const minutes = WHEEL_MINUTES[index];
    if (minutes === undefined || minutes === settledRef.current) return;
    settledRef.current = minutes;
    onChange(minutes);
  }, [onChange]);

  const handleMomentumEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    commit(wheelIndexForOffset(event.nativeEvent.contentOffset.y, ROW_HEIGHT));
  }, [commit]);

  // A flick carries on gliding after the finger lifts; settle on the
  // momentum end then, not here, or the sheet re-renders mid-glide.
  const handleDragEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const velocity = Math.abs(event.nativeEvent.velocity?.y ?? 0);
    if (velocity > AT_REST_VELOCITY) return;
    commit(wheelIndexForOffset(event.nativeEvent.contentOffset.y, ROW_HEIGHT));
  }, [commit]);

  const handleRowPress = useCallback((index: number) => {
    scrollRef.current?.scrollTo({ y: index * ROW_HEIGHT, animated: true });
    commit(index);
  }, [commit]);

  return (
    <View style={[styles.wheel, { backgroundColor: colors.card }]}>
      <View pointerEvents="none" style={[styles.band, { borderColor: colors.line }]} />
      <Animated.ScrollView
        ref={scrollRef}
        style={styles.scroll}
        contentContainerStyle={styles.content}
        contentOffset={{ x: 0, y: startIndex * ROW_HEIGHT }}
        showsVerticalScrollIndicator={false}
        snapToInterval={ROW_HEIGHT}
        decelerationRate="fast"
        nestedScrollEnabled
        scrollEventThrottle={16}
        onScroll={onScroll}
        onMomentumScrollEnd={handleMomentumEnd}
        onScrollEndDrag={handleDragEnd}
      >
        {WHEEL_MINUTES.map((minutes, index) => (
          <WheelRow
            key={minutes}
            index={index}
            label={WHEEL_LABELS[index] ?? ''}
            scrollY={scrollY}
            color={colors.text}
            onPress={handleRowPress}
          />
        ))}
      </Animated.ScrollView>
    </View>
  );
};

/** Memoised: the sheet re-renders when the day or treatment changes, and
 *  none of that should redraw 65 rows. */
export const TimeWheel = memo(TimeWheelBase);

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
  rowText: { fontFamily: 'BakbakOne-Regular', fontSize: 17 },
});
