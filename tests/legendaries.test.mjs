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
import { ZONES } from '../js/engine/zones.js';
import { shove } from '../js/engine/kits/paladin.js';
import { openLegendaries } from '../js/engine/legendaries.js';
import { openVote } from '../js/engine/match-effects.js';
import { exportLog, resume } from '../js/engine/replay.js';
import { hashWorld } from '../js/engine/hash.js';
import { richWorld, place, enemyAt, withTemp, nearestPathD } from './helpers.mjs';

const near = (a, b, e = 1e-6) => Math.abs(a - b) < e;
const FORMS = HEROES.flatMap(h => h.evolutions[0].choices.map(c => ({ hero: h.id, form: c.id })));
const freeTiles = w => { const out = []; for (let y = 0; y < 6; y++) for (let x = 0; x < 14; x++) if (!w.pathSet.has(x + ',' + y)) out.push([x, y]); return out; };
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

/* Fires the hero's ultimate at an enemy `dx` px away (no spread on hits). */
function ult(form, id, dx = 30) {
  const s = setup(form, id); s.h.s = { ...s.h.s, spread: 0 }; const e = s.at(dx);
  s.h.energy = s.h.s.energyMax; s.w.attackMult(s.h, e); return { ...s, e };
}
const buff = (h, id) => (h.buffs || []).find(b => b.id === id);
/* An enemy standing still on the path at the point closest to the hero (stepping the world keeps it there). */
const onPath = s => { const p = nearestPathD(s.w, s.h.x, s.h.y); const e = enemyAt(s.w, 0, 0, p.d); s.h.s = { ...s.h.s, range: Math.max(s.h.s.range, p.dist + 40) }; return e; };
const steps = (w, n, until) => { for (let k = 0; k < n && !(until && until()); k++) step(w); };

test('damage forms: Rampage, Overcharge, Alpha wolf, Full moon, Razor wind, Demon pact hit harder or more often', () => {
  const fr = id => buff(ult('berserker', id).h, 'frenzy');
  assert.equal(fr('berserker').mods[0].value, 1); assert.ok(near(fr('berserker').t - fr(null).t, 2)); assert.equal(fr(null).mods[0].value, 0.5);
  const storm = id => ult('lightningmage', id).w.zones.find(z => z.type === 'storm');
  assert.ok(near(storm(null).every / storm('lightningmage').every, 2)); assert.ok(near(storm('lightningmage').t, storm(null).t));
  assert.ok(near(ult('animalic', 'animalic').h.rage / ult('animalic', null).h.rage, 2));
  const moon = id => ult('lunar', id).w.zones.find(z => z.type === 'moonfall');
  assert.ok(near(moon('lunar').scale / moon(null).scale, 2)); assert.ok(near(moon('lunar').r / moon(null).r, 1.5));
  const orbit = id => ult('boomeranger', id).w.projs.find(p => p.type === 'orbit');
  assert.ok(near(orbit('boomeranger').scale / orbit(null).scale, 1.5)); assert.ok(near(orbit(null).rehit / orbit('boomeranger').rehit, 2));
  assert.ok(near(ult('summoner', 'summoner').h.demon.t / ult('summoner', null).h.demon.t, 2));
});

test('damage forms: Thousand cuts, Wrath of heaven, Ignition deal more; Zealotry makes Heresy stronger; Potent brew', () => {
  const dealt = (form, id) => { const s = ult(form, id); return s.e.max - s.e.hp; };
  assert.ok(near(dealt('assassin', 'assassin') / dealt('assassin', null), 2, 1e-3));
  assert.ok(near(dealt('archangel', 'archangel') / dealt('archangel', null), 2, 1e-3));
  assert.ok(dealt('firemage', 'firemage') > 0); assert.equal(dealt('firemage', null), 0);
  const heresy = id => buff(ult('heretic', id).h, 'heresy').mods[0].value;   /* it pays a life: the paid value */
  assert.equal(heresy('heretic'), 1.5); assert.equal(heresy(null), 1);
  const pool = id => { const s = ult('toxicologist', id); steps(s.w, 300, () => s.w.zones.some(z => z.type === 'poisonpool')); return s.w.zones.find(z => z.type === 'poisonpool'); };
  const a = pool('toxicologist'), b = pool(null); assert.ok(near(a.r / b.r, 2)); assert.equal(a.brew, 2); assert.equal(b.brew, undefined);
});

