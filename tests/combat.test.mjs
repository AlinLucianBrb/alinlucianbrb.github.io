/* Damage types, armor, resistances and ailments (js/engine/combat.js, js/engine/effects.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, recalc } from '../js/engine/world.js';
import { mitigate } from '../js/engine/combat.js';
import { tickEffects } from '../js/engine/effects.js';
import { AILMENTS, COMBAT_STATS } from '../js/content/combat.js';
import { HEROES } from '../js/content/data.js';
import { hashWorld } from '../js/engine/hash.js';
import { richWorld, place, enemyAt, dealt, tilesNearPath } from './helpers.mjs';

const near = 1e-6;
const mod = (stat, value, type = 'flat', scope = ['all']) => ({ stat, type, value, scope, source: 'test', ri: 0 });
/* Heroes here deal their base damage: -10 to their own attribute cancels its +10% (attributes are tested in attributes.test.mjs). */
const NO_ATTRIBUTE = { stat: 'mainAttribute', type: 'flat', value: -10, scope: ['all'], source: 'test', ri: 0 };
function setup(heroId, mods = [], seed = 31) {
  const w = richWorld({ seed });
  for (const m of [NO_ATTRIBUTE, ...mods]) w.mods.push(m);
  recalc(w);
  let tile; for (let cx = 4; !tile && cx < 12; cx++) for (let cy = 2; cy < 6; cy++) if (!w.pathSet.has(cx + ',' + cy)) { tile = [cx, cy]; break; }
  return { w, h: place(w, heroId, ...tile) };
}
const tick = (w, e, seconds) => { for (let i = 0; i < seconds * 60; i++) tickEffects(w, e, 1 / 60); };

test('every hero has a damage type and all the combat stats, starting at 0', () => {
  assert.deepEqual(HEROES.slice(0, 5).map(h => h.damageType), ['physical', 'physical', 'fire', 'physical', 'physical']);
  assert.equal(HEROES.find(h => h.id === 'priest').damageType, 'holy');
  const own = { druid: { rootChance: 0.15 }, warlock: { corruptionChance: 0.5 }, shaman: { shockChance: 0.1 } };   /* the heroes that start with an ailment chance */
  for (const h of HEROES) for (const k in COMBAT_STATS) assert.equal(h.stats[k], (own[h.id] || {})[k] || 0, h.id + ' ' + k);
});

test('with no armor or resistances nothing changes: enemies take the full hit', () => {
  const { w, h } = setup('ranger');
  const e = enemyAt(w, h.x + 30, h.y, 10);
  w.attack(h, e); assert.equal(dealt(e), 16);
});

test('armor blocks a share of physical hits, like a resistance, up to 99%', () => {
  const e = { armor: 0.5, res: {}, fx: null };
  assert.ok(Math.abs(mitigate(e, 'physical', 20) - 10) < near, '50% armor: half gets through');
  assert.ok(Math.abs(mitigate(e, 'physical', 200) / 200 - mitigate(e, 'physical', 20) / 20) < near, 'the same share of any hit');
  assert.ok(Math.abs(mitigate({ armor: 1e9, res: {} }, 'physical', 10) - 0.1) < near, 'never more than 99%');
  assert.equal(mitigate(e, 'fire', 20), 20, 'armor does nothing against fire');
  assert.equal(mitigate(e, 'physical', 20, false), 20, 'armor does not stop damage over time');
});

test('resistances reduce their damage type, capped at 99%; negative resistance increases it', () => {
  const e = { armor: 0, res: { fire: 0.5, cold: 0.995, lightning: -0.5 }, fx: null };
  assert.equal(mitigate(e, 'fire', 100), 50);
  assert.ok(Math.abs(mitigate(e, 'cold', 100) - 1) < near, 'capped at 99%');
  assert.equal(mitigate(e, 'lightning', 100), 150);
  assert.equal(mitigate(e, 'toxic', 100), 100);
});

test("added damage of other types is dealt alongside the hero's own, each reduced by its own defense", () => {
  const { w, h } = setup('warrior', [mod('fireDamage', 10), mod('toxicDamage', 4)]);
  const e = enemyAt(w, h.x + 30, h.y, 10); e.res = { fire: 0.5 };
  const types = []; w.ev.on('damage', d => types.push(d.type + ':' + d.amount));
  w.attack(h, e);
  assert.deepEqual(types, ['physical:28', 'fire:5', 'toxic:4']);
  assert.equal(dealt(e), 37);
});

