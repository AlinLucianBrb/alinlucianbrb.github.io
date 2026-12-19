/* The Poacher's poison (Dec 15: "a poisonous shot that should leave a trail of poison as it flies and on impact it should
   have a visual clue regarding the aoe damage from the burst of the poison"; the ultimate's traps "a pool of boiling poison
   that when stepping on it explodes").
   Built from the library's Toxic puddle (the black tar lit from inside by chartreuse veins, the glowing rim, the oily
   sheen, the glossy bubbles that dome, stretch and pop in a ripple ring, the vapour ribbons that curl up and fray) and its
   Acid splash (the crown, the spikes shedding beads, the drops, the steam wisps), seen from above for our board.
   - POISON_POOL: the trap: the library's Toxic puddle itself (its lens of tar seen from our low angle; Dec 15: the
     top-down disc first tried "looked weird"). aim: W, half its width, R, how far its blast reaches (effect px); left.
   - POISON_BLAST: the trap going off. o.R: how far it reaches. The pool heaves up (anticipation), bursts in a crown, a
     ring of poison races out to exactly its reach and holds there a moment (the area it hurt), gas rolls out to it, beads
     fly on arcs and splat, steam curls up after (follow-through).
   - RING: the ring of a burst's reach, also used by the arrow's burst (cues.js TOXIC_BURST). */
import { Lights, P, Rng, fit, rand, smooth, ease, clamp, mix, hex, tileNoise, cycle, fly, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { softRing, wideDisc } from './wide.js';
import { FLOOR, WRAP, FloorParticles } from './floor.js';

/* the library Toxic puddle's colours */
export const TAR = fit(['#06070a', '#0c100c', '#141a10', '#1e2814', '#2e3c18', '#5a7a1c', '#a6d42a', '#ecff86'], 8);
const SHEEN = fit(['#2a1648', '#5a2e8e', '#1e7a86', '#6adccc'], 4);
const GREY = hex('#b4b8ae');

/* a vapour ribbon (Toxic puddle): curls up, lit green low down, greying and fraying into wisps as it climbs */
export function ribbon(p, x0, y0, age, life, R, k) {
  const u = age / life, len = R.len, rise = R.rise, amp = R.amp, w = R.w, ph = R.ph;
  const head = rise * age, tail = Math.max(0, head - len), fray = smooth(0.35, 0.85, u), fade = smooth(0, 0.12, u) * (1 - smooth(0.5, 1, u)) * k;
  if (fade < 0.02) return;
  const n = fray > 0.05 ? 3 : 1;
  for (let h = tail; h <= head; h += 0.5) {
    const s = (h - tail) / Math.max(1, head - tail), cx = x0 + amp * Math.sin(h * w + ph + age * 1.6) * (0.3 + s), y = y0 - h, a = fade * Math.sin(Math.PI * s) * 0.45;
    const lit = Math.max(0, 1 - h / 22) * (1 - 0.6 * fray), VAP = mix(GREY, TAR[6], 0.75 * lit);
    for (let q = 0; q < n; q++) {
      const off = n === 1 ? 0 : fray * s * (q - 1) * 3 + fray * 2.5 * Math.sin(h * (0.35 + q * 0.17) + ph * (q + 1) + age * 2);
      p.blend(cx + off, y, VAP, a * (n === 1 ? 1 : 0.65 - 0.25 * fray) * (0.8 + 0.4 * lit));
    }
  }
}
const newRibbon = (R, x, y, t0) => ({ x, y, t0, life: R.range(1.4, 2.2), len: R.range(12, 20), rise: R.range(10, 15), amp: R.range(1.5, 3.5), w: R.range(0.18, 0.3), ph: R.range(0, TAU) });

/* the ring of a burst's reach: a ripple of poison racing flat over the ground out to r (the pop ring of the puddle's
   bubbles, big), white at its front, holding at r for a moment, then breaking into beads and sinking in. u: 0..1 its time */
export function reachRing(p, r, u, k = 1) {
  const go = 0.4, hold = 0.65, rr = r * (u < go ? ease.outCubic(u / go) : 1), al = u < hold ? 1 : 1 - (u - hold) / (1 - hold);
  if (al <= 0) return;
  const n = Math.max(24, Math.round(rr * 1.6));
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (u > hold && rand(i, 3, 7) < (u - hold) / (1 - hold)) continue;   /* breaking into beads */
    const c = u < go * 0.5 ? WHITE : u < hold ? TAR[7] : TAR[6];
    p.dot(x, y, c, al * k);
    for (let q = 1; q < 5 * (1 - u * 0.7); q++) p.dot(x * (1 - q / rr), y * (1 - q / rr), q < 2 ? TAR[7] : q < 4 ? TAR[6] : TAR[5], al * (1 - q * 0.12) * k);
  }
  wideDisc(p, 0, 0, rr - 3, TAR[5], 0.34 * al * k);   /* the ground it poisons, washed in green */
  softRing(p, 0, 0, rr, 4, TAR[6], 0.35 * al * k);
}

