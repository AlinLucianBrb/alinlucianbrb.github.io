/* The Priest and her forms (Dec 19 notes), all from the library's holy effects (fx/holy: Sunburst's rays, Smite's
   hammer of light and its shockwave, Halo's ring, the plus signs and feathers of its _lib.js):
   - the Priest's shot, HOLY_MOTE: "a light holy particle that flies toward the enemy": a twinkling four-point star of light
     shedding sparks; Gospel's (o.notes): two notes of light dance round it, notes left in the air behind (singing).
   - HOLY_FLASH: where it lands, "it lights up": the body flares, rays open out of it and draw back, a ring of light rolls
     out and plus signs (Gospel: notes) float up. o.big for the Holy nova's hits; o.crit bigger, more rays and a star.
   - HOLY_NOVA, the Priest's ultimate: light gathers at her feet, a ring rolls out to her range shedding light, at its
     reach it holds and glows heavily, then fades and the light rises off it.
   - HOLY_AURA, Incantation's aura (drawn every frame): a soft gold floor inside a turning ring of light with plus signs
     riding it like runes, motes rising, a ripple on each pulse; while Crescendo grows it, light streams out to the edge
     and rays push it outward. AURA_WRAP: a hit wraps the enemy in rings of light rising up its body, motes spiralling
     round it; a crit drops a column of light on it with a star.
   - HOLY_ARROW, the Archangel's shot: an arrow of light, a white-hot head, a shaft, fletched with two feathers of light;
     HOLY_RISE where it pierces: a flash and the light floating up to the sky in motes and little feathers.
   - HOLY_SWORD, Judgement: a glint in the sky and its reach marked on the ground, a huge sword of light drops (Smite's
     hammer), slams in with a flash, a shockwave over its reach, chips and dust, glowing cracks; it stands shining, then
     comes apart from the point up into light that floats back to the sky.
   - HYMN_GIFT, Gospel's energy: notes of light fly on an arc from her to each hero she gives energy to, and burst there
     in a ring with plus signs rising.
   - CONVERT, Conversion: light pours down on the enemy, motes spiral in round it, the darkness peels off it in ash, a
     flash, a halo forms over it and feathers of light burst out.
   Disney's rules: light gathers first (the gather, the glint in the sky, the mark: anticipation); the rays shoot out past
   their length and draw back, the sword's fall is stretched and the hit squashed flat (squash and stretch); the motes,
   feathers and halo hang and drift after the main move, the light rises after the sword (follow-through); small light
   things are quick, the sword and the nova's hold heavy (timing); notes and feathers sway and fly on arcs (arcs).
   The plus signs and feathers are adapted from the library's holy _lib.js (its plus sign's bevel from Sprite Fusion's
   open-source heal, https://www.spritefusion.com/pixel-art-vfx/heal, MIT License, Copyright (c) 2026 Hugo Duprez). */
import { Particles, Lights, P, PF, B as BIT, Rng, sparkle, band, bolt, clamp, smooth, seg, lerp, ease, TAU, WHITE, hex, mix, scale } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG, CRIT_MORE } from './crit-look.js';
import { shape, along, aimOf, bigOf, dirOf, stretchOf, contact, gather, Wake, SHOT_META, HIT_META, GATHER } from './shots.js';
import { softRing, eachBand } from './wide.js';
import { gust, WINDS } from './gust.js';
import { WRAP, FloorParticles, FloorBits } from './floor.js';

/* the library's holy gold (fx/holy/_lib.js GOLD), dark to bright, and its ash */
export const HOLY = ['#3b1d2a', '#7a3a2c', '#c4652e', '#f0a040', '#ffd25e', '#fff0a0', '#fffbe0', '#ffffff'];
const C = HOLY.map(hex), ASH = ['#16131c', '#26222f', '#3a3546', '#524c5e', '#6e6878'].map(hex), OUT = hex('#2a1a24'), RIM = hex('#5a2a06');

/* ---- pieces, from the library ---- */
/* one tapered ray from radius r0 out to r0 + L at angle a: white at the root, cooling to gold (Sunburst) */
function ray(p, a, r0, L, w0, k) {
  if (L < 1 || k <= 0.02) return;
  const ca = Math.cos(a), sa = Math.sin(a), x0 = ca * r0, y0 = sa * r0, x1 = ca * (r0 + L), y1 = sa * (r0 + L), pad = w0 + 1;
  p.shade(Math.min(x0, x1) - pad, Math.min(y0, y1) - pad, Math.max(x0, x1) + pad, Math.max(y0, y1) + pad, (x, y, out) => {
    const u = (x * ca + y * sa - r0) / L;
    if (u < 0 || u > 1) return;
    const across = Math.abs(-x * sa + y * ca), w = (w0 / 2) * (1 - u * 0.85) + 0.25;
    if (across > w) return;
    out.c = across < 0.5 ? (u < 0.4 ? WHITE : u < 0.75 ? C[6] : C[5]) : u < 0.3 ? C[6] : u < 0.62 ? C[5] : C[4];
    out.a = (u < 0.72 ? 1 : (1 - (u - 0.72) / 0.28) * 1.2) * k;
  });
  p.glowLine(x0, y0, ca * (r0 + L * 0.8), sa * (r0 + L * 0.8), 5, C[5], 0.16 * k);
}
/* a plus sign of light (holy _lib.js plus): arm L, thickness 1 or 3 */
export function plus(p, x, y, L, th, a = 1) {
  const n = C.length, X = Math.round(x), Y = Math.round(y), w = th > 1 ? 1 : 0;
  const ins = (i, j) => (Math.abs(i) <= w && Math.abs(j) <= L) || (Math.abs(j) <= w && Math.abs(i) <= L);
  for (let j = -L - 1; j <= L + 1; j++) for (let i = -L - 1; i <= L + 1; i++) {
    if (!ins(i, j)) { if (w && (ins(i - 1, j) || ins(i + 1, j) || ins(i, j - 1) || ins(i, j + 1))) p.dot(X + i, Y + j, C[n - 6], a * 0.9); continue; }
    let c;
    if (!w) c = i === 0 && j === 0 ? WHITE : Math.abs(i) + Math.abs(j) >= L ? C[n - 3] : C[n - 2];
    else if (i === 0 && j === 0) c = WHITE;
    else if (i === 0 || j === 0) c = Math.abs(i) + Math.abs(j) < L ? C[n - 2] : C[n - 3];
    else c = i < 0 || j < 0 ? C[n - 3] : C[n - 5];
    p.dot(X + i, Y + j, c, a);
  }
}
/* a feather of light from its quill at (x, y) along ang (holy _lib.js feather): a white shaft, a lit leading vane, a
   body cooling from cream to gold, a tip thinning into light */
