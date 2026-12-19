/* Hero behaviors, one per hero "kind". Each has update(g, hero, dt) and reads only the hero's cached stats (hero.s).
   Behaviors never touch the DOM or the economy: they attack through g.attack(hero, enemy, scale, rate), which handles damage
   types, armor, resistances and ailments (combat.js), and draw through g.fx?.beam().
   Every attack follows the same pattern: strike(g, t) right before it (the ultimate when the energy bar is full, see
   ultimates.js), then charge(g, t) once it has hit something. */
import { pathPos, knockback } from './enemies.js';
import { upgradeOf, boltHit } from './upgrades.js';
import { relicOf } from './legend-perks.js';
import { lasting } from './effects.js';
import { T } from '../content/data.js';
import { rollAttack } from './combat.js';

export const BEHAVIORS = {};
export const registerBehavior = (kind, impl) => { BEHAVIORS[kind] = impl; };

export function pickTarget(g, t, range, except = null) {
  const r2 = range * range; let best = null;
  for (const e of g.enemies) {
    if (e.dead || e === except) continue;
    const dx = e.x - t.x, dy = e.y - t.y;
    if (dx * dx + dy * dy <= r2 && (!best || e.d > best.d)) best = e;
  }
  return best;
}
/* Up to n targets in range, furthest along the path first. Fills and returns the shared scratch array. */
const scratch = [];
export function pickTargets(g, t, range, n) {
  scratch.length = 0;
  const r2 = range * range;
  for (const e of g.enemies) {
    if (e.dead) continue;
    const dx = e.x - t.x, dy = e.y - t.y;
    if (dx * dx + dy * dy > r2) continue;
    let i = scratch.length;
    while (i > 0 && scratch[i - 1].d < e.d) i--;
    if (i < n) { scratch.splice(i, 0, e); if (scratch.length > n) scratch.pop(); }
  }
  return scratch;
}
/* How many targets this attack hits: the whole part of the targets stat, plus a chance of one more from the rest
   (Split bolt gives a 15% chance per Common copy). Rolls only when there is a fraction, on the seeded combat stream. */
export function targetCount(g, t) {
  const n = t.s.targets || 1, whole = Math.floor(n + 1e-9), rest = n - whole;
  return Math.max(1, whole + (rest > 1e-9 && g.rng && g.rng.combat.next() < rest ? 1 : 0));
}
/* The attack pattern's steps, shared with the hero kits (js/engine/kits). */
export const ready = (t, dt) => (t.cd -= dt) <= 0;
/* How fast a hero attacks: attack speed, or cast speed for spell casters (def.rate = 'castSpeed'). */
export const rateOf = t => t.s[t.def.rate || 'speed'] || 1;
export const rearm = t => { t.cd = t.s.cooldown / rateOf(t); };
/* Damage multiplier for this attack: 1, or the ultimate's when the bar is full (0 when the ultimate replaces the attack).
   Worlds without energy (old tests) give 1. */
export const strike = (g, t, target) => (g.attackMult ? g.attackMult(t, target) : 1);
/* Fills the energy bar after an attack, unless that attack fired the ultimate. */
export const charge = (g, t) => { if (g.afterAttack) g.afterAttack(t); t.ultNow = false; };   /* energy comes over time (world.js), not from attacks */
/* Ultimates look different: brighter and thicker. */
export const look = (t, mult) => (mult > 1 ? '#fff6c8' : t.def.color);

/* One swing: hits every enemy inside the arc and range, facing the target. onHit(e): more for each (the Inquisitor's Verdict). */
export function swingAt(g, t, tg, mult, ttl, onHit = null) {
  const ang = Math.atan2(tg.y - t.y, tg.x - t.x), half = upgradeOf(t, 'heretic_attack') ? Math.PI : Math.min(Math.PI, (t.def.arc || 120) * Math.PI / 360), r2 = t.s.range * t.s.range;
  const push = upgradeOf(t, 'sentinel_attack');
  for (const e of g.enemies) {
    if (e.dead) continue;
    const dx = e.x - t.x, dy = e.y - t.y;
    if (dx * dx + dy * dy > r2) continue;
    let da = Math.abs(Math.atan2(dy, dx) - ang);
    if (da > Math.PI) da = 2 * Math.PI - da;
    if (da > half) continue;
    g.attack(t, e, mult);
    if (push && !e.dead) knockback(g, e, push.knock * T);
    if (onHit && !e.dead) onHit(e);
  }
  g.fx?.slash(t.x, t.y, ang, half, t.s.range, ttl, look(t, mult), t);   /* t: the screen plays the hero's attack */
}

