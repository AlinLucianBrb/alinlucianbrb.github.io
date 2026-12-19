/* js/game/juice.js: the code-drawn game feel (no drawing here, only its bookkeeping). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JUICE, onKill, onUltimate, onExplode, tick, clear, shakeOffset, _juice, ULT_WIND, squashOf, hopOf, GAMBLE_BOX, setGoldAt, takeCoins } from '../js/game/juice.js';
import { board as fxBoard, clearBoard, tickBoard, CAPS } from '../js/game/pixelfx.js';
CAPS.on = true;   /* these tests check the caps (off in the game for now, Dec 13); one test below turns them off */
import { STOMP } from '../js/game/fx/boss-arrive.js';
import { TEAR as SPLIT_TEAR } from '../js/game/fx/split.js';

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
  /* the shake waits for the wind-up (ULT_WIND, real time: shorter when sped up) */
  clear(); onUltimate({ x: 0, y: 0 }, '#c7ced6', 1); assert.equal(_juice().st.shake, 0, 'not during the wind-up'); tick(0, ULT_WIND); const s1 = _juice().st.shake;
  clear(); onUltimate({ x: 0, y: 0 }, '#c7ced6', 3); tick(0, ULT_WIND / 3); const s3 = _juice().st.shake;
  assert.ok(s1 > s3 && s3 > 0);
  clear();
  for (let i = 0; i < 500; i++) onExplode(0, 0, 1);
  assert.ok(_juice().parts.length <= 700);
  clear();
});

import { onHit, watch, onLevelUp, onEvolve, onCoin, onEscape } from '../js/game/juice.js';
import { TYPE_HIT, SPIRIT, AIL_LOOK, TRAIL } from '../js/game/juice-looks.js';
import { AILMENTS } from '../js/content/combat.js';

test('every damage type has a hit spray and a Spirit colour; every ailment heroes cause has a look or a drawing', () => {
  for (const t of ['physical', 'fire', 'cold', 'toxic', 'lightning', 'holy', 'shadow']) { assert.ok(TYPE_HIT[t], t); assert.ok(SPIRIT[t], t); }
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
  clearBoard(); for (let i = 0; i < 60; i++) { watch([e], 1 / 60, 1, () => ({ lift: 20, h: 50 })); tickBoard(1 / 60); }
  assert.equal(fxBoard.filter(p => p.use.effect === 'game/burn').length, 1, 'flames lick up it (fx/ailments.js), again every so often');
  e.fx = { freeze: { t: 1 } }; watch([e], 1 / 60, 1, () => ({ lift: 20, h: 50 })); e.fx = null; watch([e], 1 / 60, 1, () => ({ lift: 20, h: 50 }));
  assert.equal(fxBoard.filter(p => p.use.effect === 'game/freeze').length, 1, 'thawing: the ice falls away'); clearBoard();
  clear();
  const b = enemy('boss', true), arrivals = () => fxBoard.filter(p => p.use.effect === 'game/boss-arrive').length;
  clearBoard(); watch([b], 1 / 60, 1, () => ({ lift: 30, h: 70 }));
  assert.equal(_juice().st.shake, 0, 'the shake builds after it'); tick(0, STOMP + 0.01); assert.ok(_juice().st.shake > 0.3, 'the stomp');
  watch([b], 1 / 60, 1, () => ({ lift: 30, h: 70 }));
  assert.equal(arrivals(), 1, 'only on its arrival'); clearBoard();
  clear();
});

test('level-ups, evolutions, coins and lost lives make their pieces', () => {
  clear();
  onLevelUp({ x: 0, y: 0 }, 1); assert.ok(_juice().parts.some(p => p.kind === 'pillar'));
  clear(); onEvolve({ x: 0, y: 0 }, '#8be28b', 1); assert.ok(_juice().parts.filter(p => p.kind === 'ring').length === 2 && _juice().st.shake > 0);
  clear(); onCoin(enemy('runner'), 20, 1); assert.ok(_juice().parts.some(p => p.kind === 'coin'));
  clear(); for (let i = 0; i < 12; i++) onCoin(enemy('runner'), 20); assert.equal(_juice().parts.filter(p => p.kind === 'coin').length, 12, 'one coin for every paying kill, never skipped');
  clear(); onEscape(); assert.ok(_juice().st.hurt > 0);
  tick(1, 1); assert.equal(_juice().st.hurt, 0);
  clear();
});

