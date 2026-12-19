/* The Toxicologist's Poison flask (Dec 15: "new poison pools that deal damage over time, clearly different from the
   Poacher's"): not a tar puddle but a cloud of poison gas over the pool's circle, the library's Poison cloud
   (nature/poison-cloud.js, its sheets, tongues, plumes and specks, ported as it is) laid in rows across the circle so it
   fills it, violet lit yellow-green from inside, over a violet stain on the ground whose edge glows to show its reach.
   Options: aim.R (the circle, effect px), aim.left (its seconds left).
   Disney's rules: the gas swells out of the broken bottle, overshoots the circle a little and settles back (anticipation,
   squash and stretch, follow-through); the gas is slow and heavy, its specks quick (timing); the plumes twist up and the
   tongues curl over at their tips (arcs). At the end it sinks and thins away. */
import { Rng, cycle, fit, rng, smooth, clamp, ease, TAU, tileNoise, hex } from '../../vendor/pixelfx/core/index.js';
import { softRing, wideDisc } from './wide.js';

const PAL = ['#0e0816', '#24123a', '#3e2056', '#5a3a62', '#6a6a3a', '#96aa30', '#cce040', '#f4ffa0'];
const SEED = 3;
const D = 4;
// sheets of gas, back to front: how tall, how wide, how thick, how much dimmer, how fast their edges flow
const SHEETS = [
  { h: 36, e: 0.84, a: 0.46, dim: 2, flow: 4, n: 2, back: true },
  { h: 26, e: 0.96, a: 0.5, dim: 1, flow: 8, n: 2, back: true },
  { h: 16, e: 1.04, a: 0.56, dim: 0, flow: 8, n: 3, back: false },
];

// tongues creeping out along the floor from the middle: where each one's front is, how tall, how far along
function tongues(sh, si, E, ph) {
  const out = [];
  for (const s of [-1, 1])
    for (let i = 0; i < sh.n; i++) {
      const q = (ph + i / sh.n + si * 0.17 + (s > 0 ? 0.5 / sh.n : 0)) % 1;
      out.push({ s, q, x: s * E * (0.3 + 0.82 * q), h: sh.h * (0.75 - 0.45 * q) });
    }
  return out;
}

// a sheet's height above the floor at x: flat through the middle, falling away at its ends, its top torn by
// noise that flows outward, raised behind each tongue's front
function height(sh, si, E, x, ph, T, seed) {
  const ax = Math.abs(x), env = 1 - smooth(0.5, 1, ax / (E * sh.e)), r = tileNoise(ax * 0.07 - ph * sh.flow, si * 3.7, sh.flow, 0, seed + si);
  let h = sh.h * env * (0.55 + 0.45 * r);
  for (const g of T) {
    const behind = g.s * (g.x - x);
    if (behind < -1.5 || behind > 30) continue;
    h = Math.max(h, g.h * Math.sqrt(Math.max(0, 1 - behind / 30)) * smooth(-1.5, 1.5, behind) * (1 - smooth(0.75, 1, g.q)));
  }
  return h;
}

// one sheet: brightest down at the floor where it's lit from within, darkening to violet toward its torn top,
// streaked in thin layers, a pale rim along its edge
function sheet(p, C, sh, si, E, t, seed) {
  const ph = t / D, T = tongues(sh, si, E, ph), d = sh.dim, X = Math.ceil(E * 1.25);
  for (let x = -X; x <= X; x++) {
    const H = height(sh, si, E, x + 0.5, ph, T, seed);
    if (H < 0.6) continue;
    const top = -Math.round(H);
    for (let y = top; y <= 1; y++) {
      const v = clamp(-y / H), streak = 0.7 + 0.3 * tileNoise(x * 0.05 - ph * sh.flow * Math.sign(x || 1), y * 0.55, sh.flow, 0, seed + 9 + si);
      const lv = v - (streak - 0.7) * 0.6, c = y === top ? C[Math.max(1, 4 - d)] : lv < 0.16 ? C[6 - d] : lv < 0.42 ? C[5 - d] : lv < 0.68 ? C[4 - d] : C[Math.max(1, 3 - d)];
      p.blend(x, y, c, sh.a * (y === top ? 0.65 : (0.6 + 0.4 * (1 - v)) * streak));
    }
  }
  // the tongues' leading edges roll over in curls as they creep forward
  for (const g of T) {
    const k = Math.sin(Math.PI * g.q);
    if (k < 0.15 || g.h < 4) continue;
    const r = 1.8 + g.h * 0.22, cx = g.x - g.s * r * 0.6, cy = -g.h * 0.72, spin = -g.s * g.q * TAU * 2.2;
    // a roll of gas: a thick soft band winding in on itself, lighter along its outer edge
    for (let a = 0; a < 4.6; a += 0.1) {
      const rr = r * (1 - a * 0.12), px = cx + g.s * Math.cos(spin + a) * rr, py = cy + Math.sin(spin + a) * rr, w = 1.6 * (1 - a / 6);
      for (let o = -w; o <= w; o += 0.8) {
        const qx = px + g.s * Math.cos(spin + a) * o, qy = py + Math.sin(spin + a) * o;
        p.blend(qx, qy, o > w * 0.4 ? C[5 - d] : C[4 - d], sh.a * 0.75 * k * (1 - a / 5.5));
      }
    }
  }
}

