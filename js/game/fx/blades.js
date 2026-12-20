/* The Warrior's Ground slam (Dec 20: "warlock ult is on a whole another level as complexity of the animation"). Built the
   way Soul drain is (fx/umbra.js DRAIN_FX): many things alive at once, each drawn from the time, one causing the next:
   - SLAM_GATHER, while his blade comes down: steel glints dragged in from all round to his sword, pebbles shivering up.
   - SLAM_BLADES, from the blow: a wave runs out along every rift and swords burst out of the ground as it passes, bigger
     toward the enemy, until a ring of them stands at the edge of his reach, falling into place one after another; they
     quiver; light beats out through them from him, twice, each flashing as it passes; then they break, the outermost
     first, and their splinters fly back on bent paths, quicker and quicker, into his sword, which flares at each and
     rings out with the last.
   The swords are steel like his (the shape is the holy sword's blade, fx/holy.js, in warrior.js STEEL), lit blue.
   Disney's rules: the gather and the shiver (anticipation); a blade shoots out past its length and settles, splinters
   stretch as they speed up (squash and stretch); quiver, dust, the wave of breaking, the last ring (follow-through); the
   wave fast, the beats held, the way back slow then quick (timing); splinters and glints fly on bent paths (arcs).
   (0, 0): the middle of his tile. o: r (reach, effect px), aims (angles to the enemies), crit, face (-1 left), part. */
import { Particles, Lights, P, PF, Rng, sparkle, clamp, ease, hex, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { STEEL, riftAngles } from './warrior.js';
import { eachBand, softRing } from './wide.js';

const BLUE = ['#0e2a6a', '#1f5cd0', '#4a98ff', '#a4d2ff', '#eaf6ff'].map(hex), EDGE = hex('#10131c'), SOIL = ['#2a1c10', '#4a3420', '#6e5232', '#96764e'].map(hex), DUST = hex('#a09684');
export const SLAM_TIME = { run: 0.34, rise: 0.17, beats: [0.46, 0.8], beat: 0.26, snap: 1.12, wave: 0.4, fly: 0.44, end: 2.5 };
const T = SLAM_TIME;
const swordAt = o => [(o.face || -1) * 29, -30];

/* a sword standing out of the ground at (x, y), point up: len showing, w half its width, lean (px sideways at the tip).
   lit 0..1: the light running through it */
function blade(p, x, y, len, w, lean, lit) {
  if (len < 2) return;
  const n = Math.round(len);
  for (let i = 0; i <= n; i++) {
    const u = i / n, hw = Math.min(w, (n - i) * 0.5 + 0.4), cx = x + lean * u * u, yy = y - i;
    p.dot(cx - hw - 1, yy, EDGE); p.dot(cx + hw + 1, yy, EDGE);
    for (let v = -hw; v <= hw; v += 0.9) {
      const q = v / w, c = lit > 0.6 ? (Math.abs(q) < 0.5 ? WHITE : BLUE[4]) : Math.abs(v) < 0.6 ? (lit > 0.2 ? WHITE : BLUE[3]) : v < 0 ? (q < -0.65 ? STEEL[6] : STEEL[5]) : q > 0.65 ? BLUE[1] : lit > 0.25 ? BLUE[2] : STEEL[3];
      p.dot(cx + v, yy, u < 0.12 ? STEEL[1] : c);
    }
  }
  p.dot(x + lean, y - n - 1, EDGE);
}
/* the broken earth it came out of */
function mound(p, x, y, w, seed) {
  for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.5 * w, h = 1.4 + ((seed * (i + 3)) % 3) * 0.7; p.ellipse(x + a, y + 1 + (i % 2), w * 0.45, h + 0.8, SOIL[0]); p.ellipse(x + a, y + (i % 2), w * 0.36, h, SOIL[1 + ((seed + i) % 3)]); }
}

