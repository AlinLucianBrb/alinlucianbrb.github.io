/* The tooltips of a hero's two abilities (basic attack, ultimate) and its short stat line, shared by every screen that
   shows the attack and ultimate icons (Heroes, Pick your heroes, the Evolutions tab, the evolve choice in a match).
   Outside a match the numbers are the hero's own (no relics or talents); the match's hero cards pass their live stats. */
import { bindTip } from '../core/tooltip.js';
import { ULTIMATES, ultDesc } from '../engine/ultimates.js';
import { heroStats } from '../engine/stats.js';
import { liveText } from '../content/live-text.js';
import { DAMAGE_LABEL } from '../content/combat.js';
import { heroAbilities } from './sprites.js';

const f = x => +x.toFixed(2);
/* Damage (min–max per hit), range and attacks (or casts) per second. */
export function statLine(d, s) {
  const dmg = s.spread > 0 ? f(s.damage * (1 - s.spread)) + '–' + f(s.damage * (1 + s.spread)) : f(s.damage), range = Math.round(s.range);
  if (d.dps) return 'Damage ' + dmg + '/s, up to ' + f(s.damage * 4) + '/s · Range ' + range;
  return 'Damage ' + dmg + ' · Range ' + range + ' · ' + f((s[d.rate || 'speed'] || 1) / s.cooldown) + (d.rate === 'castSpeed' ? ' casts/s' : ' attacks/s');
}
const upgradeLine = (def, slot) => (def.upgrade && def.upgrade.slot === slot ? ['★★ ' + def.upgrade.name + ': ' + def.upgrade.short] : []);
export function attackTip(def) {
  const s = heroStats(def, []);
  return { title: 'Basic attack', color: def.color, tag: DAMAGE_LABEL[def.damageType || 'physical'] + ' damage',
    lines: [liveText(def.short, null, s), ...upgradeLine(def, 'attack'), statLine(def, s)] };
}
export function ultimateTip(def) {
  const s = heroStats(def, []), u = ULTIMATES[def.ultimate];
  if (!u) return { title: 'Ultimate', lines: ['None'] };
  return { title: u.name, color: '#ffd84a', tag: 'Ultimate', lines: [ultDesc(u, s), ...upgradeLine(def, 'ultimate')],
    foot: 'Energy ' + f(s.energyPerSecond) + '/s, fires at ' + s.energyMax };
}
/* The hero as a whole (its attack and ultimate have their own tooltips on the icons). */
export function heroTip(def, tag, foot) {
  const s = heroStats(def, []);
  return { title: def.name, color: def.color, tag, lines: [statLine(def, s), DAMAGE_LABEL[def.damageType || 'physical'] + ' damage'], foot };
}
/* The two ability icons (sprites.heroAbilities), each with its tooltip. */
export function abilityIcons(def) {
  const box = heroAbilities(def), [atk, ult] = box.children;
  bindTip(atk, () => attackTip(def));
  bindTip(ult, () => ultimateTip(def));
  return box;
}
