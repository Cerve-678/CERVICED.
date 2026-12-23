import React from 'react';
import { Dimensions, Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import { HeroWidthContext, useHeroWidth } from '../features/providers/heroes/heroWidth';

function Width() {
  return <Text>{String(useHeroWidth())}</Text>;
}

describe('the width a top is drawn across', () => {
  it('is the screen on the profile', () => {
    render(<Width />);
    expect(screen.getByText(String(Dimensions.get('window').width))).toBeTruthy();
  });

  it('is the Preview\'s own width inside Branding\'s Preview', () => {
    render(
      <HeroWidthContext.Provider value={312}>
        <Width />
      </HeroWidthContext.Provider>,
    );
    expect(screen.getByText('312')).toBeTruthy();
  });
});
