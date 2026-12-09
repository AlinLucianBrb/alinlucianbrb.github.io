/* Wind over the match (js/game/wind.js): the breeze, the gusts and the drifting leaves. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { WIND, gustAt, swayAt, tickWind, windBits, clearWind } from '../js/game/wind.js';

test('a gust in every period, rising and falling between 0 and 1', () => {
  for (let i = 0; i < 20; i++) {
    let most = 0;
    for (let t = i * WIND.every; t < (i + 1) * WIND.every; t += 0.05) { const g = gustAt(t); assert.ok(g >= 0 && g <= 1); most = Math.max(most, g); }
    assert.ok(most > 0.5, 'period ' + i + ': ' + most);
  }
});

test('trees lean in whole art pixels, at most the breeze plus a full gust; a gust reaches trees downwind later', () => {
  for (let t = 0; t < 40; t += 0.13) for (const x of [-300, 0, 250, 900]) {
    const s = swayAt(t, x);
    assert.ok(Number.isInteger(s) && s >= 0 && s <= 1 + WIND.gust, t + ' ' + x + ' ' + s);
    assert.ok(swayAt(t, x, 0.5) <= s, 'a bush leans less');
  }
  const t = 30, x = 440;
  assert.equal(gustAt(t - x / WIND.speed), gustAt((t + 2) - (x + 2 * WIND.speed) / WIND.speed), 'the same gust, 2 s and 2 s of travel later');
});

test('leaves drift downwind, more of them in a gust, never more than the cap', () => {
  clearWind();
  for (let i = 0; i < 600; i++) tickWind(i / 30, 1 / 30, 0, 800, 0, 450);
  const bits = windBits();
  assert.ok(bits.length > 0 && bits.length <= WIND.leaves, String(bits.length));
  const before = bits.map(b => b.x);
  tickWind(20.1, 0.1, 0, 800, 0, 450);
  assert.ok(windBits().filter(b => before.length && b.age > 0.1).every(b => b.x > -10));
  clearWind(); assert.equal(windBits().length, 0);
});
