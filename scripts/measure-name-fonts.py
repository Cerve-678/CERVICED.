#!/usr/bin/env python3
"""Writes src/features/providers/heroes/nameFontWidths.ts from the font files.

Every Business Name Font, and the faces the measured page tops letter the name
in themselves, with each letter's width and the shortest line a phone draws
the font on without cutting the tops off. Run from the repo root after adding
a name font or a top that measures its own face:

    python3 scripts/measure-name-fonts.py

Needs fontTools (pip install fonttools) and node_modules installed.
"""
import glob
import math
import os
import re
import string
import sys

from fontTools.pens.boundsPen import BoundsPen
from fontTools.ttLib import TTFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "src/features/providers/heroes/nameFontWidths.ts")

# The faces measured tops size the name for before a font is picked
# (Arc, Bento, Blur, Zine: Anton; Backdrop: Instrument Serif; Signpost: Jost
# Light; Lounge: League Gothic; Afterglow: League Spartan; Pinstripe: Bodoni
# and Monsieur La Doulaise; Parlour, Linen: Cormorant Light; Spotlight: DM
# Serif Display and Parisienne; Letterhead: Gilda Display; Glaze: Fraunces
# Soft Black; Billboard: Archivo Expanded ExtraBold; Reel: Mrs Saint
# Delafield; the rest are name fonts already).
OWN_FACES = [
    "Anton-Regular",
    "ArchivoExpanded-ExtraBold",
    "DMSerifDisplay-Regular",
    "Fraunces-SoftBlack",
    "GildaDisplay-Regular",
    "InstrumentSerif-Regular",
    "Jost-Light",
    "LeagueGothic-Regular",
    "LeagueSpartan-ExtraBold",
    "MonsieurLaDoulaise-Regular",
    "MrsSaintDelafield-Regular",
]

CHARSET = string.ascii_uppercase + string.ascii_lowercase + string.digits + " &.,'-!?"


def name_fonts():
    src = open(os.path.join(ROOT, "src/constants/providerFonts.ts")).read()
    return re.findall(r"fontFamily: '([^']+)'", src)


def app_fonts():
    """Every font the app registers (src/constants/appFonts.ts): the files it
    requires by name and the Google fonts it imports."""
    src = open(os.path.join(ROOT, "src/constants/appFonts.ts")).read()
    files = re.findall(r"'([^']+)': require\(", src)
    google = re.findall(r"import \{ (\w+_\d{3}\w+) \}", src)
    return list(dict.fromkeys(files + google))


def line_floor(path):
    """The shortest line, as a share of the size, an iPhone draws the font on
    without cutting the tops off its tallest letter, digit or "&"."""
    font = TTFont(path)
    cmap = font.getBestCmap()
    glyphs = font.getGlyphSet()
    top = 0
    for ch in string.ascii_letters + string.digits + "&":
        name = cmap.get(ord(ch))
        if not name:
            continue
        pen = BoundsPen(glyphs)
        glyphs[name].draw(pen)
        if pen.bounds:
            top = max(top, pen.bounds[3])
    return (top - font["hhea"].descent) / font["head"].unitsPerEm


def find(family):
    for path in glob.glob(os.path.join(ROOT, "assets/fonts/*.ttf")):
        if os.path.basename(path)[:-4] == family:
            return path
    hits = glob.glob(os.path.join(ROOT, "node_modules/@expo-google-fonts/**/" + family + ".ttf"), recursive=True)
    return hits[0] if hits else None