/* ---- the library's Toxic puddle, as it is (its shape and look: a heavy lens of tar lying on the ground, seen from our
   low angle). surf, puddle and boil are its surf, pool and bubbles, with the width given (W) and its own looping clock. ---- */
const PD = 4;   /* its loop, seconds */
function surf(x, W, t) {
  const d = Math.min(1, Math.abs(x) / W), ph = TAU * t / PD;
  const lens = Math.sqrt(1 - d * d) * 6.6 + (d > 0.8 ? 1.6 * smooth(0.8, 0.9, d) : 0), swell = Math.max(0, Math.sin(x * 0.09 - ph)) ** 6 * 1.2 + Math.max(0, Math.sin(x * 0.06 + ph * 2 + 1)) ** 8 * 0.9;
  return -Math.round(lens + swell * (1 - d));
}
function puddle(p, C, Sh, W, t, seed, al) {
  const ph = t / PD;
  for (let x = Math.floor(-W - 1); x <= Math.ceil(W + 1); x++) {
    const d = Math.abs(x + 0.5) / W;
    if (d > 1.03) continue;
    const top = surf(x + 0.5, W, t), oil = 0.6 * tileNoise(x * 0.08, ph * 4, 0, 4, seed) + 0.6 * tileNoise(x * 0.11 - ph * 4, 1, 4, 0, seed + 1), hue = tileNoise(x * 0.05, ph * 2 + 7, 0, 2, seed + 3);
    for (let y = top; y <= 2; y++) {
      if ((y === 2 && d > 0.75) || (y === 1 && d > 0.9)) continue;
      let c;
      if (d > 0.93 && y <= 0) c = y === top ? C[7] : C[6];
      else if (y === top) {
        const glint = Math.abs(((x * 0.07 - ph * 3) % 1 + 1) % 1 - 0.5) < 0.012 || rand(x, Math.floor(t * 10)) < 0.015;
        c = glint ? WHITE : oil > 0.55 ? (hue > 0 ? Sh[3] : Sh[2]) : oil > 0.15 ? (hue > 0 ? Sh[1] : C[5]) : C[5];
        if (glint) p.light(x, y, C[7], 0.5 * al);
      } else if (y === top + 1) c = oil > 0.4 ? Sh[0] : C[3];
      else if (y >= 1) c = C[0];
      else {
        const pulse = 0.5 + 0.5 * Math.sin(TAU * t / PD + x * 0.03), v = Math.abs(tileNoise(x * 0.09, y * 0.75 + ph * 4, 0, 4, seed + 7) + 0.2 * Math.sin(TAU * t * 2 / PD + x * 0.15)), w = 0.6 + 0.6 * pulse;
        c = v < 0.035 * w ? C[7] : v < 0.08 * w ? C[6] : v < 0.14 * w ? C[4] : C[1];
        if (v < 0.08 * w) p.light(x, y, C[6], (0.25 + 0.3 * pulse) * al);
      }
      p.dot(x, y, c, al);
    }
    if (d > 0.9 && d <= 1.03) p.dot(x, top - 1, C[1], al);
  }
  for (const s of [-1, 1]) for (let k = 1; k <= 6; k++) p.dot(s * (W + k), 0, k < 3 ? C[6] : C[5], (1 - k / 7) * al);
}
function boil(p, C, Sh, W, t, seed, rate) {
  cycle(t, PD, Math.round(8 * rate), seed, (g) => g.range(2.4, 3.2) / rate, (age, L, R) => {
    const swell = R.range(1, 1.6) / rate, x = R.range(-0.7, 0.7) * W, rmax = R.range(4.5, 8) * Math.min(1, W / 42 + 0.25), sy = surf(x, W, t) + 0.5;
    if (age < swell) {
      const k = age / swell, st = smooth(0.65, 1, k), gr = ease.outCubic(Math.min(1, k * 1.3)), rx = rmax * gr * (1 - 0.18 * st), ry = rmax * gr * (1 + 0.5 * st);
      const X = Math.round(x), Y = Math.round(sy), inner = 0.35 + 0.65 * k;
      for (let j = -Math.ceil(ry) - 1; j <= 0; j++)
        for (let i = -Math.ceil(rx) - 1; i <= Math.ceil(rx) + 1; i++) {
          const dd = Math.hypot(i / Math.max(0.6, rx), j / Math.max(0.6, ry));
          if (dd > 1.1) continue;
          let c;
          if (dd > 0.9) c = C[0];
          else if (dd < 0.55 * inner && j > -ry * 0.75) c = dd < 0.3 * inner ? C[6] : C[5];
          else if (dd < 0.8 * inner) c = C[4];
          else c = j < -ry * 0.5 ? C[2] : C[3];
          p.px(X + i, Y + j, c);
        }
      if (rx > 1.8) for (let a = 3.5; a < 4.7; a += 0.16) p.px(X + Math.cos(a) * rx * 0.68, Y + Math.sin(a) * ry * 0.68, a < 3.9 ? Sh[3] : a < 4.3 ? C[7] : Sh[1]);
      if (rx > 1.2) p.px(X - Math.round(rx * 0.35), Y - Math.round(ry * 0.62), WHITE), p.px(X - Math.round(rx * 0.35) + 1, Y - Math.round(ry * 0.62), C[7]);
      p.glow(x, sy - ry * 0.5, 7 + rx * 1.4, C[6], (0.2 + 0.35 * st) * gr);
      return;
    }
    const e = age - swell;
    if (e < 0.3) {
      const k = e / 0.3, rr = 2 + 14 * ease.outCubic(k);
      for (let a = 0; a < TAU; a += 0.5 / rr) {
        const rx2 = x + Math.cos(a) * rr, ry2 = sy + Math.sin(a) * rr * WRAP;
        if (Math.abs(rx2) < W * 0.95) p.dot(rx2, ry2, k < 0.4 ? WHITE : k < 0.7 ? C[7] : C[6], (1 - k) * 1.4);
      }
      softRing(p, x, sy, rr, 3, C[6], 0.35 * (1 - k));
      if (e < 0.1) p.glow(x, sy - 2, 18, C[6], 0.7 * (1 - e / 0.1));
    }
    for (let j = 0; j < 7; j++) {
      const vx = (rand(j, seed, Math.round(x * 10)) - 0.5) * 80, vy = -45 - rand(j, seed + 3, Math.round(x * 10)) * 70, [dx, dy] = fly(x, sy - 2, vx, vy, e, 420);
      if (dy < sy && e < 0.6) { p.px(dx, dy, C[1]); p.px(dx, dy - 1, j & 1 ? Sh[3] : C[6]); }
    }
    ribbon(p, x, sy - 2, e, L - swell, libRibbon(R), 0.9);
  });
}
const libRibbon = R => ({ len: R.range(16, 26), rise: R.range(9, 14), amp: R.range(2, 4.5), w: R.range(0.18, 0.3), ph: R.range(0, TAU) });

