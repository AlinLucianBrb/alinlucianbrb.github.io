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
  assert.equal(boonLive(g, 'meltingpot').badge, '+2%');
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

test('the meter keeps the current wave apart from the whole match, with kills and the biggest hit', () => {
  const { w } = setup([]);
  for (let n = 0; n < 2; n++) {
    apply(w, { type: 'wave' });
    for (let i = 0; i < 60 * 60 && w.phase === 'wave'; i++) step(w);
  }
  const m = w.meter, s = m.wave;
  assert.equal(s.n, w.wave, 'the segment knows its wave');
  assert.ok(s.time > 0 && s.time < m.time, 'the wave segment counts only this wave');
  assert.ok(s.sum() > 0 && s.sum() < m.sum());
  const kills = m.detail.reduce((a, d) => a + d.kills, 0);
  assert.equal(kills, w.heroes.reduce((a, h) => a + h.kills, 0), 'kills per row add up to the heroes\' kills');
  const i = m.totals.findIndex(x => x > 0);
  assert.ok(m.detail[i].top > 0 && m.detail[i].top <= m.totals[i]);
});

test('the meter rows: best first, bars against the top row, damage / DPS / kills; the breakdown adds up', async () => {
  const { meterRows, meterBreakdown, short } = await import('../js/game/meter-rows.js');
  const { w } = setup([]);
  apply(w, { type: 'wave' });
  for (let i = 0; i < 60 * 40 && w.phase === 'wave'; i++) step(w);
  for (const mode of ['damage', 'dps', 'kills']) {
    const rows = meterRows(w.meter, mode);
    assert.ok(rows.length > 0, mode);
    assert.equal(rows[0].bar, 1);
    for (let k = 1; k < rows.length; k++) assert.ok(rows[k].value <= rows[k - 1].value && rows[k].bar <= 1);
  }
  const i = meterRows(w.meter, 'damage')[0].i, b = meterBreakdown(w.meter, i);
  assert.ok(Math.abs(b.sources.reduce((a, x) => a + x.value, 0) - b.total) < 1e-6);
  assert.equal(b.sources[0].bar, 1);
  assert.match(b.stats, /hits/);
  assert.deepEqual([short(950), short(9512), short(123456), short(1234567)], ['950', '9,512', '123.5K', '1.23M']);
});
