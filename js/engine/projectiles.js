import { POISON_POOL, EMPOWER, orbBurst, FAN } from './ultimates.js';
import { lasting } from './effects.js';
import { upgradeOf, boltHit } from './upgrades.js';
import { relicOf } from './legend-perks.js';
/* Projectile types. A projectile has update(g, p, dt) -> false when finished, and optional onEnd(g, p). How it looks is decided by the renderer. */
export const BOLT_SPEED = 380;   /* pixels per second */
/* The boomerang's pace along its way, k: 0 at his hand, 1 at the turn: from BOOM.fast down to BOOM.slow, times the average
   speed's share (scaled so the whole flight takes as long as at an even 380 px/s: 1 / pace averages 1 over the way). */
export const BOOM = { fast: 1.8, slow: 0.3 };
const BOOM_K = Math.log(BOOM.fast / BOOM.slow) / (BOOM.fast - BOOM.slow);
export const boomPace = k => BOOM_K * (BOOM.slow + (BOOM.fast - BOOM.slow) * (1 - Math.max(0, Math.min(1, k))));
/* the Boomerang form's spinning blades: radians a second, and how much faster each blade past the first makes them */
export const ORBIT_SPIN = 4, ORBIT_MORE = 0.3;
export const PROJECTILES = {
  /* Homing bolt: flies to its target and hits on arrival. If the target dies first, the bolt fizzles. */
  bolt: {
    update(g, p, dt) {
      const e = p.target;
      if (!e || e.dead) return false;
      if (p.wait > 0) { p.wait -= dt; p.x = p.owner.x; p.y = p.owner.y; return true; }   /* the second of a pair, still in the hand (behaviors.js PAIR_GAP) */
      const dx = e.x - p.x, dy = e.y - p.y, len = Math.hypot(dx, dy), step = (p.speed || BOLT_SPEED) * dt;
      if (len) { p.dx = dx / len; p.dy = dy / len; }
      if (len <= step + 6) {
        p.slowed = !!(e.fx && (e.fx.chill || e.fx.slow));   /* before this hit, which may slow it too */
        { g.attackRoll = p.attackRoll || (p.attackRoll = {}); g.attack(p.owner, e, p.scale, 1, p.as || null, p.stats || null);   /* stats: a minion's bolt (the Summoner's imps) */
          boltHit(g, p, e); g.attackRoll = null; }   /* what it does around its target is the same attack: the same roll */
        return false;
      }
      p.x += p.dx * step; p.y += p.dy * step;
      return true;
    }
  },
  /* The Mage's Fusion orb (Empower): flies to its target, or on to where it was if it died, and bursts there. */
  orb: {
    update(g, p, dt) {
      const e = p.target;
      if (e && !e.dead) { p.tx = e.x; p.ty = e.y; }
      const dx = p.tx - p.x, dy = p.ty - p.y, len = Math.hypot(dx, dy), step = EMPOWER.orb.speed * dt;
      if (len) { p.dx = dx / len; p.dy = dy / len; }
      if (len <= step + 4) { p.x = p.tx; p.y = p.ty; orbBurst(g, p); return false; }
      p.x += p.dx * step; p.y += p.dy * step;
      return true;
    }
  },
  /* Commander's thrown sword: flies straight out to the Commander's range, hitting every enemy it passes once. */
  sword: {
    update(g, p, dt) {
      const step = 520 * dt;
      p.x += p.dx * step; p.y += p.dy * step; p.dist += step;
      for (const e of g.enemies) {
        if (e.dead || p.hit.has(e)) continue;
        const ex = e.x - p.x, ey = e.y - p.y;
        if (ex * ex + ey * ey <= (e.def.radius + 10) ** 2) { p.hit.add(e); { g.attackRoll = p.attackRoll || (p.attackRoll = {}); g.attack(p.owner, e, p.scale); g.attackRoll = null; } }
      }
      if (p.dist < p.max) return true;
      if (p.back || !upgradeOf(p.owner, 'commander_attack')) return false;
      p.back = true; p.dist = 0; p.dx = -p.dx; p.dy = -p.dy; p.hit.clear();   /* Recall: back the way it came */
      return true;
    }
  },
  /* The Rogue's Fan of knives: flies straight out to its reach, cutting every enemy it passes once (zones.js fan). */
  knife: {
    update(g, p, dt) {
      const step = FAN.speed * dt;
      p.x += p.dx * step; p.y += p.dy * step; p.dist += step;
      for (const e of g.enemies) {
        if (e.dead || p.hit.has(e)) continue;
        const ex = e.x - p.x, ey = e.y - p.y;
        if (ex * ex + ey * ey <= (e.def.radius + 8) ** 2) { p.hit.add(e); g.attackRoll = p.attackRoll; g.attack(p.owner, e, p.scale); g.attackRoll = null; }
      }
      return p.dist < p.max;
    }
  },
  /* Marksman's piercing shot: charges at the Ranger, then flies straight on, hitting every enemy it passes once. */
  pierce: {
    update(g, p, dt) {
      if (p.charge > 0) { p.charge -= dt; p.x = p.owner.x; p.y = p.owner.y; return true; }
      const step = 900 * dt;
      p.x += p.dx * step; p.y += p.dy * step; p.dist += step;
      for (const e of g.enemies) {
        if (e.dead || p.hit.has(e)) continue;
        const ex = e.x - p.x, ey = e.y - p.y;
        if (ex * ex + ey * ey <= (e.def.radius + 8) ** 2) { p.hit.add(e); { g.attackRoll = p.attackRoll || (p.attackRoll = {}); g.attack(p.owner, e, p.scale); g.attackRoll = null; } }
      }
      return p.dist < p.max;
    }
  },
  /* Boomerang Ranger's spinning boomerang: circles the Ranger. All of one Ranger's spinning boomerangs share the circle,
     spaced evenly (two are opposite each other, three are a third of a turn apart). Each enemy is hit at most every 0.4 s. */
  orbit: {
    update(g, p, dt) {
      if ((p.t -= dt) <= 0) return false;
      const o = p.owner, mine = [];
      for (const q of g.projs) if (q.type === 'orbit' && q.owner === o && q.t > 0) mine.push(q);
      const idx = mine.indexOf(p);
      if (idx === 0) o.orbitA = (o.orbitA || 0) + ORBIT_SPIN * (1 + ORBIT_MORE * (mine.length - 1)) * dt;   /* Dec 15: "getting more boomerangs means they spin faster" */
      const a = (o.orbitA || 0) + idx * 2 * Math.PI / mine.length, r = Math.min(90, o.s.range * 0.45);
      p.x = o.x + Math.cos(a) * r; p.y = o.y + Math.sin(a) * r; p.rot += dt * 15;
      for (const [e, left] of p.hitT) { if (left - dt <= 0) p.hitT.delete(e); else p.hitT.set(e, left - dt); }
      for (const e of g.enemies) {
        if (e.dead || p.hitT.has(e)) continue;
        const ex = e.x - p.x, ey = e.y - p.y;
        if (ex * ex + ey * ey <= 256) { p.hitT.set(e, p.rehit || 0.4); { g.attackRoll = p.attackRoll || (p.attackRoll = {}); g.attack(o, e, p.scale); g.attackRoll = null; } }
      }
      return true;
    }
  },
  boomerang: {
    update(g, p, dt) {
      /* flies faster with attack speed, so attack-speed bonuses help it. Dec 15: "faster on its way and slower when it turns
         around": quickest leaving his hand, slowing to the turn, picking up again on the way back (the same time in all) */
      const base = 380 * (p.owner.s.speed || 1) * dt;
      if (p.out) {
        const step = base * boomPace(p.dist / p.max);
        p.x += p.dx * step; p.y += p.dy * step; p.dist += step;
        if (p.dist >= p.max) { p.out = false; p.hit.clear(); p.back = 0; }
      } else {
        const step = base * boomPace(1 - (p.back || 0) / p.max);
        const vx = p.owner.x - p.x, vy = p.owner.y - p.y, len = Math.hypot(vx, vy);
        if (len <= step) return false;
        p.x += vx / len * step; p.y += vy / len * step; p.back = (p.back || 0) + step;
      }
      p.rot += dt * 15;
      for (const e of g.enemies) {
        if (e.dead || p.hit.has(e)) continue;
        const dx = e.x - p.x, dy = e.y - p.y;
        if (dx * dx + dy * dy <= 256) { p.hit.add(e); { g.attackRoll = p.attackRoll || (p.attackRoll = {}); g.attack(p.owner, e, p.scale); g.attackRoll = null; } }
      }
      return true;
    },
    onEnd(g, p) { if (p.extra) return; p.owner.proj = null; p.owner.cd = p.owner.s.cooldown / p.owner.s.speed; }
  }
};
/* A thrown bottle (Toxicologist's poison flask): flies in an arc to a spot on the ground (not to an enemy), then leaves a
   zone there (p.land is the zone type). How high it arcs is up to the renderer (p.t / p.dur). */
