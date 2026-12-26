import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { PNG } from 'pngjs';

mkdirSync('public/assets/ui/books', { recursive: true });
mkdirSync('public/assets/ui/nav', { recursive: true });
mkdirSync('public/assets/ui/gacha', { recursive: true });

function hexToRgba(hex) {
  if (!hex || hex === '.') return [0, 0, 0, 0];
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const a = clean.length === 8 ? parseInt(clean.slice(6, 8), 16) : 255;
  return [r, g, b, a];
}

function createCanvas(w, h) {
  const png = new PNG({ width: w, height: h });
  const set = (x, y, color) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const [r, g, b, a] = typeof color === 'string' ? hexToRgba(color) : color;
    if (a === 0) return;
    const idx = (y * w + x) * 4;
    png.data[idx] = r;
    png.data[idx + 1] = g;
    png.data[idx + 2] = b;
    png.data[idx + 3] = a;
  };
  const clear = (x, y) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return;
    const idx = (y * w + x) * 4;
    png.data[idx + 3] = 0;
  };
  const rect = (x, y, rw, rh, color) => {
    for (let yy = y; yy < y + rh; yy++) {
      for (let xx = x; xx < x + rw; xx++) set(xx, yy, color);
    }
  };
  const hline = (x, y, len, color) => rect(x, y, len, 1, color);
  const vline = (x, y, len, color) => rect(x, y, 1, len, color);
  const disc = (cx, cy, r, color) => {
    for (let yy = Math.floor(cy - r); yy <= Math.ceil(cy + r); yy++) {
      for (let xx = Math.floor(cx - r); xx <= Math.ceil(cx + r); xx++) {
        if ((xx - cx) ** 2 + (yy - cy) ** 2 <= r * r + 0.25) set(xx, yy, color);
      }
    }
  };
  const line = (x0, y0, x1, y1, color, thick = 1) => {
    let dx = Math.abs(x1 - x0), sx = x0 < x1 ? 1 : -1;
    let dy = -Math.abs(y1 - y0), sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    while (true) {
      if (thick <= 1) set(x0, y0, color);
      else rect(x0 - Math.floor(thick / 2), y0 - Math.floor(thick / 2), thick, thick, color);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  };
  // Automatic 1px crisp dark-ink outline (#292334) around non-transparent pixels
  const outline = (ink = '#292334') => {
    const snap = Buffer.from(png.data);
    const hasAlpha = (x, y) => {
      if (x < 0 || y < 0 || x >= w || y >= h) return false;
      return snap[(y * w + x) * 4 + 3] > 0;
    };
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (hasAlpha(x, y)) continue;
        if (hasAlpha(x - 1, y) || hasAlpha(x + 1, y) || hasAlpha(x, y - 1) || hasAlpha(x, y + 1)) {
          set(x, y, ink);
        }
      }
    }
  };
  const save = (path) => writeFileSync(path, PNG.sync.write(png));
  return { png, set, clear, rect, hline, vline, disc, line, outline, save };
}

const INK = '#292334';
const HANJI = '#F6E4B6';
const HANJI_HI = '#FFF7DE';
const HANJI_SH = '#D4B97E';
const GOLD = '#FFBE43';
const GOLD_HI = '#FFE896';
const GOLD_SH = '#BE7625';
const RED = '#D94B3D';
const RED_HI = '#FF7B6B';
const RED_SH = '#962922';
const JADE = '#287B67';
const JADE_HI = '#54B99A';
const JADE_SH = '#174B40';
const WOOD = '#96613D';
const WOOD_HI = '#C78B52';
const WOOD_SH = '#55372D';

