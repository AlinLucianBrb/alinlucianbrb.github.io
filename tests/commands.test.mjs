import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorld, step, recalc } from '../js/engine/world.js';
import { apply } from '../js/engine/commands.js';
import { MATCH_RELICS, STAT_RELICS, relicDef, tierOdds, relicTier, LEGENDARY_TIER } from '../js/content/match-relics.js';
import { RARITIES, RELICS, FORM_TUNING, START_GOLD, HERO_COST, EVOLVE_COST, PAY_FOR_HEROES, T } from '../js/content/data.js';
import { levelMods } from '../js/engine/levels.js';
import { pathTo } from '../js/content/talents.js';
import { richWorld, tilesNearPath, place, heroIndex } from './helpers.mjs';

test('a match starts with 150 gold; placing a hero costs 150, once each, only from the lineup, on a free tile; placing is recorded', t0 => {
  PAY_FOR_HEROES.on = true; t0.after(() => { PAY_FOR_HEROES.on = false; });
  const w = createWorld({ seed: 1, lineup: ['warrior', 'ranger'] }), t = tilesNearPath(w, 3);
  assert.equal(w.gold, START_GOLD);
  const r = apply(w, { type: 'place', hero: 'ranger', cx: t[0][0], cy: t[0][1] });
  assert.ok(r.ok); assert.equal(w.gold, START_GOLD - HERO_COST, 'paid for');
  assert.equal(apply(w, { type: 'place', hero: 'ranger', cx: t[1][0], cy: t[1][1] }).reason, 'already placed');
  assert.equal(apply(w, { type: 'place', hero: 'mage', cx: t[1][0], cy: t[1][1] }).reason, 'not in lineup');
  assert.equal(apply(w, { type: 'place', hero: 'warrior', cx: t[0][0], cy: t[0][1] }).reason, 'blocked');
  assert.equal(apply(w, { type: 'place', hero: 'warrior', cx: w.path[3][0], cy: w.path[3][1] }).reason, 'blocked', 'not on the path');
  assert.equal(apply(w, { type: 'place', hero: 'warrior', cx: 16, cy: 0 }).reason, 'blocked', 'not off the map');
  assert.equal(apply(w, { type: 'place', hero: 'thief', cx: 0, cy: 0 }).reason, 'unknown hero', 'archived heroes cannot be placed');
  assert.equal(apply(w, { type: 'place', hero: 'warrior', cx: t[2][0], cy: t[2][1] }).reason, 'gold', 'the second hero waits for gold');
  assert.equal(w.log.commands.length, 1, 'failed commands are not recorded');
  assert.deepEqual(w.log.commands[0], { type: 'place', hero: 'ranger', cx: t[0][0], cy: t[0][1], t: 0 });
});

test('the lineup is cleaned: unknown, duplicate and extra heroes are dropped, an empty one brings everyone', () => {
  assert.deepEqual(createWorld({ seed: 1, lineup: ['mage', 'thief', 'mage', 'nope'] }).lineup, ['mage']);
  assert.deepEqual(createWorld({ seed: 1, lineup: [] }).lineup, ['warrior', 'ranger', 'mage']);
  assert.deepEqual(createWorld({ seed: 1 }).lineup, ['warrior', 'ranger', 'mage']);
});

test('items apply to the hero wearing them, only if that hero is in the lineup', () => {
  const w = createWorld({ seed: 1, items: { warrior: 'power_charm', mage: 'nope' } }), t = tilesNearPath(w, 2);
  const war = place(w, 'warrior', ...t[0]), ran = place(w, 'ranger', ...t[1]);
  assert.ok(Math.abs(war.s.damage - (28 + 5) * 1.1) < 1e-9, 'flat damage first, then +10% from strength'); assert.ok(Math.abs(ran.s.damage - 16 * 1.1) < 1e-9);
  assert.deepEqual(w.items, { warrior: [{ type: 'power_charm', rarity: 0, bonuses: [], ranks: [] }], mage: [{ type: 'nope', rarity: 0, bonuses: [], ranks: [] }] },
    'a plain type id is a Common item with no bonuses; unknown items are kept in the log but do nothing');
  assert.deepEqual(createWorld({ seed: 1, lineup: ['ranger'], items: { warrior: 'power_charm' } }).items, {}, 'items on heroes left at home are ignored');
});