PROJECTILES.flask = {
  update(g, p, dt) {
    p.t += dt;
    const k = Math.min(1, p.t / p.dur);
    p.x = p.sx + (p.tx - p.sx) * k; p.y = p.sy + (p.ty - p.sy) * k;
    if (k < 1) return true;
    g.zones.push(newZone(p.land, p.owner, p.tx, p.ty));
    return false;
  }
};
const brewOf = owner => relicOf(owner, 'toxicologist');   /* Potent brew: a bigger puddle, stronger poison */
const newZone = (type, owner, x, y) => (type === 'poisonpool'
  ? { type, owner, x, y, r: POISON_POOL.radius * (brewOf(owner) ? brewOf(owner).wider : 1), t: lasting(owner, POISON_POOL.seconds), next: 0, every: POISON_POOL.every, ...(brewOf(owner) ? { brew: brewOf(owner).poison } : {}) }
  : { type, owner, x, y, r: 30, t: 5 });

export function updateProjectiles(g, dt) {
  const list = g.projs; let j = 0;
  for (let i = 0; i < list.length; i++) {
    const p = list[i], type = PROJECTILES[p.type];
    g.basicNow = p.basic ? p.owner : null;   /* a basic attack's projectile: its hits are the basic attack's (ultimates.js) */
    if (type.update(g, p, dt)) list[j++] = p; else if (type.onEnd) type.onEnd(g, p);
  }
  g.basicNow = null;
  list.length = j;
}