registerBehavior('swing', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const tg = pickTarget(g, t, t.s.range);
    if (!tg) return;
    const mult = strike(g, t, tg);
    if (mult === 0) { rearm(t); charge(g, t); return; }
    swingAt(g, t, tg, mult, mult > 1 ? 0.35 : 0.2);
    rearm(t); charge(g, t);
  }
});

/* Berserker: two swings in quick succession (the second 0.15 s after the first). Together they count as one attack for energy. */
export const DOUBLE_SWING_GAP = 0.15;
registerBehavior('doubleswing', {
  update(g, t, dt) {
    if (t.second > 0 && (t.second -= dt) <= 0) {
      const tg = pickTarget(g, t, t.s.range);
      if (tg) { const own = g.attackRoll; g.attackRoll = t.secondRoll || own; swingAt(g, t, tg, t.secondMult || 1, 0.16); g.attackRoll = own; }   /* the same attack: the same critical roll */
      if (--t.swingsLeft > 0) t.second = DOUBLE_SWING_GAP;   /* Third swing */
    }
    if (!ready(t, dt)) return;
    const tg = pickTarget(g, t, t.s.range);
    if (!tg) return;
    const mult = strike(g, t, tg);
    if (mult === 0) { rearm(t); charge(g, t); return; }
    swingAt(g, t, tg, mult, 0.16);
    t.second = DOUBLE_SWING_GAP; t.secondMult = mult; t.secondRoll = g.attackRoll; t.swingsLeft = (upgradeOf(t, 'berserker_attack') || { swings: 2 }).swings - 1;
    rearm(t); charge(g, t);
  }
});

/* Commander: launches the sword in a straight line toward the target, out to its range, hitting every enemy in the way once. */
registerBehavior('launch', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const tg = pickTarget(g, t, t.s.range);
    if (!tg) return;
    const mult = strike(g, t, tg);
    if (mult === 0) { rearm(t); charge(g, t); return; }
    const a = Math.atan2(tg.y - t.y, tg.x - t.x), crit = rollAttack(g, t);   /* critical or not for the whole throw, known now (shown on screen) */
    g.projs.push({ type: 'sword', owner: t, x: t.x, y: t.y, dx: Math.cos(a), dy: Math.sin(a), dist: 0, max: t.s.range + 20,
      hit: new Set(), scale: mult, color: look(t, mult), crit });
    rearm(t); charge(g, t);
  }
});

/* A real projectile: a bolt flies to its target and hits on arrival (see projectiles.js). With more than one target
   (Split bolt) it fires one bolt at each. */
registerBehavior('bolt', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const first = pickTarget(g, t, t.s.range);
    if (!first) return;
    const n = targetCount(g, t), list = n > 1 ? pickTargets(g, t, t.s.range, n) : [first];
    const mult = strike(g, t, list[0]), color = look(t, mult);
    if (mult === 0) { rearm(t); charge(g, t); return; }   /* the ultimate replaced this attack */
    for (const tg of list) g.projs.push({ type: 'bolt', owner: t, target: tg, x: t.x, y: t.y, scale: mult, color, size: mult > 1 ? 8 : 5,
      look: t.def.projLook || 'orb', speed: t.def.projSpeed || 0, dx: 1, dy: 0 });
    g.fx?.shot?.(t, Math.atan2(list[0].y - t.y, list[0].x - t.x));   /* the screen plays the hero's attack */
    rearm(t); charge(g, t);
  }
});

