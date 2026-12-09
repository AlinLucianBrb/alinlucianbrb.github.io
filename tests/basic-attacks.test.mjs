/* Legendary relics for basic attacks (v0.90): Rhythm, Steady aim, Ricochet shot (and Charged strikes, Nov 30). A basic attack is an attack that is not the ultimate (ultimates.js basicAttack); its hits, and
   its projectiles' hits, are marked as the basic attack's until the behavior's charge. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { STAGES, T } from '../js/content/data.js';
import { relicDef } from '../js/content/match-relics.js';
import { createWorld, step, recalc, startWave } from '../js/engine/world.js';
import { apply } from '../js/engine/commands.js';
import { startEffect } from '../js/engine/match-effects.js';
import { giveRelic } from '../js/engine/relics.js';
import { BEHAVIORS } from '../js/engine/behaviors.js';
import { updateProjectiles } from '../js/engine/projectiles.js';
import { hashWorld } from '../js/engine/hash.js';
import { richWorld, place, enemyAt, withTemp } from './helpers.mjs';

const near = (a, b, e = 1e-6) => Math.abs(a - b) < e, dealt = e => e.max - e.hp;
const freeTile = w => { for (let y = 2; y < 6; y++) for (let x = 3; x < 9; x++) if (!w.pathSet.has(x + ',' + y)) return [x, y]; };
/* One hero, a boon (`fx`) and/or a Legendary relic (`relic`), fixed rolls (no crits). */
function setup({ hero = 'warrior', fx = null, relic = null } = {}) {
  const w = richWorld({ stage: 2, matchEffects: true, lineup: [hero] }), h = place(w, hero, ...freeTile(w));
  if (fx) startEffect(w, fx, recalc);
  if (relic) { giveRelic(w, w.players[0], relicDef(relic), 0); recalc(w); }
  w.rng.combat.next = () => 0.99; h.s = { ...h.s, spread: 0 };
  return { w, h, at: (dx = 20, dy = 0, hp = 1e6) => enemyAt(w, h.x + dx, h.y + dy, 0, hp) };
}
const basic = (s, target) => { const k = s.w.attackMult(s.h, target); s.w.afterAttack(s.h); return k; };

test('Rhythm: +6% for each basic attack on the same enemy, up to +60%; a new target starts again', () => {
  const s = setup({ relic: 'Rhythm' }), a = s.at(), b = s.at(30);
  assert.deepEqual([0, 1, 2].map(() => basic(s, a)).map(x => +x.toFixed(2)), [1, 1.06, 1.12]);
  assert.equal(basic(s, b), 1, 'a new target');
  for (let k = 0; k < 20; k++) basic(s, b); assert.ok(near(basic(s, b), 1.6));
});

test('Steady aim: +4% for each wave cleared without moving, up to +40%; moving starts again', () => {
  const s = setup({ relic: 'Steady aim' }), e = s.at();
  assert.equal(basic(s, e), 1);
  for (let k = 0; k < 3; k++) { startWave(s.w); s.w.spawnLeft = 0; s.w.enemies.length = 0; step(s.w); }
  assert.equal(s.h.still, 3); assert.ok(near(basic(s, e), 1.12));
  const [x, y] = [s.h.cx, s.h.cy]; assert.ok(apply(s.w, { type: 'move', id: s.h.id, cx: x + (s.w.pathSet.has((x + 1) + ',' + y) ? -1 : 1), cy: y }).ok);
  assert.equal(basic(s, e), 1, 'moved');
  s.h.still = 30; assert.ok(near(basic(s, e), 1.4), 'up to +40%');
});

test('Ricochet shot: a basic attack\'s hit bounces to the nearest enemy for 40%; the ultimate\'s hits and other hits do not', () => {
  const s = setup({ relic: 'Ricochet shot' }), e = s.at(), o = s.at(60);
  s.w.attack(s.h, e); assert.equal(dealt(o), 0, 'not during a basic attack');
  const k = s.w.attackMult(s.h, e), before = dealt(e); s.w.attack(s.h, e, k); const hit = dealt(e) - before; s.w.afterAttack(s.h);
  assert.ok(near(dealt(o), hit * 0.4, 1e-3), dealt(o) + ' of ' + hit);
  const u = setup({ hero: 'ranger', relic: 'Ricochet shot' }), ue = u.at(), uo = u.at(60);   /* a Ranger: the Warrior's slam would hit both */ u.h.energy = u.h.s.energyMax; const m = u.w.attackMult(u.h, ue); u.w.attack(u.h, ue, m); u.w.afterAttack(u.h);
  assert.equal(dealt(uo), 0, 'the ultimate\'s hit');
});

test('a basic attack\'s projectiles carry it to their hits (a Ranger\'s arrow ricochets when it lands)', () => {
  const s = setup({ hero: 'ranger', relic: 'Ricochet shot' }), e = s.at(60), o = s.at(100);
  s.w.phase = 'wave'; s.h.cd = 0;
  for (let k = 0; k < 60 && !dealt(e); k++) { BEHAVIORS[s.h.def.kind].update(s.w, s.h, 1 / 60); s.w.basicNow = null; updateProjectiles(s.w, 1 / 60); }
  assert.ok(dealt(e) > 0 && dealt(o) > 0, 'the arrow landed and bounced'); assert.ok(near(dealt(o), dealt(e) * 0.4, dealt(e) * 0.01));
});

test('matches with the new boons and relics play out the same every time', () => {
  const play = (fx, relic) => {
      const w = createWorld({ seed: 6, stage: 4, lineup: ['ranger', 'warrior', 'mage'], matchEffects: true });
      for (const id of w.lineup) search: for (const [x, y] of w.path.slice(3)) for (const d of [1, -1]) if (apply(w, { type: 'place', hero: id, cx: x, cy: y + d }).ok) break search;
      if (fx) startEffect(w, fx, recalc); if (relic) { giveRelic(w, w.players[0], relicDef(relic), 0); recalc(w); }
      for (let k = 0; k < 60 * 600 && w.phase !== 'over'; k++) { if (w.phase === 'build') apply(w, { type: 'wave' }); if (w.pick) apply(w, { type: 'choose', index: -1 }); step(w); }
      assert.ok(w.wave >= 5, fx + ' ' + relic + ' wave ' + w.wave);
      return hashWorld(w);
  };
  withTemp(STAGES[3], { hpMult: 0.2, waves: 18 }, () => {
    for (const [fx, relic] of [['hoarder', 'Rhythm'], ['finetaste', 'Steady aim'], [null, 'Ricochet shot'], [null, 'Thick of battle'], [null, 'Charged strikes'], [null, 'Pestilence'], [null, 'Embers'], [null, 'Far sight'], [null, 'Precision']])
      assert.equal(play(fx, relic), play(fx, relic), fx + ' ' + relic);
  });
});
