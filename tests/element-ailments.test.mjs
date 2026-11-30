/* Every elemental hit can cause its ailment (Nov 30): fire burns, cold chills, lightning shocks, toxic poisons, shadow corrupts,
   5% of the time, 25% on a crit, on top of the hero's own chance. Gems give penetration instead of ailment chances. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { ELEMENT_AILMENTS, ELEMENT_CHANCE } from '../js/content/combat.js';
import { GEM_TYPES } from '../js/content/gems.js';
import { RELICS } from '../js/content/data.js';
import { recalc } from '../js/engine/world.js';
import { richWorld, place, enemyAt, tilesNearPath } from './helpers.mjs';

/* A Warrior (physical) with 10 added damage of `type`, rolls fixed at `roll`; crit: always crits. Returns the enemy's effects after one hit. */
function hitWith(type, roll, { crit = false } = {}) {
  const w = richWorld({ stage: 2, lineup: ['warrior'] }), [cx, cy] = tilesNearPath(w, 1)[0], h = place(w, 'warrior', cx, cy);
  h.mods.push({ stat: type + 'Damage', type: 'flat', value: 10, scope: ['all'] }, { stat: 'critChance', type: 'flat', value: crit ? 1 : -1, scope: ['all'] });
  recalc(w); w.rng.combat.next = () => roll;
  const e = enemyAt(w, h.x + 20, h.y); w.attack(h, e, 1);
  return e.fx || {};
}

test('each element causes its ailment 5% of the time, 25% on a crit', () => {
  assert.deepEqual(ELEMENT_AILMENTS, { fire: 'burn', cold: 'chill', lightning: 'shock', toxic: 'poison', shadow: 'corruption' });
  assert.deepEqual([ELEMENT_CHANCE.hit, ELEMENT_CHANCE.crit], [0.05, 0.25]);
  for (const [type, id] of Object.entries(ELEMENT_AILMENTS)) {
    assert.ok(hitWith(type, 0.04)[id], type + ' at 4%');
    assert.ok(!hitWith(type, 0.06)[id], type + ' not at 6%');
    assert.ok(hitWith(type, 0.2, { crit: true })[id], type + ' crit at 20%');
    assert.ok(!hitWith(type, 0.3, { crit: true })[id], type + ' crit not at 30%');
  }
  assert.ok(!hitWith('physical', 0)?.bleed && !hitWith('holy', 0).burn, 'physical and holy have no element ailment');
});

test('gems and relics give no ailment chances any more', () => {
  for (const t in GEM_TYPES) for (const s of GEM_TYPES[t].stats) assert.ok(!/Chance$/.test(s.stat) || s.stat === 'critChance', t + ': ' + s.stat);
  for (const r of RELICS) for (const m of (r.mods ? r.mods(1) : [])) assert.ok(!/^(bleed|poison|burn|shock|freeze|root|corruption)Chance$/.test(m.stat), r.name);
  assert.equal(GEM_TYPES.toxic.stats[1].stat, 'toxicPen'); assert.equal(GEM_TYPES.shadow.stats[1].stat, 'shadowPen');
});
