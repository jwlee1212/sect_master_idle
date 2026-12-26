import { PNG } from 'pngjs';
import { writeFileSync } from 'node:fs';

// 192x128 pixel-art trail atlas (strict project palette + 2px #292334 ink outlines)
// [0..64, 0..64]   : Wooden Wuxia Signpost (이정표)
// [64..128, 0..64] : Mossy Trail Boulder & Bamboo Tuft (길목 바위)
// [128..192, 0..128]: Foreground Bamboo Stalk & Leaf Canopy (전경 대나무)
const W = 192;
const H = 128;
const png = new PNG({ width: W, height: H });

const PAL = {
  ink: [0x29, 0x23, 0x34, 0xff],
  woodDark: [0x55, 0x37, 0x2d, 0xff],
  wood: [0x96, 0x61, 0x3d, 0xff],
  woodHi: [0xc2, 0x88, 0x58, 0xff],
  hanjiDark: [0xd8, 0xc0, 0x8e, 0xff],
  hanji: [0xf6, 0xe4, 0xb6, 0xff],
  hanjiHi: [0xff, 0xf3, 0xd1, 0xff],
  vermilion: [0xd9, 0x4b, 0x3d, 0xff],
  gold: [0xff, 0xbe, 0x43, 0xff],
  rockDark: [0x4e, 0x56, 0x66, 0xff],
  rock: [0x73, 0x7d, 0x8f, 0xff],
  rockHi: [0x9c, 0xa6, 0xb8, 0xff],
  tealDeep: [0x11, 0x2f, 0x2d, 0xff],
  tealDark: [0x15, 0x3e, 0x3b, 0xff],
  tealMid: [0x1f, 0x5c, 0x55, 0xff],
  jade: [0x28, 0x7b, 0x67, 0xff],
  jadeLight: [0x54, 0xb9, 0x9a, 0xff]
};

function setPx(x, y, col) {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 4;
  png.data[i] = col[0];
  png.data[i + 1] = col[1];
  png.data[i + 2] = col[2];
  png.data[i + 3] = col[3];
}

function rect(x, y, w, h, col) {
  for (let yy = y; yy < y + h; yy++) {
    for (let xx = x; xx < x + w; xx++) setPx(xx, yy, col);
  }
}

function framedBox(x, y, w, h, fill, hi, dark) {
  rect(x, y, w, h, PAL.ink);
  rect(x + 2, y + 2, w - 4, h - 4, fill);
  if (hi) rect(x + 2, y + 2, w - 4, 2, hi);
  if (dark) rect(x + 2, y + h - 4, w - 4, 2, dark);
}

function line(x0, y0, x1, y1, size, col) {
  const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0), 1);
  for (let i = 0; i <= n; i++) {
    const x = Math.round(x0 + ((x1 - x0) * i) / n);
    const y = Math.round(y0 + ((y1 - y0) * i) / n);
    rect(x, y, size, size, col);
  }
}

function leaf(ox, oy, dx, dy, len, fill, rim) {
  line(ox, oy, ox + dx * len, oy + dy * len, 5, PAL.ink);
  line(ox + 1, oy + 1, ox + dx * (len - 1), oy + dy * (len - 1), 3, fill);
  if (rim) line(ox + 1, oy + 1, ox + Math.round(dx * len * 0.6), oy + Math.round(dy * len * 0.6), 1, rim);
}

// ---------------------------------------------------------
// 1. [0..64, 0..64] Wooden Wuxia Signpost (이정표)
// ---------------------------------------------------------
{
  // Base stones & grass tufts around y=56..60
  framedBox(18, 52, 14, 8, PAL.rock, PAL.rockHi, PAL.rockDark);
  framedBox(31, 53, 13, 7, PAL.rockDark, PAL.rock, PAL.rockDark);
  // Vertical wooden pillar
  framedBox(26, 9, 10, 48, PAL.wood, PAL.woodHi, PAL.woodDark);
  rect(28, 11, 2, 44, PAL.woodHi);
  rect(32, 11, 2, 44, PAL.woodDark);
  // Post cap
  framedBox(24, 7, 14, 5, PAL.woodDark, PAL.woodHi, PAL.woodDark);

  // Main directional arrow board (pointing right ->)
  rect(8, 15, 42, 18, PAL.ink);
  for (let k = 0; k < 7; k++) {
    rect(50 + k, 15 + k, 2, 18 - k * 2, PAL.ink);
  }
  rect(10, 17, 40, 14, PAL.wood);
  rect(10, 17, 40, 2, PAL.woodHi);
  rect(10, 29, 40, 2, PAL.woodDark);
  for (let k = 0; k < 5; k++) {
    rect(50 + k, 17 + k, 1, 14 - k * 2, PAL.wood);
  }

  // Hanji inset scroll plaque on board
  rect(13, 19, 34, 10, PAL.hanji);
  rect(13, 19, 34, 1, PAL.hanjiHi);
  rect(13, 28, 34, 1, PAL.hanjiDark);
  // Pixel ink strokes + vermilion stamp inside hanji
  rect(16, 22, 3, 5, PAL.vermilion);
  rect(22, 22, 2, 5, PAL.ink);
  rect(26, 21, 5, 2, PAL.ink);
  rect(27, 24, 3, 3, PAL.ink);
  rect(34, 22, 6, 2, PAL.ink);
  rect(36, 25, 4, 2, PAL.ink);
  // Wooden nail peg
  rect(30, 13, 2, 2, PAL.gold);

  // Lower secondary directional slat
  framedBox(15, 36, 30, 9, PAL.woodDark, PAL.wood, PAL.woodDark);
  rect(19, 39, 14, 3, PAL.hanjiDark);
  rect(36, 39, 4, 3, PAL.vermilion);

  // Grass blades at base
  line(15, 58, 12, 51, 2, PAL.ink);
  line(15, 57, 13, 52, 1, PAL.jadeLight);
  line(44, 58, 47, 51, 2, PAL.ink);
  line(44, 57, 46, 52, 1, PAL.jadeLight);
}