test("the Mage's fusion bolt: a third fire, a third cold, a third lightning, each resisted by its own resistance", () => {
  const { w, h } = setup('mage');
  const types = {}; w.ev.on('damage', d => { types[d.type] = (types[d.type] || 0) + d.amount; });
  const e = enemyAt(w, h.x + 20, h.y, 10); e.res = { cold: 0.75 };
  w.attack(h, e);
  const third = h.s.damage / 3;
  assert.deepEqual(Object.keys(types).sort(), ['cold', 'fire', 'lightning']);
  assert.ok(Math.abs(types.fire - third) < 1e-6 && Math.abs(types.lightning - third) < 1e-6, JSON.stringify(types));
  assert.ok(Math.abs(types.cold - third * (1 - (0.75 - h.s.resPen))) < 1e-6, 'only the cold third is resisted (strength penetrates a little)');
});

test('bleed: 70% of the physical hit per second for 4 s; only the strongest bleed counts; credited to the hero', () => {
  const { w, h } = setup('warrior', [mod('bleedChance', 1)]);
  const e = enemyAt(w, h.x + 30, h.y, 10);
  w.attack(h, e);
  assert.ok(Math.abs(e.fx.bleed.dps - 0.7 * 28) < near); assert.equal(e.fx.bleed.src, h);
  const hpAfterHit = e.hp; tick(w, e, 2);
  assert.ok(Math.abs(hpAfterHit - e.hp - 2 * 0.7 * 28) < 1e-3);
  assert.ok(Math.abs(h.dealt - (28 + 2 * 0.7 * 28)) < 1e-3, 'the damage meter counts the bleed');
  w.attack(h, e, 0.5);
  assert.ok(Math.abs(e.fx.bleed.dps - 0.7 * 28) < near, 'a weaker bleed does not replace the stronger one');
  tick(w, e, 3); assert.ok(!e.fx.bleed, 'gone after its time');
});

test('poison stacks (up to 20), from physical or toxic hits, as toxic damage resisted by toxic resistance', () => {
  const { w, h } = setup('ranger', [mod('poisonChance', 1)]);
  const e = enemyAt(w, h.x + 30, h.y, 10); e.res = { toxic: 0.5 };
  for (let i = 0; i < 3; i++) w.attack(h, e);
  assert.equal(e.fx.poison.stacks.length, 3);
  const before = e.hp; tick(w, e, 1);
  assert.ok(Math.abs(before - e.hp - 3 * 0.3 * 16 * 0.5) < 1e-3, 'three stacks, halved by toxic resistance');
  for (let i = 0; i < 30; i++) w.attack(h, e);
  assert.equal(e.fx.poison.stacks.length, 20);
});

test('burn comes only from fire; a warrior with fire damage burns, one without does not', () => {
  const plain = setup('warrior', [mod('burnChance', 1)]);
  const e1 = enemyAt(plain.w, plain.h.x + 30, plain.h.y, 10); plain.w.attack(plain.h, e1);
  assert.equal(e1.fx, null, 'no fire in the hit, no burn');
  const fiery = setup('warrior', [mod('burnChance', 1), mod('fireDamage', 10)]);
  const e2 = enemyAt(fiery.w, fiery.h.x + 30, fiery.h.y, 10); fiery.w.attack(fiery.h, e2);
  assert.ok(Math.abs(e2.fx.burn.dps - 0.9 * 10) < near);
});

test('shock lowers defenses for 2 s: 20 points off armor and off every resistance alike', () => {
  const e = { armor: 0.5, res: { fire: 0.5, cold: 1.5 }, fx: { shock: { t: 2, resDown: 0.2 } } };
  assert.ok(Math.abs(mitigate(e, 'physical', 100) - 70) < near, '50% armor counts as 30%');
  assert.ok(Math.abs(mitigate(e, 'fire', 100) - 70) < near, '50% fire resistance counts as 30%');
  assert.ok(Math.abs(mitigate(e, 'cold', 100) - 21) < near, 'capped at 99% first, then shocked down to 79%');
  assert.ok(Math.abs(mitigate(e, 'toxic', 100) - 120) < near, 'no resistance: shocked to -20%, so 20% extra');
  const { w, h } = setup('warrior', [mod('shockChance', 1), mod('lightningDamage', 5)]);
  const t = enemyAt(w, h.x + 30, h.y, 10);
  w.attack(h, t); const first = dealt(t);
  assert.equal(first, 33, 'the hit that shocks is not boosted');
  w.attack(h, t); assert.ok(Math.abs(dealt(t) - first - (28 + 5) * 1.2 * 1.25) < near, 'next hit: physical and lightning both +20% (no armor or resistance to start with), then +25% (shock opens enemies to every type)');
  tick(w, t, 2.1); assert.ok(!t.fx.shock);
});

