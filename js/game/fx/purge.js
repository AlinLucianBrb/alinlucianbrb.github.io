/* Purge, the Inquisitor's ultimate: judged by the light (Dec 22, practice round 1: Alin's pick of five looks). "Purge should strip
   enemies of their defenses in a holy way, since the inquisitor is a member of the church." Every step is caused by the one
   before and adds to it: the mace strikes; a church's rose window is drawn on the ground in thin gold; a shaft of light falls on
   each enemy, nearest first; its shield cracks in it, and its armor floats up it, steel to gold to white; every enemy stripped
   fills its part of the window with coloured glass; the full window blazes, and its glass flies apart. That is the end: a cross
   stamped on each enemy after it was too much ("if they end just there, it would be so much better").
   In a match (game.js ultCue) it is played in pieces: part 'floor' (the window, under everyone), 'mace' (the strike) and one
   'foe' for each enemy, riding on it (times: its own from judge(), alive(): false once it has died). 'all' is the whole scene, for
   the studio. o.R his reach, o.foes [{ x, y, h }] (or a function giving them, in the same order), o.tip where the mace lands.
   Effect px, (0, 0) the middle of his tile (of a 'foe': its feet).
   Disney's rules: light drawn into the mace before it strikes, a thin line before each shaft opens, the enemy trembles before
   its shield goes; shields stretch in, the shafts overshoot and settle; dust, plates and glass go on after; the glass pours in
   fast and the last blaze is held a moment; armor and glass turn and fly on curves. */
import { Particles, Lights, P, Rng, sparkle, clamp, smooth, lerp, ease, TAU, WHITE, hex } from '../../vendor/pixelfx/core/index.js';
import { HOLY } from './holy.js';
import { shield } from './oath.js';
import { livingEdge } from './edge.js';

export const C = HOLY.map(hex), OUT = hex('#2a1a24'), ST = ['#1a1a24', '#3a3d4a', '#6a7080', '#a0a8b8', '#dde2ea'].map(hex);
export const GOLD = [WHITE, C[5], C[4]], SPARKS = [WHITE, C[6], C[5], C[4]], HERO_Y = 24, STRIKE = 0.14;   /* s: the mace lands */
const FOES = [{ x: -118, y: -16, h: 112 }, { x: -66, y: 122, h: 112 }, { x: 84, y: -58, h: 112 }, { x: 122, y: 84, h: 112 }];   /* the studio's */
export const scene = (name, duration, foeAt, more = {}) => ({ name, size: [560, 620], origin: [280, 350], duration, loop: false, fps: 30, stage: { hero: 'inquisitor', heroY: HERO_Y, foeAt }, options: { R: 200, seed: 1, part: 'all', foes: FOES, ...more } });
export const near = foes => (foes || []).map((f, i) => ({ ...f, i, d: Math.hypot(f.x, f.y) })).sort((a, b) => a.d - b.d);