export function feather(p, x, y, ang, len, wid, a = 1, side = 1, hot = 0) {
  if (len < 1.5 || a <= 0.02) return;
  const R = C, n = R.length, ca = Math.cos(ang), sa = Math.sin(ang), x1 = x + ca * len, y1 = y + sa * len, pad = wid + 1.2, h = hot > 0.5;
  const edge = h ? R[n - 3] : R[n - 5], lead = h ? WHITE : R[n - 2], Bc = h ? [WHITE, WHITE, R[n - 2]] : [R[n - 2], R[n - 3], R[n - 4]];
  p.each(Math.min(x, x1) - pad, Math.min(y, y1) - pad, Math.max(x, x1) + pad, Math.max(y, y1) + pad, (px, py, sx, sy) => {
    const dx = px - x, dy = py - y, u = (dx * ca + dy * sa) / len;
    if (u < 0 || u > 1.05) return;
    const v = (-dx * sa + dy * ca) * side, av = Math.abs(v);
    const w = wid * Math.sqrt(clamp((u - 0.02) / 0.22)) * Math.sqrt(Math.max(0, 1 - Math.pow(Math.max(0, (u - 0.55) / 0.47), 2)));
    const lim = v < 0 ? w * 0.42 : w, fade = u < 0.72 ? 1 : 1 - (u - 0.72) * 1.6;
    if (av < 0.5 && u < 0.9) return p.put(sx, sy, u < 0.5 ? WHITE : Bc[0], a);
    if (av > lim + 0.05 || w < 0.5) return;
    if (lim - av < 1) return v > 0 ? p.put(sx, sy, u > 0.85 ? Bc[2] : edge, a * fade) : p.put(sx, sy, lead, a);
    if (u < 0.72) return p.put(sx, sy, u < 0.38 ? Bc[0] : Bc[1], a);
    p.blendPx(sx, sy, Bc[2], a * fade);
  });
}
/* a 1 px ring on the floor (holy _lib.js oval); c, a may be functions of the angle g (sin g > 0: the near side) */
function oval(p, cx, cy, rx, ry, c, a = 1, keep = null) {
  if (rx < 0.5) return;
  const n = Math.ceil(Math.max(rx, ry) * TAU * 1.5) + 6, fc = typeof c === 'function', fa = typeof a === 'function';
  for (let j = 0; j < n; j++) { const g = (j / n) * TAU; if (keep && !keep(g)) continue; p.dot(cx + Math.cos(g) * rx, cy + Math.sin(g) * ry, fc ? c(g) : c, fa ? a(g) : a); }
}
/* a note of light (Gospel's singing): a round head, a stem and a flag; s: 1 or 2 px a block */
export function note(p, x, y, s, c, a = 1, flip = 1) {
  const X = Math.round(x), Y = Math.round(y), at = (i, j, col) => { for (let u = 0; u < s; u++) for (let v = 0; v < s; v++) p.dot(X + i * s + u, Y + j * s + v, col, a); };
  at(-1, 0, c); at(0, 0, WHITE); at(-1, 1, c); at(0, 1, c);   /* the head */
  for (let j = -4; j < 0; j++) at(0, j, c);   /* the stem */
  at(flip, -4, c); at(flip * 2, -3, c);   /* the flag */
  p.glow(X, Y - 1, 4 * s, C[5], 0.3 * a);
}
/* a note of light with a dark edge; s px a block */
export function bigNote(p, x, y, s, flip = 1, c = C[4]) {
  if (s < 1) return;
  const edge = { dot: (i, j) => p.dot(i, j, RIM), glow: () => {} };
  for (const [i, j] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) note(edge, x + i, y + j, s, RIM, 1, flip);
  note(p, x, y, s, c, 1, flip);
}
/* an arrow of light, its point at (x, y), flying along a: B its size, k how long it is drawn (0 to 1 and past it) */
export function lightArrow(p, x, y, a, B, k = 1) {
  const L = 17 * B * k, at = (u, v) => { const [i, j] = along(a, u, v); return [x + i, y + j]; };
  if (L < 2) return;
  for (const s of [1, -1]) for (const q of [0, 1]) feather(p, ...at(-L + 2 + q * 3.5 * B, 0), a + Math.PI + s * (0.5 - q * 0.08), (8 - q) * B, 2.4 * B, 1, s);
  const w = Math.max(1, 0.9 * B);
  for (const [half, c] of [[w + 1, RIM], [w, C[4]], [w * 0.5, WHITE]]) for (let v = -half; v <= half; v += 0.7) p.line(...at(-L, v), ...at(0, v), c);
  shape(p, x, y, a, [-3 * B, 6 * B, -4 * B, 4 * B], (u, v) => { const hw = u < -1 * B ? (u + 3 * B) * 1.7 : (6 * B - u) * 0.5; if (Math.abs(v) > hw) return 0; return Math.abs(v) < 0.9 ? WHITE : v < 0 ? C[6] : C[4]; }, RIM);
}

/* a little feather floating up: swaying from side to side as it climbs, turning with each swing */
function floaters(R, n, opts) {
  return Array.from({ length: n }, () => ({ x: R.range(-opts.w, opts.w), y: R.range(-opts.h0, 0) - opts.lift, vy: -R.range(opts.v0, opts.v1), vx: R.range(-opts.spread, opts.spread),
    ph: R.range(0, TAU), w: R.range(4, 6), amp: R.range(5, 9), side: R.sign(), len: R.range(opts.len * 0.8, opts.len * 1.2), t0: R.range(0, opts.delay || 0), life: R.range(opts.life * 0.75, opts.life) }));
}
function stepFloaters(list, t, dt) { for (const f of list) { if (t < f.t0) continue; f.vx -= f.vx * 3 * dt; f.x += (f.vx + Math.cos((t - f.t0) * f.w + f.ph) * f.amp) * dt; f.y += f.vy * dt; f.vy -= f.vy * 0.8 * dt; } }
function drawFloaters(p, list, t, k = 1) {
  for (const f of list) {
    const age = t - f.t0; if (age < 0 || age > f.life) continue;
    const a = Math.min(1, age / 0.1, (f.life - age) / 0.3) * k, sw = Math.sin(age * f.w + f.ph) * 0.6, ang = -Math.PI / 2 + sw;
    feather(p, f.x - Math.cos(ang) * f.len / 2, f.y - Math.sin(ang) * f.len / 2, ang, f.len, f.len * 0.3, a, f.side, age < 0.06 ? 1 : 0);
  }
}

