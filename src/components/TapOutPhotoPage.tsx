// One page of a full-screen photo viewer: the photo drawn at its own shape,
// centred, with a tap anywhere off the picture closing the viewer (owner,
// 2026-12-30: "allow tap out when viewing portfolio and image picture").
// A tap on the photo itself does nothing, and a sideways swipe still pages
// the list it sits in.

import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Image, type ImageProps } from 'expo-image';

/** The largest box of the photo's shape (height over width) that fits inside
 *  width × height, so nothing around the picture belongs to it. */
export function fitInside(width: number, height: number, ratio: number | null): { width: number; height: number } {
  if (!ratio || ratio <= 0 || width <= 0 || height <= 0) return { width, height };
  return width * ratio <= height
    ? { width, height: width * ratio }
    : { width: height / ratio, height };
}

interface TapOutPhotoPageProps {
  source: NonNullable<ImageProps['source']>;
  width: number;
  height: number;
  onTapOut: () => void;
}

export function TapOutPhotoPage({ source, width, height, onTapOut }: TapOutPhotoPageProps) {
  // Height over width, from the photo once it loads. Until then the photo
  // fills the page, so an early tap can't close it from on top of the picture.
  const [ratio, setRatio] = useState<number | null>(null);
  const box = fitInside(width, height, ratio);
  return (
    <Pressable style={{ width, height, alignItems: 'center', justifyContent: 'center' }} onPress={onTapOut}>
      {/* Takes the touch, so a tap on the picture doesn't reach the page. */}
      <View style={box} onStartShouldSetResponder={() => true}>
        <Image
          source={source}
          style={box}
          contentFit="contain"
          transition={0}
          onLoad={event => {
            const { width: w, height: h } = event.source;
            if (w > 0 && h > 0) setRatio(h / w);
          }}
        />
      </View>
    </Pressable>
  );
}