test('evolving needs level 15 and costs gold, gives +25% to all the base stats; then an upgrade, then nothing more (Warrior to Sentinel)', () => {
  const w = richWorld(), [t] = tilesNearPath(w, 1), h = place(w, 'warrior', ...t);
  assert.equal(apply(w, { type: 'evolve', id: h.id, choice: 2 }).reason, 'level', 'a fresh hero is level 1');
  h.level = 15;   /* test only: skip the XP (levels are tested in levels.test.mjs) */
  const before = { ...h.s }, g = w.gold;
  assert.equal(w.evolveCost(h), EVOLVE_COST);
  assert.ok(apply(w, { type: 'evolve', id: h.id, choice: 2 }).ok);
  assert.equal(g - w.gold, EVOLVE_COST); assert.equal(h.tier, 1);
  const near = (a, b) => Math.abs(a - b) < 1e-9;
  const tune = Math.sqrt(FORM_TUNING.sentinel || 1);   /* the balance pass's extra damage and speed for the Sentinel */
  for (const k of ['strength', 'dexterity', 'intellect']) assert.ok(near(h.s[k], before[k] * 1.25), k);
  assert.ok(near(h.s.speed, before.speed * 1.25 * tune), 'speed');
  assert.ok(near(h.s.damage, 28 * (1 + h.s.strength * 0.01) * 1.25 * tune), 'damage: +25%, with the higher strength');
  assert.ok(near(h.s.range, 60 * (1 + h.s.strength * 0.0025) * 1.25), 'range: +25%, with the higher strength');
  assert.equal(apply(w, { type: 'evolve', id: h.id, choice: 0 }).reason, 'level', 'the upgrade waits for level 30');
  h.level = 30; const stats = JSON.stringify(h.s), g2 = w.gold;
  assert.equal(apply(w, { type: 'evolve', id: h.id, choice: 3 }).reason, 'choose an evolution', 'three choices: attack, passive, ultimate');
  assert.ok(apply(w, { type: 'evolve', id: h.id, choice: 2 }).ok);
  assert.equal(g2 - w.gold, EVOLVE_COST); assert.equal(h.tier, 2); assert.equal(h.def.upgrade.id, 'sentinel_ult'); assert.equal(h.def.form, 'sentinel');
  assert.equal(JSON.stringify(h.s), stats, 'an upgrade gives no stats'); assert.deepEqual(h.path, ['sentinel', 'sentinel_ult']);
  assert.equal(apply(w, { type: 'evolve', id: h.id, choice: 0 }).reason, 'fully evolved');
  assert.equal(w.evolveCost(h), null);
  const w2 = createWorld({ seed: 1 }), h2 = place(w2, 'warrior', ...tilesNearPath(w2, 1)[0]); h2.level = 15;
  assert.equal(apply(w2, { type: 'evolve', id: h2.id, choice: 2 }).reason, 'gold');
  assert.equal(apply(w2, { type: 'evolve', id: 99 }).reason, 'no such hero');
});

test('evolution stacks with relics', () => {
  const w = richWorld(), h = place(w, 'warrior', ...tilesNearPath(w, 1)[0]);
  h.level = 15; h.lvlMods = levelMods(15);   /* test only: a level-15 hero with its level bonus */
  w.mods.push(...RELICS.find(r => r.name === 'Sharpened rounds').mods(1).map(m => ({ ...m, source: 'x', ri: 0 })));
  recalc(w);
  assert.equal(w.evolveCost(h), EVOLVE_COST);
  apply(w, { type: 'evolve', id: h.id, choice: 2 });
  assert.ok(Math.abs(h.s.damage - 28 * (1 + 0.0375 + (10 + 3 * 14) * 1.25 * 0.01) * 1.25 * Math.sqrt(FORM_TUNING.sentinel || 1)) < 1e-9, 'relic, strength and level bonuses add up, then evolution multiplies');
});

test('moving briefly delays the next attack; moving onto your own hero swaps the two; never onto the path', () => {
  const w = richWorld(), t = tilesNearPath(w, 3);
  const a = place(w, 'ranger', ...t[0]), b = place(w, 'warrior', ...t[1]);
  assert.ok(apply(w, { type: 'move', id: a.id, cx: t[2][0], cy: t[2][1] }).ok);
  assert.deepEqual([a.cx, a.cy], t[2]); assert.equal(a.cd, 1); assert.equal(a.settle, 1, 'resting for a second (the screen shows it)');
  assert.ok(apply(w, { type: 'move', id: a.id, cx: t[2][0], cy: t[2][1] }).ok, 'moving onto its own tile is allowed');
  assert.ok(apply(w, { type: 'move', id: a.id, cx: t[1][0], cy: t[1][1] }).ok, 'onto your own hero: they swap');
  assert.deepEqual([a.cx, a.cy], t[1]); assert.deepEqual([b.cx, b.cy], t[2]);
  assert.equal(b.x, (t[2][0] + 0.5) * T); assert.equal(b.cd, 1); assert.equal(b.settle, 1, 'both moved, both rest');
  const road = w.path.find(([x, y]) => x >= 0 && y >= 0);
  assert.equal(apply(w, { type: 'move', id: a.id, cx: road[0], cy: road[1] }).reason, 'blocked', 'still not onto the path');
});

