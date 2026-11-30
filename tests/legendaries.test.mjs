/* Ultimate relics: the choice after the first boss (one card per evolved form on the map, solo and co-op) and what they do. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { HEROES, RELICS, STAGES, evolvedDef } from '../js/content/data.js';
import { LEGENDARIES, LEGENDARY } from '../js/content/legendaries.js';
import { ultRelicIcon } from '../js/game/sprites.js';
import { createWorld, step, recalc, startWave } from '../js/engine/world.js';
import { apply } from '../js/engine/commands.js';
import { applyEffect } from '../js/engine/effects.js';
import { passiveMult, extraStacks } from '../js/engine/synergy.js';
import { openLegendaries } from '../js/engine/legendaries.js';
import { openVote } from '../js/engine/match-effects.js';
import { exportLog, resume } from '../js/engine/replay.js';
import { hashWorld } from '../js/engine/hash.js';
import { richWorld, place, enemyAt, withTemp } from './helpers.mjs';

const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const FORMS = HEROES.flatMap(h => h.evolutions[0].choices.map(c => ({ hero: h.id, form: c.id })));
const freeTiles = w => { const out = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 12; x++) if (!w.pathSet.has(x + ',' + y)) out.push([x, y]); return out; };
/* Turns a placed hero into one of its forms (as the first evolution does). */
function evolveTo(w, h, form) { h.def = evolvedDef(h.def, h.base.evolutions[0].choices.find(c => c.id === form)); h.tier = 1; recalc(w); return h; }
/* A world with one hero of that form, the player's ultimate relic `id` (or none), and fixed rolls. */
function setup(form, id = form, { roll = 0.99 } = {}) {
  const hero = FORMS.find(f => f.form === form).hero, w = richWorld({ stage: 2, lineup: [hero] }), a = freeTiles(w).find(([x, y]) => x > 2 && x < 9 && y > 1 && y < 6);
  const h = evolveTo(w, place(w, hero, ...a), form);
  w.players[0].legendary = id; recalc(w); w.rng.combat.next = () => roll;
  return { w, h, at: (dx = 20, dy = 0, hp = 1e6, type = 'grunt') => enemyAt(w, h.x + dx, h.y + dy, 0, hp, type) };
}

test('27 ultimate relics, one for each evolved form, each with a text and an icon', () => {
  assert.deepEqual(Object.keys(LEGENDARIES).sort(), FORMS.map(f => f.form).sort());
  for (const l of Object.values(LEGENDARIES)) {
    assert.ok(['attack', 'ultimate'].includes(l.slot), l.id); assert.equal(l.form, l.id);
    assert.ok(l.desc.length > 20 && !/undefined|NaN/.test(l.desc), l.name); assert.ok(!RELICS.some(r => r.name === l.name), l.name + ' is not a relic name');
    assert.ok(existsSync(new URL('../assets/' + ultRelicIcon(l) + '.png', import.meta.url)), l.name + ' ' + ultRelicIcon(l));
  }
});

test('after the middle boss: one card per evolved form on the map; none without one; solo, the match waits', () => {
  for (const forms of [[], ['berserker'], ['berserker', 'coldmage'], ['berserker', 'coldmage', 'gospel']]) {
    const w = createWorld({ seed: 5, stage: 4, lineup: ['warrior', 'mage', 'priest'] }); w.gold = 1e6;
    const free = freeTiles(w); w.lineup.forEach((id, k) => { const h = place(w, id, ...free[k]); if (forms[k]) evolveTo(w, h, forms[k]); });
    w.wave = Math.round(w.stage.waves / 2) - 1; startWave(w); w.spawnLeft = 0; w.enemies.length = 0; step(w);
    assert.equal(w.phase, 'build');
    if (!forms.length) { assert.equal(w.pick, null, 'no evolved hero, no card'); continue; }
    assert.ok(w.pick.legendary); const ids = w.pick.offers.map(o => o.id); assert.deepEqual(ids, forms);
    assert.equal(step(w), false); assert.equal(apply(w, { type: 'wave' }).ok, false); assert.equal(apply(w, { type: 'buyRelic' }).ok, false);
    for (const type of ['reroll', 'banish']) assert.equal(apply(w, { type, index: 0 }).reason, 'legendary'); assert.equal(w.rerollCost(), 0);
    const gold = w.gold, last = ids.length - 1; assert.ok(apply(w, { type: 'choose', index: last }).ok); assert.equal(w.gold, gold, 'free'); assert.equal(w.legendary, ids[last]); assert.equal(w.picking, false); assert.equal(step(w), true); assert.equal(w.relics.length, 0);
    const h = w.heroes.find(x => x.def.form === ids[last]); assert.equal(h.urelic, LEGENDARIES[ids[last]]); assert.ok(w.heroes.filter(x => x !== h).every(x => !x.urelic), 'only that form has it');
    openLegendaries(w); assert.equal(w.pick, null, 'once per match');
  }
});

