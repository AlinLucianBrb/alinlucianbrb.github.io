/* The Shaman: chain lightning (the chain behavior in behaviors.js) and Tornado (Dec 19: an attack, was Ancestral call): a
   whirlwind that follows the first enemy and strikes everything in it.
   At level 15:
   - Witch Doctor: fast poison darts; each one Voodoo-links its target with up to 2 enemies near it for 4 seconds, and 30% of
     the damage any linked enemy takes is dealt to the others; Plague of flies sends a swarm down the path,
     leaving a poisonous trail;
   - Totemist: each cast plants a totem on the path near him (up to 3, 12 s each), in turn Flame, Frost and Storm;
     totems stand among the enemies and take no tile, and fight with his minion stats; Totem surge makes them all pulse;
   - Earthcaller: Fissure, a crack along the path behind the leading enemy that hits everyone on it and stuns them for a
     moment; Tectonic shift heaves the ground and pushes every enemy back (knockback, js/engine/enemies.js). */
import { registerBehavior, ready, rearm, strike, charge, look, pickTarget } from '../behaviors.js';
import { registerUltimate } from '../ultimates.js';
import { PROJECTILES } from '../projectiles.js';
import { ZONES } from '../zones.js';
import { inflict, chillFreeze } from '../combat.js';
import { applyEffect, EFFECT_HOOKS, lasting } from '../effects.js';
import { knockback, pathPos } from '../enemies.js';
import { T } from '../../content/data.js';
import { upgradeOf, around } from '../upgrades.js';
import { relicOf } from '../legend-perks.js';

const near = (a, b, r) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 <= r * r;

/* ---- Shaman ---- */
/* Tornado (Dec 19: "a tornado spawns and follows the first target gradually over 3 sec and then fades, in this time it attacks
   all enemies every 0.3s"): it rises where the target stands, drifts after it at TORNADO.speed px/s (when that one is gone,
   after the enemy nearest to it), and every TORNADO.every s each enemy within TORNADO.radius takes TORNADO.scale of a hit. */
export const TORNADO = { seconds: 3, every: 0.3, radius: 55, scale: 0.4, speed: 70 };
registerUltimate('tornado', { name: 'Tornado', desc: 'A tornado follows the first enemy for {t:3}, dealing {0.4} to every enemy in it every 0.3 seconds.', damageMult: 1,
  onFire(w, h, target) {
    if (!target) return;
    w.zones.push({ type: 'tornado', owner: h, x: target.x, y: target.y, r: TORNADO.radius, t: lasting(h, TORNADO.seconds), next: TORNADO.every / 2, target });
  } });
ZONES.tornado = {
  update(g, z, dt) {
    if ((z.t -= dt) <= 0) return false;
    if (!z.target || z.target.dead) {
      z.target = null; let best = Infinity;
      for (const e of g.enemies) { const d = e.dead ? Infinity : (e.x - z.x) ** 2 + (e.y - z.y) ** 2; if (d < best) { best = d; z.target = e; } }
    }
    if (z.target) {
      const dx = z.target.x - z.x, dy = z.target.y - z.y, d = Math.hypot(dx, dy), s = Math.min(d, TORNADO.speed * dt);
      if (d > 0) { z.x += dx / d * s; z.y += dy / d * s; }
    }
    if ((z.next -= dt) <= 0) {
      z.next += TORNADO.every;
      const hits = g.enemies.filter(e => !e.dead && near(e, z, z.r));
      for (const e of hits) g.attack(z.owner, e, TORNADO.scale);
      if (hits.length) g.ev?.emit('tornadoHit', { zone: z, hits });   /* for the picture */
    }
    return true;
  }
};
/* Ancestral call: his ultimate until Dec 19 (kept for tools and old saves). */
export const ANCESTRAL = { seconds: 6, mods: [{ stat: 'speed', type: 'inc', value: 0.25 }, { stat: 'castSpeed', type: 'inc', value: 0.25 }] };
registerUltimate('ancestral', { buff: 'ancestral', name: 'Ancestral call', desc: 'For {t:6}, heroes within the Shaman\'s range (the Shaman too) attack and cast 25% faster.', damageMult: 1,
  onFire(w, h) {
    for (const o of w.heroes) if (near(o, h, h.s.range)) w.addBuff(o, 'ancestral', 'Ancestral call', ANCESTRAL.mods, ANCESTRAL.seconds, h);
    w.fx?.slash(h.x, h.y, 0, Math.PI, h.s.range, 0.5, 'rgba(122,208,224,.3)');
  } });

