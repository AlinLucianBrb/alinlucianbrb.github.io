/* The floor as our camera sees it (js/game/fx/floor.js), one crit roll for everything an attack hits (combat.js oneAttack), and
   the bigger look of a critical hit (fx/afterglow.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Rng, P, createFx, createFrame } from '../js/vendor/pixelfx/core/index.js';
import { FLOOR, FloorParticles, FloorBits } from '../js/game/fx/floor.js';
import { afterglow } from '../js/game/fx/afterglow.js';
import { MODS } from '../js/game/pixelfx.js';
import { oneAttack, critMult } from '../js/engine/combat.js';
import { richWorld } from './helpers.mjs';

test('debris lands all over a patch of floor, in front of and behind the middle, not on one line', () => {
  const bits = new FloorBits({ ground: () => 0 });
  for (let i = 0; i < 20; i++) bits.add({ x: i, y: -30, vx: 0, vy: -20, life: 5 });
  for (let i = 0; i < 200; i++) bits.update(1 / 60);
  const ys = new Set(bits.list.map(b => Math.round(b.y)));
  assert.equal(bits.count, 20);
  assert.ok(ys.size >= 4, 'several depths: ' + [...ys]);
  assert.ok(Math.min(...ys) < 0 && Math.max(...ys) > 8, 'behind and in front');
});
test('what starts under a far lane\'s floor takes a nearer one, so nothing falls for ever', () => {
  const ps = new FloorParticles({ rng: new Rng(1), ground: () => 0 });
  for (let i = 0; i < 30; i++) ps.spawn(P.SPARK, 0, 0, 0, 40, 3);
  for (let i = 0; i < 120; i++) ps.update(1 / 60);
  assert.ok(ps.list.length && ps.list.every(q => q.y < 20), 'all still on the floor');
});
test('marks on the floor are as tall as wide: the demon\'s circle', () => {
  assert.equal(FLOOR, 1);
  const m = MODS['game/summon'], [w, h] = m.meta.size, [x, y] = m.meta.origin, fx = createFx(m, { x, y, part: 'back' }), f = createFrame(w, h);
  for (let i = 0; i < 18; i++) fx.update(1 / 30);
  fx.draw(f, 'back');
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let i = 0; i < w * h; i++) if (f.color[i] >>> 24 > 200) { const px = i % w, py = Math.floor(i / w); x0 = Math.min(x0, px); x1 = Math.max(x1, px); y0 = Math.min(y0, py); y1 = Math.max(y1, py); }
  assert.ok(Math.abs((x1 - x0) - (y1 - y0)) < 6, `${x1 - x0} wide, ${y1 - y0} tall`);
});
test('everything one attack hits shares one crit roll, and the picture is told', () => {
  const w = richWorld({ seed: 3, lineup: ['mage', 'warrior'] }), hero = { s: { critChance: 0.5, critDamage: 2, damage: 10 }, def: {} }, e = { fx: {} };
  let crits = 0;
  for (let n = 0; n < 60; n++) oneAttack(w, hero, crit => { crits += crit; for (let i = 0; i < 6; i++) assert.equal(critMult(w, hero, e) > 1, crit); });
  assert.ok(crits > 10 && crits < 50, crits + ' of 60');
});
test('only: plain hits keep their picture, a critical one gets the light, flare and sparks', () => {
  let drawn = 0; const mod = { meta: { name: 'x', size: [80, 80], origin: [40, 60], duration: 0.2, options: {} }, create: () => ({ update() {}, draw() { drawn++; } }) }, glow = afterglow(mod, { at: 0, pal: ['#100', '#300', '#600', '#900', '#c00', '#f60', '#fff'], only: true });
  const lit = crit => { const fx = createFx(glow, { x: 40, y: 60, crit }), f = createFrame(80, 80); for (let i = 0; i < 4; i++) fx.update(1 / 30); fx.draw(f, 'front'); return f.color.some(c => c >>> 24 > 0); };
  assert.equal(lit(false), false); assert.equal(lit(true), true); assert.equal(drawn, 2);
});