// ============================================================================
// 1. 8 Collectible Martial Arts Tome Pixel Covers (32x32 crisp pixel art)
// Traditional stitched East-Asian martial arts manual + distinct emblem
// ============================================================================
function drawBoundManualBase(c, pal) {
  // Page block edge (bottom & left thickness)
  c.rect(6, 5, 20, 23, HANJI_HI);
  c.rect(6, 26, 20, 2, HANJI_SH);
  // Front silk/leather cover
  c.rect(7, 4, 19, 22, pal.mid);
  c.hline(7, 4, 19, pal.hi);
  c.vline(7, 4, 22, pal.hi);
  c.hline(7, 25, 19, pal.sh);
  // Right stitched spine (전통 선장본 바인딩)
  c.rect(22, 4, 4, 22, pal.spine);
  c.vline(22, 4, 22, INK);
  for (const sy of [7, 12, 17, 22]) {
    c.hline(22, sy, 4, HANJI_HI);
    c.set(21, sy, pal.sh);
  }
  // Vertical nameplate strip (표제지) on left side of cover
  c.rect(9, 6, 3, 10, HANJI_HI);
  c.rect(8, 5, 5, 1, pal.trim);
  c.rect(8, 16, 5, 1, pal.trim);
  c.set(10, 8, RED);
  c.set(10, 10, INK);
  c.set(10, 12, INK);
  c.set(10, 14, INK);
  // Corner gold brackets
  c.set(7, 4, pal.trim);
  c.set(8, 4, pal.trim);
  c.set(7, 5, pal.trim);
  c.set(7, 25, pal.trim);
  c.set(8, 25, pal.trim);
  c.set(7, 24, pal.trim);
}

