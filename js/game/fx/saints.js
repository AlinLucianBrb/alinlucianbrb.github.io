/* Gospel's song, the Archangel's light (Dec 20: the last of "every hero as good as the Warlock, the Summoner and the
   Priest": one strong colour, something that stays on the enemy). Built from the holy pieces (fx/holy.js: the gold, the
   notes, the feathers) and the Mage's ribbons (fx/mages.js).
   - SONG_MARK: a band of music winds round whoever Gospel hit, three big golden notes riding it.
   - LIGHT_STUCK: the Archangel's arrow stands in the enemy, light streaming up out of it, then goes up in feathers.
   - SPIRIT_LIGHT: over a converted enemy walking back (drawShot): its halo turning, light at its feet, notes left behind.
   The arrow and the note themselves (holy.js lightArrow, bigNote) have a dark edge so they read on grass and road.
   Disney's rules: a white point before the band opens, the arrow long before it bites (anticipation); the band opens past
   its size and settles, the arrow is stretched as it drives in (squash and stretch); the notes hop on after the band
   slows, the arrow quivers, feathers drift up after it broke (follow-through); in fast, away slower (timing); notes go
   round, feathers sway (arcs). Nothing fades to dots: things shrink away. (0, 0): the middle of the body; h: its height. */
import { Particles, Lights, P, Rng, sparkle, ease, clamp, hex, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { HOLY, bigNote, lightArrow, feather } from './holy.js';
import { along, dirOf } from './shots.js';

const C = HOLY.map(hex), RIM = hex('#5a2a06'), SPARKS = [WHITE, C[6], C[5], C[4]];
const meta = (name, duration, w, h, oy, options) => ({ name, size: [w, h], origin: [w / 2, oy], duration, loop: false, fps: 30, options: { h: 80, crit: false, ...options, seed: 1 } });

export const SONG_MARK = {
  meta: meta('A song round it', 1.15, 170, 170, 90, {}),
  create(o) {
    const R = new Rng(o.seed || 1), Z = o.crit ? CRIT_BIG : 1, RX = 31 * Z, RY = 11 * Z, IN = 0.88, END = 1.02, ps = new Particles({ rng: R, sparks: SPARKS }), lights = new Lights(), a0 = R.range(0, TAU), n = o.crit ? 4 : 3;
    let t = 0, hit = false, popped = false;
    const size = () => (t < 0.18 ? ease.outBack(t / 0.18, 2.4) : t > IN ? Math.max(0, 1 - ease.inQuad(clamp((t - IN) / (END - IN)))) : 1);
    const spot = (b, s) => [Math.cos(b) * RX * s, Math.sin(b) * RY * s + Math.sin(b * 2 + t * 5) * 4 * Z * s, Math.sin(b)], turn = () => a0 + t * 7 - t * t * 1.6;
    const half = (p, front) => {
      const s = size(); if (s < 0.06 || t >= END) return;
      const gap = 5 * Z * s, N = 56; let was = null;   /* a ribbon of music: three golden lines, a staff, wide behind its notes and drawn together at its tail */
      for (let i = 0; i <= N; i++) {
        const f = i / N, b = turn() - f * TAU * 0.86, [x, y, z] = spot(b, s), w = gap * (1 - f * 0.8);
        if ((z > 0) !== front) { was = null; continue; }
        if (was) for (const l of [-1, 0, 1]) { const y0 = was[1] + l * was[2], y1 = y + l * w, hot = f < 0.3; p.line(was[0], y0 + 2, x, y1 + 2, RIM); p.line(was[0], y0 + 1, x, y1 + 1, front ? C[4] : C[3]); p.line(was[0], y0, x, y1, hot ? WHITE : front ? C[5] : C[4]); }
        was = [x, y, w];
      }
      for (let i = 0; i < n; i++) {
        const b = turn() - i / n * TAU * 0.8, [x, y, z] = spot(b, s); if ((z > 0) !== front) continue;
        bigNote(p, x, y - 4 - Math.abs(Math.sin(t * 9 + i * 1.3)) * 5 * Z, s > 0.5 ? (o.crit ? 4 : 3) : 1, i % 2 ? 1 : -1, front ? C[5] : C[4]);
        p.glow(x, y - 6, 12 * Z * s, C[4], 0.45);
      }
    };
    return {
      update(dt) {
        t += dt;
        if (!hit) { hit = true; lights.add(0, 0, 44 * Z, C[4], 0.7, 0.28); for (let i = 0; i < 14 * Z; i++) { const a = R.range(0, TAU), v = R.range(60, 170) * Z; ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 20, R.range(0.15, 0.3), WHITE, 1); } }
        if (t < IN && R.chance(dt * 26)) { const [x, y] = spot(R.range(0, TAU), size()); ps.spawn(P.STAR, x, y, R.range(-6, 6), -R.range(14, 34), R.range(0.3, 0.6), R.pick([C[4], C[5], C[6]]), R.range(0.8, 1.6)); }
        if (!popped && t >= END) { popped = true; lights.add(0, 0, 36 * Z, C[5], 0.7, 0.12); for (let i = 0; i < 16 * Z; i++) { const a = R.range(0, TAU), v = R.range(60, 140); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v, 0.11, C[6], 1); } }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { half(p, false); },
      draw(p) {
        half(p, true);
        if (o.crit && t < 0.2) sparkle(p, 0, 0, 32 * (1 - t / 0.2) + 4, WHITE, C[5], 1);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* o.dir: the way it flew */
export const LIGHT_STUCK = {
  meta: meta('An arrow of light in it', 1.2, 190, 250, 160, { dir: null }),
  create(o) {
    const R = new Rng(o.seed || 1), d = dirOf(o), Z = o.crit ? CRIT_BIG : 1, B = 2.5 * Z, BREAK = 0.76, a = Math.atan2(Math.sin(d) * 0.6 + 0.6, Math.cos(d)), ps = new Particles({ rng: R, sparks: SPARKS }), lights = new Lights();
    const fl = Array.from({ length: o.crit ? 9 : 6 }, (_, i) => ({ at: -R.range(0.1, 1) * 17 * B, vx: R.range(-30, 30), vy: -R.range(50, 100), ph: R.range(0, TAU), L: R.range(9, 13) * Z, s: i % 2 ? 1 : -1 }));
    lights.add(0, 0, 44 * Z, C[5], 0.7, 0.25);
    for (let i = 0; i < 12 * Z; i++) { const g = d + R.range(-0.9, 0.9), v = R.range(80, 200); ps.spawn(P.SPARK, 0, 0, Math.cos(g) * v, Math.sin(g) * v - 20, R.range(0.15, 0.3), WHITE, 1); }
    let t = 0;
    return {
      update(dt) {
        t += dt;
        if (t < BREAK && R.chance(dt * 34)) ps.spawn(P.STAR, R.range(-8, 8) * Z, R.range(-30, 4), 0, -R.range(50, 100), R.range(0.25, 0.45), R.pick([C[4], C[5], WHITE]), R.range(0.8, 1.8));
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {   /* the light streaming up to the sky: solid, thinning from its edges */
        const k = ease.outBack(clamp(t / 0.14), 1.5) * (1 - clamp((t - 0.45) / 0.35)), w = 7 * Z * k, top = 130 * ease.outCubic(clamp(t / 0.2));
        if (w < 0.6) return;
        for (let y = 4; y > -top; y--) { const f = -y / 130, e = w * (1 - f * 0.9) + Math.sin(y * 0.18 + t * 22) * 0.8; if (e < 0.5) continue; for (let x = -Math.ceil(e); x <= Math.ceil(e); x++) { const q = Math.abs(x) / e; if (q <= 1) p.dot(x, y, q < 0.35 ? WHITE : q < 0.7 ? C[5] : C[4]); } }
        p.glowLine(0, 0, 0, -top * 0.7, 14 * Z, C[4], 0.4 * k);
      },
      draw(p) {
        if (t < BREAK + 0.12) {
          const k = (t < 0.07 ? 1.3 - 0.3 * t / 0.07 : 1) * (1 - clamp((t - BREAK) / 0.12)), g = a + Math.sin(t * 60) * 0.18 * Math.exp(-7 * t), [x, y] = along(a, 8 * Z, 0);
          p.glowLine(x, y, ...along(a, -17 * B, 0), 10 * Z, C[4], 0.45 * Math.min(1, k)); lightArrow(p, x, y, g, B * 0.85, k);
        }
        if (t < 0.3) { const u = t / 0.3; p.ring(0, 0, (5 + 18 * ease.outCubic(u)) * Z, Math.max(1, 4 * (1 - u)), u < 0.4 ? WHITE : C[4]); }
        const u = t - BREAK;
        if (u > 0) for (const f of fl) {   /* it goes up in feathers, swaying */
          const [x0, y0] = along(a, f.at, 0), g = Math.min(1, u / 0.06) * (1 - clamp((u - 0.2) / 0.22)), x = x0 + f.vx * u + Math.sin(u * 9 + f.ph) * 4, y = y0 + f.vy * u; if (g > 0.12) feather(p, x, y, -Math.PI / 2 + Math.sin(u * 9 + f.ph) * 0.7, f.L * g, f.L * 0.3 * g, 1, f.s);
        }
        if (o.crit && t < 0.2) sparkle(p, 0, 0, 32 * (1 - t / 0.2) + 5, WHITE, C[6], 1);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* drawn every frame (drawShot; (0, 0): its feet; aim.h its height, effect px) */
export const SPIRIT_LIGHT = {
  meta: { name: 'A converted soul', size: [170, 250], origin: [85, 200], duration: 60, loop: false, fps: 30, options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), ps = new Particles({ rng: R, sparks: SPARKS }), sung = [];
    let t = 0, next = 0.2;
    const H = () => (o.aim && o.aim.h) || 90;
    const halo = (p, front) => { const y = -H() - 8 + Math.sin(t * 4) * 1.5, r = 13 * ease.outBack(clamp(t / 0.25), 2.2), gl = t * 4; if (r < 2) return;
      for (const [w, c] of [[2, RIM], [1, 0]]) for (let i = 0; i < 90; i++) { const g = i / 90 * TAU; if ((Math.sin(g) >= 0) !== front) continue; const hot = Math.cos(g - gl) > 0.85, x = Math.cos(g) * r, q = y + Math.sin(g) * r * 0.36; for (let v = -w; v <= w; v++) for (let h = -(w - 1); h <= w - 1; h++) p.dot(x + h, q + v, c || (hot ? WHITE : v < 0 ? C[5] : C[4])); }
      if (front) p.glow(0, y, 24, C[4], 0.5); };
    return {
      update(dt) {
        t += dt; if (t > next) { next = t + 0.45; sung.push({ x: R.range(-20, 20), y: -H() * R.range(0.4, 0.8), t: 0, s: R.sign() }); }
        const m = o.aim || {}; for (const q of sung) { q.t += dt; q.y -= 34 * dt; q.x -= (m.vx || 0) * dt * 0.5; } while (sung.length && sung[0].t > 0.8) sung.shift();
        if (R.chance(dt * 24)) ps.spawn(P.STAR, R.range(-22, 22), -R.range(0, H()), 0, -R.range(14, 40), R.range(0.3, 0.6), R.pick([C[4], C[5], WHITE]), R.range(0.8, 1.6));
        ps.update(dt);
      },
      drawBack(p) { p.glow(0, -H() * 0.45, H() * 0.5, C[4], 0.35); halo(p, false); },
      draw(p) { halo(p, true); for (const q of sung) bigNote(p, q.x + Math.sin(q.t * 8) * 4 * q.s, q.y, q.t > 0.65 ? 1 : 2, q.s, C[5]); ps.draw(p, 'front'); },
    };
  },
};
