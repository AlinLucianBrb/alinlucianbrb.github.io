/* The Warlock: shadow bolts that Corrupt (shadow damage over time that grows with every stack), and Soul drain. At level 15:
   - Occult: an aura (js/engine/aura.js) that Hexes every enemy inside (more damage taken from everything, slower); Doom
     puts a living bomb of darkness on one of them until it dies;
   - Summoner: each cast summons an imp (up to 3, 10 s each) that shoots small red bolts; Demon gate brings a Greater Demon up out
     of the ground;
   - Infernalist: Hellfire, a fireball that bursts and leaves burning ground; burns jump to the next enemy when the burning
     one dies; Infernal crashes a meteor into the biggest group and leaves a burning golem there.
   Imps and the demon are minions: they fight with the Warlock's minion stats (t.ms) and their hits are credited to him. */
import { registerBehavior, ready, rearm, strike, charge, pickTarget } from '../behaviors.js';
import { registerUltimate, gainEnergy } from '../ultimates.js';
import { ZONES } from '../zones.js';
import { EFFECT_HOOKS, applyEffect, lasting } from '../effects.js';
import { AILMENTS } from '../../content/combat.js';
import { pathPos, knockback } from '../enemies.js';
import { T } from '../../content/data.js';
import { pulseZone, lob } from './common.js';
import { relicOf } from '../legend-perks.js';
import { upgradeOf } from '../upgrades.js';
import { stacksOf } from '../synergy.js';
import { auraRadius } from '../aura.js';
import { rollAttack, oneAttack } from '../combat.js';

const near = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= r * r;

/* ---- Warlock ---- */
/* Soul drain (Dec 19: "drains every target in range for 2.5 seconds"): 5x a hit to each enemy in his range over 2.5 s, +10%
   for every Corruption or Poison stack on it (counted each tick, so stacks added during the drain count too; poison comes
   from other heroes: a synergy). It follows him; an enemy that walks in is drained too, one that leaves no longer is. The
   first that dies while drained gives every hero within 150 px 20 energy (once a drain). z.on: the enemies being drained,
   for the screen. */
export const DRAIN = { seconds: 2.5, scale: 5, radius: 150, energy: 20, perStack: 0.1 };
export const drainMult = e => 1 + DRAIN.perStack * (stacksOf(e, 'corruption') + stacksOf(e, 'poison'));
registerUltimate('souldrain', { name: 'Soul drain', desc: 'Drains every enemy in range for {t:2.5}, {2} each second, +10% for each Corruption or Poison stack on it; when one dies, heroes nearby gain 20 energy (once).', damageMult: 1,
  onFire(w, h) { w.zones.push({ type: 'drain', owner: h, x: h.x, y: h.y, t: lasting(h, DRAIN.seconds), on: [], fed: false }); } });   /* the same damage a second, for longer */
ZONES.drain = {
  update(g, z, dt) {
    const h = z.owner;
    z.x = h.x; z.y = h.y; z.on.length = 0;
    for (const e of g.enemies) {
      if (e.dead || !near(e, h, h.s.range)) continue;
      z.on.push(e);
      g.attack(h, e, DRAIN.scale / DRAIN.seconds * dt * drainMult(e), dt);
      if (e.dead && !z.fed) { z.fed = true; for (const o of g.heroes) if (near(o, h, DRAIN.radius)) gainEnergy(o, DRAIN.energy); }
    }
    return (z.t -= dt) > 0;
  }
};

/* ---- Occult ---- */
/* Doom (Dec 19: "creates a dark living bomb on the target ... when it dies, it explodes"): the toughest enemy in the aura that
   has none gets a bomb that stays until it dies: it takes +50% more damage, and its death sets the bomb off for 25% of its
   max life as shadow damage to the enemies within 70 px. While everyone in the aura carries one, the full bar waits. */
export const DOOM = { blast: 70, share: 0.25, keep: 9999 };
const bombless = (w, h) => { let best = null; for (const e of w.enemies) if (!e.dead && !(e.fx && e.fx.doom) && near(e, h, auraRadius(h)) && (!best || e.hp > best.hp)) best = e; return best; };
registerUltimate('doom', { active: (h, w) => !!w && !bombless(w, h), name: 'Doom', desc: 'Puts a living bomb of darkness on the toughest enemy in the aura until it dies: it takes +50% more damage, and its death blows the bomb up for a quarter of its life on the enemies around it.', damageMult: 1,
  onFire(w, h) { const e = bombless(w, h); if (e) { applyEffect(e, 'doom', { t: DOOM.keep, src: h }); w.ev.emit('bomb', { hero: h, enemy: e }); } } });
