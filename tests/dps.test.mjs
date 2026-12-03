/* The three-part test (tools/dps.mjs): damage, buffs and crowd control of one form, against enemies that cannot die. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { dpsOf, buffOf, ccOf } from '../tools/dps.mjs';
import { applyFormTuning, FORM_TUNING } from '../js/content/data.js';

test('the DPS test: area forms lead in a crowd, a form tuned up deals more, instant kills are left out', () => {
  try {
    assert.ok(dpsOf('lunar', 'crowd') > 3 * dpsOf('lunar', 'single'), 'moonlight hits the whole crowd');
    const base = dpsOf('alchemist', 'single');
    applyFormTuning({ ...FORM_TUNING, alchemist: 2 * (FORM_TUNING.alchemist || 1) });
    const r = dpsOf('alchemist', 'single') / base;
    assert.ok(r > 1.6 && r < 2.4, 'twice the number: about twice the damage, ' + r.toFixed(2));
    applyFormTuning(FORM_TUNING);
    assert.ok(dpsOf('gospel', 'crowd') < 1e6, 'Conversion takes a whole enemy: not counted');
  } finally { applyFormTuning(FORM_TUNING); }
});

test('the buff and crowd-control parts: auras and curses raise the others, slows take walking time', () => {
  assert.ok(buffOf('incantation') > 0.05, 'the Hymn speeds up the heroes around it');
  assert.ok(buffOf('occult') > 0.05, 'Hex: enemies take more');
  assert.ok(Math.abs(buffOf('marksman')) < 0.05, 'a plain damage form gives the others nothing');
  assert.ok(ccOf('lunar') > 0.05, 'moonlight slows the enemies it beams'); assert.ok(ccOf('marksman') < 0.001, 'a form with no crowd control takes no time');
});
