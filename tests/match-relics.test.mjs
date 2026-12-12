/* Legendary relics (match relics since v0.81; the Nov 30 set): no rarity, no duplicates, rules for the player's own heroes; what each does. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { STAT_LABELS } from '../js/content/data.js';
import { EFFECT_STATS, GLOBAL_EFFECTS, PROC } from '../js/content/effect-stats.js';
import { MATCH_RELICS, RELIC_PRICE, relicDef } from '../js/content/match-relics.js';
import { createWorld, recalc, step, STEP } from '../js/engine/world.js';
import { apply } from '../js/engine/commands.js';
import { giveRelic } from '../js/engine/relics.js';
import { applyEffect, tickEffects } from '../js/engine/effects.js';
import { critMult, inflict } from '../js/engine/combat.js';
import { crowdHaste } from '../js/engine/procs.js';
import { spawnEnemy } from '../js/engine/enemies.js';
import { richWorld, place, enemyAt, dealt } from './helpers.mjs';

const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
/* A hero with one effect stat on and fixed rolls, on a free tile (the one closest to `to` if given, else the first). */
function setup(stat, v, { hero = 'warrior', lineup = ['warrior', 'ranger', 'mage'], to = null, far = false } = {}) {
  const w = richWorld({ stage: 2, lineup }); w.lives = 20;
  const free = []; for (let y = 0; y < 6; y++) for (let x = 0; x < 14; x++) if (!w.pathSet.has(x + ',' + y)) free.push([x, y]);
  const d = t => (t[0] - w.path[0][0]) ** 2 + (t[1] - w.path[0][1]) ** 2;
  const tile = far ? free.reduce((a, b) => (d(b) > d(a) ? b : a)) : to ? free.reduce((a, b) => (d(b) < d(a) ? b : a)) : free[0];
  const h = place(w, hero, ...tile);
  if (stat) w.mods.push({ stat, type: 'flat', value: v, scope: stat === 'bountyBoard' ? 'global' : ['all'], source: 'test', ri: 0 });
  recalc(w); w.rng.combat.next = () => 0.5;
  return { w, h, free, at: (dx = 20, hp = 1e6, type = 'grunt') => enemyAt(w, h.x + dx, h.y, 0, hp, type) };
}
const hit = (w, h, e, as = null) => { const b = e.hp; w.attack(h, e, 1, 1, as); return b - e.hp; };
const base = (opts, prep = () => {}) => { const s = setup(null, 0, opts), e = s.at(); prep(s, e); return hit(s.w, s.h, e); };

test('27 Legendary relics: each says what it does, has an icon, and gives stats the engine knows', () => {
  assert.equal(MATCH_RELICS.length, 27);
  for (const gone of ['Executioner', 'Ambush', 'Vanguard', 'Rear Guard', 'Hazard Pay', 'Fever', 'Body Count', 'Swarm', 'Alpha', 'Reckless', 'Wildfire']) assert.ok(!MATCH_RELICS.some(r => r.name === gone), gone);
  for (const r of MATCH_RELICS) {
    const text = r.desc(1);
    assert.ok(text.length > 15 && !/undefined|NaN/.test(text), r.name + ': ' + text);
    assert.ok(existsSync(new URL('../assets/' + r.icon + '.png', import.meta.url)), r.name + ' icon ' + r.icon);
    for (const m of r.mods(1)) assert.ok(EFFECT_STATS[m.stat] || GLOBAL_EFFECTS[m.stat] || STAT_LABELS[m.stat], r.name + ' ' + m.stat);
  }
  assert.equal(relicDef('Spreading flames').match, true); assert.ok(relicDef('Keen edge') && !relicDef('Keen edge').match, 'the old ones are still known (gear)');
});

test('the price: 48, then 12 more and 4% more for each one bought, with no cap', () => {
  const w = richWorld(), p = w.players[0];
  const prices = []; for (let i = 0; i < 4; i++) { prices.push(w.relicCost()); apply(w, { type: 'buyRelic' }); apply(w, { type: 'choose', index: 0 }); }
  assert.deepEqual(prices, [48, 62, 78, 94]);
  p.relicsBought = 12; assert.equal(w.relicCost(), Math.round((RELIC_PRICE.first + RELIC_PRICE.more * 12) * 1.04 ** 12));
  p.relicsBought = 50; assert.ok(w.relicCost() > 4000, 'late relics cost thousands');
  assert.ok(apply(w, { type: 'buyRelic' }).ok, 'still for sale');
});

test('Opening Volley: the first hit on each enemy +40%; Cruel Streak: +4% per different ailment on it', () => {
  const s = setup('opening', 0.4), e = s.at(), a = hit(s.w, s.h, e), b = hit(s.w, s.h, e);
  assert.ok(near(a / b, 1.4, 1e-3), 'first ' + a / b);
  const ail = (st, e) => { applyEffect(e, 'burn', { t: 30, dps: 0 }); applyEffect(e, 'poison', { t: 30, dps: 0 }); };
  const c = setup('cruel', 0.04), ce = c.at(); ail(c, ce);
  assert.ok(near(hit(c.w, c.h, ce) / base({}, ail), 1.08, 1e-3));
});