/* ---- Witch Doctor ---- */
/* Voodoo link: a group of enemies; damage to one passes 30% to each other linked enemy still in the group. */
export const LINK = { seconds: 4, others: 2, reach: 80, share: 0.3 };
export function voodoo(g, tg, by = null) {
  const u = upgradeOf(by, 'witchdoctor_attack') || LINK, grp = { members: [tg], share: u.share };
  const others = g.enemies.filter(e => !e.dead && e !== tg && near(e, tg, LINK.reach)).sort((a, b) => ((a.x - tg.x) ** 2 + (a.y - tg.y) ** 2) - ((b.x - tg.x) ** 2 + (b.y - tg.y) ** 2) || b.d - a.d);
  grp.members.push(...others.slice(0, u.others));
  for (const m of grp.members) (m.fx ||= {}).link = { t: LINK.seconds * (by && by.s && by.s.duration || 1), grp };
  return grp;
}
EFFECT_HOOKS.damage.link = (w, hero, e, amount, type, f) => {
  for (const o of f.grp.members) if (o !== e && !o.dead && o.fx && o.fx.link && o.fx.link.grp === f.grp) w.hit(hero, o, amount * (f.grp.share ?? LINK.share), type, true);
};
/* The darts go to the enemy furthest along the path that is not linked yet, so the links spread; if every enemy in range is
   linked, to the first. */
function unlinked(g, t) {
  const r2 = t.s.range * t.s.range; let best = null;
  for (const e of g.enemies) {
    if (e.dead || (e.fx && e.fx.link && e.fx.link.t > 0) || (e.x - t.x) ** 2 + (e.y - t.y) ** 2 > r2) continue;
    if (!best || e.d > best.d) best = e;
  }
  return best || pickTarget(g, t, t.s.range);
}
registerBehavior('darts', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const tg = unlinked(g, t);
    if (!tg) return;
    const mult = strike(g, t, tg);
    rearm(t);
    if (mult !== 0) {
      voodoo(g, tg, t);
      g.projs.push({ type: 'bolt', owner: t, target: tg, x: t.x, y: t.y, scale: mult, color: look(t, mult), size: mult > 1 ? 7 : 4, look: 'dart', speed: 640, dx: 1, dy: 0 });
    }
    charge(g, t);
  }
});
/* Plague of flies: a swarm flies the whole path, from the gate back to the entrance, poisoning everything it passes (every
   enemy within 34 px, five times a second, as if hit for 0.75x by the Witch Doctor). */
/* Dec 19, "leaving a poisonous trail behind": the path it flew over stays foul for BLIGHT.seconds; every BLIGHT.every s each enemy
   within BLIGHT.reach px of it is poisoned as if hit for BLIGHT.scale of a hit (one zone for a swarm's whole trail, so an enemy
   is never poisoned twice by it at once). */
export const BLIGHT = { seconds: 2.5, gap: 20, every: 0.5, reach: 20, scale: 0.25 };
ZONES.blight = {
  update(g, z, dt) {
    z.t -= dt;
    let j = 0; for (const m of z.marks) if ((m.t -= dt) > 0) z.marks[j++] = m;
    z.marks.length = j;
    if ((z.next -= dt) <= 0) {
      z.next += BLIGHT.every;
      const black = relicOf(z.owner, 'witchdoctor');
      for (const e of g.enemies) if (!e.dead && z.marks.some(m => near(e, m, BLIGHT.reach))) inflict(g, z.owner, e, 'poison', z.owner.s.damage * BLIGHT.scale * (black ? black.poison : 1));
    }
    return z.t > 0 || z.marks.length > 0;
  }
};
export const FLIES = { speed: 160, reach: 34, every: 0.2, scale: 0.75 };   /* a tick every 32 px: no enemy is skipped */
registerUltimate('flies', { name: 'Plague of flies', desc: 'A swarm of flies crosses the whole path, from the gate to the entrance, poisoning every enemy it passes and leaving a poisonous trail for {t:2.5}.', damageMult: 1,
  onFire(w, h) { w.projs.push({ type: 'swarm', owner: h, d: (w.path.length - 1.001) * T, x: 0, y: 0, next: 0 }); } });
