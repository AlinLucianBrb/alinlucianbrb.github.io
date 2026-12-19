/* The Warlock and his forms: Corruption and Soul drain; Occult (Hex aura, Doom); Summoner (imps, Greater Demon);
   Infernalist (Hellfire, burning ground, contagion, Infernal). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { step, createWorld } from '../js/engine/world.js';
import { apply } from '../js/engine/commands.js';
import { BEHAVIORS } from '../js/engine/behaviors.js';
import { updateProjectiles } from '../js/engine/projectiles.js';
import { updateZones } from '../js/engine/zones.js';
import { levelMods } from '../js/engine/levels.js';
import { ULTIMATES } from '../js/engine/ultimates.js';
import { damageTaken, tickEffects, EFFECTS } from '../js/engine/effects.js';
import { inflict } from '../js/engine/combat.js';
import { DRAIN, drainMult, DOOM, IMP, DEMON, HELLFIRE, INFERNAL } from '../js/engine/kits/warlock.js';
import { HEROES, RELICS, T } from '../js/content/data.js';
import { exportLog, replay } from '../js/engine/replay.js';
import { hashWorld } from '../js/engine/hash.js';
import { richWorld, place, enemyAt, dealt } from './helpers.mjs';
import { pathPos } from '../js/engine/enemies.js';

const FORMS = ['occult', 'summoner', 'infernalist'];
function setup(lineup = ['warlock', 'warrior'], seed = 5) {
  const w = richWorld({ seed, lineup });
  const free = []; for (let cx = 3; cx < 13; cx++) for (let cy = 1; cy < 6; cy++) if (!w.pathSet.has(cx + ',' + cy)) free.push([cx, cy]);
  const h = place(w, 'warlock', ...free[0]);
  h.level = 15; h.lvlMods = levelMods(15); w.statsFor(h);
  return { w, h, free };
}
const evolveTo = (w, h, form) => assert.ok(apply(w, { type: 'evolve', id: h.id, choice: FORMS.indexOf(form) }).ok);
const tick = (w, h, n = 1) => { for (let i = 0; i < n; i++) { BEHAVIORS[h.def.kind].update(w, h, 1 / 60); updateProjectiles(w, 1 / 60); updateZones(w, 1 / 60); } };
const full = h => { h.energy = h.s.energyMax; };

test('the Warlock: a shadow caster with intellect whose bolts Corrupt (50%); three forms; his relics', () => {
  const d = HEROES.find(h => h.id === 'warlock');
  assert.equal(d.damageType, 'shadow'); assert.equal(d.attribute, 'intellect'); assert.equal(d.stats.corruptionChance, 0.5);
  assert.deepEqual(d.evolutions[0].choices.map(c => c.id), FORMS);
  for (const c of [d, ...d.evolutions[0].choices]) assert.ok(ULTIMATES[c.ultimate], c.ultimate);
  for (const n of ['Dark pact', 'Blasphemy']) assert.deepEqual(RELICS.find(r => r.name === n).lineup, ['warlock'], 'shadow relics only for the shadow hero');
});

test('his bolts Corrupt; Soul drain drains every enemy in range for 2.5 seconds; the first death gives nearby heroes energy, once', () => {
  const { w, h, free } = setup(['warlock', 'warrior']);
  const e = enemyAt(w, h.x + 40, h.y, 10);
  h.mods.push({ stat: 'corruptionChance', type: 'flat', value: 0.5, scope: ['all'], source: 'test', ri: -2 }); w.statsFor(h);
  tick(w, h, 120);
  assert.ok(e.fx && e.fx.corruption && e.fx.corruption.stacks.length > 0, 'corrupted');
  /* Soul drain */
  w.enemies.length = 0; w.projs.length = 0;
  const ally = place(w, 'warrior', ...free.find(([x, y]) => Math.hypot((x + 0.5) * T - h.x, (y + 0.5) * T - h.y) < DRAIN.radius && (x + 0.5) * T !== h.x));
  const big = enemyAt(w, h.x + 30, h.y, 10, 1e6), other = enemyAt(w, h.x - 30, h.y, 12, 1e6), far = enemyAt(w, h.x + h.s.range + 50, h.y, 5, 1e6);
  full(h); h.cd = 0; tick(w, h, 1);
  const z = w.zones.find(q => q.type === 'drain');
  assert.ok(z); assert.equal(z.on.length, 2, 'both in range');
  w.projs.length = 0; const b0 = dealt(big), o0 = dealt(other);
  for (let i = 0; i < 30; i++) updateZones(w, 1 / 60);
  assert.ok(dealt(big) > b0 && dealt(other) > o0, 'every one in range is drained'); assert.equal(dealt(far), 0, 'not beyond his range');
  /* drained enemies that die give energy once */
  const s1 = enemyAt(w, h.x + 30, h.y, 20, 1), s2 = enemyAt(w, h.x + 30, h.y, 21, 1), before = ally.energy;
  for (let i = 0; i < 60; i++) updateZones(w, 1 / 60);
  assert.ok(s1.dead && s2.dead); assert.equal(ally.energy, Math.min(ally.s.energyMax, before + DRAIN.energy));
  for (let i = 0; i < 61; i++) updateZones(w, 1 / 60);
  assert.ok(!w.zones.includes(z), 'over after 2.5 seconds');
});