test('freeze stops an enemy; bigger hits (relative to its life) freeze longer, up to 1.5 s', () => {
  const { w, h } = setup('warrior', [mod('freezeChance', 1), mod('coldDamage', 16)]);   /* only the cold part can freeze */
  w.phase = 'wave'; w.spawnLeft = 0;
  const e = enemyAt(w, h.x + 20, h.y, 0, 64); e.speed = 60;
  w.attack(h, e);
  assert.ok(Math.abs(e.fx.freeze.t - (0.3 + 2 * 16 / 64)) < near);
  const tough = enemyAt(w, h.x - 20, h.y, 0, 1e6); w.attack(h, tough);
  assert.ok(Math.abs(tough.fx.freeze.t - 0.3) < 1e-3, 'barely frozen: the hit is tiny next to its life');
  const big = enemyAt(w, h.x, h.y + 20, 0, 1); big.max = 1; big.hp = 1e6;
  w.attack(h, big); assert.equal(big.fx.freeze.t, 1.5, 'capped');
  assert.equal(tickEffects(w, e, 1 / 60), 0, 'a frozen enemy does not move');
});

test('chances are rolled with the seeded combat stream: same seed, same ailments; and chance works per second for beams', () => {
  const run = seed => {
    const { w, h } = setup('ranger', [mod('bleedChance', 0.3)], seed);
    const es = Array.from({ length: 40 }, (_, i) => enemyAt(w, h.x + 30, h.y, i));
    for (const e of es) w.attack(h, e);
    return { got: es.map(e => (e.fx && e.fx.bleed ? 1 : 0)).join(''), hash: hashWorld(w) };
  };
  const a = run(7), b = run(7), c = run(8);
  assert.equal(a.got, b.got); assert.equal(a.hash, b.hash); assert.notEqual(a.got, c.got);
  const n = [...a.got].filter(x => x === '1').length;
  assert.ok(n > 4 && n < 22, 'about 30% of 40 hits bleed: ' + n);
  const { w, h } = setup('ranger', [mod('bleedChance', 0.5)]);
  const e = enemyAt(w, h.x + 30, h.y, 10);
  let hits = 0; for (let i = 0; i < 6000; i++) { delete (e.fx || {}).bleed; w.attack(h, e, 1 / 60, 1 / 60); if (e.fx && e.fx.bleed) hits++; }
  assert.ok(hits > 30 && hits < 70, 'rate 1/60: about 0.5 per second over 100 s, got ' + hits);
});

test('a whole match with every ailment switched on runs, and every ailment happens', () => {
  const w = createWorld({ seed: 9, stage: 1 });
  for (const id in AILMENTS) w.mods.push(mod(id + 'Chance', 0.25));
  w.mods.push(mod('fireDamage', 3), mod('coldDamage', 3), mod('lightningDamage', 3), mod('toxicDamage', 2));
  recalc(w);
  const free = []; for (const [x, y] of w.path.slice(3)) for (const dy of [-1, 1]) { const c = [x, y + dy]; if (c[1] >= 0 && c[1] < 6 && !w.pathSet.has(c.join())) free.push(c); }
  place(w, 'warrior', ...free[0]); place(w, 'ranger', ...free[6]); place(w, 'mage', ...free[12]);
  let seen = new Set(); w.ev.on('ailment', a => seen.add(a.id));
  w.auto = true;
  for (let i = 0; i < 30000 && step(w); i++);
  assert.deepEqual([...seen].sort(), ['bleed', 'burn', 'freeze', 'poison', 'root', 'shock']);
});

/* Dec 13 notes: "the attacks should be critical, not the damage on the enemy, so a swing can be critical or not, and projectiles
   (even multiple) can be critical or not", "one attack even if it means multiple projectile has the same outcome for all of them". */
