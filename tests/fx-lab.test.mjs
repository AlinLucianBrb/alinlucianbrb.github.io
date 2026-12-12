/* The effects lab (index.html?lab, js/game/fx-lab.js): every hero and form is on its panel with an ultimate the engine knows,
   and every effect on its list is one that plays once on the board. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom } from './fake-dom.mjs';

installFakeDom();
globalThis.localStorage ||= { getItem: () => null, setItem() {} };
const { LAB_FORMS, LAB_EFFECTS, LAB_PROFILE, labDef, effectOpts } = await import('../js/game/fx-lab.js');
const { HEROES } = await import('../js/content/data.js');
const { ULTIMATES } = await import('../js/engine/ultimates.js');
const { USES } = await import('../js/game/pixelfx.js');

test('the lab lists every hero and every form, each with an ultimate the engine knows', () => {
  assert.equal(LAB_FORMS.length, HEROES.reduce((n, h) => n + 1 + h.evolutions[0].choices.length, 0));
  for (const f of LAB_FORMS) { const d = labDef(f); assert.ok(ULTIMATES[d.ultimate], d.name + ': ' + d.ultimate); }
  assert.equal(new Set(LAB_FORMS.map(f => labDef(f).name)).size, LAB_FORMS.length, 'every name once');
});

test('the lab plays only effects that play once on the board, never a shot or one that stays', () => {
  assert.ok(LAB_EFFECTS.length > 40);
  for (const k of LAB_EFFECTS) { assert.ok(USES[k].layer, k); assert.notEqual(USES[k].fps, 0, k); }
  for (const k of ['portal', 'torch', 'ultReady', 'buffAura', 'fireShot', 'claim']) assert.ok(!LAB_EFFECTS.includes(k), k);
  const o = effectOpts('moonburst', labDef(LAB_FORMS[0]));
  assert.ok(Array.isArray(o.box), 'the moon\'s burst gets its ground box as the game gives it');
});

test('the lab\'s player has every level open and nothing that needs the server', () => {
  assert.ok(LAB_PROFILE.levels_cleared >= 999);
  assert.deepEqual(LAB_PROFILE.equipment, {});
  assert.equal(LAB_PROFILE.lineup.length, 3);
});