test('Soul drain drains 10% more for every Corruption stack on an enemy', () => {
  const run = stacks => {
    const { w, h } = setup(['warlock']);
    w.enemies.length = 0;
    const e = enemyAt(w, h.x + 30, h.y, 10, 1e6);
    if (stacks) e.fx = { corruption: { stacks: Array.from({ length: stacks }, () => ({ t: 99, dps: 0, src: h })) } };
    w.zones.push({ type: 'drain', owner: h, x: h.x, y: h.y, t: 1, on: [] });
    const hp = e.hp; updateZones(w, 1 / 60); return { lost: hp - e.hp, e };
  };
  const none = run(0), five = run(5);
  assert.equal(drainMult(none.e), 1); assert.ok(Math.abs(drainMult(five.e) - 1.5) < 1e-12);
  assert.ok(none.lost > 0);
  assert.ok(Math.abs(five.lost / none.lost - 1.5) < 0.02, 'five stacks: x1.5 (' + (five.lost / none.lost) + ')');
});

test('Occult: no attack; the aura Hexes everything inside (+25% damage taken, slower); Doom puts a living bomb on the toughest (+50%) that goes off when it dies', () => {
  const { w, h } = setup(['warlock']);
  evolveTo(w, h, 'occult');
  const a = enemyAt(w, h.x + 20, h.y, 10), out = enemyAt(w, h.x + h.s.range + 40, h.y, 5);
  tick(w, h, 40);
  assert.ok(a.fx && a.fx.hex, 'hexed'); assert.ok(!out.fx || !out.fx.hex);
  assert.ok(Math.abs(damageTaken(a) - (1 + EFFECTS.hex.taken)) < 1e-9);
  assert.equal(w.projs.length, 0);
  /* Doom */
  let touched = 0; w.ev.on('auraTouch', () => touched++);
  const weak = enemyAt(w, h.x + 25, h.y, 9, 5);
  full(h); h.cd = 0; tick(w, h, 1);
  assert.equal(touched, 1, 'the screen is told of a pulse that curses');
  assert.ok(a.fx.doom, 'the toughest carries the bomb'); assert.ok(!weak.fx || !weak.fx.doom, 'only one');
  weak.dead = true; w.enemies.splice(w.enemies.indexOf(weak), 1);
  tick(w, h, 60 * 12); assert.ok(a.fx.doom, 'it stays until it dies');
  full(h); tick(w, h, 40); assert.equal(h.energy, h.s.energyMax, 'everyone inside has one: the full bar waits'); assert.ok(Math.abs(damageTaken(a) - (1.5 + EFFECTS.hex.taken)) < 1e-9);
  const neighbour = enemyAt(w, a.x + 10, a.y, 9), nb = dealt(neighbour);
  let boom = null; w.ev.on('explode', ({ zone }) => { boom = zone; });
  w.hit(h, a, a.hp + 10);
  assert.ok(a.dead);
  assert.ok(dealt(neighbour) - nb >= a.max * DOOM.share * 0.5, 'the explosion hit its neighbour');
  assert.ok(boom && boom.type === 'doom' && boom.r === DOOM.blast, 'shown over its reach');
});