function makeBookIcons() {
  // 1) samjae (삼재검법 — Azure manual + cyan sword & 3 stars)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#2D669E', hi: '#5B9BD5', sh: '#1C4066', spine: '#1B3A5C', trim: GOLD });
    c.line(13, 22, 20, 10, '#E8F7FF', 2);
    c.line(14, 22, 20, 11, '#84D8FF', 1);
    c.line(12, 19, 16, 22, GOLD, 1);
    c.set(12, 23, WOOD);
    c.set(15, 8, GOLD_HI);
    c.set(19, 7, GOLD_HI);
    c.set(20, 16, GOLD_HI);
    c.outline();
    c.save('public/assets/ui/books/samjae.png');
  }

  // 2) maehwa (매화검법 — Plum-crimson silk manual + blooming 5-petal plum blossom & blade gleam)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#8C3357', hi: '#C45882', sh: '#591D35', spine: '#4A182C', trim: GOLD_HI });
    // Blossom petals
    c.disc(16, 13, 1.5, '#FFD0E6');
    c.disc(14, 15, 1.5, '#FF99C8');
    c.disc(18, 15, 1.5, '#FF99C8');
    c.disc(15, 18, 1.5, '#FFB8D9');
    c.disc(17, 18, 1.5, '#FFB8D9');
    c.rect(16, 15, 1, 2, GOLD_HI);
    c.line(12, 22, 20, 11, '#FFF3F8', 1);
    c.outline();
    c.save('public/assets/ui/books/maehwa.png');
  }

  // 3) pagap (파갑권 — Heavy ochre-amber manual + golden fist cracking an iron plate)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#B55B24', hi: '#E6843E', sh: '#783612', spine: '#5C280D', trim: GOLD_HI });
    // Golden gauntlet fist emblem
    c.rect(13, 13, 7, 6, GOLD);
    c.hline(13, 13, 7, GOLD_HI);
    c.rect(14, 19, 5, 3, GOLD_SH);
    c.vline(15, 14, 3, GOLD_SH);
    c.vline(17, 14, 3, GOLD_SH);
    // Impact sparks
    c.set(14, 10, GOLD_HI);
    c.set(17, 9, '#FFFFFF');
    c.set(20, 11, GOLD_HI);
    c.outline();
    c.save('public/assets/ui/books/pagap.png');
  }

  // 4) chuhon (추혼침 — Deep violet brocade scroll-book + 3 gleaming needles)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#5D3587', hi: '#8E5EC2', sh: '#3B1F59', spine: '#2D1745', trim: '#FF9AE0' });
    // 3 flying crimson/silver needles
    c.line(13, 21, 18, 10, '#FFE8F7', 1);
    c.line(15, 22, 20, 12, GOLD_HI, 1);
    c.line(12, 18, 16, 9, '#FF7BB0', 1);
    c.set(18, 10, '#FFFFFF');
    c.set(20, 12, '#FFFFFF');
    c.set(16, 9, '#FFFFFF');
    c.set(13, 21, RED);
    c.set(15, 22, RED);
    c.outline();
    c.save('public/assets/ui/books/chuhon.png');
  }

  // 5) hoechun (회춘결 — Emerald-jade herbal tome + blooming lotus & healing aura)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#247A60', hi: '#52B896', sh: '#154D3C', spine: '#113B2E', trim: GOLD_HI });
    // Lotus petals
    c.rect(15, 12, 3, 7, '#A8FFD2');
    c.rect(13, 14, 2, 5, '#65CE75');
    c.rect(18, 14, 2, 5, '#65CE75');
    c.hline(13, 19, 7, GOLD_HI);
    c.set(16, 10, GOLD_HI);
    c.set(16, 9, '#FFFFFF');
    c.outline();
    c.save('public/assets/ui/books/hoechun.png');
  }

  // 6) yuun (유운보 — Sky-cyan manual + swirling white/gold cloud wing)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#287D8F', hi: '#5AC0D4', sh: '#18505C', spine: '#123D47', trim: GOLD_HI });
    c.disc(15, 17, 2.4, '#E8FCFF');
    c.disc(18, 15, 2.6, '#FFFFFF');
    c.disc(18, 18, 2.0, '#BEEFFF');
    c.hline(13, 20, 7, '#8CE0F5');
    c.line(14, 12, 19, 10, GOLD_HI, 1);
    c.outline();
    c.save('public/assets/ui/books/yuun.png');
  }

  // 7) geumgang (금강불괴 — Forged bronze-gold sutra + golden diamond shield crest)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#8A6220', hi: '#CFA044', sh: '#573C10', spine: '#422D0B', trim: GOLD_HI });
    // Diamond Vajra shield
    c.rect(14, 12, 6, 8, GOLD);
    c.hline(15, 11, 4, GOLD_HI);
    c.hline(15, 20, 4, GOLD_SH);
    c.rect(16, 14, 2, 4, '#FFF7DE');
    c.outline();
    c.save('public/assets/ui/books/geumgang.png');
  }

  // 8) jaha (자하심법 — Imperial violet-crimson tome + radiant violet-gold Danjeon orb)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#6E2E7A', hi: '#A857B8', sh: '#451A4D', spine: '#34123B', trim: GOLD });
    c.disc(16.5, 15.5, 3.6, '#D58CFF');
    c.disc(16.5, 15.5, 2.1, GOLD_HI);
    c.set(16, 15, '#FFFFFF');
    c.set(16, 10, GOLD_HI);
    c.set(16, 21, GOLD_HI);
    c.set(12, 15, GOLD_HI);
    c.set(21, 15, GOLD_HI);
    c.outline();
    c.save('public/assets/ui/books/jaha.png');
  }

  // 9) nahan (나한권 — Monk's ochre-brown sutra + golden palm beads)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#7D5A38', hi: '#AD8258', sh: '#4F3720', spine: '#3D2A18', trim: GOLD });
    c.disc(16, 15, 3.2, GOLD);
    c.disc(16, 15, 1.6, '#FFF7DE');
    for (const [bx, by] of [[16, 10], [20, 13], [19, 19], [13, 19], [12, 13]]) c.set(bx, by, GOLD_HI);
    c.outline();
    c.save('public/assets/ui/books/nahan.png');
  }

  // 10) doksa (독사장 — Viper-emerald dark tome + glowing toxic-jade fang crest)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#265E3B', hi: '#489E67', sh: '#163B24', spine: '#112B1A', trim: '#A6FF96' });
    c.line(14, 11, 15, 19, '#B8FF9E', 2);
    c.line(19, 11, 18, 19, '#B8FF9E', 2);
    c.set(15, 21, '#65CE75');
    c.set(18, 21, '#65CE75');
    c.outline();
    c.save('public/assets/ui/books/doksa.png');
  }

  // 11) flash (번개쾌검 — SSR Indigo-gold tome + golden lightning bolt blade)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#2B3E8F', hi: '#5975E0', sh: '#192559', spine: '#131C45', trim: GOLD_HI });
    c.line(18, 9, 14, 15, GOLD_HI, 2);
    c.line(14, 15, 19, 15, '#FFFFFF', 1);
    c.line(18, 15, 14, 22, GOLD, 2);
    c.outline();
    c.save('public/assets/ui/books/flash.png');
  }

  // 12) hanbing (한빙진기 — Frost-cyan tome + crystalline ice snowflake)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#24668C', hi: '#5AB6E8', sh: '#154059', spine: '#103042', trim: '#E0F7FF' });
    c.vline(16, 10, 11, '#E8FBFF');
    c.hline(12, 15, 9, '#E8FBFF');
    c.line(13, 12, 19, 18, '#9CE4FF', 1);
    c.line(19, 12, 13, 18, '#9CE4FF', 1);
    c.set(16, 15, '#FFFFFF');
    c.outline();
    c.save('public/assets/ui/books/hanbing.png');
  }

  // 13) cheongmyeong (청명심법 — Clear teal-mint tome + serene crescent & star)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#2B7A75', hi: '#5CC2BA', sh: '#194D49', spine: '#133B38', trim: GOLD_HI });
    c.disc(16, 15, 3.5, '#D4FFF9');
    c.disc(17.5, 14, 2.5, '#2B7A75');
    c.set(18, 13, GOLD_HI);
    c.outline();
    c.save('public/assets/ui/books/cheongmyeong.png');
  }

  // 14) cheonma (천마신공 — UR Obsidian-crimson royal tome + blazing crimson-gold demon flame)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#4A192C', hi: '#8F2D4F', sh: '#290C17', spine: '#1F0811', trim: GOLD_HI });
    c.disc(16, 17, 3.6, RED);
    c.line(16, 9, 14, 17, RED_HI, 2);
    c.line(16, 10, 18, 17, GOLD_HI, 2);
    c.set(16, 16, '#FFFFFF');
    c.outline();
    c.save('public/assets/ui/books/cheonma.png');
  }

  // 15) budong (부동보 — Slate-granite manual + mountain peak anchor)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#4E5D6C', hi: '#7B90A6', sh: '#303A45', spine: '#242C36', trim: GOLD });
    c.line(13, 20, 16, 12, '#DCE8F2', 2);
    c.line(16, 12, 20, 20, '#A9BCCC', 2);
    c.hline(12, 20, 9, GOLD);
    c.outline();
    c.save('public/assets/ui/books/budong.png');
  }

  // 16) maehwa_step (매화보 — Rose-jade manual + twin floating blossom steps)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#783B61', hi: '#B56296', sh: '#4A213A', spine: '#38182C', trim: GOLD_HI });
    c.disc(15, 13, 2.0, '#FFC4E1');
    c.disc(18, 18, 2.0, '#FF94C8');
    c.set(15, 13, GOLD_HI);
    c.set(18, 18, GOLD_HI);
    c.outline();
    c.save('public/assets/ui/books/maehwa_step.png');
  }

  // 17) heogong (허공답보 — SSR Celestial gold-azure manual + soaring golden wing)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#2E5C8A', hi: '#63A1DE', sh: '#1B3957', spine: '#142B42', trim: GOLD_HI });
    c.line(13, 19, 20, 11, GOLD_HI, 2);
    c.line(14, 21, 20, 15, '#FFFFFF', 2);
    c.set(19, 9, GOLD_HI);
    c.outline();
    c.save('public/assets/ui/books/heogong.png');
  }

  // 18) chilsung (칠성보 — Night-navy manual + Big Dipper 7 golden stars)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#253559', hi: '#4A67A6', sh: '#162038', spine: '#10182B', trim: GOLD });
    for (const [sx, sy] of [[13, 11], [15, 12], [17, 14], [16, 16], [14, 18], [17, 20], [19, 18]]) {
      c.set(sx, sy, GOLD_HI);
    }
    c.outline();
    c.save('public/assets/ui/books/chilsung.png');
  }

  // 19) mancheon (만천화우 — SSR Crimson-gold manual + rain of golden darts)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#912F2B', hi: '#D4554E', sh: '#5C1B18', spine: '#451311', trim: GOLD_HI });
    for (const [dx, dy] of [[14, 10], [18, 10], [13, 15], [17, 15], [20, 15]]) {
      c.line(dx, dy, dx - 1, dy + 4, GOLD_HI, 1);
      c.set(dx - 1, dy + 4, '#FFFFFF');
    }
    c.outline();
    c.save('public/assets/ui/books/mancheon.png');
  }

  // 20) cheonroe (천뢰일섬 — UR Royal crimson-gold manual + thunderbolt dragon slash)
  {
    const c = createCanvas(32, 32);
    drawBoundManualBase(c, { mid: '#6B2420', hi: '#B8433B', sh: '#421310', spine: '#300D0B', trim: GOLD_HI });
    c.line(19, 9, 14, 15, '#FFFFFF', 2);
    c.line(14, 15, 19, 16, GOLD_HI, 2);
    c.line(19, 16, 13, 22, GOLD, 2);
    c.set(13, 11, GOLD_HI);
    c.set(20, 12, GOLD_HI);
    c.outline();
    c.save('public/assets/ui/books/cheonroe.png');
  }
}

