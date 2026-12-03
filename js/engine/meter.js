/* Listens to combat events and keeps the damage meter numbers (per hero and per player's hero class). Knows nothing about the DOM.
   Two segments with the same shape, like a raid meter's "current fight" and "overall": the meter itself is the whole match,
   meter.wave the current wave (cleared when a wave starts; between waves it still shows the wave just played).
   totals[owner * HEROES.length + type]: solo, just the hero type; in co-op each player's heroes have their own rows.
   detail[same index]: for the meter's breakdown: damage by source (basic attack, ultimate, minions, ailments, other: zones and
   relic effects; combat.js tags each hit), by damage type, hits, crits, the biggest hit and kills.
   time: seconds of waves (for damage per second; world.js calls addTime while a wave runs). */
import { HEROES } from '../content/data.js';
import { COOP } from '../content/rules.js';

export const METER_SOURCES = ['basic', 'ultimate', 'minion', 'ailment', 'other'];
const blank = () => ({ by: Object.fromEntries(METER_SOURCES.map(k => [k, 0])), types: {}, hits: 0, crits: 0, top: 0, kills: 0 });
const copyDetail = d => ({ by: { ...d.by }, types: { ...d.types }, hits: d.hits, crits: d.crits, top: d.top || 0, kills: d.kills || 0 });

/* One segment: totals and detail per row, the fighting time and the sum of all rows. */
function segment(n) {
  let sum = 0;
  const s = { totals: new Array(n).fill(0), detail: Array.from({ length: n }, blank), time: 0, sum: () => sum,
    add(i, amount) { s.totals[i] += amount; sum += amount; },
    clear() { s.totals.fill(0); s.detail.forEach((_, i) => { s.detail[i] = blank(); }); s.time = 0; sum = 0; },
    load(o) { s.totals.splice(0, s.totals.length, ...o.totals); sum = o.sum(); s.time = o.time || 0;
      if (o.detail) o.detail.forEach((d, i) => { s.detail[i] = copyDetail(d); }); } };
  return s;
}

export function createMeter(ev) {
  const n = HEROES.length * COOP.maxPlayers, m = segment(n), wave = segment(n), loadMatch = m.load;
  wave.n = 0;   /* which wave it is */
  m.wave = wave;
  m.addTime = dt => { m.time += dt; wave.time += dt; };
  m.load = o => { loadMatch(o); if (o.wave) { wave.load(o.wave); wave.n = o.wave.n || 0; } };   /* a copied match (snapshot.js) */
  const rowOf = hero => (hero.owner || 0) * HEROES.length + hero.type;
  ev.on('damage', ({ hero, amount, type, kind, crit }) => {
    const i = rowOf(hero);
    hero.dealt += amount;
    for (const s of [m, wave]) {
      const d = s.detail[i];
      s.add(i, amount);
      if (!d) continue;   /* a hero outside the lineup tables (tests of archived heroes) */
      d.by[kind in d.by ? kind : 'other'] += amount;
      if (type) d.types[type] = (d.types[type] || 0) + amount;
      if (kind !== 'ailment') { d.hits++; if (crit) d.crits++; if (amount > d.top) d.top = amount; }
    }
  });
  ev.on('kill', ({ hero }) => {
    if (!hero) return;
    hero.kills++;
    const i = rowOf(hero);
    for (const s of [m, wave]) if (s.detail[i]) s.detail[i].kills++;
  });
  ev.on('waveStart', ({ wave: k }) => { wave.clear(); wave.n = k; });
  return m;
}