EFFECT_HOOKS.death.doom = (w, e, f) => {
  const src = f.src || e.last, u = upgradeOf(src, 'occult_ult');
  w.ev.emit('explode', { zone: { type: 'doom', x: e.x, y: e.y, r: DOOM.blast, enemy: e } });   /* before its blast, which may set off others */
  for (const o of w.enemies) {
    if (o === e || o.dead || !near(o, e, DOOM.blast)) continue;
    if (u) applyEffect(o, 'doom', { t: u.seconds, src }, src);   /* Spreading doom: before the blast, so a death by it counts */
    w.dot(src, o, e.max * DOOM.share, 'shadow');
  }
};

/* Festering hex (the Occult's passive): a Hexed enemy that dies passes its damage over time (burn, bleed, poison stacks,
   Corruption stacks) to the nearest living enemy within `spread` px. */
const FESTER = ['burn', 'bleed', 'poison', 'corruption'];
EFFECT_HOOKS.death.hex = (w, e, f) => {
  const u = upgradeOf(f.src, 'occult_passive');
  if (!u || !e.fx) return;
  let best = null, bd = u.spread * u.spread;
  for (const o of w.enemies) { if (o.dead || o === e) continue; const q = (o.x - e.x) ** 2 + (o.y - e.y) ** 2; if (q <= bd) { bd = q; best = o; } }
  if (!best) return;
  for (const id of FESTER) {
    const fx = e.fx[id];
    if (!fx) continue;
    for (const st of fx.stacks || [fx]) if (st.t > 0) applyEffect(best, id, { ...st });
  }
  w.fx?.beam(e.x, e.y, best.x, best.y, 0.15, '#6b3fa0', 2);
};

/* ---- Summoner ---- */
/* Imps: each cast with an enemy in range summons one (the 4th replaces the oldest). An imp hovers IMP.gap px from the Warlock's target
   and shoots a small red bolt (Dec 19; it hit at once before) at the nearest enemy every IMP.every seconds (faster with cast speed and minion speed) for IMP.scale of a
   hit with the minion stats. */
