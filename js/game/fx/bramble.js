/* The Naturist Druid's brambles (Dec 15: "new floor patches and matching impacts; the ultimate big thorns bursting out
   with matching impacts"), all from the library's Thorns (nature/thorns.js): its hooked thorn (copied as it is below),
   its bursts of dirt, grit, chips and green light as each one punches up, the collar of leaves round its foot, the
   glints, and the sink back into the floor.
   - BRAMBLE_PATCH: the patch on the floor, for its life (aim.left, aim.life, aim.R): a dark split ring glowing green, small
     thorns standing up round it one after another and sinking when it ends.
   - THORN_STAB: the hit (each tick on an enemy in a patch): one thorn punches up under it and sinks. o.big: the
     ultimate's, taller, with a white flash; o.crit: bigger with a star.
   - THORN_ERUPT: the ultimate (Bramble spikes) on each patch: a ring of big thorns punching up one after another, each
     bigger than the last, in bursts of dirt and green light, then sinking (o.r: the patch's reach, effect px).
   Disney's rules (the library's own): the seam glows before the thorns come (anticipation); each thorn overshoots as it
   punches up and settles (squash and stretch, follow-through); the chips fly on arcs and bounce (arcs); the punch fast,
   the hold, the slow sink (timing). */
import { Lights, P, Rng, fit, clamp, smooth, ease, rand, TAU, WHITE, hex, sparkle } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { drawRock, stoneShape, drawLeaf } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { FloorParticles } from './floor.js';

const H = s => s.split(' ').map(hex);
const WOOD = H('#160c0e #2e1418 #4e2224 #743a30 #9a5a3e #c08458 #e2b484 #fbe8c8');
const GLOW = H('#0e3a10 #2a8c1c #6fe034 #c8ff6a');
const SOIL = H('#120c0c #251917 #3b2a24 #553d31 #715440 #8f6e52 #b8966e #e6d0a8');
const MOSS = hex('#173a12'), RISE = 0.11, SINK = 0.36;

// a hooked thorn: a hardwood horn tapering from its foot, its point hooked forward; lit down its left edge with a
// bright ridge, shaded on the right, grain running up it, a pale point, a barb off its back, a dark rim
function thorn(p, s, h, C, opts) {
  if (h < 1.5) return;
  const { x, w, hook, lean } = s, base = opts.base ?? 0, white = opts.white;
  const cx = (u) => x + lean * u + hook * Math.pow(u, 2.4), hw = (u) => (w / 2) * Math.pow(1 - u, 0.9) + 0.25;
  const top = Math.floor(base - h) - 2, low = Math.min(0, Math.ceil(base)), A = [], B = [];   /* each row's first and last pixel inside (A > B: none) */
  for (let py = top; py <= low + 1; py++) {
    const u = (base - (py + 0.5)) / h, on = u >= 0 && u <= 1 && py + 0.5 <= 0, c = on ? cx(u) : 0, r = on ? hw(u) : 0;
    A.push(on ? Math.ceil(c - r - 0.5) : 1e9); B.push(on ? Math.floor(c + r - 0.5) : -1e9);
  }
  const has = (px, i) => i >= 0 && px >= A[i] && px <= B[i];
  for (let py = top + 1; py <= low; py++) {
    const j = py - top, X0 = Math.min(A[j - 1], A[j] - 1, A[j + 1]), X1 = Math.max(B[j - 1], B[j] + 1, B[j + 1]);
    for (let px = X0; px <= X1; px++) {
      if (!has(px, j)) {
        if (has(px - 1, j) || has(px + 1, j) || has(px, j + 1) || has(px, j - 1)) p.dot(px, py, C[0], opts.a ?? 1);
        continue;
      }
      if (white) {
        p.px(px, py, WHITE);
        continue;
      }
      const u = (base - (py + 0.5)) / h, c = cx(u), r = hw(u), q = (px + 0.5 - (c - r)) / (2 * r);
      let i = q < 0 ? 4 : q < 0.16 ? 6 : q < 0.36 ? 5 : q < 0.46 ? 7 : q < 0.7 ? 4 : q < 0.86 ? 3 : 2;
      if (u > 0.86) i = q < 0.6 ? 7 : 5;
      if (i < 7 && i > 2 && rand(px, Math.floor((py + 0.5 - base) / 3), s.seed) < 0.12) i -= 1;
      p.px(px, py, C[i]);
    }
  }
  // a barb off its back, raking up and away
  if (!white && h > 14) {
    const u0 = 0.34, u1 = 0.46, y0 = base - u0 * h, y1 = base - u1 * h, e0 = cx(u0) - hw(u0), e1 = cx(u1) - hw(u1), L = w * 0.45;
    if (y0 <= 0) {
      p.tri(e0 + 0.5, y0, e1 + 0.5, y1, e1 - L, y1 - L * 0.7, C[3]);
      p.line(e1, y1, e1 - L, y1 - L * 0.7, C[6]);
      p.px(e1 - L, y1 - L * 0.7, C[7]);
      p.line(e0, y0 + 1, e1 - L + 1, y1 - L * 0.7 + 1, C[0]);
    }
  }
}