/* ---- the Priest's shot, and Gospel's dancing notes ---- */
export const HOLY_MOTE = {
  meta: { ...SHOT_META('Mote of light', HOLY), options: { aim: null, seed: 1, notes: false } },
  create(o) {
    const R = new Rng(o.seed), crit = !!(o.aim && o.aim.crit), notes = !!(o.notes || (o.aim && o.aim.notes));
    const Bk = bigOf(o) * (crit ? CRIT_BIG : 1), w = new Wake(o, R, [WHITE, C[6], C[5], C[4]]);
    let t = 0;
    return {
      update(dt) {
        t += dt; w.step(dt);
        if (t < GATHER) return;
        const k = crit ? 2 : 1;
        for (let i = w.count(dt, 0.12 * k, 8 * k); i > 0; i--) { const [x, y] = w.on(R.range(-2, 2), R.range(-2, 2)); w.ps.spawn(P.STAR, x, y, R.range(-5, 5), -R.range(4, 14), R.range(0.3, 0.6), R.pick([C[5], C[6], WHITE]), R.chance(0.3) ? R.range(1.2, 2) : 0.7); }
        if (notes) for (let i = w.count(dt, 0.035 * k, 3 * k); i > 0; i--) { const [x, y] = w.on(0, 0); w.bit({ x, y, vx: R.range(-8, 8), vy: -R.range(10, 22), life: R.range(0.45, 0.7), s: R.sign() }); }
      },
      drawBack(p) { w.ps.draw(p, 'back'); },
      draw(p) {
        if (t < GATHER) { gather(p, t, WHITE, C[6], C[5]); return; }
        const a = aimOf(o);
        if (notes) gust(p, a, Math.min(62, 400 * (t - GATHER)) * (crit ? 1.3 : 1), 4.4 * Bk, WINDS.gold, t);   /* Dec 20: Gospel's song streams behind it */
        else p.glowLine(0, 0, ...along(a, -10 * Bk * stretchOf(t), 0), 4 * Bk, C[5], 0.3);   /* a faint streak behind it */
        w.ps.draw(p, 'front');
        for (const b of w.bits) { const u = b.age / b.life; note(p, b.x + Math.sin(b.age * 9) * 1.5 * b.s, b.y, 1, u < 0.6 ? C[6] : C[5], 1 - u, b.s); }   /* notes left singing in the air */
        if (notes) for (let i = 0; i < 2; i++) {   /* two notes dancing round the heart, bobbing */
          const g = t * 7 + i * Math.PI, x = Math.cos(g) * 9 * Bk, y = Math.sin(g * 2) * 5 * Bk - Math.abs(Math.sin(t * 6 + i)) * 2;
          bigNote(p, x, y + 3, crit ? 3 : 2, i % 2 ? 1 : -1, C[5]);
        }
        const tw = 0.75 + 0.25 * Math.sin(t * 28);
        sparkle(p, 0, 0, (notes ? 3 : 4.5) * Bk * tw, WHITE, C[5], 0.9);   /* the twinkle */
        p.circle(0, 0, 1.4 * Bk, WHITE);
        p.glow(0, 0, 10 * Bk, C[4], 0.5); p.glow(0, 0, 4 * Bk, WHITE, 0.35);
        if (crit) sparkle(p, 0, 0, (7 + 2 * Math.sin(t * 30)) * Bk, WHITE, C[6], 0.6);
      },
    };
  },
};

/* ---- where the light lands: the body lights up ---- */
export const HOLY_FLASH = {
  meta: { ...HIT_META('Light flares', HOLY, 0.8), options: { dir: null, seed: 1, big: false, crit: false, notes: false } },
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o), Z = o.crit ? CRIT_BIG : o.big ? 1.25 : 1, N = o.crit ? CRIT_MORE : 1;
    const ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] }), lights = new Lights();
    lights.add(0, 0, 34 * Z, C[5], 0.8, 0.4); lights.add(0, 0, 14 * Z, WHITE, 0.8, 0.1);
    for (let i = 0; i < 8 * N; i++) { const a = R.range(0, TAU), v = R.range(25, 70) * Z; ps.spawn(P.STAR, Math.cos(a) * 3, Math.sin(a) * 3, Math.cos(a) * v, Math.sin(a) * v - 25, R.range(0.35, 0.6), R.pick([C[5], C[6], WHITE]), R.chance(0.4) ? R.range(1.4, 2.4) : 0.8); }
    for (let i = 0; i < 8; i++) { const a = d + R.range(-1.2, 1.2), v = R.range(70, 140) * Z; ps.spawn(P.MOTE, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.28), C[6], 0.8, 0.02); }
    const n = o.crit ? Math.round(8 * CRIT_MORE) : 8, rays = Array.from({ length: n }, (_, i) => ({ a: (i / n) * TAU + R.range(-0.1, 0.1), L: (i % 2 ? 9 : 16) * Z }));
    const up = Array.from({ length: 3 * N }, () => ({ x: R.range(-8, 8) * Z, y: R.range(-4, 4), t0: R.range(0.04, 0.2), v: R.range(18, 30), s: R.sign() }));
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); lights.update(dt); },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p, tt) {
        contact(p, tt, d, C[6]);
        const g = tt < 0.08 ? ease.outBack(clamp(tt / 0.08)) : tt < 0.16 ? 1 : Math.max(0, 1 - (tt - 0.16) / 0.32);   /* out past its length, a hold, drawn back */
        if (g > 0.02) {
          p.glow(0, 0, 22 * Z, C[5], 0.65 * g); p.glow(0, 0, 9 * Z, WHITE, 0.5 * g);   /* the body lights up */
          for (const r of rays) ray(p, r.a + tt * 0.8, 3 * Z, r.L * g, 3 * Z, g);
        }
        const u = (tt - 0.02) / 0.35;
        if (u > 0 && u < 1) { const rr = (4 + 18 * ease.outCubic(u)) * Z; p.ring(0, 0, rr, Math.max(1, 2 * (1 - u)), u < 0.25 ? WHITE : C[5], 1.1 - u); softRing(p, 0, 0, rr, 4, C[4], 0.3 * (1 - u)); }
        for (const q of up) { const k = (tt - q.t0) / 0.55; if (k < 0 || k > 1) continue; const x = q.x + Math.sin(k * 7) * 2 * q.s, y = q.y - k * q.v, a = Math.min(1, (1 - k) * 2); if (o.notes) note(p, x, y, 1, C[6], a, q.s); else plus(p, x, y, 2, 1, a); }   /* plus signs (Gospel: notes) floating up */
        ps.draw(p, 'front'); lights.draw(p);
        if (o.crit && tt < 0.22) { const k = 1 - tt / 0.22; sparkle(p, 0, 0, 18 * k + 4, WHITE, C[6], k); }
      },
    };
  },
};

