/* The Rogue and her forms, brought up to the favourites (Dec 19; the recipe is in gust.js: one strong colour, a shot to
   follow, something left on the enemy, the whole reach shown):
   - SCAR: the wound a blade leaves: after the cut (warrior.js SWORD_CUT) has faded, the line it cut stays open on the
     body, glowing in the hero's colour, and snaps shut with a flash and a few sparks (the library's Rift, small).
   - SHADE_RISE: the Assassin's shadow stepping out: violet fire licking up round its feet and smoke coiling off it
     (the library's Gas and flames), so the dark figure stands out of the dark ground.
   - DASH: the streak she leaves from where she stood to where she strikes (gust.js, in her violet).
   - FAN_REACH: the ground the Fan of knives covers, lit while she throws: a wedge with bright edges and waves running out.
   - OIL_POOL: the Alchemist's slick: black oil with a moving sheen, an amber rim, bubbles, and a faint ring out where
     the blast will reach.
   Disney's rules: the wound opens a beat after the cut and swells before it snaps, the slick gathers before it spreads
   (anticipation); it overshoots its edge and settles, the dash leaves long and thins (squash and stretch); smoke, sparks
   and the sheen go on after (follow-through); dash and snap fast, oil and smoke slow (timing); sparks, smoke and the
   waves' fronts all curve (arcs). */
import { Particles, Lights, P, Rng, sparkle, ease, clamp, smooth, noise, TAU, WHITE, hex } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { Gas, Drops } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { HIT_META, SHOT_META } from './shots.js';
import { WINDS, gust, windOf } from './gust.js';
import { eachBand, softRing, wideDisc } from './wide.js';

const meta = (name, pal, dur, w, h, oy, options) => { const m = HIT_META(name, pal, dur); return { ...m, size: [w, h], origin: [w / 2, oy], options: { ...m.options, ...options } }; };