// ============================================================================
// 2. 5 Commercial Bottom Navigation Icons (32x32 crisp pixel art)
// ============================================================================
function makeNavIcons() {
  // 1) sect (문파 — Layered Jade-Tile Wuxia Pavilion with gold ridge & red pillars)
  {
    const c = createCanvas(32, 32);
    // Stone base
    c.rect(5, 24, 22, 3, '#B8C2BF');
    c.hline(5, 24, 22, '#E2ECE9');
    // Red pillars & inner hall
    c.rect(8, 15, 16, 9, '#422622');
    c.rect(13, 17, 6, 7, GOLD);
    c.rect(14, 18, 4, 6, '#FFF0B8');
    c.rect(8, 15, 3, 9, RED);
    c.rect(21, 15, 3, 9, RED);
    // Signboard plaque
    c.rect(12, 14, 8, 3, WOOD_SH);
    c.hline(13, 15, 6, GOLD_HI);
    // Sweeping Jade Tiled Roof (2-tier eaves)
    c.rect(6, 11, 20, 3, JADE);
    c.rect(4, 13, 24, 2, JADE_SH);
    c.hline(6, 11, 20, JADE_HI);
    c.set(3, 12, JADE_HI);
    c.set(28, 12, JADE_HI);
    // Upper roof peak & golden finial
    c.rect(9, 8, 14, 3, JADE);
    c.hline(10, 8, 12, JADE_HI);
    c.rect(12, 6, 8, 2, JADE_HI);
    c.rect(15, 4, 2, 2, GOLD_HI);
    c.outline();
    c.save('public/assets/ui/nav/sect.png');
  }

  // 2) train (제자 — Martial Arts Robe + Golden Sash + Crossed Wooden Sword)
  {
    const c = createCanvas(32, 32);
    // Sleeves & Robe body (Cheongunmun Azure-Jade)
    c.rect(10, 8, 12, 17, '#3478B5');
    c.rect(6, 10, 4, 8, '#285F91');
    c.rect(22, 10, 4, 8, '#285F91');
    c.hline(6, 10, 4, '#5DA4E3');
    c.hline(22, 10, 4, '#5DA4E3');
    // White inner collar V-lapel
    c.line(12, 8, 16, 14, HANJI_HI, 2);
    c.line(20, 8, 16, 14, HANJI_HI, 2);
    // Gold waist sash & jade pendant
    c.rect(10, 17, 12, 3, GOLD);
    c.hline(10, 17, 12, GOLD_HI);
    c.rect(15, 17, 3, 5, GOLD_SH);
    c.rect(15, 21, 2, 3, JADE_HI);
    // Diagonal wooden/steel sword behind/across
    c.line(7, 25, 25, 6, '#E8F4FA', 2);
    c.line(7, 25, 11, 21, WOOD, 2);
    c.rect(10, 20, 3, 3, GOLD_HI);
    c.outline();
    c.save('public/assets/ui/nav/train.png');
  }

  // 3) books (비급 — Radiant Golden Imperial Scroll with Crimson Silk Cord & Seal)
  {
    const c = createCanvas(32, 32);
    // Diagonal / Upright lush unrolled royal scroll
    // Top wooden roller + gold caps
    c.rect(6, 6, 20, 3, WOOD_SH);
    c.hline(6, 6, 20, WOOD_HI);
    c.rect(4, 5, 3, 5, GOLD);
    c.rect(25, 5, 3, 5, GOLD);
    c.hline(4, 5, 3, GOLD_HI);
    c.hline(25, 5, 3, GOLD_HI);
    // Scroll silk & Hanji body
    c.rect(8, 9, 16, 15, HANJI);
    c.rect(9, 9, 14, 15, HANJI_HI);
    c.vline(8, 9, 15, GOLD);
    c.vline(23, 9, 15, GOLD);
    // Bottom roller + gold caps
    c.rect(6, 24, 20, 3, WOOD_SH);
    c.hline(6, 24, 20, WOOD_HI);
    c.rect(4, 23, 3, 5, GOLD);
    c.rect(25, 23, 3, 5, GOLD);
    // Crimson seal stamp & calligraphy strokes inside scroll
    c.rect(11, 12, 5, 5, RED);
    c.hline(11, 12, 5, RED_HI);
    c.set(13, 14, HANJI_HI);
    c.vline(18, 11, 8, INK);
    c.vline(20, 13, 7, INK);
    c.rect(12, 19, 4, 2, GOLD);
    c.outline();
    c.save('public/assets/ui/nav/books.png');
  }

  // 4) stages (강호 — Unfurled Jianghu Map + Crossed Broadswords)
  {
    const c = createCanvas(32, 32);
    // Map parchment backdrop
    c.rect(6, 8, 20, 16, HANJI);
    c.rect(7, 9, 18, 14, HANJI_HI);
    c.hline(6, 8, 20, GOLD);
    c.hline(6, 23, 20, HANJI_SH);
    // Red route trail & mountain peak on map
    c.set(10, 18, RED);
    c.set(12, 17, RED);
    c.set(14, 15, RED);
    c.rect(19, 12, 3, 3, RED);
    // Bold Crossed Steel Broadswords in front
    c.line(6, 25, 25, 6, '#DCEBF2', 2);
    c.line(7, 25, 25, 7, '#FFFFFF', 1);
    c.line(25, 25, 6, 6, '#B9D3E0', 2);
    c.line(24, 25, 6, 7, '#F2FAFF', 1);
    // Sword hilts & golden crossguards
    c.line(5, 26, 8, 23, WOOD, 2);
    c.line(26, 26, 23, 23, WOOD, 2);
    c.rect(8, 21, 3, 3, GOLD_HI);
    c.rect(21, 21, 3, 3, GOLD_HI);
    c.outline();
    c.save('public/assets/ui/nav/stages.png');
  }

  // 5) ledger (장부 — Soyeon's Merchant Ledger + Gold Coin & Ink Brush)
  {
    const c = createCanvas(32, 32);
    // Jade-bound account ledger
    c.rect(6, 6, 17, 21, JADE);
    c.hline(6, 6, 17, JADE_HI);
    c.vline(6, 6, 21, JADE_HI);
    c.rect(19, 6, 4, 21, JADE_SH);
    for (const sy of [9, 14, 19, 23]) c.hline(19, sy, 4, HANJI_HI);
    // White title tag
    c.rect(9, 9, 4, 10, HANJI_HI);
    c.vline(10, 11, 6, INK);
    // Gleaming Gold Coin badge on bottom-right
    c.disc(22, 21, 5.2, GOLD);
    c.disc(22, 21, 3.8, GOLD_HI);
    c.rect(21, 20, 3, 3, GOLD_SH);
    // Diagonal calligraphy brush on top-right
    c.line(17, 15, 26, 5, WOOD_HI, 2);
    c.line(15, 17, 17, 15, HANJI_HI, 2);
    c.set(14, 18, INK);
    c.outline();
    c.save('public/assets/ui/nav/ledger.png');
  }

  // 6) xp (수련치 — Radiant Jade Qi Leaf & Inner Spirit Bead, replaces faint 1px twig)
  {
    const c = createCanvas(24, 24);
    c.disc(12, 13, 6.2, JADE);
    c.disc(12, 13, 4.4, JADE_HI);
    c.disc(12, 12, 2.2, '#CFFFEA');
    c.set(11, 11, '#FFFFFF');
    // Top bamboo leaf sprout
    c.line(12, 6, 16, 3, '#7BF2B3', 2);
    c.line(12, 6, 8, 4, JADE_HI, 2);
    c.outline();
    c.save('public/assets/ui/nav/xp.png');
  }

  // 7) formation (진법 — Tactical Wuxia Shield & Pennant)
  {
    const c = createCanvas(24, 24);
    c.rect(6, 5, 12, 11, JADE);
    c.hline(6, 5, 12, JADE_HI);
    c.rect(8, 16, 8, 3, JADE_SH);
    c.rect(10, 19, 4, 2, JADE_SH);
    // Gold border & center crest
    c.hline(7, 6, 10, GOLD_HI);
    c.rect(10, 9, 4, 5, GOLD);
    c.rect(11, 10, 2, 3, '#FFF7DE');
    c.outline();
    c.save('public/assets/ui/nav/formation.png');
  }

  // 8) arena (연무장 — Wooden Training Dummy 목인장 & Sword)
  {
    const c = createCanvas(24, 24);
    // Base & Trunk
    c.rect(7, 19, 10, 2, WOOD_SH);
    c.rect(10, 5, 4, 14, WOOD);
    c.vline(10, 5, 14, WOOD_HI);
    // Head band & dummy arms
    c.hline(10, 7, 4, RED);
    c.rect(5, 10, 14, 2, WOOD_HI);
    c.rect(11, 13, 5, 2, WOOD_SH);
    // Gleaming practice blade slash
    c.line(6, 17, 18, 6, '#E8F7FF', 2);
    c.set(18, 6, GOLD_HI);
    c.outline();
    c.save('public/assets/ui/nav/arena.png');
  }
}

