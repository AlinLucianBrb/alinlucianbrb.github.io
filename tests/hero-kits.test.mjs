/* What each hero and form does (js/content/hero-kits.js), and the relics that need it: offered only for the heroes (and the
   evolution path) that have it. Also the Nov 30 fixes: Rhythm on the Shaman's chain, basic-attack relics on imps and totems,
   bleed counts for Cruel Streak. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { DAMAGE_ROLL, PAY_FOR_HEROES, HEROES, STAGES, RELICS } from '../js/content/data.js';
import { TESTING } from '../js/content/rules.js';
import { KITS, KIT_EFFECTS, kitOf } from '../js/content/hero-kits.js';
import { relicDef } from '../js/content/match-relics.js';
import { createWorld, step, recalc } from '../js/engine/world.js';
import { apply, relicFits } from '../js/engine/commands.js';
import { giveRelic } from '../js/engine/relics.js';
import { damageBonus } from '../js/engine/procs.js';
import { bookEntries } from '../js/game/relic-book.js';
import { tilesNearPath } from './helpers.mjs';

const FORMS = HEROES.flatMap(h => [{ hero: h.id, form: null, id: h.id }, ...h.evolutions[0].choices.map(c => ({ hero: h.id, form: c.id, id: c.id }))]);

/* One hero alone (every effect on an enemy is its own) for a few waves of tough enemies. relic: a relic definition to give it;
   mods: extra modifiers; watch(w): called every step. Returns the hero. */
function play(f, { relic = null, mods = [], waves = 3, hp = 20, watch = null } = {}) {
  const roll = DAMAGE_ROLL.on, pay = PAY_FOR_HEROES.on, all = TESTING.unlockAll, mult = STAGES[3].hpMult;
  DAMAGE_ROLL.on = false; PAY_FOR_HEROES.on = false; TESTING.unlockAll = false; STAGES[3].hpMult = (mult || 1) * hp;
  try {
    const w = createWorld({ seed: 7, stage: 4, lineup: [f.hero] }), p = w.players[0]; p.gold = 1e6; w.lives = 999;
    const t = tilesNearPath(w, 40).slice(2), at = t[Math.floor(t.length / 3)];
    const r = apply(w, { type: 'place', hero: f.hero, cx: at[0], cy: at[1] }), h = w.heroes.find(x => x.id === r.id);
    if (f.form) { h.level = 15; assert.ok(apply(w, { type: 'evolve', id: h.id, choice: h.base.evolutions[0].choices.findIndex(c => c.id === f.form) }).ok); }
    if (relic) giveRelic(w, p, relic, 0);
    if (mods.length) h.mods.push(...mods);
    recalc(w);
    for (let k = 0; k < waves; k++) {
      if (w.pick) apply(w, { type: 'choose', index: 0 });
      w.vote = null; apply(w, { type: 'wave' });
      for (let n = 0; n < 7200 && w.phase === 'wave'; n++) { step(w); if (watch) watch(w); }
    }
    return h;
  } finally { DAMAGE_ROLL.on = roll; PAY_FOR_HEROES.on = pay; TESTING.unlockAll = all; STAGES[3].hpMult = mult; }
}

test('every hero and form has a kit, and its effects are the ones it really puts on enemies', () => {
  for (const f of FORMS) {
    assert.ok(KITS[f.id], f.id + ' has a kit');
    const seen = new Set();
    play(f, { waves: 5, watch: w => { for (const e of w.enemies) if (e.fx) for (const id in e.fx) if (KIT_EFFECTS.includes(id)) seen.add(id); } });
    assert.deepEqual([...seen].sort(), KITS[f.id].filter(x => KIT_EFFECTS.includes(x)).sort(), f.id);
  }
});

test('multishot: the forms whose attack hits more enemies with the targets stat', () => {
  for (const f of FORMS) {
    const a = play(f, { hp: 200 }).dealt, b = play(f, { hp: 200, mods: [{ stat: 'targets', type: 'flat', value: 2, scope: ['all'] }] }).dealt;
    assert.equal(b > a * 1.01, KITS[f.id].includes('multishot'), f.id);
  }
});

