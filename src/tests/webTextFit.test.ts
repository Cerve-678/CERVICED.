import { readFileSync } from 'fs';
import { join } from 'path';
import { MIN_FITTED_FONT_SIZE, largestFittingScale } from '../web/fitTextScale';

describe('the website shrinks a name or heading to fit, as the phone does', () => {
  it('leaves text that fits at its own size', () => {
    expect(largestFittingScale(() => true, 60)).toBe(1);
  });

  it('finds the largest size that fits, without going over', () => {
    const scale = largestFittingScale(size => size <= 0.62, 60);
    expect(scale).toBeLessThanOrEqual(0.62);
    expect(scale).toBeGreaterThan(0.61);
  });

  it('stops at the size iOS stops at when nothing fits', () => {
    expect(largestFittingScale(() => false, 40)).toBeCloseTo(MIN_FITTED_FONT_SIZE / 40);
  });

  it('is swapped in for react-native-web’s Text in the web build only', () => {
    const metro = readFileSync(join(__dirname, '../../metro.config.js'), 'utf8');
    expect(metro).toContain('src/web/WebText.tsx');
    expect(metro).toMatch(/platform === "web" && resolved\.type === "sourceFile" && resolved\.filePath\.endsWith\(BASE_WEB_TEXT\)/);
  });
});