test('Summoner: each cast summons an imp (up to 3, 10 s); imps shoot bolts with the minion stats; a demon climbs out of the ground for 8 s', () => {
  const { w, h } = setup(['warlock']);
  evolveTo(w, h, 'summoner');
  const e = enemyAt(w, h.x + 60, h.y, 10);
  for (let i = 0; i < 4; i++) { h.cd = 0; tick(w, h, 1); }
  assert.equal(h.imps.length, IMP.max, 'never more than 3');
  let shot = null; for (let i = 0; i < 25; i++) { tick(w, h, 1); shot ||= w.projs.find(p => p.look === 'imp'); }
  assert.ok(shot && shot.stats && typeof shot.crit === 'boolean', 'a real bolt, critical or not from the start');
  tick(w, h, 95);
  assert.ok(dealt(e) > 0, 'the imps hit it'); assert.ok(h.dealt > 0, 'credited to the Warlock');
  tick(w, h, 60 * (IMP.life + 1));
  assert.ok(h.imps.length <= IMP.max);
  /* minion damage makes imps hit harder */
  const one = (minion) => {
    const r = setup(['warlock'], 3); evolveTo(r.w, r.h, 'summoner');
    if (minion) r.h.mods.push({ stat: 'minionDamage', type: 'inc', value: 1, scope: ['all'], source: 'test', ri: -2 });
    r.w.statsFor(r.h); r.h.mods.push({ stat: 'corruptionChance', type: 'flat', value: -1, scope: ['all'], source: 't', ri: -2 }); r.w.statsFor(r.h);
    const x = enemyAt(r.w, r.h.x + 60, r.h.y, 10); r.h.cd = 0; tick(r.w, r.h, 90); return dealt(x);
  };
  assert.ok(one(true) > one(false) * 1.5, 'minion damage applies to imps');
  /* Demon gate */
  w.enemies.length = 0;
  const f = enemyAt(w, h.x + 50, h.y, 10);
  full(h); h.cd = 0; tick(w, h, 1);
  assert.ok(h.demon && h.demon.t > DEMON.seconds - 0.1);
  const at = [h.demon.x, h.demon.y]; tick(w, h, 30); assert.deepEqual([h.demon.x, h.demon.y], at, 'still climbing out'); assert.equal(h.demon.t, DEMON.seconds);
  h.mods.push({ stat: 'energyPerAttack', type: 'more', value: -1, scope: ['all'], source: 'test', ri: -2 }); w.statsFor(h);   /* no second ultimate */
  tick(w, h, 120); assert.ok(dealt(f) > 0);
  tick(w, h, 60 * DEMON.seconds); assert.equal(h.demon, null, 'gone after 8 s');
});

test('Infernalist: Hellfire bursts and leaves burning ground; burns jump on death; Infernal drops a meteor that knocks back', () => {
  const { w, h } = setup(['warlock']);
  evolveTo(w, h, 'infernalist');
  /* next to the path, with an enemy standing on it within range (Hellfire aims along the path) */
  for (const [x, y] of w.path.slice(4)) { if (apply(w, { type: 'move', id: h.id, cx: x, cy: y + 1 }).ok || apply(w, { type: 'move', id: h.id, cx: x, cy: y - 1 }).ok) break; }
  const p = { x: 0, y: 0 }; let pd = 0;
  for (; pd < (w.path.length - 1) * T; pd += 4) { pathPos(w.path, pd / T, p); if (Math.hypot(p.x - h.x, p.y - h.y) < h.s.range * 0.8) break; }
  const e = enemyAt(w, p.x, p.y, pd);
  h.cd = 0; tick(w, h, 1);
  assert.ok(w.projs.some(p => p.type === 'lob'));
  tick(w, h, 60);
  const ground = w.zones.find(z => z.type === 'pulse' && z.look === 'hellfire');
  assert.ok(ground, 'burning ground'); assert.ok(dealt(e) > 0); assert.ok(e.fx && e.fx.burn, 'always burns');
  /* contagion */
  const a = enemyAt(w, 300, 300, 5, 10), b = enemyAt(w, 320, 300, 6);
  inflict(w, h, a, 'burn', 50);
  w.hit(h, a, 100);
  assert.ok(a.dead); assert.ok(b.fx && b.fx.burn, 'the burn jumped');
  /* a Fire Mage's burn does not jump */
  const m = { def: { damageType: 'fire' }, s: {} }, c = enemyAt(w, 500, 500, 5, 10), d = enemyAt(w, 510, 500, 6);
  inflict(w, m, c, 'burn', 50); w.hit(m, c, 100); assert.ok(!d.fx || !d.fx.burn);
  /* Infernal */
  w.enemies.length = 0; w.zones.length = 0; w.projs.length = 0;
  const g1 = enemyAt(w, h.x + 50, h.y, 10), g2 = enemyAt(w, h.x + 60, h.y, 11), lone = enemyAt(w, h.x - 80, h.y, 30);
  full(h); h.cd = 0; tick(w, h, 1);
  const met = w.zones.find(z => z.type === 'meteor');
  assert.ok(met && Math.abs(met.x - g1.x) < 1e-9 || Math.abs(met.x - g2.x) < 1e-9, 'on the group');
  w.wave = 2; const d1 = g1.d;
  for (let i = 0; i < 60; i++) updateZones(w, 1 / 60);
  assert.ok(!w.zones.some(z => z.look === 'golem'), 'no golem any more');
  assert.ok(dealt(g1) > 0 && dealt(g2) > 0); assert.ok(g1.d < d1, 'knocked back');
});

