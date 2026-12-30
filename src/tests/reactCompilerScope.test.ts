// The React Compiler is on for src/features and src/components only (see
// babel.config.js). These check that the app and the tests both compile
// exactly those folders, so the suite exercises the same code the app runs.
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
});