PROJECTILES.swarm = {
  update(g, p, dt) {
    const end = (g.path.length - 1.001) * T;
    if (p.back ? p.d >= end : p.d <= 0) {   /* reached the entrance: done, or (Returning swarm) the way back */
      if (p.back || !upgradeOf(p.owner, 'witchdoctor_ult')) return false;
      p.back = true;
    }
    p.t = (p.t || 0) + dt;          /* time flying (the drawing's flutter) */
    p.d = p.back ? Math.min(end, p.d + FLIES.speed * dt) : Math.max(0, p.d - FLIES.speed * dt);
    pathPos(g.path, p.d / T, p);
    if (!p.trail) g.zones.push(p.trail = { type: 'blight', owner: p.owner, x: p.x, y: p.y, t: 0.2, next: BLIGHT.every, marks: [] });
    p.trail.t = 0.2;
    if (p.mark === undefined || Math.abs(p.d - p.mark) >= BLIGHT.gap) { p.mark = p.d; p.trail.marks.push({ x: p.x, y: p.y, t: lasting(p.owner, BLIGHT.seconds) }); }
    if ((p.next -= dt) <= 0) {
      p.next = FLIES.every;
      const black = relicOf(p.owner, 'witchdoctor');   /* Black swarm: wider, and harder */
      const hits = g.enemies.filter(e => !e.dead && near(e, p, FLIES.reach * (black ? black.wider : 1))), ox = p.ox ?? p.x, oy = p.oy ?? p.y;
      if (hits.length) g.ev?.emit('flyBite', { hits, dx: p.x - ox, dy: p.y - oy });   /* for the picture, and the way it flies */
      p.ox = p.x; p.oy = p.y;
      for (const e of hits) inflict(g, p.owner, e, 'poison', p.owner.s.damage * FLIES.scale * (black ? black.poison : 1));
    }
    return true;
  }
};

/* ---- Totemist ---- */
/* Totems: a zone on a path tile (totemSpots). Kinds, in turn: Flame (every second a fire bolt at each of the 3
   nearest enemies, which burns), Frost (twice a second, slows everything within 70 px and chills it with a little cold
   damage), Storm (every 1.2 s, chain lightning: the nearest, then leaping on to the next nearest, up to 3, 15% weaker each
   leap). Dec 21: Flame had one target and Storm struck 3 at once ("fire should attack with multiple projectiles, lightning
   should chain lightning"). They use the Totemist's minion stats. */
export const TOTEM = { max: 3, life: 12, reach: 110, kinds: ['flame', 'frost', 'storm'],
  flame: { every: 1, scale: 0.6, targets: 3 }, frost: { every: 0.5, scale: 0.15, radius: 70 }, storm: { every: 1.2, scale: 0.5, targets: 3, leap: 90, falloff: 0.85 } };
/* Path tiles for a totem, best first: on the path (where the enemies walk, so Totem surge hits them; a totem takes no tile a
   hero could stand on), within the hero's range if any is, one without a totem of his yet, then nearest the hero. */