// plumes: columns that lift off the sheets and twist into ribbons, thinning as they climb
function plumes(p, C, E, t, seed) {
  cycle(t, D, 5, seed, (g) => g.range(2.4, 3.2), (age, L, R) => {
    const u = age / L, x0 = R.range(-0.55, 0.55) * E, rise = R.range(13, 19), len = R.range(34, 48), ph = R.range(0, TAU), amp = R.range(3, 5);
    const head = 14 + rise * age, tail = Math.max(10, head - len), fade = smooth(0, 0.15, u) * (1 - smooth(0.5, 1, u));
    for (let h = tail; h <= head; h += 0.7) {
      const s = (h - tail) / Math.max(1, head - tail), tw = Math.cos(h * 0.22 + age * 2.4 + ph), w = 0.6 + 2.2 * Math.abs(tw) * (1 - s * 0.5);
      const x = x0 + amp * Math.sin(h * 0.12 + age + ph) * (0.4 + s), a = fade * Math.sin(Math.PI * Math.min(1, s * 1.2)) * 0.32;
      for (let o = -w; o <= w; o += 1) p.blend(x + o, -h, tw > 0 ? (Math.abs(o) < w * 0.5 ? C[6] : C[5]) : Math.abs(o) < w * 0.5 ? C[3] : C[2], a);
    }
  });
}

// specks drifting out through the gas with its flow, twinkling
function specks(p, C, E, t, seed) {
  cycle(t, D, 30, seed, (g) => g.range(1.5, 2.6), (age, L, R) => {
    const u = age / L, s = R.sign(), x = s * (R.range(0.05, 0.7) * E + age * R.range(6, 14)), y = -R.range(2, 20) - Math.sin(age * R.range(1.5, 3) + R.next() * TAU) * 2;
    const a = Math.min(1, u * 5) * Math.min(1, (1 - u) * 3) * (0.6 + 0.4 * Math.sin(age * R.range(6, 10) + R.next() * TAU));
    if (a < 0.1) return;
    p.dot(x, y, a > 0.7 ? C[7] : C[6], a * 1.3);
    p.glow(x, y, 4, C[6], 0.3 * a);
  });
}


/* a painter moved to (ox, oy), fainter by k (the gas thinning at the end), for the library's functions */
/* E: half the row's width: each row lies along a bow round the circle's front, and thins into the ground at its foot, so from above it is a mound and not a strip (Dec 19) */
const at = (p, ox, oy, k, E = 1) => ({ blend: (x, y, c, a) => p.blend(x + ox, y + oy - (x / E) ** 2 * E * 0.42, c, Math.min(1, a * k * THICK * (y > -7 ? 0.12 + 0.88 * clamp(-y / 7) : 1))), dot: (x, y, c, a = 1) => p.dot(x + ox, y + oy, c, a * k), glow: (x, y, r, c, a) => p.glow(x + ox, y + oy, r, c, a * k) });
const THICK = 1.9;   /* thicker than the library's: it must read over the busy board */
const TALL = SHEETS.map(sh => ({ ...sh, h: sh.h * 1.5 }));   /* the gas half again as tall as the library's: a mound over a whole circle, not a strip */
/* rows of gas across the circle, back to front: each as wide as the circle there */
const rows = R => [-0.35, 0.1, 0.62].map((f, i) => ({ y: f * R, E: Math.sqrt(Math.max(0, 1 - f * f)) * R * 0.8, seed: SEED + i * 13, t0: i * 1.9 }));

export const TOXIC_CLOUD = {
  meta: { name: 'Poison gas', size: [400, 360], origin: [200, 200], duration: 30, loop: false, fps: 0, options: { aim: null, seed: 1 } },
  create(o) {
    const aim = o.aim || {}, C = fit(PAL.map(hex), 8);
    let t = 0;
    const R = () => aim.R || 60;
    const grow = () => t < 0.45 ? ease.outBack(clamp(t / 0.45)) : 1;          /* swells out, overshoots, settles */
    const sink = () => clamp(Math.min(aim.left ?? 9, 1));                      /* thins and sinks in its last second */
    return {
      update(dt) { t += dt; },
      drawBack(p) {
        const r = R() * grow(), k = sink();
        if (r < 1) return;
        wideDisc(p, 0, 0, r, C[2], 0.5 * k); { const b = (t * 0.6) % 1; softRing(p, 0, 0, r * b, 7, C[5], 0.5 * Math.sin(Math.PI * b) * k); }   /* the ground it poisons, a ripple running out to its edge (Dec 19) */
        p.glow(0, 0, r * 1.1, C[2], 0.9 * k); p.glow(0, 0, r * 0.8, C[3], 0.5 * k); p.glow(0, 0, r * 0.6, C[5], 0.3 * k);   /* the stain on the ground, lit from inside */
        softRing(p, 0, 0, r, 6, C[6], 0.6 * k * (0.8 + 0.2 * Math.sin(t * 3)));   /* its reach, glowing */
        p.ring(0, 0, r, 2, C[6], k);
        for (const w of rows(r)) {
          const q = at(p, 0, w.y, k, w.E), pulse = 0.85 + 0.15 * Math.sin((TAU * (t + w.t0) * 2) / D);
          for (let x = -w.E; x <= w.E; x += 22) q.glow(x, -3, 26, C[5], 0.12 * pulse * k * (1 - Math.abs(x) / (w.E * 1.3 + 1)));
          TALL.forEach((sh, i) => sh.back && sheet(q, C, sh, i, w.E, t + w.t0, w.seed));
        }
      },
      draw(p) {
        const r = R() * grow(), k = sink();
        if (r < 1) return;
        for (const w of rows(r)) {
          const q = at(p, 0, w.y, k, w.E);
          plumes(q, C, w.E, t + w.t0, w.seed * 7 + 2);
          TALL.forEach((sh, i) => !sh.back && sheet(q, C, sh, i, w.E, t + w.t0, w.seed));
          specks(q, C, w.E, t + w.t0, w.seed * 11 + 5);
        }
      },
    };
  },
};