/* The library's thorns at given spots, punching up and sinking: list of { x, y (depth: drawn back to front), h, w, lean,
   hook, at, sink, seed }. The bursts are the library's, scaled by k = h / 48. */
export function burst(list, R, opts = {}) {
  const C = WOOD, G = GLOW, S = SOIL, ps = new FloorParticles({ rng: R, ground: () => 0, sparks: [G[3], G[2], G[1], G[0]] }), lights = new Lights(), chips = [];
  let t = 0;
  const chip = (x, y, sp, nn) => {
    for (let i = 0; i < nn; i++) {
      const a = -Math.PI / 2 + R.range(-1.1, 1.1), v = R.range(60, 210) * sp;
      chips.push({ x: x + R.range(-3, 3), y: -1, oy: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: R.range(0, TAU), va: R.range(-15, 15), s: R.range(1.3, 2.6) * Math.sqrt(sp), pts: stoneShape(R), life: R.range(0.6, 0.9) });
    }
  };
  const grown = s => (t < s.at ? 0 : ease.outBack(clamp((t - s.at) / RISE), 2.4));
  const sunk = s => (s.sink === Infinity ? 0 : smooth(s.sink, s.sink + SINK, t));
  const sorted = [...list].sort((a, b) => a.y - b.y);
  return {
    get t() { return t; },
    update(dt, sinkAt) {
      t += dt;
      if (sinkAt !== undefined) for (const s of list) if (s.sink === Infinity && t >= sinkAt) s.sink = t + (s.x & 3) * 0.04;
      const f = Math.min(1, dt * 120);
      for (const s of list) {
        const k = s.h / 48;
        if (!s.up && t >= s.at) {
          s.up = true;
          lights.add(s.x, s.y - s.h * 0.5, 18 + 18 * k, WHITE, 0.45, 0.08);
          lights.add(s.x, s.y - s.h * 0.4, 26 + 26 * k, G[2], 0.45, 0.4);
          chip(s.x, s.y, 0.6 + 0.4 * k, 2 + Math.round(4 * Math.min(k, 1.4)));
          for (let i = 0; i < 6 + 12 * Math.min(k, 1.4); i++) { const a = -Math.PI / 2 + R.range(-1, 1), v = R.range(60, 230) * (0.6 + 0.6 * k); ps.spawn(P.GRIT, s.x + R.range(-s.w / 3, s.w / 3), s.y - 1, Math.cos(a) * v, Math.sin(a) * v, R.range(0.4, 0.8), R.pick([S[5], S[4], S[3]]), R.chance(0.3) ? 2 : 1); }
          for (let i = 0; i < 2 + 5 * k; i++) { const a = R.range(0, TAU), v = R.range(20, 80); ps.spawn(P.SMOKE, s.x + R.range(-4, 4), s.y - R.range(1, 4), Math.cos(a) * v, Math.sin(a) * v - R.range(5, 25), R.range(0.5, 0.9), S[5], R.range(3, 5.5) * (0.6 + 0.5 * k), 0, 0); }
          for (let i = 0; i < 1 + 3 * k; i++) ps.spawn(P.STAR, s.x + s.hook * 0.8 + R.range(-3, 3), s.y - s.h * R.range(0.5, 1), R.range(-10, 10), -R.range(5, 20), R.range(0.3, 0.6), G[3], R.range(0.8, 2), R.range(0, 0.12));
          for (let i = 0; i < 3; i++) ps.spawn(P.MOTE, s.x + R.range(-3, 3), s.y - R.range(2, s.h * 0.6), R.range(-20, 20), -R.range(30, 70), R.range(0.4, 0.8), G[3], 0.7);
        }
        if (!s.down && t >= s.sink) {
          s.down = true;
          chip(s.x, s.y, 0.35, 1 + Math.round(2 * k));
          for (let i = 0; i < 2 + 3 * k; i++) { const a = R.range(0, TAU), v = R.range(15, 50); ps.spawn(P.DUST, s.x + R.range(-s.w / 2, s.w / 2), s.y - R.range(0, 3), Math.cos(a) * v, Math.sin(a) * v - R.range(2, 10), R.range(0.4, 0.6), S[5], R.range(2, 4)); }
        }
        if (s.up && !s.down && t > s.at + 0.2 && R.chance(0.05 * f)) ps.spawn(P.STAR, s.x + s.lean * 0.5 - s.w * 0.15, s.y - s.h * R.range(0.3, 0.8), 0, -3, R.range(0.25, 0.45), C[7], R.range(0.8, 1.8));
      }
      for (let i = chips.length - 1; i >= 0; i--) {
        const c = chips[i];
        if ((c.life -= dt) <= 0) { chips.splice(i, 1); continue; }
        c.vy += 950 * dt; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.va * dt;
        if (c.y > 0 && c.vy > 0) c.vy > 120 ? ((c.y = 0), (c.vy *= -0.3), (c.vx *= 0.6), (c.va *= 0.5)) : ((c.y = 0), (c.vy = c.vx = c.va = 0));
      }
      ps.update(dt); lights.update(dt);
    },
    drawBack(p) { ps.draw(p, 'back'); },
    draw(p, a = 1) {
      for (const s of sorted) {
        const g = grown(s), k = sunk(s);
        if (g <= 0 || k >= 1) continue;
        const q = { dot: (x, y, c, al = 1) => p.dot(x, y + s.y, c, al * a), px: (x, y, c) => p.px(x, y + s.y, c), tri: (a1, b1, a2, b2, a3, b3, c) => p.tri(a1, b1 + s.y, a2, b2 + s.y, a3, b3 + s.y, c), line: (x0, y0, x1, y1, c) => p.line(x0, y0 + s.y, x1, y1 + s.y, c) };
        thorn(q, s, s.h * g, C, { white: opts.flash !== false && t - s.at < 0.035, base: k * s.h * 1.05 });
        if (t - s.at < 0.3) p.glow(s.x, s.y - s.h * 0.5 * g, s.h * 0.6 + 6, G[2], 0.35 * (1 - (t - s.at) / 0.3));
        const lk = clamp((t - s.at - 0.04) / 0.18) * (1 - k), lw = s.w * 0.5;   /* the collar of leaves round its foot */
        if (lk > 0.05) for (const [sd, a0, sz] of [[-1, -2.5, 1], [1, -0.55, 0.9], [-1, -1.9, 0.7]]) {
          const la = a0 + sd * 0.25 * (1 - lk) + Math.sin(t * 4 + s.x) * 0.06, L = (5 + s.w * 0.45) * sz * lk;
          drawLeaf(p, s.x + sd * lw + Math.cos(la) * L * 0.5, s.y - 1 + Math.sin(la) * L * 0.5, L, 1.4 + s.w * 0.1 * sz, la, 0.35, [G[0], G[1], G[2], G[3]]);
        }
      }
      for (const c of chips) drawRock(p, c.x, c.y + c.oy, c.s, c.a, c.pts, S, Math.min(1, c.life / 0.25));
      ps.draw(p, 'front'); lights.draw(p);
    },
  };
}
export const spot = (R, x, y, h, at, sink) => ({ x: Math.round(x), y: Math.round(y), h, w: 4 + h * 0.2, lean: R.range(-1, 1.5), hook: h * R.range(0.14, 0.22) * (R.chance(0.5) ? 1 : -1), at, sink, seed: R.int(1, 999), up: false, down: false });

