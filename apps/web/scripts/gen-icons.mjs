/**
 * Generate brand PWA icons + OG image as PNGs, with no image dependency (hand-rolled PNG via
 * Node zlib). Deep Tech Blue background, Accent Teal ring, white "S" mark. Run: `node scripts/gen-icons.mjs`.
 */
import { deflateSync } from 'node:zlib';
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
mkdirSync(OUT, { recursive: true });

const BLUE = [13, 58, 102]; // #0D3A66
const BLACK = [10, 10, 10]; // #0A0A0A
const TEAL = [26, 188, 156]; // #1ABC9C
const WHITE = [245, 247, 250]; // #F5F7FA

function crc32(buf) {
  let c = ~0;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return ~c >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const body = Buffer.concat([typeBuf, data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}
function png(width, height, draw) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 4 + 1);
    raw[rowStart] = 0; // filter: none
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = draw(x, y, width, height);
      const o = rowStart + 1 + x * 4;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
      raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // colour type RGBA
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  return Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));

function iconPixel(x, y, w, h, { maskable } = {}) {
  const cx = w / 2;
  const cy = h / 2;
  const dx = x - cx;
  const dy = y - cy;
  const dist = Math.sqrt(dx * dx + dy * dy) / (w / 2);
  // Background gradient blue→black.
  let col = mix(BLUE, BLACK, Math.min(1, dist * 0.9));
  // Teal ring.
  const ring = w * 0.36;
  const ringW = w * 0.045;
  const rd = Math.abs(Math.sqrt(dx * dx + dy * dy) - ring);
  if (rd < ringW) col = TEAL;
  // "S"-ish three bars (simple wordmark hint).
  const inSafe = maskable ? dist < 0.8 : true;
  const bx = Math.abs(dx) < w * 0.16;
  const barY = (dy + h * 0.16) / (h * 0.16);
  if (
    inSafe &&
    bx &&
    (Math.abs(barY) < 0.18 || Math.abs(barY - 2) < 0.18 || Math.abs(barY + 2) < 0.18)
  ) {
    col = WHITE;
  }
  return [...col, 255];
}

function write(name, width, height, draw) {
  writeFileSync(join(OUT, name), png(width, height, draw));
  console.log('wrote', name, `${width}x${height}`);
}

write('icon-192.png', 192, 192, (x, y, w, h) => iconPixel(x, y, w, h, {}));
write('icon-512.png', 512, 512, (x, y, w, h) => iconPixel(x, y, w, h, {}));
write('icon-maskable-512.png', 512, 512, (x, y, w, h) => iconPixel(x, y, w, h, { maskable: true }));
write('apple-touch-icon.png', 180, 180, (x, y, w, h) => iconPixel(x, y, w, h, {}));
write('favicon-32.png', 32, 32, (x, y, w, h) => iconPixel(x, y, w, h, {}));
write('og.png', 1200, 630, (x, y, w, h) => {
  const t = x / w;
  const col = mix(BLACK, BLUE, t * 0.7);
  // a teal underline near the bottom-left third
  if (y > h * 0.7 && y < h * 0.72 && x > w * 0.08 && x < w * 0.5) return [...TEAL, 255];
  return [...col, 255];
});