export const SCAR = {
  meta: meta('Open wound', WINDS.teal, 0.95, 150, 150, 75, { a: 0, len: 34, tint: 'teal', crit: false, bleed: 0 }),
  create(o) {
    const W = windOf(o), R = new Rng(o.seed || 1), Z = o.crit ? CRIT_BIG : 1, L = Math.min(96, (o.len || 34) * (o.crit ? 1.45 : 1.1)), ps = new Particles({ rng: R, sparks: [WHITE, W[4], W[3]] }), lights = new Lights();
    const drops = o.bleed ? new Drops(() => o.bleed) : null, BC = drops && ['#2a0406', '#5c0a10', '#9a1420', '#e02a36', '#ff6a64', '#ffa89c', '#ffd0c8'].map(hex), stains = [];   /* bleed: px down to the floor; the Berserker's cuts run with blood */
    const IN = 0.12, SNAP = 0.62, ux = Math.cos(o.a || 0), uy = Math.sin(o.a || 0), bow = 0.06, n = Math.ceil(L * 1.4);
    const way = []; for (let i = 0; i <= n; i++) { const f = i / n, s = (f - 0.5) * L, b = Math.sin(f * Math.PI) * L * bow; way.push([ux * s - uy * b, uy * s + ux * b, Math.pow(Math.sin(f * Math.PI), 1.6)]); }
    let t = 0, shut = false;
    return {
      update(dt) {
        t += dt;
        if (t > IN && t < SNAP && R.chance(26 * Z * dt)) { const q = R.pick(way); ps.spawn(P.MOTE, q[0], q[1], R.range(-8, 8), -R.range(10, 28), R.range(0.3, 0.5), R.pick([W[3], W[4]]), 1); }   /* light leaking out of it */
        if (!shut && t >= SNAP) {
          shut = true; lights.add(0, 0, 34 * Z, W[2], 0.7, 0.2);
          for (let i = 0; i < 12 * Z; i++) { const q = R.pick(way), s = R.sign(), v = R.range(50, 130); ps.spawn(P.SPARK, q[0], q[1], -uy * s * v, ux * s * v - 30, R.range(0.15, 0.3), WHITE, 1); }
        }
        if (drops) {
          if (t > IN && t < SNAP && R.chance(34 * Z * dt)) { const q = R.pick(way); drops.add(q[0], q[1], R.range(-34, 34), -R.range(10, 70), R.chance(0.6) ? 2 : 1, 0); }
          drops.update(dt, (q, g) => stains.push([q.x, g, R.int(1, 3), t]));
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { for (const [x, y, w, t0] of stains) { const a = 1 - smooth(0.35, 0.6, t - t0); for (let i = -w; i <= w; i++) p.dot(x + i, y, BC[Math.abs(i) === w ? 2 : 3], a); } },
      draw(p) {
        const u = t - IN;
        if (u > 0 && t < SNAP + 0.14) {
          const open = ease.outBack(clamp(u / 0.14), 2) * (1 + 0.15 * Math.sin(t * 22)), swell = 1 + 0.5 * smooth(SNAP - 0.12, SNAP, t), k = 1 - clamp((t - SNAP) / 0.14), shutting = t >= SNAP;
          p.glowLine(way[0][0], way[0][1], way[n][0], way[n][1], 9 * Z, W[2], 0.4 * k);
          for (const pass of [0, 1]) for (const [x, y, f] of way) {
            const w = 1.7 * Z * f * open * swell * (shutting ? k : 1);
            if (!pass) { for (let v = -w - 1; v <= w + 1; v += 0.7) p.dot(x - uy * v, y + ux * v, W[0]); continue; }   /* a dark edge all round, so it reads on any enemy */
            for (let v = -w; v <= w; v += 0.7) p.dot(x - uy * v, y + ux * v, shutting || Math.abs(v) < w * 0.35 ? WHITE : Math.abs(v) < w * 0.7 ? W[3] : W[2]);
          }
          if (drops) drops.draw(p, BC);
          if (shutting) sparkle(p, 0, 0, (o.crit ? 16 : 9) * k, WHITE, W[3], k);
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

const SMOKE = ['#0c0418', '#241040', '#40206e', '#6a35b4', '#b07cf4'].map(hex);
export const SHADE_RISE = {
  meta: meta('Shadow steps out', WINDS.shade, 1.1, 140, 170, 130, { crit: false }),
  create(o) {
    const W = WINDS.shade, R = new Rng(o.seed || 1), Z = o.crit ? CRIT_BIG : 1, gas = new Gas(), ps = new Particles({ rng: R, sparks: [WHITE, W[4], W[3]] }), lights = new Lights(), tongues = [];
    lights.add(0, -30, 60 * Z, W[2], 0.7, 0.5);
    for (let i = 0; i < 9 * Z; i++) { const s = R.range(-1, 1); gas.add(0, s * 10, -R.range(0, 8), s * 60 * Z, -R.range(10, 40), 3, R.range(6, 10) * Z, R.range(0.6, 1), R.range(14, 34)); }
    for (let i = 0; i < 11; i++) tongues.push({ x: (i / 10 - 0.5) * 40 * Z, h: R.range(20, 44) * Z * (1 - Math.abs(i / 10 - 0.5)), ph: R.range(0, TAU), t0: R.range(0, 0.06) });
    for (let i = 0; i < 14 * Z; i++) ps.spawn(P.STAR, R.range(-20, 20), -R.range(0, 60), R.range(-12, 12), -R.range(20, 60), R.range(0.4, 0.9), R.pick([W[3], W[4]]), R.range(0.8, 1.6), R.range(0, 0.2));
    let t = 0;
    return {
      update(dt) { t += dt; gas.prune(t); ps.update(dt); lights.update(dt); },
      drawBack(p) {
        const k = 1 - smooth(0.45, 0.85, t);
        if (k > 0) { const r = 26 * Z * ease.outBack(clamp(t / 0.16)); p.disc(0, 0, r, SMOKE[1], d => 0.75 * (1 - d * d) * k); softRing(p, 0, 0, r, 4, W[2], 0.7 * k); p.glow(0, -34, 46 * Z, W[2], 0.5 * k); }   /* a pool of shadow, its edge lit */
        gas.draw(p, t, SMOKE[0], SMOKE[1], SMOKE[2], SMOKE[3], 0.9, W[2]);
      },
      draw(p) {
        for (const g of tongues) {   /* violet fire round its feet: bright at the core, curling at the tip */
          const u = t - g.t0, h = g.h * ease.outBack(clamp(u / 0.14)) * (1 - smooth(0.35, 0.8, u)); if (u < 0 || h < 1) continue;
          for (let y = 0; y < h; y += 0.8) { const f = y / h, x = g.x + Math.sin(f * 3 + g.ph + t * 11) * 4 * f, w = 3.2 * Z * (1 - f) ** 0.8; for (let v = -w; v <= w; v += 0.8) p.dot(x + v, -y + 6 - (g.x / 22) ** 2 * 9 + (f < 0.1 ? 1.5 - Math.abs(v) * 0.6 : 0), Math.abs(v) < w * 0.35 ? (f < 0.4 ? WHITE : W[4]) : Math.abs(v) < w * 0.7 ? W[3] : W[2]); }
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* the streak behind a dash that ends at (0, 0): o.a its way, o.len how far she came */
export const DASH = {
  meta: meta('Shadow dash', WINDS.shade, 0.34, 60, 60, 30, { a: 0, len: 80, tint: 'shade', crit: false }),
  create(o) {
    const W = windOf(o), Z = o.crit ? CRIT_BIG : 1; let t = 0;
    return { update(dt) { t += dt; }, drawBack() {}, draw(p) { const k = clamp(t / 0.34); gust(p, o.a || 0, (o.len || 80) * (1 - 0.75 * ease.inCubic(k)), 7.5 * Z * (1 - k), W, t, 1 - k * k); if (t < 0.08) p.glow(0, 0, 26 * Z, W[3], 0.8 * (1 - t / 0.08)); } };
  },
};
export const dashBox = (a, len) => { const x = -Math.cos(a) * len, y = -Math.sin(a) * len, m = 34; const x0 = Math.floor(Math.min(0, x) - m), y0 = Math.floor(Math.min(0, y) - m); return [Math.ceil(Math.max(0, x) + m) - x0, Math.ceil(Math.max(0, y) + m) - y0, -x0, -y0]; };

/* aim: { R, a, half, left, every }: steel light on the ground with her teal at its edges */
export const FAN_REACH = {
  meta: { ...SHOT_META('Fan of knives: its reach', WINDS.teal, 460), options: { aim: null, seed: 1 } },
  create(o) {
    const W = WINDS.teal, S = WINDS.steel; let t = 0, a = null;
    return {
      update(dt) { t += dt; const to = (o.aim && o.aim.a) || 0; if (a === null) a = to; const d = Math.atan2(Math.sin(to - a), Math.cos(to - a)); a += d * Math.min(1, dt * 14); },
      drawBack(p) {
        const m = o.aim || {}, R = Math.min(224, m.R || 150) * ease.outBack(clamp(t / 0.22), 1.1), half = m.half || 0.52, k = clamp((m.left ?? 1) / 0.25), ox = p.toX(0, 0), oy = p.toY(0, 0);
        if (R < 14 || a === null) return;
        const ca = Math.cos(a), sa = Math.sin(a), every = m.every || 0.3, cos = Math.cos(half), w1 = (t / every) % 1;
        eachBand(p, 0, 0, 12, R, (x, y, d) => {
          const dx = (x + 0.5 - ox) / d, dy = (y + 0.5 - oy) / d, c = dx * ca + dy * sa; if (c < cos) return;
          const edge = (Math.acos(Math.min(1, c)) - half) * d, u = d / R, wave = u - w1;   /* edge: px inside the side line (negative) */
          if (edge > -2.2) return p.blendPx(x, y, W[4], 0.85 * k * (1 - 0.5 * u));
          if (d > R - 3) return p.blendPx(x, y, d > R - 1.5 ? W[4] : W[3], 0.9 * k);
          p.blendPx(x, y, W[1], (0.16 + 0.14 * u) * k);
          if (wave > -0.16 && wave < 0) p.add(x, y, S[2], (1 + wave / 0.16) * 0.5 * k * (1 - u * 0.5));   /* a front of steel light running out with each throw */
        });
      },
      draw() {},
    };
  },
};

const OIL = ['#0a0708', '#17100f', '#2a1b14', '#4a2c16'].map(hex), SHEEN = ['#7a4a1c', '#b8762a', '#8a4a7a', '#3a6a7a'].map(hex), AMBER = ['#8a3c0c', '#e0761c', '#ffb347', '#fff0c0'].map(hex);
/* aim: { R, left, blast } */
export const OIL_POOL = {
  meta: { ...SHOT_META('Oil slick', AMBER, 190), options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), sd = R.range(0, 50), bubbles = Array.from({ length: 7 }, () => ({ a: R.range(0, TAU), d: Math.sqrt(R.next()) * 0.75, t0: R.range(0, 1.6), L: R.range(1.1, 1.7), r: R.range(2, 4.2) })); let t = 0;
    return {
      update(dt) { t += dt; },
      drawBack(p) {
        const m = o.aim || {}, left = m.left ?? 9, k = clamp(left / 0.5), grow = t < 0.12 ? 0.25 * (t / 0.12) : 0.25 + 0.75 * ease.outBack(clamp((t - 0.12) / 0.4), 1.4), r = (m.R || 34) * grow, ox = p.toX(0, 0), oy = p.toY(0, 0), B = m.blast || r * 2;
        if (r < 2) return;
        if (t > 0.5) {   /* where the blast would reach: beads of ember light, and a ripple of heat now and then */
          const n = Math.round(B * 0.5); for (let i = 0; i < n; i++) { const a = i / n * TAU + t * 0.15, q = 0.5 + 0.5 * Math.sin(t * 3 + i * 0.8); p.dot(Math.cos(a) * B, Math.sin(a) * B, AMBER[q > 0.6 ? 2 : 1], (0.4 + 0.5 * q) * k); p.dot(Math.cos(a) * B + 1, Math.sin(a) * B, AMBER[1], 0.4 * k); }
          const b = (t * 0.5) % 1; softRing(p, 0, 0, r + (B - r) * b, 6, AMBER[1], 0.35 * Math.sin(Math.PI * b) * k);
        }
        p.glow(0, 0, r * 1.5, AMBER[1], 0.35 * k);
        const M = r * 1.2;
        eachBand(p, 0, 0, 0, M, (x, y, d) => {
          const dx = x + 0.5 - ox, dy = y + 0.5 - oy, a = Math.atan2(dy, dx), e = r * (0.94 + 0.11 * Math.sin(a * 3 + sd) + 0.06 * Math.sin(a * 5 - sd * 2 + t * 0.7)), f = d / e;
          if (f > 1) return;
          if (f > 0.93) return p.blendPx(x, y, AMBER[dy < 0 ? 2 : 1], k);   /* its rim, lit */
          if (f > 0.85) return p.blendPx(x, y, OIL[3], k);
          /* the sheen: bands of colour sliding over the black, like petrol on water */
          const s = Math.sin(dx * 0.11 + Math.sin(dy * 0.13 + t * 0.9 + sd) * 1.6 + t * 0.6) + 0.5 * Math.sin(dy * 0.17 - t * 0.5 + sd);
          p.blendPx(x, y, s > 1.12 ? SHEEN[1] : s > 0.86 ? SHEEN[0] : s > 0.7 ? SHEEN[2] : s < -1.1 ? SHEEN[3] : s < -0.8 ? OIL[2] : f < 0.5 ? OIL[0] : OIL[1], 0.94 * k);
        });
        for (let a = -2.5; a < -1.5; a += 0.03) for (let w = 0; w < 2.5; w += 0.8) p.dot(Math.cos(a) * (r * 0.72 - w), Math.sin(a) * (r * 0.72 - w), w < 1 ? WHITE : AMBER[3], 0.85 * k);   /* a wet light on it */
        for (const b of bubbles) { const u = ((t + b.t0) % (b.L + 0.5)) / b.L; if (u > 1 || t < 0.5) continue; const x = Math.cos(b.a) * b.d * r, y = Math.sin(b.a) * b.d * r, q = b.r * ease.outBack(clamp(u * 1.6)); if (u > 0.9) { p.ring(x, y, q + 2, 1, AMBER[2], k); continue; } p.circle(x, y, q, OIL[3], k); p.ring(x, y, q, 1, AMBER[1], k); p.dot(x - q * 0.4, y - q * 0.4, WHITE, k); }
      },
      draw() {},
    };
  },
};
