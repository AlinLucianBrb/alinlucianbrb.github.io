/* The Sentinel's Barricade (Dec 15: "should invoke a stone pillar that blocks enemies path and crumbles when it ends"): a
   square stone pillar standing on the path where the barrier holds the enemies, a rune of his sandy gold glowing on its
   face; when the barrier ends it breaks into blocks that fall and a cloud of dust.
   - STONE_PILLAR follows the barrier while it lasts (render.js drawPillars, drawShot): aim.left, the seconds it has left.
   - PILLAR_CRUMBLE plays once where it stood when the barrier ends.
   Disney's rules:
   - anticipation: the ground cracks and puffs dust for a moment before the pillar comes;
   - squash & stretch: it shoots up thin and tall, overshoots, then squashes wide as it settles;
   - follow-through: chips of rock flung off the ground fall back on arcs, the dust rolls out and settles; at the end it
     trembles and cracks spread before it breaks, and its blocks fall on arcs, the top ones furthest;
   - timing: the rise is fast (0.2 s), it stands still and heavy, the crumble slower (0.8 s).
   Local px at the hero's pixel size ('small'); (0, 0) is the middle of the path tile, on the ground. */
import { Rng, hex, clamp, ease, noise2, rand } from '../../vendor/pixelfx/core/index.js';
import { softOval } from './elements.js';

const H = s => s.split(' ').map(hex);
export const STONE = H('#1e1a18 #3a3430 #5a524a #7e756a #a69c8e #cfc6b6');
export const RUNE = H('#5a3a14 #c9a24a #ffd76a #fff0b0');   /* the Sentinel's sandy gold */
const DUST = H('#4a4038 #7a6e60 #a69a88');
export const PILLAR = { w: 20, side: 7, h: 96, cap: 6 };   /* half its front's width, its side's depth, its height, its top's depth */
const RISE = 0.2, SETTLE = 0.18, TREMBLE = 0.35;

/* the stone at a point of the pillar: (x, y) from its foot's middle; top: how far its top is cut down (it rises out of the
   ground showing its top first); cracks: 0..1, how far the cracks have spread */
