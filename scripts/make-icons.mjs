/**
 * Generates the brand app icons as PNG files without any image dependency.
 * Draws the navy rounded tile, gold bolt and electric-blue spark from the SVG logo.
 */
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";

const NAVY = [15, 34, 68];
const GOLD = [242, 183, 5];
const ELECTRIC = [59, 143, 255];

const BOLT = [
  [60, 12],
  [27, 58],
  [46, 58],
  [38, 88],
  [73, 40],
  [53, 40],
  [64, 12],
];

function crc32(buffer) {
  let table = crc32.table;
  if (!table) {
    table = crc32.table = new Int32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[n] = c;
    }
  }
  let crc = -1;
  for (let i = 0; i < buffer.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buffer[i]) & 0xff];
  return (crc ^ -1) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const typeAndData = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(typeAndData));
  return Buffer.concat([length, typeAndData, crc]);
}

function encodePng(width, height, rgba) {
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", ihdr),
    chunk("IDAT", zlib.deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function inPolygon(x, y, points) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [xi, yi] = points[i];
    const [xj, yj] = points[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function drawIcon(size, { maskable = false } = {}) {
  const rgba = Buffer.alloc(size * size * 4, 0);
  const padding = maskable ? size * 0.12 : 0;
  const inner = size - padding * 2;
  const radius = inner * 0.24;
  const scale = inner / 100;
  const sparkR = inner * 0.07;

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (y * size + x) * 4;
      const lx = (x - padding) / inner;
      const ly = (y - padding) / inner;

      // Rounded square tile.
      const px = x - padding;
      const py = y - padding;
      let inTile = false;
      if (px >= 0 && py >= 0 && px <= inner && py <= inner) {
        const cx = Math.min(Math.max(px, radius), inner - radius);
        const cy = Math.min(Math.max(py, radius), inner - radius);
        inTile = (px - cx) ** 2 + (py - cy) ** 2 <= radius ** 2 + 1;
      }

      if (!inTile) continue;

      rgba[idx] = NAVY[0];
      rgba[idx + 1] = NAVY[1];
      rgba[idx + 2] = NAVY[2];
      rgba[idx + 3] = 255;

      if (inPolygon(lx * 100, ly * 100, BOLT)) {
        rgba[idx] = GOLD[0];
        rgba[idx + 1] = GOLD[1];
        rgba[idx + 2] = GOLD[2];
      }

      // Spark dot at the bolt shoulder.
      const sx = padding + 0.76 * inner;
      const sy = padding + 0.24 * inner;
      if ((x - sx) ** 2 + (y - sy) ** 2 <= sparkR ** 2) {
        rgba[idx] = ELECTRIC[0];
        rgba[idx + 1] = ELECTRIC[1];
        rgba[idx + 2] = ELECTRIC[2];
      }
    }
  }
  return encodePng(size, size, rgba);
}

const outDir = path.join(process.cwd(), "public", "icons");
fs.mkdirSync(outDir, { recursive: true });

const outputs = [
  ["icon-512.png", drawIcon(512)],
  ["icon-192.png", drawIcon(192)],
  ["apple-touch-icon.png", drawIcon(180)],
  ["favicon-32.png", drawIcon(32)],
  ["icon-maskable-512.png", drawIcon(512, { maskable: true })],
];

for (const [name, buffer] of outputs) {
  fs.writeFileSync(path.join(outDir, name), buffer);
  console.log(`wrote public/icons/${name} (${buffer.length} bytes)`);
}