/* The Lightning Mage (Dec 19: "Lightning mage uses chain lightning"): a bolt that lands at once, then leaps on by the form's
   burst (kits/upgrades.js lightningmage_attack, which adds each enemy it reaches to p.links). One critical roll for it all. */
registerBehavior('arc', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const first = pickTarget(g, t, t.s.range);
    if (!first) return;
    const n = targetCount(g, t), list = n > 1 ? [...pickTargets(g, t, t.s.range, n)] : [first], mult = strike(g, t, list[0]);
    if (mult === 0) { rearm(t); charge(g, t); return; }   /* the ultimate replaced this attack */
    g.fx?.shot?.(t, Math.atan2(list[0].y - t.y, list[0].x - t.x));   /* the screen plays the hero's attack */
    const crit = rollAttack(g, t);
    for (const e of list) {
      if (e.dead) continue;
      const p = { owner: t, target: e, scale: mult, crit, links: [{ enemy: e, x: e.x, y: e.y }] };
      g.attack(t, e, mult); boltHit(g, p, e);
      g.ev?.emit('chain', { hero: t, links: p.links, crit });   /* for the picture (js/game/shaman-fx.js) */
    }
    rearm(t); charge(g, t);
  }
});

registerBehavior('shot', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    if (!pickTarget(g, t, t.s.range)) return;
    const n = targetCount(g, t);
    if (n > 1) {
      const list = pickTargets(g, t, t.s.range, n);
      if (!list.length) return;
      const mult = strike(g, t);
      for (const tg of list) { g.attack(t, tg, mult); g.fx?.beam(t.x, t.y, tg.x, tg.y, mult > 1 ? 0.16 : 0.08, look(t, mult), mult > 1 ? 6 : 3); }
      rearm(t); charge(g, t); return;
    }
    const tg = pickTarget(g, t, t.s.range);
    if (!tg) return;
    const mult = strike(g, t);
    g.attack(t, tg, mult); rearm(t); charge(g, t);
    g.fx?.beam(t.x, t.y, tg.x, tg.y, mult > 1 ? 0.16 : 0.08, look(t, mult), mult > 1 ? 6 : 3);
  }
});

registerBehavior('beam', {
  update(g, t, dt) {
    const r = t.s.range;
    let tg = t.lock;
    if (!(tg && !tg.dead && (tg.x - t.x) ** 2 + (tg.y - t.y) ** 2 <= r * r)) { tg = pickTarget(g, t, r); t.lock = tg; t.ramp = 0; }
    if (!tg) return;
    t.ramp += dt * t.s.rampRate;
    const k = Math.min(3, t.ramp);
    /* A beam has no separate attacks: it gains energy over time while burning, and the ultimate doubles one second of it. */
    if (!t.ultT && g.attackMult && t.energy >= t.s.energyMax) { strike(g, t); t.ultT = 1; }
    const mult = t.ultT > 0 ? 2 : 1;
    if (t.ultT > 0) t.ultT = Math.max(0, t.ultT - dt);
    g.attack(t, tg, (1 + k) * dt * mult, dt);
    g.fx?.beam(t.x, t.y, tg.x, tg.y, 0.12, t.def.color, 2 + k * 1.5);
  }
});

registerBehavior('boom', {
  update(g, t, dt) {
    if (t.proj || !ready(t, dt)) return;
    const tg = pickTarget(g, t, t.s.range);
    if (!tg) return;
    const a = Math.atan2(tg.y - t.y, tg.x - t.x), mult = strike(g, t, tg);
    if (mult === 0) { rearm(t); charge(g, t); return; }
    t.proj = { type: 'boomerang', owner: t, x: t.x, y: t.y, dx: Math.cos(a), dy: Math.sin(a), dist: 0, max: t.s.range, out: true, hit: new Set(), scale: mult, rot: 0 };
    g.projs.push(t.proj);
    const twin = upgradeOf(t, 'boomeranger_attack');
    if (twin) g.projs.push({ ...t.proj, dx: Math.cos(a + twin.spread), dy: Math.sin(a + twin.spread), hit: new Set(), scale: mult * twin.scale, extra: true });
    charge(g, t);
  }
});

