/* The explorer (tools/explore.mjs): a short run finds no problems, and its checks do notice a broken world. The long run is
   `npm run explore` (and `node tools/explore.mjs 200 5` for a wide one). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { explore, checkWorld, missing, catalog, report } from '../tools/explore.mjs';
import { createWorld, step } from '../js/engine/world.js';
import { apply } from '../js/engine/commands.js';
import { MATCH_RELICS } from '../js/content/match-relics.js';
import { tilesNearPath } from './helpers.mjs';

test('a short explorer run (solo, co-op, endless, every command) finds no problems', () => {
  const cov = explore({ matches: 4, seed: 2, maxTicks: 60 * 60 * 6 });
  assert.equal(cov.matches, 4);
  assert.deepEqual(cov.problems, [], report(cov));
  assert.ok(cov.waves > 10, 'it plays: ' + cov.waves + ' waves');
  for (const c of ['place', 'evolve', 'buyRelic', 'choose', 'wave']) assert.ok(cov.commands[c] > 0, c + ' was used');
  assert.ok(Object.keys(cov.offered).length > 5, 'relics were offered');
});

test('the checks notice a broken world: a number that is not a number, negative gold, a relic owned twice', () => {
  const w = createWorld({ seed: 1, stage: 1, lineup: ['warrior'] });
  const t = tilesNearPath(w, 1)[0];
  apply(w, { type: 'place', hero: 'warrior', cx: t[0], cy: t[1] });
  for (let i = 0; i < 10; i++) step(w);
  assert.deepEqual(checkWorld(w), []);
  const h = w.heroes[0], p = w.players[0];
  h.s.attackDamage = NaN; p.gold = -5; p.relics.push({ ...MATCH_RELICS[0] }, { ...MATCH_RELICS[0] });
  const bad = checkWorld(w).join(' | ');
  assert.match(bad, /attackDamage is NaN/); assert.match(bad, /gold -5/); assert.match(bad, /owns a Legendary relic twice/);
});

test('the report lists what never came up, against every list in the game', () => {
  const cat = catalog();
  assert.equal(cat.relics.length, MATCH_RELICS.length);
  assert.ok(cat.forms.length >= 27 && cat.upgrades.length >= 2 * cat.forms.length);
  const none = missing({ commands: {}, relics: {}, forms: {}, upgrades: {}, legendaries: {}, effects: {}, maps: {}, gamble: {}, tiles: {}, ultimates: {}, offered: {} });
  assert.deepEqual(none.relics, cat.relics); assert.deepEqual(none.commands, cat.commands);
});
