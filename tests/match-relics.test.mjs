/* Match relics (v0.81): the 27 relics offered in a match, no rarity, no duplicates, a steeply rising price; what each does. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { STAT_LABELS } from '../js/content/data.js';
import { EFFECT_STATS, GLOBAL_EFFECTS, PROC } from '../js/content/effect-stats.js';
import { MATCH_RELICS, RELIC_PRICE, relicDef } from '../js/content/match-relics.js';
import { LEGENDARIES } from '../js/content/legendaries.js';
import { createWorld, recalc, step, STEP } from '../js/engine/world.js';
import { apply } from '../js/engine/commands.js';
import { giveRelic } from '../js/engine/relics.js';
import { takeRelic } from '../js/engine/legendaries.js';
import { applyEffect, tickEffects } from '../js/engine/effects.js';
import { closestTo } from '../js/engine/procs.js';
import { BEHAVIORS } from '../js/engine/behaviors.js';
import { IMP } from '../js/engine/kits/warlock.js';
import { levelMods } from '../js/engine/levels.js';
import { spawnEnemy } from '../js/engine/enemies.js';
import { richWorld, place, enemyAt, dealt } from './helpers.mjs';

const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
/* A hero with one effect stat on and fixed rolls, on a free tile (the one closest to `to` if given, else the first). */
function setup(stat, v, { hero = 'warrior', lineup = ['warrior', 'ranger', 'mage'], to = null, far = false } = {}) {
  const w = richWorld({ stage: 2, lineup }); w.lives = 20;
  const free = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) if (!w.pathSet.has(x + ',' + y)) free.push([x, y]);
  const d = t => (t[0] - w.path[0][0]) ** 2 + (t[1] - w.path[0][1]) ** 2;
  const tile = far ? free.reduce((a, b) => (d(b) > d(a) ? b : a)) : to ? free.reduce((a, b) => (d(b) < d(a) ? b : a)) : free[0];
  const h = place(w, hero, ...tile);
  if (stat) w.mods.push({ stat, type: 'flat', value: v, scope: stat === 'hazardPay' || stat === 'reckless' || stat === 'bountyBoard' ? 'global' : ['all'], source: 'test', ri: 0 });
  recalc(w); w.rng.combat.next = () => 0.5;
  return { w, h, free, at: (dx = 20, hp = 1e6, type = 'grunt') => enemyAt(w, h.x + dx, h.y, 0, hp, type) };
}
const hit = (w, h, e, as = null) => { const b = e.hp; w.attack(h, e, 1, 1, as); return b - e.hp; };
const base = (opts, prep = () => {}) => { const s = setup(null, 0, opts), e = s.at(); prep(s, e); return hit(s.w, s.h, e); };

test('27 match relics: each says what it does, has an icon, and gives stats the engine knows', () => {
  assert.equal(MATCH_RELICS.length, 27);
  for (const r of MATCH_RELICS) {
    const text = r.desc(1);
    assert.ok(text.length > 15 && !/undefined|NaN/.test(text), r.name + ': ' + text);
    assert.ok(existsSync(new URL('../assets/' + r.icon + '.png', import.meta.url)), r.name + ' icon ' + r.icon);
    for (const m of r.mods(1)) assert.ok(EFFECT_STATS[m.stat] || GLOBAL_EFFECTS[m.stat] || STAT_LABELS[m.stat], r.name + ' ' + m.stat);
  }
  assert.equal(relicDef('Wildfire').match, true); assert.ok(relicDef('Keen edge') && !relicDef('Keen edge').match, 'the old ones are still known (gear)');
});

