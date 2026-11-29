// Custom's Aura top: the clouds come from the provider's own colours, and the
// ink follows the page colour they float on, so it reads in light and dark.
jest.mock('expo-image', () => ({ Image: () => null }));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));

import { auraColours, auraInk } from '../features/providers/heroes/AuraHero';
import { isDarkColor } from '../constants/providerThemes';

describe('auraInk', () => {
  it('is dark on a pale page and light on a dark one', () => {
    expect(isDarkColor(auraInk('#F7F0EC').text)).toBe(true);
    expect(isDarkColor(auraInk('#161114').text)).toBe(false);
  });
});

describe('auraColours', () => {
  it('leads with the accent and makes three distinct clouds', () => {
    const colours = auraColours('#7C3F66', '#E7B9C6', '#F7F0EC');
    expect(colours[0]).toBe('#7C3F66');
    expect(new Set(colours).size).toBe(3);
  });

  it('keeps the third cloud deep on a dark page rather than a pale warm one', () => {
    const [, , light] = auraColours('#D59AB8', '#6E2F55', '#F7F0EC');
    const [, , dark] = auraColours('#D59AB8', '#6E2F55', '#161114');
    expect(isDarkColor(dark)).toBe(true);
    expect(isDarkColor(light)).toBe(false);
  });
});