test('support forms: Battle standard reaches further and adds speed; Choir and Dark covenant widen the aura; Dark covenant hexes harder', () => {
  const rally = id => { const s = setup('commander', id), o = s.at(300); s.w.heroes.push({ ...s.h, id: 999, x: s.h.x + 300, y: s.h.y, buffs: [] }); const far = s.w.heroes.at(-1);
    s.h.energy = s.h.s.energyMax; s.w.attackMult(s.h, o); return { me: buff(s.h, 'rally'), far: buff(far, 'rally') }; };
  const r = rally('commander'), n = rally(null);
  assert.ok(r.far && !n.far); assert.ok(r.me.mods.some(m => m.stat === 'speed') && !n.me.mods.some(m => m.stat === 'speed'));
  for (const [form, wider] of [['incantation', 0.5], ['occult', 0.3]]) { const s = setup(form); s.at(20); steps(s.w, 120, () => s.h.widen > 0); assert.ok(near(s.h.widen, wider), form); }
  const hex = id => { const s = setup('occult', id), e = onPath(s); steps(s.w, 120, () => e.fx && e.fx.hex); return e.fx.hex.more || 0; };
  assert.ok(near(hex('occult'), 0.15)); assert.equal(hex(null), 0);
  const choir = id => { const s = setup('incantation', id); s.at(20); steps(s.w, 120, () => buff(s.h, 'hymn')); return buff(s.h, 'choir'); };
  assert.ok(choir('incantation') && !choir(null));
});

test('support forms: Spirit totems bless the heroes near them', () => {
  const spirit = id => { const s = setup('totemist', id); onPath(s); steps(s.w, 900, () => buff(s.h, 'spirit')); return buff(s.h, 'spirit'); };
  const b = spirit('totemist'); assert.ok(b && b.mods.some(m => m.stat === 'damage') && b.mods.some(m => m.stat === 'speed')); assert.equal(spirit(null), undefined);
});

test('control forms: Bulwark, Long winter, Snare traps, Impale and Quake hold enemies longer', () => {
  const s = setup('sentinel'), e = s.at(20), z = { type: 'barrier', owner: s.h, x: e.x, y: e.y, t: 0.01, stun: LEGENDARIES.sentinel.stun, held: [e] };
  ZONES.barrier.update(s.w, z, 0.1); assert.ok(e.fx && e.fx.stun && near(e.fx.stun.t, 1.5));
  const cold = id => { const s = ult('coldmage', id); for (let i = 0; i < 200 && s.w.zones.some(z => z.type === 'nova'); i++) ZONES.nova.update(s.w, s.w.zones.find(z => z.type === 'nova'), 1 / 60) || s.w.zones.splice(s.w.zones.findIndex(z => z.type === 'nova'), 1); return s.e.fx; };   /* the wave reaches it (zones.js nova) */
  assert.ok(near(cold('coldmage').freeze.t, 2.5)); assert.ok(near(cold('coldmage').chill.t, 5.5)); assert.ok(near(cold(null).freeze.t, 1)); assert.ok(!cold(null).chill);
  const traps = id => ult('hunter', id).w.zones.filter(z => z.type === 'trap');
  assert.ok(traps('hunter').every(z => z.root === 3)); assert.ok(traps(null).every(z => !z.root)); assert.equal(traps('hunter')[0].scale, traps(null)[0].scale);
  const shoved = id => { const s = setup('crusader', id), e = enemyAt(s.w, 0, 0, s.w.path.length * 32 * 0.5); shove(s.w, s.h, e, null); return e.fx || {}; };
  assert.ok(shoved('crusader').slow && !shoved('crusader').chill, 'a plain slow, not a cold chill'); assert.ok(!shoved(null).slow);
  const quake = id => ult('earthcaller', id).e.fx || {};
  assert.ok(quake('earthcaller').stun); assert.ok(!quake(null).stun);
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
