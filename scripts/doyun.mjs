import { PNG } from 'pngjs';
import { writeFileSync } from 'node:fs';

// Draw Doyun on a 64px grid. Feet align to the party atlas baseline at 240.
const sheet = new PNG({ width: 2048, height: 256 });
const face = new PNG({ width: 32, height: 32 });
const palette =
  '21192c 392840 604052 956450 f1ad77 ffe0a2 fff2cd 17404b 147377 2bb89c 87f4ce 9e432e ec7937 ffd567 b4cfdf fffff1'
    .split(' ')
    .map((c) => Buffer.from(c + 'ff', 'hex'));
for (let f = 0; f < 8; f++) {
  const grid = new Uint8Array(64 * 64);
  let ox = 0,
    oy = 0;
  function dot(x, y, c) {
    x += ox;
    y += oy;
    if (x >= 0 && x < 64 && y >= 0 && y < 64) grid[y * 64 + x] = c + 1;
  }
  function box(x, y, w, h, c) {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) dot(x + i, y + j, c);
  }
  function line(x, y, u, v, w, c) {
    const n = Math.max(Math.abs(u - x), Math.abs(v - y), 1);
    for (let i = 0; i <= n; i++) box(Math.round(x + ((u - x) * i) / n), Math.round(y + ((v - y) * i) / n), w, w, c);
  }
  function oval(x, y, w, h, c) {
    for (let j = -h; j <= h; j++) {
      const dx = Math.round(w * Math.sqrt(1 - (j * j) / (h * h)));
      box(x - dx, y + j, 2 * dx + 1, 1, c);
    }
  }
  const walk = f === 2 || f === 3;
  const lean = [0, 0, 1, 0, -3, 3, 0, -3][f],
    bob = [0, 1, 1, 0, 2, 2, -1, 1][f];
  // Boots, wrapped trousers and long split tunic
  for (const side of [-1, 1]) {
    const stride = walk ? (f === 2 ? 10 : 2) : f === 5 ? 10 : 6;
    const x = 29 + stride * side,
      y = walk && side === 1 ? 54 : 56;
    line(28 + side * 3, 47, x - 2, y - 2, 6, 0);
    line(29 + side * 3, 47, x - 1, y - 2, 4, 2);
    box(x - 2, y - 3, 6, 3, 3);
    box(x - 2, y - 3, 6, 1, 13);
    box(x - 3, y, 9, 3, 0);
    box(x - 2, y, 6, 1, 2);
  }
  ox = lean;
  oy = bob;
  // Sash tails
  line(26, 35, 7, walk ? 32 : 39, 4, 11);
  line(24, 35, 8, walk ? 32 : 39, 2, 12);
  line(23, 36, 12, 45, 3, 11);
  line(23, 36, 12, 45, 1, 13);
  oval(29, 43, 9, 9, 7);
  box(20, 47, 19, 5, 8);
  box(19, 51, 21, 1, 13);
  line(23, 37, 32, 48, 3, 9);
  line(36, 37, 25, 49, 2, 6);
  box(21, 45, 17, 3, 1);
  box(29, 45, 5, 3, 13);
  box(30, 46, 3, 1, 11);
  oval(37, 40, 5, 5, 7);
  box(36, 39, 6, 2, 9);
  // Dark hair, jade tie, high knot and ponytail
  oval(17, 22, 5, 8, 1);
  line(13, 21, 8, walk ? 20 : 29, 4, 1);
  line(13, 22, 9, walk ? 21 : 28, 1, 2);
  oval(23, 11, 6, 5, 1);
  box(19, 8, 6, 2, 2);
  box(20, 8, 3, 1, 3);
  box(18, 13, 12, 3, 8);
  box(19, 13, 7, 1, 10);
  oval(29, 25, 13, 12, 1);
  oval(30, 23, 12, 9, 2);
  oval(32, 28, 10, 9, 4);
  oval(33, 28, 9, 8, 5);
  box(25, 33, 14, 2, 4);
  oval(21, 30, 3, 3, 4);
  box(20, 29, 2, 2, 11);
  // Swept fringe and highlights
  oval(29, 21, 12, 6, 1);
  oval(27, 19, 8, 3, 2);
  line(34, 21, 23, 27, 3, 1);
  line(35, 21, 41, 25, 2, 1);
  line(28, 21, 22, 25, 2, 2);
  line(24, 17, 20, 20, 1, 3);
  box(26, 17, 4, 1, 3);
  box(17, 23, 23, 2, 8);
  box(20, 23, 13, 1, 9);
  box(32, 22, 4, 4, 13);
  box(33, 23, 2, 2, 11);
  box(22, 25, 3, 6, 1);
  box(24, 26, 2, 2, 1);
  for (const x of [29, 38]) {
    line(x - 2, x === 29 ? 26 : 27, x + 2, x === 29 ? 27 : 26, 1, 0);
    if (f === 7) box(x - 1, 30, 4, 1, 0);
    else {
      box(x, 28, 3, 4, 0);
      box(x, 31, 2, 1, 3);
      dot(x, 28, 15);
    }
  }
  box(26, 32, 3, 1, 12);
  box(34, 33, 3, 1, 2);
  dot(37, 32, 2);
  box(22, 36, 16, 3, 11);
  box(23, 36, 13, 1, 13);
  box(26, 37, 10, 1, 12);
  // Blade rotates around the guard in the wind-up, strike and skill poses.
  const [x, y, u, v] = [
    [39, 44, 57, 32],
    [39, 44, 57, 33],
    [37, 43, 54, 28],
    [39, 44, 57, 35],
    [28, 38, 8, 20],
    [42, 41, 59, 40],
    [40, 36, 48, 10],
    [33, 46, 51, 49]
  ][f];
  line(25, 40, x, y, 5, 7);
  line(25, 40, x, y, 2, 9);
  line(x, y, u, v, 4, 0);
  line(x + 1, y + 1, u + 1, v + 1, 2, 14);
  line(x + 1, y + 1, u + 1, v + 1, 1, 15);
  box(x, y - 2, 3, 8, 11);
  box(x, y - 2, 2, 7, 13);
  oval(x - 2, y + 2, 2, 2, 4);
  // Round buckler with brass boss
  const bx = f === 5 ? 19 : 22;
  oval(bx, 43, 7, 7, 0);
  oval(bx, 43, 6, 6, 13);
  oval(bx, 43, 5, 5, 7);
  oval(bx, 43, 4, 4, 8);
  oval(bx, 43, 3, 3, 7);
  oval(bx, 43, 2, 2, 12);
  box(bx - 1, 42, 2, 2, 13);
  for (let j = 1; j < 63; j++)
    for (let i = 1; i < 63; i++) {
      const k = j * 64 + i;
      let c = grid[k];
      if (!c && (grid[k - 1] || grid[k + 1] || grid[k - 64] || grid[k + 64])) c = 1;
      if (!c) continue;
      for (let dy = 0; dy < 4; dy++)
        for (let dx = 0; dx < 4; dx++)
          palette[c - 1].copy(sheet.data, ((j * 4 + dy) * 2048 + f * 256 + i * 4 + dx) * 4);
      if (f === 0 && i >= 14 && i < 46 && j >= 8 && j < 40) palette[c - 1].copy(face.data, ((j - 8) * 32 + i - 14) * 4);
    }
}
for (const [name, img] of [
  ['doyun', sheet],
  ['doyun-face', face]
])
  writeFileSync('public/assets/sprites/' + name + '.png', PNG.sync.write(img));