// ============================================================================
// 3. Dedicated Gacha Pedestal & Sealed/Unsealed Scroll Pixel Art (96x96)
// ============================================================================
function makeGachaSprites() {
  // Sealed Royal Scroll on Silk Cushion (96x96, drawn on 48x48 and upscaled 2x nearest)
  {
    const s = createCanvas(48, 48);
    // Carved Wood & Gold Altar Pedestal at bottom
    s.rect(8, 34, 32, 5, WOOD);
    s.hline(8, 34, 32, WOOD_HI);
    s.rect(10, 39, 28, 5, WOOD_SH);
    s.rect(6, 43, 36, 3, WOOD);
    s.hline(6, 43, 36, GOLD);
    // Crimson brocade cloth drape over altar
    s.rect(16, 34, 16, 8, RED);
    s.hline(16, 34, 16, RED_HI);
    s.hline(17, 40, 14, GOLD_HI);
    // Floating thick rolled silk & bamboo scroll (diagonal/horizontal ceremonial scroll)
    // Left & right golden dragon scroll rods
    s.rect(7, 17, 4, 10, GOLD);
    s.rect(5, 19, 2, 6, GOLD_HI);
    s.rect(37, 17, 4, 10, GOLD);
    s.rect(41, 19, 2, 6, GOLD_HI);
    // Rolled scroll cylinder body (jade-brocade silk)
    s.rect(11, 16, 26, 12, '#286E60');
    s.rect(11, 17, 26, 4, '#4BB39A');
    s.rect(11, 25, 26, 3, '#17423A');
    // Gold trim bands
    s.vline(13, 16, 12, GOLD);
    s.vline(34, 16, 12, GOLD);
    // Glowing Crimson Talisman Seal (붉은 봉인 부적) wrapped vertically around center
    s.rect(20, 13, 8, 18, RED);
    s.rect(21, 14, 6, 16, RED_HI);
    s.rect(21, 14, 6, 1, GOLD_HI);
    s.rect(21, 29, 6, 1, GOLD_HI);
    // Gold rune markings on talisman
    s.vline(24, 16, 11, GOLD_HI);
    s.hline(22, 19, 5, GOLD_HI);
    s.hline(22, 23, 5, GOLD_HI);
    // Floating golden sparkles
    s.set(12, 10, GOLD_HI);
    s.set(35, 9, GOLD_HI);
    s.set(24, 7, '#FFFFFF');
    s.outline();

    const out = createCanvas(96, 96);
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) {
        const idx = (y * 48 + x) * 4;
        const a = s.png.data[idx + 3];
        if (!a) continue;
        const col = [s.png.data[idx], s.png.data[idx + 1], s.png.data[idx + 2], a];
        out.rect(x * 2, y * 2, 2, 2, col);
      }
    }
    out.save('public/assets/ui/gacha/scroll_sealed.png');
  }

  // Unsealing Burst Scroll (96x96 — scroll unfurling vertically with radiant golden runes)
  {
    const s = createCanvas(48, 48);
    // Top & bottom golden rollers
    s.rect(10, 7, 28, 4, WOOD_SH);
    s.hline(10, 7, 28, WOOD_HI);
    s.rect(7, 6, 3, 6, GOLD_HI);
    s.rect(38, 6, 3, 6, GOLD_HI);

    s.rect(10, 36, 28, 4, WOOD_SH);
    s.hline(10, 36, 28, WOOD_HI);
    s.rect(7, 35, 3, 6, GOLD_HI);
    s.rect(38, 35, 3, 6, GOLD_HI);

    // Unfurled glowing Hanji parchment
    s.rect(12, 11, 24, 25, HANJI);
    s.rect(14, 11, 20, 25, HANJI_HI);
    s.vline(12, 11, 25, GOLD);
    s.vline(35, 11, 25, GOLD);

    // Breaking crimson seal halves flying left & right
    s.rect(4, 20, 5, 6, RED);
    s.hline(5, 22, 3, GOLD_HI);
    s.rect(39, 20, 5, 6, RED);
    s.hline(40, 22, 3, GOLD_HI);

    // Central glowing martial crest inside scroll
    s.disc(24, 23, 6, GOLD);
    s.disc(24, 23, 4, GOLD_HI);
    s.disc(24, 23, 2, '#FFFFFF');
    s.outline();

    const out = createCanvas(96, 96);
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) {
        const idx = (y * 48 + x) * 4;
        const a = s.png.data[idx + 3];
        if (!a) continue;
        const col = [s.png.data[idx], s.png.data[idx + 1], s.png.data[idx + 2], a];
        out.rect(x * 2, y * 2, 2, 2, col);
      }
    }
    out.save('public/assets/ui/gacha/scroll_open.png');
  }
}

