// Owner, 2026-12-24: "i chose glaze and used bubbly font and it goes of the
// sides too big and some fothe letter etc cuts of still ? enure these thibgs
// dont happen to other fonts and templetes".
//
// Glaze's wordmark and the chrome tops draw the name in a box of their own,
// sized for their own face: Fraunces' height, Fraunces' ends. A picked font
// whose letters reach lower (Bubbly's g and y), higher (Pacifico) or past
// their own width (a script's swash, Shrikhand's slant) was cut off at the
// box. Every name font is checked here on every boxed top, from the font's
// own measured letters (scripts/measure-name-fonts.py).

import { PROVIDER_FONTS } from "../constants/providerFonts";
import { GLAZE_NAME, glazeNameSet } from "../features/providers/heroes/GlazeHero";
import { GLAZE_APP_SPACING, GLAZE_WEB_SPACING, glazeWordHeight, glazeWordType } from "../features/providers/heroes/glazeType";
import { NAME_FONT_METRICS } from "../features/providers/heroes/nameFontWidths";
import { nameFontInk, nameInkUnits, nameLineEdges, nameTextUnits, pickedChromeBox, pickedMeasure } from "../features/providers/heroes/pickedFace";
import { scriptRoom } from "../features/providers/heroes/scriptRoom";

const NAMES = ["Glo Installs", "glo installs", "Keyshe Nailss", "MWM", "jayy's lashes", "Wiggy Glow", "Aestheticsby N", "the beauty room by chantelle", "Zoë Brows"];

/** An iPhone 17's top: 402 wide less Glaze's 6 each side, and its biggest size. */
const APP_WIDTH = 390;
const APP_MAX = (402 * 168) / 390;
/** The website's: a 390 column less 12 each side. */
const WEB_WIDTH = 366;

describe("every name font is measured to the edges of its letters", () => {
  it("has each letter's reach and the font's height for every Business Name Font", () => {
    for (const font of PROVIDER_FONTS) {
      const metrics = NAME_FONT_METRICS[font.fontFamily];
      expect(metrics).toBeDefined();
      expect(metrics!.lead).toHaveLength(metrics!.widths.length);
      expect(metrics!.trail).toHaveLength(metrics!.widths.length);
      expect(metrics!.inkTop).toBeGreaterThan(0.5);
      expect(metrics!.inkBottom).toBeGreaterThan(0);
    }
  });

  it("reads a line's ends from its first and last letters", () => {
    // Shrikhand slants: its last letter runs past its own width.
    expect(nameLineEdges("Shrikhand_400Regular", "Hali")!.trail).toBeGreaterThan(0);
    expect(nameInkUnits("Shrikhand_400Regular", "Hali")!).toBeGreaterThan(nameTextUnits("Shrikhand_400Regular", "Hali")!);
    expect(nameLineEdges("Anything-Unmeasured", "Halo")).toBeNull();
  });
});

describe("Glaze's wordmark in a picked font", () => {
  for (const [where, width, spacing] of [["app", APP_WIDTH, GLAZE_APP_SPACING], ["website", WEB_WIDTH, GLAZE_WEB_SPACING]] as const) {
    it(`keeps every font's letters inside the box on the ${where}`, () => {
      for (const font of PROVIDER_FONTS) {
        const ink = nameFontInk(font.fontFamily)!;
        for (const name of NAMES) {
          const set = glazeNameSet(name, width, APP_MAX, font.fontFamily, spacing);
          expect(set.size).toBeGreaterThan(0);
          for (const line of set.lines) {
            const advance = nameTextUnits(font.fontFamily, line)! + spacing.tracking * (Array.from(line).length - 1);
            const edges = nameLineEdges(font.fontFamily, line)!;
            // Centred: half the line and the end letter's reach on each side of the middle.
            expect(set.size * (advance / 2 + edges.lead)).toBeLessThanOrEqual(width / 2 + 0.5);
            expect(set.size * (advance / 2 + edges.trail)).toBeLessThanOrEqual(width / 2 + 0.5);
          }
          // Room above the first baseline for the tallest letter, and under the last for the lowest.
          expect(set.ascent).toBeGreaterThanOrEqual(ink.top);
          const lastBaseline = set.size * (set.ascent + set.pitch * (set.lines.length - 1));
          expect(set.height).toBeGreaterThanOrEqual(Math.floor(lastBaseline + set.size * ink.bottom));
        }
      }
    });
  }

  it("draws Glo Installs in Bubbly inside the page, with room for its tails", () => {
    const set = glazeNameSet("Glo Installs", APP_WIDTH, APP_MAX, "Sniglet_800ExtraBold", GLAZE_APP_SPACING);
    const own = glazeNameSet("Glo Installs", APP_WIDTH, APP_MAX, GLAZE_NAME, GLAZE_APP_SPACING);
    expect(set.lines).toEqual(["Glo Installs"]);
    expect(set.size).toBeLessThan(own.size);
    expect(set.height).toBeGreaterThanOrEqual(Math.ceil(set.size * (0.78 + 0.29)));
  });

  it("leaves Glaze's own lettering exactly as it was", () => {
    for (const name of NAMES) {
      const type = glazeWordType(name, APP_WIDTH, APP_MAX, GLAZE_APP_SPACING);
      const set = glazeNameSet(name, APP_WIDTH, APP_MAX, GLAZE_NAME, GLAZE_APP_SPACING);
      expect(set.lines).toEqual(type.lines);
      expect(set.size).toBe(type.size);
      expect(set.height).toBe(glazeWordHeight(type.size, type.lines.length, name));
    }
  });
});

describe("chrome lettering in a picked font (Velvet, Doll, Desktop)", () => {
  it("gives every font a box its tallest and lowest letters fit", () => {
    for (const own of [{ lineRatio: 1.7, descent: 0.3 }, { lineRatio: 1.55, descent: 0.45 }, { lineRatio: 1.3, descent: 0.3 }]) {
      for (const font of PROVIDER_FONTS) {
        const ink = nameFontInk(font.fontFamily)!;
        const box = pickedChromeBox(font.key, own);
        // ChromeText's first baseline sits lineRatio less 0.3 sizes down.
        expect(box.lineRatio - 0.3).toBeGreaterThanOrEqual(ink.top);
        expect(box.descent).toBeGreaterThanOrEqual(ink.bottom);
        expect(box.lineRatio).toBeGreaterThanOrEqual(own.lineRatio);
        expect(box.descent).toBeGreaterThanOrEqual(own.descent);
      }
      expect(pickedChromeBox(null, own)).toBe(own);
    }
  });

  it("fits every font's line from its ends, swashes and all", () => {
    for (const font of PROVIDER_FONTS) {
      for (const name of NAMES) {
        expect(pickedMeasure(font.key)!(name)).toBeCloseTo(nameInkUnits(font.fontFamily, name)!, 5);
      }
    }
  });
});

describe("text tops: room at the sides for a name font that reaches past its letters", () => {
  it("gives Shrikhand's slant its room, and every font that reaches a tenth of its size or more", () => {
    expect(scriptRoom("Shrikhand_400Regular", 50)!.across).toBeGreaterThanOrEqual(Math.ceil(50 * 0.2));
    for (const font of PROVIDER_FONTS) {
      const metrics = NAME_FONT_METRICS[font.fontFamily]!;
      const reach = Math.max(...metrics.lead, ...metrics.trail) / 1000;
      if (reach < 0.1) continue;
      expect(scriptRoom(font.fontFamily, 50)!.across).toBeGreaterThanOrEqual(Math.ceil(50 * reach));
    }
  });
});
