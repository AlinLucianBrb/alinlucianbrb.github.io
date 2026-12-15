/* The Sentinel's Barricade (Dec 15: "should invoke a stone pillar that blocks enemies path and crumbles when it ends", then
   "should be a dirt pillar like a rock or stone, and it should have more effects"): a spire of raw earth and rock torn up
   out of the path where the barrier holds the enemies: wide at its foot, rough and jagged at its top, in layers of packed
   dirt with stones set in it, lit from the left, a mound of loose dirt round its foot. When the barrier ends it breaks
   apart into falling rocks, clods and a cloud of dust.
   - STONE_PILLAR follows the barrier while it lasts (render.js drawPillars, drawShot): aim.left, the seconds it has left.
   - PILLAR_CRUMBLE plays once where it stood when the barrier ends.
   Effects: the ground splits in cracks and puffs dust first; as it bursts up, rocks, clods of dirt and pebbles are thrown
   out, a ring of dust rolls out low over the ground and a cloud of dirt hangs round its foot; while it stands, dirt and
   pebbles trickle down its sides and wisps of dust drift off its foot; near its end it trembles, cracks spread up it and
   bits break off; then it breaks.
   Disney's rules:
   - anticipation: the cracks and the dust before it comes; the tremble and the cracks before it breaks;
   - squash & stretch: it shoots up thin and tall, overshoots, then squashes wide as it settles;
   - follow-through: everything it throws off falls back on arcs and bounces once, the dust rolls out and settles;
   - arcs: rocks, clods and pebbles on curves, the trickle bouncing off its ledges;
   - timing: the rise fast (0.2 s), it stands still and heavy, the crumble slower (0.9 s).
   Local px at the hero's pixel size ('small'); (0, 0) is the middle of the path tile, on the ground. */
import { Rng, hex, clamp, ease, noise2, rand } from '../../vendor/pixelfx/core/index.js';
import { softOval } from './elements.js';

const H = s => s.split(' ').map(hex);
export const EARTH = H('#140c06 #2c1d12 #4a3220 #6a4a30 #8a6644 #a8865c');   /* dark to light: packed dirt */
export const ROCK = H('#1e1914 #3a3028 #5c4e40 #7e6c5a #a08c76 #bea88e');   /* earthy brown-grey stone */           /* the stones in it */
const DUST = H('#4a3c2e #7a6a54 #a6957a');
export const PILLAR = { base: 28, top: 20, h: 100 };   /* half its width at its foot and near its top, its height */
const RISE = 0.2, SETTLE = 0.2, TREMBLE = 0.4;

/* its outline: half its width at each height (u: 0 at its foot, 1 at its top), a little rough, and a broken top made of
   straight slopes between a few points (angular, like split rock) */
const halfAt = u => PILLAR.base + (PILLAR.top - PILLAR.base) * u;
const ragged = (y, side) => Math.round(1.5 * noise2(y * 0.09, side * 7.3, 3) + (rand(Math.floor(y / 11), side, 4) > 0.7 ? 1 : 0));
const TOPS = [[-1.1, 14], [-0.6, 4], [-0.15, 9], [0.25, 0], [0.6, 7], [1.1, 16]];   /* (x in half-widths, px down from the top) */
function topAt(x) {
  const u = x / PILLAR.top;
  for (let i = 0; i < TOPS.length - 1; i++) { const [a, ha] = TOPS[i], [b, hb] = TOPS[i + 1]; if (u <= b || i === TOPS.length - 2) return Math.round(ha + (hb - ha) * clamp((u - a) / (b - a))); }
  return 0;
}
/* the rock at (x, y) (y from its foot, 0 up to -h): three flat faces (lit left, the front, the shaded right) split by
   slanted edges, a few cracks across, stones and dirt caked on its lower part; cracks: 0..1 as it nears its end */
