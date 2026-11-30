/* Each kind of reward has its own label and colour (js/content/sources.js), and the other tables use them. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { SOURCES } from '../js/content/sources.js';
import { RARITIES } from '../js/content/data.js';
import { LEGENDARY_RELIC } from '../js/content/match-relics.js';
import { LEGENDARY } from '../js/content/legendaries.js';

test('sources: every kind has a label; Legendary relics, ultimate relics and boons have their own colours', () => {
  for (const k of ['relic', 'legendary', 'ultimate', 'boon', 'upgrade']) assert.ok(SOURCES[k] && SOURCES[k].label, k);
  assert.equal(LEGENDARY_RELIC.color, SOURCES.legendary.color);
  assert.equal(LEGENDARY.color, SOURCES.ultimate.color);
  const own = [SOURCES.legendary.color, SOURCES.ultimate.color, SOURCES.boon.color];
  assert.equal(new Set(own).size, 3);
  for (const c of own) assert.ok(!RARITIES.some(r => r.color === c), c + ' is not a rarity colour');
});