export function totemSpots(g, t) {
  const reach = Math.max(t.s.range || 0, 1.5 * T), taken = new Set(g.zones.filter(z => z.type === 'totem' && z.owner === t && z.t > 0).map(z => z.cx + ',' + z.cy));
  const out = g.path.map(([cx, cy]) => {
    const d2 = ((cx + 0.5) * T - t.x) ** 2 + ((cy + 0.5) * T - t.y) ** 2;
    return { cx, cy, rank: (d2 <= reach * reach ? 0 : 1e7) + (taken.has(cx + ',' + cy) ? 1e6 : 0) + d2 };
  });
  return out.sort((a, b) => a.rank - b.rank || a.cy - b.cy || a.cx - b.cx);
}
registerBehavior('totems', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const tg = pickTarget(g, t, t.s.range);
    if (!tg) return;
    const mult = strike(g, t, tg);
    rearm(t);
    if (mult !== 0) {
      /* A new totem only when one is missing (up to 3; a path preview keeps one): a kind that is not standing yet, taking
         them in turn after the last one placed (Flame, Frost, Storm, Flame...), so a Shaman on the Totemist path, who keeps
         one totem at a time, cycles through all three as each expires. */
      const mine = g.zones.filter(z => z.type === 'totem' && z.owner === t && z.t > 0);
      const spot = mine.length < (t.totemMax || TOTEM.max) && totemSpots(g, t)[0];
      if (spot) {
        const n = TOTEM.kinds.length, from = (t.lastTotem ?? -1) + 1;
        const turn = Array.from({ length: n }, (_, i) => TOTEM.kinds[(from + i) % n]);
        const kind = turn.find(k => !mine.some(z => z.kind === k)) || turn[0];
        t.lastTotem = TOTEM.kinds.indexOf(kind);
        const z = { type: 'totem', owner: t, kind, cx: spot.cx, cy: spot.cy, x: (spot.cx + 0.5) * T, y: (spot.cy + 0.5) * T, t: lasting(t, TOTEM.life), cd: 0.2, flash: 0 };
        g.zones.push(z); g.ev?.emit('totem', { zone: z });
      }
    }
    charge(g, t);
  }
});
ZONES.totem = {
  update(g, z, dt) {
    if (z.fast > 0) z.fast -= dt;
    if ((z.t -= dt) <= 0) {
      const u = upgradeOf(z.owner, 'totemist_attack');   /* Bursting totems */
      if (u) { for (const e of around(g, z.x, z.y, u.radius)) g.attack(z.owner, e, u.scale, 1, ELEMENT[z.kind], z.owner.ms || z.owner.s); g.ev.emit('explode', { zone: z, r: u.radius }); }
      return false;
    }
    if (z.flash > 0) z.flash = Math.max(0, z.flash - dt);
    if (z.surge > 0 && (z.surgeT -= dt) <= 0) surgePulse(g, z);
    const spirit = relicOf(z.owner, 'totemist');   /* Spirit totems: the heroes around a totem get its blessing */
    if (spirit && (z.blessT = (z.blessT || 0) - dt) <= 0) {
      z.blessT = SPIRIT.every;
      for (const o of g.heroes) if (near(o, z, spirit.radius * T)) g.addBuff(o, 'spirit', spirit.name, spirit.bless, SPIRIT.seconds, z.owner);
    }
    if ((z.cd -= dt) > 0) return true;
    const h = z.owner, ms = h.ms || h.s, rate = ms.castSpeed || 1, k = TOTEM[z.kind], bk = h.basicK ?? 1;   /* basic-attack relics (Rhythm, Steady aim, Battery) */
    z.cd = k.every / rate / (z.fast > 0 ? 1 + (upgradeOf(h, 'totemist_ult') || { faster: 0 }).faster : 1);
    if (z.kind === 'frost') {
      const hits = g.enemies.filter(e => !e.dead && near(e, z, k.radius));
      for (const e of hits) { applyEffect(e, 'chill', { t: 0.6 }, h); g.attack(h, e, k.scale * bk, 1, 'cold', ms); chillFreeze(g, h, e, ms.damage * k.scale * bk); }
      if (hits.length) { z.flash = 0.15; g.ev?.emit('totemFire', { zone: z, hits }); }   /* for the picture, with each kind's element (js/game/fx/totems.js) */
      return true;
    }
    const list = g.enemies.filter(e => !e.dead && near(e, z, TOTEM.reach)).sort((a, b) => ((a.x - z.x) ** 2 + (a.y - z.y) ** 2) - ((b.x - z.x) ** 2 + (b.y - z.y) ** 2) || b.d - a.d);
    if (!list.length) { z.cd = 0.1; return true; }
    let hits = list.slice(0, k.targets || 1);
    if (z.kind === 'flame') for (const e of hits) { g.attack(h, e, k.scale * bk, 1, 'fire', ms); if (!e.dead) inflict(g, h, e, 'burn', ms.damage * k.scale * bk); }
    else {   /* chain lightning: from the nearest it leaps to the nearest one not struck yet, within k.leap of it */
      hits = []; let cur = list[0], d = k.scale * bk;
      while (cur && hits.length < k.targets) {
        hits.push(cur); const { x, y } = cur; g.attack(h, cur, d, 1, 'lightning', ms); d *= k.falloff;
        let next = null, nd = k.leap * k.leap;
        for (const e of g.enemies) { if (e.dead || hits.includes(e)) continue; const dd = (e.x - x) ** 2 + (e.y - y) ** 2; if (dd <= nd) { nd = dd; next = e; } }
        cur = next;
      }
    }
    z.flash = 0.15; g.ev?.emit('totemFire', { zone: z, hits });   /* storm: hits in the chain's order */
    return true;
  }
};
/* Totem surge: every totem of the Totemist stands its full time again and pulses 3 times, 0.35 s apart, each for 4x a hit
   (its element) on everything within 80 px. */
