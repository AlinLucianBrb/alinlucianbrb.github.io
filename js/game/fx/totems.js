/* The Totemist's totems (Dec 19 notes: "create totems that attack, each totem attacks with its element"; "Ultimate needs new
   effects for the area of effect, each totem creating an unique pulse related to its element"), after the library's Fire ring
   (its flame tongues), Frost nova and Ice spikes (the jagged blades) and Chain lightning:
   - PLANT: a totem slams into the road: dust and stones, then its element wakes in it.
   - FIRE_JET: the flame totem spits a tongue of fire that races across to its target.
   - FROST_RING: the frost totem breathes out a thin ring of cold to its reach (twice a second, so it stays light). Not
     used since Dec 21 ("cold totem attack doesn't look that good, needs a new look"): FROST_JET.
   - FROST_JET (Dec 21): the frost totem's own jet, the fire jet's twin in ice: a stream of cold with a white core and
     shards along it races to its target, flakes thrown off it, a puff of frost where it lands.
   - TOTEM_SCORCH, TOTEM_RIME (Dec 21): what the fire and frost totems leave on an enemy, built like the lightning totem's crackle that
     he likes (storms.js JOLT, stay): a squashed flash, then the element crawling over it, then gone. scorch: flame tongues
     licking over it, embers rising; rime: frost shards snapping up round its feet, glints, flakes. Both as quick as the crackle.
   - SURGE: one pulse of the ultimate, out to exactly its reach (R): kind 'flame': a wall of fire rolling out; 'frost': ice
     blades bursting up ring after ring; 'storm': a ring of lightning with forks thrown out from the totem. Dec 21 ("fire and
     cold look really bad but lightning looks amazing"): fire and frost now follow the lightning's shape: one ring at the
     edge, and streams of their element thrown out to it from the totem (no rings in between). Played in two
     parts, 'back' on the floor under the figures and 'front' over them. n: 0, 1, 2 (the last is the strongest).
   (The storm totem's lightning is CHAIN_BOLT and JOLT, storms.js.)
   Disney's rules: light draws in to the totem before each pulse (anticipation); tongues, blades and the totem itself shoot past
   their height and settle (squash and stretch); embers, melting ice and stray sparks stay behind the front (follow-through);
   fire rolls, ice snaps up and holds, lightning is instant (timing); embers and shards fly on curves (arcs). */
import { Particles, Lights, P, Rng, rng, rand, clamp, ease, smooth, sparkle, bolt, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG, CRIT_MORE } from './crit-look.js';
import { tape } from './hunters-ult.js';
import { noiseFor, flameTongue, flameBlade } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { blade, snowflake, flakeDesign } from '../../vendor/pixelfx/fx/ice/_lib.js';
import { stoneShape, drawRock } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { FIRE, ICE } from './shots.js';
import { drawBolt, ramp } from './lightning.js';
import { EARTH } from './pillar.js';
import { softRing, wideDisc, eachBand } from './wide.js';

const HOT = [...FIRE].reverse(), COLD = [...ICE].reverse(), N = noiseFor(0), noiseAt = t => (rate, seed, off) => N(t, rate, seed, off);
export const STORM_TOTEM = '#ffd84a';
const VOLT = ramp(STORM_TOTEM), LOOK = { flame: [FIRE[4], FIRE[6]], frost: [ICE[4], ICE[6]], storm: [VOLT[1], VOLT[2]] };

/* a jet of fire or cold along at(u) (0: its mouth, 1: where it lands), L px long, drawn from tail to head (shares of the
   way): the library's ragged flame blades (fire/_lib.js) in its colours H, a glow behind, swelling in the middle (Dec 21:
   the fire jet he likes; the frost jet and the surge's streams are the same thing) */
function jet(p, at, L, head, tail, t, Z, H, glowC, s0, n) {
  if (tail >= 1 || head <= tail) return;
  const [hx, hy] = at(head); p.glowLine(...at(tail), hx, hy, 14 * Z, glowC, 0.45);
  for (let u = tail; u < head; u += 7 / L) {
    const [x, y] = at(u), [x2, y2] = at(Math.min(1, u + 0.02)), d = Math.hypot(x2 - x, y2 - y) || 1, w = (4 + 2.4 * Math.sin(u * 9 - t * 36)) * Z * (0.6 + 0.4 * Math.sin(Math.PI * clamp((u - tail) / (head - tail || 1))));
    flameBlade(p, x, y, (x2 - x) / d, (y2 - y) / d, 15 * Z, w, 2 * Math.sin(u * 14 + t * 30), n, s0 + Math.floor(u * 40), H, undefined, 0.7, 1.6);
  }
}