export const IMP = { max: 3, life: 10, every: 1, scale: 0.55, reach: 110, speed: 140, shot: 280, gap: 46 };
/* The Greater Demon: climbs out of a summoning circle for DEMON.rise seconds (its 8 seconds start after), walks to the enemies and cleaves everything within 40 px every 0.9 s for 2x a hit (minion stats). */
export const DEMON = { seconds: 8, every: 0.9, reach: 40, scale: 2, speed: 90, rise: 0.9 };
registerBehavior('imps', {
  update(g, t, dt) {
    const imps = (t.imps ||= []), tg = pickTarget(g, t, t.s.range), ms = t.ms || t.s, rate = (ms.castSpeed || 1);
    for (const imp of imps) {
      imp.t -= dt; if (imp.shot > 0) imp.shot -= dt;
      /* Dec 19: it keeps its distance, on the Warlock's side of the target, so its shots have a way to fly */
      const away = tg ? Math.hypot(t.x - tg.x, t.y - tg.y) : 0, back = away > 0 ? Math.min(1, IMP.gap / away) : 0;
      const gx = tg ? tg.x + (t.x - tg.x) * back + imp.ox : t.x + imp.ox, gy = tg ? tg.y - 20 + (t.y - tg.y) * back + imp.oy : t.y - 26 + imp.oy, dx = gx - imp.x, dy = gy - imp.y, d = Math.hypot(dx, dy);
      if (d > 2) { const s = Math.min(d, IMP.speed * dt); imp.x += dx / d * s; imp.y += dy / d * s; if (Math.abs(dx) > 2) imp.face = dx < 0 ? -1 : 1; }
      if ((imp.cd -= dt) > 0) continue;
      let best = null, bd = IMP.reach * IMP.reach;
      for (const e of g.enemies) { if (e.dead) continue; const q = (e.x - imp.x) ** 2 + (e.y - imp.y) ** 2; if (q <= bd) { bd = q; best = e; } }
      if (!best) continue;
      imp.cd = IMP.every / rate;
      const roll = {}, dx2 = best.x - imp.x, dy2 = best.y - imp.y, len = Math.hypot(dx2, dy2) || 1;   /* its own critical roll, known as it leaves (combat.js rollAttack), with the minion stats */
      const own = g.attackRoll; g.attackRoll = roll; const crit = rollAttack(g, t, ms); g.attackRoll = own;
      imp.shot = 0.25; imp.face = dx2 < 0 ? -1 : 1;
      g.projs.push({ type: 'bolt', look: 'imp', owner: t, stats: ms, target: best, x: imp.x, y: imp.y, dx: dx2 / len, dy: dy2 / len, speed: IMP.shot, size: 4, color: '#ff4a3a', child: true, crit, attackRoll: roll,
        scale: IMP.scale * (t.basicK ?? 1) });   /* basic-attack relics (Rhythm, Steady aim, Battery); child: no bolt upgrades */
    }
    for (let i = imps.length - 1; i >= 0; i--) if (imps[i].t <= 0) imps.splice(i, 1);
    updateDemon(g, t, dt, ms);
    if (!ready(t, dt)) return;
    if (!tg) return;
    const mult = strike(g, t, tg);
    rearm(t);
    if (mult !== 0) {
      const max = t.impMax || (upgradeOf(t, 'summoner_attack') || IMP).max;
      while (imps.length >= max) imps.shift();   /* a path preview keeps just one */
      const k = g.rng.combat.int(6);   /* where it hovers around the target, on the seeded stream */
      imps.push({ x: t.x, y: t.y - 20, ox: (k - 2.5) * 18, oy: (k % 3) * 12, t: lasting(t, IMP.life), cd: 0.3, face: 1 });
    }
    charge(g, t);
  }
});
function updateDemon(g, t, dt, ms) {
  const d = t.demon;
  if (!d) return;
  if (d.rise > 0) { d.rise -= dt; return; }   /* still climbing out of the circle */
  if ((d.t -= dt) <= 0) {
    const u = upgradeOf(t, 'summoner_ult');   /* Parting fire */
    t.demon = null;
    if (u) oneAttack(g, t, crit => { for (const e of g.enemies) if (!e.dead && near(e, d, u.radius)) g.attack(t, e, u.scale, 1, null, ms); g.ev.emit('explode', { zone: { x: d.x, y: d.y }, crit }); }, ms);
    return;
  }
  if (d.cleave > 0) d.cleave = Math.max(0, d.cleave - dt);
  const tg = pickTarget(g, t, t.s.range * 1.3);
  const gx = tg ? tg.x : t.x + 20, gy = tg ? tg.y : t.y + 14, dx = gx - d.x, dy = gy - d.y, dist = Math.hypot(dx, dy);
  if (dist > DEMON.reach * 0.6) { const s = Math.min(dist - DEMON.reach * 0.6, DEMON.speed * dt); d.x += dx / dist * s; d.y += dy / dist * s; }
  if (Math.abs(dx) > 2) d.face = dx < 0 ? -1 : 1;
  if ((d.cd -= dt) > 0 || !tg || dist > DEMON.reach) return;
  d.cd = DEMON.every / (ms.castSpeed || 1); d.cleave = 0.2;
  const pact = relicOf(t, 'summoner');   /* Demon pact: cleaves harder */
  for (const e of g.enemies) if (!e.dead && near(e, d, DEMON.reach)) g.attack(t, e, DEMON.scale * (pact ? pact.cleave : 1), 1, null, ms);
  g.fx?.slash(d.x, d.y, Math.atan2(dy, dx), Math.PI / 2, DEMON.reach, 0.2, '#ff5a3a');
}
registerUltimate('demongate', { active: h => !!h.demon, name: 'Demon gate', desc: 'A Greater Demon rises out of the ground for {t:8} and cleaves the enemies around it.', damageMult: 1,
  onFire(w, h, target) { h.demon = { x: target ? target.x : h.x, y: target ? target.y : h.y, t: lasting(h, DEMON.seconds) * (relicOf(h, 'summoner') || { times: 1 }).times, rise: DEMON.rise, cd: 0.1, face: 1, cleave: 0 }; } });

/* ---- Infernalist ---- */
/* Hellfire: a fireball lobbed where the target will be; it bursts (a hit to everything within 40 px) and leaves burning ground
   for 2 seconds (a quarter of a hit every half second). The Infernalist always burns. */
export const HELLFIRE = { speed: 380, radius: 40, burst: 1, seconds: 2, every: 0.5, scale: 0.25 };
const aim = { x: 0, y: 0 };
/* Hellfire spreads its burning ground: it aims at the enemy furthest along the path that is not standing in (or about to
   land in) its own burning ground; if every enemy in range is, at the first. */
