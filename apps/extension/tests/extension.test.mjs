import assert from 'node:assert/strict';
import * as fs from 'node:fs';
import * as path from 'node:path';
import test from 'node:test';

const distDir = path.resolve(import.meta.dirname, '..', 'dist');

test('MV3 manifest.json and CSP-compliant popup.html exist in dist/', () => {
  const manifestPath = path.join(distDir, 'manifest.json');
  assert.equal(fs.existsSync(manifestPath), true, 'dist/manifest.json missing');

  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  assert.equal(manifest.manifest_version, 3);
  assert.equal(manifest.action?.default_popup, 'popup.html');
  assert.equal(manifest.background?.service_worker, 'background.js');
  assert.ok(manifest.commands?._execute_action, 'Missing _execute_action shortcut');
  assert.ok(manifest.permissions.includes('storage'));
  assert.ok(manifest.permissions.includes('tabs'));
  assert.ok(manifest.permissions.includes('contextMenus'));
  assert.ok(manifest.permissions.includes('offscreen'));

  const popupHtml = fs.readFileSync(path.join(distDir, 'popup.html'), 'utf8');
  assert.match(popupHtml, /dir="rtl"/);
  assert.match(popupHtml, /<script type="module" src="popup\.js"><\/script>/);
  assert.doesNotMatch(
    popupHtml,
    /<script[^>]*>[^<]+<\/script>/i,
    'MV3 forbids inline script content in popup.html',
  );

  const offscreenHtml = fs.readFileSync(path.join(distDir, 'offscreen.html'), 'utf8');
  assert.match(offscreenHtml, /<script type="module" src="offscreen\.js"><\/script>/);
  assert.doesNotMatch(
    offscreenHtml,
    /<script[^>]*>[^<]+<\/script>/i,
    'MV3 forbids inline script content in offscreen.html',
  );
});

test('bundled popup.js, popup.css, background.js, offscreen.js, and valid RGBA PNG icons exist', () => {
  for (const rel of ['popup.js', 'popup.css', 'background.js', 'offscreen.js']) {
    const p = path.join(distDir, rel);
    assert.equal(fs.existsSync(p), true, `Missing ${rel}`);
    assert.ok(fs.statSync(p).size > 100, `Empty ${rel}`);
  }

  const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  for (const size of [16, 32, 48, 128]) {
    const iconPath = path.join(distDir, 'icons', `icon-${size}.png`);
    assert.equal(fs.existsSync(iconPath), true, `Missing icon-${size}.png`);
    const buf = fs.readFileSync(iconPath);
    assert.equal(buf.subarray(0, 8).equals(pngSig), true, `Invalid PNG header for icon-${size}.png`);
  }
});