registerBehavior('chain', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    let cur = pickTarget(g, t, t.s.range);
    if (!cur) return;
    const seen = new Set(), jr2 = (t.s.range * 0.8) ** 2, jumps = Math.round(t.s.jumps), mult = strike(g, t, cur);
    g.fx?.shot?.(t, Math.atan2(cur.y - t.y, cur.x - t.x));   /* the screen plays the hero's attack */
    let px = t.x, py = t.y, d = mult;   /* d scales the hit: 15% weaker each jump */
    const links = [];
    for (let j = 0; j <= jumps && cur; j++) {
      seen.add(cur); g.attack(t, cur, d); d *= 0.85;
      links.push({ enemy: cur, x: cur.x, y: cur.y });
      px = cur.x; py = cur.y;
      let next = null, nd = jr2;
      for (const e of g.enemies) {
        if (e.dead || seen.has(e)) continue;
        const dx = e.x - px, dy = e.y - py, dd = dx * dx + dy * dy;
        if (dd <= nd) { nd = dd; next = e; }
      }
      cur = next;
    }
    g.ev?.emit('chain', { hero: t, links });   /* for the picture: the bolt from his staff to each in turn (js/game/fx/storms.js) */
    rearm(t); charge(g, t);
  }
});

/* ---- Rogue forms. Since Dec 3 (v0.99.2) every basic attack goes for the enemy furthest along the path: aiming at the
   toughest left the crowds walking past (the Assassin and Toxicologist lost 3.5 waves of the climb test to it). Kept for
   ultimates and later use: "the strongest, toughest enemy" is the toughest KIND in range first (boss, then brute, grunt,
   runner: TOUGHNESS), even at 1 life left; among the same kind, the one with the most life left. ---- */
export const TOUGHNESS = { boss: 4, tough: 3.5, brute: 3, summoner: 3, regener: 3, stunner: 2.5, immune: 2.5, grunt: 2, runner: 1, minion: 0 };
export const tough = e => (e.def && e.def.boss ? TOUGHNESS.boss : TOUGHNESS[e.type] || 0);
export function pickStrongest(g, t, range, except = null) {
  const r2 = range * range; let best = null;
  for (const e of g.enemies) {
    if (e.dead || e === except) continue;
    const dx = e.x - t.x, dy = e.y - t.y;
    if (dx * dx + dy * dy <= r2 && (!best || tough(e) > tough(best) || (tough(e) === tough(best) && e.hp > best.hp))) best = e;
  }
  return best;
}

/* def.bane: more damage against bosses and big enemies (TOUGHNESS 3 or more: Ironhide, Brute, Summoner, Regenerator). */
const bane = (t, e) => (t.def.bane && tough(e) >= TOUGHNESS.brute ? 1 + t.def.bane : 1);
/* Assassin: teleports behind the enemy furthest along the path in range and strikes once. (The hero stays on its tile; the
   blink is drawn from t.blink.) */
registerBehavior('assassin', {
  update(g, t, dt) {
    if (t.blink && (t.blink.t -= dt) <= 0) t.blink = null;
    if (!ready(t, dt)) return;
    const tg = pickTarget(g, t, t.s.range);
    if (!tg) return;
    const mult = strike(g, t, tg);
    if (mult === 0) { rearm(t); charge(g, t); return; }
    const len = Math.hypot(tg.x - t.x, tg.y - t.y) || 1, bx = tg.x + (tg.x - t.x) / len * 16, by = tg.y + (tg.y - t.y) / len * 16;
    t.blink = { x: bx, y: by, t: 0.4 };   /* Dec 15: a shadowy figure there, long enough to be seen */
    g.fx?.beam(t.x, t.y, bx, by, 0.12, 'rgba(155,107,214,.55)', 2);
    const a = Math.atan2(tg.y - by, tg.x - bx);
    g.attack(t, tg, mult * bane(t, tg));
    g.fx?.slash(bx, by, a - 0.5, Math.PI / 3, 26, 0.18, look(t, mult), t);   /* after its hit: the screen shows them together */
    if (!tg.dead) {   /* Dec 15: "The clone also attack twice": a second strike, crossing the first, with its own roll */
      const own = g.attackRoll; g.attackRoll = {};
      g.attack(t, tg, mult * bane(t, tg));
      g.fx?.slash(bx, by, a + 0.5, Math.PI / 3, 26, 0.18, look(t, mult), t);
      g.attackRoll = own;
    }
    const spree = upgradeOf(t, 'assassin_attack');   /* a kill strikes the next one at once */
    for (let k = 0, last = tg; spree && last.dead && k < spree.chain; k++) {
      const next = pickTarget(g, t, t.s.range);
      if (!next) break;
      g.attack(t, next, mult * bane(t, next)); last = next;
      g.fx?.slash(next.x, next.y, 0, Math.PI / 3, 26, 0.18, look(t, mult), t);
    }
    rearm(t); charge(g, t);
  }
});

