/* The role tests (tools/roles.mjs) and the crowd-control measure they use (held, tools/balance/collect.mjs). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ROLE_PAIRS, FORMS, roleOf, roleJobs, roleTable, climbTable, CLIMB } from '../tools/roles.mjs';
import { STAGES } from '../js/content/data.js';
import { attach } from '../tools/balance/collect.mjs';
import { createWorld, step } from '../js/engine/world.js';
import { spawnEnemy } from '../js/engine/enemies.js';
import { applyEffect } from '../js/engine/effects.js';

test('every damage form is in exactly one pair, and every form has a role', () => {
  const inPairs = ROLE_PAIRS.flat();
  assert.deepEqual([...inPairs].sort(), FORMS.filter(f => roleOf(f) === 'damage').sort());
  assert.equal(FORMS.length, 27);
  for (const r of ['damage', 'support', 'control']) assert.ok(FORMS.some(f => roleOf(f) === r), r);
});

test('a form never joins a pair that has its hero; each pair also plays alone', () => {
  const jobs = roleJobs({ quick: true });
  for (const j of jobs) assert.equal(new Set(j.opts.lineup).size, j.opts.lineup.length, j.key);
  assert.equal(jobs.filter(j => !j.form).length, ROLE_PAIRS.length);
  assert.ok(!jobs.some(j => j.form === 'firemage' && j.pair === 'berserker+firemage'));
});

test('the table compares each team with its pair alone', () => {
  const run = (form, score, dmg, held) => ({ form, pair: 'berserker+firemage', stage: 13, seed: 1, won: false, cleared: score * 0.4, held,
    heroes: [{ form: 'berserker', damage: dmg, byWave: [dmg / 2, dmg] }, { form: 'firemage', damage: dmg, byWave: [dmg / 2, dmg] }, ...(form ? [{ form, damage: 100, byWave: [50, 80, 100] }] : [])] });
  const [row] = roleTable([run(null, 50, 100, 0.1), run('coldmage', 60, 120, 0.3)]);   /* pair damage compared at wave 2, the last both cleared */
  assert.equal(row.form, 'coldmage'); assert.equal(row.role, 'control');
  assert.ok(row.adds > 0); assert.equal(row.pair, 20); assert.equal(row.held, 20); assert.equal(row.share, +(100 / 340 * 100).toFixed(1));
});

test('the climb table compares each form with the average form of the same pair, level and seed', () => {
  const run = (form, seed, cleared) => ({ form, pair: 'berserker+firemage', stage: 13, seed, won: false, cleared, held: 0,
    heroes: [{ form: 'berserker', damage: 100 }, { form: 'firemage', damage: 100 }, { form, damage: 200 }] });
  /* seed 2 is a harder seed for everyone: it cancels out */
  const t = climbTable([run('coldmage', 1, 30), run('occult', 1, 32), run('coldmage', 2, 20), run('occult', 2, 22)]);
  const G = STAGES.find(s => s.n === 13).growth * CLIMB.growth, by = Object.fromEntries(t.map(x => [x.form, x]));
  assert.equal(t[0].form, 'occult');
  assert.equal(by.occult.power, +(100 * (G - 1)).toFixed(1), 'one wave further: one wave of growth tougher');
  assert.equal(by.coldmage.power, +(100 * (1 / G - 1)).toFixed(1));
  assert.equal(by.occult.se, 0); assert.equal(by.occult.share, 50);
  const jobs = roleJobs({ quick: true, climb: true }), j = jobs[0], st = STAGES.find(s => s.n === j.stage);
  assert.equal(j.overrides.stages[j.stage].growth, st.growth * CLIMB.growth);
});

test('held counts the time crowd control takes from the enemies', () => {
  const held = stun => {
    const w = createWorld({ seed: 1, stage: 1 }), rec = attach(w);
    w.phase = 'wave';
    const e = spawnEnemy(w, 'grunt');
    for (let t = 0; t < 120; t++) { if (stun && t === 10) applyEffect(e, 'stun', { t: 1 }); step(w); rec.tick(); }
    return rec.finish().held;
  };
  assert.ok(held(false) < 0.02, 'an enemy walking freely: ' + held(false));
  assert.ok(held(true) > 0.3, 'stunned half the time: ' + held(true));
});
