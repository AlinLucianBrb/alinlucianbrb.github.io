/* Copying a match in memory (js/engine/snapshot.js): the copy is the same match, plays on the same as the original with the
   same commands, and is independent of it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { cloneWorld } from '../js/engine/snapshot.js';
import { createWorld, step } from '../js/engine/world.js';
import { apply } from '../js/engine/commands.js';
import { hashWorld } from '../js/engine/hash.js';
import { ENDLESS } from '../js/content/data.js';
import { playRun } from '../tools/bot.mjs';
import { tilesNearPath } from './helpers.mjs';

/* Plays both on for `secs`, starting waves, and checks they stay the same. */
function together(a, b, secs) {
  for (let i = 0; i < secs * 60; i++) for (const g of [a, b]) { if (g.phase === 'build' && !g.vote) apply(g, { type: 'wave' }); if (g.vote && !(0 in g.vote.votes)) apply(g, { type: 'vote', index: 0 }); step(g); }
  assert.equal(hashWorld(b), hashWorld(a));
}

test('a copy made in the middle of a wave is the same match and plays on the same', () => {
  const w = playRun({ seed: 4, stage: 12, lineup: ['mage', 'warlock', 'druid'], form: 'summoner,lunar', paths: true, level: 40, gear: 'epic', effects: true, shop: true, maxTicks: 9000 }).world;
  for (let i = 0; i < 6000 && w.enemies.length < 2; i++) { if (w.phase === 'build' && !w.vote) apply(w, { type: 'wave' }); if (w.vote && !(0 in w.vote.votes)) apply(w, { type: 'vote', index: 0 }); step(w); }
  assert.ok(w.enemies.length >= 2, 'enemies on the map');
  const c = cloneWorld(w);
  assert.equal(hashWorld(c), hashWorld(w));
  together(w, c, 90);
});

test('the copy is independent: what happens in it does not touch the original', () => {
  const w = playRun({ seed: 2, stage: 5, lineup: ['warrior', 'ranger', 'mage'], level: 20, gear: 'rare', maxTicks: 12000 }).world;
  const before = hashWorld(w), c = cloneWorld(w);
  c.gold += 5000; c.heroes[0].s.damage = 1e6; c.enemies.length = 0; c.relics.push({ name: 'Executioner', r: 0 });
  for (let i = 0; i < 600; i++) step(c);
  assert.equal(hashWorld(w), before);
  assert.notEqual(c.players[0], w.players[0]);
  assert.equal(c.heroes[0].base, w.heroes[0].base, 'the content is shared, not copied');
});

test('a copy carries the path previews\' echoes, co-op players and an endless map', () => {
  /* a hero taken as a path starts with its form's preview (an echo built on the hero) */
  const w = playRun({ seed: 5, stage: 6, lineup: ['ranger', 'shaman'], form: 'hunter,totemist', paths: true, level: 15, gear: 'common', maxTicks: 5000 }).world;
  const c = cloneWorld(w);
  const echo = c.heroes.find(h => h.echo);
  assert.ok(echo, 'the Totemist preview has an echo'); assert.equal(Object.getPrototypeOf(echo.echo), echo, 'the echo is built on the copied hero');
  together(w, c, 60);
  /* co-op */
  const co = createWorld({ seed: 3, stage: 2, players: [{ lineup: ['warrior'] }, { lineup: ['mage'] }] });
  const t = tilesNearPath(co, 2);
  apply(co, { type: 'place', hero: 'warrior', cx: t[0][0], cy: t[0][1], p: 0 }); apply(co, { type: 'place', hero: 'mage', cx: t[1][0], cy: t[1][1], p: 1 });
  apply(co, { type: 'wave', p: 0 }); apply(co, { type: 'wave', p: 1 });
  for (let i = 0; i < 900; i++) step(co);
  const cc = cloneWorld(co);
  assert.equal(cc.players.length, 2); assert.equal(cc.players[1].gold, co.players[1].gold);
  assert.equal(cc.gold, co.gold, 'the world\'s player-one fields read the copied player');
  together(co, cc, 30);
  /* endless, after the map vote */
  const en = createWorld({ seed: 9, stage: ENDLESS[0].n, lineup: ['ranger'] });
  if (en.vote) apply(en, { type: 'vote', index: 1 });
  const tt = tilesNearPath(en, 1)[0]; apply(en, { type: 'place', hero: 'ranger', cx: tt[0], cy: tt[1] });
  for (let i = 0; i < 1200; i++) { if (en.phase === 'build') apply(en, { type: 'wave' }); step(en); }
  const ec = cloneWorld(en);
  assert.equal(ec.mapEffect, en.mapEffect);
  together(en, ec, 60);
});

test('only a recorded world can be copied', () => {
  assert.throws(() => cloneWorld(createWorld({ seed: 1, stage: 1, lineup: ['warrior'], record: false })), /log/);
});
