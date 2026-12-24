import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { Text } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { fireEvent, render } from '@testing-library/react-native';
import {
  CUSTOM_SERVICE_LAYOUTS,
  DEFAULT_CUSTOM_CHOICES,
  customPageStyle,
  encodeCustomChoices,
  parseCustomChoices,
  withPart,
} from '../constants/customPageStyle';
import { LinenCarousel, linenColours, photoWheelPlace } from '../features/providers/heroes/LinenHero';

const list = readFileSync(join(__dirname, '..', 'features', 'providers', 'page', 'ProviderPageServices.tsx'), 'utf8');
const IVORY = linenColours('#7A6351', '#FBF9F4');

describe('Photo Wheel services in Custom (owner, 2026-12-24: "I did like this previous look so add in custom")', () => {
  it('is offered near the front of Services, lays services out on the wheel, and saves', () => {
    const keys = CUSTOM_SERVICE_LAYOUTS.map(o => o.key);
    expect(keys.indexOf('wheel')).toBe(2);
    const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'wheel');
    expect(customPageStyle(choices).serviceLayout).toBe('photoWheel');
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('puts the photos on a wheel: the middle upright, the next lower, smaller and tilted', () => {
    expect(photoWheelPlace(0, 300)).toEqual({ x: 0, y: 0, deg: 0, scale: 1, opacity: 1 });
    const right = photoWheelPlace(1, 300);
    expect(right.x).toBeGreaterThan(200);
    expect(right.y).toBeGreaterThan(0);
    expect(right.deg).toBe(18);
    expect(photoWheelPlace(-1, 300).deg).toBe(-18);
    expect(photoWheelPlace(2, 300).opacity).toBe(0);
  });

  it('keeps the card centred under the wheel, with no photo of its own', () => {
    expect(list).toContain('shape={serviceWheel ? "wheel" : "lean"}');
    expect(list).toContain('styles.serviceItem, turningPhotos && styles.linenItem,');
    expect(list).toContain('styles.serviceInfo, turningPhotos && styles.linenInfo,');
    expect(list).toContain('serviceWheel && styles.serviceNameCentred,');
    expect(list).toContain('{serviceNoPhoto || turningPhotos ? null : (() => {');
  });

  it('turns without arrows, the card staying put', () => {
    const onTurn = jest.fn();
    const photos = [
      { source: 'https://x/1.jpg', name: 'Gel Manicure' },
      { source: 'https://x/2.jpg', name: 'BIAB' },
    ];
    const page = render(
      <GestureHandlerRootView>
        <LinenCarousel shape="wheel" count={2} index={0} onTurn={onTurn} photos={photos} photoWidth={300} onOpenPhotos={jest.fn()} colours={IVORY}>
          <Text>the card</Text>
        </LinenCarousel>
      </GestureHandlerRootView>,
    );
    expect(page.queryByLabelText('Next service')).toBeNull();
    fireEvent(page.getByRole('adjustable'), 'accessibilityAction', { nativeEvent: { actionName: 'increment' } });
    expect(onTurn).toHaveBeenLastCalledWith(1);
    expect(page.getByText('the card')).toBeTruthy();
  });
});