test('kits count groups and the path: a hero with no path counts as every form it could become', () => {
  const hero = id => HEROES.find(h => h.id === id);
  assert.ok(kitOf(hero('mage')).has('multishot') && !kitOf(hero('warrior')).has('dot'));
  const fits = (name, lineup, paths = {}) => relicFits(relicDef(name), { lineup, paths });
  /* ailments and damage over time (bleed counts) */
  for (const name of ['Cruel Streak', 'Pestilence', 'Embers']) {
    assert.ok(fits(name, ['warrior']), name + ': a Warrior with no path could be a Berserker');
    assert.ok(fits(name, ['warrior'], { warrior: 'berserker' }), name + ': Berserker (bleed)');
    assert.ok(!fits(name, ['warrior'], { warrior: 'commander' }), name + ': not a Commander');
    assert.ok(!fits(name, ['priest']), name + ': no Priest form');
  }
  assert.ok(fits('Cruel Streak', ['mage'], { mage: 'coldmage' }) && !fits('Pestilence', ['mage'], { mage: 'coldmage' }), 'chill is an ailment, not damage over time');
  /* minions follow the path */
  for (const name of ['Pack leader', 'Feral haste', 'Hunting instinct', 'Savage bite']) {
    assert.ok(fits(name, ['shaman'], { shaman: 'totemist' }), name + ': Totemist');
    assert.ok(!fits(name, ['shaman'], { shaman: 'earthcaller' }), name + ': not an Earthcaller');
  }
  /* the element relics follow what the forms do */
  assert.ok(fits('Permafrost', ['druid'], { druid: 'lunar' }) && fits('Permafrost', ['shaman'], { shaman: 'totemist' }) && !fits('Permafrost', ['mage'], { mage: 'firemage' }), 'Permafrost: chilling heroes');
  assert.ok(!fits('Split bolt', ['druid'], { druid: 'lunar' }) && fits('Split bolt', ['druid']), 'Split bolt: bolts only');
  assert.ok(fits('Spreading flames', ['shaman'], { shaman: 'totemist' }), 'the flame totem burns');
  assert.ok(!fits('Rot', ['rogue'], { rogue: 'toxicologist' }) && fits('Rot', ['rogue', 'warlock'], { rogue: 'toxicologist', warlock: 'summoner' }), 'Rot: poison and corruption');
  assert.ok(fits('Conductor', ['shaman'], { shaman: 'totemist' }), 'the Totemist burns and shocks');
});

test('the relic book lists only the heroes a relic with needs helps', () => {
  const book = bookEntries(), heroes = name => book.find(e => e.name === name).heroes;
  assert.deepEqual(heroes('Permafrost'), ['mage', 'druid', 'shaman']);
  assert.ok(!heroes('Pestilence').includes('priest') && heroes('Pestilence').includes('warrior'));
  assert.ok(!heroes('Cruel Streak').includes('priest'));
  assert.ok(book.find(e => e.name === 'Embers').offered.includes('damage over time'));
  assert.ok(!heroes('Split bolt').includes('shaman'));
});

test('Rhythm works for the Shaman (his chain lightning has a target); imps and totems take the basic-attack relics', () => {
  const rhythm = relicDef('Rhythm');
  for (const id of ['shaman', 'summoner', 'totemist']) {
    const f = FORMS.find(x => x.id === id), a = play(f, { hp: 200 }).dealt, b = play(f, { hp: 200, relic: rhythm }).dealt;
    assert.ok(b > a * 1.01, id + ' with Rhythm: ' + a.toFixed(0) + ' -> ' + b.toFixed(0));
  }
});

test('Cruel Streak counts bleed', () => {
  const w = createWorld({ seed: 1, stage: 1 }), h = { s: {} }, e = { hp: 50, max: 100, fx: { bleed: { t: 2, dps: 1 } } };
  assert.equal(damageBonus(w, h, e, { cruel: 0.04 }, false), 1.04);
  assert.ok(RELICS.length);
});

test('chill is cold only: other slows are a plain slow that Permafrost does not count, but "slowed" checks do', async () => {
  const { EFFECTS } = await import('../js/engine/effects.js');
  const { hasAny } = await import('../js/engine/synergy.js');
  assert.equal(EFFECTS.slow.kind, 'slow'); assert.equal(EFFECTS.slow.speedMult, EFFECTS.chill.speedMult);
  assert.ok(hasAny({ fx: { slow: { t: 1 } } }, ['chill', 'freeze', 'slow']));
});
