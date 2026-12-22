/* Rally, the Commander's ultimate: his war banner (Dec 22, Alin's own version of the idea, EFFECTS-WORKFLOW.md).
   1. He raises his sword and the banner drops out of the sky in a pillar of light and sticks in the ground: a hit star, the floor
   breaks open round it, rocks and dust fly, light stays in the cracks. 2. The cloth snaps open and a gust runs out to his reach, a
   true circle (the wind is the range), carrying the library's leaves. 3. Each hero it hits, nearest first, flashes with light from
   feet to head, quickly (rallied, GLASS: the stage or render.js draws the hero; lit: what sprays off the light and leaps over the
   brim). 4. As long as the buff lasts sparks are drawn into each of them: energy; the banner has a heartbeat: the lily lights up,
   the light runs down the pole and out along the cracks. 5. Near its end the light goes out of the flag and comes back, quicker and
   quicker, and the sparks stop with it; then it vaporizes from the top down along a white-hot edge, in threads of vapour and flakes
   of cloth tumbling up, and the pole burns down like a fuse. That is the end.
   The finish (Dec 23, "you said it was a rough sketch and you will improve on it"): every piece but the gust redrawn: folds in five
   flat shades, a sewn border, the lily of his tabard pixel by pixel, loose ends torn into the library's flames in blue.
   The wind carries the banner's energy to them (Dec 23: a glowing blue front, o.glow; carried()).
   What his notes settled: the banner is made of light, like his thrown sword (weapons.js GHOST) and the sparks and ashes round it
   (a cloth flag did not match them); the air is see-through areas in flat steps, as the frost breath's (thin arcs read as cuts,
   separate puffs as pebbles).
   Effect px = board px, (0, 0) the middle of his tile, the banner on his right (the match flips it when he faces right). o.R his
   reach, o.life the buff's seconds, o.over() true when a new banner takes its place. o.part: in a match it is played in pieces,
   each its own small picture: 'gust' (from SNAP on) and 'ground' under everyone, 'banner' standing among them; the sparks are
   RALLY_ENERGY, one for each hero who has the buff. No part: the whole scene, for the studio (o.foes: the other heroes).
   Disney's rules: the sword up and a shadow growing before the fall, a last white moment before it goes (anticipation); a long
   streak as it falls, the cloth snaps past its length, the heroes duck and stretch (squash and stretch); the pole shivers, the
   cloth waves, stones hop and leaves tumble on (follow-through); the fall and the flash fast, the gust slows as it dies
   (timing); stones, leaves, sparks and ashes on curves (arcs). */
import { Particles, Lights, P, Rng, sparkle, clamp, smooth, ease, noise2, tileFbm, TAU, WHITE, hex } from '../../vendor/pixelfx/core/index.js';
import { drawLeaf, drawRock, stoneShape } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { spikes, star } from '../../vendor/pixelfx/fx/impacts/_lib.js';
import { flameBlade, noiseFor } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { EARTH } from './pillar.js';