import { onExecute, onSummon, onSlam, onSanctuary, onHeresy, onTectonic, onTrap, watchHeroes } from '../js/game/juice.js';

test('single moments make their pieces: executes, summons, kit moments', () => {
  const kinds = () => new Set(_juice().parts.map(p => p.kind));
  const used = fx => fxBoard.filter(p => p.use.effect === fx).length; clearBoard();
  clear(); onExecute(enemy('grunt'), 20, 50, 1); assert.equal(used('game/execute'), 1);
  clear(); onSlam(enemy('grunt'), 20, 1); assert.equal(used('game/wall-slam'), 1); tick(0.1, 0.1); assert.ok(_juice().st.shake > 0, 'a jolt as it lands');
  clear(); onSanctuary(100, 100, 0, 0, 1); assert.equal(used('game/sanctuary'), 2, 'up where it was, down where it lands');
  clear(); onHeresy([{ x: 0, y: 0 }, { x: 40, y: 0 }], false, 1); assert.equal(used('game/heresy'), 2, 'on each hero');
  clear(); onTectonic({ x: 0, y: 0 }, 90, 1); assert.equal(used('game/quake'), 1);
  clear(); onTrap(0, 0, 1); assert.equal(used('game/trap'), 1);
  assert.ok(!_juice().parts.some(p => p.kind === 'ring'), 'no rings on the ground'); clearBoard();
  clear(); clearBoard(); { const m = [enemy('runner'), enemy('runner')]; onSummon(enemy('boss'), m, 1); assert.equal(fxBoard.filter(p => p.use.effect === 'game/summon').length, 2); assert.equal(squashOf(m[0]), 0, 'unseen until it pops up'); tick(0.6, 0.6); assert.equal(squashOf(m[0]), 1); clearBoard(); }
  clear();
});

test('a summoner losing its last minion bursts its shield once', () => {
  clear();
  const minion = { dead: false }, s = { ...enemy('boss'), brood: [minion] }, body = () => ({ lift: 30, h: 70 });
  watch([s], 1 / 60, 1, body); const before = _juice().parts.length;
  clearBoard(); const breaks = () => fxBoard.filter(p => p.use.effect === 'game/shield-break').length;
  minion.dead = true; watch([s], 1 / 60, 1, body);
  assert.equal(breaks(), 1); watch([s], 1 / 60, 1, body); assert.equal(breaks(), 1, 'only once'); clearBoard();
  clear();
});

test('a hero landing on a tile kicks up dust once; moving lands again', () => {
  clear();
  const h = { x: 20, y: 20, cx: 0, cy: 0 };
  watchHeroes([h], 1); const n = _juice().parts.length; assert.ok(n > 0);
  watchHeroes([h], 1); assert.equal(_juice().parts.length, n);
  h.cx = 2; watchHeroes([h], 1); assert.ok(_juice().parts.length > n);
  clear();
});

import { trail, onLegendary, onGamble, onPrize, onWin } from '../js/game/juice.js';

