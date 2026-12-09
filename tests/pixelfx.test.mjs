/* Pixel effects (js/game/pixelfx.js): the uses of Patch's pixelfx block, set in code with the block's controls. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync } from 'node:fs';
import { PAL } from '../js/vendor/pixelfx/core/index.js';
import { MODS, USES, WEATHER, SIZE, MAX, board, playOn, keepOn, clearBoard, tickBoard } from '../js/game/pixelfx.js';

const all = [...Object.values(USES), ...Object.values(WEATHER.zone), ...Object.values(WEATHER.map)];

test('every use sets the block\'s controls: an effect the game copied, a palette, speed, size, no stand-in character', () => {
  for (const u of all) {
    assert.ok(MODS[u.effect], u.effect);
    assert.ok(existsSync('js/vendor/pixelfx/fx/' + u.effect + '.js'), u.effect + ' copied');
    assert.ok(u.palette === 'own' || PAL[u.palette], u.effect + ' palette ' + u.palette);
    assert.ok(u.speed >= 0.1 && u.speed <= 3, u.effect + ' speed');
    assert.equal(u.character, false); assert.equal(u.mirror, false); assert.ok(u.seed >= 1 && u.seed <= 9999);
  }
  for (const u of Object.values(USES)) assert.ok(SIZE[u.size], u.effect + ' size');
});

test('js/vendor/pixelfx holds the library\'s core, its licence and only the effects the game uses', () => {
  assert.ok(existsSync('js/vendor/pixelfx/LICENSE') && existsSync('js/vendor/pixelfx/core/index.js'));
  const copied = readdirSync('js/vendor/pixelfx/fx', { recursive: true }).map(String).map(f => f.split(String.fromCharCode(92)).join('/'))
    .filter(f => f.endsWith('.js') && !f.split('/').pop().startsWith('_')).map(f => f.slice(0, -3)).sort();
  assert.deepEqual(copied, Object.keys(MODS).sort());
});

test('on the board: one-shots end, a use with "every" plays on the same enemy at most that often, the portal and torches stay', () => {
  clearBoard();
  const e = {}, f = {};
  assert.ok(playOn('crit', 0, 0, 20, e)); assert.equal(playOn('crit', 0, 0, 20, e), null, 'too soon on the same enemy'); assert.ok(playOn('crit', 0, 0, 20, f));
  keepOn('portal', 0, 0);
  for (let i = 0; i < MAX + 5; i++) playOn('orb', i, 0);
  assert.equal(board.length, MAX); assert.ok(board.some(p => p.kept), 'the portal stays when the list is full');
  for (let i = 0; i < 40; i++) tickBoard(0.25);
  assert.deepEqual(board.map(p => p.use.effect), ['arcane/portal'], 'the bursts ended, the portal loops on');
  clearBoard(); assert.equal(board.length, 0);
});

test('GitHub Pages serves the library\'s _lib.js files: .nojekyll is there (Jekyll skips files starting with _)', () => {
  assert.ok(existsSync('.nojekyll'));
});