const DUSTS = ['#6a5844', '#8a765c', '#a8947a'].map(hex), DARK = hex('#14101c');
/* the light he is made of, dark to white: every piece uses these steps, flat, with hard edges */
const L = ['#06102e', '#0d2466', '#1a46b0', '#2f6ee6', '#62a8ff', '#a9d8ff', '#e6f5ff', '#ffffff'].map(hex), HOT = [...L].reverse();
const LEAF = ['#2f5a2a', '#5f9a3c', '#a4cf62', '#e2f2a8'].map(hex);
export const HERO_Y = 24, FALL = 0.24, LAND = 0.36, SNAP = 0.46, RUN = 0.85, FILL = 0.1, WARN = 1.3, GONE = 0.6;   /* s */
const LEAF_LIFE = 0.95, POLE = { x: 46, y: HERO_Y + 5, h: 160 }, TIP = 25, CLOTH = { w: 78, h: 52, cut: 26 }, CHEST = 54, LEAN = 0.17, BEAT = 1.05;
/* the lily of his tabard, its right half and middle; # light, + shade (its outline is worked out) */
const HALF = ['#', '#', '##', '##', '##+', '##+', '###+', '###+', '###+', '###+..###', '###+.#####+', '###+.######+', '##+..##++###+', '##+.###...##+', '##+.###....#+', '#+..##+....#+', '#+..##+...#+', '#+..###', '#...##+', '#..###+', '#..##+', '######+', '+++++++', '#+.##+', '#+..##+', '#+...##+', '#+....+', '#+', '+'];
const LILY = (() => {
  const w = 27, h = HALF.length + 2, m = new Uint8Array(w * h), at = (x, y) => m[y * w + x] || 0;
  HALF.forEach((r, y) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') { const v = r[i] === '#' ? 3 : 2; m[(y + 1) * w + 13 + i] = v; m[(y + 1) * w + 13 - i] = i ? 3 : v; } });
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (!at(x, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => x + a >= 0 && x + a < w && y + b >= 0 && y + b < h && at(x + a, y + b) > 1)) m[y * w + x] = 1;
  return { w, h, at: (x, y) => x < 0 || y < 0 || x >= w || y >= h ? 0 : m[y * w + x] };
})();

/* ---- the pieces' times and pictures, for game.js ---- */
export const GUST_END = RUN + LEAF_LIFE, bannerEnd = life => life + GONE + 1.15;   /* its own seconds */
/* [w, h, ox, oy]: the gust's picture: its circle, but no more than map (the same four, round the same spot) */
export const gustBox = (R, map) => { const r = Math.ceil(R) + 18, l = Math.min(map[2], r), u = Math.min(map[3], r - HERO_Y + 30); return [l + Math.min(map[0] - map[2], r), u + Math.min(map[1] - map[3], r + HERO_Y), l, u]; };
export const bannerBox = flip => [270, 520, flip ? 200 : 70, 440], crackBox = flip => [200, 90, flip ? 146 : 54, 20];

/* when the gust reaches someone d px away (null: out of his reach), and how full of light he is then */
export const hitAt = (d, R) => d > R ? null : SNAP + RUN * (1 - Math.sqrt(1 - d / R));
export function fillAt(t, hit) {
  const a = hit === null ? -1 : t - hit; if (a < 0) return null;
  const u = clamp(a / FILL), after = a - FILL - 0.05, k = after > 0 ? 1 - after / 0.22 : 1;
  return k > 0 ? { level: u < 1 ? 0.12 + 0.88 * u : 1.1, k: Math.ceil(k * 5) / 5, white: u >= 1 && after < 0, t } : null;
}
/* the light standing in him, from its wavy top down: [from, to (board px under the top), colour, strength]: flat steps like the rest
   of the light, his armour showing through the deeper ones. glassWave: how far the top is off level at x (both world px) */
export const GLASS = [[0, 3, '#ffffff', 1], [3, 9, '#e6f5ff', 0.95], [9, 20, '#a9d8ff', 0.86], [20, 44, '#62a8ff', 0.78], [44, 400, '#2f6ee6', 0.72]];
export const glassWave = (x, t) => Math.sin(x * 0.32 + t * 16) * 1.3 + Math.sin(x * 0.75 - t * 24) * 0.7;
/* the flag before it goes, left seconds from its end: 1 there, low as it flickers, quicker and quicker */
export function flickerOf(left) {
  if (left > WARN || left <= 0) return 1;
  const u = 1 - left / WARN; return left < 0.09 ? 1 : Math.sin((u * 5 + u * u * 9) * TAU) < 0.25 - 0.5 * u ? 1 : 0.3;
}
/* what a hero does (drawn only): ducks from the gust, stretches as he is full; rim: a line
   of light round him as it settles; wait: no sparks yet */
export const RALLIED = FILL + 0.38;   /* s from the hit */
export function rallied(t, hit) {
  const a = hit === null ? -1 : t - hit, f = a - FILL; if (a < 0) return { wait: true };
  const sy = f >= 0 && f < 0.3 ? 1 + 0.09 * Math.sin(clamp(f / 0.3) * Math.PI * 1.5) * (1 - f / 0.3) : a < 0.16 ? 1 - 0.07 * Math.sin(a / 0.16 * Math.PI) : 1;
  return { sy, sx: 2 - sy, fill: fillAt(t, hit), rim: f >= 0 && f < 0.36 ? 1 - f / 0.36 : 0, wait: f < 0 };
}
const FRIENDS = [{ x: -150, y: -34 }, { x: 214, y: 78 }, { x: -318, y: 104 }];
const away = f => Math.hypot(f.x, f.y - HERO_Y);
const stage = {
  hero: 'commander', heroY: HERO_Y, actors: ['priest', 'ranger', 'coldmage'],
  foeAt: (t, i, o) => rallied(t, hitAt(away(o.foes[i]), o.R)),
  heroAt: t => ({ ...rallied(t, SNAP), pose: t < 0.05 ? 0 : t < LAND - 0.05 ? 1 : t < LAND + 0.03 ? 2 : t < 1 ? 3 : null }),
};

/* a comet of the banner's light: on(i) where it was i steps ago, n steps long; a body of three shades, thinning to a point */
function comet(p, on, n, big, k, age) {
  for (const pass of big ? [0, 1] : [1]) for (let i = n; i > 0; i--) {
    const [x0, y0] = on(i), [x1, y1] = on(i - 1), u = i / n, w = (big ? 2.6 : 1.4) * (1 - u) + (pass ? 0 : 1.6 * (1 - u * u)), c = pass ? (u < 0.3 ? L[6] : u < 0.62 ? L[5] : L[4]) : L[2];
    const m = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.4)); for (let j = 0; j < m; j++) { const px = x0 + (x1 - x0) * j / m, py = y0 + (y1 - y0) * j / m; if (w < 1) p.dot(px, py, c, k); else p.circle(px, py, w / 2 + 0.2, c, k); }
  }
  const [hx, hy] = on(0); p.circle(hx, hy, big ? 1.9 : 1.1, WHITE, k); if (big) sparkle(p, hx, hy, 4 + 1.5 * Math.sin(age * 30), WHITE, L[5], 0); p.glow(hx, hy, big ? 13 : 8, L[4], 0.6 * k);
}

/* ---- the gust ---- */
/* its front: r = how far it has got, w = how deep it is behind its edge, k = its strength. Turbulent air in three flat steps,
   blown outwards in leaning tongues behind an edge that is a true, closed circle, to the pixel (he asked, Dec 22).
   Speed (the whole board pixel by pixel dropped frames): the noise is worked out once on a polar grid; only the ring it can show
   in is walked, in 2x2 blocks, inside the picture; how far and which way each block lies is worked out once ever (POLAR, one
   quarter of the circle); on an empty pixel the colour is written as it is. */
const AIR = ['#a9c4b4', '#cfe2d6', '#eef7f0'].map(hex), AIR_LIT = ['#cfe2d6', '#eef7f0', '#ffffff'].map(hex), AIR_AL = [0.15, 0.27, 0.46], AIR_AT = [0.22, 0.42, 0.66];
/* the same air with the banner's energy in it (Dec 23: "the wind gust should carry something of the energy that passes on the
   allies", then "a bit more color or glow to make it stand out"): HEAT, deep blue to nearly white, one step hotter for each step
   of the wind and each step nearer the edge. On the bare ground round it, SHINE: light in three steps, HALO px past the edge and
   SPILL of its depth inwards. (Never light on the see-through blue itself: it clips and turns mint green.) */