function earthAt(x, y, cracks) {
  const u = -y / PILLAR.h, half = halfAt(u);
  const e1 = -half * 0.45 + y * 0.08 + 2 * noise2(y * 0.1, 0, 31), e2 = half * 0.4 - y * 0.05 + 2 * noise2(y * 0.1, 1, 31);
  const face = x < e1 ? 0 : x < e2 ? 1 : 2;   /* 0 lit, 1 front, 2 shade */
  if (cracks > 0 && u < cracks * 1.1 && Math.abs(noise2(x * 0.22, y * 0.05, 21)) < 0.06) return EARTH[0];   /* cracks near the end */
  /* dirt caked on its foot, its top edge wavy */
  const dirt = u < 0.3 + 0.08 * noise2(x * 0.15, 0, 33);
  if (dirt) {
    const st = noise2(x * 0.16, y * 0.16, 17);
    if (st > 0.5) return noise2((x - 1) * 0.16, (y - 1) * 0.16, 17) <= 0.5 ? ROCK[4] : noise2((x + 1) * 0.16, (y + 1) * 0.16, 17) <= 0.5 ? ROCK[1] : ROCK[3];   /* pebbles in it */
    const n = noise2(x * 0.18, y * 0.25, 35), grit = rand(Math.round(x * 3), Math.round(y), 36) > 0.9;
    return grit ? EARTH[face === 2 ? 1 : 2] : [[EARTH[5], EARTH[4]], [EARTH[4], EARTH[3]], [EARTH[2], EARTH[1]]][face][n > -0.1 ? 0 : 1];
  }
  /* split lines across the rock, short and slanted */
  const ly = y + x * 0.25, band = Math.floor(ly / 19);
  if (((ly % 19) + 19) % 19 < 1 && noise2(x * 0.15, band, 20) > -0.1) return ROCK[0];
  if (((ly % 19) + 19) % 19 < 2 && noise2(x * 0.15, band, 20) > -0.1) return face === 2 ? ROCK[1] : ROCK[5];   /* the lit lip under each split */
  /* each face: one tone, lighter toward its top, with a few broad patches and a sprinkle of grit */
  const n = noise2(x * 0.12, y * 0.08, 23) + 0.35 * u + (rand(band, face, 71) - 0.5) * 0.3, grit = rand(Math.round(x * 3), Math.round(y), 25) > 0.93;
  const tone = [[ROCK[5], ROCK[4]], [ROCK[4], ROCK[3]], [ROCK[2], ROCK[1]]][face][n > -0.05 ? 0 : 1];
  return grit ? (face === 2 ? ROCK[2] : ROCK[3]) : tone;
}
function pillar(p, hh, sx, dx, cracks) {
  hh = Math.round(hh);
  const lift = PILLAR.h - hh;   /* rising out of the ground: its top shows first, the rest still below */
  for (let y = -hh; y <= 0; y++) {
    const yy = y - lift, u = clamp(-yy / PILLAR.h), half = halfAt(u) * sx;
    const L = Math.round(-half + ragged(yy, 1)), R = Math.round(half + ragged(yy, 2));
    for (let x = L; x <= R; x++) {
      const tp = -PILLAR.h + topAt(x / sx);
      if (yy < tp) continue;   /* above its broken top */
      if (yy < tp + 3) { p.dot(x + dx, y, yy < tp + 1 ? EARTH[0] : ROCK[5]); continue; }   /* its top edge: a dark line, a lit rim */
      p.dot(x + dx, y, x === L || x === R ? EARTH[0] : earthAt(x / sx, yy, cracks));
    }
  }
}
/* a mound of loose dirt round its foot, in front of it */
function mound(p, k) {
  const w = Math.round(38 * k);
  for (let x = -w; x <= w; x++) {
    const h = Math.round((1 - (x / w) ** 2) * 7 * k + noise2(x * 0.4, 0, 31) * 1.5);
    for (let y = 0; y < h; y++) p.dot(x, 2 - y, y === h - 1 ? EARTH[4] : x > w * 0.4 ? EARTH[2] : EARTH[3]);
  }
}
/* a lump: a rock or a clod of dirt, s px across, lit on its top-left */
function lump(p, x, y, s, rock, a = 1) {
  const C = rock ? ROCK : EARTH, r = Math.max(1, Math.round(s / 2));
  for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) if (i * i + j * j <= r * r + 1) p.dot(Math.round(x) + i, Math.round(y) + j, i + j < -r * 0.6 ? C[4] : i + j > r * 0.6 ? C[1] : C[3], a);
}
/* something thrown off on an arc that falls, bounces once and settles: its place at time u */
function arc(q, u) {
  let x = q.x + q.vx * u, y = q.y + q.vy * u + 380 * u * u;
  const tl = (-q.vy + Math.sqrt(q.vy * q.vy - 4 * 380 * q.y)) / (2 * 380);   /* when it lands */
  if (u > tl) { const b = u - tl, vb = -(q.vy + 760 * tl) * 0.35; x = q.x + q.vx * tl + q.vx * 0.5 * b; y = Math.min(0, vb * b + 380 * b * b); }
  return [x, y];
}
export const STONE_PILLAR = {
  meta: { name: 'Earth pillar', size: [150, 210], origin: [75, 180], duration: 60, loop: false, fps: 0, options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), aim = o.aim || {};
    const thrown = Array.from({ length: 22 }, (_, i) => ({ x: R.range(-24, 24), y: -R.range(0, 30), vx: R.range(-110, 110), vy: -R.range(110, 220), s: R.range(2, 6), rock: i % 3 === 0, d: R.range(0, 0.06) }));
    const pebbles = Array.from({ length: 16 }, () => ({ x: R.range(-20, 20), y: -R.range(0, 10), vx: R.range(-140, 140), vy: -R.range(60, 200), d: R.range(0, 0.1) }));
    const trickle = Array.from({ length: 6 }, (_, i) => ({ side: i % 2 ? 1 : -1, ph: R.next(), y0: -R.range(40, 95) }));
    let t = 0;
    return {
      update(dt) { t += dt; },
      draw(p) {
        const left = aim.left === undefined ? 1 : aim.left, g = t - 0.1;   /* g: from when it bursts up */
        /* first the ground splits and puffs dust */
        if (t < 0.25) for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3, L = Math.min(1, t / 0.1) * (14 + 14 * rand(i, 0, 81)); for (let k = 0; k < L; k++) p.dot(Math.round(Math.cos(a) * k + Math.sin(k * 0.7 + i) * 1.2), Math.round(Math.sin(a) * k * 0.3) + 2, EARTH[0], 1 - clamp((t - 0.15) / 0.1)); }
        const dust = clamp(1 - (t - 0.15) / 0.9);
        if (dust > 0) {   /* a ring of dust rolling out low over the ground, and a cloud of dirt at its foot */
          const r = 16 + 46 * ease.outCubic(clamp(t / 0.6));
          for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2, x = Math.cos(a) * r, y = Math.sin(a) * r * 0.28 - 3 - 8 * clamp(t / 0.8); softOval(p, Math.round(x), Math.round(y), 10 * (0.6 + 0.6 * clamp(t / 0.5)), 6 * (0.6 + 0.6 * clamp(t / 0.5)), DUST[i % 2 ? 1 : 2], 0.4 * dust); }
          softOval(p, 0, -4, 30, 8, DUST[1], 0.25 * dust);
        }
        if (g <= 0) return;
        /* up thin and tall with an overshoot, then a squash as it settles */
        const s = clamp(g / RISE), up = ease.outBack(s), sp = clamp((g - RISE) / SETTLE), settle = g > RISE ? Math.sin(sp * Math.PI) * (1 - sp) : 0;
        const hh = PILLAR.h * Math.min(1.1, up) * (1 - 0.07 * settle), sx = (s < 1 ? 0.75 + 0.25 * s : 1) * (1 + 0.1 * settle);
        const shake = left < TREMBLE ? Math.round(Math.sin(t * 95) * (1 + (1 - left / TREMBLE))) : 0, cracks = left < TREMBLE ? 1 - left / TREMBLE : 0;
        softOval(p, 6, 1, PILLAR.base + 12, 6, 0xff0a0a0a, 0.35);   /* its shadow */
        pillar(p, Math.max(2, hh), sx, shake, cracks);
        mound(p, clamp(g / 0.15));
        /* rocks, clods and pebbles thrown out as it bursts up, falling back and bouncing */
        for (const q of thrown) { const u = g - q.d; if (u <= 0 || u > 1.1) continue; const [x, y] = arc(q, u); lump(p, x, y, q.s, q.rock, 1 - clamp((u - 0.8) / 0.3)); }
        for (const q of pebbles) { const u = g - q.d; if (u <= 0 || u > 0.9) continue; const [x, y] = arc(q, u); p.dot(Math.round(x), Math.round(y), EARTH[4], 1 - clamp((u - 0.6) / 0.3)); }
        /* while it stands: dirt trickling down its sides, bouncing off its ledges, and wisps of dust off its foot */
        if (g > RISE + 0.1) for (const q of trickle) {
          const u = ((t * 0.9 + q.ph) % 1), y = q.y0 + (-q.y0) * u * u, half = halfAt(clamp(-y / PILLAR.h));
          const x = q.side * (half + 2 + 3 * Math.abs(Math.sin(u * 9))) + shake;
          p.dot(Math.round(x), Math.round(y), EARTH[3]); p.dot(Math.round(x), Math.round(y) - 1, EARTH[4], 0.7);
        }
        for (let i = 0; i < 3; i++) { const u = ((t * 0.5 + i / 3) % 1); softOval(p, Math.round((i - 1) * 24 + u * 8), Math.round(-2 - u * 14), 5 + 4 * u, 3 + 2 * u, DUST[2], 0.25 * (1 - u)); }
        /* near its end bits break off and fall */
        if (cracks > 0) for (let i = 0; i < 6; i++) { const u = ((t * 2 + i / 6) % 1), side = i % 2 ? 1 : -1, y0 = -PILLAR.h * (0.3 + 0.1 * i); lump(p, side * (halfAt(-y0 / PILLAR.h) + 2 + 10 * u) + shake, y0 + 120 * u * u, 2.5, i % 3 === 0, cracks * (1 - u)); }
      },
    };
  },
};
/* where it stood, as the barrier ends: rocks and clods falling on arcs, the top ones furthest, bouncing; dust rolling out
   and rising */
