'use strict';

/**
 * Pure-Node PNG generator (zero external dependencies) creating crisp corporate
 * Life Warriors Limited raster brand assets required by Meta Business Manager,
 * Meta Developer App Dashboard (1024x1024 PNG icon), and Open Graph scrapers (1200x630 PNG).
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const NAVY = [11, 31, 58, 255];      // #0B1F3A
const NAVY_DEEP = [7, 21, 40, 255];  // #071528
const GOLD = [184, 146, 58, 255];    // #B8923A
const GOLD_SOFT = [217, 192, 130, 255]; // #D9C082
const WHITE = [255, 255, 255, 255];

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter type None
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function fillRect(buf, w, h, x0, y0, rw, rh, color) {
  const xs = Math.max(0, Math.floor(x0));
  const ys = Math.max(0, Math.floor(y0));
  const xe = Math.min(w, Math.floor(x0 + rw));
  const ye = Math.min(h, Math.floor(y0 + rh));
  for (let y = ys; y < ye; y += 1) {
    let idx = (y * w + xs) * 4;
    for (let x = xs; x < xe; x += 1) {
      buf[idx] = color[0];
      buf[idx + 1] = color[1];
      buf[idx + 2] = color[2];
      buf[idx + 3] = color[3];
      idx += 4;
    }
  }
}

function strokeRect(buf, w, h, x0, y0, rw, rh, thickness, color) {
  fillRect(buf, w, h, x0, y0, rw, thickness, color);
  fillRect(buf, w, h, x0, y0 + rh - thickness, rw, thickness, color);
  fillRect(buf, w, h, x0, y0, thickness, rh, color);
  fillRect(buf, w, h, x0 + rw - thickness, y0, thickness, rh, color);
}

/**
 * Draws the Life Warriors geometric monogram ("L" + gold medical cross) centered
 * inside a square box of size `s` at (ox, oy).
 */
function drawMonogram(buf, w, h, ox, oy, s, withOuterBorder = true) {
  if (withOuterBorder) {
    const border = Math.max(1, Math.round(s * 0.04));
    strokeRect(buf, w, h, ox, oy, s, s, border, GOLD);
  }

  // White "L" glyph
  const lx = ox + s * 0.25;
  const ly = oy + s * 0.24;
  const stemW = s * 0.11;
  const barH = s * 0.105;
  const lHeight = s * 0.52;
  const lWidth = s * 0.27;
  fillRect(buf, w, h, lx, ly, stemW, lHeight, WHITE);
  fillRect(buf, w, h, lx, ly + lHeight - barH, lWidth, barH, WHITE);

  // Gold medical cross "+"
  const cx = ox + s * 0.53;
  const cy = oy + s * 0.36;
  const armLen = s * 0.27;
  const armThick = s * 0.095;
  fillRect(buf, w, h, cx, cy + (armLen - armThick) / 2, armLen, armThick, GOLD);
  fillRect(buf, w, h, cx + (armLen - armThick) / 2, cy, armThick, armLen, GOLD);
}

function createIcon(size) {
  const buf = Buffer.alloc(size * size * 4);
  fillRect(buf, size, size, 0, 0, size, size, NAVY);
  const pad = Math.round(size * 0.08);
  drawMonogram(buf, size, size, pad, pad, size - pad * 2, true);
  return encodePng(size, size, buf);
}