def measure(path):
    font = TTFont(path)
    upm = font["head"].unitsPerEm
    cmap = font.getBestCmap()
    hmtx = font["hmtx"]
    glyphs = font.getGlyphSet()
    widths, lead, trail = [], [], []
    top = 0
    ink_top = 0
    ink_bottom = 0
    for ch in CHARSET:
        name = cmap.get(ord(ch))
        if not name:
            widths.append(None)
            lead.append(0)
            trail.append(0)
            continue
        advance = hmtx[name][0]
        widths.append(round(1000 * advance / upm))
        pen = BoundsPen(glyphs)
        glyphs[name].draw(pen)
        if not pen.bounds:
            lead.append(0)
            trail.append(0)
            continue
        x_min, y_min, x_max, y_max = pen.bounds
        # How far the letter's ink reaches past its own width on each side.
        lead.append(max(0, round(1000 * -x_min / upm)))
        trail.append(max(0, round(1000 * (x_max - advance) / upm)))
        ink_top = max(ink_top, y_max)
        ink_bottom = min(ink_bottom, y_min)
        if ch in string.ascii_letters + string.digits + "&":
            top = max(top, y_max)
    known = [w for ch, w in zip(CHARSET, widths) if w is not None and ch in string.ascii_uppercase]
    other = max(known) if known else 600
    widths = [other if w is None else w for w in widths]
    floor = (top - font["hhea"].descent) / upm
    return widths, other, floor, lead, trail, ink_top / upm, -ink_bottom / upm


def main():
    families = list(dict.fromkeys(name_fonts() + OWN_FACES))
    rows = []
    for family in families:
        path = find(family)
        if not path:
            sys.exit(f"no font file for {family}")
        widths, other, floor, lead, trail, ink_top, ink_bottom = measure(path)
        rows.append(
            f'  "{family}": {{ widths: [{", ".join(map(str, widths))}], other: {other}, lineFloor: {floor:.2f},'
            f' lead: [{", ".join(map(str, lead))}], trail: [{", ".join(map(str, trail))}],'
            f' inkTop: {math.ceil(ink_top * 100) / 100:.2f}, inkBottom: {math.ceil(ink_bottom * 100) / 100:.2f} }},'
        )
    floors = []
    for family in app_fonts():
        path = find(family)
        if not path:
            sys.exit(f"no font file for {family}")
        floors.append(f'  "{family}": {math.ceil(line_floor(path) * 100) / 100:.2f},')
    charset = CHARSET.replace("\\", "\\\\").replace('"', '\\"')
    out = f"""// Generated by scripts/measure-name-fonts.py from the font files. Don't edit by hand:
// add the font there and run it again.
//
// Each letter's width, in thousandths of the size, for every Business Name
// Font and the faces the measured page tops letter the name in themselves, so
// a top can draw a picked font at the size that takes the room it measured
// for its own (owner, 2026-12-24: "business name fonts are cut off when some
// fonts are chosen"). lineFloor is the shortest line, as a share of the size,
// an iPhone draws the font on without cutting off its tallest letters: the
// tallest letter's top plus the font's descent. lead and trail are how far each
// letter's ink reaches past its own width before and after it, and inkTop and
// inkBottom how far any letter reaches above and under the baseline, so a top
// that draws the name in a box of its own (Glaze's wordmark, chrome lettering)
// leaves room for the picked font's real letters, not its own (owner,
// 2026-12-24: Glaze in Bubbly "goes off the sides ... letters cut off").

/** The letters measured, in the order of each font's widths. */
export const NAME_FONT_CHARSET = "{charset}";

export type NameFontMetrics = {{
  widths: readonly number[];
  other: number;
  lineFloor: number;
  lead: readonly number[];
  trail: readonly number[];
  inkTop: number;
  inkBottom: number;
}};

export const NAME_FONT_METRICS: Readonly<Record<string, NameFontMetrics>> = {{
{chr(10).join(rows)}
}};

/** lineFloor for every font the app registers (appFonts.ts), rounded up: the
 *  faces the page styles letter their own titles, names and words in as well
 *  as the name fonts. A capital Anton, League Gothic or DM Serif Display on a
 *  line tighter than this loses its top on an iPhone just as a picked font
 *  does (owner, 2027-01-01: "some time in all caps fonts get cut off"). */
export const FONT_LINE_FLOORS: Readonly<Record<string, number>> = {{
{chr(10).join(floors)}
}};
"""
    open(OUT, "w").write(out)
    print(f"wrote {len(rows)} name fonts and {len(floors)} line floors to {os.path.relpath(OUT, ROOT)}")


if __name__ == "__main__":
    main()
