// Converts OFL TrueType fonts into three.js typeface JSON for the family-name Christmas tree.
// Usage: node scripts/build-xmas-fonts.mjs <folder with the .ttf files>
// Only Latin, Mongolian Cyrillic and a few symbols are kept so each file stays small.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import opentype from "opentype.js";

const fonts = [
  ["Oswald_wght_700.ttf", "oswald", "Oswald Bold"],
  ["PT_Sans_wght_700.ttf", "ptsans", "PT Sans Bold"],
  ["Philosopher_wght_700.ttf", "philosopher", "Philosopher Bold"],
  ["Montserrat_wght_800.ttf", "montserrat", "Montserrat ExtraBold"],
  ["Rubik_wght_800.ttf", "rubik", "Rubik ExtraBold"],
  ["Nunito_wght_900.ttf", "nunito", "Nunito Black"],
  ["Exo_2_wght_800.ttf", "exo2", "Exo 2 ExtraBold"],
  ["Fira_Sans_wght_800.ttf", "firasans", "Fira Sans ExtraBold"],
  ["Ubuntu_wght_700.ttf", "ubuntu", "Ubuntu Bold"],
  ["Roboto_Slab_wght_800.ttf", "robotoslab", "Roboto Slab ExtraBold"],
  ["Podkova_wght_800.ttf", "podkova", "Podkova ExtraBold"],
  ["Yeseva_One.ttf", "yeseva", "Yeseva One"],
  ["Kurale.ttf", "kurale", "Kurale"],
];
// Static bold instances from the Google Fonts CSS API (fonts.googleapis.com/css2?family=<name>:wght@<n>), all OFL.
// Each has full Mongolian Cyrillic (Ө ө Ү ү) and strokes thick enough to 3D print. Script fonts
// (Lobster, Pacifico, Caveat, Bad Script) were dropped: their Cyrillic letters are poorly drawn for this use.
const source = process.argv[2];
if (!source) throw new Error("Pass the folder that holds the .ttf files.");
const out = path.resolve("public/creative/fonts");
mkdirSync(out, { recursive: true });

const chars = new Set();
for (let c = 32; c < 127; c++) chars.add(String.fromCharCode(c));
for (let c = 0x410; c <= 0x44f; c++) chars.add(String.fromCharCode(c));
for (const c of "ЁёӨөҮү№«»–—’“”•♥★") chars.add(c);

const round = (n) => Math.round(n);
for (const [file, id, name] of fonts) {
  const buffer = readFileSync(path.join(source, file));
  const font = opentype.parse(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  const glyphs = {};
  const missing = [];
  for (const ch of chars) {
    const glyph = font.charToGlyph(ch);
    if (!glyph || glyph.index === 0) { if (ch.trim()) missing.push(ch); continue; }
    const commands = glyph.getPath(0, 0, font.unitsPerEm).commands;
    // opentype paths are y-down at this size; typeface JSON is y-up in font units.
    const o = commands.map((c) => {
      switch (c.type) {
        case "M": return `m ${round(c.x)} ${round(-c.y)}`;
        case "L": return `l ${round(c.x)} ${round(-c.y)}`;
        case "Q": return `q ${round(c.x)} ${round(-c.y)} ${round(c.x1)} ${round(-c.y1)}`;
        case "C": return `b ${round(c.x)} ${round(-c.y)} ${round(c.x1)} ${round(-c.y1)} ${round(c.x2)} ${round(-c.y2)}`;
        default: return "z";
      }
    }).join(" ");
    const box = glyph.getBoundingBox();
    glyphs[ch] = { ha: round(glyph.advanceWidth), x_min: round(box.x1), x_max: round(box.x2), o };
  }
  const json = {
    glyphs, familyName: name, ascender: round(font.ascender), descender: round(font.descender),
    underlinePosition: round(font.tables.post?.underlinePosition || -100),
    underlineThickness: round(font.tables.post?.underlineThickness || 50),
    boundingBox: { xMin: font.tables.head.xMin, yMin: font.tables.head.yMin, xMax: font.tables.head.xMax, yMax: font.tables.head.yMax },
    resolution: font.unitsPerEm, original_font_information: { format: 0, fontFamily: name, license: "SIL Open Font License 1.1" },
    cssFontWeight: "normal", cssFontStyle: "normal",
  };
  writeFileSync(path.join(out, `${id}.json`), JSON.stringify(json));
  // Small preview for the font picker, drawn from the font's own outlines.
  const sample = "Өвөө Ээж";
  // Glyph by glyph, like three.js does, because opentype.js cannot shape some of these fonts' features.
  const size = 28, scale = size / font.unitsPerEm;
  const glyphsIn = [...sample].map((ch) => font.charToGlyph(ch));
  const width = glyphsIn.reduce((sum, g) => sum + g.advanceWidth * scale, 0);
  const vw = Math.max(150, Math.ceil(width) + 8);
  let x = (vw - width) / 2, d = "";
  const n = (v) => (Math.round(v * 10) / 10).toString(); // opentype toPathData(1) sometimes prints NaN
  for (const g of glyphsIn) {
    for (const c of g.getPath(x, 29, size).commands) {
      d += c.type === "Z" ? "Z" : c.type === "Q" ? `Q${n(c.x1)} ${n(c.y1)} ${n(c.x)} ${n(c.y)}` : c.type === "C" ? `C${n(c.x1)} ${n(c.y1)} ${n(c.x2)} ${n(c.y2)} ${n(c.x)} ${n(c.y)}` : `${c.type}${n(c.x)} ${n(c.y)}`;
    }
    x += g.advanceWidth * scale;
  }
  writeFileSync(path.join(out, `${id}.svg`), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} 40" width="${vw}" height="40"><path fill="#1f7a3a" d="${d}"/></svg>`);
  console.log(id, Object.keys(glyphs).length, "glyphs", missing.length ? `missing: ${missing.join("")}` : "");
}