const HEAT = ['#1f62ff', '#2f7dff', '#4c9bff', '#8accff', '#e6f5ff'].map(hex), HEAT_AL = [0.38, 0.52, 0.64, 0.8, 0.94];
const SHINE = hex('#2f7dff'), SHINE_K = [0.13, 0.28, 0.5], SHINE_AT = [0.08, 0.36, 0.68], HALO = 16, SPILL = 0.3;
const see = (c, a) => ((((a * 255) & 255) << 24) | (c & 0xffffff)) >>> 0, SEE = AIR.map((c, i) => see(c, AIR_AL[i])), SEE_LIT = AIR_LIT.map((c, i) => see(c, AIR_AL[i]));
const POLAR = { n: 0, d: null, a: null };
function polar(R) {
  const n = Math.ceil(R / 2) + 3; if (n <= POLAR.n) return POLAR;
  POLAR.n = n; POLAR.d = new Float64Array(n * n); POLAR.a = new Float64Array(n * n);
  for (let j = 0, i = 0; j < n; j++) for (let q = 0; q < n; q++, i++) { const x = 2 * q + 1, y = 2 * j + 1; POLAR.d[i] = Math.sqrt(x * x + y * y); POLAR.a[i] = Math.atan2(y, x) / TAU; }
  return POLAR;
}
/* power: how much energy the front carries at each of AB angles; glow: how brightly it shines */
const AB = 288;
function gustFront(p, r, w, k, t, seed, power, glow) {
  if (k <= AIR_AT[0] || r < 4) return;
  const deep = 1 - AIR_AT[0] / k, RS = 9, RB = Math.ceil(w * deep / RS) + 2, N = new Float32Array(RB * AB), r2 = r * r, in0 = Math.max(0, r - w * deep), in2 = in0 * in0, LEAN_A = w * AB / (TAU * r) * 0.7;
  for (let i = 0; i < RB; i++) for (let j = 0; j < AB; j++) N[i * AB + j] = tileFbm(i * RS * 0.011 + t * 2.2, j / AB * 72, 0, 72, seed, 2);
  const C = p.C, LT = p.L, shine = SHINE_K.map(q => [(SHINE & 255) * q * glow, (SHINE >> 8 & 255) * q * glow, (SHINE >> 16 & 255) * q * glow]), hot = HEAT.map((c, i) => see(c, Math.min(0.95, HEAT_AL[i] * (0.7 + 0.3 * glow)))), rOut = r + (glow > 0 ? HALO : 2);
  const add = (at, s) => { if (C[at] || s < 0) return; const o = LT[at], c = shine[s]; LT[at] = (255 << 24 | Math.min(255, (o >> 16 & 255) + c[2]) << 16 | Math.min(255, (o >> 8 & 255) + c[1]) << 8 | Math.min(255, (o & 255) + c[0])) >>> 0; };
  const M = polar(rOut + 4), X0 = p.cellX(0, 0) - p.ox, Y0 = p.cellY(0, HERO_Y) - p.oy, FW = p.w, FH = p.h;   /* (0, HERO_Y) in the picture */
  const yEnd = Math.min(rOut, FH - Y0), xLow = Math.floor(-X0 / 2) * 2, xHigh = FW - X0;
  for (let y = Math.max(Math.floor(-rOut / 2) * 2, Math.floor(-Y0 / 2) * 2); y <= yEnd; y += 2) {
    const cy = y + 1, out = rOut * rOut - cy * cy; if (out <= 0) continue;
    const X = Math.sqrt(out), I = in2 > cy * cy ? Math.sqrt(in2 - cy * cy) : 0, row = (Math.abs(cy) >> 1) * M.n;
    for (let side = I ? 0 : 1; side < 2; side++) {
      const a = side ? (I || -X) : -X, b = Math.min(side ? X : -I, xHigh);
      for (let x = Math.max(Math.floor(a / 2) * 2, xLow); x <= b; x += 2) {
        const cx = x + 1, at = row + (Math.abs(cx) >> 1), d = M.d[at], u = Math.max(0, (r - d) / w); if (d > rOut || u >= deep) continue;
        const q = M.a[at], turn = cy > 0 ? (cx > 0 ? 0.5 + q : 1 - q) : cx > 0 ? 0.5 - q : q;
        const af = turn * AB + u * LEAN_A, j = Math.floor(af), fa = af - j, i = Math.min(RB - 1, u * w / RS | 0) * AB, n = N[i + j % AB] * (1 - fa) + N[i + (j + 1) % AB] * fa;
        const g = glow > 0 ? (d > r ? 1 - (d - r) / HALO : 1 - u / SPILL) * k * Math.max(0, power[j % AB]) : 0, gs = g > SHINE_AT[2] ? 2 : g > SHINE_AT[1] ? 1 : g > SHINE_AT[0] ? 0 : -1;
        const v = Math.max(clamp(0.36 + n * 2.1 + 0.26 * (1 - u)) * (1 - u), 0.5 - u * 3) * k, wind = v >= AIR_AT[0] && d <= r + 2; if (!wind && gs < 0) continue;   /* the second part closes the edge all the way round */
        const s = v > AIR_AT[2] ? 2 : v > AIR_AT[1] ? 1 : 0, lit = v - AIR_AT[s] < 0.04, e = power[j % AB] - u * 3.1 + n * 2.6 > 0.34, h = Math.min(4, s + (glow > 0 ? Math.max(0, gs) : 0) + (lit ? 1 : 0)), c = e ? hot[h] : lit ? SEE_LIT[s] : SEE[s], rim = d > r - 2;
        for (let m = 0; m < 4; m++) {
          const px = x + (m & 1), py = y + (m >> 1), sx = X0 + px, sy = Y0 + py; if (sx < 0 || sy < 0 || sx >= FW || sy >= FH) continue;
          if (!wind || (rim && (px + 0.5) * (px + 0.5) + (py + 0.5) * (py + 0.5) > r2)) { add(sy * FW + sx, gs); continue; }
          if (C[sy * FW + sx]) p.blendPx(sx + p.ox, sy + p.oy, e ? HEAT[h] : lit ? AIR_LIT[s] : AIR[s], e ? HEAT_AL[h] : AIR_AL[s]); else C[sy * FW + sx] = c;
        }
      }
    }
  }
}
/* how much of the banner's energy the front still carries, at each of AB angles, once it is r out: behind an ally it has passed
   (to: their feet) it is plain air again, he has taken it */
function carried(reach, to) {
  const power = new Float32Array(AB), allies = to.map(f => ({ d: Math.hypot(f.x, f.y - HERO_Y), a: Math.atan2(f.y - HERO_Y, f.x) })).filter(f => f.d > 20 && f.d <= reach);
  return r => {
    power.fill(1);
    for (const f of allies) if (r > f.d) { const half = Math.atan(30 / f.d), gone = Math.min(1, (r - f.d) / 26); for (let i = 0; i < AB; i++) { const turn = (i / AB) * TAU - Math.PI, off = Math.abs(Math.atan2(Math.sin(turn - f.a), Math.cos(turn - f.a))) / half; if (off < 1.4) power[i] -= gone * 1.6 * (1 - smooth(0.7, 1.4, off)); } }
    return power;
  };
}
function gust(R, reach, seed, o) {
  const power = carried(reach, o.to || o.foes || []), glow = o.glow ?? 1;
  const leaves = Array.from({ length: Math.round(44 * Math.min(2, reach / 440)) }, () => ({ a: R.range(0, TAU), from: R.range(0.04, 0.55), run: R.range(0.3, 0.6), turn: R.range(-0.35, 0.35), hop: R.range(10, 34), s: R.range(7, 11), spin: R.range(-9, 9), flip: R.range(5, 11), ph: R.range(0, TAU) }));
  return { draw(p, age) {   /* age: s since the cloth snapped open */
    const q = clamp(age / RUN), r = reach * ease.outQuad(q);
    if (age > 0 && age < RUN + 0.35) gustFront(p, r, 50 + 110 * q, Math.min(1, age / 0.08) * (1 - smooth(RUN * 0.6, RUN + 0.35, age)), age, seed, power(r), glow);
    for (const l of leaves) {   /* picked up as the front reaches them, carried on, set down */
      const a = age - RUN * (1 - Math.sqrt(1 - l.from)); if (a < 0 || a > LEAF_LIFE) continue;
      const u = a / LEAF_LIFE, d = reach * (l.from + l.run * ease.outCubic(u) * (1 - l.from)), g = l.a + l.turn * u, lift = l.hop * Math.sin(Math.min(1, u * 1.25) * Math.PI);
      drawLeaf(p, Math.cos(g) * d, HERO_Y + Math.sin(g) * d - Math.max(0, lift), l.s, l.s * 0.42, l.ph + l.spin * a, a * l.flip, LEAF, Math.min(1, u * 9) * (1 - smooth(0.75, 1, u)));
    }
  } };
}