export const SURGE = { scale: 4, radius: 80, pulses: 3, gap: 0.35 };
const ELEMENT = { flame: 'fire', frost: 'cold', storm: 'lightning' };
function surgePulse(g, z) {
  const h = z.owner;
  const hits = g.enemies.filter(e => !e.dead && near(e, z, SURGE.radius));
  for (const e of hits) g.attack(h, e, SURGE.scale, 1, ELEMENT[z.kind], h.ms || h.s);
  z.surge--; z.surgeT = SURGE.gap; z.flash = 0.3;
  g.ev?.emit('surge', { zone: z, hits, r: SURGE.radius, n: SURGE.pulses - 1 - z.surge });   /* n: 0, 1, 2 */
}
const SPIRIT = { every: 0.25, seconds: 0.6 };   /* Spirit totems: refreshed while a hero stays near */
registerUltimate('surge', { name: 'Totem surge', desc: 'Every totem stands its full time again and pulses 3 times around itself, {4} each.', damageMult: 1,
  onFire(w, h) {
    for (const z of w.zones) {
      if (z.type !== 'totem' || z.owner !== h || z.t <= 0) continue;
      z.t = lasting(h, TOTEM.life); z.surge = SURGE.pulses;
      const u = upgradeOf(h, 'totemist_ult'); if (u) z.fast = lasting(h, u.seconds);   /* Overcharge */
      surgePulse(w, z);
    }
  } });

/* ---- Earthcaller ---- */
/* Fissure: the ground cracks along the path from the leading enemy in range back FISSURE.length toward the entrance; every
   enemy on that stretch takes a hit and is stunned for 0.25 s. */
export const FISSURE = { length: 2 * T, stun: 0.15, show: 0.45 };   /* stun 0.25 s before Nov 12 */
registerBehavior('fissure', {
  update(g, t, dt) {
    if (!ready(t, dt)) return;
    const lead = pickTarget(g, t, t.s.range);
    if (!lead) return;
    const mult = strike(g, t, lead);
    rearm(t);
    if (mult !== 0) {
      const d1 = lead.d + 4, d0 = Math.max(0, lead.d - FISSURE.length);
      /* the crack's points along the path, a little jagged (drawing only) */
      const pts = [], q = { x: 0, y: 0 };
      for (let d = d0, i = 0; d <= d1; d += 6, i++) { pathPos(g.path, d / T, q); pts.push([q.x + Math.sin(i * 2.1) * 3, q.y + Math.cos(i * 1.7) * 3]); }
      const after = upgradeOf(t, 'earthcaller_attack'), show = FISSURE.show + (after ? after.delay : 0);
      const z = { type: 'fissure', owner: t, d0, d1, x: lead.x, y: lead.y, t: show, life: show, pts, ...(after ? { after: after.delay, scale: mult * after.scale } : {}) }, hits = g.enemies.filter(e => !e.dead && e.d >= d0 && e.d <= d1);
      g.zones.push(z);
      for (const e of hits) {
        g.attack(t, e, mult);
        if (!e.dead) applyEffect(e, 'stun', { t: FISSURE.stun }, t);
      }
      g.ev?.emit('fissure', { zone: z, hits });   /* for the picture (js/game/fx/tectonic.js) */
    }
    charge(g, t);
  }
});
ZONES.fissure = { update(g, z, dt) {   /* only drawn, unless an aftershock is coming */
  if (z.after > 0 && (z.after -= dt) <= 0) {
    const hits = g.enemies.filter(e => !e.dead && e.d >= z.d0 && e.d <= z.d1);
    for (const e of hits) g.attack(z.owner, e, z.scale);
    g.ev?.emit('fissure', { zone: z, hits, again: true });
  }
  return (z.t -= dt) > 0;
} };
/* Tectonic shift: every enemy on the map takes 2x a hit and is pushed back 2.25 tiles (bosses 35% of it; no enemy more
   than 3 tiles a wave, see KNOCKBACK). */
export const TECTONIC = { scale: 2, knock: 2.25 * T };   /* knockbacks 50% stronger (Nov 12): was 1.5 tiles */
registerUltimate('tectonic', { name: 'Tectonic shift', desc: 'The ground heaves: every enemy on the map takes {2} and is pushed back 2.25 tiles.', damageMult: 1,
  onFire(w, h) {
    heave(w, h);
  } });
function heave(w, h) {
  const slow = upgradeOf(h, 'earthcaller_ult'), quake = relicOf(h, 'earthcaller');   /* Quake: it also stuns */
  const moved = [];   /* where each one stood before the push: the screen slides it from there */
  for (const e of [...w.enemies]) {
    if (e.dead) continue;
    moved.push({ enemy: e, x: e.x, y: e.y, d: e.d });
    w.attack(h, e, TECTONIC.scale); knockback(w, e, TECTONIC.knock);
    if (slow && !e.dead) applyEffect(e, 'slow', { t: slow.seconds }, h);   /* a slow, not a chill: not cold */
    if (quake && !e.dead) applyEffect(e, 'stun', { t: quake.stun }, h);
  }
  w.ev.emit('tectonic', { hero: h, moved });
}