test('only after a boss wave that is not the last: wave 28 of a 55-wave level, none on a level with no middle boss; endless asks again', () => {
  const at = (stage, wave) => {
    const w = createWorld({ seed: 1, stage }); w.gold = 1e6; w.vote = null; evolveTo(w, place(w, w.lineup[0], ...freeTiles(w)[0]), HEROES.find(h => h.id === w.lineup[0]).evolutions[0].choices[0].id);
    w.wave = wave - 1; startWave(w); w.spawnLeft = 0; w.enemies.length = 0; step(w); return w;
  };
  assert.equal(STAGES[4].waves, 55); assert.ok(at(5, 28).pick); assert.equal(at(5, 27).pick, null); assert.equal(at(5, 29).pick, null); assert.equal(at(5, 25).pick, null);
  assert.ok(at(3, Math.round(STAGES[2].waves / 2)).pick, 'level 3 has its middle boss earlier');
  for (const wave of [12, 13, 25]) assert.equal(at(2, wave).pick, null, 'level 2: its only boss is the last wave');
  const end = STAGES.length + 1, e = at(end, 10); assert.ok(e.pick, 'endless: the first boss');
  const none = createWorld({ seed: 1, stage: end }); none.vote = null; none.gold = 1e6; none.wave = 10; openLegendaries(none); assert.equal(none.pick, null, 'no evolved hero yet');
  evolveTo(none, place(none, none.lineup[0], ...freeTiles(none)[0]), HEROES.find(h => h.id === none.lineup[0]).evolutions[0].choices[0].id);
  none.wave = 15; openLegendaries(none); assert.equal(none.pick, null); none.wave = 20; openLegendaries(none); assert.ok(none.pick, 'the next boss');
});

test('a player still choosing a relic gets the ultimate relic right after; one that opens with a vote waits its turn too', () => {
  const w = richWorld({ stage: 4, matchEffects: true }), h = place(w, 'warrior', ...freeTiles(w)[0]); evolveTo(w, h, 'sentinel'); apply(w, { type: 'buyRelic' }); const first = w.pick;
  w.wave = Math.round(w.stage.waves / 2); openLegendaries(w); assert.equal(w.pick, first); apply(w, { type: 'choose', index: 0 }); assert.ok(w.pick.legendary); assert.equal(w.picking, true);
  openVote(w); assert.ok(apply(w, { type: 'choose', index: 0 }).ok); assert.equal(w.pick, null); assert.equal(w.legendary, 'sentinel');
});

test('co-op: each player gets the cards of its own evolved heroes, and the match goes on', () => {
  const w = createWorld({ seed: 3, stage: 4, players: [{ lineup: ['warrior'] }, { lineup: ['mage', 'priest'] }, { lineup: ['rogue'] }] }), free = freeTiles(w); for (const p of w.players) p.gold = 1e4;
  for (const [k, [p, hero]] of [[0, 'warrior'], [1, 'mage'], [1, 'priest'], [2, 'rogue']].entries()) assert.ok(apply(w, { type: 'place', hero, cx: free[k][0], cy: free[k][1], p }).ok);
  for (const [h, form] of w.heroes.map((h, k) => [h, ['commander', 'firemage', 'archangel', 'assassin'][k]])) evolveTo(w, h, form);
  w.players[2].left = true; w.wave = Math.round(w.stage.waves / 2); openLegendaries(w); assert.equal(step(w), true);
  const ids = p => p.pick && p.pick.offers.map(o => o.id); assert.deepEqual(ids(w.players[0]), ['commander']); assert.deepEqual(ids(w.players[1]), ['firemage', 'archangel']); assert.equal(w.players[2].pick, null);
  apply(w, { type: 'choose', index: 0, p: 0 }); assert.deepEqual(w.players.map(p => p.legendary), ['commander', null, null]);
  apply(w, { type: 'leave', p: 1 }); assert.equal(w.players[1].pick, null); assert.equal(w.players[1].picking, false);
});

