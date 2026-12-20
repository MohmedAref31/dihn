import * as fs from 'node:fs';
import * as path from 'node:path';
import * as zlib from 'node:zlib';

const publicDir = path.resolve(import.meta.dirname, '..', 'public');
const iconsDir = path.join(publicDir, 'icons');

fs.mkdirSync(iconsDir, { recursive: true });

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePngRgba(size, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = size * 4;
  const raw = Buffer.alloc((stride + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * stride, (y + 1) * stride);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function blendPixel(buf, idx, r, g, b, alpha) {
  if (alpha <= 0) return;
  const a = clamp01(alpha);
  const inv = 1 - a;
  buf[idx] = Math.round(buf[idx] * inv + r * a);
  buf[idx + 1] = Math.round(buf[idx + 1] * inv + g * a);
  buf[idx + 2] = Math.round(buf[idx + 2] * inv + b * a);
  buf[idx + 3] = Math.round(Math.min(255, buf[idx + 3] + 255 * a));
}

function renderDihnIconPng(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const s = size;
  const cornerR = s * 0.25;
  const half = s / 2;
  const ringRadius = s * 0.27;
  const ringHalfWidth = Math.max(1.5, s * 0.036);
  const dotRadius = Math.max(2, s * 0.085);

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const idx = (y * s + x) * 4;

      const dx = Math.abs(px - half) - (half - cornerR);
      const dy = Math.abs(py - half) - (half - cornerR);
      const outsideDist =
        Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) +
        Math.min(Math.max(dx, dy), 0) -
        cornerR;

      const bgAlpha = clamp01(0.7 - outsideDist);
      if (bgAlpha <= 0) continue;

      rgba[idx] = 18;
      rgba[idx + 1] = 16;
      rgba[idx + 2] = 18;
      rgba[idx + 3] = Math.round(bgAlpha * 255);

      if (outsideDist > -Math.max(1.8, s * 0.045) && outsideDist < 0.6) {
        const borderAlpha = clamp01(
          1 - Math.abs(outsideDist + s * 0.015) / Math.max(1.2, s * 0.03),
        );
        blendPixel(rgba, idx, 225, 45, 72, borderAlpha * 0.48 * bgAlpha);
      }

      const rx = px - half;
      const ry = py - half;
      const distFromCenter = Math.hypot(rx, ry);
      const angle = Math.atan2(ry, rx);
      const inGap = angle > -0.75 && angle < -0.15;
      if (!inGap) {
        const ringDist = Math.abs(distFromCenter - ringRadius) - ringHalfWidth;
        const ringAlpha = clamp01(0.75 - ringDist);
        blendPixel(rgba, idx, 225, 45, 72, ringAlpha * bgAlpha);
      }

      const dotDist = distFromCenter - dotRadius;
      const dotAlpha = clamp01(0.75 - dotDist);
      blendPixel(rgba, idx, 225, 45, 72, dotAlpha * bgAlpha);
    }
  }

  return encodePngRgba(size, rgba);
}

// Monochrome white-on-transparent badge for Android notification status bar
function renderBadgePng(size) {
  const rgba = Buffer.alloc(size * size * 4);
  const s = size;
  const half = s / 2;
  const ringRadius = s * 0.34;
  const ringHalfWidth = Math.max(2, s * 0.065);
  const dotRadius = Math.max(3, s * 0.12);

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const idx = (y * s + x) * 4;
      const rx = px - half;
      const ry = py - half;
      const dist = Math.hypot(rx, ry);
      const angle = Math.atan2(ry, rx);
      const inGap = angle > -0.75 && angle < -0.15;

      let alpha = 0;
      if (!inGap) {
        const ringDist = Math.abs(dist - ringRadius) - ringHalfWidth;
        alpha = Math.max(alpha, clamp01(0.75 - ringDist));
      }
      const dotDist = dist - dotRadius;
      alpha = Math.max(alpha, clamp01(0.75 - dotDist));

      if (alpha > 0) {
        rgba[idx] = 255;
        rgba[idx + 1] = 255;
        rgba[idx + 2] = 255;
        rgba[idx + 3] = Math.round(alpha * 255);
      }
    }
  }

  return encodePngRgba(size, rgba);
}

fs.writeFileSync(path.join(iconsDir, 'icon-192.png'), renderDihnIconPng(192));
fs.writeFileSync(path.join(iconsDir, 'icon-512.png'), renderDihnIconPng(512));
fs.writeFileSync(path.join(iconsDir, 'badge-72.png'), renderBadgePng(72));
console.log('[web] generated PWA PNG icons in public/icons/');