/* ---- the Priest's Holy nova: o.R its reach, o.speed px/s, o.wait the gather (effect px, s) ---- */
const NOVA_HOLD = 0.28, NOVA_FADE = 0.55;
export const HOLY_NOVA = {
  meta: { name: 'Holy nova', size: [400, 400], origin: [200, 200], duration: 2.4, loop: false, fps: 30, options: { R: 90, speed: 220, wait: 0.15, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), RR = o.R || 90, sp = o.speed || 220, W = o.wait || 0.15, T1 = W + RR / sp;
    const ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] }), lights = new Lights();
    let t = 0, lit = false, held = false;
    return {
      update(dt) {
        t += dt;
        if (t < W) { for (let i = 0; i < 2; i++) { const a = R.range(0, TAU), d = R.range(14, 26); ps.spawn(P.MOTE, Math.cos(a) * d, Math.sin(a) * d, -Math.cos(a) * d * 5, -Math.sin(a) * d * 5, 0.18, C[6], 0.8); } }   /* light pulled in to her feet */
        else if (t < T1) {
          if (!lit) { lit = true; lights.add(0, 0, 40, WHITE, 0.8, 0.12); }
          const r = (t - W) * sp, n = Math.ceil(r * 0.08) + 1;
          for (let i = 0; i < n; i++) { const a = R.range(0, TAU); ps.spawn(P.STAR, Math.cos(a) * (r - 2), Math.sin(a) * (r - 2), Math.cos(a) * 10, Math.sin(a) * 10 - R.range(8, 20), R.range(0.3, 0.55), R.pick([C[5], C[6], WHITE]), R.chance(0.3) ? 1.6 : 0.8); }   /* light shed behind the ring */
        } else if (!held) {
          held = true;
          for (let i = 0; i < 40; i++) { const a = (i / 40) * TAU + R.range(-0.05, 0.05); ps.spawn(P.STAR, Math.cos(a) * RR, Math.sin(a) * RR, Math.cos(a) * R.range(4, 14), Math.sin(a) * 6 - R.range(18, 40), R.range(0.6, 1.1), R.pick([C[6], WHITE, C[5]]), R.range(1, 2.2)); }   /* the light rises off it */
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (t >= W) {
          const rr = Math.min(RR, (t - W) * sp), f = t < T1 + NOVA_HOLD ? 1 : clamp(1 - (t - T1 - NOVA_HOLD) / NOVA_FADE);
          p.disc(0, 0, rr, C[4], 0.08 * f);   /* the floor it has passed over, lit */
        }
        ps.draw(p, 'back');
      },
      draw(p) {
        if (t < W) { const u = t / W; sparkle(p, 0, -2, 3 + u * 8, WHITE, C[6], 0.6 + 0.4 * u); p.glow(0, 0, 10 + u * 14, C[5], 0.4 + 0.3 * u); }
        else {
          const rolling = t < T1, rr = rolling ? (t - W) * sp : RR + 3 * Math.sin(clamp((t - T1) / 0.15) * Math.PI);   /* at its reach: a little overshoot, settling */
          const hold = rolling ? 0 : t < T1 + NOVA_HOLD ? 1 : 0, f = rolling || hold ? 1 : clamp(1 - (t - T1 - NOVA_HOLD) / NOVA_FADE);
          const hot = rolling ? 0.6 : hold ? 1 : f, th = rolling ? 3 : 3 + 3 * hold * (1 - (t - T1) / NOVA_HOLD) + f;
          if (f > 0.01) {
            for (let k = 0; k < th; k++) p.ring(0, 0, Math.max(1, rr - k), 1, k === 0 ? WHITE : k < 2 ? C[6] : C[5], f * (1 - k / (th + 1)));   /* the ring: white at its edge, gold behind */
            softRing(p, 0, 0, rr, 8 + 10 * hot, C[5], (0.35 + 0.35 * hot) * f);   /* at its reach it glows heavily */
            const n = 16;
            for (let i = 0; i < n; i++) { const a = (i / n) * TAU + t * 0.6; ray(p, a, rr - 1, ((i % 2 ? 4 : 8) + 8 * hot) * (rolling ? 1 : f), 2.5, f); }   /* rays pointing out along it */
            if (hold) for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU + t * 2; sparkle(p, Math.cos(a) * rr, Math.sin(a) * rr, 2 + 3 * Math.abs(Math.sin(t * 20 + i)), WHITE, C[6], 0.7); }
          }
          if (t < W + 0.12) { const k = 1 - (t - W) / 0.12; p.glow(0, 0, 24, WHITE, 0.7 * k); p.circle(0, 0, 6 * k + 1, WHITE); }   /* the flash as it leaves her */
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* ---- Incantation's aura: aim { R (effect px), boost 0..1, pulse 0..1 (0: none) } ---- */
export const HOLY_AURA = {
  meta: { name: 'Holy aura', size: [480, 480], origin: [240, 240], duration: 60, loop: true, fps: 30, options: { aim: null, R: 70, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] });
    let t = 0, last = 0, growing = 0;
    const live = () => o.aim || { R: o.R || 70, boost: 0, pulse: 0 };
    return {
      update(dt) {
        t += dt;
        const m = live(), r = m.R, b = m.boost || 0;
        const dr = last ? (r - last) / Math.max(dt, 1e-3) : 0; last = r;
        growing += ((dr > 2 ? 1 : 0) - growing) * Math.min(1, dt * 8);
        for (let i = R.int(0, 1) + (R.chance(b * 0.8) ? 1 : 0); i > 0; i--) { const a = R.range(0, TAU), d = Math.sqrt(R.next()) * r * 0.95; ps.spawn(P.STAR, Math.cos(a) * d, Math.sin(a) * d, R.range(-3, 3), -R.range(6, 16), R.range(0.6, 1.1), R.pick([C[5], C[6], WHITE]), R.chance(0.25 + b * 0.3) ? R.range(1.2, 2) : 0.7); }   /* motes rising off the holy ground */
        if (growing > 0.2) for (let i = 0; i < 4; i++) { const a = R.range(0, TAU), d = R.range(0.2, 0.7) * r; ps.spawn(P.MOTE, Math.cos(a) * d, Math.sin(a) * d, Math.cos(a) * 160, Math.sin(a) * 160, R.range(0.15, 0.3), R.chance(0.5) ? WHITE : C[6], 0.9); }   /* light streaming out to the edge as it grows */
        ps.update(dt);
      },
      drawBack(p) {
        const m = live(), r = m.R, b = m.boost || 0;
        p.disc(0, 0, r, C[4], 0.1 + 0.08 * b);   /* the holy ground */
        softRing(p, 0, 0, r - 2, 9, C[5], 0.32 + 0.25 * b);
        if (m.pulse > 0 && m.pulse < 1) { const k = m.pulse; p.ring(0, 0, Math.max(3, r * ease.outCubic(k)), Math.max(1, 3 * (1 - k)), k < 0.2 ? WHITE : C[5], 0.6 * (1 - k)); }   /* a ripple out on each pulse */
        ps.draw(p, 'back');
      },
      draw(p) {
        const m = live(), r = m.R, b = m.boost || 0, n = Math.ceil(r * TAU / 1.2), spin = t * 0.35;
        for (let j = 0; j < n; j++) {   /* the ring of light, turning: dashes, brighter while boosted */
          const g = (j / n) * TAU, on = Math.sin(g * 14 - t * 3) > -0.3, x = Math.cos(g) * r, y = Math.sin(g) * r;
          p.dot(x, y, on ? (b > 0.5 ? WHITE : C[6]) : C[4], on ? 0.9 + 0.1 * b : 0.5);
          p.dot(Math.cos(g) * (r - 1), Math.sin(g) * (r - 1), C[5], on ? 0.6 : 0.3);
          if ((j & 1) === 0) p.dot(Math.cos(g) * (r - 4), Math.sin(g) * (r - 4), C[5], 0.3 + 0.2 * b);
        }
        for (let i = 0; i < 8; i++) { const a = spin + (i / 8) * TAU, tw = 0.75 + 0.25 * Math.sin(t * 4 + i * 1.7); plus(p, Math.cos(a) * r, Math.sin(a) * r, 2, 1, tw); }   /* plus signs riding it like runes */
        if (growing > 0.05 || b > 0.5) for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU - spin; ray(p, a, r - 1, (i % 2 ? 5 : 9) * Math.max(growing, b * 0.6), 2.5, Math.max(growing, b * 0.5)); }   /* rays pushing it outward */
        if (b > 0.5) for (let i = 0; i < 3; i++) { const a = t * 1.3 + i * 2.1; sparkle(p, Math.cos(a) * r, Math.sin(a) * r, 2 + 2 * Math.abs(Math.sin(t * 9 + i)), WHITE, C[6], 0.6); }
        ps.draw(p, 'front');
      },
    };
  },
};

