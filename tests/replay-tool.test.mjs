import test from 'node:test';
import assert from 'node:assert/strict';
import { playRun } from '../tools/bot.mjs';
import { walk, compare } from '../tools/replay.mjs';
import { replay } from '../js/engine/replay.js';
import { hashWorld } from '../js/engine/hash.js';
import { replayName } from '../js/game/replay-file.js';

const run = () => playRun({ seed: 2, stage: 4, lineup: ['warrior', 'ranger', 'mage'], level: 10, gear: 'common', look: false, maxTicks: 60 * 60 * 15 });

test('the replay tool plays a saved match back to the same end as the engine replay', () => {
  const r = run(), log = { game: 'test', ...r.log };
  assert.equal(hashWorld(walk(log)), hashWorld(replay(r.log)));
});

test('the replay tool lines the player up with the bot: a bot match agrees with itself on every relic and tile', () => {
  const { lines, agree } = compare(run().log);
  assert.ok(agree.relics[1] > 0 && agree.relics[0] === agree.relics[1], JSON.stringify(agree));
  assert.ok(agree.tiles[1] > 0 && agree.tiles[0] === agree.tiles[1], JSON.stringify(agree));
  assert.ok(lines.some(l => /^Relic: took /.test(l.text)) && lines.some(l => /^Place /.test(l.text)));
});

test('a replay from another engine version is refused with a clear reason', () => {
  assert.throws(() => walk({ ...run().log, ver: -1 }), /engine version/);
});

test('a saved replay is named after the level and how it ended', () => {
  const name = replayName({}, { stage: { code: '5-5' }, won: true, wave: 55 }, new Date('2026-11-29T10:20:00Z'));
  assert.equal(name, 'replay-5-5-won-2026-11-29-10-20.json');
});
