/* Lightning (PROJECTILES-SPEC.md batch 5, Dec 12), in the pixelfx library's style like the shots: a jagged bolt with a
   glow, a bright core and a white heart, light thrown on the ground, sparks. After the Pixel Lab sheets fx_strike and
   fx_impact_lightning (kept as the reference).
   - STRIKE: a bolt from the sky. Disney's rules: a faint flicker up high first (anticipation), then it cracks down in two
     jagged steps (timing: a hold on the first step, then the rest at once), a flash squashed flat on the ground (squash),
     sparks bouncing out on arcs and an afterglow that flickers out (follow-through).
   - CRACKLE: where a chain bolt lands: a pop of light and short forks crackling round it, sparks thrown out.
   - BEAM: every beam between two points (chain lightning, the other kits' drawn lines): a crackling bolt re-forked every
     couple of pictures, thick, then thinning and flickering out (follow-through); a hero's colour, or a critical's. */
import { Particles, P, Rng, rng, hex, mix, clamp, ease, bolt, forks, sparkle, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG, CRIT_MORE } from './crit-look.js';
import { SPARK } from './shots.js';

/* a bolt's look from one colour: glow, body, core */
export function ramp(c) { const b = hex(c); return [mix(b, 0, 0.35), b, mix(b, WHITE, 0.55), WHITE]; }
/* a jagged path drawn as lightning: a wide soft glow, the body, a white heart; k fades it (0..1), w its thickness */
export function drawBolt(p, path, R, w, k, heart = true) {
  for (let i = 1; i < path.length; i++) {
    const [x0, y0] = path[i - 1], [x1, y1] = path[i];
    p.glowLine(x0, y0, x1, y1, 3 + w * 2, R[1], 0.32 * k);
    if (w >= 4) for (const q of [-2, 2]) { p.line(x0 + q, y0, x1 + q, y1, R[1], k); p.line(x0, y0 + q, x1, y1 + q, R[1], k); }   /* a great one: thicker still */
    if (w >= 2.5) { p.line(x0 + 1, y0, x1 + 1, y1, R[1], k); p.line(x0 - 1, y0, x1 - 1, y1, R[1], k); }
    if (w >= 1.5) p.line(x0, y0 + 1, x1, y1 + 1, R[2], k);
    p.line(x0, y0, x1, y1, heart ? R[3] : R[2], k);
  }
}