export const PLANT_DROP = 0.14;   /* it falls for this long (kit-art.js draws the fall) */
export const PLANT = {
  meta: { name: 'Totem planted', size: [130, 130], origin: [65, 92], duration: 0.95, loop: false, fps: 30, options: { kind: 'flame', seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), L = LOOK[o.kind] || LOOK.flame, ps = new Particles({ rng: R, sparks: [WHITE, L[1], L[0]] }), lights = new Lights();
    const rocks = Array.from({ length: 7 }, () => { const a = R.range(0, TAU), v = R.range(20, 60); return { x: 0, y: 0, h: 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vh: R.range(70, 150), s: R.range(1.6, 3), a: R.range(0, TAU), va: R.range(-12, 12), pts: stoneShape(R, 6) }; });
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit && t >= PLANT_DROP) {
          hit = true; lights.add(0, -30, 34, L[0], 0.7, 0.4);
          for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, v = R.range(30, 60); ps.spawn(P.DUST, Math.cos(a) * 6, Math.sin(a) * 4, Math.cos(a) * v, Math.sin(a) * v * 0.6 - 3, R.range(0.35, 0.6), R.pick([EARTH[5], EARTH[6], EARTH[4]]), R.range(3, 5)); }
          for (let i = 0; i < 12; i++) { const a = R.range(-2.6, -0.5), v = R.range(40, 130); ps.spawn(o.kind === 'frost' ? P.FLAKE : P.SPARK, R.range(-6, 6), -R.range(16, 46), Math.cos(a) * v, Math.sin(a) * v, R.range(0.3, 0.6), L[1], R.range(1, 2), 0.06); }
        }
        if (hit) for (const k of rocks) {
          if (k.rest) continue;
          k.x += k.vx * dt; k.y += k.vy * dt; k.vh -= 620 * dt; k.h += k.vh * dt; k.a += k.va * dt;
          if (k.h <= 0) { k.h = 0; if (k.vh < -70) { k.vh *= -0.3; k.vx *= 0.5; k.vy *= 0.5; } else k.rest = true; }
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (hit) { const u = clamp((t - PLANT_DROP) / 0.3); if (u < 1) p.ellipse(0, 0, 8 + 26 * ease.outCubic(u), 5 + 14 * ease.outCubic(u), EARTH[6], 0.4 * (1 - u)); }
        ps.draw(p, 'back');
      },
      draw(p) {
        if (!hit) return;
        const al = clamp((0.95 - t) / 0.25), s = t - PLANT_DROP;
        for (const k of rocks) drawRock(p, k.x, k.y - k.h - k.s, k.s, k.a, k.pts, EARTH, al);
        if (s < 0.16) { p.ellipse(0, 0, 24 * (1 - s / 0.2), 5, s < 0.05 ? WHITE : EARTH[7]); sparkle(p, 0, -34, 12 * (1 - s / 0.16) + 2, WHITE, L[1], 1); }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

export const FIRE_JET = {
  meta: { name: 'Fire jet', size: [64, 64], origin: [32, 32], duration: 0.6, loop: false, fps: 30, options: { x2: 60, y2: 0, crit: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [FIRE[7], FIRE[5], FIRE[4]] }), L = Math.hypot(o.x2, o.y2) || 1, ux = o.x2 / L, uy = o.y2 / L, Z = o.crit ? 1.4 * CRIT_BIG : 1.4, s0 = o.seed % 50, sag = Math.min(14, L * 0.12);
    const at = u => [o.x2 * u, o.y2 * u - Math.sin(u * Math.PI) * sag];
    let t = 0;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        if (t < 0.28) for (let i = 0; i < 3 * Z; i++) { const [x, y] = at(R.range(clamp((t - 0.12) / 0.2), clamp(t / 0.07))); ps.spawn(P.SPARK, x, y, ux * 40 + R.range(-30, 30), uy * 40 - R.range(10, 50), R.range(0.2, 0.45), FIRE[5]); }
      },
      draw(p) {
        const n = noiseAt(t), head = ease.outQuad(clamp(t / 0.07)), tail = ease.inQuad(clamp((t - 0.14) / 0.2));
        if (t < 0.12) { p.glow(0, 0, 18 * Z, FIRE[5], 0.8); p.circle(0, 0, 4 * Z * (1 - t / 0.14), FIRE[7]); }   /* it flares in the totem's mouth */
        if (tail < 1) {
          for (let u = tail; u < head; u += 7 / L) {
            const [x, y] = at(u), w = (4 + 2.6 * Math.sin(u * 9 - t * 40)) * Z * (0.6 + 0.4 * Math.sin(Math.PI * clamp((u - tail) / (head - tail || 1))));
            flameBlade(p, x, y, ux, uy, 15 * Z, w, 2 * Math.sin(u * 14 + t * 30), n, s0 + Math.floor(u * 40), HOT, undefined, 0.7, 1.6);
          }
          const [hx, hy] = at(head); p.glowLine(...at(tail), hx, hy, 14 * Z, FIRE[4], 0.45); if (t < 0.1) p.circle(hx, hy, 5 * Z, FIRE[7]);
        }
        ps.draw(p, 'front');
      },
    };
  },
};

