/* What relics and boons show while they work (js/game/live-relics.js), and the damage meter's breakdown (js/engine/meter.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { relicLive, boonLive, meltText } from '../js/game/live-relics.js';
import { playerView, step, recalc } from '../js/engine/world.js';
import { apply } from '../js/engine/commands.js';
import { relicDef } from '../js/content/match-relics.js';
import { giveRelic } from '../js/engine/relics.js';
import { METER_SOURCES } from '../js/engine/meter.js';
import { richWorld, place, tilesNearPath } from './helpers.mjs';

function setup(names) {
  const w = richWorld({ stage: 6, lineup: ['warrior', 'mage'] }), p = w.players[0], t = tilesNearPath(w, 2);
  const a = place(w, 'warrior', ...t[0]), b = place(w, 'mage', ...t[1]);
  for (const n of names) giveRelic(w, p, relicDef(n), 0);
  recalc(w);
  return { w, g: playerView(w, 0), a, b };
}

test('Encore shows how far each hero is to the ultimate that comes twice; the selected hero on the icon', () => {
  const { g, a, b } = setup(['Encore']);
  a.ults = 2; b.ults = 4;
  const l = relicLive(g, 'Encore', b);
  assert.equal(l.badge, '1/3');
  assert.deepEqual(l.lines, ['Warrior: next ultimate comes twice', 'Mage: ultimate 1 of 3']);
  assert.equal(relicLive(g, 'Encore').badge, '2/3', 'nobody selected: the first hero');
});

test('Steady aim shows the waves in place and the bonus; a relic without a live part shows nothing', () => {
  const { g, a } = setup(['Steady aim']);
  a.still = 3;
  assert.equal(relicLive(g, 'Steady aim', a).badge, '+12%');
  assert.equal(relicLive(g, 'Sharpened rounds'), null);
});

test('Precision shows the crit damage from crit chance above 100%', () => {
  const { g, a } = setup(['Precision']);
  a.s.critChance = 1.3;
  assert.equal(relicLive(g, 'Precision', a).badge, '+60%');
});

test('Hoarder counts to the relic that counts twice; Melting pot shows its bonus and the relic it took', () => {
  const { w, g } = setup(['Rhythm', 'Brawn']);
  w.players[0].hoardN = 5;
  assert.equal(boonLive(g, 'hoarder').badge, '2/3');
  assert.match(boonLive(g, 'hoarder').lines[0], /next relic you take counts twice/);
  w.players[0].melted = { name: 'Rhythm', r: 0 };
  assert.equal(boonLive(g, 'meltingpot').badge, '+12%');
  assert.match(meltText(w.players[0].melted), /took your Legendary Rhythm/);
});

test('the damage meter splits each hero\'s damage by source and type, and counts the fighting time', () => {
  const { w } = setup([]);
  apply(w, { type: 'wave' });
  for (let i = 0; i < 60 * 40 && w.phase === 'wave'; i++) step(w);
  const m = w.meter, i = m.totals.findIndex(x => x > 0), d = m.detail[i];
  assert.ok(i >= 0 && m.time > 0);
  const bySource = METER_SOURCES.reduce((s, k) => s + d.by[k], 0), byType = Object.values(d.types).reduce((s, x) => s + x, 0);
  assert.ok(Math.abs(bySource - m.totals[i]) < 1e-6 && Math.abs(byType - m.totals[i]) < 1e-6, 'every bit filed once');
  assert.ok(d.by.basic > 0 && d.hits > 0 && d.crits <= d.hits);
});