/* ---- an aura hit wraps the enemy in light: o.h its height (effect px), o.crit ---- */
export const AURA_WRAP = {
  meta: { name: 'Wrapped in light', size: [120, 140], origin: [60, 110], duration: 0.8, loop: false, fps: 30, options: { h: 24, seed: 1, crit: false } },
  create(o) {
    const R = new Rng(o.seed), H = o.h || 24, RX = Math.max(10, H * 0.3), crit = !!o.crit, N = crit ? 3 : 2, ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] }), lights = new Lights();
    lights.add(0, -H / 2, 26, C[5], 0.55, 0.35);
    if (crit) lights.add(0, -H / 2, 40, WHITE, 0.7, 0.12);
    const spin = R.range(0, TAU), motes = Array.from({ length: crit ? 12 : 8 }, (_, i) => ({ a: spin + (i / (crit ? 12 : 8)) * TAU, t0: R.range(0, 0.12) }));
    let t = 0;
    return {
      update(dt) {
        t += dt;
        if (t < 0.4 && R.chance(0.6)) ps.spawn(P.STAR, R.range(-RX, RX), -R.range(0, H), 0, -R.range(10, 24), R.range(0.3, 0.5), R.pick([C[6], WHITE]), R.chance(0.3) ? 1.6 : 0.8);
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        for (let i = 0; i < N; i++) { const u = clamp((t - i * 0.08) / 0.45); if (u <= 0 || u >= 1) continue; const y = -u * H * 1.05, rx = RX * (1 - 0.55 * u); oval(p, 0, y, rx, rx * WRAP, C[5], 0.6 * (1 - u), g => Math.sin(g) < 0); }   /* the far side of each ring, behind the body */
        ps.draw(p, 'back');
      },
      draw(p) {
        const g0 = clamp(1 - t / 0.5);
        if (g0 > 0) { p.glow(0, -H * 0.5, H * 0.65, C[5], 0.4 * g0); p.glow(0, -H * 0.5, H * 0.3, WHITE, 0.25 * g0); }   /* the body glows inside it */
        for (let i = 0; i < N; i++) {   /* rings of light rising up its body, closing as they climb */
          const u = clamp((t - i * 0.08) / 0.45); if (u <= 0 || u >= 1) continue;
          const y = -u * H * 1.05, rx = RX * (1 - 0.55 * u);
          oval(p, 0, y, rx, rx * WRAP, g => (Math.sin(g * 2 + t * 10) > 0.4 ? WHITE : C[6]), 1 - u * 0.6, g => Math.sin(g) >= 0);
          p.glow(0, y, rx + 3, C[5], 0.25 * (1 - u));
        }
        for (const m of motes) { const u = clamp((t - m.t0) / 0.5); if (u <= 0 || u >= 1) continue; const a = m.a + u * 9, r = RX * (1 - u * 0.7), x = Math.cos(a) * r, y = -u * H * 1.1 + Math.sin(a) * r * WRAP; p.dot(x, y, Math.sin(a) > 0 ? WHITE : C[5], 1 - u); }   /* motes spiralling up round it */
        if (t > 0.42 && t < 0.62) sparkle(p, 0, -H * 1.1, 2 + 5 * Math.sin((t - 0.42) / 0.2 * Math.PI), WHITE, C[6], 0.8);   /* the rings close into a glint over it */
        if (crit && t < 0.45) { const k = 1 - t / 0.45; p.beam(0, -H - 70, 0, 0, 2 + 5 * k, (u, v) => (v < 0.5 ? WHITE : C[6]), u => (0.25 + 0.75 * u) * k); p.glowLine(0, -H - 50, 0, 0, 12, C[5], 0.4 * k); if (t < 0.22) sparkle(p, 0, -H / 2, 16 * (1 - t / 0.22) + 4, WHITE, C[6], 1); }   /* a column of light, a star */
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* ---- the Archangel's arrow of light ---- */
export const HOLY_ARROW = {
  meta: { ...SHOT_META('Arrow of light', HOLY, 200), options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), crit = !!(o.aim && o.aim.crit), Bk = bigOf(o) * 2.2 * (crit ? CRIT_BIG : 1) * 1.2, w = new Wake(o, R, [WHITE, C[6], C[5], C[4]]);
    w.far = 90;
    let t = 0;
    return {
      update(dt) {
        t += dt; w.step(dt);
        if (t < GATHER) return;
        const a = aimOf(o), k = crit ? 2 : 1;
        for (let i = w.count(dt, 0.1 * k, 6 * k); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(4, 16 * Bk), R.range(-1.5, 1.5))); w.ps.spawn(P.STAR, x, y, R.range(-4, 4), -R.range(6, 16), R.range(0.3, 0.5), R.pick([C[5], C[6], WHITE]), R.chance(0.3) ? 1.4 : 0.7); }   /* light shed, floating up */
      },
      drawBack(p) { w.ps.draw(p, 'back'); },
      draw(p) {
        if (t < GATHER) { gather(p, t, WHITE, C[6], C[5]); return; }
        const a = aimOf(o), st = stretchOf(t);
        gust(p, a, Math.min(112, 520 * (t - GATHER)) * (crit ? 1.25 : 1), 3 * Bk, WINDS.gold, t);   /* Dec 20: golden light streaming off it, so the eye follows it from the hand */
        w.ps.draw(p, 'front');
        lightArrow(p, 0, 0, a, Bk, 1 + 0.25 * st);   /* a shaft of light, two pairs of feathers, the head white hot */
        p.glow(0, 0, 9 * Bk, C[5], 0.45); p.glow(...along(a, 2 * Bk, 0), 4 * Bk, WHITE, 0.4);
        if (crit) sparkle(p, ...along(a, 3 * Bk, 0), 11 + 4 * Math.sin(t * 30), WHITE, C[6], 1);
      },
    };
  },
};
/* where it pierces: a flash, and the light floats up to the sky */
export const HOLY_RISE = {
  meta: { name: 'Light rises', size: [120, 200], origin: [60, 150], duration: 1.2, loop: false, fps: 30, options: { dir: null, seed: 1, crit: false } },
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o), Z = o.crit ? CRIT_BIG : 1, N = o.crit ? CRIT_MORE : 1, ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] }), lights = new Lights();
    lights.add(0, 0, 30 * Z, C[5], 0.7, 0.35); lights.add(0, 0, 12 * Z, WHITE, 0.8, 0.08);
    for (let i = 0; i < 12 * N; i++) ps.spawn(P.STAR, R.range(-6, 6) * Z, R.range(-4, 4), R.range(-12, 12) + Math.cos(d) * 30, -R.range(30, 90), R.range(0.6, 1.1), R.pick([C[5], C[6], WHITE]), R.chance(0.35) ? R.range(1.4, 2.4) : 0.8);
    for (let i = 0; i < 6; i++) { const a = d + R.range(-0.8, 0.8), v = R.range(70, 130); ps.spawn(P.MOTE, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.12, 0.22), WHITE, 0.8, 0.02); }
    const fl = floaters(R, 3 * N, { w: 6 * Z, h0: 6, lift: 0, v0: 30, v1: 55, spread: 30, len: 6 * Z, life: 1.05, delay: 0.1 });
    let t = 0;
    return {
      update(dt) { t += dt; stepFloaters(fl, t, dt); ps.update(dt); lights.update(dt); },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p, tt) {
        contact(p, tt, d, C[6]);
        const g = tt < 0.07 ? tt / 0.07 : Math.max(0, 1 - (tt - 0.07) / 0.3);
        if (g > 0.02) { for (let i = 0; i < 4; i++) ray(p, (i / 4) * TAU + Math.PI / 4, 2, 10 * Z * g, 2.5, g); p.glow(0, 0, 16 * Z, C[5], 0.5 * g); }
        drawFloaters(p, fl, t);
        ps.draw(p, 'front'); lights.draw(p);
        if (o.crit && tt < 0.2) sparkle(p, 0, 0, 16 * (1 - tt / 0.2) + 4, WHITE, C[6], 1);
      },
    };
  },
};

