// Owner, 2026-12-24: "business name fonts are cut off when some fonts are
// chosen". Tops that measure the name for their own face (Anton, Cormorant,
// Jost, ...) drew a picked font at that same size, and Classic, Syne or a
// script in capitals ran up to 2.7 times as wide, past the edge. A tight line
// kept for the top's own face cut the tops off Classic or Bodoni on an iPhone.

import fs from "fs";
import path from "path";
import { PROVIDER_FONTS } from "../constants/providerFonts";
import { NAME_FONT_METRICS } from "../features/providers/heroes/nameFontWidths";
import { familyFitSize, nameInkUnits, nameTextUnits, pickedFace, pickedFitSize, pickedMeasure } from "../features/providers/heroes/pickedFace";
import { antonWidth } from "../features/providers/heroes/antonFit";
import { scriptRoom } from "../features/providers/heroes/scriptRoom";

const HEROES = path.join(__dirname, "../features/providers/heroes");

/** The faces the measured tops size the name for before a font is picked. */
const OWN_FACES = [
  "Anton-Regular",
  "InstrumentSerif-Regular",
  "Jost-Light",
  "LeagueGothic-Regular",
  "LeagueSpartan-ExtraBold",
  "MonsieurLaDoulaise-Regular",
  "CormorantGaramond-Light",
  "BodoniModa-Regular",
  "Sacramento_400Regular",
  "DMSerifDisplay-Regular",
  "Parisienne-Regular",
  "GildaDisplay-Regular",
  "Fraunces-SoftBlack",
];

const NAMES = ["AESTHETICS BY NAOMI", "HALO LASH & BROW", "MWM", "Glow Studio", "Beauté Rooms", "kim's nails"];

describe("name font widths", () => {
  it("has every Business Name Font and every top's own face measured", () => {
    for (const font of PROVIDER_FONTS) expect(NAME_FONT_METRICS[font.fontFamily]).toBeDefined();
    for (const face of OWN_FACES) expect(NAME_FONT_METRICS[face]).toBeDefined();
  });

  it("agrees with antonFit's own Anton table", () => {
    for (const name of ["AESTHETICS BY NAOMI", "HALO LASH", "MWM"]) {
      expect(nameTextUnits("Anton-Regular", name)!).toBeCloseTo(antonWidth(name, 1), 1);
    }
  });

  it("reads an accented letter as its letter", () => {
    expect(nameTextUnits("Syne_700Bold", "BEAUTÉ")).toBe(nameTextUnits("Syne_700Bold", "BEAUTE"));
  });
});

describe("pickedFitSize", () => {
  it("never draws a picked font wider than the top's own face at its size, ink to ink", () => {
    for (const own of OWN_FACES) {
      for (const font of PROVIDER_FONTS) {
        for (const name of NAMES) {
          const size = pickedFitSize(60, [name], font.key, own);
          expect(size).toBeLessThanOrEqual(60);
          expect(nameInkUnits(font.fontFamily, name)! * size).toBeLessThanOrEqual(nameInkUnits(own, name)! * 60 + 0.01);
        }
      }
    }
  });

  it("shrinks Classic on Anton's capitals and keeps a narrow pick at the top's size", () => {
    expect(pickedFitSize(80, ["AESTHETICS"], "default", "Anton-Regular")).toBeLessThan(56);
    expect(pickedFitSize(80, ["AESTHETICS"], "bebas-neue", "Anton-Regular")).toBe(80);
  });

  it("keeps the top's size with no font picked", () => {
    expect(pickedFitSize(72.5, ["HALO"], null, "Anton-Regular")).toBe(72.5);
  });

  it("counts letter spacing set by size on both sides", () => {
    const tracked = pickedFitSize(40, ["HALO LASH"], "syne", "Jost-Light", 0.06);
    const flat = pickedFitSize(40, ["HALO LASH"], "syne", "Jost-Light");
    expect(tracked).toBeGreaterThanOrEqual(flat);
  });

  it("fits a family handed over by name, as Glaze's wordmark is", () => {
    expect(familyFitSize(90, ["Glow Studio"], "Sacramento_400Regular", "Fraunces-SoftBlack")).toBeLessThanOrEqual(90);
    expect(familyFitSize(90, ["Glow Studio"], "Fraunces-SoftBlack", "Fraunces-SoftBlack")).toBe(90);
  });
});

describe("pickedFace with a fit", () => {
  it("draws a scaled-up script no wider than the top's own lettering", () => {
    const style = pickedFace({ fontSize: 60 }, "great-vibes", { lines: ["HALO LASH"], ownFamily: "InstrumentSerif-Regular" })!;
    const own = nameTextUnits("InstrumentSerif-Regular", "HALO LASH")! * 60;
    expect(nameTextUnits("GreatVibes_400Regular", "HALO LASH")! * (style.fontSize as number)).toBeLessThanOrEqual(own + 0.01);
  });

  it("still scales a script up where there's room", () => {
    const style = pickedFace({ fontSize: 40 }, "great-vibes", { lines: ["Glow"], ownFamily: "Parisienne-Regular" })!;
    expect(style.fontSize).toBeGreaterThan(40);
  });
});

describe("pickedMeasure", () => {
  it("measures a picked font from its own widths, with room for a script's swashes", () => {
    expect(pickedMeasure(null)).toBeUndefined();
    expect(pickedMeasure("syne")!("HALO")).toBeCloseTo(nameTextUnits("Syne_700Bold", "HALO")!, 5);
    expect(pickedMeasure("great-vibes")!("Halo")).toBeGreaterThan(nameTextUnits("GreatVibes_400Regular", "Halo")!);
  });
});

describe("room above a tight line", () => {
  it("gives Classic room above Parlour's 1.02 line, and none at the sides", () => {
    const room = scriptRoom("Prata-Regular", 50, 51)!;
    expect(room.up).toBeGreaterThanOrEqual(Math.ceil(50 * 1.2 - 51));
    expect(room.across).toBe(0);
    expect(room.down).toBe(0);
  });

  it("leaves a name font on a line it stands on alone", () => {
    expect(scriptRoom("Prata-Regular", 50, 70)).toBeNull();
    expect(scriptRoom("Prata-Regular", 50)).toBeNull();
  });

  it("gives a top's own face room above a tight line too (owner, 2027-01-01: all caps cut off)", () => {
    expect(scriptRoom("Anton-Regular", 50, 40)).toEqual({ across: 0, down: 0, up: Math.ceil(50 * 1.26 - 40) });
    expect(scriptRoom("Anton-Regular", 40, 60)).toBeNull();
  });
});

describe("tops that keep their own size for a picked font", () => {
  it("fit the picked font to the room wherever they lay only its face over the name", () => {
    const files = fs.readdirSync(HEROES).filter(file => file.endsWith(".tsx"));
    const unfitted = files.filter(file => {
      const source = fs.readFileSync(path.join(HEROES, file), "utf8");
      return /pickedFaceOnly\(pickedFont\)/.test(source) && !/pickedFitSize\(/.test(source);
    });
    expect(unfitted).toEqual([]);
  });
});