// ---------------------------------------------------------
// 2. [64..128, 0..64] Mossy Trail Boulder & Bamboo Tuft
// ---------------------------------------------------------
{
  const ox = 64;
  // Thin bamboo shoots behind boulder
  framedBox(ox + 18, 12, 6, 44, PAL.jade, PAL.jadeLight, PAL.tealMid);
  rect(ox + 17, 26, 8, 2, PAL.ink);
  rect(ox + 17, 40, 8, 2, PAL.ink);
  leaf(ox + 22, 15, 1, -0.4, 9, PAL.jadeLight, null);
  leaf(ox + 18, 18, -1, -0.3, 8, PAL.jade, null);

  framedBox(ox + 40, 18, 6, 38, PAL.tealMid, PAL.jade, PAL.tealDark);
  rect(ox + 39, 32, 8, 2, PAL.ink);
  leaf(ox + 45, 20, 1, -0.3, 9, PAL.jade, PAL.jadeLight);

  // Main layered boulder (2px ink outline + 2-tone flat facets)
  rect(ox + 10, 36, 44, 22, PAL.ink);
  rect(ox + 14, 31, 34, 8, PAL.ink);
  rect(ox + 18, 28, 22, 5, PAL.ink);

  rect(ox + 12, 38, 40, 18, PAL.rock);
  rect(ox + 16, 33, 30, 7, PAL.rock);
  rect(ox + 20, 30, 18, 5, PAL.rockHi);
  // Top-left facet highlight & bottom-right shadow
  rect(ox + 16, 33, 18, 3, PAL.rockHi);
  rect(ox + 12, 50, 40, 6, PAL.rockDark);
  rect(ox + 36, 38, 16, 14, PAL.rockDark);

  // Jade moss patches on top of rock
  rect(ox + 19, 30, 14, 3, PAL.jade);
  rect(ox + 21, 29, 9, 2, PAL.jadeLight);
  rect(ox + 35, 34, 9, 3, PAL.jade);

  // Small side pebble
  framedBox(ox + 47, 50, 11, 9, PAL.rockDark, PAL.rock, PAL.rockDark);
}

// ---------------------------------------------------------
// 3. [128..192, 0..128] Foreground Parallax Bamboo Stalk & Canopy
// ---------------------------------------------------------
{
  const ox = 128;
  // Main outer foreground stalk (x: 2..16)
  framedBox(ox + 2, 0, 13, 128, PAL.tealDark, PAL.tealMid, PAL.tealDeep);
  rect(ox + 4, 0, 3, 128, PAL.tealMid);
  rect(ox + 10, 0, 3, 128, PAL.tealDeep);
  for (const ny of [22, 54, 86, 116]) {
    rect(ox + 1, ny, 15, 4, PAL.ink);
    rect(ox + 2, ny + 1, 13, 2, PAL.jade);
  }

  // Secondary angled foreground stalk at bottom/top
  framedBox(ox + 14, 72, 10, 56, PAL.tealDeep, PAL.tealDark, PAL.tealDeep);
  rect(ox + 13, 96, 12, 3, PAL.ink);
  rect(ox + 14, 97, 10, 1, PAL.tealMid);

  // Overhanging crisp bamboo leaf clusters (top & mid & bottom)
  leaf(ox + 13, 12, 1, 0.35, 24, PAL.tealDark, PAL.jade);
  leaf(ox + 13, 10, 1, 0.05, 28, PAL.tealMid, PAL.jadeLight);
  leaf(ox + 12, 16, 0.85, 0.7, 20, PAL.tealDeep, PAL.tealMid);

  leaf(ox + 13, 52, 1, 0.3, 20, PAL.tealDark, PAL.jade);
  leaf(ox + 13, 55, 0.8, 0.65, 16, PAL.tealDeep, null);

  leaf(ox + 22, 96, 1, -0.35, 22, PAL.tealDark, PAL.jade);
  leaf(ox + 22, 100, 1, 0.1, 24, PAL.tealMid, PAL.jade);
  leaf(ox + 20, 104, 0.85, 0.5, 18, PAL.tealDeep, null);
}

writeFileSync('public/assets/sprites/trail_props.png', PNG.sync.write(png));
console.log('Generated public/assets/sprites/trail_props.png');