export const FROST_RING = {
  meta: { name: 'Frost breath', size: [340, 340], origin: [170, 170], duration: 0.55, loop: false, fps: 24, options: { R: 140, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), r = o.R || 140, ps = new Particles({ rng: R, haze: ICE[4] }), tufts = Array.from({ length: 30 }, (_, i) => ({ a: i / 30 * TAU + R.range(-0.08, 0.08), h: R.range(4, 9), q: R.range(0.8, 0.98) }));
    for (let i = 0; i < 18; i++) { const a = R.range(0, TAU), v = r * R.range(2, 3.4); ps.spawn(P.FLAKE, 0, -8, Math.cos(a) * v, Math.sin(a) * v, R.range(0.3, 0.48), R.pick([WHITE, ICE[6], ICE[5]]), R.range(0.8, 1.8)); }
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); },
      draw(p) {
        const u = ease.outCubic(clamp(t / 0.3)), f = 1 - smooth(0.25, 0.5, t), q = 10 + (r - 10) * u, th = (5 + 9 * (1 - u)) * f;
        if (th > 0.6) eachBand(p, 0, 0, q - th, q, (x, y, d) => { const k = (q - d) / th; p.blendPx(x, y, k < 0.25 ? WHITE : k < 0.6 ? ICE[6] : ICE[4], 1); });   /* a solid ring of cold, thinning away (Dec 20) */
        softRing(p, 0, 0, q, 9, ICE[4], 0.22 * f);
        for (const z of tufts) if (q > r * z.q) { const h = z.h * ease.outBack(clamp((t - 0.12) / 0.12)) * f, x = Math.cos(z.a) * r * z.q, y = Math.sin(z.a) * r * z.q; if (h >= 1.5) blade(p, x, y, x + 1.5, y - h, 3, ICE); }
        ps.draw(p, 'back'); ps.draw(p, 'front');
      },
    };
  },
};