/* ---- the sparks drawn into a hero who has the buff ---- */
/* comets on a curve, big and small, quicker the nearer they are; each lands somewhere on his body with a glint */
function energy(R, x, y) {   /* (x, y): his feet */
  const list = [], hits = [], lights = new Lights(), cy = y - CHEST; let next = 0;
  return {
    update(dt, on) {
      if (on && (next -= dt) <= 0) { next = R.range(0.05, 0.1); list.push({ a: R.range(0, TAU), r: R.range(56, 84), spin: R.sign() * R.range(0.9, 1.7), age: 0, life: R.range(0.62, 0.9), big: R.chance(0.34), dx: R.range(-11, 11), dy: R.range(-24, 20) }); }
      for (let i = list.length - 1; i >= 0; i--) { const e = list[i]; if ((e.age += dt) >= e.life) { hits.push({ x: x + e.dx, y: cy + e.dy, age: 0, big: e.big }); lights.add(x + e.dx, cy + e.dy, e.big ? 26 : 16, L[4], e.big ? 0.75 : 0.5, 0.16); list.splice(i, 1); } }
      for (let i = hits.length - 1; i >= 0; i--) if ((hits[i].age += dt) > 0.16) hits.splice(i, 1);
      lights.update(dt);
    },
    draw(p) {
      for (const e of list) {
        const on = i => { const u = ease.inQuad(clamp(e.age / e.life - i * 0.012)), r = e.r * (1 - u), a = e.a + e.spin * u; return [x + e.dx * u + Math.cos(a) * r, cy + e.dy * u + Math.sin(a) * r]; };
        comet(p, on, e.big ? 17 : 10, e.big, Math.min(1, e.age / 0.1), e.age);
      }
      for (const h of hits) sparkle(p, h.x, h.y, (h.big ? 9 : 5) * (1 - h.age / 0.16), WHITE, L[5], 0.4);
      lights.draw(p);
    },
  };
}
/* the moment a hero is full: light sprays off its rising top, and when it reaches his head it leaps out over the brim.
   (0, 0) his feet; its clock starts as the gust hits him */
function lit(R, x, y, tall = 122) {
  const ps = new Particles({ rng: R, sparks: [WHITE, L[6], L[5], L[4]] }), lights = new Lights(); let t = 0, full = false;
  return {
    update(dt) {
      if (t < FILL) for (let i = 0; i < 2; i++) { const u = (t + dt * R.next()) / FILL, side = R.sign(), v = R.range(50, 130); ps.spawn(R.chance(0.35) ? P.STAR : P.MOTE, x + side * R.range(10, 26), y - tall * (0.15 + 0.85 * u), side * v * 0.7, -v, R.range(0.2, 0.42), R.pick([WHITE, L[6], L[5]]), R.range(1, 2.2)); }
      t += dt;
      if (!full && t >= FILL) {
        full = true; lights.add(x, y - tall * 0.55, 74, L[4], 0.9, 0.22);
        for (let i = 0; i < 22; i++) { const u = R.range(-1, 1); ps.spawn(P.MOTE, x + u * 26, y - R.range(14, tall), u * R.range(10, 50), -R.range(150, 340), R.range(0.2, 0.45), R.pick([WHITE, L[6], L[5], L[4]]), R.range(1.2, 2.4), R.range(0, 0.06)); }
        for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + R.range(-1.1, 1.1), v = R.range(60, 130); ps.spawn(P.STAR, x + Math.cos(a) * 18, y - tall * 0.75 + Math.sin(a) * 24, Math.cos(a) * v, Math.sin(a) * v, R.range(0.3, 0.55), WHITE, R.range(2, 4.2)); }
      }
      ps.update(dt); lights.update(dt);
    },
    drawBack(p) { if (t > 0 && t < 0.4) p.glow(x, y, 40, L[4], 0.6 * (1 - t / 0.4)); },
    draw(p) {
      if (t <= 0) return; const f = (t - FILL) / 0.16;
      ps.draw(p, 'back'); ps.draw(p, 'front'); lights.draw(p);
      if (f > 0 && f < 1) sparkle(p, x, y - tall * 0.6, 34 * (1 - f) ** 1.4, WHITE, L[5], 0.8);
    },
  };
}
const flowing = left => left > 0.1 && flickerOf(left) === 1;
/* on one hero, as long as he has the buff (render.js buffMarks): (0, 0) his feet; aim.left: the buff's seconds left */
export const RALLY_ENERGY = {
  meta: { name: 'Rally: energy drawn in', size: [212, 236], origin: [106, 170], duration: 6, loop: true, fps: 30, options: { seed: 1 } },
  create(o) { const aim = o.aim || {}, e = energy(new Rng(o.seed || 1), 0, 0); return { update(dt) { e.update(dt, aim.left === undefined || flowing(aim.left)); }, draw(p) { e.draw(p); } }; },
};

export const RALLY_LIT = {
  meta: { name: 'Rally: full of light', size: [170, 240], origin: [85, 210], duration: 0.85, loop: false, fps: 30, options: { seed: 1 } },
  create(o) { return lit(new Rng(o.seed || 1), 0, 0); },
};

