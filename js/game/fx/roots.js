/* The Druid's Grasping roots (Dec 15: "roots under all enemies in range for 0.5 s plus damage, pixelfx has one"): the
   library's Root snare (nature/root-snare.js), copied as it is with its imports pointed at the vendored library. The game
   plays it 2.3x as fast (pixelfx.js rootSnare) so the roots hold for the half second the enemy is held. Dec 19: drawn at the
   board's own fine pixels, living green, climbing to the waist, and breaking into leaves instead of dark crumbs.
   Disney's rules (the library's own): the floor cracks before the roots burst (anticipation); they cinch tight with a
   snap (squash and stretch); they spiral round the legs (arcs); they crack and crumble into bark and dust after
   (follow-through); burst fast, hold, slow crumble (timing). */
// The hold-then-break (it closes round the character, holds with glints, cracks, then bursts into tumbling
// pieces, mist and light) is adapted from Sprite Fusion's open-source ice freeze (https://www.spritefusion.com/pixel-art-vfx/ice),
// MIT License, Copyright (c) 2026 Hugo Duprez.
import { Lights, P, Rng, fit, sparkle, clamp, smooth, ease, lerp, rand, TAU, WHITE } from "../../vendor/pixelfx/core/index.js";
import { CRIT_BIG } from './crit-look.js';
import { drawRock, stoneShape, drawLeaf, floorCrack } from "../../vendor/pixelfx/fx/nature/_lib.js";
import { WRAP, FloorParticles } from './floor.js';

export const meta = {
  name: "Root snare",
  desc: "The floor cracks and roots burst up round the character, spiralling round its legs; they cinch tight with a snap, hold, then crack and crumble into bark and dust.",
  tags: ["nature", "roots", "plant", "snare", "root", "status", "actor", "one-shot"],
  size: [240, 220],
  origin: [120, 165],
  duration: 2.7,
  loop: false,
  fps: 30,
  bg: "ground",
  actor: 2,
  options: {
    palette: ["#0e1a08", "#1e3410", "#2f5a1a", "#478426", "#6cb436", "#98dc4c", "#c8fa7c", "#f2ffcc"],
    glow: ["#0e3a10", "#2a8c1c", "#6fe034", "#c8ff6a"],
    seed: 7,
  },
};

const SY = WRAP, CINCH = 0.62, BREAK = 1.75, NP = 72;

// one root: from the floor outside the feet it spirals in round the legs and climbs, thinning to its tip
function path(r, cinch) {
  const pts = [];
  for (let i = 0; i <= NP; i++) {
    const s = i / NP, th = r.th0 + r.dir * TAU * r.turns * s, rad = lerp(r.r0, r.leg - cinch * 3, ease.outCubic(Math.min(1, s * 3.5)));
    pts.push({ x: Math.cos(th) * rad, y: -r.h * Math.pow(s, 1.05) + Math.sin(th) * rad * SY, z: Math.sin(th), s });
  }
  return pts;
}

// a stroke of bark along the path: lit on its upper side, dark beneath, a ridge of grain, rootlet hairs
function root(p, pts, g, C, back, a) {
  const n = Math.floor(NP * g);
  for (let i = 0; i < n; i++) {
    const A = pts[i], Bp = pts[i + 1], front = (A.z + Bp.z) / 2 >= 0;
    if (front === back) continue;
    const dx = Bp.x - A.x, dy = Bp.y - A.y, L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L, up = nx * -0.6 + ny * -0.8 > 0 ? 1 : -1;
    const w = (2.6 + 7 * Math.pow(1 - A.s, 0.8)) / 2 + 0.35, dim = back ? 1 : 0;
    for (let y = Math.floor(Math.min(A.y, Bp.y) - w - 1); y <= Math.ceil(Math.max(A.y, Bp.y) + w + 1); y++)
      for (let x = Math.floor(Math.min(A.x, Bp.x) - w - 1); x <= Math.ceil(Math.max(A.x, Bp.x) + w + 1); x++) {
        if (y > 26) continue;
        const px = x + 0.5 - A.x, py = y + 0.5 - A.y, u = (px * dx + py * dy) / (L * L);
        if (u < -0.2 || u > 1.2) continue;
        const d = px * nx + py * ny;
        if (Math.abs(d) > w) continue;
        const side = Math.sign(d) * up, q = Math.abs(d) / w;
        let i2 = q > 0.72 ? (side > 0 ? 7 : 1) : side > 0 ? (q > 0.3 ? 6 : 5) : q > 0.35 ? 2 : 3;
        if (q < 0.25 && rand(Math.round(A.s * 40), 3) < 0.4) i2 = 4;
        p.dot(x, y, C[Math.max(1, i2 - dim)], a);
      }
    // rootlet hairs off its underside now and then
    if (i % 7 === 3 && w > 1.2) p.dot(A.x - nx * up * (w + 1), A.y - ny * up * (w + 1), C[2 - dim], a);
  }
}