/* ---- pieces both looks use ---- */
/* a piece of armor: heat 0 steel, 0.5 gold, 1 white */
export function plate(p, x, y, a, s, kind, heat, k = 1) {
  const ca = Math.cos(a), sa = Math.sin(a), at = ([u, v]) => [x + (ca * u - sa * v) * s, y + (sa * u + ca * v) * s];
  const S = kind === 0 ? [[-1, 0.5], [-0.8, -0.4], [0, -0.85], [0.8, -0.4], [1, 0.5], [0, 0.2]] : kind === 1 ? [[-0.7, -0.8], [0.7, -0.8], [0.6, 0.5], [0, 1], [-0.6, 0.5]] : [[-0.9, -0.45], [0.9, -0.45], [0.7, 0.45], [-0.7, 0.45]];
  const [dark, main, lit] = heat < 0.3 ? [ST[1], ST[2], ST[4]] : heat < 0.65 ? [C[2], C[3], C[5]] : heat < 0.85 ? [C[3], C[5], WHITE] : [C[5], WHITE, WHITE];
  p.poly(S.map(q => at([q[0] * (1 + 1.6 / s), q[1] * (1 + 1.6 / s)])), heat < 0.65 ? OUT : C[3], k); p.poly(S.map(at), dark, k);
  p.poly(S.map(([u, v]) => at([u * 0.75, v * 0.75 - 0.08])), main, k); p.line(...at([-0.5, -0.4]), ...at([0.4, -0.5]), lit, k);
}
/* the mace lands at (x, y): light drawn in, a flash, sparks off the floor */
export const drawIn = (ps, R, [x, y]) => { for (let i = 0; i < 4; i++) { const a = R.range(0, TAU), d = R.range(22, 46); ps.spawn(P.MOTE, x + Math.cos(a) * d, y + Math.sin(a) * d, -Math.cos(a) * d * 6, -Math.sin(a) * d * 6, 0.15, C[6], 0.9); } };
export const strikes = (ps, lights, R, [x, y]) => { lights.add(x, y, 80, C[4], 1, 0.3); lights.add(x, y, 36, WHITE, 1, 0.1); for (let i = 0; i < 26; i++) { const a = -Math.PI * R.next(), v = R.range(70, 210); ps.spawn(P.SPARK, x, y, Math.cos(a) * v, Math.sin(a) * v, R.range(0.2, 0.45)); } };
export function struck(p, t, [x, y]) {
  if (t < STRIKE) { const u = t / STRIKE; sparkle(p, x, y, 4 + 14 * u, WHITE, C[5], 0.6 + 0.4 * u); p.glow(x, y, 14 + 22 * u, C[4], 0.5 + 0.3 * u); return; }
  const u = (t - STRIKE) / 0.16; if (u < 1) { sparkle(p, x, y, 34 * (1 - u) + 4, WHITE, C[6], 1); p.glow(x, y, 50, C[5], 0.7 * (1 - u)); }
}
/* the enemy's defense shows: a shield that stretches in and settles; crack 0..1 */
export const shown = (p, x, y, H, age, crack, dx = 0) => shield(p, x + dx, y, H * 0.2 * ease.outBack(clamp(age / 0.12), 2.4), H * 0.27 * (1 + 0.25 * (1 - clamp(age / 0.12))), 1, 0, 0, crack);

/* ---- when ---- */
const OPEN = 0.46, FALLS = 0.1, SLANT = 0.32, PETALS = 12, FILL = 0.36, BREAKS = 0.12;
/* for n enemies, nearest first: when each one's light starts to fall, lands and strips it, and when the full window blazes. A
   crowd is judged faster, so it always ends in the same time. */
export function judge(n) {
  const gap = Math.min(0.1, 0.45 / Math.max(1, n)), foes = Array.from({ length: n }, (_, k) => { const t0 = OPEN + 0.03 + k * gap; return { t0, land: t0 + FALLS, split: t0 + FALLS + 0.24 }; });
  return { foes, toll: (n ? foes[n - 1].split : OPEN) + 0.5 };
}
/* one enemy's piece, on its own clock: it starts startIn s after the cast and is over at endAt (pixelfx.js playOn) */
export const turnOf = ({ t0, land, split }, toll) => ({ startIn: t0, endAt: toll - t0 + 0.55, times: { t0: 0, land: land - t0, split: split - t0, toll: toll - t0 } });
/* what the enemy itself does (drawn only: game.js, juice.js raise): lifted this many effect px, its height share; ks on its times */
export const RISE = 9;
export const liftKeys = ({ split, toll }) => [[split, 0], [split + 0.12, RISE * 1.2], [split + 0.25, RISE], [toll, RISE], [toll + 0.1, 0]];
export const squashKeys = ({ split, toll }) => [[split, 1], [split + 0.05, 1.08], [split + 0.2, 1.03], [toll, 1.03], [toll + 0.1, 1.05], [toll + 0.13, 0.86], [toll + 0.26, 1.03], [toll + 0.34, 1]];
const keyed = (t, ks) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) return lerp(ks[i - 1][1], ks[i][1], (t - ks[i - 1][0]) / (ks[i][0] - ks[i - 1][0])); return ks.at(-1)[1]; };
const plan = foes => { const list = near(foes), { foes: at, toll } = judge(list.length); list.forEach((f, k) => Object.assign(f, at[k], { toll })); return { list, toll }; };
function winFoe(t, i, o) {   /* the same, for the studio */
  const f = plan(o.foes).list.find(q => q.i === i); if (!f) return {};
  const sy = keyed(t, squashKeys(f)), lit = at => t >= at && t < at + 0.06;
  return { dx: t > f.split - 0.14 && t < f.split ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0, dy: -keyed(t, liftKeys(f)), sy, sx: 2 - sy > 1 ? 1 + (1 - sy) * 0.6 : 1, white: lit(f.land) || lit(f.split) || lit(f.toll) };
}