test('Hex Mark: the first hero to hit an enemy marks it (-12% for him), the others deal +12% to it', () => {
  const s = setup('hexMark', 0.12), e = s.at(), first = hit(s.w, s.h, e);
  assert.ok(near(first / base(), 0.88, 1e-3), 'the marker: -12%');
  const o = place(s.w, 'ranger', ...s.free.find(t => !s.w.heroes.some(h => h.cx === t[0] && h.cy === t[1]))), fresh = s.at(30);
  const other = hit(s.w, o, e), own = hit(s.w, o, fresh);
  assert.ok(near(other / own, 1.12 / 0.88, 1e-3), 'the others: +12% on the marked one');
});

test('Permafrost: chilling hits have a chance to freeze; Chain reaction: crits hit another enemy for 25%', () => {
  const frozen = (v, mage = true) => {   /* rolls are fixed at 0.5: a chance of 1 always freezes, 0.15 never here */
    const s = setup('permafrost', v, { hero: mage ? 'mage' : 'warrior' });
    if (mage) { s.h.level = 15; assert.ok(apply(s.w, { type: 'evolve', id: s.h.id, choice: 1 }).ok); s.w.rng.combat.next = () => 0.5; }   /* Cold Mage */
    const e = s.at(); hit(s.w, s.h, e); return { chill: !!e.fx?.chill, freeze: !!e.fx?.freeze };
  };
  assert.deepEqual(frozen(1), { chill: true, freeze: true });
  assert.deepEqual(frozen(0), { chill: true, freeze: false });
  assert.deepEqual(frozen(0.15), { chill: true, freeze: false });
  assert.equal(frozen(1, false).freeze, false, 'a hit that does not chill never freezes');
  assert.ok(relicDef('Permafrost').desc(1).includes('15% chance to freeze'));
  const s = setup('chainHit', 0.25); s.w.mods.push({ stat: 'critChance', type: 'flat', value: 1, scope: ['all'] }); recalc(s.w);
  const e = s.at(), o = s.at(60), p = s.at(100), d = hit(s.w, s.h, e);
  assert.ok(near(dealt(o), d * 0.25, 1e-3)); assert.equal(dealt(p), 0, 'one more, not a chain');
  const n = setup('chainHit', 0.25), ne = n.at(), no = n.at(60); hit(n.w, n.h, ne); assert.equal(dealt(no), 0, 'only crits');
});

test('Precision: +25% crit chance, and each 1% above 100% gives +2% crit damage; Embers: damage over time can crit', () => {
  const s = setup('overload', 2); s.w.mods.push({ stat: 'critChance', type: 'flat', value: 1.5, scope: ['all'] }); recalc(s.w);
  const p = setup(null, 0); p.w.mods.push({ stat: 'critChance', type: 'flat', value: 1.5, scope: ['all'] }); recalc(p.w);
  assert.ok(near(critMult(s.w, s.h, s.at()) - critMult(p.w, p.h, p.at()), (s.h.s.critChance - 1) * 2));
  assert.ok(relicDef('Precision').mods(1).some(m => m.stat === 'critChance' && m.value === 0.25));
  const dot = v => { const x = setup('embers', v); x.w.mods.push({ stat: 'critChance', type: 'flat', value: 1, scope: ['all'] }); recalc(x.w); const e = x.at(); inflict(x.w, x.h, e, 'poison', 100); return e.fx.poison.stacks[0].dps; };
  const crit = setup(null, 0); crit.w.mods.push({ stat: 'critChance', type: 'flat', value: 1, scope: ['all'] }); recalc(crit.w);
  assert.ok(near(dot(1) / dot(0), crit.h.s.critDamage));
});

test('Far sight: hits in the outer third of the range +50%; Thick of battle: 5% faster per enemy in range; Charged strikes: basic attacks fill the bar', () => {
  const opts = { hero: 'ranger', lineup: ['ranger'] };
  const at = (v, part) => { const s = setup('farSight', v, opts); return hit(s.w, s.h, s.at(s.h.s.range * part)); };
  assert.ok(near(at(0.5, 0.9) / at(0, 0.9), 1.5, 1e-3)); assert.ok(near(at(0.5, 0.3) / at(0, 0.3), 1, 1e-3), 'not close by');
  const haste = n => { const r = setup('crowd', 0.05); for (let k = 0; k < n; k++) r.at(10 + k); r.at(r.h.s.range + 30); return crowdHaste(r.w, r.h); };
  assert.ok(near(haste(3), 0.15), '3 enemies in range: 15% faster'); assert.ok(near(haste(14), 0.05 * PROC.crowdMost), 'at most +50%'); assert.equal(haste(0), 0, 'not the one out of range');
  const cd = v => { const r = setup('crowd', v); r.w.phase = 'wave'; r.w.spawnLeft = 5; r.w.spawnT = 99; r.h.cd = 5; r.w.enemies.length = 0; step(r.w); return r.h.cd; };
  assert.ok(near(cd(0), cd(0.05)), 'no enemy, no haste (the step uses crowdHaste)');
  const c = setup('charged', 0.03); c.h.energy = 0; c.w.attackMult(c.h, c.at()); assert.ok(near(c.h.energy, 0.03 * c.h.s.energyMax));
});