/* The trap: the library's Toxic puddle, as it is, sized to the trap; boiling harder than the library's (a trap waiting to
   go off). It drops in as a gob that splats out past its size and settles (anticipation, squash, follow-through); a faint
   ring of beads round it marks how far it will burst; it thins away in its last second. aim: W (half its width), R (its
   reach), left. */
export const POISON_POOL = {
  meta: { name: 'Poison pool', size: [200, 200], origin: [100, 120], duration: 600, loop: false, fps: 0, options: { aim: null, seed: 2 } },
  create(o) {
    const aim = o.aim || {}, seed = o.seed || 2, DROP = 0.18;
    let t = 0;
    const W = () => aim.W || 28, al = () => clamp((aim.left === undefined ? 9 : aim.left) / 0.8);
    const size = () => { const u = (t - DROP) / 0.35; return u < 1 ? ease.outBack(clamp(u), 2.2) : 1; };
    return {
      update(dt) { t += dt; },
      drawBack(p) {
        if (t < DROP) return;
        const w = W() * size(), tt = t % PD, A = al();
        p.glow(0, -3, w * 1.4, TAR[5], 0.45 * A); p.glow(0, -14, w * 1.2, TAR[6], 0.24 * A);   /* the light from inside it */
        for (const s of [-1, 1]) p.glow(s * w, -1, 12, TAR[6], 0.35 * A);
        const u = (t - DROP) / 0.35;
        if (aim.R && u > 0.8) {   /* how far it will burst: a faint ring of beads, slowly turning */
          const r = aim.R, n = Math.round(r * 0.7), k0 = clamp((u - 0.8) / 0.8);
          for (let i = 0; i < n; i += 2) { const a = i / n * TAU + t * 0.3, k = 0.5 + 0.5 * Math.sin(t * 3 + i * 0.9); for (let q = 0; q < 3; q++) p.dot(Math.cos(a) * (r - q), Math.sin(a) * (r - q), q === 0 && k > 0.6 ? TAR[7] : TAR[6], (0.55 + 0.45 * k) * A * k0 * (1 - q * 0.25)); }
          const beat = (t * 0.55) % 1;   /* a ripple of green runs out to it now and then: it is live, and this far */
          wideDisc(p, 0, 0, r, TAR[5], 0.1 * A * k0); softRing(p, 0, 0, w * 0.6 + (r - w * 0.6) * beat, 7, TAR[6], 0.45 * Math.sin(Math.PI * beat) * A * k0);
        }
        puddle(p, TAR, SHEEN, w, tt, seed, A);
      },
      draw(p) {
        if (t < DROP) {   /* the gob falling into place, stretched by its fall */
          const k = t / DROP, y = -50 * (1 - k * k);
          p.ellipse(0, y, 3, 4 + 3 * k, TAR[6]); p.dot(-1, y - 2, TAR[7]); p.glow(0, y, 12, TAR[6], 0.5);
          return;
        }
        if (t < DROP + 0.12) { const k = (t - DROP) / 0.12; p.glow(0, -3, 30, TAR[7], 0.6 * (1 - k)); }   /* the splat's flash */
        if (al() > 0.3) boil(p, TAR, SHEEN, W() * size(), t % PD, seed * 7 + 1, 1.6);
      },
    };
  },
};

