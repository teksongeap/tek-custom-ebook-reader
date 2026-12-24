"""Regenerate menu specimens after changing the bundled fonts or sample text.

Run with Python 3 and fonttools[woff] installed. The app uses the checked-in
subsets directly, so the normal web build has no Python dependency.
"""
import json
from pathlib import Path

from fontTools import subset
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

FONTS = Path(__file__).resolve().parents[1] / "apps/web/src/lib/assets/fonts"
OUTPUT = FONTS / "previews"
SAMPLES = json.loads((FONTS.parents[1] / "data/font-samples.json").read_text(encoding="utf-8"))
WORDS = "".join(sample["word"] for sample in SAMPLES)
CHARACTERS = sorted({
    char for sample in SAMPLES
    for key in ("word", "swatch", "chapter", "opening", "closing")
    for char in sample[key] if not char.isspace()
})
SOURCES = {
    "NotoSerifJP-Regular": "Noto Serif JP",
    "NotoSansJP-Regular": "Noto Sans JP",
    "KZUDMincho-Regular": "KZ UDMincho",
    "KZUDGothic-Regular": "KZ UDGothic",
    "GeneiKoburi-Regular": "Genei Koburi Mincho v5",
    "ShipporiMincho-Regular": "Shippori Mincho",
    "KleeOne-Regular": "Klee One",
    "KleeOne-SemiBold": "Klee One SemiBold",
}


def make_preview(source, label):
    face = TTFont(FONTS / (source + ".woff2"), recalcTimestamp=False)
    cmap = face.getBestCmap()
    covered = "".join(char for char in CHARACTERS if ord(char) in cmap)
    text = label + " 春の風"
    missing = set(map(ord, text)) - cmap.keys()
    if missing:
        raise ValueError(f"{source} lacks glyphs for {missing}")

    options = subset.Options()
    options.name_IDs = [0, 7, 8, 9, 13, 14]  # Retain copyright and license metadata.
    options.hinting = False
    subsetter = subset.Subsetter(options)
    # Use the same fallback as the full font for scripts it does not support.
    subsetter.populate(text=text + WORDS)
    subsetter.subset(face)

    # Give the reduced font a distinct family so it cannot replace the book face.
    name = "Reader Specimen " + source.replace("-Regular", "")
    for key in (1, 3, 4, 6):
        face["name"].setName(name.replace(" ", "") if key == 6 else name, key, 3, 1, 0x409)
    face["name"].setName("Regular", 2, 3, 1, 0x409)
    face.flavor = "woff2"
    face.save(OUTPUT / (source + ".woff2"))
    return covered


def make_probe():
    # Last-resort face for canvas measurements only. A missing character takes
    # three em, even if the OS would normally substitute an identical-looking font.
    builder = FontBuilder(1000, isTTF=True)
    glyphs = [".notdef", "missing"]
    builder.setupGlyphOrder(glyphs)
    builder.setupCharacterMap({ord(char): "missing" for char in CHARACTERS})
    # OTS rejects a font with a completely empty glyf table.
    pen = TTGlyphPen(None)
    pen.moveTo((0, 0))
    pen.lineTo((0, 100))
    pen.lineTo((100, 100))
    pen.lineTo((100, 0))
    pen.closePath()
    builder.setupGlyf({".notdef": TTGlyphPen(None).glyph(), "missing": pen.glyph()})
    builder.setupHorizontalMetrics({name: (3000, 0) for name in glyphs})
    builder.setupHorizontalHeader(ascent=800, descent=-200)
    builder.setupNameTable({"familyName": "Reader Coverage Probe", "styleName": "Regular"})
    builder.setupOS2(sTypoAscender=800, sTypoDescender=-200, usWinAscent=800, usWinDescent=200)
    builder.setupPost()
    builder.font["head"].created = builder.font["head"].modified = 3600000000
    builder.font.recalcTimestamp = False
    builder.font.flavor = "woff2"
    builder.save(OUTPUT / "coverage-probe.woff2")


if __name__ == "__main__":
    OUTPUT.mkdir(exist_ok=True)
    make_probe()
    coverage = {label: make_preview(source, label) for source, label in SOURCES.items()}
    (OUTPUT / "coverage.json").write_text(
        json.dumps(coverage, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
