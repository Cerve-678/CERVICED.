// A "…" that fills in one dot at a time, for text that describes something
// still in progress ("Building…"). Render it INSIDE a <Text> so it inherits
// that text's font, size and colour.
//
// All three dots are always laid out (the unlit ones are transparent), so the
// line never changes width as they step. The timer lives here, so only this
// tiny Text re-renders, not the screen around it. With Reduce Motion on, it
// shows a still "…".
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Text } from 'react-native';

const STEP_MS = 450;

export function AnimatedEllipsis() {
  const [lit, setLit] = useState(3);
  const [still, setStill] = useState(false);

  useEffect(() => {
    let alive = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((on) => { if (alive) setStill(on); })
      .catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setStill);
    return () => { alive = false; sub.remove(); };
  }, []);

  useEffect(() => {
    if (still) { setLit(3); return undefined; }
    const id = setInterval(() => setLit((n) => (n % 3) + 1), STEP_MS);
    return () => clearInterval(id);
  }, [still]);

  return (
    <Text>
      {[1, 2, 3].map((i) => (
        <Text key={i} style={i > lit ? { color: 'transparent' } : undefined}>.</Text>
      ))}
    </Text>
  );
}
