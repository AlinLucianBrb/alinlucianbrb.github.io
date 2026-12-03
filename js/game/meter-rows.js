/* The damage meter's numbers as rows (js/game/meter-ui.js draws them): what each mode shows, the rows best first with bars
   against the top row, one hero's breakdown, and the short number format. No DOM, so the tests can use it. */
import { DAMAGE_LABEL, DAMAGE_COLOR } from '../content/combat.js';
import { METER_SOURCES } from '../engine/meter.js';

export const METER_MODES = [
  { id: 'damage', label: 'Damage', tip: 'Damage dealt, with damage per second and the share of the team.' },
  { id: 'dps', label: 'DPS', tip: 'Damage per second of fighting (the time waves are running).' },
  { id: 'kills', label: 'Kills', tip: 'Enemies killed (the hero that landed the last hit).' }];
export const SOURCE_LABEL = { basic: 'Basic attacks', ultimate: 'Ultimate', minion: 'Minions and totems', ailment: 'Ailments', other: 'Zones and effects' };
export const SOURCE_COLOR = { basic: '#e8c47a', ultimate: '#dcc6ff', minion: '#8be28b', ailment: '#ff9d8a', other: '#8fd3ff' };

/* 950 · 9,512 · 123.4K · 1.23M: short enough for a narrow column. */
export function short(x) {
  x = Math.round(x);
  if (x < 10000) return x.toLocaleString('en-US');
  if (x < 1e6) return (x / 1e3).toFixed(1) + 'K';
  return (x / 1e6).toFixed(x < 1e8 ? 2 : 1) + 'M';
}

/* The rows of one segment (the meter or meter.wave) in one mode, best first: index into totals, the value, the bar (0..1 of
   the top row) and the small numbers after the value. */
export function meterRows(s, mode) {
  const sum = s.sum(), kills = s.detail.reduce((a, d) => a + (d.kills || 0), 0), out = [];
  for (let i = 0; i < s.totals.length; i++) {
    const dmg = s.totals[i], k = s.detail[i] ? s.detail[i].kills || 0 : 0;
    if (dmg <= 0 && k <= 0) continue;
    const dps = s.time > 0 ? dmg / s.time : 0, pct = x => Math.round(x * 100) + '%';
    if (mode === 'kills') { if (k > 0) out.push({ i, value: k, main: String(k), sub: pct(k / (kills || 1)) }); }
    else if (mode === 'dps') { if (dmg > 0) out.push({ i, value: dps, main: short(dps), sub: short(dmg) + ', ' + pct(dmg / (sum || 1)) }); }
    else if (dmg > 0) out.push({ i, value: dmg, main: short(dmg), sub: short(dps) + ', ' + pct(dmg / (sum || 1)) });
  }
  out.sort((a, b) => b.value - a.value || a.i - b.i);
  const top = out.length ? out[0].value : 1;
  for (const r of out) r.bar = top > 0 ? r.value / top : 0;
  return out;
}

/* One hero's breakdown: its sources, then its damage types, each with a bar against the biggest of its group, and a line of
   counts. */
export function meterBreakdown(s, i) {
  const d = s.detail[i], total = s.totals[i] || 0, pct = x => Math.round(x / (total || 1) * 100) + '%';
  if (!d) return { total, sources: [], types: [], stats: '' };
  const group = list => { const top = Math.max(1, ...list.map(r => r.value)); return list.map(r => ({ ...r, bar: r.value / top })); };
  const sources = group(METER_SOURCES.filter(k => d.by[k] > 0).sort((a, b) => d.by[b] - d.by[a])
    .map(k => ({ label: SOURCE_LABEL[k], color: SOURCE_COLOR[k], value: d.by[k], main: short(d.by[k]), sub: pct(d.by[k]) })));
  const types = group(Object.entries(d.types).filter(([, v]) => v > 0).sort((a, b) => b[1] - a[1])
    .map(([t, v]) => ({ label: DAMAGE_LABEL[t] || t, color: DAMAGE_COLOR[t] || '#c7ced6', value: v, main: short(v), sub: pct(v) })));
  const stats = [d.hits ? d.hits.toLocaleString('en-US') + ' hits' : '', d.hits ? Math.round(d.crits / d.hits * 100) + '% crits' : '',
    d.top ? 'biggest ' + short(d.top) : '', d.kills + ' kills'].filter(Boolean).join(' · ');
  return { total, dps: s.time > 0 ? total / s.time : 0, sources, types, stats };
}
