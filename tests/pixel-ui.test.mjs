/* js/core/pixel-ui.js: whole pixels on the screens outside a match ("whole steps", Dec 11). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { uiPixel, applyUiPixel, coverStep, pickStep, shareSteps, smallOf, smallSrc, BACKDROPS, COVER_OVER } from '../js/core/pixel-ui.js';

test('the frames\' pixel is a whole number of device pixels, from the window size', () => {
  assert.equal(uiPixel(1280, 720, 1), 1);
  assert.equal(uiPixel(1920, 1080, 1), 1, 'whole, not 1.5');
  assert.equal(uiPixel(2560, 1440, 1), 2);
  assert.equal(uiPixel(1280, 720, 2), 2, 'a 2x screen');
  assert.equal(uiPixel(800, 600, 1), 1, 'never below one');
});

test('a picture is drawn at the whole step nearest the size the layout asks for', () => {
  const icon = pickStep(24, 24, 58, 58);   /* a menu icon asked for at 2.4x */
  assert.deepEqual([icon.d, icon.n, icon.w], [1, 2, 48]);
  const hero = pickStep(128, 128, 518, 518);
  assert.equal(hero.n, 4);
  const tiny = pickStep(24, 24, 18, 18);   /* asked smaller, no small copy: its own size */
  assert.deepEqual([tiny.d, tiny.n, tiny.w], [1, 1, 24]);
  const thumb = pickStep(128, 128, 20, 20, 'width', 1, [2, 4, 8]);   /* a portrait thumbnail: a smaller copy */
  assert.deepEqual([thumb.d, thumb.n, thumb.w], [8, 1, 16]);
  const big = pickStep(128, 128, 240, 240, 'width', 1, [2, 4, 8]);   /* a big portrait: never a small copy blown up */
  assert.deepEqual([big.d, big.n], [1, 2]);
  const item = pickStep(64, 64, 40, 40, 'width', 1, [2, 4]);
  assert.deepEqual([item.d, item.n, item.w], [2, 1, 32]);
  const sharp = pickStep(24, 24, 30, 30, 'width', 1.25);   /* a 125% screen: whole device pixels, not CSS px */
  assert.equal(sharp.w * 1.25 % 24, 0);
  const cover = pickStep(640, 320, 48, 58, 'cover', 1, [2, 4]);
  assert.ok(cover.w >= 48 * 0.8 && cover.h >= 58 * 0.8, 'covers its box, or nearly');
});

test('the window-filling paintings cover the window in whole steps', () => {
  assert.equal(coverStep(458, 256, 1280, 720), 3, 'the menu valley at 1280x720: x3 covers with little cut off');
  assert.equal(coverStep(458, 256, 1920, 1080), 5);
  assert.equal(coverStep(1600, 900, 1920, 1080), 1, 'x2 would cut off too much: x1 with a margin');
  for (const [w, h] of Object.values(BACKDROPS)) for (const [W, H] of [[1280, 720], [1920, 1080], [2560, 1440], [1366, 768]]) {
    const n = coverStep(w, h, W, H), r = Math.max(W / w, H / h);
    assert.ok(Number.isInteger(n) && n >= 1 && n / r <= COVER_OVER + 1e-9 || n === Math.max(1, Math.round(r)));
  }
  const set = {}, win = { innerWidth: 1920, innerHeight: 1080, devicePixelRatio: 1, document: { documentElement: { style: { setProperty: (k, v) => { set[k] = v; } } } } };
  assert.equal(applyUiPixel(win), 1);
  assert.equal(set['--px'], '1px'); assert.equal(set['--cw-menu'], 458 * 5 + 'px'); assert.equal(set['--ch-menu'], 256 * 5 + 'px');
});

test('the small copies are built for the pictures that have them', () => {
  assert.equal(smallOf('assets/icon_gold.png'), null);
  for (const src of ['assets/portrait_warrior.png', 'assets/level_1.png', 'assets/item_arcane_amulet_0.png']) {
    const s = smallOf(src); assert.ok(s, src);
    for (const d of s.ds) assert.ok(existsSync(smallSrc(s.name, d)), smallSrc(s.name, d) + ' (python3 art/pixellab/build_small.py)');
  }
});

test('a row of pictures shares one step', () => {
  const row = [24, 22, 26, 25].map(n => ({ key: 'menu', r: 60 / n })), rs = shareSteps(row);
  const ns = rs.map(r => Math.round(r));
  assert.ok(ns.every(n => n === ns[0]), 'the same step: ' + ns);
  assert.equal(shareSteps([{ key: 'a', r: 2.4 }, { key: 'b', r: 1 }])[1], 1, 'other rows keep their own');
});
