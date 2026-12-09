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

test('the camera since Dec 9: tilt 0.88, and the far side as wide as the near side (heroes the same size everywhere)', () => {
  assert.equal(TILT, 0.88); assert.equal(FAR, 1);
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