test('Dec 13: an attack is critical or not as a whole: every enemy one swing hits, every bolt one cast fires', () => {
  for (const [id, extra] of [['warrior', []], ['mage', [mod('targets', 3)]]]) {
    const w = richWorld({ seed: 31 }), [cx, cy] = tilesNearPath(w, 6)[5];
    for (const m of [NO_ATTRIBUTE, mod('critChance', 0.5), ...extra]) w.mods.push(m);
    recalc(w);
    const h = place(w, id, cx, cy);
    w.phase = 'wave'; w.spawnLeft = 0;
    const tile = h.x / (cx + 0.5), k = w.path.findIndex(([x, y]) => Math.abs(x - cx) + Math.abs(y - cy) === 1);   /* the path tile beside him */
    for (let i = 0; i < 4; i++) { const e = enemyAt(w, 0, 0, 0, 1e9); e.d = (k + (i - 1.5) * 0.12) * tile; }   /* four enemies close together there */
    const byAttack = new Map();
    w.ev.on('damage', ({ hero, crit, kind }) => { if (hero !== h || kind === 'ailment') return; const k = w.attackRoll; assert.ok(k, id + ': its hits belong to an attack (' + kind + ')'); (byAttack.get(k) || byAttack.set(k, []).get(k)).push(crit); });
    for (let i = 0; i < 60 * 20; i++) step(w);
    const attacks = [...byAttack.values()].filter(l => l.length > 1);
    assert.ok(attacks.length > 8, id + ': many attacks hitting more than one enemy (' + attacks.length + ')');
    for (const l of attacks) assert.ok(l.every(c => c === l[0]), id + ': one outcome for the whole attack ' + JSON.stringify(l));
    const crits = attacks.filter(l => l[0]).length;
    assert.ok(crits > 0 && crits < attacks.length, id + ': some attacks crit, some don\'t (' + crits + '/' + attacks.length + ')');
  }
});

/* Dec 15: "commander should crit just like the swings, its either a crit for all or not": the Commander's sword is rolled
   when he throws it (combat.js rollAttack), so the screen can show it critical from his hand; every enemy it hits agrees. */
test('Dec 15: the Commander\'s throw is critical or not from the moment he throws it, for every enemy it hits', async () => {
  const { evolvedDef } = await import('../js/content/data.js');
  const w = richWorld({ seed: 31 }), [cx, cy] = tilesNearPath(w, 6)[5];
  for (const m of [NO_ATTRIBUTE, mod('critChance', 0.5)]) w.mods.push(m);
  recalc(w);
  const h = place(w, 'warrior', cx, cy);
  h.def = evolvedDef(h.def, h.base.evolutions[0].choices.find(c => c.id === 'commander')); h.tier = 1; recalc(w);
  w.phase = 'wave'; w.spawnLeft = 0;
  const tile = h.x / (cx + 0.5), k = w.path.findIndex(([x, y]) => Math.abs(x - cx) + Math.abs(y - cy) === 1);
  for (let i = 0; i < 4; i++) { const e = enemyAt(w, 0, 0, 0, 1e9); e.d = (k + (i - 1.5) * 0.12) * tile; }
  const byThrow = new Map();
  w.ev.on('damage', ({ hero, crit, kind }) => { if (hero !== h || kind === 'ailment') return; const p = w.projs.find(q => q.attackRoll === w.attackRoll); if (p) (byThrow.get(p) || byThrow.set(p, []).get(p)).push(crit); });
  for (let i = 0; i < 60 * 20; i++) step(w);
  const throws = [...byThrow.entries()];
  assert.ok(throws.length > 8, 'many throws (' + throws.length + ')');
  for (const [p, l] of throws) {
    assert.equal(typeof p.crit, 'boolean', 'known when thrown');
    assert.ok(l.every(c => c === p.crit), 'every hit as the throw said ' + p.crit + ' ' + JSON.stringify(l));
  }
  const crits = throws.filter(([p]) => p.crit).length;
  assert.ok(crits > 0 && crits < throws.length, 'some throws crit, some don\'t (' + crits + '/' + throws.length + ')');
});

/* Dec 15: "they need crit variants": the Hunter's arrows and his Piercing shot are rolled when he shoots (world.js), so
   the screen shows them critical from the bow; every enemy they hit agrees. */