/* the trap going off: the pool heaves up and bursts into a crown (Acid splash), the poison races out to its reach and
   holds there, gas rolls out, beads fly and splat, steam curls after */
export const POISON_BLAST = {
  meta: { name: 'Poison blast', size: [260, 240], origin: [130, 150], duration: 1.4, loop: false, fps: 30, options: { R: 57, big: false, seed: 1 } },
  create(o) {
    const Rg = new Rng(o.seed || 1), R0 = o.R || 57, Z = o.big ? 1.3 : 1, HEAVE = 0.08;
    const ps = new FloorParticles({ rng: Rg, ground: () => 0, sparks: [TAR[7], TAR[6], TAR[5], TAR[4]] }), lights = new Lights();
    const spikes = Array.from({ length: 14 }, (_, i) => ({ a: i / 14 * TAU + Rg.range(-0.18, 0.18), h: Rg.range(8, 18) * Z, r: Rg.range(0.85, 1.12) }));
    const beads = Array.from({ length: Math.round(16 * Z) }, () => { const a = Rg.range(0, TAU), d = Rg.range(0.5, 1) * R0, T = Rg.range(0.35, 0.55); return { a, d, T, h: Rg.range(30, 60) * Z, splat: false }; });
    const ribbons = [];
    let t = 0, blown = false;
    return {
      update(dt) {
        t += dt; ps.update(dt); lights.update(dt);
        if (!blown && t >= HEAVE) {
          blown = true;
          lights.add(0, -6, 30 * Z, WHITE, 0.7, 0.08); lights.add(0, -8, R0 * 1.2, TAR[6], 0.6, 0.5);
          for (let i = 0; i < 18 * Z; i++) { const a = Rg.range(0, TAU), v = Rg.range(0.5, 1) * R0 * 1.6; ps.spawn(P.SMOKE, Math.cos(a) * 4, Math.sin(a) * 4 - 4, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.5, 0.8), Rg.pick([TAR[5], TAR[6], TAR[6]]), Rg.range(5, 9) * Z, 0.02); }   /* gas rolling out to its reach */
          for (let i = 0; i < 10 * Z; i++) { const a = -Math.PI / 2 + Rg.range(-1.3, 1.3), v = Rg.range(120, 240); ps.spawn(P.SPARK, 0, -4, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.15, 0.3)); }
          for (let i = 0; i < 6; i++) ribbons.push(newRibbon(Rg, Rg.range(-0.5, 0.5) * R0, Rg.range(-0.4, 0.4) * R0, t + Rg.range(0.1, 0.4)));
        }
      },
      drawBack(p) {
        if (t < HEAVE) return;
        const b = t - HEAVE;
        p.glow(0, 0, R0 * (0.6 + 0.5 * ease.outCubic(clamp(b / 0.3))), TAR[5], 0.35 * (1 - clamp(b / 1.1)));   /* the light of the poison on the ground */
        reachRing(p, R0, clamp(b / 0.75), 1);   /* the area it hurt */
        ps.draw(p, 'back');   /* the gas rolling out */
        for (const s of beads) if (s.splat && b < s.T + 0.5) { const k = (b - s.T) / 0.5; p.ellipse(Math.cos(s.a) * s.d, Math.sin(s.a) * s.d, 2 + k, 1.5 + k * 0.5, k < 0.3 ? TAR[7] : TAR[5], 1 - k); }
      },
      draw(p) {
        if (t < HEAVE) {   /* the pool heaves up: a bright dome swelling, squashed wide (anticipation) */
          const k = t / HEAVE, rx = (14 + 6 * k) * Z, ry = (5 + 8 * k) * Z;
          p.ellipse(0, -ry * 0.5, rx, ry, TAR[5]); p.ellipse(0, -ry * 0.7, rx * 0.6, ry * 0.6, TAR[6]); p.dot(-rx * 0.3, -ry, WHITE);
          p.glow(0, -6, 30 * Z, TAR[6], 0.6 * k);
          return;
        }
        const b = t - HEAVE;
        if (b < 0.28) {   /* the crown: a cup wall rising round the burst, spikes off its rim with beads on their tips */
          const r = (8 + 16 * ease.outCubic(clamp(b / 0.16))) * Z, h = 10 * Z * Math.sin(Math.PI * clamp(b / 0.26)), sk = Math.sin(Math.PI * Math.pow(clamp((b - 0.015) / 0.26), 0.6));
          for (const back of [true, false]) {
            for (let x = Math.floor(-r); x <= Math.ceil(r); x++) {
              const c = (x + 0.5) / r; if (Math.abs(c) > 1) continue;
              const e = Math.sqrt(1 - c * c), yb = (back ? -r : r) * 0.35 * e, hh = h * (0.75 + 0.25 * e);
              for (let y = Math.floor(yb - hh); y <= Math.round(yb); y++) { if (y === Math.floor(yb - hh)) p.px(x, y, back ? TAR[5] : c < 0.1 ? TAR[7] : TAR[6]); else p.blend(x, y, TAR[(c < -0.25 ? 5 : c > 0.45 ? 3 : 4) - (back ? 1 : 0)], back ? 0.55 : 0.7); }
            }
            for (const s of spikes) {
              if ((Math.sin(s.a) < 0) !== back) continue;
              const rr = r * s.r, bx = Math.cos(s.a) * rr, by = Math.sin(s.a) * rr * FLOOR - h, tx = bx + Math.cos(s.a) * s.h * sk * 0.55, ty = by - s.h * sk;
              p.line(bx, by, tx, ty, back ? TAR[4] : TAR[6]); p.px(tx, ty - 1, back ? TAR[5] : TAR[7]);
            }
          }
          if (b < 0.06) p.glow(0, -6, 40 * Z, TAR[7], 0.8 * (1 - b / 0.06));
        }
        for (const s of beads) {   /* beads flung out on arcs, splatting where they land */
          if (b >= s.T) { s.splat = true; continue; }
          const k = b / s.T, x = Math.cos(s.a) * s.d * k, y = Math.sin(s.a) * s.d * k - s.h * 4 * k * (1 - k);
          p.px(x, y, TAR[6]); p.px(x, y - 1, TAR[7]); p.px(x, y + 1, TAR[3]);
        }
        ps.draw(p, 'front'); lights.draw(p);
        for (const r of ribbons) if (t > r.t0) ribbon(p, r.x, r.y, t - r.t0, Math.min(r.life, 1.3 - (r.t0 - HEAVE)), r, 0.9);
      },
    };
  },
};
