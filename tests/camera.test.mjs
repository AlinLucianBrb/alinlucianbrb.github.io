/* The perspective camera (js/game/camera.js): zooming and moving never change the angle the board is seen from. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCamera, fitCamera, zoomAt, panBy, clampCamera, toWorld, toScreen, project, scaleAt, TILT, FAR } from '../js/game/camera.js';
import { T, COLS, ROWS } from '../js/content/data.js';

const fitted = () => { const cam = createCamera(); fitCamera(cam, { x: 0, y: 0, w: 1200, h: 700 }); return cam; };
/* The camera's angle: the far edge's width relative to the near edge's, and how deep the map looks against its width. */
const angle = cam => {
  const [, nearY] = toScreen(cam, COLS * T / 2, ROWS * T), [, farY] = toScreen(cam, COLS * T / 2, 0);
  const near = toScreen(cam, COLS * T, ROWS * T)[0] - toScreen(cam, 0, ROWS * T)[0], far = toScreen(cam, COLS * T, 0)[0] - toScreen(cam, 0, 0)[0];
  return { ratio: far / near, depth: (nearY - farY) / near };
};

test('the camera since Dec 9: no tilt (one pixel size), and the far side as wide as the near side (heroes the same size everywhere)', () => {
  assert.equal(TILT, 1); assert.equal(FAR, 1);
  const a = angle(fitted());
  assert.ok(Math.abs(a.ratio - 1) < 1e-9, 'no perspective'); assert.ok(Math.abs(a.depth - TILT * ROWS / COLS) < 1e-9, 'depth squashed by the tilt');
  assert.equal(scaleAt(0), 1); assert.equal(scaleAt(ROWS * T), 1);
});

test('where on the screen you zoom never changes the angle, and zooming back out returns to the same view', () => {
  const a0 = angle(fitted()), cam0 = fitted();
  for (const [px, py] of [[100, 100], [1100, 650], [600, 50], [300, 600]]) {
    const cam = fitted();
    zoomAt(cam, px, py, 1.6);
    assert.ok(Math.abs(angle(cam).ratio - a0.ratio) < 1e-9 && Math.abs(angle(cam).depth - a0.depth) < 1e-9, 'the same angle (zoom at ' + px + ',' + py + ')');
    zoomAt(cam, px, py, 1 / 1.6);
    assert.ok(Math.hypot(...[0, 1].map(k => toScreen(cam, 100, 100)[k] - toScreen(cam0, 100, 100)[k])) < 1e-6 || cam.ox !== 0, 'back to the same view (unless the camera hit the edge of its travel)');
  }
});

test('the ground under the pointer stays under it while zooming (inside the camera\'s travel)', () => {
  const cam = fitted(), [px, py] = toScreen(cam, 5.5 * T, 4.5 * T), before = toWorld(cam, px, py);
  zoomAt(cam, px, py, 1.4);
  const after = toWorld(cam, px, py);
  assert.ok(Math.hypot(after[0] - before[0], after[1] - before[1]) < 1e-6);
});

test('moving the camera keeps the horizon put too; Fit-style refits re-pin without changing zoom or place', () => {
  const cam = fitted(), a0 = angle(cam), near = toScreen(cam, COLS * T / 2 + cam.ox, ROWS * T + cam.oy)[1];
  panBy(cam, 120, 80); clampCamera(cam);
  assert.ok(Math.abs(angle(cam).depth - a0.depth) < 1e-9, 'the same angle');
  assert.ok(Math.abs(toScreen(cam, COLS * T / 2 + cam.ox, ROWS * T + cam.oy)[1] - near) < 1e-6, 'the picture stays at the same height on screen');
  const z = cam.z, ox = cam.ox, oy = cam.oy;
  fitCamera(cam, { x: 50, y: 0, w: 1300, h: 700 }, true);
  assert.equal(cam.z, z); assert.equal(cam.ox, ox); assert.equal(cam.oy, oy);
  fitCamera(cam, { x: 0, y: 0, w: 1200, h: 700 });
  assert.equal(cam.ox, 0); assert.equal(cam.oy, 0); assert.equal(cam.z, cam.fitZ);
  assert.ok(project(0, 0)[1] < project(0, ROWS * T)[1], 'the far side is higher on screen than the near side');
});

/* One pixel size (pixels.js): the zoom goes in whole steps of the board's 1:1 picture, and the picture sits on whole pixels. */
import { ART_PX, scaleOf, zoomOf, snapK, fitSize } from '../js/game/pixels.js';
test("the zoom goes in whole steps, so the board's 1:1 picture is scaled x1, x2, x3 and never between", () => {
  for (const dpr of [1, 1.25, 2]) {
    const cam = createCamera(); cam.dpr = dpr;
    fitCamera(cam, { x: 0, y: 0, w: 1600, h: 900 });
    const whole = () => Math.abs(cam.z * dpr / ART_PX - Math.round(cam.z * dpr / ART_PX)) < 1e-9;
    assert.ok(whole(), 'fitted on a step at dpr ' + dpr);
    const n = scaleOf(cam.z, dpr);
    zoomAt(cam, 800, 450, 1.25); assert.ok(whole() && scaleOf(cam.z, dpr) === n + 1, 'a button zooms in one step');
    zoomAt(cam, 800, 450, 0.8); assert.ok(whole() && scaleOf(cam.z, dpr) === n, 'and back out one');
    for (let i = 0; i < 5; i++) { zoomAt(cam, 700, 400, 1.04); assert.ok(whole(), 'the wheel too'); }
    const q = scaleOf(cam.z, dpr);
    assert.ok(Math.abs(cam.x * dpr / q - Math.round(cam.x * dpr / q)) < 1e-6, 'the picture on a whole pixel');
  }
});
test('art bigger than 1:1 is drawn a whole number of times bigger, never 1.6x', () => {
  assert.equal(snapK(0.5), 0.5); assert.equal(snapK(0.37), 0.5, 'smaller art is drawn 1:1, not shrunk'); assert.equal(snapK(0.8), 1); assert.equal(snapK(1.2), 1);
  assert.equal(fitSize(24, 16), 24); assert.equal(fitSize(46, 32), 48); assert.equal(fitSize(60, 123), 61.5);
  assert.equal(zoomOf(scaleOf(5)), 6);
});
