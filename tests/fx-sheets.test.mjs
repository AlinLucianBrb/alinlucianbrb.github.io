/* The Pixel Lab effect sheets (render.js FX): the ones that would pop in whole on frame 1 open out from their middle
   first (Disney's timing, EFFECTS-SPEC.md), with their pixels kept one size. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FX, GROW, growWindow } from '../js/game/render.js';

test('the impacts that pop in whole open out from their middle first', () => {
  for (const n of ['fx_impact_arcane', 'fx_impact_holy', 'fx_impact_nature', 'fx_impact_shadow', 'fx_impact_lightning']) assert.ok(FX[n].grow, n);
  for (const n of ['fx_impact_physical', 'fx_crit', 'fx_swing', 'fx_slash2']) assert.ok(!FX[n].grow, n + ' already builds up');
  assert.ok(GROW > 0 && GROW < 0.1, 'quick');
  const F = FX.fx_impact_holy, [sx, sy, w, h] = growWindow(F, 0);
  assert.ok(w < F.w / 2 && h < F.h / 2, 'small at first');
  assert.ok(sx <= F.ax && sx + w >= F.ax && sy <= F.ay && sy + h >= F.ay, 'round its middle');
  assert.deepEqual(growWindow(F, 1), [0, 0, F.w, F.h], 'then whole');
  assert.ok([sx, sy, w, h].every(Number.isInteger), 'whole art pixels');
});