test('Dec 15: the Hunter\'s arrows and Piercing shot are critical or not from the bow, for every enemy they hit', () => {
  const w = richWorld({ seed: 33 }), [cx, cy] = tilesNearPath(w, 6)[5];
  for (const m of [NO_ATTRIBUTE, mod('critChance', 0.5)]) w.mods.push(m);
  recalc(w);
  const h = place(w, 'ranger', cx, cy);
  w.phase = 'wave'; w.spawnLeft = 0;
  const tile = h.x / (cx + 0.5), k = w.path.findIndex(([x, y]) => Math.abs(x - cx) + Math.abs(y - cy) === 1);
  for (let i = 0; i < 4; i++) { const e = enemyAt(w, 0, 0, 0, 1e9); e.d = (k + (i - 1.5) * 0.12) * tile; }
  const byShot = new Map();
  w.ev.on('damage', ({ hero, crit, kind }) => { if (hero !== h || kind === 'ailment') return; const p = w.projs.find(q => q.attackRoll === w.attackRoll); if (p) (byShot.get(p) || byShot.set(p, []).get(p)).push(crit); });
  for (let i = 0; i < 60 * 30; i++) { if (i % 180 === 0) h.energy = h.s.energyMax; step(w); }   /* its ultimate now and then */
  const shots = [...byShot.entries()], pierces = shots.filter(([p]) => p.type === 'pierce');
  assert.ok(shots.length > 20 && pierces.length > 0, 'many arrows and a Piercing shot (' + shots.length + ', ' + pierces.length + ')');
  for (const [p, l] of shots) {
    assert.equal(typeof p.crit, 'boolean', 'known when shot');
    assert.ok(l.every(c => c === p.crit), 'every hit as the shot said ' + p.crit + ' ' + JSON.stringify(l));
  }
  const crits = shots.filter(([p]) => p.crit).length;
  assert.ok(crits > 0 && crits < shots.length, 'some crit, some don\'t (' + crits + '/' + shots.length + ')');
});

/* Dec 15: "now for crit": the Boomerang form's boomerang (out and back) and its spinning blades are rolled when thrown. */
test('Dec 15: the Boomerang form\'s boomerangs and spinning blades are critical or not from his hand, for every hit', async () => {
  const { evolvedDef } = await import('../js/content/data.js');
  const w = richWorld({ seed: 35 }), [cx, cy] = tilesNearPath(w, 6)[5];
  for (const m of [NO_ATTRIBUTE, mod('critChance', 0.5)]) w.mods.push(m);
  recalc(w);
  const h = place(w, 'ranger', cx, cy);
  h.def = evolvedDef(h.def, h.base.evolutions[0].choices.find(c => c.id === 'boomeranger')); h.tier = 1; recalc(w);
  w.phase = 'wave'; w.spawnLeft = 0;
  const tile = h.x / (cx + 0.5), k = w.path.findIndex(([x, y]) => Math.abs(x - cx) + Math.abs(y - cy) === 1);
  for (let i = 0; i < 4; i++) { const e = enemyAt(w, 0, 0, 0, 1e9); e.d = (k + (i - 1.5) * 0.12) * tile; }
  const byShot = new Map();
  w.ev.on('damage', ({ hero, crit, kind }) => { if (hero !== h || kind === 'ailment') return; const p = w.projs.find(q => q.attackRoll === w.attackRoll); if (p) (byShot.get(p) || byShot.set(p, []).get(p)).push(crit); });
  for (let i = 0; i < 60 * 40; i++) { if (i % 600 === 0) h.energy = h.s.energyMax; step(w); }
  const shots = [...byShot.entries()];
  assert.ok(shots.filter(([p]) => p.type === 'boomerang').length > 8 && shots.some(([p]) => p.type === 'orbit'), 'many throws and a spinning blade');
  for (const [p, l] of shots) {
    assert.equal(typeof p.crit, 'boolean', 'known when thrown');
    assert.ok(l.every(c => c === p.crit), 'every hit as the throw said ' + p.crit + ' ' + JSON.stringify(l));
  }
  const crits = shots.filter(([p]) => p.crit).length;
  assert.ok(crits > 0 && crits < shots.length, 'some crit, some don\'t (' + crits + '/' + shots.length + ')');
});