export const PILLAR_CRUMBLE = {
  meta: { name: 'Earth pillar crumbles', size: [220, 210], origin: [110, 180], duration: 0.9, loop: false, fps: 30, options: { seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), lumps = [];
    for (let y = -PILLAR.h + 6; y < -2; y += 9) {
      const half = halfAt(-y / PILLAR.h), hgt = -y / PILLAR.h;
      for (let x = -half; x < half; x += 9) lumps.push({ x: x + R.range(0, 5), y, vx: (x + R.range(-6, 6)) * R.range(1.2, 2.6) * (0.4 + hgt), vy: -R.range(0, 60) * hgt, d: (1 - hgt) * 0.12 + R.range(0, 0.05), s: R.range(4, 9), rock: R.chance(0.35) });
    }
    const puffs = Array.from({ length: 12 }, (_, i) => ({ a: i / 12 * Math.PI * 2 + R.range(-0.2, 0.2), r: R.range(0.7, 1.2), up: R.range(10, 40) }));
    let t = 0;
    return {
      update(dt) { t += dt; },
      draw(p) {
        const k = ease.outCubic(clamp(t / 0.4)), fade = 1 - clamp((t - 0.45) / 0.45);
        for (const q of puffs) softOval(p, Math.round(Math.cos(q.a) * 50 * k * q.r), Math.round(Math.sin(q.a) * 14 * k * q.r - q.up * k - 6), 10 + 8 * k, 7 + 5 * k, DUST[q.a > 3 ? 1 : 2], 0.45 * fade);
        softOval(p, 0, -20, 34 * (0.6 + 0.4 * k), 30 * (0.6 + 0.4 * k), DUST[1], 0.3 * fade);
        for (const q of lumps) { const u = Math.max(0, t - q.d), [x, y] = arc(q, u); lump(p, x, y, q.s, q.rock, 1 - clamp((t - 0.55) / 0.35)); }
        mound(p, 1 - clamp(t / 0.9) * 0.5);
      },
    };
  },
};