export function create(o) {
  const C = fit(o.palette, 8), G = fit(o.glow, 4), R = new Rng(o.seed), floor = () => 0;
  const ps = new FloorParticles({ rng: R, ground: floor, sparks: [G[3], G[2], G[1], G[0]] });
  const lights = new Lights(), chips = [], leaves = [];
  const roots = Array.from({ length: o.crit ? Math.round(5 * CRIT_BIG) : 5 }, (_, i) => ({
    th0: (i / (o.crit ? Math.round(5 * CRIT_BIG) : 5)) * TAU + R.range(-0.3, 0.3), dir: i % 2 ? 1 : -1, turns: R.range(1.1, 1.6), r0: R.range(32, 42), leg: R.range(19, 24),
    h: R.range(38, 66) * (o.crit ? CRIT_BIG : 1), at: 0.16 + i * 0.07 + R.range(0, 0.04), buds: [R.range(0.35, 0.55), R.range(0.6, 0.85)],
  }));
  const cracks = [floorCrack(R, -1, R.range(40, 60)), floorCrack(R, 1, R.range(40, 60))];
  let t = 0, cinched = false, broken = false;
  const grow = (r) => ease.outCubic(clamp((t - r.at) / 0.32));
  const squeeze = () => smooth(CINCH - 0.03, CINCH + 0.05, t) * (1 - 0.4 * smooth(CINCH + 0.05, CINCH + 0.25, t));
  return {
    update(dt) {
      t += dt;
      const f = Math.min(1, dt * 120);
      if (t < 0.4 && R.chance(0.3 * f)) {
        const sd = R.sign();
        ps.spawn(P.GRIT, sd * R.range(4, 22), -1, R.range(-20, 20), -R.range(30, 90), R.range(0.5, 0.9), R.pick([C[5], C[4]]), 1);
      }
      for (const r of roots)
        if (!r.burst && t >= r.at) {
          r.burst = true;
          const x = Math.cos(r.th0) * r.r0;
          for (let i = 0; i < 4; i++) chips.push({ x, y: -1, vx: R.range(-60, 60), vy: -R.range(60, 160), a: R.range(0, TAU), va: R.range(-15, 15), s: R.range(1.8, 3.2), pts: stoneShape(R), life: R.range(0.6, 0.9) });
          for (let i = 0; i < 3; i++) ps.spawn(P.DUST, x, -1, R.range(-25, 25), -R.range(4, 18), R.range(0.4, 0.8), C[5], R.range(2, 3.5));
          lights.add(x, -6, 34, G[2], 0.4, 0.3);
        }
      if (!cinched && t >= CINCH) {
        cinched = true;
        lights.add(0, -24, 74, G[2], 0.6, 0.3);
        lights.add(0, -24, 30, WHITE, 0.5, 0.06);
        for (let i = 0; i < 8; i++) { const a = R.range(0, TAU), v = R.range(20, 60); ps.spawn(P.DUST, R.range(-26, 26), -R.range(0, 6), Math.cos(a) * v, Math.sin(a) * v - R.range(4, 14), R.range(0.5, 0.9), C[5], R.range(2, 3.5)); }
        for (let i = 0; i < 6; i++) ps.spawn(P.STAR, R.range(-20, 20), -R.range(8, 50), 0, -4, R.range(0.25, 0.5), G[3], R.range(0.8, 1.8), R.range(0, 0.1));
      }
      // while it holds, motes of green rise off the roots
      if (t > CINCH && t < BREAK && R.chance(0.14 * f)) ps.spawn(P.MOTE, R.range(-20, 20), -R.range(6, 46), R.range(-6, 6), -R.range(14, 30), R.range(0.5, 0.9), G[3], 0.6);
      if (!broken && t >= BREAK) {
        broken = true;
        lights.add(0, -24, 64, G[2], 0.5, 0.25);
        for (let i = 0; i < 16; i++) { const a = R.range(0, TAU), v = R.range(30, 90); leaves.push({ x: Math.cos(a) * 18, y: -R.range(6, 56), vx: Math.cos(a) * v, vy: -R.range(10, 70), a: R.range(0, TAU), va: R.range(-5, 5), len: R.range(8, 12), ph: R.range(0, TAU), t0: t, life: R.range(0.55, 0.85) }); }
        // every root crumbles into bark chunks and splinters along its length
        for (const r of roots) {
          const pts = path(r, 1);
          for (let i = 3; i < NP; i += 7) {
            const q = pts[i], w = 1.4 + 3.6 * Math.pow(1 - q.s, 0.8);
            chips.push({ x: q.x, y: Math.min(q.y, -1), vx: (Math.sign(q.x) || 1) * R.range(25, 85) + q.x * 3, vy: -R.range(50, 150), a: R.range(0, TAU), va: R.range(-10, 10), s: clamp(w * 0.9, 2, 3.6), pts: stoneShape(R), life: Math.min(R.range(0.7, 0.95), meta.duration - 0.05 - t) });
            if (i % 10 === 2) ps.spawn(P.GRIT, q.x, Math.min(q.y, -1), R.range(-40, 40), -R.range(20, 80), Math.min(R.range(0.6, 0.9), meta.duration - 0.05 - t), R.pick([C[4], C[3], C[2]]), R.chance(0.3) ? 2 : 1);
          }
        }
        for (let i = 0; i < 10; i++) ps.spawn(P.SMOKE, R.range(-12, 12), -R.range(2, 16), R.range(-25, 25), -R.range(5, 20), Math.min(R.range(0.6, 0.9), meta.duration - 0.05 - t), C[5], R.range(3, 5), 0, 0);
      }
      for (let i = chips.length - 1; i >= 0; i--) {
        const c = chips[i];
        if ((c.life -= dt) <= 0) chips.splice(i, 1);
        c.vy += 950 * dt;
        c.x += c.vx * dt;
        c.y += c.vy * dt;
        c.a += c.va * dt;
        c.g ??= R.range(-14, 20);   /* each comes to rest at its own depth on the floor, not all in one row */
        if (c.y > c.g && c.vy > 0) c.vy > 110 ? ((c.y = c.g), (c.vy *= -0.3), (c.vx *= 0.5)) : ((c.y = c.g), (c.vy = c.vx = c.va = 0));
      }
      for (const q of leaves) { q.vx *= 1 - 2 * dt; q.vy += 50 * dt; q.x += (q.vx + Math.sin(t * 9 + q.ph) * 24) * dt; q.y += q.vy * dt; q.a += q.va * dt; }
      ps.update(dt);
      lights.update(dt);
    },
    drawBack(p) {
      // cracks run out from the feet, a mossy light seeping up from them
      const open = ease.outCubic(clamp(t / 0.25)), hot = smooth(0, 0.3, t) * (1 - smooth(0.5, 1.4, t)), fade = 1 - smooth(meta.duration - 0.6, meta.duration - 0.15, t);
      for (const c of cracks) {
        const m = Math.max(2, Math.ceil(c.length * open));
        for (let k = 1; k < m; k++) {
          const [x0, y0] = c[k - 1], [x1, y1] = c[k];
          p.line(x0, y0 + 2, x1, y1 + 2, C[0], fade); p.line(x0, y0 - 1, x1, y1 - 1, C[0], fade); p.line(x0, y0 + 1, x1, y1 + 1, hot > 0.2 ? G[3] : C[2], fade);
          p.line(x0, y0, x1, y1, hot > 0.5 ? G[3] : hot > 0.2 ? G[2] : C[1], fade);
          if (k % 2 === 0) p.glow(x1, y1, 6, G[2], 0.3 * hot);
        }
      }
      const hold = smooth(0.3, CINCH, t) * (1 - smooth(BREAK, BREAK + 0.3, t)) * (0.8 + 0.2 * Math.sin(t * 8));
      if (hold > 0) p.glow(0, -24, 60, G[2], 0.4 * hold), p.glow(0, -1, 44, G[3], 0.2 * hold);
      if (t < BREAK) for (const r of roots) if (t > r.at) root(p, path(r, squeeze()), grow(r), C, true, 1);
      ps.draw(p, "back");
    },
    draw(p) {
      if (t < BREAK) {
        for (const r of roots) {
          if (t <= r.at) continue;
          const pts = path(r, squeeze()), g = grow(r);
          root(p, pts, g, C, false, 1);
          // buds open into small leaves once it has hold of them
          for (const b of r.buds) {
            const q = pts[Math.floor(b * NP)], lk = clamp((t - CINCH - 0.1 - b * 0.2) / 0.25);
            if (b > g || lk <= 0 || q.z < 0) continue;
            drawLeaf(p, q.x + 4, q.y - 5, 13 * lk, 3.2, -0.6 + Math.sin(t * 5 + b * 9) * 0.2, 0.3, [G[0], G[1], G[2], G[3]]);
          }
        }
        // the snap as they cinch
        const e = t - CINCH;
        if (e > 0 && e < 0.12) for (const [x, y] of [[-18, -14], [18, -26], [-15, -42]]) sparkle(p, x, y, 11 * (1 - e / 0.12), C[7], G[3], 0.4);
        // the white flash just before they go
        const w = BREAK - t;
        if (w > 0 && w < 0.05) for (const r of roots) for (const q of path(r, 1)) if (q.z >= 0) p.px(q.x, q.y, WHITE);
      }
      for (const q of leaves) { const u = (t - q.t0) / q.life; if (u < 1) drawLeaf(p, q.x, q.y, q.len * (1 - 0.5 * u), 2.6, q.a, Math.sin(t * 12 + q.ph), [G[0], G[1], G[2], G[3]]); }   /* the leaves blow off as they break (Dec 19) */
      if (o.crit && t > CINCH && t < CINCH + 0.5) sparkle(p, 0, -30, 8 + 26 * (1 - (t - CINCH) / 0.5), WHITE, G[3], 1);
      const BARK = [C[0], C[1], C[2], C[2], C[3], C[4], C[5]];
      for (const c of chips) drawRock(p, c.x, c.y, c.s, c.a, c.pts, BARK, Math.min(1, c.life / 0.25));
      ps.draw(p, "front");
      lights.draw(p);
    },
  };
}
