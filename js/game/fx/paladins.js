/* What the Paladin and his forms leave on whoever they hit (Dec 20: every hero as good as the Warlock, the Summoner and the
   Priest: one strong colour, something that stays on the enemy). Built from their own pieces (fx/oath.js: the holy gold, the
   black fire, the spear of light). The Inquisitor's are his seals (oath.js VERDICT) and an open golden wound (rogues.js SCAR).
   - SUN_BRAND: the Paladin's hammer burns a sun into the enemy: a ring and eight rays, turning slowly.
   - BLACK_FIRE: the Heretic's flail leaves it burning in black fire rimmed in crimson.
   - SPEAR_STUCK: the Crusader's throw leaves a spear of light standing in it, which quivers and breaks into light.
   Disney's rules: the sun starts as a white-hot point, the fire as embers drawn in (anticipation); rays, flames and the spear
   shoot out past their length and settle (squash and stretch); the spear quivers, the sun folds and flashes, the flames burn
   down one by one (follow-through); a blow's mark comes at once and leaves slower (timing); the sun turns, sparks fall on arcs
   (arcs). Nothing fades to dots: things shrink away. (0, 0): the middle of the body; h: its height (effect px). */
import { Particles, Lights, P, Rng, sparkle, ease, clamp, hex, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { HOLY } from './holy.js';
import { noiseFor, flameTongue } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { DARK, spear } from './oath.js';
import { along, dirOf } from './shots.js';

const C = HOLY.map(hex), RIM = hex('#5a2a06'), EMBER = ['#ffd0a0', '#ff8a5a', '#ff4a3a', '#d0282a'].map(hex), SPARKS = [WHITE, C[6], C[5], C[4]];
const meta = (name, duration, w, h, oy, options) => ({ name, size: [w, h], origin: [w / 2, oy], duration, loop: false, fps: 30, options: { h: 80, crit: false, ...options, seed: 1 } });

export const SUN_BRAND = {
  meta: meta('A sun burned into it', 1.1, 160, 160, 80, {}),
  create(o) {
    const R = new Rng(o.seed || 1), Z = o.crit ? CRIT_BIG : 1, IN = 0.05, FOLD = 0.8, r0 = 13 * Z, ps = new Particles({ rng: R, sparks: SPARKS }), lights = new Lights(), a0 = R.range(0, TAU);
    let t = 0, hit = false, gone = false;
    const burst = (n, v) => { for (let i = 0; i < n; i++) { const a = R.range(0, TAU), q = R.range(0.5, 1) * v; ps.spawn(P.SPARK, 0, 0, Math.cos(a) * q, Math.sin(a) * q - 20, R.range(0.15, 0.32), WHITE, 1); } };
    return {
      update(dt) {
        t += dt;
        if (!hit && t >= IN) { hit = true; lights.add(0, 0, 50 * Z, C[4], 0.8, 0.3); burst(14 * Z, 190 * Z); }
        if (hit && t < FOLD && R.chance(dt * 22)) { const a = R.range(0, TAU); ps.spawn(P.STAR, Math.cos(a) * r0, Math.sin(a) * r0, R.range(-8, 8), -R.range(14, 34), R.range(0.3, 0.6), R.pick([C[4], C[5], C[6]]), R.range(0.8, 1.6)); }
        if (!gone && t >= FOLD + 0.12) { gone = true; lights.add(0, 0, 40 * Z, C[5], 0.7, 0.14); burst(10 * Z, 130 * Z); }
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        if (t < IN) { p.circle(0, 0, 3 + 4 * t / IN, WHITE); p.glow(0, 0, 24 * Z, C[4], 0.7); return; }
        const u = t - IN, g = t < FOLD ? ease.outBack(clamp(u / 0.16), 2.6) : 1 - ease.inQuad(clamp((t - FOLD) / 0.14)), beat = 1 + 0.06 * Math.sin(t * 16), r = r0 * g * beat, turn = a0 + t * 1.5;
        if (g > 0.03) {
          p.glow(0, 0, 34 * Z * g, C[4], 0.45);
          for (const dark of [1, 0]) {   /* a dark edge first, so it reads on any enemy */
            for (let i = 0; i < 8; i++) { const a = turn + i / 8 * TAU, L = r + (i % 2 ? 9 : 17) * Z * g + dark * 2, w = (i % 2 ? 2.2 : 3.2) * Z * g + dark * 1.4, b = r + 2 - dark; p.tri(Math.cos(a) * b - Math.sin(a) * w, Math.sin(a) * b + Math.cos(a) * w, Math.cos(a) * b + Math.sin(a) * w, Math.sin(a) * b - Math.cos(a) * w, Math.cos(a) * L, Math.sin(a) * L, dark ? RIM : i % 2 ? C[4] : C[5]); }
            p.ring(0, 0, r + dark, (3.4 * Z + dark * 2) * Math.min(1, g), dark ? RIM : C[4]);
          }
          p.ring(0, 0, Math.max(1, r - 0.5), Math.max(1, 1.4 * Z * g), u < 0.12 || t > FOLD ? WHITE : C[6]);
          p.circle(0, 0, 3.4 * Z * g + 1, RIM); p.circle(0, 0, 3.4 * Z * g, u < 0.2 ? WHITE : C[5]);
        }
        const q = (t - FOLD - 0.1) / 0.14; if (q > 0 && q < 1) sparkle(p, 0, 0, 18 * Z * (1 - q) + 2, WHITE, C[5], 1);
        if (o.crit && u < 0.2) sparkle(p, 0, 0, 34 * (1 - u / 0.2) + 5, WHITE, C[6], 1);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

const HEART = [[1, 1, 3], [0.8, 0.88, 2], [0.62, 0.74, 4], [0.5, 0.6, 6], [0.24, 0.3, 1]];   /* crimson rim, a bright line in it, a black heart with an ember deep inside */
export const BLACK_FIRE = {
  meta: meta('Black fire on it', 1.3, 170, 210, 130, {}),
  create(o) {
    const R = new Rng(o.seed || 1), h = Math.min(120, o.h || 80), Z = o.crit ? CRIT_BIG : 1, n = o.crit ? 6 : 4, G = 0.06, DOWN = 0.78, ps = new Particles({ rng: R, sparks: EMBER }), lights = new Lights();
    const fires = Array.from({ length: n }, (_, i) => { const f = (i + 0.5) / n, mid = Math.sin(f * Math.PI); return { x: (f * 2 - 1) * h * 0.2 * Z + R.range(-2, 2), y: h * (0.14 + 0.14 * mid) + (i % 2) * 3, h: h * R.range(0.5, 0.6) * (0.4 + 0.85 * mid) * Z, w: R.range(8.5, 10.5) * (0.6 + 0.5 * mid) * Z, d: R.range(0, 0.08), off: R.range(0, 0.22), n: i * 11 + 3 }; }).sort((a, b) => a.y - b.y);
    const pull = Array.from({ length: 9 }, (_, i) => i / 9 * TAU + R.range(-0.3, 0.3));
    const N = noiseFor(0), licks = [];
    let t = 0, lit = false, next = 0.12;
    const flame = (p, x, y, h, w, sx, seed) => flameTongue(p, x, y, h, w, sx, (rate, s, off) => N(t, rate, s, off), seed, DARK, HEART, 1.5, 3.2);
    return {
      update(dt) {
        t += dt;
        if (t > next && t < DOWN + 0.1) { next += 0.07 / Z; const q = R.pick(fires); licks.push({ x: q.x + R.range(-4, 4), y: q.y - q.h * 0.75, vx: R.range(-16, 16), s: R.range(9, 15) * Z, life: R.range(0.28, 0.42), age: 0, n: R.int(1, 900) }); }   /* a lick breaks off the top and curls away */
        for (const q of licks) { q.age += dt; q.y -= 52 * dt; q.x += (q.vx + Math.sin(q.age * 14 + q.n) * 22) * dt; }
        if (!lit && t >= G) { lit = true; lights.add(0, 0, 52 * Z, EMBER[2], 0.7, 0.3); for (let i = 0; i < 14 * Z; i++) { const a = R.range(0, TAU), v = R.range(60, 170) * Z; ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 30, R.range(0.15, 0.35), EMBER[0], 1); } }
        if (lit && t < DOWN + 0.15 && R.chance(dt * 34 * Z)) { const q = R.pick(fires); ps.spawn(P.STAR, q.x + R.range(-4, 4), q.y - q.h * 0.6, R.range(-14, 14), -R.range(25, 60), R.range(0.3, 0.6), R.pick(EMBER), R.range(0.8, 1.8)); }
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        if (t < G) { const u = 1 - t / G; for (const a of pull) p.circle(Math.cos(a) * 34 * u, Math.sin(a) * 34 * u, 1.2, EMBER[1]); p.glow(0, 0, 24, EMBER[2], 0.6); return; }
        p.glow(0, 0, 34 * Z * (1 - clamp((t - DOWN) / 0.4)), EMBER[3], 0.4);
        for (const q of fires) {
          const u = t - G - q.d; if (u <= 0) continue;
          const g = Math.min(1.15, ease.outBack(clamp(u / 0.15), 2.4)) * (1 - clamp((t - DOWN - q.off) / 0.26)); if (g < 0.06) continue;
          flame(p, q.x, q.y, q.h * g * (0.88 + 0.14 * Math.sin(t * 18 + q.n)), q.w * (0.5 + 0.5 * g), Math.sin(t * 7 + q.n) * 11, q.n);
        }
        for (const q of licks) { const k = 1 - q.age / q.life; if (k > 0) flame(p, q.x, q.y, q.s * k, q.s * 0.3 * k, q.vx * 0.2, q.n); }
        if (o.crit && t < 0.26) sparkle(p, 0, 0, 30 * (1 - (t - G) / 0.2) + 4, WHITE, EMBER[1], 1);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* o.dir: the way it flew */
export const SPEAR_STUCK = {
  meta: meta('A spear of light in it', 1.15, 200, 200, 100, { dir: null }),
  create(o) {
    const R = new Rng(o.seed || 1), d = dirOf(o), Z = o.crit ? CRIT_BIG : 1, L = 64 * Z, BREAK = 0.78, a = Math.atan2(Math.sin(d) * 0.75 + 0.45, Math.cos(d)), ps = new Particles({ rng: R, sparks: SPARKS }), lights = new Lights();   /* it leans down into the body */
    lights.add(0, 0, 46 * Z, C[5], 0.7, 0.25);
    for (let i = 0; i < 12 * Z; i++) { const g = d + R.range(-1, 1), v = R.range(80, 200); ps.spawn(P.SPARK, 0, 0, Math.cos(g) * v, Math.sin(g) * v - 20, R.range(0.15, 0.32), WHITE, 1); }
    let t = 0, off = false;
    return {
      update(dt) {
        t += dt;
        if (t < BREAK && R.chance(dt * 26)) { const [x, y] = along(a, -R.range(0, L), R.range(-2, 2)); ps.spawn(P.STAR, x, y, R.range(-6, 6), -R.range(12, 30), R.range(0.3, 0.55), R.pick([C[4], C[5], WHITE]), R.range(0.8, 1.6)); }
        if (!off && t >= BREAK) { off = true; lights.add(0, 0, 40 * Z, C[5], 0.7, 0.16); for (let i = 0; i < 20 * Z; i++) { const [x, y] = along(a, -R.range(0, L), 0), g = R.range(0, TAU), v = R.range(20, 90); ps.spawn(i % 3 ? P.STAR : P.SPARK, x, y, Math.cos(g) * v, Math.sin(g) * v - 30, R.range(0.2, 0.34), R.pick([C[4], C[5], WHITE]), R.range(1, 2.2)); } }
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        const k = t < BREAK ? 1 : 1 - clamp((t - BREAK) / 0.12), long = t < 0.06 ? 1.35 - 0.35 * t / 0.06 : 1;   /* long as it drives in, then it quivers */
        if (k > 0.05) {
          const g = a + Math.sin(t * 60) * 0.16 * Math.exp(-7 * t), [x, y] = along(a, 7 * Z, 0);
          p.glowLine(x, y, ...along(a, -L, 0), 12 * Z, C[4], 0.5);
          const q = { dot: (u, v, c, al) => p.dot(u + x, v + y, c, al), glow: () => {} };
          spear(q, g, L * long * k, 2 * Z * (0.4 + 0.6 * k));
          if (t < 0.3) { const u = t / 0.3; p.ring(0, 0, (5 + 17 * ease.outCubic(u)) * Z, Math.max(1, 4 * (1 - u)), u < 0.4 ? WHITE : C[5]); }
        }
        if (o.crit && t < 0.2) sparkle(p, 0, 0, 30 * (1 - t / 0.2) + 5, WHITE, C[6], 1);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
