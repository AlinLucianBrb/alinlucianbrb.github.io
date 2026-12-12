import test from 'node:test';
import assert from 'node:assert/strict';
import { playRun, talentsFor, STRATEGIES } from '../tools/bot.mjs';
import { pointsFor, NODES, canAllocate } from '../js/content/talents.js';
import { STAGES, PAY_FOR_HEROES, evolvedDef } from '../js/content/data.js';
import { MATCH_RELICS } from '../js/content/match-relics.js';
import { matchRelicValue, legendaryValue, effectValue, spotsFor } from '../tools/balance/smart.mjs';
import { createWorld } from '../js/engine/world.js';
import { replay, exportLog } from '../js/engine/replay.js';
import { hashWorld } from '../js/engine/hash.js';

test('bot talents use exactly the available points and are a legal set', () => {
  for (const level of [1, 3, 8, 20]) {
    const t = talentsFor(level, 'trio'), alloc = new Set();
    assert.equal(t.length, Math.min(pointsFor(level), NODES.size));
    for (const id of t) { assert.ok(canAllocate(alloc, NODES.get(id)), id); alloc.add(id); }
  }
});

test('the bot finishes a run for every strategy and the result is consistent', () => {
  for (const strategy of Object.keys(STRATEGIES)) {
    const { result, log } = playRun({ seed: 1, stage: 1, strategy });
    assert.equal(result.over, true, strategy + ' should finish');
    assert.ok(result.waves >= 1 && result.waves <= STAGES[0].waves);
    if (result.won) assert.ok(result.waves === STAGES[0].waves && result.lives > 0, strategy + ': a win reaches the last wave with lives left');
    else assert.ok(result.lives === 0 || result.waves === STAGES[0].waves, strategy + ': a loss runs out of lives, or the final boss got through');
    assert.equal(log.commands.filter(c => c.type === 'place').length, STRATEGIES[strategy].length, 'each hero placed once');
  }
});

/* A guard rail, not a balance target: if level 1 suddenly becomes unwinnable or trivial, something broke. */
test('level 1 at player level 1 is a real challenge: a full team can win it, one hero alone cannot', tc => {
  PAY_FOR_HEROES.on = true; tc.after(() => { PAY_FOR_HEROES.on = false; });   /* as in a real match: heroes cost gold */
  /* Tuned (Nov 11) so the weakest tenth of teams clears it a bit more than half the time (npm run balance:tune). */
  const wins = (lineup, form = '') => { let n = 0; for (let seed = 1; seed <= 6; seed++) if (playRun({ seed, stage: 1, lineup, form, paths: !!form }).result.won) n++; return n; };
  const strong = wins(['warrior', 'ranger', 'mage']);
  const alone = wins(['ranger']);   /* one hero alone: it should not be enough */
  assert.ok(strong >= 1, 'the classic trio can win (' + strong + ' of 6)');
  assert.ok(alone <= 3, 'a single hero rarely wins (' + alone + ' of 6)');
});

test('bot talents follow the team: its combat tracks first (the most heroes of a type sooner), then Energy, then match helpers', () => {
  const fire = talentsFor(10, ['mage', 'warlock', 'paladin'], { mage: 'firemage', warlock: 'infernalist', paladin: 'heretic' });
  assert.ok(fire.slice(0, 5).every(id => /^t6_(spell|fire)_/.test(id)), fire.slice(0, 5).join(' '));
  assert.ok(fire.some(id => id.startsWith('t6_fire_')));
  const melee = talentsFor(10, ['warrior', 'rogue', 'paladin']);
  assert.ok(melee.slice(0, 10).every(id => /^t6_(melee|physical)_/.test(id)), melee.join(' '));
  const all = talentsFor(100, 'trio');
  assert.equal(all.length, 100);
  const order = talentsFor(100, 'trio').map(id => id.split('_')[1]);
  assert.ok(order.indexOf('energy') < order.indexOf('training') && order.indexOf('training') < order.indexOf('loot'), order.join(' '));
});

test('the smart bot values match relics, legendaries and effects by the team', () => {
  const fireRun = playRun({ seed: 2, stage: 1, lineup: ['mage'], form: 'firemage', paths: true, level: 10, maxTicks: 60 * 60 }).world;
  const iceRun = playRun({ seed: 2, stage: 1, lineup: ['mage'], form: 'coldmage', paths: true, level: 10, maxTicks: 60 * 60 }).world;
  const wild = MATCH_RELICS.find(r => r.name === 'Spreading flames'), perma = MATCH_RELICS.find(r => r.name === 'Permafrost');
  assert.ok(matchRelicValue(fireRun, wild) > 5, 'fire relics: any Mage before it evolves (its fusion bolt is part fire)');
  assert.ok(matchRelicValue(iceRun, perma) > 5);
  assert.equal(legendaryValue(fireRun, 'firemage'), 0, 'not before it evolves');
  const mage = fireRun.heroes[0], def = mage.def; mage.def = evolvedDef(def, def.evolutions[0].choices.find(c => c.id === 'firemage'));
  assert.ok(legendaryValue(fireRun, 'firemage') > 5 && legendaryValue(fireRun, 'coldmage') === 0, 'only the ultimate relic of a form on the map'); mage.def = def;
  assert.ok(effectValue(fireRun, 'glass') > 0 && effectValue(fireRun, 'bloodmoney') < 0);
});

