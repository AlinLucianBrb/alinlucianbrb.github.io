/* How a hero's attack turns into damage: split the hit by damage type, reduce it by the enemy's armor and resistances,
   apply it, then roll for ailments. Every attack in the game goes through attack(); damage over time goes through dotDamage().
   The rolls use the world's seeded 'combat' random stream, so replays stay exact. */
import { DAMAGE_TYPES, AILMENTS, RES_CAP, HOLY_RES_IGNORED, ELEMENT_AILMENTS, ELEMENT_CHANCE } from '../content/combat.js';
import { DAMAGE_ROLL } from '../content/data.js';
import { applyEffect } from './effects.js';
import { isShielded } from './enemy-abilities.js';
import { damageBonus, afterHit, afterAilment, withered } from './procs.js';
import { ringMult, passiveMult, ailmentMult, extraStacks } from './synergy.js';

/* How much of `amount` gets through, for one damage type. Armor (physical) and resistances (every other type) work the same
   way: a share of the damage blocked. Armor only stops hits, not damage over time.
   Shock and the Inquisitor's Purge lower armor and every resistance by the same percentage points, after the cap, so they
   always bite. s: the attacking hero's stats, for penetration (hits only): armorPen ignores a share of the armor,
   firePen... take points off that resistance, also after the cap. */
export function mitigate(e, type, amount, isHit = true, s = null) {
  if (amount <= 0) return 0;
  const shock = e.fx && e.fx.shock, purge = e.fx && e.fx.purge, hex = e.fx && e.fx.hex,
    down = (shock ? shock.resDown : 0) + (purge ? purge.resDown : 0) + (hex && hex.resDown || 0) + (e.fx && e.fx.corruption ? withered(e) : 0);
  if (type === 'physical') {
    if (!isHit) return amount;
    const armor = Math.max(-1, Math.min(RES_CAP, e.armor || 0) * (s ? Math.max(0, 1 - (s.armorPen || 0)) : 1) - down);
    return amount * (1 - armor);
  }
  const pen = isHit && s ? (s[type + 'Pen'] || 0) + (s.resPen || 0) : 0;   /* resPen: strength's, on every resistance */
  let base = Math.min(RES_CAP, (e.res && e.res[type]) || 0);
  if (type === 'holy' && base > 0) base *= 1 - HOLY_RES_IGNORED;
  let r = Math.max(-1, base - down);
  r -= Math.min(pen, Math.max(0, r));   /* penetration ignores resistance; it never makes an enemy weak */
  return amount * (1 - r);
}

const raw = Object.fromEntries(DAMAGE_TYPES.map(t => [t, 0]));
const ELEMENT_OF = Object.fromEntries(Object.entries(ELEMENT_AILMENTS).map(([t, id]) => [id, t]));   /* burn: fire... */   /* reused for every hit: no garbage */

/* Critical hits: the hero's critChance, plus a Rogue's Mark on the enemy (more chance and more crit damage against it).
   Rolled on the seeded combat stream, and only when there is a chance, so heroes without crits use no rolls. An ATTACK is
   critical or not (Dec 13: "a swing can be critical or not, and projectiles (even multiple) can be critical or not", "one
   attack even if it means multiple projectile has the same outcome for all of them"): while w.attackRoll is set (a hero's
   turn in world.js, carried on by the projectiles it fires and a Berserker's quick extra swings) its one roll counts for
   everything that attack hits (and whatever else that hero's turn hits in the same moment: a minion's bite, an aura's
   tick); a Mark's extra chance still applies per enemy, against that same roll. Ailments and anything outside a hero's
   turn roll per hit.
   rate < 1 (a beam's sliver per frame) scales the chance, like ailments. Returns the multiplier for this hit (1 or the crit's).
   Precision (s.overload): each 1% of crit chance above 100% adds overload% crit damage. */
/* The attack's critical roll made now, before anything is hit (Dec 15: "commander should crit just like the swings, its
   either a crit for all or not"): the Commander's sword is thrown already critical or not, so it can look it all the way.
   The same roll critMult would make at the first hit, the same odds; true when it is critical for the hero's chance. Only
   when the hero can crit. */
export function rollAttack(w, hero, stats = null) {   /* stats: a minion's (the Summoner's imps) */
  const st = w.attackRoll, s = stats || hero.s;
  if (!st || !((s.critChance || 0) > 0)) return false;
  if (st.roll === undefined) st.roll = Math.min(w.rng.combat.next(), s.lucky > 0 ? w.rng.combat.next() : 1);
  return st.roll < Math.min(1, s.critChance);
}
/* One attack, one roll (Dec 19: "not all the crits follow the rules"): everything fn hits shares it, and fn is told whether
   it is critical, for the picture. What lands later than the attack itself uses it: meteors, the moon, traps, oil, thorns. */