/* ---- Judgement: a huge sword of light drops from the sky (Smite's hammer); o.r its reach on the ground (effect px) ---- */
const S_MARK = 0.12, S_HIT = 0.17, S_UP = 1.0, S_GONE = 1.6, S_TOP = -260, BLADE = 86, GUARD = 40;
function sword(p, tipY, cut, a = 1, hot = 0) {   /* point down at (0, tipY); rows below cut are gone (it comes apart from the point up) */
  const top = tipY - BLADE - 18;
  if (cut > tipY - BLADE) p.glowLine(0, Math.min(cut, tipY), 0, tipY - BLADE, 22, C[4], 0.3 * a);   /* its light, under it */
  for (let y = Math.floor(top); y <= Math.ceil(tipY); y++) {
    if (y > cut) continue;
    const back = tipY - y;
    if (back <= BLADE) {   /* the blade: a point, then straight, a white fuller down its middle, lit on the left */
      const hw = back < 16 ? 0.6 + back * 0.42 : 7.3;
      for (let x = -Math.ceil(hw) - 1; x <= Math.ceil(hw) + 1; x++) {
        const ax = Math.abs(x);
        if (ax > hw + 1) continue;
        const c = ax > hw ? C[2] : ax < 1.2 ? WHITE : x < 0 ? (ax > hw - 1.2 ? C[6] : C[5]) : ax > hw - 1.2 ? C[3] : C[4];   /* gold, so it reads at night too */
        p.dot(x, y, hot > 0.5 && ax <= hw ? WHITE : c, a);
      }
    } else if (back <= BLADE + 4) {   /* the guard: winged */
      for (let x = -GUARD / 2; x <= GUARD / 2; x++) p.dot(x, y, back <= BLADE + 2 ? C[6] : C[4], a);
    } else if (back <= BLADE + 14) { for (let x = -1; x <= 1; x++) p.dot(x, y, x < 0 ? C[3] : C[2], a); }   /* the grip */
    else { for (let x = -3; x <= 3; x++) if (Math.hypot(x, y - (top + 2)) <= 2.8) p.dot(x, y, Math.hypot(x + 1, y - (top + 1)) < 1.3 ? WHITE : C[5], a); }   /* the pommel */
  }
  const gy = tipY - BLADE - 2;
  if (gy <= cut) for (const s of [1, -1]) for (const [da, L] of [[0.9, 16], [0.55, 12]]) feather(p, s * GUARD / 2, gy, -Math.PI / 2 - s * da, L, 4, a, -s, hot);   /* wings of light on the guard's ends */
}
export const HOLY_SWORD = {
  meta: { name: 'Sword of judgement', size: [300, 340], origin: [150, 270], duration: 1.8, loop: false, fps: 30, options: { r: 30, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), RR = Math.max(16, o.r || 30), Z = o.crit ? CRIT_BIG : 1, M = o.crit ? CRIT_MORE : 1, stone = hex('#5a5066'), st = [scale(stone, 0.5), scale(stone, 0.75), stone, mix(scale(stone, 1.4), WHITE, 0.1)];
    const ps = new FloorParticles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[3]] }), chips = new FloorBits({ ground: () => 0 }), lights = new Lights();
    const cracks = Array.from({ length: 7 }, (_, i) => { const a = (i / 7) * TAU + R.range(-0.2, 0.2), L = RR * R.range(0.7, 1.05); return { pts: bolt(R, 0, 0, Math.cos(a) * L, Math.sin(a) * L, { jag: 0.28, depth: 3 }), L, cool: R.range(0.9, 1.3) }; });
    const fl = floaters(R, 10, { w: 10, h0: BLADE, lift: 4, v0: 40, v1: 80, spread: 25, len: 7, life: 1.0, delay: 0.25 });
    let t = 0, hit = false;
    const tipY = tt => lerp(S_TOP, 4, ease.inCubic(seg(tt, S_MARK, S_HIT)));
    return {
      update(dt) {
        t += dt;
        if (t < S_MARK && R.chance(0.5)) ps.spawn(P.STAR, R.range(-RR, RR), -R.range(0, 10), 0, -R.range(4, 12), R.range(0.2, 0.4), R.chance(0.5) ? WHITE : C[6], R.range(0.5, 1.2));
        if (!hit && t >= S_HIT) {
          hit = true;
          lights.add(0, -30, 110 * Z, C[5], 1, 0.7); lights.add(0, -8, 50 * Z, WHITE, 0.9, 0.14);
          for (let i = 0; i < 50 * M; i++) { const a = -Math.PI / 2 + R.range(-1.3, 1.3), v = R.range(110, 280); ps.spawn(P.SPARK, R.range(-3, 3), -2, Math.cos(a) * v, Math.sin(a) * v, R.range(0.25, 0.7)); }
          for (let i = 0; i < 12 * M; i++) { const a = -Math.PI / 2 + R.range(-1, 1), v = R.range(90, 220) * Z; chips.add({ kind: BIT.CHUNK, x: R.range(-5, 5), y: -2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 1, drag: 0.4, bounce: 0.35, life: R.range(1, 1.5), a: R.range(0, TAU), va: R.range(-14, 14), s: R.int(1, 3) }); }
          for (let i = 0; i < 26 * M; i++) { const a = -Math.PI / 2 + R.range(-1, 1), v = R.range(60, 200) * Z; ps.spawn(P.GRIT, R.range(-4, 4), -1, Math.cos(a) * v, Math.sin(a) * v, R.range(0.8, 1.3), R.pick(st.slice(1)), R.chance(0.4) ? 2 : 1); }
          for (let i = 0; i < 10; i++) { const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a), gap = R.range(2, 10), v = R.range(50, 130); ps.spawn(P.SMOKE, ca * gap, -R.range(1, 4) + sa * gap * 0.6, ca * v, sa * v - R.range(2, 12), R.range(0.7, 1.1), mix(st[2], C[4], 0.2), R.range(3.5, 6), R.range(0, 0.06), PF.BIG); }
        }
        if (t > S_UP && t < S_GONE) {   /* it comes apart from the point up: the light floats back to the sky */
          const cut = 4 - (BLADE + 18) * seg(t, S_UP, S_GONE - 0.1);
          for (let i = 0; i < 3; i++) ps.spawn(P.STAR, R.range(-5, 5), cut, R.range(-8, 8), -R.range(30, 70), R.range(0.5, 0.9), R.pick([WHITE, C[6], C[5]]), R.chance(0.4) ? 1.6 : 0.8);
        }
        if (t > S_UP - 0.2) stepFloaters(fl, t - (S_UP - 0.2), dt);
        chips.update(dt); ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        /* its reach on the ground: marked before it falls, burning after, cooling */
        const k = t < S_HIT ? smooth(0, S_MARK, t) : clamp(1 - (t - S_HIT - 0.5) / 0.8), hot = t >= S_HIT && t < S_HIT + 0.3;
        if (k > 0) {
          const th = (t < S_HIT ? 3 : hot ? 8 : 5) * k;   /* a solid band that thins away */
          if (th > 0.4) eachBand(p, 0, 0, RR - th, RR, (x, y, d) => { const q = (RR - d) / th; p.blendPx(x, y, hot || q < 0.3 ? WHITE : q < 0.65 ? C[5] : C[4], 1); });
          softRing(p, 0, 0, RR, 6, C[5], (hot ? 0.6 : 0.25) * k);
          for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + t * 0.5; plus(p, Math.cos(a) * RR, Math.sin(a) * RR, Math.max(1, Math.round(4 * k)), 1, 1); }
        }
        if (t >= S_HIT) {   /* cracks glowing out from where it stands, cooling */
          const grow = ease.outCubic(seg(t, S_HIT, S_HIT + 0.1));
          for (const c of cracks) { const n = Math.max(1, Math.round((c.pts.length - 1) * grow)); for (let i = 0; i < n; i++) { const [x0, y0] = c.pts[i], [x1, y1] = c.pts[i + 1], dd = Math.hypot(x0, y0) / c.L, heat = clamp(1 - (t - S_HIT) / c.cool - dd * 0.5); if (heat <= 0) continue; for (let v = 0, w = heat > 0.5 ? 3 : heat > 0.2 ? 2 : 1; v < w; v++) p.line(x0, y0 + v, x1, y1 + v, v === 1 && heat > 0.5 ? WHITE : heat > 0.7 ? C[6] : heat > 0.35 ? C[5] : C[4]); if (i % 2 === 0) p.glow(x0, y0, 8, C[4], 0.4 * heat); } }
          const sk = seg(t, S_HIT, S_HIT + 0.4);
          if (sk < 1) band(p, 0, 0, 6 + (RR + 24) * ease.outCubic(sk), 1, Math.max(1, 5 * (1 - sk)), 1.15 - sk, HOLY.slice(3), () => true, sk < 0.12);   /* the shockwave over its reach */
        }
        ps.draw(p, 'back');
      },
      draw(p) {
        if (t < S_HIT) {   /* the glint in the sky, light gathering to the mark */
          const u = seg(t, 0, S_MARK);
          sparkle(p, 0, S_TOP + 20, 3 + 8 * u, WHITE, C[6], 0.8);
          p.glowLine(0, S_TOP + 20, 0, 0, 5, C[4], 0.18 * u);
          if (t > S_MARK) {   /* the fall: stretched, speed lines above it */
            const y = tipY(t);
            for (const [dx, k] of [[-8, 0.5], [-3, 0.9], [3, 0.8], [8, 0.5]]) p.line(dx, Math.max(S_TOP, y - BLADE - 90), dx, y - BLADE, v => (v > 0.7 ? C[6] : C[4]), v => v * k);
            sword(p, y, 99, 1, 1);
          }
        } else {
          const cut = t < S_UP ? 99 : 4 - (BLADE + 18) * seg(t, S_UP, S_GONE - 0.1), a = t < S_GONE ? 1 : 0;
          if (a > 0) sword(p, 4, cut, 1, t < S_HIT + 0.06 ? 1 : 0);   /* it stands in the ground, shining, then comes apart */
          if (t < S_UP) p.glow(0, -BLADE / 2, 26 + 4 * Math.sin(t * 8), C[5], 0.3);
          const ai = seg(t, S_HIT + 0.04, S_HIT + 0.5);
          if (ai < 1) p.glowLine(0, S_TOP + 16, 0, -BLADE, 10, C[5], 0.4 * (1 - ai));   /* its afterimage in the sky */
          const dm = seg(t, S_HIT, S_HIT + 0.28);
          if (dm < 1) { const r = (10 + 46 * ease.outCubic(dm)) * Z; p.arc(0, 0, r, Math.max(1, 3 * (1 - dm)), Math.PI, TAU, (u, v) => (dm < 0.2 || v > 0.6 ? WHITE : C[5]), 1.1 - dm); }   /* the air shock: a dome thrown up over it */
          if (t < S_HIT + 0.07) { p.circle(0, -6, 18 * Z, WHITE); p.circle(0, -6, 22 * Z, C[6], 0.6); }   /* squashed flat: the white frame */
          if (t < S_HIT + 0.25) sparkle(p, 0, -10, 20 * Z * (1 - (t - S_HIT) / 0.25), WHITE, C[5], 0.7);
        }
        for (const b of chips.list) { const r = 0.6 + b.s * 0.7, f = Math.min(1, b.life / 0.5); p.ellipse(b.x, b.y, r + 0.4, r, b.s > 1 ? st[1] : st[2], f); }
        drawFloaters(p, fl, Math.max(0, t - (S_UP - 0.2)));
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* ---- Gospel's energy: notes fly from her (o.from, effect px from the hero) to the hero and burst there ---- */
export const HYMN_GIFT = {
  meta: { name: 'Hymn', size: [480, 480], origin: [240, 260], duration: 0.95, loop: false, fps: 30, options: { from: [-40, 0], h: 30, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), [fx, fy] = o.from || [-40, 0], H = o.h || 30, cy = -H * 0.55, FLY = 0.38;
    const ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] }), lights = new Lights();
    const notes = Array.from({ length: 3 }, (_, i) => ({ t0: i * 0.06, lift: R.range(22, 36), s: i % 2 ? 1 : -1 }));
    const at = (n, u) => { const mx = fx / 2, my = Math.min(fy, cy) / 2 + cy / 2 - n.lift, k = 1 - u; return [k * k * fx + 2 * k * u * mx + u * u * 0, k * k * (fy + cy) + 2 * k * u * my + u * u * cy]; };   /* an arc over, from her chest to the hero's */
    let t = 0, landed = false;
    return {
      update(dt) {
        t += dt;
        for (const n of notes) { const u = (t - n.t0) / FLY; if (u > 0 && u < 1 && R.chance(0.7)) { const [x, y] = at(n, u); ps.spawn(P.STAR, x, y, R.range(-4, 4), -R.range(2, 8), R.range(0.2, 0.35), R.pick([C[6], WHITE]), 0.7); } }
        if (!landed && t > FLY + 0.12) { landed = true; lights.add(0, cy, 26, C[5], 0.6, 0.3); for (let i = 0; i < 10; i++) { const a = R.range(0, TAU), v = R.range(20, 50); ps.spawn(P.STAR, Math.cos(a) * 3, cy + Math.sin(a) * 3, Math.cos(a) * v, Math.sin(a) * v - 15, R.range(0.3, 0.5), R.pick([C[5], C[6], WHITE]), R.chance(0.3) ? 1.6 : 0.8); } }
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        ps.draw(p, 'front');
        for (const n of notes) { const u = (t - n.t0) / FLY; if (u <= 0 || u >= 1) continue; const [x, y] = at(n, ease.inOutCubic(u)); bigNote(p, x + Math.sin(u * 12) * 4 * n.s, y, 2, n.s, C[5]); p.glow(x, y, 12, C[4], 0.5); }   /* notes on an arc, dancing as they go */
        const u = (t - FLY - 0.12) / 0.45;
        if (u > 0 && u < 1) {   /* they burst at the hero: a ring, plus signs rising */
          p.ring(0, cy, 5 + 24 * ease.outCubic(u), Math.max(0.6, 5 * (1 - u)), u < 0.2 ? WHITE : u < 0.6 ? C[5] : C[4]);
          p.glow(0, cy, 14, C[5], 0.5 * (1 - u));
          for (let i = 0; i < 2; i++) plus(p, (i ? 13 : -12), cy - 6 - u * 24 - i * 6, u < 0.7 ? 5 : 3, u < 0.7 ? 3 : 1, 1);
        }
        lights.draw(p);
      },
    };
  },
};