test('there is no selling: heroes are free', () => {
  const w = richWorld(), h = place(w, 'ranger', ...tilesNearPath(w, 1)[0]);
  assert.equal(apply(w, { type: 'sell', id: h.id }).reason, 'unknown command');
});

test('wave and auto-start', () => {
  const w = createWorld({ seed: 1 });
  assert.ok(apply(w, { type: 'wave' }).ok); assert.equal(w.phase, 'wave');
  assert.equal(apply(w, { type: 'wave' }).ok, false, 'cannot start a wave during a wave');
  const w2 = createWorld({ seed: 1 }); apply(w2, { type: 'auto', on: true });
  for (let i = 0; i < 179; i++) step(w2);
  assert.equal(w2.phase, 'build');
  step(w2); step(w2);
  assert.equal(w2.phase, 'wave', 'auto-start begins the wave after 3 seconds');
});

test('relic shop: 48 gold, then 12 more each; three different relics, stat relics at a rarity or Legendary; choosing applies the relic', () => {
  const w = richWorld();
  assert.equal(w.relicCost(), 48);
  assert.ok(apply(w, { type: 'buyRelic' }).ok);
  assert.equal(w.relicCost(), 60, 'each relic costs 12 more than the one before'); assert.equal(w.picking, true);
  assert.equal(new Set(w.pick.offers.map(o => o.relic.name)).size, 3);
  assert.ok(w.pick.offers.every(o => (o.relic.match ? o.ri === 0 : o.ri >= 0 && o.ri < RARITIES.length)), 'a stat relic at a rarity, or a Legendary one (no rarity)');
  assert.equal(step(w), false, 'the game waits while a relic is being chosen');
  for (const c of ['place', 'move', 'evolve', 'buyRelic']) assert.equal(apply(w, { type: c, hero: 'ranger', id: 1, cx: 0, cy: 0 }).reason, 'busy');
  const name = w.pick.offers[1].relic.name;
  assert.ok(apply(w, { type: 'choose', index: 1 }).ok);
  assert.equal(w.picking, false); assert.equal(w.relics[0].name, name);
  assert.equal(apply(w, { type: 'choose', index: 0 }).reason, 'no relic choice open');
});

test('rerolls: free from talents, then for gold (rising); banishes only from talents; banished relics never come back', () => {
  const plain = richWorld(); apply(plain, { type: 'buyRelic' });
  const paid = plain.pick.paid;
  let g0 = plain.gold; assert.ok(apply(plain, { type: 'reroll' }).ok, 'without talents a reroll costs gold');
  assert.equal(g0 - plain.gold, Math.round(paid * 0.25), 'a quarter of the relic price');
  g0 = plain.gold; apply(plain, { type: 'reroll' }); assert.equal(g0 - plain.gold, Math.round(paid * 0.5), 'then a quarter more each time');
  plain.gold = 0; assert.equal(apply(plain, { type: 'reroll' }).reason, 'gold', 'not enough gold');
  assert.equal(apply(plain, { type: 'banish', index: 0 }).reason, 'no banishes');
  /* The first Relics talent: +1 reroll, +1 banish. */
  const w = createWorld({ seed: 1, talents: pathTo(new Set(), 't6_relics_s') }); w.gold = 100000;
  assert.equal(w.rerolls, 1); assert.equal(w.banishes, 1);
  apply(w, { type: 'buyRelic' });
  let g = w.gold; assert.ok(apply(w, { type: 'reroll' }).ok); assert.equal(g - w.gold, 0, 'free'); assert.equal(w.rerolls, 0);
  const gone = w.pick.offers[0].relic.name;
  g = w.gold; assert.ok(apply(w, { type: 'banish', index: 0 }).ok); assert.equal(g - w.gold, 0); assert.equal(w.banishes, 0);
  assert.equal(apply(w, { type: 'banish', index: 0 }).reason, 'no banishes', 'used up');
  assert.ok(w.banned.has(gone)); assert.equal(w.pick.offers.length, 3);
  assert.equal(new Set(w.pick.offers.map(o => o.relic.name)).size, 3, 'no duplicate offers after a banish');
  apply(w, { type: 'choose', index: 0 });
  w.rerolls = 40; w.gold = 1e12;   /* test only */
  for (let i = 0; i < 40 && apply(w, { type: 'buyRelic' }).ok; i++) {
    const own = new Set(w.relics.map(r => r.name));
    assert.ok(!w.pick.offers.some(o => o.relic.name === gone)); apply(w, { type: 'reroll' }); assert.ok(!w.pick.offers.some(o => o.relic.name === gone));
    assert.ok(!w.pick.offers.some(o => o.relic.match && own.has(o.relic.name)), 'never a Legendary relic you have');
    apply(w, { type: 'choose', index: 0 });
  }
  const legend = w.relics.filter(r => relicDef(r.name).match);
  assert.equal(new Set(legend.map(r => r.name)).size, legend.length, 'no Legendary relic twice');
  assert.ok(w.relics.length > new Set(w.relics.map(r => r.name)).size, 'stat relics stack');
  for (const r of [...MATCH_RELICS, ...STAT_RELICS]) w.banned.add(r.name); w.pick = null; w.picking = false;
  const g2 = w.gold; assert.equal(apply(w, { type: 'buyRelic' }).reason, 'no relics left', 'nothing left: refused'); assert.equal(w.gold, g2, 'and not charged');
});