export function oneAttack(w, hero, fn, stats = null) {
  const own = w.attackRoll; w.attackRoll = {};
  try { fn(rollAttack(w, hero, stats)); } finally { w.attackRoll = own; }
}
export function critMult(w, hero, e, rate = 1, stats = null) {
  const s = stats || hero.s, mark = e.fx && e.fx.mark, chance = (s.critChance || 0) + (mark ? mark.chance : 0);
  if (!(chance > 0)) return 1;
  const st = w.attackRoll, roll = st && st.roll !== undefined ? st.roll : Math.min(w.rng.combat.next(), s.lucky > 0 ? w.rng.combat.next() : 1);
  if (st) st.roll = roll;
  if (roll >= Math.min(1, chance) * rate) return 1;
  w.ev.emit('crit', { hero, enemy: e });
  return (s.critDamage || 1.5) + (mark ? mark.dmg : 0) + (s.overload > 0 && chance > 1 ? (chance - 1) * s.overload : 0);
}

/* scale: multiplies the whole hit (ultimates, beam ramp, chain falloff). rate: how much of a "full hit" this is for ailment
   chances (a beam deals a sliver of damage every frame, so its rate is the frame time: its chances work per second).
   as: a damage type for this hit instead of the hero's own (the Alchemist's two concoctions: one fire, one toxic).
   stats: the attacker's stats if not the hero's own (a minion's, see minionStats). The hit is still credited to the hero.
   A hero's convert ({ holy: 0.3 }: the Paladin) turns that share of its own damage into another type. The Heretic's blood
   price (bloodPrice per life lost this run) makes every hit stronger. */
export function attack(w, hero, e, scale = 1, rate = 1, as = null, stats = null) {
  if (e.dead) return;
  const s = stats || hero.s, own = as || hero.def.damageType || 'physical', conv = !as && hero.def.convert;
  const shocked = !!(e.fx && e.fx.shock), base0 = scale, crit = critMult(w, hero, e, rate, s);
  scale *= crit;
  if (s.fxOn) scale *= damageBonus(w, hero, e, s, rate === 1);
  const basic = rate === 1 && w.basicNow === hero;   /* a basic attack's hit (ultimates.js basicAttack) */
  e.struck = true;   /* it has been hit by an attack (the Opening Volley relic counts the first) */
  if (hero.def.bloodPrice) scale *= 1 + hero.def.bloodPrice * Math.max(0, (w.livesStart || 0) - w.lives);
  if (e.fx || hero.buffs) scale *= passiveMult(hero, e);   /* the level-30 passive: more against enemies with a debuff (synergy.js) */
  for (const t of DAMAGE_TYPES) raw[t] = (s[t + 'Damage'] || 0) * scale;
  /* Damage between a min and a max: each hit rolls within spread of the damage stat (one roll, on the combat stream). */
  let base = s.damage * scale * (DAMAGE_ROLL.on && s.spread > 0 ? 1 + s.spread * (2 * w.rng.combat.next() - 1) : 1);
  if (conv) for (const t in conv) { raw[t] += base * conv[t]; }
  if (conv) { let k = 1; for (const t in conv) k -= conv[t]; base *= Math.max(0, k); }
  raw[own] += base;
  let total = 0;
  /* what the damage meter files this hit under (meter.js): a minion's, the basic attack's, the ultimate's, or other (zones, procs) */
  const kind = stats && stats !== hero.s ? 'minion' : basic ? 'basic' : hero.ultNow ? 'ultimate' : 'other';
  for (const t of DAMAGE_TYPES) {
    if (raw[t] <= 0) continue;
    if (e.fx) raw[t] *= ringMult(e, t);   /* the ring: a debuff opens the enemy to this damage type (synergy.js) */
    const got = mitigate(e, t, raw[t], true, s);
    raw[t] = got; total += got;
    w.hitKind = kind; w.hitCrit = crit > 1;
    w.hit(hero, e, got, t);
    w.hitKind = null; w.hitCrit = false;
    if (e.dead) { if ((s.fxOn || basic) && rate === 1) afterHit(w, hero, e, total, s, { scale: base0, as, stats, own, crit: crit > 1, shocked, basic }); if (w.afterHit) w.afterHit(hero, e, crit > 1, rate === 1, stats); return; }
  }
  /* Ailments: the hero's own chance (kit, talents) on hits that carry a damage type that can cause it, plus the element rule:
     5% (25% on a crit) for the part of the hit of that element (ELEMENT_AILMENTS, js/content/combat.js). */
  const elem = crit > 1 ? ELEMENT_CHANCE.crit : ELEMENT_CHANCE.hit;
  for (const id in AILMENTS) {
    const a = AILMENTS[id], el = ELEMENT_OF[id];
    let part = 0;
    for (const t of a.from) part += raw[t];
    const chance = (s[id + 'Chance'] || 0) + (el && raw[el] > 0 ? elem : 0);
    if (!(chance > 0) || part <= 0) continue;
    if (w.rng.combat.next() >= Math.min(1, chance) * rate) continue;
    inflict(w, hero, e, id, part / rate);
  }
  if (raw.cold > 0 && !e.dead && w.rng.combat.next() < elem * rate) {   /* cold hits chill */
    applyEffect(e, 'chill', { t: ELEMENT_CHANCE.chill }, hero); chillFreeze(w, hero, e, raw.cold / rate, rate);
  }
  if ((s.fxOn || basic) && rate === 1) afterHit(w, hero, e, total, s, { scale: base0, as, stats, own, crit: crit > 1, shocked, basic });
  if (w.afterHit) w.afterHit(hero, e, crit > 1, rate === 1, stats);
  /* Burning creed (the Heretic's Heresy): while it lasts, any hit can burn, whatever its damage type. */
  const scorch = hero.buffs && hero.buffs.find(b => b.scorch);
  if (scorch && total > 0 && w.rng.combat.next() < scorch.scorch * rate) inflict(w, hero, e, 'burn', total / rate);
  /* Older on-hit effects from hero data (the archived Frost Mage's slow). */
  const ap = hero.def.applies;
  if (ap) for (const id in ap) { applyEffect(e, id, { t: s[ap[id]] }, hero); if (id === 'chill') chillFreeze(w, hero, e, total / rate, rate); }
  return total;
}

