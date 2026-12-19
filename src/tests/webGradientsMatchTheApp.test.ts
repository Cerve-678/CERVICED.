import { readFileSync } from 'fs';
import { join } from 'path';
import { Platform } from 'react-native';
import { linearGradientCss } from '../web/linearGradientCss';
import { ovalGradient } from '../features/providers/ovalGradient';

const read = (path: string) => readFileSync(join(__dirname, '..', path), 'utf8');

describe('the website’s gradients start and stop where the phone’s do', () => {
  it('runs top to bottom over the whole box when nothing says otherwise', () => {
    expect(linearGradientCss(['red', 'blue'], null, null, null, 400, 800)).toBe('linear-gradient(180deg, red 0%, blue 100%)');
  });

  it('holds a gradient to the part of the box it was laid out over', () => {
    // Half way down, not all the way: what expo's own web version got wrong.
    expect(linearGradientCss(['red', 'blue'], null, [0, 0], [0, 0.5], 400, 800)).toBe('linear-gradient(180deg, red 0%, blue 50%)');
    expect(linearGradientCss(['red', 'blue'], null, [0, 0.35], [0, 1], 400, 800)).toBe('linear-gradient(180deg, red 35%, blue 100%)');
  });

  it('keeps each colour’s own place along the line', () => {
    expect(linearGradientCss(['a', 'b', 'c'], [0, 0.5, 1], [0, 0], [0.5, 0], 400, 800)).toBe('linear-gradient(90deg, a 0%, b 25%, c 50%)');
  });

  it('meets the corners on a diagonal', () => {
    expect(linearGradientCss(['a', 'b'], null, [0, 0], [1, 1], 300, 300)).toBe('linear-gradient(135deg, a 0%, b 100%)');
  });

  it('fills with the last colour when it has no length', () => {
    expect(linearGradientCss(['a', 'b'], null, [0.5, 0.5], [0.5, 0.5], 300, 300)).toBe('linear-gradient(b, b)');
  });

  it('is swapped in for expo-linear-gradient’s web view in the web build only', () => {
    const metro = readFileSync(join(__dirname, '../../metro.config.js'), 'utf8');
    expect(metro).toMatch(/platform === "web" && resolved\.type === "sourceFile" && resolved\.filePath\.endsWith\(BASE_WEB_GRADIENT\)/);
    const build = join(__dirname, '../../node_modules/expo-linear-gradient/build/NativeLinearGradient.web.js');
    expect(() => readFileSync(build)).not.toThrow();
  });
});

describe('an oval glow', () => {
  const oval = { cx: 0.85, cy: 0.08, rx: 0.9, ry: 0.7 };
  const platform = Platform.OS;
  afterEach(() => { Platform.OS = platform; });

  it('keeps its own width and height on the phone', () => {
    Platform.OS = 'ios';
    expect(ovalGradient(oval)).toMatchObject({ rx: '90%', ry: '70%' });
  });

  it('is a stretched circle on the website, where a browser has no rx or ry', () => {
    Platform.OS = 'web';
    expect(ovalGradient(oval)).toEqual({ cx: 0, cy: 0, r: 1, fx: 0, fy: 0, gradientTransform: 'translate(0.85 0.08) scale(0.9 0.7)' });
  });

  it('is how the Glow top and the Glow page pattern are drawn', () => {
    expect(read('features/providers/ProfileHeroBackdrop.tsx')).toContain('{...ovalGradient(');
    expect(read('features/providers/pageParts.tsx')).toContain('{...ovalGradient(');
  });
});

it('lets go of the Next free card’s foot in a way the website understands', () => {
  // `undefined` is ignored on the web: the card stretched to both edges and
  // became a big circle behind "Book now" (2026-12-19).
  expect(read('features/providers/heroes/GlazeHero.tsx')).not.toMatch(/bottom: undefined/);
});