const YELLOW = ramp('#ffe45c'), VIOLET_R = [SPARK[1], SPARK[3], SPARK[5], WHITE];
export const STRIKE_H = 140;   /* how high the bolt starts, effect px (70 world px, as the old one) */
export const STRIKE = {
  meta: { name: 'Lightning strike', size: [130, 210], origin: [65, 172], duration: 0.6, loop: false, fps: 30, options: { tint: '#ffe45c', crit: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), C = o.tint ? ramp(o.tint) : YELLOW, Z = o.crit ? CRIT_BIG : 1;   /* o.crit: a critical one, half as big again, with a star where it lands */
    const ps = new Particles({ rng: R, sparks: [WHITE, C[2], C[1]] });
    const STEP1 = 0.06, DOWN = 0.1;   /* the flicker; the first step down; the rest */
    let t = 0, burst = false;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        if (!burst && t >= DOWN) {   /* it lands: sparks bounce out on arcs */
          burst = true;
          for (let i = 0; i < 16 * Z; i++) { const b = R.range(Math.PI * 1.05, Math.PI * 1.95), v = R.range(50, 130); ps.spawn(P.SPARK, R.range(-3, 3), -1, Math.cos(b) * v, Math.sin(b) * v, R.range(0.15, 0.35), R.pick([WHITE, C[2], C[1]]), 1); }
          for (let i = 0; i < 6; i++) ps.spawn(P.STAR, R.range(-10, 10), R.range(-20, -2), R.range(-20, 20), R.range(-40, -10), R.range(0.2, 0.35), C[2], 1);
        }
      },
      draw(p, tt) {
        const top = -STRIKE_H;
        if (tt < STEP1) {   /* a faint flicker up high */
          if (Math.floor(tt * 60) % 2 === 0) p.glow(4, top + 6, 10, C[1], 0.3);
          return;
        }
        const f = Math.floor(tt * 30), r = rng(o.seed, 7, f >> 1);   /* re-forked every other picture */
        const path = bolt(r, 6, top, 0, 0, { jag: 0.18, depth: 5 });
        if (tt < DOWN) {   /* the first step: the upper half */
          drawBolt(p, path.slice(0, (path.length >> 1) + 1), C, 3 * Z, 1);
          return;
        }
        const after = (tt - DOWN) / (0.6 - DOWN), w = 4.4 * Z * (1 - clamp((after - 0.12) / 0.5)), on = after < 0.25 || f % 3;   /* it thins out, flickering (Dec 20: it faded to dots) */
        if (after < 0.6 && on) {
          drawBolt(p, path, C, w, 1);
          for (const fk of forks(r, path, { count: 3, len: 22, spread: 1 })) drawBolt(p, fk, C, Math.min(2, w * 0.5), 1, false);
        }
        const fl = ease.outCubic(clamp(after * 3));   /* the flash on the ground, squashed flat */
        if (after < 0.4) { p.glow(0, -2, 18 + 10 * fl, C[2], 0.8 * (1 - after * 2.2)); const s = Z * (after < 0.15 ? 1 : 1 - (after - 0.15) / 0.28); for (let i = 0; i < 9; i++) { const b = i / 9 * TAU + (o.seed || 1), L = (i % 2 ? 9 : 17) * fl * s; if (L > 2) { p.tri(Math.cos(b + 1.57) * 2.4 * s, Math.sin(b + 1.57) * 2.4 * s, Math.cos(b - 1.57) * 2.4 * s, Math.sin(b - 1.57) * 2.4 * s, Math.cos(b) * L, Math.sin(b) * L, i % 2 ? C[2] : C[1]); } } p.circle(0, 0, 4 * s, WHITE); }   /* it splashes out in spikes where it lands */
        if (after < 0.7) { const r2 = (6 + 22 * ease.outCubic(after / 0.7)) * Z; p.ring(0, 0, r2, Math.max(1, 5 * (1 - after / 0.7)), C[after < 0.4 ? 2 : 1], 1); }   /* a ring of light rolling out over the ground */
        if (o.crit && after < 0.4) sparkle(p, 0, -4, 26 * (1 - after / 0.4) + 4, WHITE, C[2], 1);
        p.glow(0, -4, 14, C[1], 0.35 * (1 - after));   /* the afterglow */
        ps.draw(p, 'front');
      },
    };
  },
};

export const CRACKLE = {
  /* Dec 15 (the Lightning Mage: "a big visual effect with impact hit"): o.big a bigger crackle with more forks and a ring
     of light; o.crit bigger again with a star (its freeze and shake: render.js). */
  meta: { name: 'Crackle', size: [160, 160], origin: [80, 80], duration: 0.4, loop: false, fps: 30, options: { tint: '#ffe45c', big: false, crit: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), C = o.tint ? ramp(o.tint) : YELLOW, Z = o.crit ? 2.2 : o.big ? 1.6 : 1, N = o.crit ? CRIT_MORE : o.big ? 1.5 : 1;
    const ps = new Particles({ rng: R, sparks: [WHITE, C[2], C[1]] });
    for (let i = 0; i < 9 * N; i++) { const b = R.range(0, TAU), v = R.range(40, 100) * Z; ps.spawn(P.SPARK, 0, 0, Math.cos(b) * v, Math.sin(b) * v - 20, R.range(0.12, 0.28), R.pick([WHITE, C[2]]), 1); }
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); },
      draw(p, tt) {
        const u = tt / 0.35, f = Math.floor(tt * 30);
        if (tt < 0.05) { p.glow(0, 0, 14 * Z, WHITE, 0.8); p.ellipse(0, 0, 5 * Z, 3 * Z, WHITE); }   /* the pop */
        if (u < 0.7 && f % 3 !== 2) {   /* short forks crackling round it, re-struck */
          const r = rng(o.seed, 3, f), n = Math.round(3 * N);
          for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r.next() * 2, L = (8 + 8 * r.next()) * Z; drawBolt(p, bolt(r, 0, 0, Math.cos(a) * L, Math.sin(a) * L, { jag: 0.4, depth: Z > 1 ? 3 : 2 }), C, Z > 1 ? 1.5 : 1, 1 - u, i === 0); }
        }
        if (Z > 1 && u < 0.6) p.ring(0, 0, (4 + 14 * ease.outCubic(u / 0.6)) * Z / 1.3, Math.max(1, 2 * (1 - u / 0.6)), u < 0.2 ? WHITE : C[2], 1 - u / 0.6);   /* a ring of light rolling out */
        if (o.crit && tt < 0.18) { const k = 1 - tt / 0.18; sparkle(p, 0, 0, 18 * k + 5, WHITE, C[2], k); }
        p.glow(0, 0, 10 * Z, C[1], 0.45 * (1 - u));
        ps.draw(p, 'front');
      },
    };
  },
};