export const SLAM_BLADES = {
  meta: { name: 'Ground slam: the swords', size: [440, 480], origin: [220, 260], duration: T.end, loop: false, fps: 30, options: { r: 190, aims: [], crit: false, face: -1, part: 'all', seed: 12 } },
  create(o) {
    const back = o.part !== 'front', front = o.part !== 'back', R = new Rng(o.seed), r = o.r || 190, K = clamp(r / 170, 0.75, 1.3), Z = o.crit ? 1.3 : 1, [sx, sy] = swordAt(o);
    const ps = new Particles({ rng: new Rng((o.seed || 1) + 7), sparks: [WHITE, BLUE[4], BLUE[3]] }), lights = new Lights(), list = [], lanes = riftAngles(o.aims, R);
    const add = (a, d, len, w, lean, t0) => { const x = Math.cos(a) * d, y = Math.sin(a) * d; list.push({ x, y, d, len, w, lean, t0, snap: T.snap + (1 - d / r) * T.wave + R.range(0, 0.05), ph: R.range(0, TAU), n: R.int(1, 99), up: false, off: false,
      bits: Array.from({ length: d > r * 0.9 ? 1 : 2 }, (_, i) => ({ h: len * (0.3 + 0.4 * i), bend: R.sign() * R.range(0.18, 0.42), t: R.range(0, 0.06) + i * 0.05, spin: R.range(8, 18) * R.sign(), s: R.range(4.5, 7) * Z })) }); };
    for (const a of lanes) for (let d = 36 * K, i = 0; d < r - 24; d += 27 * K, i++) { const f = d / r, side = (i % 2 ? 1 : -1) * R.range(2, 6); add(a + side / d, d, (22 + 40 * f + (i % 2 ? -5 : 5) + R.range(-3, 4)) * K * Z, (2.8 + 2.6 * f) * (o.crit ? 1.2 : 1), Math.cos(a) * (3 + 7 * f), f * T.run); }
    const N = Math.round(r / 8.5);   /* the ring at the edge: from each rift round to the middle of the gap */
    for (let i = 0; i < N; i++) { const a = i / N * TAU, near = Math.min(...lanes.map(b => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))))); add(a, r - 4, (21 + (i % 2) * 12) * K * Z, (2.6 + (i % 2) * 0.7) * (o.crit ? 1.2 : 1), Math.cos(a) * 8, T.run * 0.9 + near * 0.34); }
    list.sort((a, b) => a.y - b.y);
    const far = e => (e.y < 4 || e.d < r * 0.9 ? back : front);   /* under the figures, so a crowd can still be read; only the near half of the ring stands over them */
    let t = 0, gulp = 0, rung = false, hit = false;
    const beatAt = e => { let k = 0; for (const b of T.beats) { const at = b + e.d / r * T.beat; k = Math.max(k, t > at ? 1 - (t - at) / 0.16 : 0); } return clamp(k); };
    const way = (e, q, u) => { const x0 = e.x, y0 = e.y - q.h, dx = sx - x0, dy = sy - y0, m = Math.sin(u * Math.PI) * q.bend; return [x0 + dx * u - dy * m, y0 + dy * u + dx * m - Math.sin(Math.min(1, u * 2.5) * Math.PI) * 9]; };   /* thrown up a little, then dragged in on a bend */
    return {
      update(dt) {
        t += dt; gulp = Math.max(0, gulp - dt * 4.5);
        if (!hit && front) { hit = true; lights.add(0, -4, 100 * K * Z, BLUE[3], 1, 0.4); }
        for (const e of list) {
          if (!e.up && t >= e.t0) {
            e.up = true;
            if (far(e)) { for (let i = 0; i < 3; i++) ps.spawn(P.GRIT, e.x, e.y - 1, R.range(-45, 45), -R.range(60, 150), R.range(0.3, 0.55), SOIL[R.int(1, 3)], R.chance(0.4) ? 2 : 1); ps.spawn(P.SMOKE, e.x, e.y - 2, R.range(-14, 14), -R.range(8, 24), R.range(0.4, 0.7), DUST, R.range(2.5, 4.5) * K, 0, PF.BIG); if (e.len > 30) lights.add(e.x, e.y - 8, 20, BLUE[3], 0.5, 0.14); }
          }
          if (!e.off && t >= e.snap) { e.off = true; if (far(e)) { lights.add(e.x, e.y - e.len * 0.5, 16, BLUE[4], 0.7, 0.1); for (let i = 0; i < 4; i++) { const a = R.range(0, TAU), v = R.range(40, 110); ps.spawn(P.SPARK, e.x, e.y - e.len * 0.5, Math.cos(a) * v, Math.sin(a) * v - 20, R.range(0.12, 0.25), WHITE, 1); } } }
          if (e.off) for (const q of e.bits) if (!q.in && t >= e.snap + q.t + T.fly) { q.in = true; gulp = Math.min(1.3, gulp + 0.5); }
        }
        if (!rung && t > T.snap + T.wave + T.fly + 0.13) { rung = true; gulp = 1.6; if (front) { lights.add(sx, sy, 70 * Z, BLUE[3], 1, 0.3); for (let i = 0; i < 26 * Z; i++) { const a = i / 26 * TAU, v = R.range(90, 210); ps.spawn(P.SPARK, sx, sy, Math.cos(a) * v, Math.sin(a) * v, R.range(0.18, 0.36), WHITE, 1); } } }
        ps.update(dt); lights.update(dt);
      },
      ground(p) {
        const run = ease.outCubic(clamp(t / T.run)), k = 1 - clamp((t - T.snap) / T.wave);
        if (t < T.run + 0.1) { const th = 16 * (1 - clamp(t / (T.run + 0.1))) + 1; eachBand(p, 0, 0, Math.max(0, r * run - th), r * run, (x, y, d) => { const q = (r * run - d) / th; if (((x * 7 + y * 13) % 5) / 5 > q * 1.3 - 0.2 || q < 0.3) p.blendPx(x, y, q < 0.25 ? WHITE : q < 0.6 ? BLUE[3] : BLUE[2], 1); }); }   /* the blow running out */
        if (k > 0) { softRing(p, 0, 0, r * run - 14, 26, BLUE[2], 0.3 * k); p.glow(0, 0, r * run * 0.8, BLUE[2], 0.16 * k); }
        for (const b of T.beats) { const u = (t - b) / T.beat; if (u > 0 && u < 1.1) softRing(p, 0, 0, r * Math.min(1, u), 13, BLUE[3], 0.75 * (1.1 - u)); }   /* the light beating out through them */
      },
      swords(p) {
        for (const e of list) {
          if (t < e.t0 || !far(e)) continue;
          const u = t - e.t0, up = ease.outBack(clamp(u / T.rise), 2.6), quake = Math.sin(u * 46 + e.ph) * 3.2 * Math.exp(-5 * u), beat = beatAt(e), warn = clamp((t - e.snap + 0.14) / 0.14), g = e.off ? 0 : up * (1 + 0.1 * beat) * (1 - 0.14 * warn);   /* it shrinks back a little and shivers before it breaks */
          const away = e.off ? 1 - clamp((t - e.snap) / 0.3) : 1; if (away > 0.15) mound(p, e.x, e.y, (e.w + 3.5) * away, e.n);
          if (g > 0.04) { blade(p, e.x, e.y, e.len * g, e.w * (0.75 + 0.25 * Math.min(1, u / T.rise)), e.lean + quake + Math.sin(t * 60 + e.ph) * 1.4 * warn, Math.max(u < 0.07 ? 1 : 0, beat, warn * 0.8)); if (beat > 0.1) p.glow(e.x + e.lean * 0.5, e.y - e.len * 0.6, 13, BLUE[3], 0.55 * beat); }
        }
      },
      splinters(p) {
        for (const e of list) if (e.off) for (const q of e.bits) {
          const f = (t - e.snap - q.t) / T.fly; if (f <= 0 || f >= 1) continue;
          const u = Math.pow(f, 2.1), [x, y] = way(e, q, u);
          for (let j = 5; j > 0; j--) { const v = Math.pow(Math.max(0, f - j * 0.028), 2.1), [a, b] = way(e, q, v); p.disc(a, b, 2.3 - j * 0.34, j < 2 ? BLUE[4] : j < 4 ? BLUE[3] : BLUE[2], 0.9); }
          const [x1, y1] = way(e, q, Math.min(1, u + 0.03)), aim = Math.atan2(y1 - y, x1 - x), turn = f < 0.45 ? aim + q.spin * (0.45 - f) : aim, L = q.s * (1 + 0.9 * u), w = 2.3 * (1 - 0.35 * u), ca = Math.cos(turn), sa = Math.sin(turn);   /* tumbling, then pointing home and stretching */
          for (const [l, h, c] of [[L + 1.6, w + 1.2, EDGE], [L, w, STEEL[5]], [L * 0.7, w * 0.45, WHITE]]) { p.tri(x + ca * l, y + sa * l, x - sa * h, y + ca * h, x + sa * h, y - ca * h, c); p.tri(x - ca * l * 0.6, y - sa * l * 0.6, x - sa * h, y + ca * h, x + sa * h, y - ca * h, c); }
          if (f > 0.6) p.glow(x, y, 8, BLUE[3], 0.5);
        }
      },
      drawBack(p) { if (!back) return; this.ground(p); this.swords(p); ps.draw(p, 'back'); if (!front) { ps.draw(p, 'front'); lights.draw(p); } },
      draw(p) {
        if (!front) return;
        if (!back) { this.swords(p); ps.draw(p, 'back'); }
        this.splinters(p);
        const home = T.snap + 0.2, on = clamp((t - home) / 0.2) * clamp((T.end - 0.08 - t) / 0.25);
        if (on > 0) {   /* his sword drinks them in: it swells with each, steel-white inside blue */
          const g = gulp * on, len = 30 + 8 * g, w = (1.2 + 2.6 * Math.min(1, g)) * on;
          p.glowLine(sx, sy - len * 0.6, sx, sy + len, 11 + 10 * g, BLUE[2], 0.35 * on + 0.3 * Math.min(1, g));
          for (let v = -w; v <= w; v += 0.8) p.line(sx + v, sy - len * 0.6 * (1 - Math.abs(v) / (w + 1)), sx + v, sy + len * (1 - Math.abs(v) / (w + 2)), Math.abs(v) < w * 0.5 ? WHITE : BLUE[3]);
          if (g > 0.15) sparkle(p, sx, sy - 6, (7 + 13 * g) * Z, WHITE, BLUE[3], 1);
          for (let i = 0; i < 3; i++) { const u = (t * 2.4 + i / 3) % 1, a = t * 7 + i * 2.1, d = 17 * (1 - u); p.circle(sx + Math.cos(a) * d, sy + Math.sin(a) * d, 1.3, BLUE[4]); }
        }
        const u = (t - (T.snap + T.wave + T.fly + 0.13)) / 0.26; if (u > 0 && u < 1) p.ring(sx, sy, 8 + 42 * Z * ease.outCubic(u), Math.max(0.8, 6 * (1 - u)), u < 0.3 ? WHITE : u < 0.65 ? BLUE[3] : BLUE[2]);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

export const SLAM_GATHER = {
  meta: { name: 'Ground slam: the gather', size: [440, 480], origin: [220, 260], duration: 0.36, loop: false, fps: 30, options: { r: 190, face: -1, crit: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), r = (o.r || 190) * 0.75, [sx, sy] = swordAt(o), hi = sy - 34, n = o.crit ? 34 : 22, D = 0.36;
    const glints = Array.from({ length: n }, () => ({ a: R.range(0, TAU), d: r * R.range(0.45, 1), t0: R.range(0, 0.12), turn: R.range(0.5, 1.1) })), stones = Array.from({ length: 12 }, () => ({ x: R.range(-60, 60), y: R.range(-20, 46), h: R.range(6, 17), t0: R.range(0, 0.12), s: R.range(1.2, 2.4) }));
    let t = 0;
    return {
      update(dt) { t += dt; },
      draw(p) {
        const k = clamp(t / 0.3);
        for (const q of stones) { const u = clamp((t - q.t0) / 0.22), h = q.h * ease.outCubic(u), x = q.x + Math.sin(t * 70 + q.h) * 0.8; p.circle(x, q.y - h, q.s + 0.9, SOIL[0]); p.circle(x, q.y - h, q.s, SOIL[2]); }
        for (const q of glints) {
          const f = (t - q.t0) / (D - 0.13); if (f <= 0 || f >= 1) continue;
          const at = v => { const e = v * v, d = q.d * (1 - e), a = q.a + q.turn * e; return [sx * e + Math.cos(a) * d, hi * e + Math.sin(a) * d]; }, [x, y] = at(f), [x0, y0] = at(Math.max(0, f - 0.14));
          p.line(x0, y0, x, y, BLUE[3]); p.line(x0, y0 + 1, x, y + 1, BLUE[2]); p.circle(x, y, 1.5, WHITE);
        }
        p.glow(sx, hi, 12 + 24 * k, BLUE[2], 0.7 * k); sparkle(p, sx, hi, 4 + 13 * k * k, WHITE, BLUE[3], 1);
      },
    };
  },
};
