// The React Compiler is on for src/features, src/components and the screens
// babel.config.js lists. These check that the app and the tests both compile
// exactly those, so the suite exercises the same code the app runs, and that
// every listed screen still compiles in full.
import * as fs from 'fs';
import * as path from 'path';
import { transformSync } from '@babel/core';

const root = path.join(__dirname, '..', '..');

function compileForTest(rel: string): string {
  const filename = path.join(root, rel);
  const out = transformSync(fs.readFileSync(filename, 'utf8'), {
    filename,
    cwd: root,
    configFile: path.join(root, 'babel.config.js'),
    babelrc: false,
    caller: { name: 'metro', bundler: 'metro', platform: 'ios' } as never,
  });
  return out?.code ?? '';
}

const usesCompiler = (code: string) => code.includes('react/compiler-runtime');

describe('React Compiler scope', () => {
  it('is switched on for the app in app.json', () => {
    const app = JSON.parse(fs.readFileSync(path.join(root, 'app.json'), 'utf8'));
    expect(app.expo.experiments?.reactCompiler).toBe(true);
  });

  it('compiles a component in src/components', () => {
    expect(usesCompiler(compileForTest('src/components/TodoMark.tsx'))).toBe(true);
  });

  it('compiles a component in src/features', () => {
    expect(usesCompiler(compileForTest('src/features/bookings/BookingCard.tsx'))).toBe(true);
  });

  it('leaves screens as they are until they are brought into line', () => {
    expect(usesCompiler(compileForTest('src/screens/client/PointsScreen.tsx'))).toBe(false);
  });

  // The compiler skips a component it can't prove safe without a word, so a
  // listed screen that stops compiling would quietly lose the benefit. The
  // usual causes: reading or writing a ref's .current while drawing, an
  // eslint-disable for a react-hooks rule, or an inline condition (?:, &&,
  // ?.) inside a try block.
  const { COMPILED_SCREENS } = require(path.join(root, 'babel.config.js')) as { COMPILED_SCREENS: string[] };

  it.each(COMPILED_SCREENS)('compiles all of %s', rel => {
    expect(usesCompiler(compileForTest(rel))).toBe(true);
    const skipped: string[] = [];
    const filename = path.join(root, rel);
    transformSync(fs.readFileSync(filename, 'utf8'), {
      filename,
      cwd: root,
      configFile: false,
      babelrc: false,
      presets: [['babel-preset-expo', {}]],
      plugins: [['babel-plugin-react-compiler', {
        target: '19',
        panicThreshold: 'none',
        logger: {
          logEvent: (_file: string, event: { kind: string; detail?: { options?: { reason?: string; details?: { loc?: { start?: { line?: number } } }[] }; reason?: string } }) => {
            if (event.kind !== 'CompileError' && event.kind !== 'PipelineError') return;
            const detail = event.detail?.options ?? event.detail;
            const line = event.detail?.options?.details?.[0]?.loc?.start?.line;
            skipped.push(`${detail?.reason ?? event.kind}${line ? ` (line ${line})` : ''}`);
          },
        },
      }]],
    });
    expect(skipped).toEqual([]);
  });
});
