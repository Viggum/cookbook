// Generates the PWA icons (opaque PNG, full-bleed square; iOS rounds the corners).
// No dependencies: shapes are drawn per pixel and encoded with node:zlib.
// Copied from Viggum/pwa-apps; the shapes are this app's own.
// Run: npm run icons   Output: public/icons/icon-<size>.png
import { deflateSync } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

const SIZES = [180, 192, 512]; // 180 = apple-touch-icon, 192/512 = manifest
const SUPERSAMPLING = 4; // 4 × 4 samples per pixel for smooth edges

const WHITE = [255, 255, 255];
const INK = [154, 52, 18];

/** Open book: two pages with a gap for the spine and a few printed lines. */
function openBook(x, y) {
  const left = x >= 0.17 && x <= 0.485;
  const right = x >= 0.515 && x <= 0.83;
  if (!left && !right) return null;
  // The pages rise slightly towards the outer edges, like an open book.
  const edge = left ? (0.485 - x) / 0.315 : (x - 0.515) / 0.315;
  const top = 0.27 - 0.04 * edge;
  const bottom = 0.75 - 0.04 * edge;
  if (y < top || y > bottom) return null;
  const pageLeft = left ? 0.23 : 0.575;
  const pageRight = left ? 0.425 : 0.77;
  for (const line of [0.36, 0.45, 0.54, 0.63]) {
    const lineTop = line - 0.04 * edge;
    if (y >= lineTop && y <= lineTop + 0.035 && x >= pageLeft && x <= pageRight) return INK;
  }
  return WHITE;
}

const ICONS = {
  cookbook: { background: [234, 88, 12], paint: openBook },
};

function render(size, { background, paint }) {
  const rowLength = 1 + size * 3; // filter byte + RGB
  const raw = Buffer.alloc(rowLength * size);
  const n = SUPERSAMPLING;
  for (let py = 0; py < size; py++) {
    raw[py * rowLength] = 0; // filter: none
    for (let px = 0; px < size; px++) {
      const sum = [0, 0, 0];
      for (let sy = 0; sy < n; sy++) {
        for (let sx = 0; sx < n; sx++) {
          const color = paint((px + (sx + 0.5) / n) / size, (py + (sy + 0.5) / n) / size) ?? background;
          for (let c = 0; c < 3; c++) sum[c] += color[c];
        }
      }
      for (let c = 0; c < 3; c++) raw[py * rowLength + 1 + px * 3 + c] = Math.round(sum[c] / (n * n));
    }
  }
  return encodePng(size, raw);
}

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});

function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeAndData = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([length, typeAndData, crc]);
}

function encodePng(size, raw) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header[8] = 8; // bit depth
  header[9] = 2; // colour type: RGB (opaque)
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

for (const [app, icon] of Object.entries(ICONS)) {
  const dir = new URL('../../public/icons/', import.meta.url);
  mkdirSync(dir, { recursive: true });
  for (const size of SIZES) {
    writeFileSync(new URL(`icon-${size}.png`, dir), render(size, icon));
  }
  console.log(`${app}: ${SIZES.map((s) => `icon-${s}.png`).join(', ')}`);
}
