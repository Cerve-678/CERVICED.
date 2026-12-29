// Custom's Posters: Billboard's service section, its ink tabs with it
// (owner, 2026-12-29: "add the service section from billboard to custom").

import React from 'react';
import { readFileSync } from 'fs';
import { join } from 'path';
import { render } from '@testing-library/react-native';
import {
  CUSTOM_SERVICE_LAYOUTS,
  DEFAULT_CUSTOM_CHOICES,
  customPageStyle,
  encodeCustomChoices,
  parseCustomChoices,
  withPart,
} from '../constants/customPageStyle';
import { encodeThemeKey } from '../constants/providerThemes';
import { ProfileStylePreview } from '../features/providers/ProfileStylePreview';

// The page's own contact, hours and About parts read the display settings.
jest.mock('../contexts/DisplaySettingsContext', () => ({
  useDisplaySettings: () => ({ textScale: 1, fontChoice: 'default', fontFamily: undefined, language: 'en', region: 'GB' }),
  useOptionalLanguage: () => 'en',
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('expo-blur', () => {
  const { View } = jest.requireActual('react-native');
  return { BlurView: View };
});
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null, Feather: () => null }));
jest.mock('react-native-svg', () => ({ __esModule: true, default: () => null, Path: () => null, Polygon: () => null, Defs: () => null, Text: () => null, TextPath: () => null }));

const choices = withPart(DEFAULT_CUSTOM_CHOICES, 'services', 'billboard');

describe('Posters in Custom', () => {
  it('is offered under Services', () => {
    expect(CUSTOM_SERVICE_LAYOUTS.find(option => option.key === 'billboard')?.name).toBe('Posters');
  });

  it("lays services out as Billboard's posters with its square Book, and saves", () => {
    const style = customPageStyle(choices);
    expect(style.serviceLayout).toBe('billboardList');
    expect(style.buttonShape).toBe('square');
    // Only the services: the rest of the page stays Custom's.
    expect(style.billboardPage).toBeFalsy();
    expect(parseCustomChoices(encodeCustomChoices(choices))).toEqual(choices);
  });

  it('brings the ink tabs with it, on the page and in the Preview', () => {
    const list = readFileSync(join(__dirname, '../features/providers/page/ProviderPageServices.tsx'), 'utf8');
    expect(list).toContain('const billboard = pageStyle.billboardPage || serviceBillboard ? billboardColours(accentFill, OP.bg) : null;');
    const preview = render(
      <ProfileStylePreview
        themeKey={encodeThemeKey('app', undefined, undefined, undefined, 'custom', undefined, choices)}
        gradient={['#4A2C20', '#F5F1EC']}
        accent="#4A2C1E"
        backgroundImage={null}
        brandFont="default"
        name="Amara Lashes"
        logoUri={null}
        logoFraming={null}
        metaLabels={['LASHES']}
        pillLabels={['LASHES']}
        kicker="LASHES"
        location="Peckham"
        content={{ about: '', categories: ['Soft glam', 'Bridal'], services: [{ name: 'Full face', minutes: 60, price: 85, imageUri: 'https://example.com/face.jpg', addOns: [] }], servicesByCategory: {}, categoryDescriptions: {}, serviceTypes: [], categoryTypes: {} }}
        rating="5.0"
      />,
    );
    expect(preview.getByText('BRIDAL')).toBeTruthy();
    expect(preview.getAllByTestId('billboard-poster').length).toBeGreaterThan(0);
  });
});