/* the cold totem's jet (Dec 21): FIRE_JET's twin; x2, y2: its target */
export const FROST_JET = {
  meta: { name: 'Frost jet', size: [64, 64], origin: [32, 32], duration: 0.65, loop: false, fps: 30, options: { x2: 60, y2: 0, crit: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), ps = new Particles({ rng: R, haze: ICE[4] }), L = Math.hypot(o.x2, o.y2) || 1, ux = o.x2 / L, uy = o.y2 / L, Z = o.crit ? 1.4 * CRIT_BIG : 1.4, s0 = o.seed % 50, sag = Math.min(14, L * 0.12);
    const at = u => [o.x2 * u, o.y2 * u - Math.sin(u * Math.PI) * sag];
    const ns = Math.max(3, Math.round(L / 16)), shards = Array.from({ length: ns }, (_, i) => ({ u: (i + R.range(0.25, 0.75)) / ns, s: i % 2 ? 1 : -1, h: R.range(4, 7), b: R.range(-0.5, 0.5) }));
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (t < 0.28) for (let i = 0; i < 2 * Z; i++) { const [x, y] = at(R.range(clamp((t - 0.12) / 0.2), clamp(t / 0.07))); ps.spawn(P.FLAKE, x, y, ux * 40 + R.range(-25, 25), uy * 40 + R.range(-30, 20), R.range(0.25, 0.5), R.pick([WHITE, ICE[6], ICE[5]]), R.range(0.8, 1.6)); }
        if (!hit && t >= 0.07) {   /* it lands: a puff of frost, flakes burst out */
          hit = true; const [x, y] = at(1);
          for (let i = 0; i < 10 * Z; i++) { const a = R.range(0, TAU), v = R.range(30, 90); ps.spawn(P.FLAKE, x, y, Math.cos(a) * v, Math.sin(a) * v - 20, R.range(0.25, 0.5), R.pick([WHITE, ICE[6]]), R.range(1, 2)); }
          for (let i = 0; i < 3; i++) ps.spawn(P.VAPOUR, x + R.range(-4, 4), y + R.range(-3, 3), R.range(-12, 12), -R.range(4, 14), R.range(0.4, 0.6), ICE[6], R.range(4, 7) * Z);
        }
        ps.update(dt);
      },
      draw(p) {   /* the fire jet's shape in cold colours, ice glinting in it */
        const n = noiseAt(t), head = ease.outQuad(clamp(t / 0.07)), tail = ease.inQuad(clamp((t - 0.14) / 0.2));
        if (t < 0.12) { p.glow(0, 0, 18 * Z, ICE[5], 0.8); p.circle(0, 0, 4 * Z * (1 - t / 0.14), WHITE); }   /* the cold gathers in the totem's mouth */
        jet(p, at, L, head, tail, t, Z, COLD, ICE[4], s0, n);
        for (const q of shards) { const g = (t - 0.05 - q.u * 0.1) / 0.16; if (g > 0 && g < 1 && q.u > tail && q.u < head) { const [x, y] = at(q.u); sparkle(p, x, y, 4 * Math.sin(Math.PI * g) + 1, WHITE, ICE[6], 1); } }
        if (t < 0.1) { const [hx, hy] = at(head); p.circle(hx, hy, 5 * Z, WHITE); }
        if (t >= 0.07 && t < 0.3) { const [x, y] = at(1), k = 1 - (t - 0.07) / 0.23; p.glow(x, y, 16 * Z, ICE[5], 0.6 * k); sparkle(p, x, y, 10 * Z * k + 2, WHITE, ICE[6], 1); }
        ps.draw(p, 'back'); ps.draw(p, 'front');
      },
    };
  },
};

/* what the fire and frost totems leave on an enemy (Dec 21), like the lightning totem's crackle: origin at its body's
   middle, o.floor its feet below (effect px) */
