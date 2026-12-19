/* The Totemist's totems (Dec 19 notes: "create totems that attack, each totem attacks with its element"; "Ultimate needs new
   effects for the area of effect, each totem creating an unique pulse related to its element"), after the library's Fire ring
   (its flame tongues), Frost nova and Ice spikes (the jagged blades) and Chain lightning:
   - PLANT: a totem slams into the road: dust and stones, then its element wakes in it.
   - FIRE_JET: the flame totem spits a tongue of fire that races across to its target.
   - FROST_RING: the frost totem breathes out a thin ring of cold to its reach (twice a second, so it stays light).
   - SURGE: one pulse of the ultimate, out to exactly its reach (R): kind 'flame': a wall of fire rolling out; 'frost': ice
     blades bursting up ring after ring; 'storm': a ring of lightning with forks thrown out from the totem. Played in two
     parts, 'back' on the floor under the figures and 'front' over them. n: 0, 1, 2 (the last is the strongest).
   (The storm totem's lightning is CHAIN_BOLT and JOLT, storms.js.)
   Disney's rules: light draws in to the totem before each pulse (anticipation); tongues, blades and the totem itself shoot past
   their height and settle (squash and stretch); embers, melting ice and stray sparks stay behind the front (follow-through);
   fire rolls, ice snaps up and holds, lightning is instant (timing); embers and shards fly on curves (arcs). */
import { Particles, Lights, P, Rng, rng, rand, clamp, ease, smooth, sparkle, bolt, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { noiseFor, flameTongue, flameBlade } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { blade, snowflake, flakeDesign } from '../../vendor/pixelfx/fx/ice/_lib.js';
import { stoneShape, drawRock } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { FIRE, ICE } from './shots.js';
import { drawBolt, ramp } from './lightning.js';
import { EARTH } from './pillar.js';
import { softRing, wideDisc } from './wide.js';

const HOT = [...FIRE].reverse(), N = noiseFor(0), noiseAt = t => (rate, seed, off) => N(t, rate, seed, off);
export const STORM_TOTEM = '#ffd84a';
const VOLT = ramp(STORM_TOTEM), LOOK = { flame: [FIRE[4], FIRE[6]], frost: [ICE[4], ICE[6]], storm: [VOLT[1], VOLT[2]] };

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
    const R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [FIRE[7], FIRE[5], FIRE[4]] }), L = Math.hypot(o.x2, o.y2) || 1, ux = o.x2 / L, uy = o.y2 / L, Z = o.crit ? 1.6 : 1, s0 = o.seed % 50, sag = Math.min(14, L * 0.12);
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
        const u = ease.outCubic(clamp(t / 0.3)), f = 1 - smooth(0.25, 0.55, t), q = 10 + (r - 10) * u, n = Math.round(q * TAU / 1.3);
        for (let i = 0; i < n; i++) {
          const a = i / n * TAU, k = rand(Math.floor(a * 14), o.seed); if (k < 0.18) continue;
          const c = Math.cos(a), s = Math.sin(a); p.dot(c * q, s * q, ICE[6], 0.75 * f); p.dot(c * (q - 1.3), s * (q - 1.3), ICE[4], 0.6 * f); if (k > 0.6) p.dot(c * (q - 3), s * (q - 3), ICE[4], 0.6 * f);
        }
        softRing(p, 0, 0, q, 9, ICE[4], 0.22 * f);
        for (const z of tufts) if (q > r * z.q) { const h = z.h * ease.outBack(clamp((t - 0.12) / 0.12)) * f, x = Math.cos(z.a) * r * z.q, y = Math.sin(z.a) * r * z.q; if (h >= 1.5) blade(p, x, y, x + 1.5, y - h, 3, ICE); }
        ps.draw(p, 'back'); ps.draw(p, 'front');
      },
    };
  },
};

const OUT = 0.26, WIND = 0.06;
export const SURGE = {
  meta: { name: 'Totem surge', size: [380, 450], origin: [190, 260], duration: 0.95, loop: false, fps: 30, options: { kind: 'flame', R: 160, n: 0, part: 'all', crit: false, seed: 1 } },
  create(o) {
    const back = o.part !== 'front', front = o.part !== 'back', K = o.kind, r = o.R || 160, Z = (1 + 0.14 * (o.n || 0)) * (o.crit ? 1.35 : 1), L = LOOK[K] || LOOK.flame, S = o.seed || 1;
    const R = new Rng(S), ps = new Particles({ rng: R, sparks: [WHITE, L[1], L[0]], haze: L[0] }), lights = new Lights(), design = flakeDesign(R);
    const reach = tt => r * ease.outCubic(clamp((tt - WIND) / OUT)), when = d => WIND + OUT * (1 - Math.cbrt(1 - Math.min(0.999, d / r)));
    /* what stands up as the front passes: tongues of fire, blades of ice; sorted back to front */
    const things = K === 'storm' ? [] : [0.36, 0.68, 0.97].flatMap((q, i) => {
      const n = Math.round(r * q * TAU / (K === 'flame' ? [15, 15, 13] : [19, 18, 15])[i]);
      return Array.from({ length: n }, (_, j) => { const a = (j + R.range(-0.25, 0.25)) / n * TAU + i, d = r * q * R.range(0.95, 1.02); return { x: Math.cos(a) * d, y: Math.sin(a) * d, t0: when(d), n: R.int(0, 90), h: R.range(15, 24) * (0.75 + 0.35 * i) * Z, w: R.range(4, 6) * Math.sqrt(Z), lean: Math.cos(a) * R.range(3, 8), last: i === 2 }; });
    }).sort((a, b) => a.y - b.y);
    const forks = Array.from({ length: 7 }, (_, i) => i / 7 * TAU + (o.n || 0) * 0.4 + R.range(-0.15, 0.15));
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
          wideDisc(p, 0, 0, q, FIRE[1], 0.34 * f); wideDisc(p, 0, 0, q * 0.97, FIRE[3], (0.1 + 0.28 * hot) * f);
          for (let i = 0; i < 170; i++) { const a = rand(i, S) * TAU, d = Math.sqrt(rand(i, S + 5)) * r; if (d < q) p.dot(Math.cos(a) * d, Math.sin(a) * d, (i + Math.floor(t * 12)) % 4 ? FIRE[4] : FIRE[6], f); }
        } else if (K === 'frost') {   /* a crust of frost */
          wideDisc(p, 0, 0, q, ICE[4], 0.3 * f);
          for (let i = 0; i < 260; i++) { const a = rand(i, S) * TAU, d = Math.sqrt(rand(i, S + 5)) * r; if (d < q) { const x = Math.cos(a) * d, y = Math.sin(a) * d; p.dot(x, y, i % 3 ? ICE[6] : WHITE, f); p.dot(x + 1, y, ICE[5], f); } }
          snowflake(p, 0, 0, Math.min(q, r * 0.55), 0.3 * (o.n || 0), design, ICE, { a: 0.8 * f });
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