/* Toxicologist and Alchemist: two thrown projectiles at the enemy furthest along the path in range, one after the other
   (Dec 15: "thrown in succession": the second waits PAIR_GAP s in her hand). The Alchemist's are one fire and one toxic
   concoction (`as`); the Toxicologist's are two toxic daggers. */
export const PAIR_GAP = 0.15;
function throwPair(g, t, mult, lookName, speed, types) {
  const tg = t._tg, len = Math.hypot(tg.x - t.x, tg.y - t.y) || 1, nx = -(tg.y - t.y) / len * 6, ny = (tg.x - t.x) / len * 6;
  types.forEach((as, k) => g.projs.push({ type: 'bolt', owner: t, target: tg, x: t.x + (k ? -nx : nx), y: t.y + (k ? -ny : ny), scale: mult,
    color: look(t, mult), size: mult > 1 ? 7 : 5, look: lookName, speed, dx: 1, dy: 0, as, ...(k ? { wait: PAIR_GAP } : {}) }));
}
function thrower(lookName, speed, types) {
  return {
    update(g, t, dt) {
      if (!ready(t, dt)) return;
      const tg = pickTarget(g, t, t.s.range);
      if (!tg) return;
      const mult = strike(g, t, tg);
      if (mult === 0) { rearm(t); charge(g, t); return; }
      t._tg = tg; throwPair(g, t, mult, lookName, speed, typeof types === 'function' ? types(t) : types); t._tg = null;
      const other = upgradeOf(t, 'toxicologist_attack') && pickTarget(g, t, t.s.range, tg);   /* a third dagger, at the next one along */
      if (other) g.projs.push({ type: 'bolt', owner: t, target: other, x: t.x, y: t.y, scale: mult, color: look(t, mult), size: mult > 1 ? 7 : 5, look: lookName, speed, dx: 1, dy: 0, as: null });
      rearm(t); charge(g, t);
    }
  };
}
registerBehavior('daggers', thrower('dagger', 620, [null, null]));   /* Dec 15: as fast as arrows (was 560) */
registerBehavior('concoctions', thrower('flask', 420, ['fire', 'toxic']));

/* ---- Druid forms ---- */
/* Animalic Druid: a wolf fights for the Druid. It runs after the enemy furthest along the path within the Druid's range and
   bites in a cone in front of it (physical; the Animalic Druid's hits bleed). Without a target it trots back to the Druid.
   The wolf attacks at the Druid's cast speed and its hits are credited to the Druid (ailments, energy, the meter), with the
   minion stats on top (minionDamage, minionSpeed, minion crits: t.ms, see minionStats). While enraged
   (the ultimate) it is bigger, with twice the reach and twice the damage. State: t.wolf = { x, y, face, bite }. */
