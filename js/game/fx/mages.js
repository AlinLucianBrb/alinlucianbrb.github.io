/* What the Mage and his forms leave on whoever they hit, and the Fire Mage's fire running out over the ground (Dec 20: every
   hero as good as the Warlock, the Summoner and the Priest: one strong colour, a shot you can follow, something that stays on
   the enemy, an ultimate whose whole reach shows). Built from the pieces their shots are made of (fx/shots.js: the fireball,
   the ice shard, the spark; the library's flame tongues and ice crystals).
   - TRIPLE_MARK: the Mage's: fire, ice and lightning circling the enemy, each dragging a thick ribbon of its colour.
   - ICE_CRUST: the Cold Mage's: crystals bursting out of the enemy's body, standing a moment, then cracking off.
   - FIRE_WAVE: a wall of flame running out to o.R: the Fire Mage's explosion to its reach, or the Inferno over the whole map
     (o.speed, px/s; o.big).
   Disney's rules: the three start pinched at the body, the crystals from a white crack, the wave from a hot point
   (anticipation); they spring out past their place and settle (squash and stretch); the three draw back in and pop, the
   crystals crack off and fall, the flames on the wave's edge burn down after it stopped (follow-through); quick out, slower
   away (timing); the three circle, shards and embers fly on arcs (arcs). Nothing fades to dots: things shrink away. */
import { Particles, Lights, P, Rng, sparkle, ease, clamp, noise, hex, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG, CRIT_MORE } from './crit-look.js';
import { flameTongue, hotFirst, noiseFor, LAYERS } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { FIRE, ICE, SPARK, shape, fireball, iceShard, spark } from './shots.js';
import { eachBand, softRing } from './wide.js';
import { darkFlame, DARK } from './oath.js';
import { SURGE } from './totems.js';

const meta = (name, duration, w, h, oy, options) => ({ name, size: [w, h], origin: [w / 2, oy], duration, loop: false, fps: 30, options: { ...options, seed: 1 } });
const RIBBON = [[FIRE[7], FIRE[6], FIRE[5], FIRE[4], FIRE[3]], [ICE[7], ICE[6], ICE[5], ICE[4], ICE[3]], [WHITE, SPARK[6], SPARK[4], SPARK[3], SPARK[2]]];
const NF = noiseFor(0), HOT = hotFirst(FIRE), HELL_W = ['#fff6d0', '#ffb070', '#ff6a3a', '#c2361f', '#7a1f2a'].map(hex);   /* the Infernalist's redder fire */

