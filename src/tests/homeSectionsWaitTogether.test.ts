import * as fs from 'fs';
import * as path from 'path';

// Every section in Home's mix waits for homeReady, so the page lands in one
// go with each section already in its place. One that doesn't shows alone at
// the top while Home loads, and the rest then land above it: Near you did
// exactly that (owner, 2026-12-30: "things need to load in their place").
const source = fs.readFileSync(path.join(__dirname, '../screens/client/HomeScreen.tsx'), 'utf8');

/**
 * The condition of the `if` that encloses the assignment at `at`: either
 * `if (...) sections[...] =` on its own, or an `if (...) {` block it sits in.
 * Empty when there's none, so an ungated section fails.
 */
function guardOf(at: number): string {
  const start = source.lastIndexOf('if (', at);
  if (start < 0) return '';
  let depth = 0;
  let close = -1;
  for (let i = start + 3; i < at; i++) {
    if (source[i] === '(') depth++;
    if (source[i] === ')' && --depth === 0) { close = i; break; }
  }
  if (close < 0) return '';
  const condition = source.slice(start + 4, close);
  const between = source.slice(close + 1, at);
  if (between.trim() === '') return condition;
  if (!between.trimStart().startsWith('{')) return '';
  // Still inside that `if`'s block when the assignment comes? Otherwise the
  // `if` belongs to an earlier statement and this one has no guard.
  let braces = 0;
  for (const ch of between) {
    if (ch === '{') braces++;
    if (ch === '}' && --braces === 0) return '';
  }
  return condition;
}

describe('Home sections load in their place', () => {
  const assignments = [...source.matchAll(/sections\[([^\]]+)\] = /g)];

  it('finds the mix sections', () => {
    expect(assignments.length).toBeGreaterThan(10);
  });

  it.each(assignments.map(match => [match[1]!, match.index!]))('%s waits for homeReady', (_key, at) => {
    expect(guardOf(at)).toMatch(/\bhomeReady\b|\bprofileShown\b|\bcollectionsSection\b/);
  });

  it('builds the profile pair and Collections only once Home is ready', () => {
    expect(source).toMatch(/const profileShown = homeReady &&/);
    expect(source).toMatch(/const collectionsSection = homeReady &&/);
  });
});