/* ---- Conversion: the enemy is turned to the light. o.h its height (effect px) ---- */
const CV_POUR = 0.35, CV_FLASH = 0.6;
export const CONVERT = {
  meta: { name: 'Conversion', size: [200, 260], origin: [100, 200], duration: 1.6, loop: false, fps: 30, options: { h: 26, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), H = o.h || 26;
    const ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] }), lights = new Lights();
    const motes = Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * TAU, r: R.range(34, 48), t0: R.range(0, 0.15), y0: R.range(-H, 0) }));
    const ash = Array.from({ length: 16 }, () => ({ x: R.range(-7, 7), y: -R.range(2, H), vx: R.range(-30, 30), vy: R.range(-20, 10), t0: R.range(0.15, 0.55), c: R.pick(ASH.slice(1)) }));
    const fl = Array.from({ length: 8 }, (_, i) => { const a = -Math.PI / 2 + (i / 7 - 0.5) * 2.6; return { x: 0, y: -H * 0.6, vx: Math.cos(a) * R.range(60, 110), vy: Math.sin(a) * R.range(60, 110), ang: a, va: R.range(-3, 3), side: R.sign() }; });
    let t = 0, flashed = false;
    return {
      update(dt) {
        t += dt;
        for (const q of ash) if (t > q.t0) { q.vy += 20 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx -= q.vx * 1.5 * dt; }
        if (!flashed && t >= CV_FLASH) { flashed = true; lights.add(0, -H / 2, 60, WHITE, 0.9, 0.15); lights.add(0, -H / 2, 70, C[5], 0.7, 0.6); for (let i = 0; i < 20; i++) { const a = R.range(0, TAU), v = R.range(40, 110); ps.spawn(P.STAR, Math.cos(a) * 4, -H / 2 + Math.sin(a) * 4, Math.cos(a) * v, Math.sin(a) * v - 30, R.range(0.4, 0.8), R.pick([C[5], C[6], WHITE]), R.chance(0.4) ? 2 : 1); } }
        if (t > CV_FLASH) for (const f of fl) { f.vx -= f.vx * 3 * dt; f.vy -= f.vy * 3 * dt; f.vy += 14 * dt; f.x += f.vx * dt; f.y += f.vy * dt; f.ang += f.va * dt; }
        if (t < CV_FLASH && R.chance(0.7)) ps.spawn(P.STAR, R.range(-10, 10), -R.range(0, H), 0, -R.range(10, 26), R.range(0.3, 0.5), R.pick([C[6], WHITE]), 0.8);
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { ps.draw(p, 'back'); const k = clamp(1 - Math.abs(t - CV_FLASH) / 0.6); if (k > 0) softRing(p, 0, 0, 24, 10, C[5], k * 0.8); },
      draw(p) {
        const pour = seg(t, 0, CV_POUR), fade = clamp(1 - (t - CV_FLASH) / 0.7);
        if (t < CV_FLASH + 0.7) { const w = (2 + 12 * ease.outCubic(pour)) * (t < CV_FLASH ? 1 : fade), rise = t < CV_FLASH ? 0 : 150 * (1 - fade);
          for (let y = -195; y <= -rise; y++) { const e = w * (0.55 + 0.45 * (1 + y / 195)) + Math.sin(y * 0.15 - t * 24) * 0.9; if (e < 0.6) continue; for (let x = -Math.ceil(e); x <= Math.ceil(e); x++) { const q = Math.abs(x) / e; if (q <= 1) p.blend(x, y, q < 0.3 ? WHITE : q < 0.65 ? C[5] : C[4], q < 0.65 ? 0.8 : 0.6); } }   /* a solid shaft, its edge alive; it lifts off the ground as it ends */
          p.glowLine(0, -150, 0, 0, 24, C[4], 0.45 * Math.min(1, pour * 2) * (t < CV_FLASH ? 1 : fade)); }   /* light pours down on it */
        for (const m of motes) { const u = clamp((t - m.t0) / (CV_FLASH - m.t0)); if (u <= 0 || u >= 1) continue; const a = m.a + u * 10, r = 5 + (m.r - 5) * (1 - u), y = lerp(m.y0, -H / 2, u) + Math.sin(a) * r * WRAP; p.circle(Math.cos(a) * r, y, 1.8, Math.sin(a) > 0 ? WHITE : C[5]); }   /* motes spiralling in round it, tightening */
        for (const q of ash) { const u = (t - q.t0) / 0.6; if (u <= 0 || u >= 1) continue; p.dot(q.x, q.y, q.c, 1 - u); if (u < 0.4) p.dot(q.x + 1, q.y, q.c, 1 - u); }   /* the darkness peels off it */
        if (t > CV_FLASH) {
          if (t < CV_FLASH + 0.08) { p.glow(0, -H / 2, 30, WHITE, 0.9); p.ellipse(0, -H / 2, 9, H * 0.6, WHITE); }   /* the flash */
          for (const f of fl) feather(p, f.x, f.y, f.ang, 15 * Math.min(1, fade * 1.8), 4.4 * Math.min(1, fade * 1.8), 1, f.side, t < CV_FLASH + 0.06 ? 1 : 0);   /* feathers of light burst out */
          const u = (t - CV_FLASH) / 0.4;   /* a ring of light thrown out; the halo goes with the soul (fx/saints.js SPIRIT_LIGHT) */
          if (u < 1) p.ring(0, -H / 2, 12 + 46 * ease.outCubic(clamp(u)), Math.max(0.6, 7 * (1 - u)), u < 0.25 ? WHITE : u < 0.7 ? C[5] : C[4]);
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