const markMeta = name => ({ name, size: [120, 160], origin: [60, 96], duration: 0.6, loop: false, fps: 30, options: { floor: 30, crit: false, seed: 1 } });
export const TOTEM_SCORCH = {
  meta: markMeta('Scorched'),
  create(o) {
    const R = new Rng(o.seed), Z = o.crit ? CRIT_BIG : 1, fl = Math.max(12, o.floor || 30), ps = new Particles({ rng: R, sparks: [FIRE[7], FIRE[5], FIRE[4]] }), lights = new Lights();
    const tongues = Array.from({ length: Math.round(3 * Z) }, (_, i) => ({ x: R.range(-8, 8) * Z, y: fl * R.range(-0.3, 0.9), h: R.range(8, 13) * Z, w: R.range(3, 5) * Z, lean: R.range(-2, 2), n: R.int(0, 90), t0: 0.02 + i * 0.03 })).sort((a, b) => a.y - b.y);
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit) { hit = true; lights.add(0, 0, 40 * Z, FIRE[4], 0.8, 0.28); for (let i = 0; i < 12 * Z; i++) { const a = R.range(0, TAU), v = R.range(50, 140); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 40, R.range(0.2, 0.4), FIRE[6]); } }
        if (t < 0.35 && R.chance(0.35 * Z)) ps.spawn(P.SPARK, R.range(-8, 8) * Z, fl * R.range(0.3, 0.9), R.range(-10, 10), -R.range(30, 70), R.range(0.35, 0.6), R.pick([FIRE[6], FIRE[5]]));   /* embers rising */
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { if (t < 0.45) { const k = 1 - t / 0.45; p.ellipse(0, fl, 10 * Z, 4 * Z, FIRE[1], 0.4 * k); p.ellipse(0, fl, 5 * Z, 2 * Z, FIRE[4], 0.6 * k); } },   /* the floor scorched at its feet */
      draw(p) {
        const n = noiseAt(t);
        if (t < 0.07) { const q = t / 0.07; p.ellipse(0, 0, (12 - 6 * q) * Z, (6 + 3 * q) * Z, FIRE[6]); p.ellipse(0, 0, (7 - 4 * q) * Z, (4 + q) * Z, WHITE); }   /* squashed, then stretched up */
        if (t < 0.14) sparkle(p, 0, 0, 12 * Z * (1 - t / 0.14) + 3, WHITE, FIRE[6], 1);
        for (const q of tongues) {   /* flames lick up its legs, shoot past their height and settle, then die down */
          const age = t - q.t0; if (age < 0) continue;
          const k = ease.outBack(clamp(age / 0.08)) * (1 - smooth(0.24, 0.42, t));   /* as quick as the lightning's crackle */
          if (k > 0.05) flameTongue(p, q.x, q.y, q.h * k * (0.85 + 0.3 * n(7, q.n, 0)), q.w * (0.6 + 0.4 * k), q.lean, n, q.n, HOT, undefined, 0.8, 2);
        }
        p.glow(0, 0, 20 * Z, FIRE[4], 0.45 * Math.max(0, 1 - t / 0.4));
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
export const TOTEM_RIME = {
  meta: markMeta('Rimed'),
  create(o) {
    const R = new Rng(o.seed), Z = o.crit ? CRIT_BIG : 1, fl = Math.max(12, o.floor || 30), ps = new Particles({ rng: R, haze: ICE[4] }), lights = new Lights();
    const shards = Array.from({ length: Math.round(5 * Z) }, (_, i) => { const a = (i + R.range(-0.3, 0.3)) / Math.round(5 * Z) * TAU; return { x: Math.cos(a) * R.range(6, 11) * Z, y: fl + Math.sin(a) * R.range(2, 4) * Z, h: R.range(4, 8) * Z, lean: Math.cos(a) * R.range(1, 3), t0: 0.03 + R.range(0, 0.06) }; }).sort((a, b) => a.y - b.y);
    const glints = Array.from({ length: Math.round(3 * Z) }, () => ({ x: R.range(-8, 8) * Z, y: R.range(-fl * 0.6, fl * 0.8), t0: R.range(0.06, 0.25) }));
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit) {
          hit = true; lights.add(0, 0, 38 * Z, ICE[5], 0.8, 0.28);
          for (let i = 0; i < 10 * Z; i++) { const a = R.range(0, TAU), v = R.range(40, 110); ps.spawn(P.FLAKE, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 30, R.range(0.25, 0.45), R.pick([WHITE, ICE[6]]), R.range(1, 2)); }
        }
        if (t < 0.35 && R.chance(0.3)) ps.spawn(P.FLAKE, R.range(-10, 10) * Z, -fl * 0.5, R.range(-6, 6), R.range(15, 30), R.range(0.4, 0.7), R.pick([WHITE, ICE[6]]), R.range(0.8, 1.4));   /* flakes falling on it */
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { if (t < 0.5) { const k = 1 - smooth(0.25, 0.5, t); p.ellipse(0, fl, 13 * Z, 5 * Z, ICE[4], 0.35 * k); p.ellipse(0, fl, 8 * Z, 3 * Z, ICE[6], 0.5 * k); } ps.draw(p, 'back'); },   /* frost on the floor at its feet */
      draw(p) {
        if (t < 0.07) { const q = t / 0.07; p.ellipse(0, 0, (12 - 6 * q) * Z, (6 + 3 * q) * Z, ICE[6]); p.ellipse(0, 0, (7 - 4 * q) * Z, (4 + q) * Z, WHITE); }
        if (t < 0.14) sparkle(p, 0, 0, 12 * Z * (1 - t / 0.14) + 3, WHITE, ICE[6], 1);
        for (const q of shards) {   /* shards of frost snap up round its feet, past their height, then melt */
          const age = t - q.t0; if (age < 0) continue;
          const melt = smooth(0.26, 0.45, t), k = ease.outBack(clamp(age / 0.08), 2.4) * (1 - melt);
          if (k > 0.05) blade(p, q.x, q.y, q.x + q.lean * k, q.y - q.h * k, 2.2 * Z, ICE, { white: age < 0.03, jag: 0.4, a: 1 - melt * 0.4 });
        }
        for (const g of glints) { const u = (t - g.t0) / 0.18; if (u > 0 && u < 1) sparkle(p, g.x, g.y, 5 * Math.sin(Math.PI * u) + 1, WHITE, ICE[6], 1); }   /* ice glinting on it */
        p.glow(0, 0, 20 * Z, ICE[5], 0.4 * Math.max(0, 1 - t / 0.4));
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

const OUT = 0.26, WIND = 0.06;
export const SURGE = {
  meta: { name: 'Totem surge', size: [380, 450], origin: [190, 260], duration: 0.95, loop: false, fps: 30, options: { kind: 'flame', R: 160, n: 0, part: 'all', crit: false, seed: 1 } },
  create(o) {
    const back = o.part !== 'front', front = o.part !== 'back', K = o.kind, r = o.R || 160, Z = (1 + 0.14 * (o.n || 0)) * (o.crit ? CRIT_BIG : 1), L = LOOK[K] || LOOK.flame, S = o.seed || 1;
    const R = new Rng(S), ps = new Particles({ rng: R, sparks: [WHITE, L[1], L[0]], haze: L[0] }), lights = new Lights(), design = flakeDesign(R);
    const reach = tt => r * ease.outCubic(clamp((tt - WIND) / OUT)), when = d => WIND + OUT * (1 - Math.cbrt(1 - Math.min(0.999, d / r)));
    /* what stands up as the front passes: tongues of fire, blades of ice; sorted back to front */
    const things = K === 'storm' ? [] : [0.97].flatMap((q, i) => { i = 2;   /* Dec 21: one ring, at the edge (like the lightning's); a few stand up from it (below: every third) */
      const n = Math.round(r * q * TAU / (K === 'flame' ? [15, 15, 13] : [19, 18, 15])[i]);
      return Array.from({ length: n }, (_, j) => { const a = (j + R.range(-0.25, 0.25)) / n * TAU + i, d = r * q * R.range(0.95, 1.02); return { x: Math.cos(a) * d, y: Math.sin(a) * d, t0: when(d), n: R.int(0, 90), h: R.range(15, 24) * (0.75 + 0.35 * i) * Z, w: R.range(4, 6) * Math.sqrt(Z), lean: Math.cos(a) * R.range(3, 8), last: i === 2 }; });
    }).filter((_, j) => j % 3 === 0).sort((a, b) => a.y - b.y);
    const forks = Array.from({ length: 7 }, (_, i) => i / 7 * TAU + (o.n || 0) * 0.4 + R.range(-0.15, 0.15));
    /* Dec 21: fire and frost run out along jagged cracks (the lightning's own shape, made once: cracks hold still) */
    const cracks = K === 'storm' ? [] : forks.map(a => { const pts = bolt(R, 0, -6, Math.cos(a) * r, Math.sin(a) * r, { jag: 0.2, depth: 4 }), d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = d[d.length - 1] || 1;
      return { L, at: u => { const k = u * L; let i = 1; while (i < d.length - 1 && d[i] < k) i++; const f = clamp((k - d[i - 1]) / (d[i] - d[i - 1] || 1)); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]; } }; });
    let t = 0, went = false;
    return {
      update(dt) {
        t += dt;
        if (front && !went && t >= WIND) {
          went = true; lights.add(0, -24, 100 * Z, L[0], 1, 0.35); lights.add(0, -24, 40 * Z, WHITE, 1, 0.1);
          for (let i = 0; i < 26 * Z; i++) { const a = R.range(0, TAU), v = R.range(0.8, 2.4) * r; ps.spawn(K === 'frost' ? P.FLAKE : P.SPARK, 0, -10, Math.cos(a) * v, Math.sin(a) * v - 30, R.range(0.3, 0.65), K === 'frost' ? R.pick([WHITE, ICE[6]]) : L[1], R.range(1, 2.2)); }
        }
        if (front && t > WIND && t < WIND + OUT) {
          const d = reach(t);
          for (let i = 0; i < 4; i++) {
            const a = R.range(0, TAU), x = Math.cos(a) * d, y = Math.sin(a) * d;
            if (K === 'flame') ps.spawn(R.chance(0.3) ? P.SMOKE : P.SPARK, x, y - 8, Math.cos(a) * 30, -R.range(30, 90), R.range(0.3, 0.6), 0, R.range(2, 4));
            else if (K === 'frost') ps.spawn(P.VAPOUR, x, y - 3, Math.cos(a) * 30, Math.sin(a) * 20 - 8, R.range(0.35, 0.6), ICE[6], R.range(3, 6));
            else ps.spawn(P.SPARK, x, y, R.range(-90, 90), -R.range(30, 130), R.range(0.2, 0.4), WHITE);
          }
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (!back) return;
        const q = reach(t), last = (o.n ?? 2) > 1, f = last ? 1 - smooth(0.5, 0.92, t) : 1 - smooth(0.34, 0.5, t), hot = 1 - smooth(WIND, WIND + OUT + 0.1, t);
        if (f <= 0) return;   /* the next pulse's ground has taken over */
        if (t < WIND) { softRing(p, 0, 0, 46 * (1 - t / WIND) + 6, 8, L[0], 0.8); return; }
        if (K === 'flame') {   /* the ground scorched and glowing behind the front */
          wideDisc(p, 0, 0, q, FIRE[2], (0.1 + 0.2 * hot) * f);   /* Dec 21: as light as the lightning's charged ground */
          for (let i = 0; i < 60; i++) { const a = rand(i, S) * TAU, d = Math.sqrt(rand(i, S + 5)) * r; if (d < q) p.dot(Math.cos(a) * d, Math.sin(a) * d, (i + Math.floor(t * 12)) % 4 ? FIRE[4] : FIRE[6], f); }
        } else if (K === 'frost') {   /* a crust of frost */
          wideDisc(p, 0, 0, q, ICE[4], (0.1 + 0.18 * hot) * f);
          for (let i = 0; i < 80; i++) { const a = rand(i, S) * TAU, d = Math.sqrt(rand(i, S + 5)) * r; if (d < q) { const x = Math.cos(a) * d, y = Math.sin(a) * d; p.dot(x, y, i % 3 ? ICE[6] : WHITE, f); p.dot(x + 1, y, ICE[5], f); } }
          snowflake(p, 0, 0, Math.min(q, r * 0.55), 0.3 * (o.n || 0), design, ICE, { a: 0.4 * f });
        } else {   /* the ground charged: arcs crawling over it */
          const g = rng(S, 60, Math.floor(t * 15)); wideDisc(p, 0, 0, q, VOLT[0], (0.12 + 0.2 * hot) * f);
          if (f > 0.15) for (let i = 0; i < 7; i++) { const a = g.range(0, TAU), d = q * Math.sqrt(g.next()) * 0.85, b = g.range(0, TAU), l = g.range(16, 34); drawBolt(p, bolt(g, Math.cos(a) * d, Math.sin(a) * d, Math.cos(a) * d + Math.cos(b) * l, Math.sin(a) * d + Math.sin(b) * l, { jag: 0.35, depth: 3 }), VOLT, 1, f, false); }
        }
        const m = Math.round(q * TAU / 1.2), e = t < WIND + OUT + 0.14 ? 1 : 1 - smooth(WIND + OUT + 0.14, 0.75, t);   /* the edge: exactly how far it reaches, held a moment */
        for (let i = 0; i < m; i++) { const a = i / m * TAU, c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 4 * Z; k++) p.dot(c * (q - k * 1.2), s * (q - k * 1.2), k === 0 ? WHITE : k < 2 ? L[1] : L[0], (1 - k / (5 * Z)) * e); }
        softRing(p, 0, 0, q, 16 * Z, L[0], 0.6 * e);
      },
      draw(p) {
        if (!front) return;
        const n = noiseAt(t);
        if (t < WIND) { const u = t / WIND; p.glow(0, -24, 40 * (1 - u) + 14, L[0], 0.9); sparkle(p, 0, -24, 6 + 12 * u, WHITE, L[1], 1); return; }
        if (t < WIND + 0.1) sparkle(p, 0, -24, 30 * Z * (1 - (t - WIND) / 0.1) + 4, WHITE, L[1], 1);
        ps.draw(p, 'back');
        if (K !== 'storm' && t > WIND) {   /* Dec 21: one band of its element rolling out at the edge, like the lightning's ring: ragged flame (or cold) blades running round it */
          const q = reach(t), f = t < 0.42 ? 1 : 1 - smooth(0.42, 0.75, t), L = q * TAU, H = K === 'flame' ? HOT : COLD;
          if (f > 0.02) for (let u = 0; u < 1; u += 7 / L) { const a = u * TAU, x = Math.cos(a) * q, y = Math.sin(a) * q, w = (3.2 + 1.6 * Math.sin(u * 40 - t * 30)) * Z * f; flameBlade(p, x, y, -Math.sin(a), Math.cos(a), 14 * Z, w, 2 * Math.sin(u * 60 + t * 25), n, S + Math.floor(u * 90), H, undefined, 0.7, 1.6); }
        }
        for (const q of things) {
          const age = t - q.t0; if (age < 0) continue;
          if (K === 'flame') {
            const u = age / (q.last ? 0.46 : 0.3); if (u >= 1) continue;
            const k = ease.outBack(clamp(age / 0.08)) * (1 - smooth(0.4, 1, u)), go = 1 + 0.12 * age;
            flameTongue(p, q.x * go, q.y * go, q.h * 1.5 * k * (0.9 + 0.2 * n(6, q.n, 0)), q.w * (0.6 + 0.4 * k) * 1.25, q.lean, n, q.n, HOT, undefined, 0.8, 2);
          } else {
            const melt = smooth(q.last ? 0.36 : 0.22, q.last ? 0.62 : 0.5, age), k = ease.outBack(clamp(age / 0.09), 2.4) * (1 - melt);
            if (k > 0.05) blade(p, q.x, q.y, q.x + q.lean * k, q.y - q.h * 1.25 * k, q.w * 1.6, ICE, { white: age < 0.035, jag: 0.5, glint: age < 0.3 ? age / 0.3 : -1, a: 1 - melt * 0.4 });
          }
        }
        if (K !== 'storm' && t > WIND) {   /* Dec 21: jets of its element thrown out from the totem on arcs to the edge, like the lightning's forks */
          const head = ease.outCubic(clamp((t - WIND) / OUT)), tail = ease.inQuad(clamp((t - WIND - 0.1) / 0.3));
          cracks.forEach((c, i) => jet(p, c.at, c.L, head, tail, t, 0.9 * Z, K === 'flame' ? HOT : COLD, K === 'flame' ? FIRE[4] : ICE[4], S + i * 13, n));
        }
        if (K === 'storm') {   /* a ring of lightning, struck again every other frame; forks thrown out to it from the totem */
          const q = reach(t), f = t < 0.42 ? 1 : 1 - smooth(0.42, 0.62, t), g = rng(S, 30, Math.floor(t * 15));
          if (f > 0.02 && Math.floor(t * 30) % 5 !== 4) {
            for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU; drawBolt(p, bolt(g, Math.cos(a) * q, Math.sin(a) * q, Math.cos(b) * q, Math.sin(b) * q, { jag: 0.22, depth: 4 }), VOLT, 2.2 * Z, f); }
            if (t < 0.36) for (const a of forks) { const x = Math.cos(a) * q, y = Math.sin(a) * q; drawBolt(p, bolt(g, 0, -24, x, y, { jag: 0.2, depth: 5 }), VOLT, 1.6 * Z, f); p.glow(x, y, 14, VOLT[2], 0.7); p.circle(x, y, 2, WHITE); }
          }
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
