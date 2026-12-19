/* The Paladin: a heavy hammer swing, 30% of it Holy (convert on the hero), and Consecration. At level 15:
   - Heretic: a burning shadow flail that grows stronger with every life lost this run (bloodPrice); Heresy pays a life to
     empower every hero on the map;
   - Inquisitor: a long swing, every hit stacking Verdict (+5% damage taken per stack, up to 10);
     Purge strips armor and resistances in range and executes the weak;
   - Crusader: throws a holy spear through every enemy in a line, the toughest hit harder for each one; Spear throw pushes every
     enemy in range back along the path, and the ones that slam into a corner are stunned. */
import { registerBehavior, ready, rearm, strike, charge, swingAt, pickTarget, pickStrongest, tough } from '../behaviors.js';
import { registerUltimate } from '../ultimates.js';
import { PROJECTILES } from '../projectiles.js';
import { execute, rollAttack } from '../combat.js';
import { applyEffect, EFFECTS, lasting } from '../effects.js';
import { knockback, KNOCKBACK } from '../enemies.js';
import { T } from '../../content/data.js';
import { pulseZone } from './common.js';
import { upgradeOf } from '../upgrades.js';
import { relicOf } from '../legend-perks.js';

/* ---- Paladin ---- */
export const CONSECRATION = { seconds: 5, radius: 70, every: 0.5, scale: 0.6 };
registerUltimate('consecration', { name: 'Consecration', desc: 'The ground around the Paladin burns with holy fire for {t:5}; enemies it hits are set on fire.', damageMult: 1,
  onFire(w, h) { w.zones.push(pulseZone(h, h.x, h.y, { r: CONSECRATION.radius, t: lasting(h, CONSECRATION.seconds), every: CONSECRATION.every, scale: CONSECRATION.scale, as: 'holy', burns: true, look: 'consecrate' })); } });

/* ---- Heretic ---- */
/* Heresy: every hero on the map deals +50% damage for 8 seconds; if the Heretic can pay a life for it, twice that (+100%).
   Ultimates fire by themselves, so the price is limited: each Heretic pays at most HERESY.maxPaid lives a match, and never
   at HERESY.minLives or fewer. In co-op the lives are everyone's. */
export const HERESY = { seconds: 8, minLives: 5, maxPaid: 3, mods: [{ stat: 'damage', type: 'more', value: 0.5 }], paid: [{ stat: 'damage', type: 'more', value: 1 }] };
registerUltimate('heresy', { buff: 'heresy', name: 'Heresy', desc: 'Every hero on the map deals +50% damage for {t:8}, or +100% if he can pay 1 life for it (at most 3 lives a match, never at 5 or fewer).', damageMult: 1,
  onFire(w, h) {
    const pay = w.lives > HERESY.minLives && (h.heresyPaid || 0) < HERESY.maxPaid;
    if (pay) { w.lives -= 1; h.heresyPaid = (h.heresyPaid || 0) + 1; }
    const creed = upgradeOf(h, 'heretic_ult'), zeal = relicOf(h, 'heretic');   /* Zealotry: a stronger Heresy */
    const mods = zeal ? [{ stat: 'damage', type: 'more', value: pay ? zeal.paid : zeal.more }] : pay ? HERESY.paid : HERESY.mods;
    for (const o of w.heroes) {
      w.addBuff(o, 'heresy', pay ? 'Heresy (paid)' : 'Heresy', mods, HERESY.seconds, h);
      const b = o.buffs.find(b => b.id === 'heresy');
      b.paid = pay;   /* shown stronger */
      if (creed) b.scorch = creed.chance;   /* Burning creed: any hit can burn (combat.js) */
    }
    w.ev.emit('heresy', { hero: h, paid: pay });
  } });