function createOgImage(width = 1200, height = 630) {
  const buf = Buffer.alloc(width * height * 4);
  // Subtle corporate two-tone band background
  fillRect(buf, width, height, 0, 0, width, height, NAVY);
  fillRect(buf, width, height, 0, height - 18, width, 18, GOLD);
  fillRect(buf, width, height, 0, 0, width, 8, GOLD);
  fillRect(buf, width, height, 0, 0, 120, height, NAVY_DEEP);
  fillRect(buf, width, height, 120, 0, 3, height, GOLD);

  // Monogram emblem centered-left
  const markSize = 270;
  drawMonogram(buf, width, height, 195, Math.round((height - markSize) / 2), markSize, true);

  // Clean architectural accent bars representing structured corporate identity
  fillRect(buf, width, height, 540, 215, 510, 4, GOLD);
  fillRect(buf, width, height, 540, 252, 460, 28, WHITE);
  fillRect(buf, width, height, 540, 298, 360, 28, WHITE);
  fillRect(buf, width, height, 540, 355, 290, 12, GOLD_SOFT);
  fillRect(buf, width, height, 540, 385, 210, 10, [201, 212, 227, 255]);
  fillRect(buf, width, height, 540, 415, 390, 2, [216, 224, 234, 100]);
  return encodePng(width, height, buf);
}

// Simple 5x7 crisp bitmap font renderer for sharp OG text ("LIFE WARRIORS LIMITED")
const FONT_5X7 = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['01110', '10001', '10000', '10111', '10001', '10001', '01110'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['01110', '00100', '00100', '00100', '00100', '00100', '01110'],
  L: ['10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['10001', '11001', '10101', '10011', '10001', '10001', '10001'],
  O: ['01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  '.': ['00000', '00000', '00000', '00000', '00000', '01100', '01100'],
  '-': ['00000', '00000', '00000', '11111', '00000', '00000', '00000'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000'],
};

function drawText(buf, w, h, text, x, y, scale, color) {
  let cursor = x;
  const upper = text.toUpperCase();
  for (let i = 0; i < upper.length; i += 1) {
    const glyph = FONT_5X7[upper[i]] || FONT_5X7[' '];
    for (let gy = 0; gy < 7; gy += 1) {
      for (let gx = 0; gx < 5; gx += 1) {
        if (glyph[gy][gx] === '1') {
          fillRect(buf, w, h, cursor + gx * scale, y + gy * scale, scale, scale, color);
        }
      }
    }
    cursor += 6 * scale;
  }
}

function createBrandedOgImage(width = 1200, height = 630) {
  const buf = Buffer.alloc(width * height * 4);
  fillRect(buf, width, height, 0, 0, width, height, NAVY);
  fillRect(buf, width, height, 0, 0, width, 10, GOLD);
  fillRect(buf, width, height, 0, height - 16, width, 16, GOLD);
  fillRect(buf, width, height, 0, 0, 88, height, NAVY_DEEP);
  fillRect(buf, width, height, 88, 0, 4, height, GOLD);

  const markSize = 250;
  drawMonogram(buf, width, height, 155, Math.round((height - markSize) / 2), markSize, true);

  drawText(buf, width, height, 'LIFE WARRIORS', 475, 200, 8, WHITE);
  drawText(buf, width, height, 'LIMITED', 475, 278, 7, GOLD_SOFT);
  fillRect(buf, width, height, 475, 348, 560, 4, GOLD);
  drawText(buf, width, height, 'CARE TODAY - BRIGHTER TOMORROWS', 475, 376, 3, [201, 212, 227, 255]);
  drawText(buf, width, height, 'LIFEWARRIORSLIMITED.COM', 475, 420, 3, GOLD_SOFT);
  return encodePng(width, height, buf);
}

const outDir = path.resolve(__dirname, '..', 'public', 'img');
fs.mkdirSync(outDir, { recursive: true });

fs.writeFileSync(path.join(outDir, 'app-icon-1024.png'), createIcon(1024));
fs.writeFileSync(path.join(outDir, 'apple-touch-icon.png'), createIcon(180));
fs.writeFileSync(path.join(outDir, 'favicon-32.png'), createIcon(32));
fs.writeFileSync(path.join(outDir, 'og-image.png'), createBrandedOgImage(1200, 630));

console.log('Generated Meta-ready PNG assets in public/img/:');
['app-icon-1024.png', 'apple-touch-icon.png', 'favicon-32.png', 'og-image.png'].forEach((f) => {
  const bytes = fs.statSync(path.join(outDir, f)).size;
  console.log(`  - ${f} (${bytes} bytes)`);
});