/* ---- the whole of it ---- */
function create(o) {
  const R = new Rng(o.seed || 1), part = o.part, all = !part, reach = o.R || 440, G = all || part === 'ground', F = all || part === 'banner', H = POLE.h + TIP;
  let END = o.life || 5, t = part === 'gust' ? SNAP : 0, landed = false, snapped = false, gone = false;
  const wind = all || part === 'gust' ? gust(R, reach, o.seed || 1, o) : null;
  const flows = all ? [{ x: 0, y: HERO_Y }, ...(o.foes || [])].map((f, i) => ({ hit: i ? hitAt(away(f), reach) : SNAP, e: energy(R, f.x, f.y), lit: lit(R, f.x, f.y) })).filter(f => f.hit !== null) : [];
  const S = new Rng((o.seed || 1) * 7 + 3);   /* the pieces of floor: the same in every part */
  const cracks = Array.from({ length: 8 }, (_, i) => { const a0 = i / 8 * TAU + S.range(-0.25, 0.25), len = S.range(20, 46), way = []; let x = 0, y = 0, a = a0; for (let d = 0; d < len; d += 4) { way.push([x, y, d / len]); a = a0 + S.range(-0.75, 0.75); x += Math.cos(a) * 4; y += Math.sin(a) * 3.2; } return way; });
  const slabs = [[-0.3, 13, 4.6], [-1.1, 10, 3.6], [-2.2, 11, 4.2], [-2.9, 15, 3.4], [0.45, 15, 3.8], [1.35, 9, 4.4], [2.3, 12, 5], [3, 19, 2.6], [0.05, 21, 2.4]].map(([a, d, z]) => ({ x: Math.cos(a) * d, y: Math.sin(a) * d * 0.7, s: z, a: S.range(-0.5, 0.5), pts: stoneShape(S), at: S.range(0, 0.04) }));   /* broken floor */
  const rocks = [], flakes = [], ps = new Particles({ rng: R, sparks: [WHITE, L[6], L[5], L[4]] }), dust = new Particles({ rng: R, sparks: [WHITE, L[6], L[5], L[4]] }), lights = new Lights();
  const burst = spikes(S, 11, -Math.PI / 2, { len: [15, 25], w: [2, 3.2], fwd: 0.9, back: 0, jag: 0.6 }), N0 = noiseFor(0), N = (rate, seed, off = 0) => N0(t, rate, seed, off);

  /* the banner's own shape: u across, v up the pole, in the picture */
  const pose = () => {
    if (t < LAND) return { tilt: LEAN, up: 520 * (1 - ease.inQuad(clamp((t - FALL) / (LAND - FALL)))) };
    const a = t - LAND; return { tilt: a < 0.5 ? LEAN * Math.cos(a * 44) * Math.exp(-a * 9) : 0, up: a < 0.16 ? -7 * Math.sin(a / 0.16 * Math.PI) : 0 };
  };
  const at = (q, u, v) => { const c = Math.cos(q.tilt), s = Math.sin(q.tilt); return [POLE.x + u * c + (v + q.up) * s, POLE.y + u * s - (v + q.up) * c]; };
  const phase = u => u * 0.12 - t * 7.5;
  const topOf = (u, w) => { const f = u / Math.max(1, w); return POLE.h - 11 - Math.round(Math.sin(phase(u)) * 5 * f + 3 * f); };   /* the cloth's upper edge: whole pixels, so its columns stay crisp */
  const order = v => 0.9 * Math.pow(clamp(1 - v / H), 0.6), lineAt = q => H * (1 - Math.pow(clamp(q / 0.9), 1 / 0.6));   /* how high the burning line is; the top goes first */
  const beat = () => t < SNAP + 0.5 || t > END - WARN ? -1 : ((t - SNAP - 0.5) % BEAT) / BEAT;   /* its heartbeat: the lily lights up, the light runs down the pole and out along the cracks */

  function ground(p) {
    if (t > 0.05 && t < LAND) { const u = clamp((t - 0.05) / (LAND - 0.05)); p.ellipse(POLE.x, POLE.y, 5 + 19 * u, 2 + 8 * u, DARK, 0.3 + 0.4 * u); p.glow(POLE.x, POLE.y, 14 + 26 * u, L[4], 0.7 * u); }   /* its shadow, growing as it comes */
    if (t < LAND || t > END + GONE + 0.55) return;
    const a = t - LAND, fade = 1 - smooth(END + GONE - 0.1, END + GONE + 0.5, t), run = ease.outCubic(clamp(a / 0.09)), heat = 1 - smooth(0.18, 0.95, a), b = beat(), wave = b > 0.36 && b < 0.8 ? (b - 0.36) / 0.3 : -1;
    const last = t > END + GONE * 0.84 ? 1 - smooth(END + GONE * 0.9, END + GONE + 0.3, t) : 0;
    if (t < END + GONE) p.glow(POLE.x, POLE.y, 36, L[3], (0.3 + 0.5 * heat) * (t < END ? flickerOf(END - t) : 1));   /* the banner's light on the floor */
    if (last) p.glow(POLE.x, POLE.y, 40, L[4], 0.7 * last);
    for (const pass of [0, 1]) for (const way of cracks) for (let i = 1; i < way.length; i++) {   /* wide open where it struck, thinning out; white-hot, cooling from the ends */
      const [x, y, f] = way[i], [x0, y0] = way[i - 1]; if (f > run) break;
      const hot = Math.max(heat - f * 0.45 * (1 - heat), last * (1 - f), wave >= 0 ? 0.62 * (1 - Math.abs(wave - f) / 0.3) : 0, t < END + GONE && f < 0.62 ? 0.2 : 0), w = Math.max(1, 4 * (1 - f) * (0.4 + 0.6 * fade));
      const c = hot > 0.7 ? WHITE : hot > 0.5 ? L[5] : hot > 0.3 ? L[4] : hot > 0.22 ? L[3] : hot > 0.12 ? L[2] : EARTH[1];
      for (let v = -w / 2 - (pass ? 0 : 1); v <= w / 2 + (pass ? -0.4 : 1); v++) p.line(POLE.x + x0 + v, POLE.y + y0 + v * 0.5, POLE.x + x + v, POLE.y + y + v * 0.5, pass ? c : hot > 0.12 ? L[0] : EARTH[0], pass || w > 1.5 ? fade : 0);
    }
    if (a < 0.05) p.circle(POLE.x, POLE.y, 28 - 200 * a, WHITE);   /* the blow, flat on the floor */
  }
  function drawSlabs(p, front) {   /* the floor shoved up round its foot */
    const a = t - LAND; if (a < 0) return;
    const sink = smooth(END + GONE - 0.05, END + GONE + 0.35, t);
    for (const s of slabs) if (s.y > 0 === front) { const g = ease.outBack(clamp((a - s.at) / 0.1), 2.4) * (1 - sink); if (g > 0.15) drawRock(p, POLE.x + s.x, POLE.y + s.y - s.s * 0.35 + sink * 3, s.s * g, s.a * g, s.pts, EARTH, 1, a - s.at < 0.05); }
  }

  /* the cloth: a colour for the pixel u from the pole and d under the upper edge, or 0. Folds slant down from the pole's corner */
  function clothAt(u, d, w, open, on, burn, v) {
    const f = u / w, h = CLOTH.h - 3 * f, m = Math.abs(2 * d / h - 1), end = w - CLOTH.cut * open * (1 - m) + noise2(d * 0.33, t * 6, 5) * 3 * open - 1.5;
    if (d < 0 || d > h || u > end) return 0;
    const l = burn ? order(v) + 0.038 * noise2(u * 0.13 + 7, t * 7, 9) + 0.022 * noise2(u * 0.42, t * 11, 4) - burn : 1; if (l <= 0) return 0;
    if (burn && l < 0.032) return l < 0.01 ? WHITE : l < 0.02 ? L[6] : L[5];   /* the burning line */
    const rim = Math.min(d, h - d, (end - u) * 0.72), z = LILY.at(Math.round(u) - 14, Math.round(d - 9.5)), low = on < 1;
    if (rim < 1.2) return low ? L[3] : WHITE;
    if (open > 0.6 && z) return low ? (z > 1 ? L[4] : L[1]) : z === 3 ? WHITE : z === 2 ? L[5] : L[0];
    if (rim < 2.4) return low ? L[2] : L[4];
    if (rim > 5 && rim < 6.1) return low ? L[3] : L[5];   /* a border sewn in */
    const s = Math.cos(phase(u) + d * 0.05) * (0.45 + 0.55 * f) + 0.22 * Math.sin(u * 0.05 - t * 3 + d * 0.09);
    if (low) return s > 0.4 ? L[2] : L[1];   /* flickering: the light has gone out of it */
    return s > 0.72 ? L[5] : s > 0.42 ? L[4] : s > -0.05 ? L[3] : s > -0.55 ? L[2] : L[1];
  }
  function banner(p) {
    if (t < FALL || t > END + GONE + 0.4) return;
    const q = pose(), cs = Math.cos(q.tilt), sn = Math.sin(q.tilt), a = t - LAND, burn = t > END ? (t - END) / GONE : 0, on = burn ? 1 : flickerOf(END - t), low = on < 1, white = (a >= 0 && a < 0.05) || (t > END - 0.09 && !burn), k = low ? 0.55 : 1;
    const wide = t >= SNAP, open = clamp((t - SNAP) / 0.2), w = wide ? 9 + (CLOTH.w - 9) * ease.outBack(open, 2.2) : 9, flash = wide && t < SNAP + 0.05, b = beat();
    const visit = (u0, v0, u1, v1, fn) => {   /* every pixel of a box of the banner's own, once: crisp at any lean */
      const c = [at(q, u0, v0), at(q, u1, v0), at(q, u0, v1), at(q, u1, v1)], X = c.map(e => e[0]), Y = c.map(e => e[1]);
      p.each(Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y), (x, y, sx, sy) => { const dx = x - POLE.x, dy = y - POLE.y, u = dx * cs + dy * sn, v = dx * sn - dy * cs - q.up; if (u >= u0 && u <= u1 && v >= v0 && v <= v1) fn(u, v, sx, sy); });
    };
    /* the pillar of light it falls on, closing after it */
    if (a < 0.16) { const pw = a < 0 ? 7 : 11 * (1 - a / 0.16); visit(-pw, 0, pw, 460, (u, v, sx, sy) => { const d = Math.abs(u) / pw + (a < 0 ? v / 460 * 0.9 : 0); if (d < 1) p.blendPx(sx, sy, d < 0.35 ? WHITE : d < 0.68 ? L[6] : L[4], d < 0.35 ? 0.95 : d < 0.68 ? 0.8 : 0.5); }); p.glowLine(...at(q, 0, 0), ...at(q, 0, 400), 20, L[4], 0.6 * (a < 0 ? 1 : 1 - a / 0.16)); }
    drawSlabs(p, false);
    if (!burn) p.glowLine(...at(q, 0, 4), ...at(q, 0, POLE.h), 9, L[3], 0.4 * k);
    /* the two ribbons under the spearhead: straight up as it falls, then out on the wind */
    const blow = a < 0 ? 0 : ease.outBack(clamp(a / 0.22), 1.6);
    if (!burn && !low) for (const [i, len] of [[0, 34], [1, 24]]) { let x = 1, v = POLE.h + 2; for (let e = 0; e < len; e++) { const g = (Math.PI / 2) * (1 - blow) + (Math.sin(e * 0.24 - t * 10 + i * 1.9) * 0.75 - 0.12 - i * 0.2) * blow; x += Math.cos(g); v += Math.sin(g); const [px, py] = at(q, x, v), th = e < len * 0.7 ? 1 : 0; p.dot(px, py + 1 + th, L[1]); p.dot(px, py - 1, L[1]); p.dot(px, py, white ? WHITE : e % 9 < 5 ? L[6] : L[5]); if (th) p.dot(px, py + 1, white ? WHITE : L[3]); } }
    /* its loose ends, torn into light by the wind: the library's flames, blue */
    if (wide && !low && !burn) for (const [i, dd, l0] of [[0, 4, 19], [1, 12, 12], [2, CLOTH.h - 15, 12], [3, CLOTH.h - 7, 21]]) { const u = w - 5 - (i % 3 ? CLOTH.cut * 0.42 : 0), y0 = topOf(u, w) - dd; flameBlade(p, ...at(q, u, y0), 0.97, (i < 2 ? -0.16 : 0.1) + 0.2 * Math.sin(t * 5 + i * 2), l0 * open * (0.8 + 0.35 * N(5, i)), 4.6, 5 * N(3, i + 4), N, i * 3, HOT); }
    /* what is burning away goes up in threads of vapour, curling as they rise */
    const vb = burn ? lineAt(burn) : 0;
    if (burn) for (let i = 0; i < 9; i++) {
      const u = 4 + i * 8.6 + 5 * N(3, i + 60), top = topOf(u, w), y0 = Math.min(top, vb), len = 20 + 22 * N(6, i); if (len < 6 || y0 < top - CLOTH.h + 2 || y0 > top + 3) continue;
      for (let e = 0; e < len; e++) { const f = e / len, x = u + Math.sin(e * 0.21 - t * 13 + i * 2.1) * e * 0.2 + f * f * 9, [px, py] = at(q, x, y0 - 3 + e), c = f < 0.2 ? L[6] : f < 0.45 ? L[5] : f < 0.75 ? L[4] : L[3]; p.blend(px, py, c, 1 - f * 0.6); if (f < 0.55) p.blend(px + 1, py, f < 0.25 ? L[5] : L[3], 0.8); }
    }
    /* the pole: a dark edge, a lit side, a white core, bands round it; light runs down it with every beat */
    const drop = b >= 0.08 && b < 0.42 ? POLE.h * (1 - (b - 0.08) / 0.32) : -99;
    visit(-3.5, Math.max(-6, -q.up), 4.5, POLE.h, (u0, v, sx, sy) => {
      if (burn && order(v) < burn) return;
      const u = Math.floor(u0 + 0.5), band = Math.min(Math.abs(v - 34), Math.abs(v - 84), Math.abs(v - 104 + CLOTH.h * 0), Math.abs(v - POLE.h + 6)), wd = band < 2.6 ? 3 : 2; if (Math.abs(u) > wd) return;
      const near = Math.abs(v - drop) < 9, hot = burn && order(v) - burn < 0.05, c = white || hot ? WHITE : Math.abs(u) === wd ? L[1] : band < 2.6 ? (u < 0 ? L[6] : u < 1 ? L[5] : L[3]) : near ? WHITE : u < 0 ? L[5] : u < 1 ? WHITE : L[3];
      p.blendPx(sx, sy, low && Math.abs(u) !== wd ? L[3] : c, low ? 0.6 : 1);
    });
    if (drop > 0) p.glow(...at(q, 0, drop), 15, L[5], 0.7);
    /* the spearhead: a leaf blade with a ridge, on a crossguard like his sword's */
    visit(-10, POLE.h, 11, H, (u0, v0, sx, sy) => {
      if (burn && order(v0) < burn) return;
      const u = Math.floor(u0 + 0.5), v = v0 - POLE.h, m = Math.abs(u), wd = v < 5 ? (m > 5 ? (v > 1.4 && m < 9 ? 9 : 0) : 9) : 5.6 * Math.sin(Math.PI * Math.pow(clamp((v - 4) / (TIP - 4)), 0.72)); if (m > wd) return;
      const edge = v < 5 ? v < 1 || v > 4 || m > 7 : m > wd - 1.1, c = white ? WHITE : v < 5 ? (edge ? L[1] : m > 5 ? L[5] : v > 2.6 ? WHITE : L[5]) : edge ? L[2] : u < 0 ? WHITE : u < 1 ? L[5] : L[4];
      p.blendPx(sx, sy, low && !edge ? L[3] : c, low ? 0.6 : 1);
    });
    if (!burn) { p.glow(...at(q, 0.5, POLE.h + 13), 16, L[3], 0.4 * k); if (!low && Math.sin(t * 3.1) > 0.93) sparkle(p, ...at(q, -2, POLE.h + 14), 7, WHITE, L[5], 0.5); }
    /* the cloth, over the pole's side: two loops hold it */
    visit(2, POLE.h - 11 - CLOTH.h - 10, w + 14, POLE.h, (u0, v, sx, sy) => {
      const u = u0 - 3; if (u < 0) { const d = topOf(0, w) - v; if ((d > 3 && d < 7) || (d > CLOTH.h - 8 && d < CLOTH.h - 4)) if (!burn || order(v) > burn) p.blendPx(sx, sy, L[6], k); return; }
      const c = wide ? clothAt(u, topOf(u, w) - v, w, open, on, burn, v) : u < 7 && topOf(0, 1) - v > 0 && topOf(0, 1) - v < CLOTH.h ? (u < 1 || u > 6 ? WHITE : L[2 + (Math.floor((u + v) / 3) & 1) * 2]) : 0;
      if (c) p.blendPx(sx, sy, white || flash ? WHITE : c, low ? (c === L[1] || c === L[2] ? 0.34 : 0.7) : c === L[1] || c === L[2] ? 0.93 : 1);
    });
    if (wide && !burn) { const [gx, gy] = at(q, 31, topOf(30, w) - CLOTH.h / 2), up = b >= 0 && b < 0.3 ? Math.sin(b / 0.3 * Math.PI) : 0; p.glow(gx, gy, 58, L[3], (0.28 + 0.12 * up) * k); p.glow(gx, gy, 24, L[5], (0.22 + 0.5 * up) * k); }
    if (burn && vb > 0 && vb < POLE.h - CLOTH.h - 6) { const [x, y] = at(q, 0.5, vb); sparkle(p, x, y, 9 + 3 * Math.sin(t * 60), WHITE, L[5], 0.9); p.glow(x, y, 20, L[5], 0.8); }   /* a fuse, burning down to the ground */
    drawSlabs(p, true);
    if (a >= 0 && a < 0.15) { const u = a / 0.15; star(p, POLE.x, POLE.y - 3, burst, 0.6 + 0.9 * ease.outCubic(u), 1.25 * (1 - u) + 0.08, [L[4], L[6], WHITE, WHITE], 1, 5 * (1 - u)); }   /* the hit star of the library's impacts */
  }

  return {
    update(dt) {
      t += dt;
      if (o.over && t < END && o.over()) END = Math.max(t, SNAP + 0.3);   /* a new banner is coming: this one goes now */
      if (F) {
        if (t < FALL) for (let i = 0; i < 2; i++) { const a = R.range(0, TAU), d = R.range(50, 110); dust.spawn(P.MOTE, POLE.x + Math.cos(a) * d, POLE.y + Math.sin(a) * d * 0.6, -Math.cos(a) * d * 3.6, -Math.sin(a) * d * 2.2, 0.24, L[5], 1.2); }
        if (!landed && t >= LAND) {
          landed = true; lights.add(POLE.x, POLE.y, 96, L[4], 1, 0.3);
          for (let i = 0; i < 13; i++) { const a = R.range(0, TAU), v = R.range(28, 84); rocks.push({ x: Math.cos(a) * 8, y: Math.sin(a) * 6, h: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.7, vh: R.range(130, 270), a, va: R.range(-13, 13), s: i < 4 ? R.range(3.6, 5) : R.range(1.6, 3), pts: stoneShape(R), rest: 0 }); }
          for (let i = 0; i < 18; i++) { const a = R.range(0, TAU), v = R.range(60, 150); ps.spawn(P.DUST, POLE.x, POLE.y, Math.cos(a) * v, Math.sin(a) * v * 0.8 - 6, R.range(0.35, 0.8), R.pick(DUSTS), R.range(3, 6)); }
          for (let i = 0; i < 22; i++) { const a = -Math.PI / 2 + R.range(-1.25, 1.25), v = R.range(110, 300); dust.spawn(i % 3 ? P.SPARK : P.GRIT, POLE.x, POLE.y - 2, Math.cos(a) * v, Math.sin(a) * v, i % 3 ? R.range(0.2, 0.45) : R.range(0.4, 0.7), i % 3 ? WHITE : EARTH[5], 2); }
        }
        if (!snapped && t >= SNAP) { snapped = true; lights.add(POLE.x + 34, POLE.y - POLE.h + 34, 96, L[5], 0.9, 0.2); for (let i = 0; i < 12; i++) ps.spawn(P.MOTE, POLE.x + R.range(40, 78), POLE.y - POLE.h + R.range(12, 60), R.range(120, 320), R.range(-60, 60), R.range(0.12, 0.3), R.pick([WHITE, L[6], L[5]]), R.range(1.2, 2.2), 0.05); }   /* the crack of the cloth */
        if (t > SNAP + 0.2 && t < END - 0.05 && flickerOf(END - t) === 1 && R.chance(dt * 20)) { const u = CLOTH.w * R.range(0.75, 1.1); ps.spawn(R.chance(0.35) ? P.STAR : P.MOTE, POLE.x + u, POLE.y - topOf(u, CLOTH.w) + R.range(2, CLOTH.h - 2), R.range(24, 60), -R.range(4, 30), R.range(0.35, 0.8), R.pick([L[5], L[6], WHITE]), R.range(1, 2)); }   /* light coming off its loose ends */
        if (!gone && t >= END) {   /* it vaporizes: flakes of the cloth peel off along the line and tumble up, turning to light */
          gone = true; lights.add(POLE.x + 34, POLE.y - POLE.h + 34, 100, L[5], 1, 0.3);
          for (let i = 0; i < 58; i++) { const u = R.range(2, CLOTH.w - 4), d = R.range(0, CLOTH.h); flakes.push({ x: POLE.x + 3 + u, y: POLE.y - topOf(u, CLOTH.w) + d, wait: GONE * order(topOf(u, CLOTH.w) - d) + R.range(-0.02, 0.05), age: 0, life: R.range(0.5, 1.05), up: R.range(50, 130), sway: R.range(6, 20), ph: R.range(0, TAU), spin: R.range(6, 13), s: R.chance(0.25) ? R.range(2.6, 3.8) : R.range(1.2, 2.4) }); }
          for (let i = 0; i < 110; i++) { const u = R.range(0, CLOTH.w), d = R.range(0, CLOTH.h); ps.spawn(R.chance(0.7) ? P.EMBER : P.STAR, POLE.x + u, POLE.y - topOf(u, CLOTH.w) + d, R.range(-14, 26), -R.range(60, 190), R.range(0.4, 1), R.pick([L[4], L[5], WHITE]), R.range(1, 2.6), GONE * order(topOf(u, CLOTH.w) - d) + R.range(0, 0.06)); }
        }
        if (t > END && t < END + GONE * 0.9) { const vb = lineAt((t - END) / GONE); if (vb < POLE.h - CLOTH.h) for (let i = 0; i < 2; i++) { const a = -Math.PI / 2 + R.range(-1.3, 1.3), v = R.range(60, 190); dust.spawn(R.chance(0.5) ? P.SPARK : P.MOTE, POLE.x, POLE.y - vb, Math.cos(a) * v, Math.sin(a) * v, R.range(0.2, 0.45), R.pick([WHITE, L[5]]), 1.2); } }
        for (const f of flakes) if (f.wait > 0) f.wait -= dt; else f.age += dt;
        for (const r of rocks) { if (r.rest) { r.rest += dt; continue; } r.x += r.vx * dt; r.y += r.vy * dt; r.vh -= 760 * dt; r.h += r.vh * dt; r.a += r.va * dt; if (r.h < 0) { r.h = 0; if (r.vh < -90) { r.vh *= -0.35; r.vx *= 0.5; r.vy *= 0.5; r.va *= 0.5; } else r.rest = dt; } }
        ps.update(dt); dust.update(dt); lights.update(dt);
      }
      for (const f of flows) { f.e.update(dt, t > f.hit + FILL && flowing(END - t)); if (t > f.hit) f.lit.update(dt); }
    },
    drawBack(p) {
      if (wind && t >= SNAP) wind.draw(p, t - SNAP);
      if (G) ground(p);
      for (const f of flows) f.lit.drawBack(p);
    },
    draw(p) {
      if (F) {
        ps.draw(p, 'back'); banner(p);
        for (const r of rocks) if (r.rest < 0.5) drawRock(p, POLE.x + r.x, POLE.y + r.y - r.h - r.s * 0.4, r.s, r.a, r.pts, EARTH, 1 - smooth(0.2, 0.5, r.rest));
        for (const f of flakes) if (f.wait <= 0 && f.age < f.life) {
          const u = f.age / f.life, x = f.x + Math.sin(f.age * 5 + f.ph) * f.sway * u + 10 * u, y = f.y - f.up * f.age * (0.5 + 0.5 * u), z = f.s * (1 - u * u), th = Math.abs(Math.cos(f.age * f.spin + f.ph)) * z * 0.55 + 0.3, g = f.ph + f.age * 3, c = Math.cos(g), s = Math.sin(g), col = u < 0.12 ? WHITE : u < 0.35 ? L[5] : u < 0.65 ? L[4] : L[3];
          for (let i = -z; i <= z; i += 0.7) for (let j = -th; j <= th; j += 0.7) p.dot(x + i * c - j * s, y + i * s + j * c, i < 1 - z ? WHITE : col);
          p.glow(x, y, z + 4, L[4], 0.35 * (1 - u));
        }
        dust.draw(p, 'back'); dust.draw(p, 'front'); ps.draw(p, 'front'); lights.draw(p);
      }
      for (const f of flows) { f.e.draw(p); f.lit.draw(p); }
    },
  };
}
/* the whole scene, for the studio; and one piece of it, for a match (its life can be longer: game.js says when it ends) */
export const RALLY_BANNER = { meta: { name: 'Rally: the war banner', size: [900, 910], origin: [450, 440], duration: bannerEnd(5) - 0.4, loop: false, fps: 30, stage, options: { R: 440, life: 5, glow: 1, seed: 1, foes: FRIENDS } }, create };
export const RALLY_PIECE = { meta: { name: 'Rally: a piece of it', size: [270, 520], origin: [70, 440], duration: 120, loop: false, fps: 30, options: { part: 'banner', R: 440, life: 5, glow: 1, to: null, seed: 1, over: null } }, create };