/* the floor patch: a dark split ring with a green glow in it round the patch, small thorns round it */
export const BRAMBLE_PATCH = {
  meta: { name: 'Bramble patch', size: [260, 230], origin: [130, 140], duration: 30, loop: false, fps: 0, options: { aim: null, seed: 1 } },
  create(o) {
    const aim = o.aim || {}, R = new Rng(o.seed || 1), Rr = aim.R || 40, n = 9;
    const list = Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU + R.range(-0.3, 0.3), d = Rr * R.range(0.5, 0.9); return spot(R, Math.cos(a) * d, Math.sin(a) * d, R.range(20, 34), 0.12 + i * 0.04, Infinity); });
    list.push(spot(R, 0, 0, 38, 0.1, Infinity));
    const b = burst(list, R, { flash: false });
    return {
      update(dt) { b.update(dt, (aim.left ?? 9) < 0.45 ? b.t : undefined); },
      drawBack(p) {
        const t = b.t, show = clamp(t * 6) * clamp(((aim.left ?? 9) + 0.1) * 3), run = ease.outCubic(clamp(t / 0.3));
        p.disc(0, 0, Rr * run, MOSS, d => (0.7 - 0.25 * d) * show);   /* moss over the floor, so the patch reads as one thing */
        p.glow(0, 0, Rr * 1.2, GLOW[2], (0.28 + 0.1 * Math.sin(t * 6)) * show);
        for (let i = 0, N = Math.round(Rr * 5); i < N * run; i++) {   /* the seam, racing round the patch */
          const a = (i / N) * TAU, x = Math.cos(a) * Rr, y = Math.sin(a) * Rr, h = rand(i, 31), hot = clamp(1 - (N * run - i) / 20) + 0.3 * (0.6 + 0.4 * Math.sin(t * 3 + i * 0.3));
          for (const [q, c] of [[2, SOIL[0]], [1, hot > 0.35 ? GLOW[3] : GLOW[2]], [0, hot > 0.7 ? WHITE : hot > 0.2 ? GLOW[3] : GLOW[2]], [-1, h < 0.6 ? GLOW[1] : SOIL[0]]]) p.dot(Math.cos(a) * (Rr + q), Math.sin(a) * (Rr + q), c, show);
        }
        b.drawBack(p);
      },
      draw(p) { b.draw(p); },
    };
  },
};

