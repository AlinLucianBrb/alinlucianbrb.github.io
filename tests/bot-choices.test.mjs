/* The bot's choices that changed on Dec 1 (v0.97.1): gambling, gold relics against rising relic prices, extra lives. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { GAMBLE_PER_RELIC } from '../tools/bot.mjs';
import { goldRelicValue, offerValue, LOOKAHEAD, lookAhead } from '../tools/balance/smart.mjs';
import { RELICS } from '../js/content/data.js';
import { richWorld } from './helpers.mjs';

test('a relic by gambling costs about half a gamble (Dec 12 odds: the jackpot pays most of it back)', () => {
  assert.ok(Math.abs(GAMBLE_PER_RELIC - 0.5) < 1e-9, String(GAMBLE_PER_RELIC));
});

test('gold relics are worth a lot early and little late, as relics get dearer', () => {
  const w = richWorld({ stage: 6 }), p = w.players[0];
  w.wave = 3; const early = goldRelicValue(w, 'Tax collector', 1);
  w.wave = 45; p.relicsBought = 50; const late = goldRelicValue(w, 'Tax collector', 1);
  assert.ok(early > 4 * late, early + ' vs ' + late);
  w.wave = w.maxWave; assert.equal(goldRelicValue(w, 'Compound interest', 1), 0, 'nothing on the last wave');
});

test('extra lives are worth little while none are being lost', () => {
  const w = richWorld({ stage: 6 }), gate = { relic: RELICS.find(r => r.name === 'Reinforced gate'), ri: 0 };
  const calm = offerValue(w, gate);
  w.lives = 5; assert.ok(offerValue(w, gate) > 5 * calm);
  assert.ok(LOOKAHEAD.calmWaves >= 1);
});

test('ranged minion heroes stand with the team, like a curse support', async () => {
  const { supportKind } = await import('../tools/balance/smart.mjs');
  const { HEROES } = await import('../js/content/data.js');
  const form = id => HEROES.flatMap(h => h.evolutions[0].choices).find(c => c.id === id);
  assert.equal(supportKind(form('summoner')), 'team');
  assert.equal(supportKind(form('totemist')), 'team');
  assert.equal(supportKind(form('animalic')), null, 'wolves fight by the druid');
  assert.equal(supportKind(form('occult')), 'curse');
});

test('a Four-leaf clover is worth more early, and less once luck is already high', async () => {
  const { cloverValue } = await import('../tools/balance/smart.mjs');
  const w = richWorld({ stage: 6 }), p = w.players[0];
  w.wave = 5; p.relicsBought = 3; const early = cloverValue(w, 0.5);
  p.gs.relicLuck = 4; const lucky = cloverValue(w, 0.5);
  p.gs.relicLuck = 0; w.wave = w.maxWave - 1; p.relicsBought = 40; const late = cloverValue(w, 0.5);
  assert.ok(early > 0 && early > lucky && early > late, [early, lucky, late].join(' '));
  w.wave = w.maxWave; assert.equal(cloverValue(w, 0.5), 0, 'no buys left');
});

/* v0.98.1: a summoned boss is only called when the copy that summons it loses no more lives than the one that does not. */
test('the look ahead says how many lives each try lost', () => {
  const w = richWorld({ stage: 1 });   /* no heroes: the first wave gets through */
  const { lost } = lookAhead(w, [() => true, () => false], null, { seconds: 60, toBoss: false });
  assert.ok(lost[0] > 0, 'an empty board loses lives: ' + lost[0]);
  assert.equal(lost[1], Infinity, 'a try that could not be made');
});