/* ---- the window ---- */
/* the rose window, once for a size: for each px of the disc its pane (0 none, 1 a line of the tracery, 2.. the glass, a pane's rim
   darker than its middle) and its slice of the twelve */
const windows = new Map(), BLUE = ['#1a2f6e', '#3157ac', '#8fb4f0'].map(hex), ROSE = ['#6a1a30', '#b8383f'].map(hex);
const GLASS = [0, 0, C[5], WHITE, C[3], C[4], ROSE[0], ROSE[1], BLUE[0], BLUE[1], C[3], C[4], C[4], C[6]];   /* pairs: rim, middle */
function paneAt(R, x, y) {
  const d = Math.sqrt(x * x + y * y), q = d / R; if (q > 0.97) return 0;
  const slot = Math.atan2(y, x) / TAU * PETALS, k = Math.floor(slot + 0.5), off = Math.abs(slot - k) / PETALS * TAU * d, odd = (k % 2 + 2) % 2, line = v => Math.abs(d - v * R) < 1.2, glass = (id, e) => e < 1.7 ? 1 : e < 4.4 ? id : id + 1;
  if (q < 0.07) return glass(2, 0.07 * R - d);
  if (q < 0.26) { const s6 = Math.abs(slot / 2 - Math.round(slot / 2)) / 6 * TAU * d; return glass((Math.round(slot / 2 - 0.5) % 2 + 2) % 2 ? 6 : 4, Math.min(s6, d - 0.07 * R, 0.26 * R - d)); }   /* the eye: six wedges */
  if (line(0.29) || line(0.925)) return 1;
  if (q > 0.3 && q < 0.75) {   /* twelve pointed lights, the point outward */
    const u = (q - 0.31) / 0.43, w = u < 0 || u > 1 ? -9 : (u < 0.6 ? lerp(0.62, 0.9, u / 0.6) : 0.9 * Math.sqrt(Math.max(0, 1 - ((u - 0.6) / 0.4) ** 1.6))) * Math.PI / PETALS * R * (0.31 + 0.43 * Math.min(u, 0.6)), e = w - off;
    if (e > 0) return u > 0.58 ? glass(10, Math.min(e, (u - 0.58) * 0.43 * R + 0.8)) : glass(odd ? 6 : 8, Math.min(e, u * 0.43 * R, (0.58 - u) * 0.43 * R + 0.8));
  }
  const h = (Math.floor(slot) + 0.5) / PETALS * TAU, hx = x - Math.cos(h) * R * 0.81, hy = y - Math.sin(h) * R * 0.81, e = 0.078 * R - Math.sqrt(hx * hx + hy * hy);   /* a round light between each two */
  return e > 0 ? glass(12, e) : 0;
}
const MIRRORS = [[1, -1], [-1, -1], [1, 1], [-1, 1]];
function windowOf(R) {
  let w = windows.get(R); if (w) return w;
  const n = R * 2 + 1, pane = new Uint8Array(n * n), slice = new Uint8Array(n * n), far = new Uint16Array(n * n).fill(R + 1), eye = 0.26 * R;
  for (let y = 0; y <= R; y++) for (let x = 0; x <= R; x++) {   /* a quarter is worked out, the other three are its mirrors (the eye's wedges change colour across the level line) */
    const d2 = x * x + y * y; if (d2 > (R + 0.5) * (R + 0.5)) break;
    const d = Math.sqrt(d2), id = paneAt(R, x, y), k = Math.floor(Math.atan2(y, x) / TAU * PETALS + 0.5), other = d < eye && id >= 4 && id < 8 ? id ^ 2 : id;
    for (const [mx, my] of MIRRORS) { const at = (R + my * y) * n + R + mx * x; far[at] = Math.round(d); pane[at] = my < 0 ? other : id; const q = mx < 0 ? PETALS / 2 - k : k; slice[at] = (my < 0 ? PETALS - q : q) % PETALS; }
  }
  if (windows.size > 6) windows.clear(); windows.set(R, w = { n, pane, slice, far }); return w;
}
function floorOf(o, R) {
  const RR = Math.round(o.R || 200), live = typeof o.foes === 'function' ? o.foes : null, { list, toll } = plan(live ? live() : o.foes), { n, pane, slice, far } = windowOf(RR), ps = new Particles({ rng: R, sparks: SPARKS }), lights = new Lights(), glass = [];
  /* each slice belongs to the enemy nearest its angle, and fills with glass when that one is stripped */
  const turn = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const lightAt = Array.from({ length: PETALS }, (_, k) => { let best = toll, d0 = 9; for (const f of list) { const d = turn(Math.atan2(f.y, f.x), k / PETALS * TAU); if (d < d0) { d0 = d; best = f.split; } } return best; });
  const lit = new Uint32Array(GLASS.length), bare = new Uint32Array(GLASS.length);
  let t = 0, broken = false;
  return {
    update(dt) {
      t += dt;
      if (live) { const now = live(); for (const f of list) if (now[f.i]) { f.x = now[f.i].x; f.y = now[f.i].y; } }   /* they walk on: their light goes with them */
      if (t > STRIKE && t < OPEN) { const r = RR * ease.outCubic((t - STRIKE) / (OPEN - STRIKE)); for (let i = 0; i < 4; i++) { const a = R.range(0, TAU); ps.spawn(P.STAR, Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * 14, Math.sin(a) * 14 - 12, R.range(0.3, 0.6), R.pick([C[5], WHITE]), R.range(0.8, 1.6)); } }
      if (!broken && t >= toll) {
        broken = true; lights.add(0, 0, RR, C[4], 0.9, 0.4);
        for (let i = 0; i < 90; i++) { const a = R.range(0, TAU), d = RR * Math.sqrt(R.range(0.06, 0.95)), v = R.range(50, 190); glass.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, vx: Math.cos(a) * v, vy: Math.sin(a) * v - R.range(50, 130), a: R.range(0, TAU), va: R.range(-12, 12), s: R.range(3, 7), c: R.pick([ROSE[1], BLUE[1], BLUE[2], C[4], C[5], C[6]]), wait: BREAKS + d / RR * 0.12, age: 0, life: R.range(0.3, 0.5) }); }
      }
      for (const q of glass) { q.age += dt; if (q.age < q.wait) continue; q.vx -= q.vx * 1.6 * dt; q.vy += (230 - q.vy * 1.6) * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt; }
      ps.update(dt); lights.update(dt);
    },
    draw(p) {
      if (t < STRIKE) return;
      const q = ease.outCubic(clamp((t - STRIKE) / (OPEN - STRIKE))), r = RR * q, h = list.reduce((s, f) => s + smooth(f.split, f.split + 0.4, t), 0) / Math.max(1, list.length), blaze = t > toll ? Math.exp(-(t - toll) * 7) : 0, broke = clamp((t - toll - BREAKS) / 0.2), f = 1 - clamp((t - toll - BREAKS - 0.06) / 0.42);
      if (broke < 1) {
        const hole = RR * 1.02 * broke, fill = lightAt.map(at => RR * 1.05 * ease.outCubic(clamp((t - at) / FILL))), X = p.cellX(0.5, 0.5) - RR, Y = p.cellY(0.5, 0.5) - RR;
        for (let id = 1; id < GLASS.length; id++) { bare[id] = id === 1 ? (blaze > 0.3 ? C[6] : C[4]) : 0; lit[id] = id === 1 ? C[6] : blaze > 0.55 ? WHITE : blaze > 0.25 ? (id & 1 ? WHITE : C[6]) : GLASS[id]; }
        for (let j = Math.max(0, Math.ceil(RR - r)); j <= Math.min(n - 1, RR + r); j++) {
          const half = Math.floor(Math.sqrt(Math.max(0, r * r - (j - RR) ** 2)));
          for (let i = RR - half, at = j * n + i; i <= RR + half; i++, at++) {
            const d = far[at], id = pane[at]; if (d < hole) continue;
            if (q < 1 && r - d < 8) { p.put(X + i, Y + j, r - d < 4 ? WHITE : C[6]); continue; }   /* the light running out draws it */
            if (id === 0) { if (blaze > 0.55) p.blendPx(X + i, Y + j, C[5], 0.85); continue; }
            const reach = fill[slice[at]], c = reach > d ? (id > 1 && reach - d < 9 && reach < RR ? WHITE : lit[id]) : bare[id];   /* the glass pours in from the eye outward, white at its edge */
            if (c) p.put(X + i, Y + j, c);
          }
        }
      }
      const push = t > OPEN ? 3 * Math.sin(clamp((t - OPEN) / 0.15) * Math.PI) : 0;
      livingEdge(p, r + push + 6 * blaze, { pal: GOLD, w: 4 + 2 * h + 2 * blaze, a: f, glow: [12 + 8 * h + 8 * blaze, 0.4 + 0.3 * h], crawl: t > OPEN ? t : null });
      for (const s of list) { const u = clamp((t - s.land) / 0.12), k = 1 - smooth(toll, toll + 0.25, t); if (t > s.land && k > 0) { p.glow(s.x, s.y, 48 * ease.outBack(u, 2), C[5], 0.85 * k); p.ring(s.x, s.y, 27 * ease.outBack(u, 2) * (0.3 + 0.7 * k), 2, C[6]); } }
      for (const q of glass) { const u = (q.age - q.wait) / q.life; if (u <= 0 || u >= 1) continue; const s = q.s * (1 - 0.3 * u), ca = Math.cos(q.a), sa = Math.sin(q.a), w = Math.abs(Math.cos(q.a * 1.7)) * 0.8 + 0.2; p.poly([[q.x + ca * s, q.y + sa * s], [q.x - sa * s * w, q.y + ca * s * w], [q.x - ca * s * 0.8, q.y - sa * s * 0.8]], w > 0.9 ? WHITE : q.c, u > 0.7 ? (1 - u) / 0.3 : 1); }
      ps.draw(p, 'back'); ps.draw(p, 'front'); lights.draw(p);
    },
  };
}

