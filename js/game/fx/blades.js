/* The Warrior's Ground slam. Dec 20, his verdict on the first one (rows of small steel swords): "the fundamentals are there,
   but how it looks its still not good, warlock's looks amazing". Side by side with Soul drain (fx/umbra.js DRAIN_FX) the
   difference was the look: that has ONE thing to look at with everything running into it, shapes almost black inside with a
   strong coloured rim and a white heart, thick tapering curves that take hold of each enemy, and nothing else going on.
   So, the same way, in his blue steel and gold:
   - GREAT_SWORD behind him: a giant sword hangs over him, drops and stands in the ground at his back, hilt over his head.
   - rifts tear from it to each enemy in reach, dark inside, blue-rimmed, light running in them; a small copy of the sword
     drops through each enemy and follows it. They stay while the light runs back to the great one.
   - the blades break and their light flies back on bent paths into the jewel of the sword, which fills, swells with each,
     rings out and bursts.
   Disney's rules: it hangs, then falls (anticipation); stretched as it falls, sunk and quivering as it lands, the copies
   stretch as they fall (squash and stretch); the quiver, the tails, the last sparks (follow-through); a hang, a fast fall, a hold, the
   light slow then quick (timing); every ribbon of light on a bend (arcs).
   One dot is one world px. (0, 0): the middle of his tile, his feet at y 12.
   Options: r (reach), foes (() => [{ id, x, y, h }]: the enemies it struck, where they are now, h their height), crit, part. */