test('the price: 48, then 12 more for each one bought, with no cap', () => {
  const w = richWorld(), p = w.players[0];
  const prices = []; for (let i = 0; i < 4; i++) { prices.push(w.relicCost()); apply(w, { type: 'buyRelic' }); apply(w, { type: 'choose', index: 0 }); }
  assert.deepEqual(prices, [48, 60, 72, 84]);
  p.relicsBought = 12; assert.equal(w.relicCost(), RELIC_PRICE.first + RELIC_PRICE.more * 12);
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

test('Permafrost: the first hit on a frozen enemy deals double; Executioner: a hit that leaves it under 10% kills it (not bosses)', () => {
  const s = setup('frozenFirst', 1), e = s.at(); applyEffect(e, 'freeze', { t: 30 });
  const a = hit(s.w, s.h, e), b = hit(s.w, s.h, e); assert.ok(near(a / b, 2, 1e-3));
  const x = setup('execute', 0.1), lo = x.at(); lo.hp = lo.max * 0.1 + 1; hit(x.w, x.h, lo); assert.ok(lo.dead, 'executed');
  const boss = x.at(30, 1e6, 'boss'); boss.hp = boss.max * 0.1 + 1; hit(x.w, x.h, boss); assert.ok(!boss.dead, 'not a boss');
  const n = setup(null, 0), plain = n.at(); plain.hp = plain.max * 0.1 + 1; hit(n.w, n.h, plain); assert.ok(!plain.dead, 'without it');
  assert.equal(LEGENDARIES.mark.share, 0.15, 'the Rogue\'s Death mark now kills under 15%');
});

test('Ambush: +100% for the first 5 s of a boss wave', () => {
  const run = (v, t, boss = true) => { const s = setup('ambush', v); s.w.wave = boss ? s.w.stage.waves : 1; s.w.phase = 'wave'; s.w.waveT = t; return hit(s.w, s.h, s.at()); };
  assert.ok(near(run(1, 1) / run(0, 1), 2, 1e-3)); assert.ok(near(run(1, 6) / run(0, 6), 1, 1e-3), 'after 5 s'); assert.ok(near(run(1, 1, false) / run(0, 1, false), 1, 1e-3), 'not a boss wave');
});

test('Vanguard: the hero closest to where enemies come in deals +20%; Rear Guard: the one closest to the gate attacks 20% faster', () => {
  const s = setup('vanguard', 0.2, { to: true }); assert.ok(closestTo(s.w, s.h, false));
  assert.ok(near(hit(s.w, s.h, s.at()) / base({ to: true }), 1.2, 1e-3));
  const f = setup('vanguard', 0.2, { far: true }), d = t => (t[0] - f.w.path[0][0]) ** 2 + (t[1] - f.w.path[0][1]) ** 2;
  place(f.w, 'ranger', ...f.free.filter(t => t[0] !== f.h.cx || t[1] !== f.h.cy).reduce((a, b) => (d(b) < d(a) ? b : a)));
  assert.ok(!closestTo(f.w, f.h, false)); assert.ok(near(hit(f.w, f.h, f.at()) / base({ far: true }), 1, 1e-3), 'another hero is further forward');
  const cd = v => { const r = setup('rearguard', v); r.w.phase = 'wave'; r.w.spawnLeft = 5; r.w.spawnT = 99; r.h.cd = 5; step(r.w); return r.h.cd; };
  assert.ok(near(cd(0) - cd(0.2), STEP * 0.2, 1e-6), 'its cooldown runs 20% faster');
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

test('Wildfire: a burning enemy that dies sets the 2 nearest on fire; Conductor: a fire hit on a shocked enemy explodes; Rot: poison lasts on a corrupted enemy', () => {
  const s = setup('wildfire', 2), dying = s.at(20, 1), a = s.at(40), b = s.at(60), far = s.at(400);
  applyEffect(dying, 'burn', { t: 5, dps: 10, src: s.h }); hit(s.w, s.h, dying);
  assert.ok(dying.dead); assert.ok(a.fx && a.fx.burn && b.fx && b.fx.burn, 'the two nearest burn'); assert.ok(!(far.fx && far.fx.burn), 'not one far away');
  const boom = shocked => { const c = setup('conductor', 0.3), e = c.at(), o = c.at(40); if (shocked) applyEffect(e, 'shock', { t: 5, mag: 0, resDown: 0 }); hit(c.w, c.h, e, 'fire'); return dealt(o); };
  assert.ok(boom(true) > 0 && boom(false) === 0);
  const rot = corrupted => { const r = setup('rot', 1), e = r.at(); applyEffect(e, 'poison', { t: 1, dps: 1, src: r.h }); if (corrupted) applyEffect(e, 'corruption', { t: 30, dps: 0, src: r.h }); tickEffects(r.w, e, 2); return !!(e.fx && e.fx.poison); };
  assert.equal(rot(true), true); assert.equal(rot(false), false);
});

test('Swarm: twice the imps for half as long; Alpha: one imp, three times as strong; taking one takes the other out of the offers', () => {
  const imps = name => {
    const w = richWorld({ seed: 5, lineup: ['warlock'] }), p = w.players[0];
    const free = []; for (let cx = 3; cx < 13; cx++) for (let cy = 1; cy < 9; cy++) if (!w.pathSet.has(cx + ',' + cy)) free.push([cx, cy]);
    const h = place(w, 'warlock', ...free[0]); h.level = 15; h.lvlMods = levelMods(15); w.statsFor(h);
    assert.ok(apply(w, { type: 'evolve', id: h.id, choice: 1 }).ok);   /* Summoner */
    if (name) { giveRelic(w, p, relicDef(name), 0); recalc(w); }
    enemyAt(w, h.x + 60, h.y, 10);
    for (let i = 0; i < 8; i++) { h.cd = 0; BEHAVIORS[h.def.kind].update(w, h, 1 / 60); }
    return { n: h.imps.length, life: Math.max(...h.imps.map(i => i.t)), p, w };
  };
  const plain = imps(null), swarm = imps('Swarm'), alpha = imps('Alpha');
  assert.equal(plain.n, IMP.max); assert.equal(swarm.n, IMP.max * 2); assert.ok(swarm.life < plain.life * 0.55); assert.equal(alpha.n, 1);
  for (let i = 0; i < 40 && apply(swarm.w, { type: 'buyRelic' }).ok; i++) { assert.ok(!swarm.w.pick.offers.some(o => o.relic.name === 'Alpha')); apply(swarm.w, { type: 'choose', index: 0 }); }
});

test('Hazard Pay: 50 gold per life lost; Reckless: +100% damage, but leaks cost 5 times the lives; Bounty Board: every 10 waves, half the next relic', () => {
  const leak = stat => { const s = setup(stat, stat === 'hazardPay' ? 50 : 1); s.w.wave = 1; const g = s.w.gold, l = s.w.lives, e = spawnEnemy(s.w, 'grunt'); s.w.ev.emit('escape', { enemy: e }); return { gold: s.w.gold - g, lives: l - s.w.lives, leak: e.def.leak }; };
  const hp = leak('hazardPay'); assert.equal(hp.gold, 50 * hp.lives); assert.ok(hp.lives > 0);
  const rk = leak('reckless'), plain = leak(null); assert.equal(rk.lives, plain.lives * PROC.recklessLeak);
  assert.ok(relicDef('Reckless').mods(1).some(m => m.stat === 'damage' && m.type === 'more' && m.value === 1));
  const clear = (v, wave) => { const s = setup('bountyBoard', v); s.w.wave = wave; s.w.phase = 'wave'; s.w.spawnLeft = 0; s.w.enemies.length = 0; const g = s.w.gold; step(s.w); return s.w.gold - g; };
  assert.equal(clear(0.5, 10) - clear(0, 10), Math.round(RELIC_PRICE.first * 0.5)); assert.equal(clear(0.5, 9), clear(0, 9), 'only every 10th wave');
});

test('the Collector legendary: a match relic that would count twice is twice as strong instead (never two copies)', () => {
  const w = richWorld(), p = w.players[0]; p.legendary = 'collector';
  for (const name of ['Fever', 'Hazard Pay', 'Bounty Board']) takeRelic(w, p, relicDef(name), 0);
  assert.equal(p.relics.length, 3); assert.equal(p.relics[2].k, 2); recalc(w);
  assert.equal(p.gs.bountyBoard, 1, 'Bounty Board at double strength');
});

test('the gamble gives 0.23 relics on average (19% one, 2% two) and never takes one', async () => {
  const { OUTCOMES } = await import('../js/content/shop.js');
  const c = id => OUTCOMES.find(o => o.id === id).chance / 100;
  assert.ok(near(c('relic') + 2 * c('two'), 0.23)); assert.ok(!OUTCOMES.some(o => o.id === 'lose')); assert.equal(OUTCOMES.reduce((a, o) => a + o.chance, 0), 100);
});