/* ---- Inquisitor ---- */
/* Verdict: each hit adds a stack on the enemy (up to 10, for 5 seconds after the last): +5% damage taken from everything. */
export const VERDICT = { seconds: 5 };
export function addVerdict(e, by = null) {
  const fx = (e.fx ||= {}), v = fx.verdict || (fx.verdict = { t: 0, n: 0 });
  const fin = relicOf(by, 'inquisitor');
  v.n = Math.min(fin ? fin.max : EFFECTS.verdict.maxStacks, v.n + 1);   /* Final verdict: up to 15 */   /* Final verdict: up to 15 */ v.t = VERDICT.seconds * (by && by.s && by.s.duration || 1);
}
/* His attack (Dec 19): a swing like any other, hitting everyone in its arc, each hit a stack of Verdict (Heavy sentence: two). */
registerBehavior('verdict', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const tg = pickTarget(g, t, t.s.range);
    if (!tg) return;
    const mult = strike(g, t, tg);
    if (mult !== 0) {
      const heavy = upgradeOf(t, 'inquisitor_attack'), fin = relicOf(t, 'inquisitor');   /* Final verdict: at full stacks a weak enemy dies */
      swingAt(g, t, tg, mult, mult > 1 ? 0.35 : 0.2, e => {
        for (let k = heavy ? heavy.stacks : 1; k > 0; k--) addVerdict(e, t);
        if (fin && e.fx.verdict.n >= fin.max) execute(g, t, e, fin.execute);
      });
    }
    rearm(t); charge(g, t);
  }
});
/* Purge: every enemy in range loses 30 points of armor and of every resistance for 6 seconds; a non-boss under 15% life dies. */
export const PURGE = { seconds: 6, resDown: 0.3, execute: 0.15 };
registerUltimate('purge', { name: 'Purge', desc: 'Every enemy in range loses 30% armor and 30% resistances for {t:6}; a non-boss under 15% life dies.', damageMult: 1,
  onFire(w, h) {
    const r2 = h.s.range * h.s.range, guilty = upgradeOf(h, 'inquisitor_ult');
    for (const e of [...w.enemies]) {
      if (e.dead || (e.x - h.x) ** 2 + (e.y - h.y) ** 2 > r2) continue;
      applyEffect(e, 'purge', { t: PURGE.seconds, resDown: PURGE.resDown }, h);
      if (guilty) for (let k = 0; k < guilty.stacks; k++) addVerdict(e, h);
      execute(w, h, e, PURGE.execute);
    }
  } });

/* ---- Crusader ---- */
/* His attack (Dec 19): a spear of light flies in a straight line at the target, LUNGE.extra px past his range (Long spear:
   further), hitting every enemy it passes once. The toughest of those on its line as he throws takes LUNGE.per more damage for
   each of the others. */
export const LUNGE = { width: 14, per: 0.2, extra: T / 2, speed: 380 };
/* The enemies on the line from (x, y), direction (dx, dy), length len, nearest first. */
export function onLine(g, x, y, dx, dy, len, width) {
  const out = [];
  for (const e of g.enemies) {
    if (e.dead) continue;
    const ex = e.x - x, ey = e.y - y, along = ex * dx + ey * dy;
    if (along < -e.def.radius || along > len + e.def.radius) continue;
    if (Math.abs(ex * dy - ey * dx) <= width + e.def.radius) out.push(e);
  }
  return out;
}
registerBehavior('lunge', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const tg = pickTarget(g, t, t.s.range);
    if (!tg) return;
    const mult = strike(g, t, tg);
    if (mult === 0) { rearm(t); charge(g, t); return; }
    const long = upgradeOf(t, 'crusader_attack'), max = t.s.range * (long ? long.reach : 1) + LUNGE.extra;
    const d = Math.hypot(tg.x - t.x, tg.y - t.y) || 1, dx = (tg.x - t.x) / d, dy = (tg.y - t.y) / d;
    const hit = onLine(g, t.x, t.y, dx, dy, max, LUNGE.width);
    let top = null;
    for (const e of hit) if (!top || tough(e) > tough(top) || (tough(e) === tough(top) && e.hp > top.hp)) top = e;
    const roll = {}, was = g.attackRoll;   /* one roll for the whole throw, made now: the spear shows a critical one as it leaves */
    g.attackRoll = roll; const crit = rollAttack(g, t); g.attackRoll = was;
    g.projs.push({ type: 'holyspear', owner: t, x: t.x, y: t.y, dx, dy, dist: 0, max, hit: new Set(), scale: mult, top, more: LUNGE.per * Math.max(0, hit.length - 1), crit, attackRoll: roll });
    g.fx?.shot?.(t, Math.atan2(dy, dx));
    rearm(t); charge(g, t);
  }
});
PROJECTILES.holyspear = {
  update(g, p, dt) {
    const step = Math.min(LUNGE.speed * dt, p.max - p.dist);
    for (const e of onLine(g, p.x, p.y, p.dx, p.dy, step, LUNGE.width)) {
      if (p.hit.has(e)) continue;
      p.hit.add(e);
      g.attackRoll = p.attackRoll;
      g.attack(p.owner, e, p.scale * (e === p.top ? 1 + p.more : 1));
      g.attackRoll = null;
    }
    p.x += p.dx * step; p.y += p.dy * step; p.dist += step;
    return p.dist < p.max - 1e-6;
  }
};
/* Spear throw: a spear flies into the toughest enemy within SPEAR.reach (4 tiles, twice his range); when it lands every enemy
   that close to him is pushed back along
   the path SPEAR.push (a boss less, see knockback). The path's corners and the entrance are walls: an enemy that slams into
   one before the push is over is stunned for the part of the push it missed (hits at once: SPEAR.stun, the longest) and
   takes damage only for the part it travelled (at least SPEAR.floor of it); one that hits no wall takes the full damage.
   Pinned (upgrade): those that hit a wall take double damage. */