test('a smart run with match effects and the shop uses them, and plays back the same', () => {
  const r = playRun({ seed: 5, stage: 12, lineup: ['mage', 'warrior', 'ranger'], level: 30, gear: 'rare', effects: true, shop: true }), w = r.world;   /* seed 5: on the 14x6 roads (Dec 12) seed 3 lost before it could buy a tile */
  assert.ok(w.tiles.length > 0 && w.tiles.every(t => t.effect === 'greed'), 'Greed tiles under the heroes');
  assert.ok(w.relics.length >= 4 && w.legendary, 'relics and a legendary');
  assert.ok(w.wave < 15 || w.effects.length > 0, 'voted for a match effect');
  assert.ok(w.heroes.some(h => h.tier >= 2), 'took a level-30 upgrade');
  assert.equal(hashWorld(replay(r.log)), hashWorld(w));
});

test('a match relic can be a starting relic (the balance relic test), once', () => {
  const w = createWorld({ seed: 1, stage: 5, lineup: ['warrior'], relics: [{ name: 'Lone wolf', ri: 2 }, { name: 'Lone wolf', ri: 2 }, { name: 'Nope', ri: 0 }] });
  assert.deepEqual(w.relics.map(r => [r.name, r.r]), [['Lone wolf', 0]]);
  assert.ok(w.mods.some(m => m.source === 'Lone wolf' && m.stat === 'lone' && m.value === 1));
  assert.equal(hashWorld(replay(exportLog(w))), hashWorld(w));
});

test('the benchmark: a fixed set of runs over every act, scored by how far they get (and lives kept on a win)', async () => {
  const { benchJobs, runScore, summarize, BENCH_LEVELS, BENCH_TEAMS, BENCH_SEEDS } = await import('../tools/bench.mjs');
  const jobs = benchJobs();
  assert.equal(jobs.length, BENCH_LEVELS.length * BENCH_TEAMS.length * BENCH_SEEDS.length);
  assert.ok(jobs.every(j => j.opts.shop === (j.stage >= 11) && j.opts.effects === (j.stage >= 16)), 'the shop from act 3, effects from act 4');
  assert.deepEqual(benchJobs({ opt: { look: false } }).map(j => j.opts.look), jobs.map(() => false));
  assert.equal(runScore({ stage: 5, cleared: 27.5, won: false, lives: 0 }), 50);
  assert.equal(runScore({ stage: 5, cleared: 55, won: true, lives: 12 }), 112);
  const s = summarize([{ key: 'a', stage: 5, cleared: 55, won: true, lives: 10 }, { key: 'b', stage: 5, cleared: 0, won: false, lives: 0, error: 'x' }]);
  assert.equal(s.score, 55); assert.equal(s.errors, 1); assert.equal(s.levels[5].wins, 1);
});

test('three skills: weak (the first bot), average (no look ahead) and strong; the old names still work', async () => {
  const { SKILLS } = await import('../tools/bot.mjs');
  assert.deepEqual(Object.keys(SKILLS), ['weak', 'average', 'strong']);
  const o = { seed: 3, stage: 2, lineup: ['warrior', 'ranger'], level: 5, gear: 'common' };
  const h = r => hashWorld(r.world);
  assert.equal(h(playRun({ ...o, skill: 'average' })), h(playRun({ ...o, look: false })), 'average: the strong bot without look ahead');
  assert.equal(h(playRun({ ...o, skill: 'weak' })), h(playRun({ ...o, skill: 'simple' })));
  assert.equal(h(playRun({ ...o, skill: 'smart' })), h(playRun(o)));
  assert.throws(() => playRun({ ...o, skill: 'great' }), /no skill/);
});

test('the smart bot tries its relic choices ahead (look) and plays a run with it and without', () => {
  const a = playRun({ seed: 6, stage: 3, lineup: ['warrior', 'ranger', 'mage'], level: 8, gear: 'common' });
  const b = playRun({ seed: 6, stage: 3, lineup: ['warrior', 'ranger', 'mage'], level: 8, gear: 'common', look: false });
  for (const r of [a, b]) { assert.ok(r.world.relics.length > 0); assert.equal(hashWorld(replay(r.log)), hashWorld(r.world)); }
});

test('the smart bot never ranks a tile the map does not allow building on', () => {
  const w = createWorld({ seed: 1, stage: 25, lineup: ['mage'], talents: [] });
  assert.ok(w.noBuild.size > 0);
  const spots = spotsFor(w, 200);
  assert.ok(spots.length > 0 && spots.every(s => !w.noBuild.has(s.cx + ',' + s.cy)));
});

test('a plan for the bot: relics it always or never takes, talent tracks first, the tile under its carry', () => {
  assert.ok(talentsFor(10, 'trio', {}, ['economy']).slice(0, 5).every(id => /^t6_economy_/.test(id)));
  const base = { seed: 2, stage: 13, lineup: ['warrior', 'ranger', 'mage'], level: 20, gear: 'rare', look: false, shop: true, maxTicks: 60 * 60 * 12 };
  const no = playRun({ ...base, avoid: ['Reckless', 'Executioner', 'Momentum'] });
  assert.ok(no.world.relics.length > 0 && !no.world.relics.some(r => ['Reckless', 'Executioner', 'Momentum'].includes(r.name)));
  const c = playRun({ ...base, carryTile: 'conduit' });
  assert.ok(c.world.tiles.length > 0 && c.world.tiles[0].effect === 'conduit');
  assert.equal(hashWorld(replay(c.log)), hashWorld(c.world));
});