test('another form, or another player\'s hero of that form, plays without it', () => {
  const s = setup('coldmage', 'firemage'); assert.equal(s.h.urelic, null);
  const w = createWorld({ seed: 3, stage: 4, players: [{ lineup: ['mage'] }, { lineup: ['mage'] }] }), free = freeTiles(w); for (const p of w.players) p.gold = 1e4;
  for (const p of [0, 1]) apply(w, { type: 'place', hero: 'mage', cx: free[p][0], cy: free[p][1], p });
  for (const h of w.heroes) evolveTo(w, h, 'firemage'); w.players[0].legendary = 'firemage'; recalc(w); assert.ok(w.heroes[0].urelic && !w.heroes[1].urelic);
});

test('Kindling, Frostbreak, Ambush: more damage against burning, frozen or untouched enemies', () => {
  const ratio = (form, prep) => { const s = setup(form), n = setup(form, null), a = s.at(), b = n.at(); prep(a); prep(b); return passiveMult(s.h, a) / passiveMult(n.h, b); };
  assert.ok(near(ratio('firemage', e => applyEffect(e, 'burn', { t: 4, dps: 1 })), 1.5)); assert.ok(near(ratio('firemage', () => {}), 1));
  assert.ok(near(ratio('coldmage', e => applyEffect(e, 'freeze', { t: 4 })), 3)); assert.ok(near(ratio('coldmage', () => {}), 1));
  assert.ok(near(ratio('assassin', () => {}), 2)); assert.ok(near(ratio('assassin', e => { e.hp = e.max * 0.9; }), 1));
});

test('Venom blades, Toxic darts: every poison adds one more stack; Serrated edge: boomerangs always bleed', () => {
  for (const form of ['toxicologist', 'witchdoctor']) { const s = setup(form), n = setup(form, null); assert.equal(extraStacks(s.h, s.at(), 'poison') - extraStacks(n.h, n.at(), 'poison'), 1, form); }
  assert.ok(setup('boomeranger').h.s.bleedChance >= 1); assert.ok(setup('boomeranger', null).h.s.bleedChance < 1);
});

test('Martyr: the flail grows 6% per life lost instead of 3%', () => {
  const hit = id => { const s = setup('heretic', id); s.h.s = { ...s.h.s, spread: 0 }; s.w.livesStart = 20; s.w.lives = 10; const e = s.at(), b = e.hp; s.w.attack(s.h, e); return b - e.hp; };
  assert.ok(near(hit('heretic') / hit(null), 1.6 / 1.3, 1e-3));
});

test('Overcharge and Demon pact: the storm and the Greater Demon last twice as long', () => {
  const ult = (form, id) => { const s = setup(form, id), e = s.at(30); s.h.energy = s.h.s.energyMax; s.w.attackMult(s.h, e); return s; };
  const storm = id => ult('lightningmage', id).w.zones.find(z => z.type === 'storm').t; assert.ok(near(storm('lightningmage') / storm(null), 2));
  const demon = id => ult('summoner', id).h.demon.t; assert.ok(near(demon('summoner') / demon(null), 2));
});

test('matches with each ultimate relic replay exactly, and a match can be resumed while choosing', () => {
  withTemp(STAGES[3], { hpMult: 0.05, growth: 1.03, waves: 30 }, () => {
    for (const { hero, form } of FORMS) {
      const others = ['warrior', 'mage', 'priest'].filter(x => x !== hero).slice(0, 2), w = createWorld({ seed: 4, stage: 4, lineup: [hero, ...others] });
      const choice = HEROES.find(h => h.id === hero).evolutions[0].choices.findIndex(c => c.id === form);
      let resumed = false;
      const placeAll = () => { for (const id of w.lineup) if (!w.heroes.some(h => h.base.id === id)) search: for (const [x, y] of w.path.slice(3)) for (const d of [1, -1]) if (apply(w, { type: 'place', hero: id, cx: x, cy: y + d }).ok) break search; };
      for (let k = 0; k < 60 * 2000 && w.phase !== 'over' && w.wave < 28; k++) {
        if (k % 60 === 0 && w.heroes.length < 3) placeAll();
        if (w.heroes[0].tier === 0 && k % 60 === 0) apply(w, { type: 'evolve', id: w.heroes[0].id, choice });
        if (w.pick && w.pick.legendary) {
          if (!resumed) { resumed = true; assert.equal(hashWorld(resume(exportLog(w))), hashWorld(w), form + ' while choosing'); }
          apply(w, { type: 'choose', index: w.pick.offers.findIndex(o => o.id === form) });
        }
        if (w.phase === 'build') apply(w, { type: 'wave' });
        step(w);
      }
      assert.equal(w.legendary, form, form + ' wave ' + w.wave); assert.ok(w.heroes[0].urelic, form);
      assert.equal(hashWorld(resume(exportLog(w))), hashWorld(w), form);
    }
  });
});