function unburnt(g, t) {
  const r2 = t.s.range * t.s.range, mine = g.zones.filter(z => z.type === 'pulse' && z.look === 'hellfire' && z.owner === t && z.t > 0), coming = g.projs.filter(p => p.type === 'lob' && p.owner === t);
  let best = null;
  for (const e of g.enemies) {
    if (e.dead || (e.x - t.x) ** 2 + (e.y - t.y) ** 2 > r2) continue;
    if (mine.some(z => near(e, z, z.r)) || coming.some(p => (e.x - p.tx) ** 2 + (e.y - p.ty) ** 2 <= HELLFIRE.radius ** 2)) continue;
    if (!best || e.d > best.d) best = e;
  }
  return best || pickTarget(g, t, t.s.range);
}
registerBehavior('hellfire', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const tg = unburnt(g, t);
    if (!tg) return;
    const mult = strike(g, t, tg);
    rearm(t);
    if (mult !== 0) {
      const dur = Math.max(0.2, Math.hypot(tg.x - t.x, tg.y - t.y) / HELLFIRE.speed);
      pathPos(g.path, Math.min(g.path.length - 1.001, (tg.d + tg.speed * dur) / T), aim);
      g.projs.push(lob(t, aim.x, aim.y, HELLFIRE.speed, pulseZone(t, 0, 0, { r: HELLFIRE.radius, t: lasting(t, HELLFIRE.seconds) * (upgradeOf(t, 'infernalist_attack') || { longer: 1 }).longer, every: HELLFIRE.every,
        scale: HELLFIRE.scale * mult, burst: HELLFIRE.burst * mult, look: 'hellfire', boom: mult > 1 }), 'hellfire'));
    }
    charge(g, t);
  }
});
/* Contagion: when an enemy dies burning from an Infernalist's fire, the burn jumps to the nearest enemy within 70 px. */
export const CONTAGION = { reach: 70 };
EFFECT_HOOKS.death.burn = (w, e, f) => {
  if (!f.src || !f.src.def || !f.src.def.contagion) return;
  let best = null, bd = CONTAGION.reach * CONTAGION.reach;
  for (const o of w.enemies) { if (o.dead || o === e) continue; const q = (o.x - e.x) ** 2 + (o.y - e.y) ** 2; if (q <= bd) { bd = q; best = o; } }
  if (best) { applyEffect(best, 'burn', { t: AILMENTS.burn.duration, dps: f.dps, src: f.src }, f.src); w.fx?.beam(e.x, e.y, best.x, best.y, 0.15, '#ff8a3d', 2); }
};
/* Infernal: a meteor falls on the biggest group in range (the enemy with the most others within 60 px) for 6x a hit and
   knocks every enemy it hits back 1.5 tiles (a boss 35% of that). */
export const INFERNAL = { fall: 0.6, radius: 60, scale: 6, knock: 1.5 * T };
registerUltimate('infernal', { name: 'Infernal', desc: 'A meteor crashes into the biggest group of enemies for {6} and knocks them back 1.5 tiles.', damageMult: 1,
  onFire(w, h) {
    const groups = [];
    for (const e of w.enemies) {
      if (e.dead || !near(e, h, h.s.range)) continue;
      let n = 0; for (const o of w.enemies) if (!o.dead && near(o, e, INFERNAL.radius)) n++;
      groups.push({ e, n });
    }
    if (!groups.length) return;
    groups.sort((a, b) => b.n - a.n);   /* stable: ties keep the enemies' order */
    const best = groups[0].e;
    w.zones.push({ type: 'meteor', owner: h, x: best.x, y: best.y, r: INFERNAL.radius, t: INFERNAL.fall, life: INFERNAL.fall });
    const shower = relicOf(h, 'infernalist');   /* Meteor shower: smaller ones on the next groups, no crater */
    for (let k = 1; shower && k <= shower.meteors; k++) {
      const e = groups[k % groups.length].e, fall = INFERNAL.fall + k * shower.gap;
      w.zones.push({ type: 'meteor', owner: h, x: e.x, y: e.y, r: INFERNAL.radius * 0.7, t: fall, life: fall, scale: INFERNAL.scale * shower.scale, small: true });
    }
  } });
ZONES.meteor = {
  update(g, z, dt) {
    if ((z.t -= dt) > 0) return true;
    let hard = false;
    oneAttack(g, z.owner, crit => { hard = crit; for (const e of g.enemies) if (!e.dead && near(e, z, z.r)) { g.attack(z.owner, e, z.scale || INFERNAL.scale); if (!e.dead && !z.small) knockback(g, e, INFERNAL.knock); } });
    const u = !z.small && upgradeOf(z.owner, 'infernalist_ult');   /* Molten crater */
    if (u) g.zones.push(pulseZone(z.owner, z.x, z.y, { r: z.r, t: lasting(z.owner, u.seconds), every: u.every, scale: u.scale, look: 'hellfire' }));
    g.ev.emit('explode', { zone: z, crit: hard });
    return false;
  }
};