test('rewards, the win and trails make their pieces; a blocked hit clinks instead of spraying', () => {
  const kinds = () => new Set(_juice().parts.map(p => p.kind));
  clear(); onLegendary([{ x: 0, y: 0 }, { x: 40, y: 0 }], 1); assert.equal(_juice().parts.filter(p => p.kind === 'pillar').length, 2);
  clear(); onGamble('jackpot', [400, 120, 120, 30], 3); assert.equal(_juice().parts.filter(p => p.kind === 'coin').length, 14);
  assert.ok(_juice().parts.every(p => p.screen), 'drawn over the panels');
  clear(); onGamble('relic'); assert.ok(kinds().has('glint'));
  clear(); onGamble('nothing'); assert.ok(kinds().has('puff') && _juice().parts.every(p => p.vy > 0), 'a puff drops'); assert.equal(GAMBLE_BOX.nothing, 'sag'); assert.equal(GAMBLE_BOX.jackpot, 'pop');
  clear(); clearBoard(); onPrize(enemy('boss', true), 30, 1); assert.equal(_juice().parts.filter(p => p.kind === 'coin').length, 16); assert.ok(!kinds().has('ring') && !kinds().has('pillar'), 'no ring, no column');
  assert.equal(fxBoard.filter(p => p.use.effect === 'game/pinata').length, 1, 'it pops like a pinata'); assert.ok(_juice().parts.every(p => p.t < -0.3), 'the coins come out as it bursts'); clearBoard();
  clear(); { const h = { x: 0, y: 0 }; onWin([h]); assert.ok(!kinds().has('pillar'), 'no column');
    for (let i = 0; i < 4; i++) tick(0, 1 / 60); assert.ok(hopOf(h)[1] < 1, 'it crouches first'); for (let i = 0; i < 14; i++) tick(0, 1 / 60); assert.ok(hopOf(h)[0] < 0 && hopOf(h)[1] > 1, 'then up, stretched');
    for (let i = 0; i < 14; i++) tick(0, 1 / 60); assert.ok(_juice().parts.some(p => p.kind === 'puff' && p.t >= 0), 'dust where it lands, though the game has stopped');
    for (let i = 0; i < 60; i++) tick(0, 1 / 60); assert.equal(hopOf(h), null, 'and it is done'); }
  clear(); const shot = {}; for (let i = 0; i < 10; i++) trail(shot, 0, 0, 10, 'fire', 1 / 60, 1);
  assert.ok(_juice().parts.length >= 4 && kinds().has('trail'));
  clear(); onHit(enemy('brute'), 'physical', () => ({ lift: 20, h: 60 }), 1, true);
  assert.ok(kinds().has('spark') && _juice().parts.every(p => p.c === '#b8bcc4'), 'grey clink only');
  for (let i = 0; i < 120; i++) tick(1 / 60, 1 / 60);
  clear();
});

import { onSplit, onWard, onSteal, onBlink, onRelic, onTile } from '../js/game/juice.js';

test('summoned bosses show their abilities, relics flash on the heroes, enemies healing and enraging give off pieces', () => {
  const kinds = () => new Set(_juice().parts.map(p => p.kind));
  const on = fx => fxBoard.filter(p => p.use.effect === fx).length;
  clear(); clearBoard(); { const a = enemy('boss', true), t2 = enemy('boss', true); onSplit(a, t2, 30, 1, 70); assert.equal(on('game/split'), 1); assert.ok(pushOf(a), 'it shudders first');
    tick(SPLIT_TEAR + 0.02, SPLIT_TEAR + 0.02); assert.ok(_juice().st.shake > 0 && squashOf(t2) < 1, 'it tears: a shake, the halves land squashed'); }
  clear(); clearBoard(); onWard(enemy('boss', true), 'fire', 30, 1, 70); assert.equal(on('game/ward'), 1);
  clear(); onSteal(enemy('boss', true), 30, 1); assert.ok(_juice().parts.some(p => p.kind === 'coin' && p.steal), 'coins pulled out of the counter');
  for (let i = 0; i < 30; i++) tick(1 / 30, 1 / 30);
  assert.equal(_juice().st.coinsIn, 0, 'stolen coins do not fly to the gold');
  clear(); clearBoard(); const b = enemy('boss', true); onBlink(b, 100, 100, 1, 70); assert.equal(on('game/blink'), 1, 'where it leaves');
  watch([b], 1 / 60, 1, () => ({ lift: 30, h: 70 })); b.x += 80; watch([b], 1 / 60, 1, () => ({ lift: 30, h: 70 }));
  assert.equal(on('game/blink'), 2, 'and where it lands'); assert.equal(squashOf(b), 0, 'unseen while it streaks'); clearBoard();
  clear(); onRelic([{ x: 0, y: 0 }, { x: 40, y: 0 }], '#5aa0ff', 1); assert.equal(_juice().parts.filter(p => p.kind === 'ring').length, 2);
  clear(); onTile(40, 40, '#f2b84b', 1, false, 1); assert.ok(_juice().parts.some(p => p.kind === 'puff') && !_juice().parts.some(p => p.kind === 'pillar'), 'laid down: dust');
  clear(); onTile(40, 40, '#f2b84b', 3, true, 1); assert.ok(_juice().parts.some(p => p.kind === 'pillar' && p.c === '#f2b84b'), 'upgraded: a column in its colour');
  clear(); const r = { ...enemy('grunt'), hp: 10, max: 100, def: { ability: { id: 'regen' } } }, g = { ...enemy('grunt'), hp: 10, max: 100, def: { ability: { id: 'enrage' } } };
  for (let i = 0; i < 120; i++) watch([r, g], 1 / 30, 1, () => ({ lift: 20, h: 50 }));
  assert.ok(_juice().parts.some(p => p.c === '#7ee08a') && _juice().parts.some(p => p.c === '#ff4a30'));
  clear();
});

