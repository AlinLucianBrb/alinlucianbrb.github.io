/* js/game/juice.js: the code-drawn game feel (no drawing here, only its bookkeeping). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JUICE, onKill, onUltimate, onExplode, tick, clear, shakeOffset, _juice } from '../js/game/juice.js';

const enemy = (type, boss = false) => ({ type, x: 100, y: 100, d: 0, def: { boss } });

test('Spirit is the death style Alin picked', () => assert.equal(JUICE.death, 'spirit'));

test('a death leaves pieces that are gone within a second, and a boss shakes the screen', () => {
  clear();
  onKill(enemy('runner'), 20, 40, -1, 1);
  assert.ok(_juice().parts.length > 3);
  assert.equal(_juice().st.shake, 0, 'a small enemy does not shake the screen');
  for (let i = 0; i < 60; i++) tick(1 / 60, 1 / 60);
  assert.equal(_juice().parts.length, 0);
  onKill(enemy('boss', true), 30, 70, 1, 1);
  assert.ok(_juice().st.shake > 0);
  for (let i = 0; i < 90; i++) tick(1 / 60, 1 / 60);
  assert.equal(_juice().st.shake, 0, 'the shake dies away');
  assert.deepEqual(shakeOffset(), [0, 0]);
});

test('every death style works, and fewer pieces are made at x3', () => {
  for (const style of ['shatter', 'spirit', 'impact']) {
    JUICE.death = style;
    clear(); onKill(enemy('grunt'), 20, 50, -1, 1); const x1 = _juice().parts.length;
    clear(); onKill(enemy('grunt'), 20, 50, -1, 3); const x3 = _juice().parts.length;
    assert.ok(x1 > 0 && x3 < x1, style + ': ' + x1 + ' then ' + x3);
  }
  JUICE.death = 'spirit';
  clear();
});

test('ultimates and explosions shake a little, less when sped up; the pieces are capped', () => {
  clear(); onUltimate({ x: 0, y: 0 }, '#c7ced6', 1); const s1 = _juice().st.shake;
  clear(); onUltimate({ x: 0, y: 0 }, '#c7ced6', 3); const s3 = _juice().st.shake;
  assert.ok(s1 > s3 && s3 > 0);
  clear();
  for (let i = 0; i < 500; i++) onExplode(0, 0, 1);
  assert.ok(_juice().parts.length <= 700);
  clear();
});

import { onHit, watch, onLevelUp, onEvolve, onCoin, onEscape } from '../js/game/juice.js';
import { TYPE_HIT, SPIRIT, AIL_LOOK } from '../js/game/juice-looks.js';
import { AILMENTS } from '../js/content/combat.js';

test('every damage type has a hit spray and a Spirit colour; every ailment heroes cause has a look or a drawing', () => {
  for (const t of ['physical', 'fire', 'cold', 'toxic', 'lightning', 'holy', 'shadow', 'arcane']) { assert.ok(TYPE_HIT[t], t); assert.ok(SPIRIT[t], t); }
  for (const id in AILMENTS) assert.ok(AIL_LOOK[id] || ['freeze', 'root'].includes(id), id);
});

test('a hit sprays its type once, not again for every arrow of a volley', () => {
  clear();
  const e = enemy('grunt'), body = () => ({ lift: 20, h: 50 });
  onHit(e, 'fire', body, 1); const once = _juice().parts.length;
  assert.ok(once >= 2);
  onHit(e, 'fire', body, 1); onHit(e, 'fire', body, 1);
  assert.equal(_juice().parts.length, once);
  clear();
});

test('burning enemies give off flames, a boss arriving shakes the screen once', () => {
  clear();
  const e = enemy('grunt'); e.fx = { burn: { t: 3 } };
  for (let i = 0; i < 60; i++) { watch([e], 1 / 60, 1, () => ({ lift: 20, h: 50 })); }
  assert.ok(_juice().parts.some(p => p.kind === 'flame'));
  clear();
  const b = enemy('boss', true);
  watch([b], 1 / 60, 1, () => ({ lift: 30, h: 70 })); const s = _juice().st.shake;
  assert.ok(s > 0);
  watch([b], 1 / 60, 1, () => ({ lift: 30, h: 70 }));
  assert.equal(_juice().st.shake, s, 'only on its arrival');
  clear();
});

test('level-ups, evolutions, coins and lost lives make their pieces', () => {
  clear();
  onLevelUp({ x: 0, y: 0 }, 1); assert.ok(_juice().parts.some(p => p.kind === 'pillar'));
  clear(); onEvolve({ x: 0, y: 0 }, '#8be28b', 1); assert.ok(_juice().parts.filter(p => p.kind === 'ring').length === 2 && _juice().st.shake > 0);
  clear(); onCoin(enemy('runner'), 20, 1); assert.ok(_juice().parts.some(p => p.kind === 'coin'));
  clear(); onEscape(); assert.ok(_juice().st.hurt > 0);
  tick(1, 1); assert.equal(_juice().st.hurt, 0);
  clear();
});