/* the hit: one thorn up under the enemy */
export const THORN_STAB = {
  meta: { name: 'Thorn stab', size: [220, 200], origin: [110, 165], duration: 0.9, loop: false, fps: 30, options: { big: false, crit: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), Z = (o.big ? 1.6 : 1) * (o.crit ? CRIT_BIG : 1), b = burst([[-13, -2, 0.62, 0.05], [12, 0, 0.7, 0.09], [0, 4, 1, 0]].map(([x, y, h, at]) => spot(R, (x + R.range(-3, 3)) * Z, y, 60 * Z * h, at, 0.42 + at)), R);
    return {
      update(dt) { b.update(dt); },
      drawBack(p) { b.drawBack(p); },
      draw(p, tt) { b.draw(p); if (o.crit && tt < 0.25) { const s = 1 - tt / 0.25; sparkle(p, 0, -40 * Z, 26 * s + 6, WHITE, GLOW[3], s); } },
    };
  },
};

/* the ultimate on a patch: a ring of big thorns, one after another, each bigger than the last */
export const THORN_ERUPT = {
  meta: { name: 'Bramble spikes', size: [340, 360], origin: [170, 240], duration: 1.6, loop: false, fps: 30, options: { r: 40, crit: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), Rr = o.r || 40, n = 9, Z = o.crit ? CRIT_BIG : 1, ring = Rr * 1.3;   /* what it reaches is a little wider than the patch (ultimates.js SPIKES.reach) */
    const list = Array.from({ length: n }, (_, i) => { const k = i / (n - 1), a = (i / n) * TAU * 1.0 + R.range(-0.2, 0.2), d = Rr * R.range(0.35, 0.8); return spot(R, Math.cos(a) * d * 1.2, Math.sin(a) * d, (58 + 46 * k) * Z, 0.06 + i * 0.04, 0.9 + i * 0.04); });
    list.push(spot(R, 0, 0, 132 * Z, 0.42, 1.05));   /* the biggest, last, in the middle */
    const b = burst(list, R);
    return {
      update(dt) { b.update(dt); },
      drawBack(p) {   /* the seam glows first */
        const t = b.t, run = ease.outCubic(clamp(t / 0.12)), fade = 1 - smooth(1.1, 1.5, t);
        p.disc(0, 0, ring * run, MOSS, d => (0.7 - 0.2 * d) * fade);
        for (let i = 0, N = Math.round(ring * 7); i < N * run; i++) { const a = (i / N) * TAU; for (let q = -2; q <= 3; q++) p.dot(Math.cos(a) * (ring - q), Math.sin(a) * (ring - q), q < 0 || q > 2 ? GLOW[1] : t < 0.4 && q === 0 ? WHITE : GLOW[3], fade); }
        p.glow(0, 0, ring * 1.2, GLOW[2], 0.45 * fade * (t < 0.12 ? t / 0.12 : 1));
        b.drawBack(p);
      },
      draw(p) { b.draw(p); },
    };
  },
};