export const WOLF = { speed: 150, reach: 30, arc: 110, rageSpeed: 1.25 };
registerBehavior('wolf', {
  update(g, t, dt) {
    const w = (t.wolf ||= { x: t.x + 14, y: t.y + 10, face: 1, bite: 0 });
    if (t.rage > 0) t.rage = Math.max(0, t.rage - dt);
    if (w.bite > 0) w.bite = Math.max(0, w.bite - dt);
    const big = t.rage > 0, reach = WOLF.reach * (big ? 2 : 1), tg = pickTarget(g, t, t.s.range);
    const gx = tg ? tg.x : t.x + 14, gy = tg ? tg.y : t.y + 10, dx = gx - w.x, dy = gy - w.y, dist = Math.hypot(dx, dy);
    const stop = tg ? reach * 0.6 : 1;
    if (dist > stop) { const step = Math.min(dist - stop, WOLF.speed * (big ? WOLF.rageSpeed : 1) * dt); w.x += dx / dist * step; w.y += dy / dist * step; }
    if (Math.abs(dx) > 2) w.face = dx < 0 ? -1 : 1;
    spiritWolves(g, t, dt, big);
    t.cd -= dt;
    if (!tg || t.cd > 0 || dist > reach) return;
    const mult = strike(g, t, tg), ms = t.ms || t.s;
    t.cd = t.s.cooldown / (rateOf(t) * (t.s.minionSpeed || 1));
    if (mult === 0) { charge(g, t); return; }
    const ang = Math.atan2(tg.y - w.y, tg.x - w.x), half = WOLF.arc * Math.PI / 360, r2 = (reach + 6) ** 2, dmg = mult * (big ? (relicOf(t, 'animalic') || { bite: 2 }).bite : 1), scent = upgradeOf(t, 'animalic_attack');
    const bit = [], crit = rollAttack(g, t, ms);
    for (const e of g.enemies) {
      if (e.dead) continue;
      const ex = e.x - w.x, ey = e.y - w.y;
      if (ex * ex + ey * ey > r2) continue;
      let da = Math.abs(Math.atan2(ey, ex) - ang);
      if (da > Math.PI) da = 2 * Math.PI - da;
      if (da <= half || ex * ex + ey * ey < 100) { bit.push(e); g.attack(t, e, dmg * (scent && e.fx && e.fx.bleed ? 1 + scent.more : 1), 1, null, ms); }
    }
    w.bite = 0.15;
    g.ev?.emit('wolfBite', { hero: t, enemies: bit, ang, crit, big });   /* for the picture: a cut on each, like a swing's */
    g.fx?.slash(w.x, w.y, ang, half, reach + 6, 0.16, look(t, mult));
    charge(g, t);
  }
});

/* The pack: spirit wolves beside the enraged wolf, each after its own enemy (the next ones along the path), biting it for
   `scale` of a hit. t.spirits: [{ x, y, face, bite, cd }] while enraged. */
function spiritWolves(g, t, dt, big) {
  const u = upgradeOf(t, 'animalic_ult');
  if (!u || !big) { t.spirits = null; return; }
  t.spirits ||= Array.from({ length: u.wolves }, (_, k) => ({ x: t.wolf.x + (k ? 16 : -16), y: t.wolf.y + 8, face: 1, bite: 0, cd: 0.2 * k }));
  const list = [...pickTargets(g, t, t.s.range, u.wolves + 1)];
  t.spirits.forEach((w, k) => {
    if (w.bite > 0) w.bite = Math.max(0, w.bite - dt);
    w.cd -= dt;
    const tg = list[Math.min(k + 1, list.length - 1)];
    if (!tg) return;
    const dx = tg.x - w.x, dy = tg.y - w.y, dist = Math.hypot(dx, dy), stop = WOLF.reach * 0.6;
    if (dist > stop) { const s = Math.min(dist - stop, WOLF.speed * WOLF.rageSpeed * dt); w.x += dx / dist * s; w.y += dy / dist * s; }
    if (Math.abs(dx) > 2) w.face = dx < 0 ? -1 : 1;
    if (w.cd > 0 || dist > WOLF.reach) return;
    w.cd = t.s.cooldown / (rateOf(t) * (t.s.minionSpeed || 1)); w.bite = 0.15;
    g.attack(t, tg, u.scale, 1, null, t.ms || t.s);
  });
}