// ============================================================================
// 4. Pixel-Harmonize pavilion_bg.png & Erase Bottom-Right AI Watermark
// Converts soft AI illustration into crisp 2x2 pixel-grid art (180x320 -> 540x960)
// and crops out the bottom-right watermark region cleanly!
// ============================================================================
function cleanAndPixelatePavilionBg() {
  const srcPath = 'public/assets/sprites/pavilion_bg.png';
  const raw = PNG.sync.read(readFileSync(srcPath));
  const W = raw.width;   // 540
  const H = raw.height;  // 960

  // Step A: Crop slightly inward (top/left/right/bottom 4% zoom crop -> removes bottom-right AI diamond watermark completely!)
  // Wait: watermark in pavilion_bg.png is at x ~ [470..525], y ~ [890..948].
  // If we sample from y=[0..884] and x=[22..518] (preserving exact 9:16 aspect ratio: 496 x 881.78!),
  // the watermark region (y > 885) is 100% outside the sampled frame, with zero distortion!
  const cropX0 = 22;
  const cropW = 496;
  const cropY0 = 0;
  const cropH = Math.round(cropW * (16 / 9)); // 882 (< 888, completely above the watermark!)

  // Step B: Downsample onto a crisp 180x320 pixel-art grid with posterized 24-level warm palette (3x integer nearest-neighbor upscale -> 540x960)
  const gw = 180;
  const gh = 320;
  const out = new PNG({ width: W, height: H });

  const quant = (v, step = 22) => Math.max(0, Math.min(255, Math.round(v / step) * step));

  for (let gy = 0; gy < gh; gy++) {
    const sy = Math.min(H - 1, Math.floor(cropY0 + ((gy + 0.5) / gh) * cropH));
    for (let gx = 0; gx < gw; gx++) {
      const sx = Math.min(W - 1, Math.floor(cropX0 + ((gx + 0.5) / gw) * cropW));
      const si = (sy * W + sx) * 4;
      // Warm pixel quantization + subtle contrast snap so soft airbrush becomes crisp retro pixel blocks
      let r = quant(raw.data[si], 20);
      let g = quant(raw.data[si + 1], 20);
      let b = quant(raw.data[si + 2], 20);

      // Snap dark outlines toward our signature --ink (#292334)
      const lum = r * 0.299 + g * 0.587 + b * 0.114;
      if (lum < 48) {
        r = 41; g = 35; b = 52;
      }

      // Write crisp 3x3 integer pixel block
      for (let dy = 0; dy < 3; dy++) {
        for (let dx = 0; dx < 3; dx++) {
          const ox = gx * 3 + dx;
          const oy = gy * 3 + dy;
          const oi = (oy * W + ox) * 4;
          out.data[oi] = r;
          out.data[oi + 1] = g;
          out.data[oi + 2] = b;
          out.data[oi + 3] = 255;
        }
      }
    }
  }

  writeFileSync(srcPath, PNG.sync.write(out));
}

makeBookIcons();
makeNavIcons();
makeGachaSprites();
cleanAndPixelatePavilionBg();
console.log('Crafted 8 pixel book icons, 5 pixel nav icons, 2 gacha scroll sprites, and cleaned/pixelated pavilion_bg.png');
