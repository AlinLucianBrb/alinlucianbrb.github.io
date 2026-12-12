/* Relic offers: only relics that do something for the match's heroes (their chosen path, or any form with no path),
   economy and gate relics always. Bulk order (cheaper evolutions) is gone. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { apply, relicFits } from '../js/engine/commands.js';
import { RELICS } from '../js/content/data.js';
import { MATCH_RELICS, relicDef } from '../js/content/match-relics.js';
import { richWorld, place } from './helpers.mjs';

/* Every relic offered over many picks, for a lineup and its paths (with a lot of relic luck, so most offers are Legendary). */
function offered(lineup, paths = {}) {
  const w = richWorld({ seed: 9, lineup, paths }), seen = new Set();
  let t; for (let cx = 4; !t && cx < 12; cx++) for (let cy = 2; cy < 6; cy++) if (!w.pathSet.has(cx + ',' + cy)) t = [cx, cy];
  place(w, lineup[0], ...t);
  for (let i = 0; i < 25 && (w.players[0].gs.relicLuck = 5) && apply(w, { type: 'buyRelic' }).ok; i++) { for (const o of w.pick.offers) seen.add(o.relic.name); apply(w, { type: 'choose', index: 0 }); }
  return seen;
}

test('Bulk order (cheaper evolutions) is no longer a relic', () => {
  assert.ok(!RELICS.some(r => r.name === 'Bulk order'));
});

test('a Berserker-path Warrior is offered no element or minion relics, but still the gold ones', () => {
  const seen = offered(['warrior'], { warrior: 'berserker' });
  for (const name of ['Wildfire', 'Conductor', 'Permafrost', 'Rot', 'Swarm', 'Alpha']) assert.ok(!seen.has(name), name);
  assert.ok(seen.has('Hazard Pay') || seen.has('Bounty Board') || seen.has('Fever'), 'gold relics still come');
  assert.ok([...seen].every(n => relicFits(relicDef(n), { lineup: ['warrior'], paths: { warrior: 'berserker' } })));
});

test('relics for some heroes: every tag they need (Conductor: fire and lightning; Thunderhead: lightning)', () => {
  const fits = (name, lineup, paths = {}) => relicFits(relicDef(name), { lineup, paths });
  assert.ok(fits('Spreading flames', ['mage'], { mage: 'firemage' })); assert.ok(!fits('Spreading flames', ['mage'], { mage: 'lightningmage' }));
  assert.ok(fits('Conductor', ['mage']), 'a Mage with no path could be either'); assert.ok(!fits('Conductor', ['mage'], { mage: 'firemage' }), 'fire alone is not enough');
  assert.ok(fits('Thunderhead', ['mage'], { mage: 'lightningmage' })); assert.ok(!fits('Thunderhead', ['warrior']));
  assert.equal(MATCH_RELICS.length, 27); assert.equal(new Set(MATCH_RELICS.map(r => r.name)).size, 27);
});

test('with no path chosen, a relic counts if it helps any of the hero\'s forms', () => {
  const r = RELICS.find(x => x.name === 'Fine arrows');   /* projectiles: the Commander throws his sword */
  assert.ok(relicFits(r, { lineup: ['warrior'], paths: {} }), 'any Warrior form');
  assert.ok(!relicFits(r, { lineup: ['warrior'], paths: { warrior: 'berserker' } }), 'not for a Berserker');
  assert.ok(relicFits(r, { lineup: ['warrior'], paths: { warrior: 'commander' } }), 'for a Commander');
});

test('a Fire Mage gets no melee relics; a caster team gets the spell ones', () => {
  const mage = { lineup: ['mage'], paths: { mage: 'firemage' } };
  for (const name of ['Quick hands', 'Whetstone']) assert.ok(!relicFits(RELICS.find(r => r.name === name), mage), name);
  assert.ok(relicFits(RELICS.find(r => r.name === 'Arcane focus'), mage));
});

test('offers follow the heroes on the map, not the whole lineup; an evolved hero counts only as its form', () => {
  const w = richWorld({ seed: 4, lineup: ['warrior', 'mage'] }), p = w.players[0];
  const fits = name => relicFits(RELICS.find(r => r.name === name), p, w);
  assert.ok(fits('Arcane focus'), 'nothing placed yet: the lineup (a Mage) counts');
  let t; for (let cx = 4; !t && cx < 12; cx++) for (let cy = 2; cy < 6; cy++) if (!w.pathSet.has(cx + ',' + cy)) t = [cx, cy];
  const h = place(w, 'warrior', ...t);
  assert.ok(!fits('Arcane focus'), 'only the Warrior on the map: no spell relics');
  assert.ok(fits('Fine arrows'), 'a basic Warrior with no path could still become a Commander (projectile)');
  h.level = 15; assert.ok(apply(w, { type: 'evolve', id: h.id, choice: 0 }).ok);   /* Berserker */
  assert.ok(!fits('Fine arrows'), 'evolved: only the Berserker counts');
  assert.ok(fits('Prospector'), 'economy relics always');
});


test("the Mage: with no path, fire, cold and lightning relics; with a path, only its element's", () => {
  const fits = (name, paths = {}) => relicFits(relicDef(name), { lineup: ['mage'], paths });
  for (const name of ['Spreading flames', 'Permafrost', 'Thunderhead', 'Conductor']) assert.ok(fits(name), name + ' with no path');
  const only = { firemage: ['Spreading flames'], coldmage: ['Permafrost'], lightningmage: ['Thunderhead'] };
  for (const form in only) for (const name of ['Spreading flames', 'Permafrost', 'Thunderhead', 'Conductor'])
    assert.equal(fits(name, { mage: form }), only[form].includes(name), form + ': ' + name);
});
