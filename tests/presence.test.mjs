/* What lives round each evolved form (js/game/fx/presence.js): live effects in place of the ones painted into the sprites. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESENCE, AURA_OF_FORM, hasBack, placeOf } from '../js/game/fx/presence.js';
import { HERO_ANIM } from '../js/game/sprites.js';
import { MODS, USES } from '../js/game/pixelfx.js';
import { createFx, createFrame, clearFrame } from '../js/vendor/pixelfx/core/index.js';
import { toPicture } from '../js/game/picture.js';

const [W, H] = AURA_OF_FORM.meta.size, [OX, OY] = AURA_OF_FORM.meta.origin;
function look(form, part, times, more = {}) {
  const fx = createFx(AURA_OF_FORM, { x: OX, y: OY, aim: { form, part, foot: HERO_ANIM[form].foot, flip: false, frame: -1, hit: 9, id: 1, ...more } }), f = createFrame(W, H);
  let t = 0;
  return times.map(at => { while (t < at) { fx.update(0.05); t += 0.05; } clearFrame(f); fx.draw(f, 'back'); fx.draw(f, 'front'); const px = new Uint8ClampedArray(W * H * 4); toPicture(f, px); return px; });
}
const lit = px => { let n = 0, sx = 0; for (let i = 3; i < px.length; i += 4) if (px[i] > 60) { n++; sx += ((i >> 2) % W) - OX; } return [n, n ? sx / n : 0]; };

test('every form whose sprite had painted effects has its own, and it is registered at the hero\'s pixel size', () => {
  for (const id of ['assassin', 'coldmage', 'earthcaller', 'firemage', 'gospel', 'heretic', 'incantation', 'infernalist', 'lightningmage', 'lunar', 'naturist', 'occult', 'summoner', 'witchdoctor', 'toxicologist', 'totemist', 'archangel']) {
    assert.ok(PRESENCE[id] && PRESENCE[id].length, id);
    assert.ok(HERO_ANIM[id].form && HERO_ANIM[id].id === id, id + ' is an evolved form');
  }
  assert.equal(MODS['game/presence'], AURA_OF_FORM); assert.equal(USES.presence.size, 'small');
});
test('each shows something at any moment, and nothing is drawn behind a form that says it has no back', () => {
  for (const id of Object.keys(PRESENCE)) {
    const front = look(id, 'front', [1.5, 3, 5.2]), back = look(id, 'back', [1.5, 3, 5.2]);
    front.forEach((px, i) => assert.ok(lit(px)[0] + lit(back[i])[0] > 12, id + ' at moment ' + i));
    if (!hasBack(id)) for (const px of back) assert.equal(lit(px)[0], 0, id);
  }
});
test('it is mirrored with the hero', () => {
  const a = lit(look('firemage', 'front', [2])[0])[1], b = lit(look('firemage', 'front', [2], { flip: true })[0])[1];
  assert.ok(Math.abs(a + b) < 4, `${a} and ${b}`);
});
test('a staff\'s effect follows it through a swing, and hides where the staff can\'t be seen', () => {
  const moon = PRESENCE.lunar.find(s => s.tip);
  assert.deepEqual(placeOf('lunar', moon, -1), moon.at); assert.notDeepEqual(placeOf('lunar', moon, 3), moon.at);
  assert.equal(placeOf('infernalist', PRESENCE.infernalist[0], 2), null);
  const ice = PRESENCE.totemist.find(s => s.off); assert.deepEqual(placeOf('totemist', ice, -1), [ice.at[0] + ice.off[0], ice.at[1] + ice.off[1]]);
});
test('it flares when he attacks', () => {
  assert.ok(lit(look('firemage', 'front', [2], { hit: 0.1 })[0])[0] > lit(look('firemage', 'front', [2])[0])[0]);
});