/* x2, y2: the far end, effect px from the start; w: thickness (the old line width); ttl: how long it shows (s) */
export const BEAM = {
  meta: { name: 'Beam', size: [64, 64], origin: [32, 32], duration: 0.34, loop: false, fps: 30, options: { x2: 40, y2: 0, w: 3, ttl: 0.12, tint: '#ffe45c', seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), C = ramp(o.tint || '#ffe45c'), ttl = Math.max(0.05, o.ttl || 0.12), end = ttl + 0.1;
    const ps = new Particles({ rng: R, sparks: [WHITE, C[2]] });
    const L = Math.hypot(o.x2, o.y2) || 1, W = clamp((o.w || 3) * 0.75, 1, 4.5);
    for (let i = 0, n = Math.min(8, 2 + L / 25); i < n; i++) { const s = R.next(), b = R.range(0, TAU), v = R.range(20, 60); ps.spawn(P.SPARK, o.x2 * s, o.y2 * s, Math.cos(b) * v, Math.sin(b) * v, R.range(0.08, 0.2), WHITE, 1); }   /* sparks spat off along it */
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); },
      draw(p, tt) {
        if (tt >= end) return;
        const f = Math.floor(tt * 30), r = rng(o.seed, 5, f >> 1), live = tt < ttl;
        const k = live ? 1 : (1 - (tt - ttl) / 0.1) * (f % 2 ? 1 : 0.4);   /* thick, then thinning and flickering out */
        const path = bolt(r, 0, 0, o.x2, o.y2, { jag: 0.16, depth: Math.min(6, 2 + Math.round(Math.log2(L / 6))) });
        drawBolt(p, path, C, live ? W : W * 0.5, k);
        if (live && L > 30) for (const fk of forks(r, path, { count: 1 + (L > 90 ? 1 : 0), len: 10, spread: 0.9 })) drawBolt(p, fk, C, 1, 0.8, false);
        if (live) { p.glow(0, 0, 5 + W * 2, C[2], 0.35); p.glow(o.x2, o.y2, 6 + W * 2, C[2], 0.45); }   /* light where it leaves and lands */
        ps.draw(p, 'front');
      },
    };
  },
};
/* The frame for one beam: the box round its two ends (plus the jag and glow), with its start at the origin. */
export function beamBox(x2, y2, w = 3) {
  const pad = Math.ceil(14 + w * 2 + Math.hypot(x2, y2) * 0.12);
  const x0 = Math.floor(Math.min(0, x2) - pad), y0 = Math.floor(Math.min(0, y2) - pad), x1 = Math.ceil(Math.max(0, x2) + pad), y1 = Math.ceil(Math.max(0, y2) + pad);
  return [x1 - x0, y1 - y0, -x0, -y0];
}