test('relic luck: rarer relics and Legendary ones more often; a Legendary tier with none left gives an Epic stat relic', () => {
  const [plain, lucky] = [0, 1].map(l => tierOdds(l));
  assert.ok(lucky[0] < plain[0], 'fewer Commons'); for (let i = 2; i < plain.length; i++) assert.ok(lucky[i] > plain[i], 'tier ' + i);
  assert.ok(plain[LEGENDARY_TIER] > 0.005 && plain[LEGENDARY_TIER] < 0.02, 'about 1 offer in 100 without luck');
  assert.equal(relicTier(0.9999, 0), LEGENDARY_TIER); assert.equal(relicTier(0, 0), 0);
  const w = richWorld(); w.gs.relicLuck = 1e6;   /* test only: every offer rolls Legendary */
  apply(w, { type: 'buyRelic' }); assert.ok(w.pick.offers.every(o => o.relic.match));
  apply(w, { type: 'choose', index: 0 });
  for (const r of MATCH_RELICS) w.banned.add(r.name); w.gs.relicLuck = 1e6;   /* choosing recalculated it */
  apply(w, { type: 'buyRelic' }); assert.ok(w.pick.offers.every(o => !o.relic.match && o.ri === RARITIES.length - 1), 'Epic stat relics');
  assert.ok(RELICS.some(r => r.name === 'Four-leaf clover' && r.mods(1).some(m => m.stat === 'relicLuck')), 'Four-leaf clover gives relic luck');
});

test('banishing can empty the pool without breaking anything', () => {
  const w = richWorld(); w.banishes = 99; apply(w, { type: 'buyRelic' });
  for (let i = 0; i < MATCH_RELICS.length + STAT_RELICS.length + 5; i++) apply(w, { type: 'banish', index: 0 });
  assert.ok(w.pick.offers.length <= 3);
  assert.ok(w.banned.size <= MATCH_RELICS.length + STAT_RELICS.length);
});

test('not enough gold is refused without side effects', () => {
  const w = createWorld({ seed: 1 }); w.gold = 10;
  assert.equal(apply(w, { type: 'buyRelic' }).reason, 'gold');
  assert.equal(w.relicsBought, 0); assert.equal(w.gold, 10);
});

test('unknown commands are refused', () => { assert.equal(apply(createWorld({ seed: 1 }), { type: 'teleport' }).reason, 'unknown command'); });

test('keep playing while choosing a relic: off by default the match waits; turned on it runs on, and the replay agrees', async () => {
  const { replay } = await import('../js/engine/replay.js');
  const { exportLog } = await import('../js/engine/replay.js');
  const run = on => {
    const w = createWorld({ seed: 7, lineup: ['ranger'] }), t = tilesNearPath(w, 1);
    apply(w, { type: 'place', hero: 'ranger', cx: t[0][0], cy: t[0][1] });
    if (on) assert.ok(apply(w, { type: 'playOnPick', on: true }).ok);
    apply(w, { type: 'auto', on: true }); apply(w, { type: 'wave' });
    for (let i = 0; i < 60 * 600 && w.gold < w.relicCost(); i++) step(w);   /* play until the gold buys one */
    assert.ok(apply(w, { type: 'buyRelic' }).ok, 'the gold buys one'); assert.equal(w.picking, true);
    const before = w.tick;
    for (let i = 0; i < 120; i++) step(w);
    return { w, moved: w.tick - before };
  };
  assert.equal(run(false).moved, 0, 'off: the game waits for the choice');
  const { w, moved } = run(true);
  assert.equal(moved, 120, 'on: the match carries on behind the choice');
  assert.equal(apply(w, { type: 'buyRelic' }).reason, 'busy', 'other actions still wait for the choice');
  assert.ok(apply(w, { type: 'choose', index: 0 }).ok);
  for (let i = 0; i < 30; i++) step(w);
  const r = replay(exportLog(w), { maxTicks: w.tick });
  assert.equal(r.tick, w.tick); assert.equal(r.gold, w.gold); assert.equal(r.relics.length, 1, 'the replay plays it the same way');
});
