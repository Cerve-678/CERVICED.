import { StyleSheet, type TextStyle } from 'react-native';
import { readFileSync } from 'fs';
import { join } from 'path';
import { scriptLineLift, scriptRoom, withScriptRoom } from '../features/providers/heroes/scriptRoom';
import { scrolledHeaderTitle } from '../features/providers/page/scrolledHeaderTitle';

const flat = (style: Parameters<typeof withScriptRoom>[0]): TextStyle => StyleSheet.flatten(withScriptRoom(style)) ?? {};

describe('room round a name in a handwritten script (owner, 2026-12-10: "the N etc in pinyon script")', () => {
  it('gives Pinyon\'s loops room on every side and takes it back, so the name does not move', () => {
    const style = flat({ fontFamily: 'PinyonScript_400Regular', fontSize: 40 });
    const room = scriptRoom('PinyonScript_400Regular', 40)!;
    // Pinyon's last "d" reaches 0.32 of the size past its own width.
    expect(room.across).toBeGreaterThanOrEqual(Math.ceil(40 * 0.32));
    expect(style).toMatchObject({
      paddingLeft: room.across, marginLeft: -room.across,
      paddingRight: room.across, marginRight: -room.across,
      paddingTop: room.down, marginTop: -room.down,
      paddingBottom: room.down, marginBottom: -room.down,
    });
  });

  it('adds to the padding and margins a top already sets instead of replacing them', () => {
    // Headline pulls its name up with its own margins; Neon pads for its glow.
    const style = flat([{ fontFamily: 'PinyonScript_400Regular', fontSize: 50, marginTop: -18, paddingHorizontal: 18 }]);
    const room = scriptRoom('PinyonScript_400Regular', 50)!;
    expect(style.marginTop).toBe(-18 - room.down);
    expect(style.paddingLeft).toBe(18 + room.across);
    expect(style.marginLeft).toBe(-room.across);
  });

  it('gives each script the reach its own letters need, so a name in capitals keeps its last letter (owner, 2026-12-19)', () => {
    // Measured from the font files: Pinyon's N runs 0.66 past its width, Great Vibes' T 0.48.
    expect(scriptRoom('PinyonScript_400Regular', 100)!.across).toBeGreaterThanOrEqual(66);
    expect(scriptRoom('GreatVibes_400Regular', 100)!.across).toBeGreaterThanOrEqual(48);
    expect(scriptRoom('Allura-Regular', 100)!.across).toBeGreaterThanOrEqual(43);
    expect(scriptRoom('Parisienne-Regular', 100)!.across).toBeGreaterThanOrEqual(41);
    // Never less than every script had before.
    expect(scriptRoom('Sacramento_400Regular', 100)!.across).toBeGreaterThanOrEqual(35);
  });

  it('gives a line tighter than the font\'s own height that much more room above, where iOS lets the tops out', () => {
    // Marquee sets 1.15; Sacramento stands 1.46 of its size.
    const roomy = scriptRoom('Sacramento_400Regular', 100, 160)!;
    const tight = scriptRoom('Sacramento_400Regular', 100, 115)!;
    expect(roomy.up).toBe(roomy.down);
    expect(tight.up).toBeGreaterThanOrEqual(tight.down + 31);
    const style = flat({ fontFamily: 'Sacramento_400Regular', fontSize: 100, lineHeight: 115 });
    expect(style.paddingTop).toBe(tight.up);
    expect(style.marginTop).toBe(-tight.up);
    expect(style.paddingBottom).toBe(tight.down);
  });

  it('keeps a script name on two lines close together, without moving a name on one (owner, 2026-12-19: "too much gap between aesthetics and n")', () => {
    // Pinyon is given a 1.7 line but stands 1.29; the spare went between the lines.
    const style = flat({ fontFamily: 'PinyonScript_400Regular', fontSize: 100, lineHeight: 170 });
    const room = scriptRoom('PinyonScript_400Regular', 100)!;
    expect(style.lineHeight).toBe(129);
    // One line takes the same 170 on the page, the letters in the middle of it as before.
    const above = (style.paddingTop as number) + (style.marginTop as number);
    const below = (style.paddingBottom as number) + (style.marginBottom as number);
    expect(above + style.lineHeight! + below).toBe(170);
    expect(Math.abs(above - below)).toBeLessThanOrEqual(1);
    expect(style.paddingTop).toBeGreaterThanOrEqual(room.up);
    expect(style.paddingBottom).toBeGreaterThanOrEqual(room.down);
    // A line no taller than the font keeps the height it was given.
    expect(flat({ fontFamily: 'PinyonScript_400Regular', fontSize: 100, lineHeight: 115 }).lineHeight).toBe(115);
    // Poster draws each line as its own Text, so its second line is pulled up:
    // 176 tall with its padding, set 106 under the first.
    expect(scriptLineLift({ fontFamily: 'PinyonScript_400Regular', fontSize: 100, lineHeight: 170, paddingTop: 6 })).toBe(70);
    expect(scriptLineLift({ fontFamily: 'LeagueSpartan-ExtraBold', fontSize: 54, lineHeight: 56, paddingTop: 6 })).toBe(0);
    expect(scriptLineLift(null)).toBe(0);
  });

  it('gives room to the handwritten faces the page styles letter their own words in, not only the name fonts', () => {
    for (const font of ['MsMadi-Regular', 'MrsSaintDelafield-Regular', 'Italianno-Regular', 'MonsieurLaDoulaise-Regular', 'Ephesis-Regular', 'Lobster_400Regular']) {
      expect(scriptRoom(font, 40)).not.toBeNull();
    }
    // Monsieur La Doulaise's swash runs a whole size past its letter.
    expect(scriptRoom('MonsieurLaDoulaise-Regular', 100)!.across).toBeGreaterThanOrEqual(102);
    // Ballet's f sweeps back further still, and Mea Culpa's N runs past its width.
    expect(scriptRoom('Ballet-Regular', 100)!.across).toBeGreaterThanOrEqual(149);
    expect(scriptRoom('MeaCulpa-Regular', 100)!.across).toBeGreaterThanOrEqual(64);
    // Splash's brush strokes and Lavishly Yours' tails reach past their letters too.
    expect(scriptRoom('Splash-Regular', 100)!.across).toBeGreaterThanOrEqual(55);
    expect(scriptRoom('LavishlyYours-Regular', 100)!.across).toBeGreaterThanOrEqual(45);
  });

  it('draws the scrolled header name itself in a script, with room, and leaves other fonts to the phone (owner, 2026-12-19)', () => {
    expect(scrolledHeaderTitle(null, 'PinyonScript_400Regular', '#000')).toBe('');
    expect(scrolledHeaderTitle('Glo Lashes', 'PlayfairDisplay_700Bold', '#000')).toBe('Glo Lashes');
    expect(typeof scrolledHeaderTitle('Glo Lashes', 'PinyonScript_400Regular', '#000')).toBe('function');
    const screen = readFileSync(join(__dirname, '../screens/client/ProviderProfileScreen.tsx'), 'utf8');
    expect(screen.match(/headerTitle: scrolledHeaderTitle\(/g)?.length).toBe(2);
  });

  it('leaves every font that is not a Signature script exactly as it was', () => {
    const plain = { fontFamily: 'PlayfairDisplay_700Bold', fontSize: 40 };
    expect(withScriptRoom(plain)).toBe(plain);
    expect(scriptRoom('Anton-Regular', 40)).toBeNull();
    expect(scriptRoom('PinyonScript_400Regular', undefined)).toBeNull();
  });

  it('is on every top that letters the name in a picked font, not only Slate and Halo', () => {
    const dir = join(__dirname, '../features/providers');
    const files = [
      'ProfileHero.tsx', 'page/ProviderPageHero.tsx', 'ProfileStylePreview.tsx', 'heroes/StatementHero.tsx', 'heroes/CrossoverHero.tsx', 'heroes/HeadlineHero.tsx', 'heroes/TornHero.tsx', 'heroes/NameLineHero.tsx',
      // Built after the first pass, and missed by it (owner, 2026-12-19: "in the marquee for example").
      'page/motion/PageIntroOverlay.tsx', 'heroes/ZebraHero.tsx', 'heroes/AfterDarkHero.tsx', 'heroes/PlushHero.tsx', 'heroes/MaisonHero.tsx', 'heroes/AfterglowHero.tsx', 'heroes/PinstripeHero.tsx',
    ];
    for (const file of files) {
      expect(readFileSync(join(dir, file), 'utf8')).toContain('withScriptRoom(');
    }
    // Every Text in ProfileHero drawn in the picked font gets the room.
    const hero = readFileSync(join(dir, 'ProfileHero.tsx'), 'utf8');
    const lines = hero.split('\n').filter(line => line.includes('style={') && line.includes('pickedName('));
    expect(lines.length).toBeGreaterThan(10);
    for (const line of lines) expect(line).toContain('withScriptRoom(');
    // Every Text the page styles draw in a handwritten face of their own.
    const scriptFace = /fontFamily:\s*(?:['"](?:GreatVibes_400Regular|PinyonScript_400Regular|Sacramento_400Regular|Allura-Regular|MeaCulpa-Regular|Parisienne-Regular|MsMadi-Regular|MrsSaintDelafield-Regular|Italianno-Regular|MonsieurLaDoulaise-Regular|Ephesis-Regular|Lobster_400Regular)['"]|(?:REEL_SCRIPT|AFTER_DARK_SCRIPT|GLAM_NAME_FONT|ZEBRA_SCRIPT|PLUSH_SIGN|AFTERGLOW_SCRIPT|PINSTRIPE_SCRIPT)\b)/;
    for (const file of ['PageStylePicker.tsx', 'ProfilePageStyle.tsx', 'ProfileHero.tsx', 'heroes/ZebraHero.tsx', 'heroes/AfterDarkHero.tsx', 'heroes/SpotlightHero.tsx', 'heroes/PlushHero.tsx', 'heroes/AfterglowHero.tsx', 'heroes/PinstripeHero.tsx', 'page/SelfieSignOff.tsx']) {
      const source = readFileSync(join(dir, file), 'utf8');
      // Keys as sheet.key, so a plain style in one sheet isn't taken for a script one in another.
      const keys = new Set<string>();
      const sheets = [...source.matchAll(/const (\w+) = StyleSheet\.create\(/g)].map(match => ({ at: match.index!, name: match[1]! }));
      for (const match of source.matchAll(/^\s+(\w+):\s*\{([^{}]*)\}/gm)) {
        const sheet = sheets.filter(candidate => candidate.at < match.index!).pop();
        if (sheet && scriptFace.test(match[2]!)) keys.add(`${sheet.name}.${match[1]!}`);
      }
      expect(keys.size).toBeGreaterThan(0);
      const tags = source.match(/<(?:Text|Animated\.Text|GlowText|GlowWords)\b[^>]*style=\{[^>]*>/g) ?? [];
      for (const tag of tags) {
        // A script word inside a longer line takes no padding, so it is left to its line.
        if (/\bstyle=\{\w+\.(?:studioScript|script)\}/.test(tag) && file !== 'ProfilePageStyle.tsx') continue;
        const usesScript = [...keys].some(key => new RegExp(`\\b${key.replace('.', '\\.')}\\b`).test(tag)) || scriptFace.test(tag);
        if (usesScript) expect(`${file}: ${tag}`).toMatch(/withScriptRoom(?:OnLine)?\(/);
      }
    }
    // Every Maison title in the picked font too, on the page and in its menu.
    for (const file of ['heroes/MaisonHero.tsx', 'page/ProviderPageServices.tsx']) {
      const faced = readFileSync(join(dir, file), 'utf8').split('\n').filter(line => line.includes('style={') && line.includes('maisonFace('));
      expect(faced.length).toBeGreaterThan(0);
      for (const line of faced) expect(line).toContain('withScriptRoom(');
    }
  });
});