import { Particles, Lights, P, Rng, sparkle, clamp, ease, hex, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { eachBand, softRing } from './wide.js';

const B = ['#070a1e', '#101a4a', '#1d3aa8', '#3a78ff', '#86c0ff', '#e2f2ff'].map(hex), GOLD = ['#4a2608', '#a8641a', '#f0b23a', '#ffeaa0'].map(hex), GRIP = ['#3a0c18', '#7a1a2a'].map(hex), SOIL = ['#2a1c10', '#4a3420', '#6e5232'].map(hex);
export const SLAM_TIME = { run: 0.2, rise: 0.13, snap: 1.2, fly: 0.5, full: 1.95, end: 2.5 };
const T = SLAM_TIME, FEET = 12, LEN = 92, JEWEL = FEET - LEN - 2, TIMES = 3;
export const slamBox = r => { const R = Math.ceil(r + 24), up = Math.max(R, 190); return [2 * R, up + R, R, up]; };

const disc = (p, x, y, r, c, a = 1) => p.disc(x, y, r, c, a);

/* a blade from (x, y) toward a: len long, hw half its width. Almost black inside, a bright edge, a white heart.
   fill 0..1: how far the light has filled it from the tip; hot: all white */
function blade(p, x, y, a, len, hw, fill = 0, hot = 0) {
  if (len < 2 || hw < 0.6) return;
  const ca = Math.cos(a), sa = Math.sin(a), m = hw + 2, ex = x + ca * len, ey = y + sa * len;
  p.shade(Math.min(x, ex) - m, Math.min(y, ey) - m, Math.max(x, ex) + m, Math.max(y, ey) + m, (px, py) => {
    const dx = px - x, dy = py - y, u = (dx * ca + dy * sa) / len, v = -dx * sa + dy * ca;
    if (u < 0 || u > 1.03) return;
    const w = hw * (hw < 7 ? Math.min(0.88 + 0.12 * u, (1 - u) / 0.16) : u < 0.8 ? 0.84 + 0.16 * u / 0.8 : Math.max(0, (1 - u) / 0.2)), e = w - Math.abs(v);
    if (e < -1.1) return;
    if (e < 0) return B[0];
    if (hot > 0.5) return e < 1 ? B[4] : WHITE;
    if (hw < 7) { const run = Math.abs(u - fill); return e < 1.1 ? (v * ca < 0 || u > 0.84 ? B[5] : B[3]) : run < 0.12 ? (run < 0.06 ? WHITE : B[4]) : v * ca < 0 ? B[2] : B[0]; }   /* an enemy's: dark, one light climbing it (fill: where) */
    if (e < 1.1) return v * ca < 0 ? B[5] : B[3];
    if (Math.abs(v) < 0.55 + hw * 0.06) return WHITE;
    if (e < 2.1 && hw > 3) return v * ca < 0 ? B[3] : B[2];
    return 1 - u < 1 - fill ? (v * ca < 0 ? B[1] : B[0]) : (Math.abs(v) < hw * 0.5 ? B[5] : B[4]);
  });
}
/* a small copy of it through an enemy: its tip at (x, y), a: the way it points, k its size, st its stretch */
function copy(p, x, y, a, k, st, light, hot) {
  const L = 31 * k * st, ca = Math.cos(a), sa = Math.sin(a), gx = x - ca * L, gy = y - sa * L, put = (u, v, r, c) => disc(p, gx - ca * u - sa * v, gy - sa * u + ca * v, r, c);   /* u: up the hilt, v: across */
  p.glowLine(x, y, gx - ca * 8, gy - sa * 8, 10, B[3], 0.4);
  blade(p, gx, gy, a, L, 3.7 * k, light, hot);
  for (const [w, c] of [[2, GOLD[0]], [1.1, hot ? WHITE : GOLD[2]]]) { for (let v = -8; v <= 8; v += 0.8) put(1 - Math.abs(v) * 0.22, v * k, w * k ** 0.5 + (Math.abs(v) > 6.4 ? 0.5 : 0), c); }
  for (let u = 3; u < 10; u += 0.8) put(u * k, 0, 1.7, B[0]); for (let u = 3; u < 10; u += 0.8) put(u * k, 0, 0.8, hot ? WHITE : GRIP[1]);
  put(11 * k, 0, 2.7, GOLD[0]); put(11 * k, 0, 1.8, hot ? WHITE : GOLD[2]); put(0.8, 0, 1.9, B[5]);
}
/* the giant sword, its tip at (0, y) in the ground: k its size, st its stretch, fill and hot as above, jewel 0..1.6 its swelling */
function greatSword(p, y, k, st, fill, hot, jewel) {
  const L = LEN * st, hw = 10 * k / Math.sqrt(st), g = y - L;
  p.glowLine(0, y, 0, g - 18, 17, B[3], 0.34 + 0.3 * fill);
  blade(p, 0, g, Math.PI / 2, L, hw, fill, hot);
  for (let i = -17; i <= 17; i += 0.7) {   /* the guard: gold, its ends swept down and flared */
    const q = Math.abs(i) / 17, yy = g - 2 + q * q * 6, th = (2.2 + (q > 0.8 ? 1.6 : 0) + (1 - q) * 1.2) * k;
    for (let j = -th - 1; j <= th + 1; j += 0.9) p.dot(i * k, yy + j, Math.abs(j) > th ? GOLD[0] : j < -th * 0.3 ? GOLD[3] : j < th * 0.4 ? GOLD[2] : GOLD[1]);
  }
  for (let j = 0; j < 15; j++) for (let i = -3; i <= 3; i += 0.7) p.dot(i * k, g - 6 - j, Math.abs(i) > 2.3 ? B[0] : (j + Math.round(i) + 30) % 4 < 2 ? GRIP[1] : GRIP[0]);
  disc(p, 0, g - 23, 4.6 * k, GOLD[0]); disc(p, 0, g - 23, 3.6 * k, GOLD[2]); disc(p, -1, g - 24, 1.4, GOLD[3]);
  const r = 4.4 + 3.4 * jewel; disc(p, 0, g - 1, r + 1.4, GOLD[0]); disc(p, 0, g - 1, r, jewel > 0.2 ? WHITE : B[4]); disc(p, 0, g - 1, r * 0.72, jewel > 0.8 ? B[5] : B[3]); disc(p, -1, g - 2, r * 0.3, WHITE);
  p.glow(0, g - 1, 15 + 15 * jewel, B[4], 0.5 + 0.4 * Math.min(1, jewel));
}

export const SLAM_BLADES = {
  meta: { name: 'Ground slam', size: [300, 300], origin: [150, 170], duration: T.end, loop: false, fps: 30, options: { r: 95, foes: null, crit: false, part: 'all', seed: 12 } },
  create(o) {
    const back = o.part !== 'front', front = o.part !== 'back', R = new Rng(o.seed || 12), r = o.r || 95, Z = o.crit ? 1.28 : 1;
    const ps = new Particles({ rng: new Rng(5), sparks: [WHITE, B[5], B[4]] }), lights = new Lights(), on = new Map();
    const now = typeof o.foes === 'function' ? o.foes : () => [];
    const add = (id, x, y, h) => { on.set(id, { x, y, h, d: Math.hypot(x, y), tilt: R.range(-0.16, 0.16), bends: [0, R.range(-1, 1), R.range(-1, 1), R.range(-1, 1), R.range(-0.6, 0.6), 0], ph: R.next(), side: R.sign(), in: 0, up: false, off: false }); };
    for (const e of now().slice(0, 10)) add(e.id, e.x, e.y, e.h);
    /* rifts into the widest gaps too, so it is a star all round him */
    for (let more = 0; more < 7; more++) { const as = [...on.values()].map(s => Math.atan2(s.y - FEET, s.x)).sort((a, b) => a - b); let a = R.range(0, TAU), gap = -1; if (!as.length) gap = TAU; as.forEach((b, i) => { const g = i + 1 < as.length ? as[i + 1] - b : as[0] + TAU - b; if (g > gap) { gap = g; a = b + g / 2; } }); if (gap < 1.25 && on.size) break; const d = r * R.range(0.66, 0.84); add('g' + on.size, Math.cos(a) * d, Math.sin(a) * d * 0.9, 24); }
    let t = 0, gulp = 0, fill = 0, landed = false, burst = false, total = on.size * TIMES;
    const at = (s, u) => { const j = u * 5, i = Math.min(4, Math.floor(j)), f = j - i, b = (s.bends[i] * (1 - f) + s.bends[i + 1] * f) * Math.min(9, s.d * 0.13), fy = s.y + 10 - FEET, L = Math.hypot(s.x, fy) || 1; return [s.x * u - fy / L * b, FEET + fy * u + s.x / L * b]; };   /* a rift: broken, not curved */
    const way = (s, i, u) => { const x0 = s.x, y0 = s.y - s.h * (0.15 + 0.25 * i), dx = -x0, dy = JEWEL - y0, m = Math.sin(u * Math.PI) * (0.3 + 0.12 * i) * (i % 2 ? -s.side : s.side); return [x0 + dx * u - dy * m, y0 + dy * u + dx * m]; };   /* the way home: a bend */
    const left = (s, i) => (t - T.snap - s.ph * 0.12 - i * 0.07) / T.fly;
    return {
      update(dt) {
        t += dt; gulp = Math.max(0, gulp - dt * 5);
        if (t < T.snap) for (const e of now()) { const s = on.get(e.id); if (s) { s.x = e.x; s.y = e.y; } }
        if (!landed) {
          landed = true; lights.add(0, FEET, 70 * Z, B[4], 1, 0.25);
          if (front) for (let i = 0; i < 26 * Z; i++) { const a = -Math.PI / 2 + R.range(-1.35, 1.35), v = R.range(70, 190); ps.spawn(i % 3 ? P.GRIT : P.SPARK, R.range(-8, 8), FEET, Math.cos(a) * v, Math.sin(a) * v, R.range(0.35, 0.7), i % 3 ? SOIL[i % 2 + 1] : WHITE, i % 3 ? 2 : 1); }
        }
        for (const s of on.values()) {
          if (!s.up && t > T.run * s.d / r) { s.up = true; if (front) s.bite = t + T.rise; }
          if (s.bite && t > s.bite) { s.bite = 0; { lights.add(s.x, s.y, 22 * Z, B[4], 0.9, 0.16); for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + R.range(-1, 1), v = R.range(60, 140); ps.spawn(i % 2 ? P.GRIT : P.SPARK, s.x, s.y + 9, Math.cos(a) * v, Math.sin(a) * v, R.range(0.25, 0.5), i % 2 ? SOIL[2] : WHITE, i % 2 ? 2 : 1); } } }
          if (!s.off && left(s, 0) > 0) { s.off = true; if (front) { lights.add(s.x, s.y - s.h * 0.3, 18, B[5], 0.8, 0.12); for (let i = 0; i < 8; i++) { const a = R.range(0, TAU), v = R.range(30, 90); ps.spawn(P.SPARK, s.x, s.y - s.h * 0.3, Math.cos(a) * v, Math.sin(a) * v, R.range(0.12, 0.28), WHITE, 1); } } }
          while (s.in < TIMES && left(s, s.in) >= 1) { s.in++; gulp = Math.min(1.5, gulp + 0.45); fill += 1 / total; }
        }
        if (!burst && t > T.full) { burst = true; if (front) { lights.add(0, JEWEL, 60 * Z, B[4], 1, 0.35); for (let i = 0; i < 34 * Z; i++) { const a = i / 34 * TAU, v = R.range(50, 150); ps.spawn(P.SPARK, 0, JEWEL + 20 * R.next(), Math.cos(a) * v, Math.sin(a) * v, R.range(0.25, 0.55), WHITE, 1); } } }
        ps.update(dt); lights.update(dt);
      },
      reach(p) {
        const out = ease.outCubic(clamp(t / 0.26)), k = clamp((T.full - t) / 0.3);
        if (t < 0.3) { const th = 14 * (1 - t / 0.3) + 1; eachBand(p, 0, 0, Math.max(0, r * out - th), r * out, (x, y, d) => { const q = (r * out - d) / th; p.blendPx(x, y, q < 0.2 ? WHITE : q < 0.5 ? B[4] : B[3], (1 - q) * (1 - t / 0.4)); }); }
        else if (k > 0) {   /* his reach, like the Warlock's: thin, turning, made of little blades */
          softRing(p, 0, 0, r, 7, B[3], 0.35 * k);
          for (let i = 0; i < 36; i++) { const a = i / 36 * TAU + t * 0.25, h = i % 3 ? 0.035 : 0.06; p.line(Math.cos(a - h) * r, Math.sin(a - h) * r, Math.cos(a + h) * r, Math.sin(a + h) * r, i % 3 ? B[3] : B[5]); }
        }
        if (k > 0) for (let i = 0; i < 2; i++) { const u = (t * 0.9 + i / 2) % 1; softRing(p, 0, 0, r * (1 - u), 6, B[3], 0.35 * k * Math.sin(u * Math.PI)); }
      },
      rifts(p) {
        for (const pass of [0, 1, 2]) for (const s of on.values()) {
          const to = clamp(t / (T.run * s.d / r + 0.03)), shut = 1 - clamp((t - T.snap - 0.05 - s.ph * 0.12) / 0.4), n = Math.ceil(s.d / 1.4);
          if (shut <= 0) continue;
          if (pass < 2) { for (let i = 0; i <= n; i++) { const u = i / n; if (u > to || u < 1 - shut) continue; const [x, y] = at(s, u), w = (4.4 - 2.2 * u + 0.5 * Math.sin(u * 20 + t * 16)) * (0.5 + 0.5 * shut) * (o.crit ? 1.2 : 1); if (pass) disc(p, x, y, w * 0.72, u < 0.5 ? B[0] : B[1]); else disc(p, x, y, w + 1, u < 0.4 ? B[4] : B[3]); } continue; }
          for (let i = 0; i < 6; i++) {   /* light in it: out with the blow, then running back to the sword */
            const q = (t * 1.7 + i / 6 + s.ph) % 1, u = t < 0.3 ? q : 1 - Math.pow(q, 1.6); if (u > to || u < 1 - shut) continue;
            const [x, y] = at(s, u), [a, b] = at(s, clamp(u + 0.09)); p.line(a, b, x, y, B[5]); p.dot(x, y, WHITE); p.glow(x, y, 6, B[4], 0.5);
          }
        }
      },
      blades(p) {
        for (const s of [...on.values()].sort((a, b) => a.y - b.y)) {
          if (!s.up || s.off) continue;
          const u = t - T.run * s.d / r, f = clamp(u / T.rise), warn = clamp((t - T.snap - s.ph * 0.12 + 0.15) / 0.15), k = (s.h < 30 ? 0.72 : 1) * (o.crit ? 1.3 : 1), y = s.y + 12, climb = (t * 1.5 + s.ph) % 1.3;
          const lean = Math.PI / 2 + s.tilt + (f < 1 ? 0 : Math.sin((u - T.rise) * 42) * 0.13 * Math.exp(-6 * (u - T.rise))) + Math.sin(t * 70) * 0.03 * warn;   /* it falls straight, quivers as it bites, shivers before it breaks */
          const drop = 46 * (1 - f) ** 1.5 * (f < 1 ? 1 : 0);
          copy(p, s.x - Math.cos(lean) * 4, y - drop, lean, k, 1 + 0.5 * (1 - f), 1 - climb, f < 1 || u < T.rise + 0.05 || warn > 0.6 ? 1 : 0);
          if (f < 1) p.line(s.x, y - drop - 60 * k, s.x, y - drop - 95 * k, B[4]);
          if (f < 0.9) continue; const g = ease.outBack(clamp((u - T.rise * 0.9) / 0.12));
          for (let i = -2; i <= 2; i++) { const h = (5 - Math.abs(i) * 1.4) * g; p.tri(s.x + i * 4 - 2.6, y + 2, s.x + i * 4 + 2.6, y + 2, s.x + i * 5.4, y + 2 - h, i % 2 ? SOIL[1] : SOIL[2]); }   /* the earth it broke */
        }
      },
      ribbons(p) {
        for (const s of on.values()) if (s.off) for (let i = 0; i < TIMES; i++) {
          const f = left(s, i); if (f <= 0 || f >= 1.12) continue;
          const u1 = Math.min(1, f) ** 2, u0 = Math.max(0, f - 0.24) ** 2, n = Math.ceil((u1 - u0) * s.d * 1.1) + 2, big = o.crit ? 1.25 : 1;
          for (const pass of [0, 1]) for (let j = 0; j <= n; j++) { const q = j / n, [x, y] = way(s, i, u0 + (u1 - u0) * q), w = (q < 0.74 ? 0.5 + 2.5 * q / 0.74 : 3 * (1 - q) / 0.26) * big; if (pass) disc(p, x, y, w * 0.66, q > 0.6 ? WHITE : q > 0.25 ? B[0] : B[1]); else disc(p, x, y, w + 0.7, q > 0.7 ? B[5] : q > 0.35 ? B[4] : B[3]); }   /* a splinter of a blade: a white point, a dark body, a bright rim, thinning to its tail */
          if (f < 1) { const [x, y] = way(s, i, f ** 2); p.glow(x, y, 11, B[4], 0.6); }
        }
      },
      sword(p) {
        if (t > T.full + 0.07) return;
        const sunk = 5 * Math.exp(-9 * t) * Math.cos(t * 34), swell = clamp((t - T.full + 0.14) / 0.14);
        greatSword(p, FEET + 4 + sunk, Z * (1 + 0.12 * swell), 1 + 0.05 * gulp + 0.06 * swell, clamp(fill), t < 0.06 || swell > 0.6 ? 1 : 0, gulp + swell);
        for (let i = -3; i <= 3; i++) { const h = 9 - Math.abs(i) * 1.8; p.tri(i * 5 - 3.5, FEET + 6, i * 5 + 3.5, FEET + 6, i * 7, FEET + 6 - h, i % 2 ? SOIL[1] : SOIL[2]); }
      },
      drawBack(p) { if (!back) return; this.reach(p); this.rifts(p); this.sword(p); ps.draw(p, 'back'); lights.draw(p); },
      draw(p) {
        if (!front) return;
        this.blades(p); this.ribbons(p);
        if (t < 0.08) { p.ellipse(0, FEET, 46 * Z, 5 * Z, WHITE); sparkle(p, 0, FEET, 30 * Z, WHITE, B[4], 1); }
        if (gulp > 0.2 && t < T.full) sparkle(p, 0, JEWEL, 8 + 9 * gulp, WHITE, B[4], 1);
        const u = (t - T.full) / 0.5;
        if (u > 0 && u < 1) {   /* it bursts: a ring, and its blade breaks up into splinters of light thrown up on curves */
          const q = ease.outCubic(u); if (u < 0.7) p.ring(0, JEWEL + 12, (10 + 48 * q) * Z, Math.max(1, 8 * (1 - u / 0.7)), u < 0.2 ? WHITE : u < 0.4 ? B[4] : B[3]);
          for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1, n = Math.floor(i / 2), x = s * (4 + (10 + n * 7) * q), y = FEET - n * 10 - (26 + n * 3) * q + 46 * u * u; blade(p, x, y, -Math.PI / 2 + s * (0.3 + 3 * u + n * 0.2), 15 * (1 - u), 3.2 * (1 - u) + 0.4, 1, u < 0.25 ? 1 : 0); }
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* while his own blade comes down (0.35 s): the giant sword gathers out of light over him, hangs, and drops */
export const SLAM_GATHER = {
  meta: { name: 'Ground slam: the sword falls', size: [300, 300], origin: [150, 170], duration: 0.36, loop: false, fps: 30, options: { r: 95, crit: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), Z = o.crit ? 1.28 : 1, bits = Array.from({ length: o.crit ? 26 : 18 }, () => ({ a: R.range(0, TAU), d: R.range(45, 85), t0: R.range(0, 0.07), turn: R.range(0.6, 1.3) }));
    let t = 0;
    return {
      update(dt) { t += dt; },
      draw(p) {
        if (o.live && o.live.down) return;   /* it has landed (a freeze can hold this one a moment longer) */
        const on = clamp(t / 0.13), f = clamp((t - 0.2) / 0.15), y = -44 - 9 * ease.outCubic(clamp(t / 0.2)) + (FEET + 57) * f ** 2.4;
        for (const q of bits) { const u = (t - q.t0) / 0.15; if (u <= 0 || u >= 1) continue; const at = v => { const a = q.a + q.turn * v, d = q.d * (1 - v * v); return [Math.cos(a) * d, y - 40 + Math.sin(a) * d]; }, [x, z] = at(u), [x0, z0] = at(Math.max(0, u - 0.2)); p.line(x0, z0, x, z, B[4]); disc(p, x, z, 1.4, WHITE); }
        if (on > 0.1) greatSword(p, y, Z * ease.outBack(on), 1 + 0.35 * f, 0, on < 0.75 ? 1 : 0, 1 - on);
        if (f > 0.1) for (const s of [-1, 1]) p.line(s * 12, y - 70 - 50 * f, s * 10, y - 20, B[4]);
      },
    };
  },
};
