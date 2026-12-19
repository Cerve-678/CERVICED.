/**
 * The website's linear gradient. metro.config.js swaps it in for
 * expo-linear-gradient's own web view, in the web build only; the phone app
 * never sees this file.
 *
 * Why: expo's web version keeps only a gradient's direction, so a band laid
 * out over part of a box spread over all of it (see linearGradientCss.ts).
 */
import React, { useMemo, useState } from 'react';
import { View, type ColorValue, type LayoutChangeEvent, type ViewProps } from 'react-native';
import { normalizeColor } from 'expo-linear-gradient/build/normalizeColor';

import { linearGradientCss } from './linearGradientCss';

type Props = ViewProps & {
  colors: readonly ColorValue[];
  locations?: readonly number[] | null;
  startPoint?: readonly [number, number] | null;
  endPoint?: readonly [number, number] | null;
};

export default function WebLinearGradient({ colors, locations, startPoint, endPoint, style, onLayout, ...rest }: Props) {
  const [size, setSize] = useState({ width: 1, height: 1 });
  const measure = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    // Nothing to draw at no size, and no line to lay the colours along.
    if (width > 0 && height > 0 && (width !== size.width || height !== size.height)) setSize({ width, height });
    onLayout?.(event);
  };
  const backgroundImage = useMemo(
    () => linearGradientCss(colors.map(color => String(normalizeColor(color))), locations, startPoint, endPoint, size.width, size.height),
    [colors, locations, startPoint, endPoint, size],
  );
  // backgroundImage is a web-only style react-native-web passes straight to CSS.
  return <View {...rest} style={[style, { backgroundImage } as object]} onLayout={measure} />;
}