export const SPEAR = { reach: 4 * T, push: 2.5 * T, stun: 1.5, scale: 4, floor: 0.2, speed: 700 };
/* How far an enemy can be pushed back before a wall: back along the path to the last corner behind it, or the entrance. */
export function wallRoom(g, e) {
  const p = g.path;
  for (let i = Math.min(p.length - 2, Math.floor(e.d / T + 1e-9)); i >= 1; i--) {
    const ax = p[i][0] - p[i - 1][0], ay = p[i][1] - p[i - 1][1], bx = p[i + 1][0] - p[i][0], by = p[i + 1][1] - p[i][1];
    if (ax !== bx || ay !== by) return Math.max(0, e.d - i * T);
  }
  return Math.max(0, e.d);
}
export function shove(g, h, e, pinned) {
  const boss = e.def.boss ? KNOCKBACK.boss : 1, want = SPEAR.push * boss, room = wallRoom(g, e);
  const wall = room < want, f = wall ? room / want : 1;
  g.attack(h, e, SPEAR.scale * Math.max(SPEAR.floor, f) * (wall && pinned ? pinned.times : 1));
  if (e.dead) return;
  const x = e.x, y = e.y, d = e.d;
  const moved = knockback(g, e, (wall ? room : want) / boss);
  g.ev.emit('shoved', { hero: h, enemy: e, x, y, d, wall: wall && room - moved < 1 });   /* from where, and whether it got to the wall (a wave's limit on pushes may stop it short) */
  const impale = relicOf(h, 'crusader');   /* Impale: longer stuns, and the pushed ones are slowed */
  if (wall && f < 1) applyEffect(e, 'stun', { t: SPEAR.stun * (1 - f) * (impale ? impale.stun : 1) }, h);
  if (impale && !e.dead) applyEffect(e, 'slow', { t: impale.slow }, h);   /* a slow, not a chill: the spear is not cold */
  if (wall) g.ev.emit('slam', { hero: h, enemy: e });
}
registerUltimate('spear', { name: 'Spear throw', desc: 'Throws a spear into the enemies, pushing every one within 4 tiles back 2.5 tiles for up to {4}. One that slams into a corner of the path is stunned instead: the sooner it hits, the longer the stun (up to {t:1.5}) and the less damage.', damageMult: 1,
  onFire(w, h, target) {
    const tg = pickStrongest(w, h, SPEAR.reach) || target;
    if (!tg) return;
    const d = Math.hypot(tg.x - h.x, tg.y - h.y) || 1, roll = {}, was = w.attackRoll;
    w.attackRoll = roll; const crit = rollAttack(w, h); w.attackRoll = was;   /* one roll for everyone it hits, like a swing */
    w.projs.push({ type: 'spear', owner: h, x: h.x, y: h.y, tx: tg.x, ty: tg.y, dx: (tg.x - h.x) / d, dy: (tg.y - h.y) / d, left: d, attackRoll: roll, crit });
  } });
PROJECTILES.spear = {
  update(g, p, dt) {
    const step = SPEAR.speed * dt;
    if (p.left > step) { p.left -= step; p.x += p.dx * step; p.y += p.dy * step; return true; }
    const h = p.owner, r2 = SPEAR.reach * SPEAR.reach, pinned = upgradeOf(h, 'crusader_ult');
    if (p.side) { for (const e of onLine(g, h.x, h.y, p.dx, p.dy, SPEAR.reach, LUNGE.width)) g.attack(h, e, SPEAR.scale); return false; }
    for (const e of [...g.enemies]) if (!e.dead && (e.x - h.x) ** 2 + (e.y - h.y) ** 2 <= r2) { g.attackRoll = p.attackRoll; shove(g, h, e, pinned); g.attackRoll = null; }
    return false;
  }
};
