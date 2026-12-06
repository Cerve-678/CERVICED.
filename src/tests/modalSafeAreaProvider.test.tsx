import React from 'react';
import { Platform, Text } from 'react-native';
import { render } from '@testing-library/react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { ModalSafeAreaProvider } from '../components/ModalSafeAreaProvider';

describe('ModalSafeAreaProvider', () => {
  const originalOS = Platform.OS;
  afterEach(() => {
    Object.defineProperty(Platform, 'OS', { value: originalOS, configurable: true });
  });

  it('gives a Modal its own provider on a phone', () => {
    Object.defineProperty(Platform, 'OS', { value: 'ios', configurable: true });
    // The provider holds its children back until it has measured, which a
    // test renderer never does, so only the provider itself is checked here.
    const { UNSAFE_queryAllByType } = render(
      <ModalSafeAreaProvider><Text>All Reviews</Text></ModalSafeAreaProvider>,
    );
    expect(UNSAFE_queryAllByType(SafeAreaProvider)).toHaveLength(1);
  });

  it("uses the page's own provider on the web, which doesn't measure the Modal mid-slide", () => {
    Object.defineProperty(Platform, 'OS', { value: 'web', configurable: true });
    const { UNSAFE_queryAllByType, getByText } = render(
      <ModalSafeAreaProvider><Text>All Reviews</Text></ModalSafeAreaProvider>,
    );
    expect(UNSAFE_queryAllByType(SafeAreaProvider)).toHaveLength(0);
    expect(getByText('All Reviews')).toBeTruthy();
  });
});
