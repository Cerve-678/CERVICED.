// Owner, 2027-01-01: "some time in all caps fonts get cut off". On an iPhone
// a line set tighter than its font stands (the tallest letter's top plus the
// font's descent) sits its baseline at the foot, and the tops of the capitals
// are cut off. The room above only knew the Business Name Fonts, so the faces
// the page styles letter their own words in (Anton, DM Serif Display, Prata,
// Bodoni, Jost, Bakbak) were cut. The browser centres any line, so the web
// preview never shows it.
import { StyleSheet, type TextStyle } from 'react-native';
import { readFileSync, readdirSync, statSync } from 'fs';
import { join, relative } from 'path';
import { scriptRoom, withScriptRoom } from '../features/providers/heroes/scriptRoom';
import { FONT_LINE_FLOORS } from '../features/providers/heroes/nameFontWidths';
import { APP_FONTS } from '../constants/appFonts';

const SRC = join(__dirname, '..');

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap(entry => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return entry === 'tests' ? [] : sourceFiles(path);
    return /\.tsx?$/.test(entry) && entry !== 'nameFontWidths.ts' ? [path] : [];
  });
}

describe('capitals keep their tops on a tight line, in every font the app ships', () => {
  it('has a measured floor for every font the app registers', () => {
    const missing = Object.keys(APP_FONTS).filter(family => !(family in FONT_LINE_FLOORS));
    expect(missing).toEqual([]);
  });

  it('gives a page style\'s own face the shortfall as room above, and takes it back as margin', () => {
    // Arc's section titles: Anton 36 on a 44 line, where Anton stands 1.26 of its size.
    const room = scriptRoom('Anton-Regular', 36, 44)!;
    expect(room.up).toBe(Math.ceil(36 * FONT_LINE_FLOORS['Anton-Regular']! - 44));
    const style = StyleSheet.flatten(withScriptRoom({ fontFamily: 'Anton-Regular', fontSize: 36, lineHeight: 44 })) as TextStyle;
    expect(style).toMatchObject({ paddingTop: room.up, marginTop: -room.up, lineHeight: 44 });
  });

  it('leaves a line that already fits its font alone', () => {
    const roomy = { fontFamily: 'Anton-Regular', fontSize: 20, lineHeight: 30 };
    expect(withScriptRoom(roomy)).toBe(roomy);
    const unknown = { fontFamily: 'System', fontSize: 20, lineHeight: 10 };
    expect(withScriptRoom(unknown)).toBe(unknown);
  });

  it('wraps every style set tighter than its font in withScriptRoom wherever it is drawn', () => {
    const offenders: string[] = [];
    for (const path of sourceFiles(SRC)) {
      const source = readFileSync(path, 'utf8');
      const lines = source.split('\n');
      for (const block of source.matchAll(/(\w+):\s*\{([^{}]*)\}/g)) {
        const body = block[2]!;
        const family = /fontFamily:\s*["']([^"']+)["']/.exec(body)?.[1];
        const size = Number(/fontSize:\s*([\d.]+)\b/.exec(body)?.[1]);
        const line = Number(/lineHeight:\s*([\d.]+)\b/.exec(body)?.[1]);
        const floor = family ? FONT_LINE_FLOORS[family] : undefined;
        if (!floor || !size || !line || scriptRoom(family, size, line) === null) continue;
        if (line >= size * floor - 0.5) continue;
        const key = block[1]!;
        const uses = lines.filter(text => new RegExp(`[\\[(]\\s*\\w+\\.${key}\\b`).test(text) && /style/i.test(text));
        for (const use of uses) {
          if (!use.includes('withScriptRoom')) offenders.push(`${relative(SRC, path)} ${key}: ${use.trim().slice(0, 80)}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
