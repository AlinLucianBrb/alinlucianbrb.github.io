/* Listens to combat events and keeps the damage meter numbers (per hero and per player's hero class). Knows nothing about the DOM.
   totals[owner * HEROES.length + type]: solo, just the hero type; in co-op each player's heroes have their own rows.
   detail[same index]: for the meter's tooltip (like a raid meter's breakdown): damage by source (basic attack, ultimate,
   minions, ailments, other: zones and relic effects; combat.js tags each hit), by damage type, hits and crits.
   time: seconds of waves so far (for damage per second; world.js adds to it). */
import { HEROES } from '../content/data.js';
import { COOP } from '../content/rules.js';

export const METER_SOURCES = ['basic', 'ultimate', 'minion', 'ailment', 'other'];
const blank = () => ({ by: Object.fromEntries(METER_SOURCES.map(k => [k, 0])), types: {}, hits: 0, crits: 0 });

export function createMeter(ev) {
  const n = HEROES.length * COOP.maxPlayers, totals = new Array(n).fill(0), detail = Array.from({ length: n }, blank);
  let sum = 0;
  const m = { totals, detail, time: 0, sum: () => sum,
    load(o) { totals.splice(0, totals.length, ...o.totals); sum = o.sum(); m.time = o.time || 0;   /* a copied match (snapshot.js) */
      if (o.detail) o.detail.forEach((d, i) => { detail[i] = { by: { ...d.by }, types: { ...d.types }, hits: d.hits, crits: d.crits }; }); } };
  ev.on('damage', ({ hero, amount, type, kind, crit }) => {
    const i = (hero.owner || 0) * HEROES.length + hero.type, d = detail[i];
    totals[i] += amount; sum += amount; hero.dealt += amount;
    if (!d) return;   /* a hero outside the lineup tables (tests of archived heroes) */
    d.by[kind in d.by ? kind : 'other'] += amount;
    if (type) d.types[type] = (d.types[type] || 0) + amount;
    if (kind !== 'ailment') { d.hits++; if (crit) d.crits++; }
  });
  ev.on('kill', ({ hero }) => { if (hero) hero.kills++; });
  return m;
}
