// Owner, 2026-12-24: "cursive or script fonts cut off". Billboard drew a
// picked script at the size it worked out for its own wide capitals, on a
// 1.1 line with no room round its loops, and Reel kept the room it cut for
// Mrs Saint Delafield. The old guard only asked that a file mention
// withScriptRoom somewhere, so a top could pass with its name left bare.
import fs from 'fs';
import path from 'path';
import { PROVIDER_FONTS } from '../constants/providerFonts';
import { billboardNameSize, billboardPickedNameSize, BILLBOARD_HEAVY } from '../features/providers/heroes/BillboardHero';
import { REEL_SCRIPT, reelScriptSize } from '../features/providers/heroes/ReelHero';
import { familyFitSize, nameInkUnits } from '../features/providers/heroes/pickedFace';

const PROVIDERS = path.join(__dirname, '../features/providers');

function tsxFiles(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(entry =>
    entry.isDirectory() ? tsxFiles(path.join(dir, entry.name)) : entry.name.endsWith('.tsx') ? [path.join(dir, entry.name)] : [],
  );
}

const NAMES = ['Glo Installs', 'Aestheticsby N', 'TKB', 'Reeslashess', 'Bella Brows & Beauty', 'Nails by Ffion'];

describe('a picked name font on every top', () => {
  it('gets the room round its letters on each Text that draws it, not only somewhere in the file', () => {
    const bare: string[] = [];
    for (const file of tsxFiles(PROVIDERS)) {
      const source = fs.readFileSync(file, 'utf8');
      // Styles a top builds from the picked font before it draws the name.
      const derived = [...source.matchAll(/(?:const|let)\s+(\w+)(?::[^=]+)?\s*=\s*([^;]*)/g)]
        .filter(match => /pickedNameStyle|pickedFace\w*\(|pickedFamily\(/.test(match[2]!) && !/Size\(/.test(match[2]!))
        .map(match => match[1]!);
      const tags = source.match(/<(?:Text|Animated\.Text|GlowText|GlowWords)\b[\s\S]*?>/g) ?? [];
      for (const tag of tags) {
        if (!/style=/.test(tag)) continue;
        // Drawn unseen, only to measure the name's width.
        if (/testID=\{?[`'"][\w-]*measure/.test(tag)) continue;
        const picked = /pickedNameStyle|pickedFace\w*\(|pickedName\(/.test(tag) || derived.some(name => new RegExp(`\\b${name}\\b`).test(tag));
        if (picked && !/withScriptRoom/.test(tag)) bare.push(`${path.relative(PROVIDERS, file)}: ${tag.replace(/\s+/g, ' ').slice(0, 160)}`);
      }
    }
    expect(bare).toEqual([]);
  });
});

describe('Billboard in a picked name font', () => {
  const width = 300;
  it('fits every name font across the field, ink to ink, never larger than its own capitals', () => {
    for (const font of PROVIDER_FONTS) {
      for (const name of NAMES) {
        for (const lettered of [name, name.toUpperCase()]) {
          const own = billboardNameSize(lettered, width);
          const size = billboardPickedNameSize(lettered, width, own, font.fontFamily);
          // A thin script may stand at its own sizeScale over Billboard's size.
          expect(size).toBeLessThanOrEqual(Math.round(own * (font.sizeScale ?? 1)));
          for (const word of lettered.split(/\s+/)) {
            const ink = (nameInkUnits(font.fontFamily, word) ?? 0) * size;
            expect({ font: font.key, word, fits: ink <= width }).toEqual({ font: font.key, word, fits: true });
          }
        }
      }
    }
  });

  it("keeps Billboard's own size for its own lettering", () => {
    expect(billboardPickedNameSize('GLO INSTALLS', width, billboardNameSize('GLO INSTALLS', width), BILLBOARD_HEAVY)).toBe(
      billboardNameSize('GLO INSTALLS', width),
    );
  });
});

describe('Reel in a picked name font', () => {
  it('draws every name font no wider than Mrs Saint Delafield ran, ink to ink', () => {
    for (const font of PROVIDER_FONTS) {
      for (const name of NAMES) {
        const word = name.split(/\s+/)[0]!;
        const size = reelScriptSize(word, 220);
        const picked = familyFitSize(size, [word], font.fontFamily, REEL_SCRIPT);
        const own = nameInkUnits(REEL_SCRIPT, word)! * size;
        expect((nameInkUnits(font.fontFamily, word) ?? 0) * picked).toBeLessThanOrEqual(own + 0.5);
      }
    }
  });
});
