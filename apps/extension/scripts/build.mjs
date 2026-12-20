import * as fs from 'node:fs';
import * as path from 'node:path';
import * as zlib from 'node:zlib';
import * as esbuild from 'esbuild';

const rootDir = path.resolve(import.meta.dirname, '..');
const distDir = path.join(rootDir, 'dist');
const iconsDir = path.join(distDir, 'icons');
const watchMode = process.argv.includes('--watch');

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

// Pure-Node PNG encoder for crisp anti-aliased Dihn icons (zero native dependencies)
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
    raw[rowStart] = 0; // filter none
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
  const ringHalfWidth = Math.max(1.1, s * 0.036);
  const dotRadius = Math.max(1.5, s * 0.085);

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const px = x + 0.5;
      const py = y + 0.5;
      const idx = (y * s + x) * 4;

      // Signed distance to rounded rect
      const dx = Math.abs(px - half) - (half - cornerR);
      const dy = Math.abs(py - half) - (half - cornerR);
      const outsideDist =
        Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) +
        Math.min(Math.max(dx, dy), 0) -
        cornerR;

      const bgAlpha = clamp01(0.7 - outsideDist);
      if (bgAlpha <= 0) continue;

      // Obsidian background (#121012)
      rgba[idx] = 18;
      rgba[idx + 1] = 16;
      rgba[idx + 2] = 18;
      rgba[idx + 3] = Math.round(bgAlpha * 255);

      // Subtle crimson border glow (#E12D48 at ~45%)
      if (outsideDist > -Math.max(1.5, s * 0.045) && outsideDist < 0.6) {
        const borderAlpha = clamp01(1 - Math.abs(outsideDist + s * 0.015) / Math.max(1.2, s * 0.03));
        blendPixel(rgba, idx, 225, 45, 72, borderAlpha * 0.48 * bgAlpha);
      }

      // Focus ring with open top-right gap (matching public/icon.svg)
      const rx = px - half;
      const ry = py - half;
      const distFromCenter = Math.hypot(rx, ry);
      const angle = Math.atan2(ry, rx); // -PI..PI
      const inGap = angle > -0.75 && angle < -0.15;
      if (!inGap) {
        const ringDist = Math.abs(distFromCenter - ringRadius) - ringHalfWidth;
        const ringAlpha = clamp01(0.75 - ringDist);
        blendPixel(rgba, idx, 225, 45, 72, ringAlpha * bgAlpha);
      }

      // Center focus dot (#E12D48)
      const dotDist = distFromCenter - dotRadius;
      const dotAlpha = clamp01(0.75 - dotDist);
      blendPixel(rgba, idx, 225, 45, 72, dotAlpha * bgAlpha);
    }
  }

  return encodePngRgba(size, rgba);
}

function copyStaticAssets() {
  ensureDir(distDir);
  ensureDir(iconsDir);

  fs.copyFileSync(
    path.join(rootDir, 'public', 'manifest.json'),
    path.join(distDir, 'manifest.json'),
  );
  fs.copyFileSync(
    path.join(rootDir, 'public', 'popup.html'),
    path.join(distDir, 'popup.html'),
  );
  fs.copyFileSync(
    path.join(rootDir, 'public', 'offscreen.html'),
    path.join(distDir, 'offscreen.html'),
  );
  fs.copyFileSync(
    path.join(rootDir, 'src', 'popup', 'popup.css'),
    path.join(distDir, 'popup.css'),
  );

  for (const size of [16, 32, 48, 128]) {
    fs.writeFileSync(
      path.join(iconsDir, `icon-${size}.png`),
      renderDihnIconPng(size),
    );
  }
}

async function run() {
  copyStaticAssets();

  const common = {
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: ['chrome120'],
    sourcemap: false,
    minify: !watchMode,
    define: {
      'process.env.NODE_ENV': JSON.stringify(watchMode ? 'development' : 'production'),
    },
  };

  if (watchMode) {
    const ctxPopup = await esbuild.context({
      ...common,
      entryPoints: [path.join(rootDir, 'src', 'popup', 'index.tsx')],
      outfile: path.join(distDir, 'popup.js'),
    });
    const ctxBg = await esbuild.context({
      ...common,
      entryPoints: [path.join(rootDir, 'src', 'background', 'index.ts')],
      outfile: path.join(distDir, 'background.js'),
    });
    const ctxOffscreen = await esbuild.context({
      ...common,
      entryPoints: [path.join(rootDir, 'src', 'offscreen', 'index.ts')],
      outfile: path.join(distDir, 'offscreen.js'),
    });
    await Promise.all([ctxPopup.watch(), ctxBg.watch(), ctxOffscreen.watch()]);
    console.log('[extension] watching...');
    return;
  }

  await Promise.all([
    esbuild.build({
      ...common,
      entryPoints: [path.join(rootDir, 'src', 'popup', 'index.tsx')],
      outfile: path.join(distDir, 'popup.js'),
    }),
    esbuild.build({
      ...common,
      entryPoints: [path.join(rootDir, 'src', 'background', 'index.ts')],
      outfile: path.join(distDir, 'background.js'),
    }),
    esbuild.build({
      ...common,
      entryPoints: [path.join(rootDir, 'src', 'offscreen', 'index.ts')],
      outfile: path.join(distDir, 'offscreen.js'),
    }),
  ]);
  console.log('[extension] built dist/ successfully.');
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
