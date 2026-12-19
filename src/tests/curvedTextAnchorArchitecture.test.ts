// Text curved round a path (Heritage's ring, Arch's caption) is centred by the
// anchor on the text itself. react-native-svg drops a textAnchor given to the
// TextPath on a phone, though a browser honours it, so the web preview looked
// right while Heritage's name began at the top of the ring and stopped
// partway: "AESTHETICSB" (owner, 2026-12-19).
import fs from 'fs';
import path from 'path';

function sources(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return entry.name === 'tests' ? [] : sources(full);
    return entry.name.endsWith('.tsx') ? [full] : [];
  });
}

const curved = sources(path.join(__dirname, '..'))
  .map(file => ({ file, code: fs.readFileSync(file, 'utf8') }))
  .filter(({ code }) => code.includes('<TextPath'));

it('finds the curved text it is checking', () => {
  expect(curved.length).toBeGreaterThan(0);
});

it.each(curved)('centres curved text from the text, not the path: $file', ({ code }) => {
  const paths = code.match(/<TextPath\b[^>]*>/g) ?? [];
  expect(paths.filter(tag => tag.includes('textAnchor'))).toEqual([]);
  // Every path that starts from its middle sits in text anchored there.
  const texts = code.match(/<SvgText\b[^>]*>\s*<TextPath\b[^>]*startOffset="50%"/g) ?? [];
  expect(texts.length).toBe(paths.filter(tag => tag.includes('startOffset="50%"')).length);
  texts.forEach(tag => expect(tag).toContain('textAnchor="middle"'));
});
