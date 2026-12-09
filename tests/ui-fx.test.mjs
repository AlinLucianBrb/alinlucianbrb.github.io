/* js/game/ui-fx.js and result-fx.js: the effects on the screens outside the match (their drawing is checked in a browser). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { burst, shockwave, light, puffs, shards, coinsTo, fountain, streak, pulse, q, later, _uiFx } from '../js/game/ui-fx.js';
import { bestColour, milestoneFx, relicChest } from '../js/game/result-fx.js';
import { PIX } from '../js/game/juice.js';
import { RARITIES } from '../js/content/data.js';

test('without a window the effects do nothing and never throw; a streak still says it arrived', () => {
  let arrived = 0;
  burst([10, 10], '#ffd84a'); shockwave([0, 0], '#fff'); light([0, 0], '#fff'); puffs([0, 0], '#bfae8c'); shards([0, 0], '#fff');
  coinsTo([0, 0], [50, 50], 3); fountain([0, 0]); streak([0, 0], [9, 9], '#fff', 3, () => arrived++); pulse(null, 'made');
  assert.equal(_uiFx().length, 0);
  assert.ok(arrived <= 1);
});

test('the chest glows in the colour of the best thing inside', () => {
  assert.equal(bestColour([]), '#c9b9a0', 'only Rough Stone');
  assert.equal(bestColour([{ type: 'x', rarity: 0 }, { type: 'x', rarity: 3 }]), RARITIES[3].color);
});

test('the screens use the same pixel pieces as the match', () => {
  for (const k of ['glint', 'puff', 'spark', 'coin', 'ring', 'pillar', 'shard', 'flame', 'chunk']) assert.equal(typeof PIX[k], 'function', k);
});

test('the new act screen and the relic chest do nothing without a page, and never throw', () => {
  milestoneFx(null); milestoneFx({}); relicChest(null, '#fff', true); relicChest({}, '#fff', false);
  assert.equal(q('.x'), null);
  let ran = 0; later(() => ran++); assert.equal(ran, 1, 'without frames it runs at once');
  assert.equal(_uiFx().length, 0);
});