test('a match with each Warlock form replays exactly, and every form uses its ultimate', () => {
  for (const form of FORMS) {
    const w = createWorld({ seed: 7, stage: 2, lineup: ['warlock'] });
    for (const [x, y] of w.path.slice(4)) { if (apply(w, { type: 'place', hero: 'warlock', cx: x, cy: y + 1 }).ok || apply(w, { type: 'place', hero: 'warlock', cx: x, cy: y - 1 }).ok) break; }
    apply(w, { type: 'auto', on: true }); apply(w, { type: 'wave' });
    const h = w.heroes[0];
    while (w.phase !== 'over' && (h.level < 15 || w.gold < 500)) step(w);
    if (w.phase !== 'over') assert.ok(apply(w, { type: 'evolve', id: h.id, choice: FORMS.indexOf(form) }).ok);
    for (let i = 0; i < 60 * 90 && w.phase !== 'over'; i++) step(w);
    assert.ok(h.ults > 0 || w.phase === 'over', form + ' used its ultimate');
    assert.equal(hashWorld(replay(exportLog(w))), hashWorld(w), form);
  }
});

test('the Greater Demon raises his arm before a cleave, rakes as it lands, follows through, then breathes or walks', async () => {
  const { demonPose, DEMON_CLAW } = await import('../js/game/kit-art.js');
  const d = { x: 0, y: 0, t: 8, cd: 1, cleave: 0 }, at = (t, o = {}) => { Object.assign(d, { t }, o); return demonPose(d).join(); };
  assert.match(at(8), /^idle/);
  assert.equal(at(7.2, { cd: DEMON_CLAW.wind / 2 }), 'claw,0');
  assert.equal(at(7, { cd: 1, cleave: 0.2 }), 'claw,1', 'on the hit');
  assert.equal(at(7 - DEMON_CLAW.rake - 0.05, { cleave: 0.1 }), 'claw,2');
  assert.match(at(7 - DEMON_CLAW.rake - DEMON_CLAW.hold - 0.05, { cleave: 0 }), /^idle/);
  assert.match(at(6, { x: 5 }), /^walk/);
});

test('an imp draws its arm in before a shot, lunges as it fires, is knocked back, then beats its wings', async () => {
  const { impPose } = await import('../js/game/kit-art.js'), at = o => impPose({ ox: -30, cd: 1, shot: 0, ...o }, 7);
  assert.deepEqual([at({ cd: 0.2 }), at({ cd: 0.05 })].map(p => p.slice(0, 2).join()), ['cast,0', 'cast,1']);
  assert.ok(at({ shot: 0.25 })[2] > 0 && at({ shot: 0.09 })[2] < 0);
  for (let tick = 0; tick < 60; tick++) { const [n, f] = impPose({ ox: -30, cd: -1, shot: 0 }, tick); assert.ok(n === 'fly' && f >= 0 && f < 6); }
});