import { setCursed, isCursed } from '../js/game/juice.js';

test('a cursed wave: only enemies first seen while it goes on glow violet', () => {
  clear();
  const before = enemy('grunt'), after = enemy('grunt'), body = () => ({ lift: 20, h: 50 });
  watch([before], 1 / 60, 1, body);
  setCursed(true); watch([before, after], 1 / 60, 1, body);
  assert.ok(isCursed(after) && !isCursed(before));
  setCursed(false); const later = enemy('grunt'); watch([later], 1 / 60, 1, body); assert.ok(!isCursed(later));
  clear();
});

import { pushOf, onHit as onHit2 } from '../js/game/juice.js';
test('a hit from a hero sprays away from it and pushes the enemy back a few px for a moment (drawn only)', () => {
  clear(); const e = enemy('grunt'), x = e.x, y = e.y;
  onHit2(e, 'physical', () => ({ lift: 20, h: 50 }), 1, false, [40, 100]);   /* the hero is to its left */
  tick(0.03, 0.03); const p = pushOf(e);
  assert.ok(p && p[0] > 0 && Math.abs(p[1]) < 1e-9, 'pushed to the right, away from the hero');
  assert.equal(e.x, x); assert.equal(e.y, y);
  assert.ok(_juice().parts.every(q => q.vx > 0), 'the pieces fly away from the hero');
  tick(0.2, 0.2); assert.equal(pushOf(e), null, 'and it is back');
  clear(); onHit2(enemy('grunt'), 'fire', () => ({ lift: 20, h: 50 }), 1);
  assert.ok(_juice().parts.length > 0, 'without a hero (damage from an effect): the old spray');
  clear();
});

test('the boss bar follows the boss with the most life, and turns amber at half and red at a quarter', async () => {
  const { bossOf, bossTone, bossTitle } = await import('../js/game/boss-bar.js');
  const a = { hp: 50, max: 100, def: { boss: true } }, b = { hp: 80, max: 100, def: { boss: true, summoned: true, name: 'Splitter' } }, c = { hp: 999, def: {} };
  assert.equal(bossOf([a, b, c]), b); assert.equal(bossOf([c]), null); assert.equal(bossOf([{ ...b, dead: true }]), null);
  assert.deepEqual([1, 0.5, 0.3, 0.25, 0.1].map(bossTone), ['ok', 'amber', 'amber', 'red', 'red']);
  assert.equal(bossTitle(b, false), 'Splitter'); assert.equal(bossTitle(a, true), 'Final boss'); assert.equal(bossTitle(a, false), 'Boss');
});

test("the Mage's fusion bolt leaves fire, cold and lightning pixels in turn", () => {
  assert.deepEqual(TRAIL.fusion, [TRAIL.fire, TRAIL.cold, '#ffe45c']);
  assert.ok(!('arcane' in TRAIL), 'no arcane since Dec 9');
});

test('Dec 13: with the caps off, every hit on an enemy flashes it, however quick the hits come', () => {
  CAPS.on = false; clear();
  const e = { x: 100, y: 100, def: { radius: 10 } }, body = () => ({ lift: 10, h: 30 });
  let sprays = 0;
  for (let i = 0; i < 5; i++) onHit(e, 'cold', body, 1, false, [0, 100], () => { sprays++; return true; });
  assert.equal(sprays, 5, 'five quick hits, five sprays');
  CAPS.on = true; clear();
});

/* Dec 13: the lab froze with "Walk" and "Can die" on. A reused piece kept its last life's fields: a coin's flight (fly) made the
   glint that reused it fly as a coin, which made another glint, and so on forever. */
test('a reused piece starts clean: a glint made after coins landed is not a coin', () => {
  clear(); setGoldAt(40, 20);
  onGamble('jackpot', [100, 100, 20, 10]);
  for (let i = 0; i < 120; i++) tick(1 / 60, 1 / 60);
  assert.equal(takeCoins(), 14, 'the 14 coins of a jackpot reached the counter, no more');
  clear();
  onGamble('relic', [100, 100, 20, 10]);
  const { parts } = _juice();
  assert.ok(parts.length > 0 && parts.every(p => p.kind === 'glint' && p.fly === undefined && !p.steal), 'its glints are only glints');
  clear();
});