/* (0, 0): the middle of the body; h: its height (effect px) */
export const TRIPLE_MARK = {
  meta: meta('Fire, ice and lightning circle it', 1.15, 150, 150, 75, { h: 80, crit: false }),
  create(o) {
    const R = new Rng(o.seed || 1), Z = o.crit ? CRIT_BIG : 1, RX = 31 * Z, RY = 12 * Z, IN = 0.9, END = 1.02, ps = new Particles({ rng: R, sparks: [WHITE, SPARK[5], SPARK[3]] }), lights = new Lights(), a0 = R.range(0, TAU);
    let t = 0, popped = false;
    const size = at => (at < 0.18 ? ease.outBack(at / 0.18, 2.4) : at > IN ? Math.max(0, 1 - ease.inQuad(clamp((at - IN) / (END - IN)))) : 1);
    const spot = (k, at) => { const b = a0 + k * TAU / 3 + at * 10 - at * at * 2, s = size(Math.max(0, at)); return [Math.cos(b) * RX * s, (k - 1) * 14 * Z * s + Math.sin(b) * RY * s, Math.sin(b), b]; };   /* they slow as they go round */
    const half = (p, front) => {
      if (t >= END) return;
      for (let k = 0; k < 3; k++) {
        const LEN = 0.17 * Math.min(1, t / 0.2), N = 20; let was = null;
        for (let i = 0; i <= N; i++) {
          const f = i / N, [x, y, z] = spot(k, t - f * LEN), w = Math.max(1, Math.round(8 * Z * (1 - f) * size(t)));
          if ((z > 0) !== front) { was = null; continue; }
          if (was) for (let q = 0; q < w; q++) p.line(was[0], was[1] + q - w / 2, x, y + q - w / 2, RIBBON[k][Math.min(4, Math.floor(f * 3.5) + (q === 0 || q === w - 1 ? 1 : 0))]);
          was = [x, y];
        }
        const [x, y, z, b] = spot(k, t), B = 1.8 * Z * Math.max(0.3, size(t)), a = Math.atan2(Math.cos(b) * RY, -Math.sin(b) * RX);
        if ((z > 0) !== front) continue;
        if (k === 0) fireball(p, x, y, a, t, B); else if (k === 1) iceShard(p, x, y, a, B); else { spark(p, x, y, a, t, o.seed || 1, B * 1.3); p.circle(x, y, 2 * Z, WHITE); p.glow(x, y, 10 * Z, SPARK[3], 0.6); }
      }
    };
    return {
      update(dt) {
        t += dt;
        if (t < IN && R.chance(dt * 40)) { const k = R.int(0, 2), [x, y] = spot(k, t); ps.spawn(k === 0 ? P.EMBER : k === 1 ? P.FLAKE : P.SPARK, x, y, R.range(-20, 20), R.range(-35, 5), R.range(0.2, 0.4), RIBBON[k][1], R.range(1, 2)); }
        if (!popped && t >= END) {
          popped = true; lights.add(0, 0, 44 * Z, SPARK[3], 0.8, 0.14);
          for (let i = 0; i < 18 * Z; i++) { const a = R.range(0, TAU), v = R.range(60, 150); ps.spawn(i % 3 === 1 ? P.FLAKE : P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v, 0.12, RIBBON[i % 3][1], R.range(1, 2.2)); }
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { half(p, false); },
      draw(p) { half(p, true); if (t >= END) sparkle(p, 0, 0, 16 * Z * (1 - (t - END) / 0.13) + 2, WHITE, SPARK[4], 1); if (o.crit && t < 0.2) sparkle(p, 0, 0, 24 * (1 - t / 0.2) + 4, WHITE, FIRE[6], 1); ps.draw(p, 'front'); lights.draw(p); },
    };
  },
};

/* a long crystal from its root (x, y) along a: a white edge, a lit face, a dark face */
function prism(p, x, y, a, len, w, flash) {
  if (len < 2) return;
  shape(p, x, y, a, [-1, len + 1, -w - 2, w + 2], (u, v) => {
    if (u < 0 || u > len) return 0;
    const h = w * (u < len * 0.62 ? 0.7 + 0.3 * u / (len * 0.62) : 1 - (u - len * 0.62) / (len * 0.38)); if (Math.abs(v) > h + 0.4) return 0;
    const e = v / Math.max(0.6, h);
    return flash || u > len - 2 ? WHITE : e < -0.62 ? WHITE : e < -0.1 ? ICE[6] : e < 0.2 ? ICE[7] : e < 0.65 ? ICE[4] : ICE[3];
  }, ICE[1]);
}
export const ICE_CRUST = {
  meta: meta('Ice stands out of it', 1.35, 170, 190, 85, { h: 80, crit: false }),
  create(o) {
    const R = new Rng(o.seed || 1), h = Math.min(120, o.h || 80), Z = o.crit ? CRIT_BIG : 1, CRACK = 0.82, n = o.crit ? 9 : 7, ps = new Particles({ rng: R, haze: ICE[4] }), lights = new Lights();
    const spikes = Array.from({ length: n }, (_, i) => { const s = i % 2 ? 1 : -1, f = i / (n - 1), y = h * (0.36 - 0.6 * f); return { x: s * R.range(5, 10), y, a: s > 0 ? -0.15 - f * 0.9 + R.range(-0.2, 0.2) : Math.PI + 0.15 + f * 0.9 + R.range(-0.2, 0.2), len: R.range(15, 25) * Z, w: R.range(3, 4.4) * Z, at: 0.02 + R.range(0, 0.1), vx: 0, vy: 0, va: 0, dx: 0, dy: 0 }; });
    let t = 0, off = false;
    return {
      update(dt) {
        t += dt;
        if (!off && t >= CRACK) {
          off = true; lights.add(0, 0, 46 * Z, ICE[4], 0.8, 0.16);
          for (const s of spikes) { s.vx = Math.cos(s.a) * R.range(40, 110); s.vy = Math.sin(s.a) * 60 - R.range(50, 110); s.va = R.range(-10, 10); }
          for (let i = 0; i < 16 * Z; i++) { const a = R.range(0, TAU), v = R.range(40, 120); ps.spawn(P.FLAKE, R.range(-10, 10), R.range(-h * 0.3, h * 0.3), Math.cos(a) * v, Math.sin(a) * v - 20, R.range(0.2, 0.42), R.pick([WHITE, ICE[6], ICE[5]]), R.range(1, 2.4)); }
        }
        if (off) for (const s of spikes) { s.vy += 420 * dt; s.dx += s.vx * dt; s.dy += s.vy * dt; s.a += s.va * dt; }
        ps.update(dt); lights.update(dt);
      },
      drawBack() {},
      draw(p) {
        p.glow(0, 0, 36 * Z * clamp(t / 0.1) * (off ? Math.max(0, 1 - (t - CRACK) / 0.2) : 1), ICE[4], 0.35);
        for (const s of spikes) {
          const u = (t - s.at) / 0.13; if (u <= 0) continue;
          const g = off ? Math.max(0, 1 - (t - CRACK) / 0.46) : u < 1 ? ease.outBack(u, 2.6) : 1;
          prism(p, s.x + s.dx, s.y + s.dy, s.a, s.len * g, s.w * Math.sqrt(g), u < 0.5 || (t > CRACK - 0.05 && t < CRACK + 0.02));
        }
        if (o.crit && t < 0.2) sparkle(p, 0, 0, 26 * (1 - t / 0.2) + 4, WHITE, ICE[5], 1);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* (0, 0): where it starts, on the ground. o.speed 0: it runs out in RUN seconds. o.dark: the Heretic's black fire, rimmed in crimson */
export const FIRE_WAVE = {
  meta: meta('A wave of flame', 1.6, 200, 220, 120, { R: 70, speed: 0, big: false, crit: false, dark: false, hell: false }),
  create(o) {
    const Rg = new Rng(o.seed || 1), W = o.dark ? [DARK[0], DARK[1], DARK[2], DARK[4], DARK[6]] : o.hell ? HELL_W : [FIRE[7], FIRE[6], FIRE[5], FIRE[4], FIRE[2]], LIT = o.dark ? DARK[2] : FIRE[4], R = o.R || 70, WAIT = 0.05, RUN = o.speed ? R / o.speed : 0.2, HOLD = o.big ? 0 : 0.14, DOWN = 0.36, END = WAIT + RUN + HOLD, TH = (o.big ? 34 : o.hell ? 24 : 11) * (o.crit ? CRIT_BIG : 1), ps = new Particles({ rng: Rg, sparks: o.dark ? DARK.slice(0, 4) : [WHITE, FIRE[6], FIRE[5], FIRE[4]] });
    const n = o.big ? 46 : (o.hell ? 10 : 0) + (o.crit ? Math.round(13 * CRIT_MORE) : 13), tongues = Array.from({ length: n }, (_, i) => ({ a: (i + Rg.range(-0.3, 0.3)) / n * TAU, h: Rg.range(16, 30) * (o.big || o.hell ? 1.5 : 0.9) * (o.crit ? CRIT_BIG : 1), w: Rg.range(4, 6) * (o.big ? 1.5 : 1), out: Rg.range(0, 0.3), n: i * 5 + 1 })).sort((a, b) => Math.sin(a.a) - Math.sin(b.a));
    let t = 0;
    const at = () => R * (o.speed ? clamp((t - WAIT) / RUN) : ease.outCubic(clamp((t - WAIT) / RUN))), away = () => 1 - clamp((t - END) / DOWN);
    return {
      update(dt) {
        t += dt; const r = at();
        if (t > WAIT && t < END) for (let i = 0; i < (o.big ? 5 : 2); i++) { const a = Rg.range(0, TAU); ps.spawn(o.dark ? P.STAR : P.EMBER, Math.cos(a) * r, Math.sin(a) * r - 4, Math.cos(a) * 40, -Rg.range(40, 90), Rg.range(0.35, 0.7), o.dark ? Rg.pick(DARK.slice(0, 4)) : 0, 1); }
        ps.update(dt);
      },
      drawBack(p) {
        if (t < WAIT) { p.glow(0, 0, 26 * t / WAIT, LIT, 0.8); return; }
        const r = at(), k = away(), th = TH * Math.min(1, r / 24) * k; if (k <= 0 || r < 3) return;
        const cx = p.toX(0, 0), cy = p.toY(0, 0), boil = Math.floor(t * 20);
        eachBand(p, 0, 0, Math.max(0, r - th * 1.6), r, (x, y, d) => {   /* white at its front, red where it burns out, its back torn into flames */
          const an = Math.atan2(y - cy, x - cx), q = (r - d) / th - Math.abs(noise(an * (o.big ? 34 : 12) + 50, boil)) * 0.55; if (q > 1) return;
          p.blendPx(x, y, q < 0.12 ? W[0] : q < (o.dark ? 0.22 : 0.34) ? W[1] : q < (o.dark ? 0.42 : 0.58) ? W[2] : q < (o.dark ? 0.58 : 0.8) ? W[3] : W[4], 1);
        });
        softRing(p, 0, 0, r, o.big ? 22 : 12, LIT, 0.5 * k);
      },
      draw(p) {
        const r = at(), N = (rate, seed, off) => NF(t, rate, seed, off); if (t < WAIT) return;
        for (const q of tongues) {   /* flames standing on its edge */
          const g = Math.min(1, (t - WAIT) / 0.1) * (1 - clamp((t - END + 0.08 - q.out * 0.4) / DOWN)), x = Math.cos(q.a) * r * 0.97, y = Math.sin(q.a) * r * 0.97;
          if (g > 0.05 && o.dark) darkFlame(p, x, y, q.h * g * (0.85 + 0.15 * Math.sin(t * 19 + q.n)), q.w * (0.5 + 0.5 * g), Math.cos(q.a) * -5, t, q.n);
          else if (g > 0.05) flameTongue(p, x, y, q.h * g * (0.85 + 0.15 * Math.sin(t * 19 + q.n)), q.w * (0.5 + 0.5 * g), Math.cos(q.a) * -5, N, q.n, HOT, LAYERS, 0.6, 1.4);
        }
        ps.draw(p, 'front');
      },
    };
  },
};

/* Dec 21 night (CLOUD-TASKS 5): the Fire Mage's explosion to its reach, built like the Totemist's fire ring that he called an
   improvement (fx/totems.js SURGE 'flame'): one band running out flat over the floor, flat flames pointing out, a warm tint
   inside, a crisp rim closing into a circle. The Infernalist's hellfire (o.hell) keeps its own wall (FIRE_WAVE). */
export const FIRE_RING = {
  meta: { ...SURGE.meta, name: 'Fire ring', options: { R: 70, crit: false, hell: false, seed: 1 } },
  create(o) { return o.hell ? FIRE_WAVE.create(o) : SURGE.create({ ...o, kind: 'flame', n: 2, top: 0, part: 'all' }); },
};