test('Pestilence: an enemy that dies passes its damage over time on, and the ones around take twice what was left', () => {
  const s = setup('pestilence', 2), dying = s.at(20, 1), o = s.at(40), far = s.at(400);
  applyEffect(dying, 'poison', { t: 4, dps: 10, src: s.h }); hit(s.w, s.h, dying);
  assert.ok(dying.dead); assert.ok(dealt(o) > 0 && o.fx && o.fx.poison, 'caught it'); assert.ok(!dealt(far), 'not far away');
  const n = setup(null, 0), nd = n.at(20, 1), no = n.at(40); applyEffect(nd, 'poison', { t: 4, dps: 10, src: n.h }); hit(n.w, n.h, nd); assert.equal(dealt(no), 0);
});

test('Afterglow: +50% damage for 4 s after an ultimate; Battery: basic attacks 15% weaker; Encore: every 3rd ultimate keeps the bar full', () => {
  const s = setup('afterglow', 0.5), d0 = s.h.s.damage; s.h.energy = s.h.s.energyMax; s.w.attackMult(s.h, null);
  assert.ok(near(s.h.s.damage / d0, 1.5, 1e-3));
  const b = setup('battery', 0.15); assert.ok(near(b.w.attackMult(b.h, null), 0.85));
  const bw = setup(null, 0), e0 = bw.h.s.energyPerSecond; giveRelic(bw.w, bw.w.players[0], relicDef('Battery'), 0); recalc(bw.w);
  assert.ok(near(bw.h.s.energyPerSecond / e0, 1.4, 1e-3) || bw.h.s.energyPerSecond > e0 * 1.3, 'energy per second: ' + e0 + ' -> ' + bw.h.s.energyPerSecond);
  assert.ok(relicDef('Battery').mods(1).some(m => m.stat === 'energyPerSecond' && m.value === 0.4), 'and energy fills 40% faster');
  const e = setup('encore', 1), left = [];
  for (let k = 0; k < 6; k++) { e.h.energy = e.h.s.energyMax; e.w.attackMult(e.h, null); left.push(e.h.energy > 0); }
  assert.deepEqual(left, [false, false, true, false, false, true]);
});

test('Spreading flames: a burning enemy that dies sets the 2 nearest on fire; Conductor: a fire hit on a shocked enemy explodes; Rot: poison lasts on a corrupted enemy', () => {
  const s = setup('wildfire', 2), dying = s.at(20, 1), a = s.at(40), b = s.at(60), far = s.at(400);
  applyEffect(dying, 'burn', { t: 5, dps: 10, src: s.h }); hit(s.w, s.h, dying);
  assert.ok(dying.dead); assert.ok(a.fx && a.fx.burn && b.fx && b.fx.burn, 'the two nearest burn'); assert.ok(!(far.fx && far.fx.burn), 'not one far away');
  const boom = shocked => { const c = setup('conductor', 0.3), e = c.at(), o = c.at(40); if (shocked) applyEffect(e, 'shock', { t: 5, mag: 0, resDown: 0 }); hit(c.w, c.h, e, 'fire'); return dealt(o); };
  assert.ok(boom(true) > 0 && boom(false) === 0);
  const rot = corrupted => { const r = setup('rot', 1), e = r.at(); applyEffect(e, 'poison', { t: 1, dps: 1, src: r.h }); if (corrupted) applyEffect(e, 'corruption', { t: 30, dps: 0, src: r.h }); tickEffects(r.w, e, 2); return !!(e.fx && e.fx.poison); };
  assert.equal(rot(true), true); assert.equal(rot(false), false);
});

test('Bounty Board: every 10 waves, half the next relic', () => {
  const clear = (v, wave) => { const s = setup('bountyBoard', v); s.w.wave = wave; s.w.phase = 'wave'; s.w.spawnLeft = 0; s.w.enemies.length = 0; const g = s.w.gold; step(s.w); return s.w.gold - g; };
  assert.equal(clear(0.5, 10) - clear(0, 10), Math.round(RELIC_PRICE.first * 0.5)); assert.equal(clear(0.5, 9), clear(0, 9), 'only every 10th wave');
});


test('the gamble (Dec 12): 40% nothing, 20% jackpot, 20% two relics, 20% curse; 0.4 relics on average, never takes one', async () => {
  const { OUTCOMES } = await import('../js/content/shop.js');
  const c = id => (OUTCOMES.find(o => o.id === id) || { chance: 0 }).chance / 100;
  assert.deepEqual(['nothing', 'jackpot', 'two', 'curse'].map(c), [0.4, 0.2, 0.2, 0.2]); assert.ok(near(c('relic') + 2 * c('two'), 0.4)); assert.ok(!OUTCOMES.some(o => o.id === 'lose')); assert.equal(OUTCOMES.reduce((a, o) => a + o.chance, 0), 100);
});