function stoneAt(x, y, cracks) {
  const { w, side, h } = PILLAR, front = x <= w - side;
  const row = Math.floor((y + h) / 12), off = row % 2 ? 7 : 0, seamY = (y + h) % 12 === 0, seamX = Math.round(x + w + off) % 14 === 0;
  const col = Math.floor((x + w + off) / 14), tone = rand(row, col, 61) * 0.5 - 0.25;   /* each block a little lighter or darker */
  const n = noise2(x * 0.16, y * 0.16, 5) * 0.6 + tone;
  if (cracks > 0 && noise2(x * 0.12, y * 0.05, 11) > 1 - cracks * 0.55 && Math.abs(noise2(x * 0.4, y * 0.4, 13)) < 0.12) return STONE[0];   /* a crack */
  if (seamY || seamX) return STONE[1];
  if (!front) return n > 0.3 ? STONE[2] : STONE[1];   /* the side, in shadow */
  return n > 0.4 ? STONE[5] : n > -0.25 ? STONE[4] : STONE[3];
}
/* the pillar's picture: hh its height now, sx its width scale (squash & stretch), dx a tremble, cracks spreading */
function pillar(p, hh, sx, dx, cracks, glow) {
  hh = Math.round(hh);
  const { w, side, cap } = PILLAR, W = Math.round(w * sx), cut = PILLAR.h - hh;   /* whole px, so the seams line up */
  for (let y = -Math.round(hh); y <= 0; y++) for (let x = -W; x <= W; x++) {
    const ux = x / sx, edge = x === -W || x === W || y === -Math.round(hh);
    p.dot(x + dx, y, edge ? STONE[0] : stoneAt(ux, y - cut, cracks));
  }
  /* its top: a lighter lid seen from a little above */
  const top = -Math.round(hh);
  for (let k = 1; k <= cap; k++) for (let x = -W + k; x <= W + k - 1; x++) p.dot(x + dx, top - k, k === cap || x === -W + k || x === W + k - 1 ? STONE[1] : STONE[5]);
  /* the rune on its face, his sandy gold, glowing */
  if (hh > PILLAR.h * 0.6) {
    const cy = Math.round(top + PILLAR.h * 0.42), cx = dx - Math.round(side * sx / 2);
    for (const [a, b] of [[0, -9], [0, -8], [0, -7], [0, -6], [0, -5], [0, -4], [0, -3], [0, -2], [0, -1], [0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [0, 7], [0, 8], [0, 9], [-5, -4], [5, -4], [-4, -3], [4, -3], [-3, -2], [3, -2], [-2, -1], [2, -1], [-4, 4], [4, 4], [-3, 5], [3, 5], [-5, 3], [5, 3]]) p.dot(cx + a, cy + b, Math.abs(b) > 7 ? RUNE[1] : RUNE[2], glow);
    p.glow(cx, cy, 14, RUNE[2], 0.3 * glow);
  }
}
const ROCKS = 10;
export const STONE_PILLAR = {
  meta: { name: 'Stone pillar', size: [130, 200], origin: [65, 172], duration: 60, loop: false, fps: 0, options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), aim = o.aim || {};
    const rocks = Array.from({ length: ROCKS }, () => ({ x: R.range(-18, 18), vx: R.range(-70, 70), vy: -R.range(90, 160), s: R.range(1.5, 3) }));
    let t = 0;
    return {
      update(dt) { t += dt; },
      draw(p) {
        const left = aim.left === undefined ? 1 : aim.left, g = t - 0.08;   /* g: from when it starts to rise */
        /* the ground cracking and puffing dust first */
        const dust = clamp(1 - (t - 0.1) / 0.6);
        if (dust > 0) { const r = 18 + 26 * ease.outCubic(clamp(t / 0.5)); softOval(p, 0, 2, r, r * 0.3, DUST[1], 0.45 * dust); softOval(p, 0, 2, r * 0.6, r * 0.2, DUST[2], 0.35 * dust); }
        if (t < 0.1) for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4, L = 6 + 18 * t / 0.1; for (let k = 0; k < L; k++) p.dot(Math.round(Math.cos(a) * k), Math.round(Math.sin(a) * k * 0.3) + 2, STONE[0]); }
        if (g <= 0) return;
        /* up thin and tall with an overshoot, then a squash as it settles */
        const s = clamp(g / RISE), up = ease.outBack(s), settle = g > RISE ? Math.sin(clamp((g - RISE) / SETTLE) * Math.PI) * (1 - clamp((g - RISE) / SETTLE)) : 0;
        const hh = PILLAR.h * Math.min(1.08, up) * (1 - 0.06 * settle), sx = (s < 1 ? 0.82 + 0.18 * s : 1) * (1 + 0.08 * settle);
        const tremble = left < TREMBLE ? Math.round(Math.sin(t * 90) * 1.2) : 0, cracks = left < TREMBLE ? 1 - left / TREMBLE : 0;
        softOval(p, 4, 1, PILLAR.w + 8, 5, 0xff0a0a0a, 0.35);   /* its shadow */
        pillar(p, Math.max(2, hh), sx, tremble, cracks, 0.7 + 0.3 * Math.sin(t * 4));
        /* chips of rock thrown off the ground as it breaks through, falling back on arcs */
        for (const q of rocks) {
          const u = g; if (u > 0.7) continue;
          const x = Math.round(q.x + q.vx * u), y = Math.round(q.vy * u + 300 * u * u);
          if (y > 2) continue;
          p.rect(x, y, Math.ceil(q.s), Math.ceil(q.s), STONE[3]);
        }
      },
    };
  },
};
/* where it stood, as the barrier ends: blocks falling on arcs, the top ones furthest, and dust rolling out */
export const PILLAR_CRUMBLE = {
  meta: { name: 'Pillar crumbles', size: [180, 200], origin: [90, 172], duration: 0.85, loop: false, fps: 30, options: { seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), blocks = [];
    for (let y = -PILLAR.h; y < 0; y += 12) for (let x = -PILLAR.w; x < PILLAR.w; x += 10) {
      const hgt = -y / PILLAR.h;
      blocks.push({ x0: x, y0: y, vx: (x + 5) * R.range(1.5, 3) * (0.5 + hgt), vy: -R.range(10, 50) * hgt, d: (1 - hgt) * 0.12 + R.range(0, 0.05), c: R.pick([STONE[3], STONE[4], STONE[4]]), w: Math.round(R.range(6, 10)), h: Math.round(R.range(6, 10)) });
    }
    let t = 0;
    return {
      update(dt) { t += dt; },
      draw(p) {
        const dust = clamp(t / 0.25), fade = 1 - clamp((t - 0.45) / 0.4);
        softOval(p, 0, 0, 30 + 26 * ease.outCubic(dust), 8 + 6 * dust, DUST[1], 0.5 * fade);
        for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, r = 12 + 24 * ease.outCubic(dust); softOval(p, Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r * 0.3 - 10 * dust - 4), 9 * (0.6 + dust), 6 * (0.6 + dust), DUST[2], 0.35 * fade); }
        for (const b of blocks) {
          const u = Math.max(0, t - b.d);
          let x = b.x0 + b.vx * u, y = b.y0 + b.vy * u + 420 * u * u;
          if (y > -2) y = -2;   /* it lands */
          const a = (1 - clamp((t - 0.5) / 0.35)) * (u === 0 ? 1 : 1);
          const X = Math.round(x), Y = Math.round(y);   /* a block of stone: lit on top, dark below and on its right */
          p.rect(X, Y, b.w, b.h, b.c, a);
          p.rect(X, Y, b.w, 1, STONE[5], a); p.rect(X, Y + b.h - 1, b.w, 1, STONE[1], a); p.rect(X + b.w - 1, Y, 1, b.h, STONE[2], a);
        }
      },
    };
  },
};