/* Naturist Druid: grows a patch of thorns on the path just ahead of an enemy within range (one per cast, so cast speed grows
   them faster): the one furthest along that has none of the Druid's patches in front of it yet (thornSpot), so the patches
   spread over the enemies instead of piling up on the first one. A patch lasts 1.5 seconds and hurts every enemy standing in it a few times a
   second (see zones.js). Up to 8 of a Druid's patches at once (the oldest goes). The ultimate makes every patch erupt in
   spikes (ultimates.js), including the one grown with it. */
export const THORNS = { life: 1.5, every: 0.25, scale: 0.45, radius: 22, ahead: 0.6, max: 8 };
const spot = { x: 0, y: 0 };
const ahead = (g, e, out) => pathPos(g.path, Math.min(g.path.length - 1.001, e.d / T + THORNS.ahead), out);
function thornSpot(g, t, first) {
  const r2 = t.s.range * t.s.range, near2 = (THORNS.radius * 2) ** 2;
  const list = g.enemies.filter(e => !e.dead && (e.x - t.x) ** 2 + (e.y - t.y) ** 2 <= r2).sort((a, b) => b.d - a.d);
  for (const e of list) {
    ahead(g, e, spot);
    if (!g.zones.some(z => z.type === 'thorns' && z.owner === t && z.t > 0 && (z.x - spot.x) ** 2 + (z.y - spot.y) ** 2 < near2)) return spot;
  }
  ahead(g, first, spot); return spot;
}
registerBehavior('thorns', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const tg = pickTarget(g, t, t.s.range);
    if (!tg) return;
    const mult = strike(g, t, tg);
    rearm(t);
    if (mult !== 0) {
      thornSpot(g, t, tg);
      const life = lasting(t, THORNS.life) * (relicOf(t, 'naturist') || { times: 1 }).times;   /* Brambles: twice as long */
      g.zones.push({ type: 'thorns', owner: t, x: spot.x, y: spot.y, r: THORNS.radius, t: life, life, next: 0,
        every: THORNS.every, scale: THORNS.scale * mult, spikeT: 0 });
      let mine = 0;
      for (let i = g.zones.length - 1; i >= 0; i--) { const z = g.zones[i]; if (z.type === 'thorns' && z.owner === t && ++mine > THORNS.max) z.t = 0; }
    }
    if (t.erupt) { t.erupt = false; if (g.erupt) g.erupt(t); }
    charge(g, t);
  }
});

/* Lunar Druid: moonlight beams the MOONBEAM.max enemies in range furthest along the path at once (cold damage, 70% of a hit
   each) and slows them. (Before Dec 2 it beamed every enemy in range: its slow held whole crowds.) */
export const MOONBEAM = { scale: 0.7, max: 4 };
registerBehavior('moonbeam', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const first = pickTarget(g, t, t.s.range);
    if (!first) return;
    const mult = strike(g, t, first);
    rearm(t);
    if (mult !== 0) {
      const wax = upgradeOf(t, 'lunar_attack'), gaze = wax ? new Map() : null;
      const crit = rollAttack(g, t);   /* one roll for all the beams of one cast */
      for (const e of [...pickTargets(g, t, t.s.range, MOONBEAM.max)]) {
        const held = wax ? ((t.gaze && t.gaze.get(e)) || 0) : 0;   /* seconds this enemy has been in the light */
        if (wax) gaze.set(e, held + t.s.cooldown / rateOf(t));
        g.attack(t, e, MOONBEAM.scale * mult * (wax ? 1 + Math.min(wax.max, held * wax.perSecond) : 1));
        if (g.ev) g.ev.emit('moonbeam', { hero: t, enemy: e, crit });   /* Dec 15: a beam of moonlight from the sky (game.js, fx/moonbeam.js) */
        else g.fx?.beam(t.x, t.y - 6, e.x, e.y, 0.14, mult > 1 ? '#ffffff' : 'rgba(200,220,255,.75)', mult > 1 ? 3 : 2);
      }
      t.gaze = gaze;
    }
    charge(g, t);
  }
});