/* Permafrost: a hit that chills (cold only: the Cold Mage's bolts, the Lunar Druid's beams, frost totems; not the plain
   'slow' of other damage) has the hero's permafrost chance to freeze the enemy as well, for a normal freeze of that hit (inflict).
   rate < 1: a beam's sliver, its chance per second. Call it right after the chill. */
export function chillFreeze(w, hero, e, hit, rate = 1) {
  const s = hero && hero.s;
  if (!s || !(s.permafrost > 0) || e.dead) return;
  if (w.rng.combat.next() < Math.min(1, s.permafrost) * rate) inflict(w, hero, e, 'freeze', hit);
}

/* Kills an enemy that is not a boss and has less than `share` of its life left (Archangel, Inquisitor). The rest of its
   life is dealt as one last hit, credited to the hero. Returns true if it died. */
export function execute(w, hero, e, share) {
  if (e.dead || e.def.boss || isShielded(e) || e.hp > e.max * share) return false;
  w.ev.emit('condemn', { hero, enemy: e });   /* just before the blow: the screen may draw its death another way (Purge) */
  w.hit(hero, e, e.hp, hero.def.damageType || 'physical');
  w.ev.emit('execute', { hero, enemy: e });
  return true;
}

/* Puts an ailment on an enemy, sized from the hit that caused it. */
export function inflict(w, hero, e, id, hit) {
  const a = AILMENTS[id], fresh = !(e.fx && e.fx[id]), k = ailmentMult(hero, e, id);   /* a passive: stronger on a debuffed enemy */
  if (a.kind === 'dot') {
    let dps = a.dpsOfHit * hit * k * (id === 'poison' && hero && hero.s && hero.s.venom > 0 ? 1 + hero.s.venom : 1);
    if (hero && hero.s && hero.s.embers > 0 && hero.s.critChance > 0 && w.rng.combat.next() < Math.min(1, hero.s.critChance)) dps *= hero.s.critDamage || 1.5;   /* Embers: it can crit */
    const eff = { t: a.duration, dps, src: hero };
    applyEffect(e, id, eff, hero);
    if (a.stacks) for (let n = extraStacks(hero, e, id); n > 0; n--) applyEffect(e, id, eff, hero);   /* passives: more stacks at once */
  }
  else if (a.kind === 'shock') applyEffect(e, id, { t: a.duration, mag: a.resDown, resDown: a.resDown }, hero);
  else if (a.kind === 'freeze') applyEffect(e, id, { t: Math.min(a.max, a.base + a.perLifeShare * hit / e.max) * k }, hero);
  else if (a.kind === 'root') applyEffect(e, id, { t: a.duration }, hero);
  w.ev.emit('ailment', { hero, enemy: e, id });
  afterAilment(w, hero, e, id, hit, fresh, inflict);
}

/* Damage over time: resisted (but not stopped by armor), boosted by shock, credited to the hero that caused it. */
export function dotDamage(w, src, e, amount, type) {
  if (e.dead || amount <= 0) return;
  w.hitKind = 'ailment';   /* for the damage meter */
  w.hit(src, e, mitigate(e, type, amount, false), type);
  w.hitKind = null;
}