/* ---- the strike, and one enemy in its light ---- */
function maceOf(o, R) {
  const ps = new Particles({ rng: R, sparks: SPARKS }), lights = new Lights(); let t = 0, hit = false;
  return { update(dt) { t += dt; if (t < STRIKE) drawIn(ps, R, o.tip); else if (!hit) { hit = true; strikes(ps, lights, R, o.tip); } ps.update(dt); lights.update(dt); }, draw(p) { struck(p, t, o.tip); ps.draw(p, 'front'); lights.draw(p); } };
}
const RAYS = 48, ray = new Float32Array(RAYS + 1);
function foeOf(f, R, alive = () => true, n = 1) {   /* n: how many stand in the light: a crowd's shafts lie over each other, each is fainter */
  const thin = Math.min(1, Math.sqrt(3 / Math.max(1, n)));
  const ps = new Particles({ rng: R, sparks: SPARKS }), lights = new Lights(), my = f.y - f.h * 0.5, { t0, land, split, toll } = f; let t = 0, landed = false, stripped = false, died = null;
  const plates = Array.from({ length: 9 }, (_, i) => ({ x: R.range(-0.2, 0.2) * f.h, y: -R.range(0.12, 0.85) * f.h, a: R.range(-0.5, 0.5), va: R.sign() * R.range(1.5, 5), s: f.h * R.range(0.045, 0.085), kind: i % 3, wait: R.range(0, 0.14), up: f.h * R.range(1.05, 1.7), life: R.range(0.55, 0.75) }));
  return {
    update(dt) {
      t += dt; if (died === null && !alive()) died = t;
      if (!landed && t >= land) { landed = true; lights.add(f.x, f.y, 52, C[4], 0.7, 0.2); for (let i = 0; i < 14; i++) { const a = R.range(0, TAU), v = R.range(40, 130); ps.spawn(P.SPARK, f.x, f.y, Math.cos(a) * v, Math.sin(a) * v * 0.8, R.range(0.15, 0.35)); } }
      if (!stripped && t >= split && died === null) { stripped = true; lights.add(f.x, my, f.h * 0.8, C[5], 1, 0.35); lights.add(f.x, my, f.h * 0.4, WHITE, 1, 0.1); for (let i = 0; i < 22; i++) { const a = R.range(0, TAU), v = R.range(60, 200); ps.spawn(P.SPARK, f.x, my, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.4)); } }
      if (t > land && t < Math.min(toll + 0.1, died ?? 9) && R.chance(dt * (t > split ? 100 : 45))) { const h = R.range(0, f.h * 1.3), v = t > split ? R.range(50, 120) : -R.range(4, 14); ps.spawn(P.STAR, f.x + R.range(-22, 22) + h * SLANT, f.y - h, v * SLANT, -v, R.range(0.3, 0.7), R.pick([C[5], C[6], WHITE]), R.range(0.7, 1.7)); }   /* dust in the light, then drawn up it */
      ps.update(dt); lights.update(dt);
    },
    draw(p) {
      /* the shaft: a thin line drops first, then it opens, holds, flares as the window blazes and closes */
      const a0 = t - t0, end = t - toll, T = Math.round(f.h * 2.1), shut = died === null ? 1 : 1 - clamp((t - died) / 0.2);
      if (a0 >= 0 && end < 0.3 && shut > 0) {
        const fall = clamp(a0 / FALLS), line = t < land, open = line ? 0.08 : ease.outBack(clamp((t - land) / 0.12), 2), w = shut * Math.min(40, f.h * 0.225) * open * (1 + 0.04 * Math.sin(t * 13 + (f.i || 0))) * (end > 0 ? (1 + 0.5 * Math.exp(-end * 12)) * (1 - smooth(0.08, 0.3, end)) : 1), al = thin * (t > split ? 0.46 : 0.34) + (end > 0 && end < 0.08 ? 0.35 : 0);
        for (let i = 0; i <= RAYS; i++) ray[i] = al * (0.75 + 0.25 * Math.sin(i / RAYS * 17 + t * 3));
        if (w > 0.6) for (let y = 0; y < T; y++) {
          const v = y / T; if (v < 1 - fall) continue;   /* not down yet */
          const k = Math.min(1, (1 - v) * 1.8), x0 = f.x + y * SLANT, hw = w * (1 - 0.25 * v), X0 = p.cellX(x0 - hw, 0), X1 = p.cellX(x0 + hw, 0), Y = p.cellY(0, f.y - y), step = RAYS / Math.max(1, X1 - X0);
          for (let sx = X0; sx <= X1; sx++) { if (line) { p.blendPx(sx, Y, WHITE, 0.95 * k); continue; } const e = Math.min(sx - X0, X1 - sx); p.add(sx, Y, e < 2 ? C[6] : C[5], (e < 2 ? 0.45 + 0.3 * thin : ray[Math.round((sx - X0) * step)]) * k); }
        }
      }
      if (t > land - 0.02 && t < split && died === null) { const crack = clamp((t - land - 0.1) / 0.14); p.glow(f.x, my, 36 + 12 * crack, C[4], 0.12 + 0.3 * crack); shown(p, f.x, my, f.h, t - land + 0.02, crack, crack > 0 ? (Math.floor(t * 40) % 2 ? 1 : -1) : 0); }
      if (stripped) {
        const a = t - split;
        for (const s of [-1, 1]) { const u = a / 0.6; if (u < 1) { const y = ease.inQuad(u) * f.h * 1.15 - 6 * Math.sin(Math.min(1, u * 3) * Math.PI), x = s * (10 * ease.outCubic(Math.min(1, u * 2)) + 5); shield(p, f.x + x - s * 5 + y * SLANT, my - y, f.h * 0.2, f.h * 0.27, 1 - smooth(0.7, 1, u), s, s * u * 0.9); p.glow(f.x + x + y * SLANT, my - y, 26, C[5], 0.3 + 0.7 * u); } }
        for (const q of plates) { const u = (a - q.wait) / q.life; if (u <= 0 || u >= 1) continue; const y = q.up * u * u - 5 * Math.sin(Math.min(1, u * 3) * Math.PI), X = f.x + q.x * (1 - 0.4 * u) + (y - q.y) * SLANT, Y = f.y + q.y - y; plate(p, X, Y, q.a + q.va * u, q.s * (1 - 0.35 * u * u), q.kind, u * 1.25, u > 0.82 ? (1 - u) / 0.18 : 1); if (u > 0.5) p.glow(X, Y, 11, C[5], 0.6 * (u - 0.5)); }   /* steel, gold, white, gone into the light */
        if (a < 0.2) sparkle(p, f.x, my, 38 * (1 - a / 0.2), WHITE, C[6], 1);
      }
      ps.draw(p, 'back'); ps.draw(p, 'front'); lights.draw(p);
    },
  };
}
/* a frame that fits one enemy h effect px tall, its shaft and what flies off it */
export const foeBox = h => { const l = Math.ceil(Math.max(70, h * 0.35 + 34)), r = Math.ceil(h * 0.68 + Math.min(40, h * 0.225) + 34), up = Math.ceil(h * 2.15 + 30); return [l + r, up + 56, l, up]; };
export const PURGE_WINDOW = {
  meta: scene('Purge: judged by the light', 2.45, winFoe, { tip: [-19, HERO_Y - 6], times: null, h: 112, alive: null, n: 1 }),
  create(o) {
    const part = o.part || 'all', rng = n => new Rng(o.seed + n), under = part === 'all' || part === 'floor' ? [floorOf(o, rng(0))] : [];
    const over = part === 'mace' ? [maceOf(o, rng(1))] : part === 'foe' ? [foeOf({ x: 0, y: 0, h: o.h, ...o.times }, rng(2), o.alive || undefined, o.n)] : part === 'all' ? [maceOf(o, rng(1)), ...plan(typeof o.foes === 'function' ? o.foes() : o.foes).list.map((f, i, l) => foeOf(f, rng(2 + i), undefined, l.length))] : [];
    return { update(dt) { for (const q of under) q.update(dt); for (const q of over) q.update(dt); }, drawBack(p) { for (const q of under) q.draw(p); }, draw(p) { for (const q of over) q.draw(p); } };
  },
};
