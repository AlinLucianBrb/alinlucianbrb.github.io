/* The Warlock and two of his forms (Dec 19 notes), from the library's shadow effects (fx/shadow: Void orb's black ball with
   a pale rim crawling round it, Soul drain's streams and dashes, Dark explosion's implosion, shock and smoke; the VOID
   palette and the black star of its _lib.js) and Summon rise (fx/spawn) for the demon:
   - DARK_SHOT, his attack: "a darkness projectile that leaves a dark trail behind it": a ball of void with a pale rim, violet
     flame blown off it, a long ribbon of darkness and smoke hanging where it flew. DARK_HIT where it lands.
   - CORRUPT: "the target has shadow particles coming out of it": curls of shadow pour off the body while Corruption lasts.
   - DRAIN_FX, Soul drain (drawn every frame): from every enemy in range a stream of darkness torn off its body runs into
     the black heart over his hands, faster as it nears, wisps riding it; the heart swells with each that lands.
   - DARK_AURA, the Occult's aura (drawn every frame), Incantation's in darkness: a dark floor, a turning ring with runes
     riding it, shadow smoking off the edge, a ripple drawn IN on each pulse. DARK_WRAP: rings of darkness close down over
     whoever it Hexes.
   - BOMB, Doom's living bomb on its carrier (drawn every frame): aim.k, how near it is to death, 0..1: the ball of void
     grows, beats faster, cracks and flares; past half its life the reach of the blast is marked on the ground.
     BOMB_BLAST: it sucks in, a black star, the shockwave runs out to its reach and holds there, smoke and shards of void.
   - RED_SHOT, RED_HIT, the Summoner's imps: a small red dart with a red trail, and its pop (o.big: the demon's claws).
   - SUMMON, Demon gate: a summoning circle burns into the ground with its runes, the ground cracks and bursts, rubble,
     dust and embers as the demon climbs out (o.part 'back': what lies on the ground; 'front': what flies).
   Disney's rules: everything pulls in before it goes off (the gather at the hand, the bomb's last breath, the circle burning
   in: anticipation); the ball is long as it leaves, the bomb squashes on every beat (squash and stretch); trail, smoke,
   shards and rubble settle after (follow-through); darts are quick, the demon and the blast heavy (timing); streams bend,
   wisps curl, rubble falls on arcs (arcs).
   Adapted in part from Sprite Fusion's open-source black-hole and explosion (https://www.spritefusion.com/pixel-art-vfx),
   MIT License, Copyright (c) 2026 Hugo Duprez. */
import { Particles, Bits, Lights, P, PF, B as BIT, Rng, sparkle, clamp, smooth, lerp, ease, noise, TAU, WHITE, hex, mix } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG, CRIT_MORE } from './crit-look.js';
import { along, aimOf, bigOf, dirOf, stretchOf, contact, gather, Wake, SHOT_META, HIT_META, GATHER } from './shots.js';
import { softRing, wideDisc } from './wide.js';
import { FLOOR, WRAP, FloorParticles, FloorBits } from './floor.js';

export const VOID = ['#06040b', '#150c26', '#2a1150', '#461a84', '#6f2cc0', '#9d5cec', '#cfa6ff', '#f6eaff'];
export const CRIMSON = ['#1a0408', '#4a0a10', '#8a141a', '#d0282a', '#ff4a3a', '#ff8a5a', '#ffd0a0', '#ffffff'];
const C = VOID.map(hex), E = CRIMSON.map(hex), ST = ['#1a1424', '#2b2639', '#4a4263', '#6c6488', '#9a91b4'].map(hex), DUST = mix(ST[2], hex('#7a6c78'), 0.45);

/* ---- pieces ---- */
/* a ball of void, radius r at (cx, cy): black, a pale rim crawling round it, tongues of violet flame leaning along (lx, ly)
   (Void orb, Dark explosion's sphere). heat 0..1: how far the flame stands off it; hot: the rim flares white */
function voidBall(p, cx, cy, r, t, heat = 0.5, hot = 0, lx = 0, ly = -1) {
  if (r < 0.8) return;
  const F = r + 2 + heat * (3 + r * 0.8);
  p.shade(cx - F, cy - F, cx + F, cy + F, (x, y, out) => {
    const dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy);
    if (d > F) return;
    const a = Math.atan2(dy, dx);
    if (d < r - 0.6) return r > 4 && (dx + r * 0.42) ** 2 + (dy + r * 0.45) ** 2 < 1.4 ? C[3] : r - d < 1.2 && Math.cos(a - 0.8) > 0.6 ? C[2] : C[0];
    if (d < r + 0.5) { const f = 0.5 * Math.cos(3 * a - t * 8) + 0.35 * Math.cos(7 * a + t * 12 + 1) + hot; return f > 0.45 ? WHITE : f > 0 ? C[6] : C[5]; }
    const e = d - r, lean = Math.max(0, (dx * lx + dy * ly) / d), tongue = Math.pow(0.5 + 0.5 * Math.cos(a * 5 - t * 5), 2) * (0.6 + 0.4 * noise(t * 9 + a * 2, 3)), h = heat * (0.2 + 0.9 * lean) * (1.5 + (2 + r * 0.8) * tongue);
    if (e > h) return;
    const u = e / h; out.a = u < 0.75 ? 1 : (1 - u) * 4;
    out.c = u < 0.3 ? C[6] : u < 0.6 ? C[5] : C[4];
  });
}
/* a curl of darkness: a dark puff with a lit violet edge */
function wisp(p, x, y, r, a = 1) { if (r < 0.5) return; p.disc(x, y, r + 0.9, C[4], 0.85 * a); p.disc(x, y, r, r > 1.6 ? C[1] : C[2], a); }
/* many of them as one cloud: every lit edge first, then every dark body over them, so they melt into one smoke with a violet
   rim instead of a bunch of balls; the young ones lit brighter. list: [x, y, r, age 0..1] */
function cloud(p, list) {
  for (const [x, y, r, u] of list) if (r >= 0.5) { p.disc(x, y, r + 1, u < 0.35 ? C[5] : C[4], 0.9); p.disc(x - r * 0.5, y - r * 0.8, r * 0.6 + 1, C[4], 0.9); }
  for (const [x, y, r, u] of list) if (r >= 0.5) { const c = u < 0.5 ? C[1] : C[2]; p.disc(x, y, r, c, 1); p.disc(x - r * 0.5, y - r * 0.8, r * 0.6, c, 1); }
}
function oval(p, x0, y0, rx, ry, c, a, keep) {
  const n = Math.max(12, Math.ceil(rx * TAU / 1.2));
  for (let i = 0; i < n; i++) { const g = (i / n) * TAU; if (keep && !keep(g)) continue; p.dot(x0 + Math.cos(g) * rx, y0 + Math.sin(g) * ry, typeof c === 'function' ? c(g) : c, a); }
}
/* a black four-point star with a lit rim, arms L (shadow _lib.js blackStar) */
function darkStar(p, x0, y0, L, rot, q = 0.55) {
  if (L < 2) return;
  const c = Math.cos(rot), s = Math.sin(rot), inside = (x, y) => { const X = x - x0, Y = y - y0; return Math.pow(Math.abs(X * c + Y * s) / L, q) + Math.pow(Math.abs(-X * s + Y * c) / L, q) < 1; };
  p.shade(x0 - L - 1, y0 - L - 1, x0 + L + 1, y0 + L + 1, (x, y) => (inside(x, y) ? C[0] : inside(x - 1, y) || inside(x + 1, y) || inside(x, y - 1) || inside(x, y + 1) ? WHITE : undefined));
}
/* rune glyphs in (along, across) units (Summon rise) */
const GLYPHS = [
  [[[0, -2], [0, 2]], [[-1.5, -1], [1.5, 1]]], [[[-1.5, 2], [0, -2], [1.5, 2]], [[-0.8, 0.4], [0.8, 0.4]]], [[[-1.5, -2], [-1.5, 2], [1.5, 2]], [[0, -2], [1.5, -0.5]]],
  [[[0, -2], [0, 2]], [[0, -2], [1.6, -0.6], [0, 0.6]]], [[[-1.5, -2], [1.5, 2]], [[1.5, -2], [-1.5, 2]], [[-1.5, 0], [1.5, 0]]], [[[-1.4, -2], [1.4, -2], [-1.4, 2], [1.4, 2]]]
];
export function rune(p, i, x, y, a, s, c, al = 1, sy = 1) {
  const ca = Math.cos(a), sa = Math.sin(a), at = ([u, v]) => [x + (-sa * u - ca * v) * s, y + (ca * u - sa * v) * s * sy];   /* u along the ring, v across it */
  for (const l of GLYPHS[i % GLYPHS.length]) for (let k = 1; k < l.length; k++) { const [x0, y0] = at(l[k - 1]), [x1, y1] = at(l[k]); p.line(x0, y0, x1, y1, c, al); }
}

/* ---- the Warlock's shot ---- */
export const DARK_SHOT = {
  meta: SHOT_META('Bolt of darkness', VOID),
  create(o) {
    const R = new Rng(o.seed), crit = !!(o.aim && o.aim.crit), K = bigOf(o) * (crit ? CRIT_BIG : 1), w = new Wake(o, R, [WHITE, C[6], C[5], C[4]]);
    let t = 0;
    return {
      update(dt) {
        t += dt; w.step(dt);
        if (t < GATHER) return;
        for (let i = w.count(dt, 0.2 * (crit ? 1.6 : 1), 14); i > 0; i--) {
          const [x, y] = w.on(R.range(-3, 1), R.range(-3, 3) * K);
          if (R.chance(0.6)) w.bit({ x, y, vx: R.range(-8, 8), vy: -R.range(2, 14), life: R.range(0.35, 0.7), r: R.range(1.6, 3.2) * K, ph: R.range(0, TAU), move: (b, d) => { b.x += Math.sin(b.age * 8 + b.ph) * 10 * d; } });   /* curls of darkness left hanging */
          else w.ps.spawn(P.EMBER, x, y, R.range(-14, 14), -R.range(2, 20), R.range(0.3, 0.6), R.pick([C[5], C[6]]), 1);
        }
      },
      drawBack(p) {
        const a = aimOf(o), v = Math.hypot((o.aim && o.aim.vx) || 0, (o.aim && o.aim.vy) || 0);
        cloud(p, w.bits.map(b => [b.x, b.y, b.r * (1 - b.age / b.life), b.age / b.life]));
        if (t >= GATHER && v > 30) {   /* the ribbon of darkness: black, its edges lit, waving as it thins */
          const L = Math.min(54, v * 0.14 + 10) * Math.min(1, (t - GATHER) / 0.12);
          for (const edge of [1, 0]) for (let s = L; s >= 0; s -= 1.5) {
            const f = s / L, [x, y] = along(a, -s, Math.sin(t * 16 - s * 0.16) * 3 * f), r = (3.8 * (1 - f) + 0.4) * K;
            if (edge) p.disc(x, y, r + 1, f < 0.5 ? C[5] : C[4], 0.85 * (1 - f * 0.6)); else p.disc(x, y, r, f < 0.35 ? C[1] : C[2], 1 - f * 0.5);
          }
        }
        w.ps.draw(p, 'back');
      },
      draw(p) {
        if (t < GATHER) { gather(p, t, C[7], C[6], C[4]); return; }
        const a = aimOf(o), st = stretchOf(t), r = (4.2 + 0.4 * Math.sin(t * 26)) * K;
        p.glow(0, 0, 15 * K, C[4], 0.6);
        if (st > 1.05) { const [x, y] = along(a, -9 * K * (st - 1), 0); p.disc(x, y, r * 0.8, C[1], 1); }   /* long as it leaves the hand */
        voidBall(p, 0, 0, r, t, 0.75, crit ? 0.35 : 0, -Math.cos(a), -Math.sin(a) - 0.2);
        for (let i = 0; i < 2; i++) { const g = t * 11 + i * Math.PI, [x, y] = along(a, Math.cos(g) * 2, Math.sin(g) * (r + 3)); p.dot(x, y, C[7]); p.glow(x, y, 4, C[6], 0.4); }   /* two motes caught round it */
        w.ps.draw(p, 'front');
        if (crit) { sparkle(p, 0, 0, (8 + 2 * Math.sin(t * 30)) * K, WHITE, C[6], 0.7); p.glow(0, 0, 20 * K, C[5], 0.35); }
      }
    };
  }
};
/* where it lands: sucked in, a black star and a ring, darkness splashing on past the enemy */
export const DARK_HIT = {
  meta: { ...HIT_META('Darkness bursts', VOID, 0.75), options: { dir: null, seed: 1, crit: false, big: false } },
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o), Z = o.crit ? CRIT_BIG : o.big ? 1.2 : 1, N = o.crit ? CRIT_MORE : 1, IN = 0.05, rot = R.range(0, 1.5);
    const ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] }), lights = new Lights(), bits = [];
    let t = 0, gone = false;
    return {
      update(dt) {
        t += dt;
        if (!gone && t >= IN) {
          gone = true; lights.add(0, 0, 34 * Z, C[5], 0.75, 0.35); lights.add(0, 0, 12 * Z, WHITE, 0.7, 0.08);
          for (let i = 0; i < 13 * N; i++) { const a = i % 3 ? d + R.range(-0.9, 0.9) : R.range(0, TAU), v = R.range(35, 105) * Z; bits.push({ x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: R.range(0.3, 0.6), r: R.range(2, 3.8) * Z, ph: R.range(0, TAU) }); }
          for (let i = 0; i < 10 * N; i++) { const a = d + R.range(-1.4, 1.4), v = R.range(60, 130) * Z; ps.spawn(P.EMBER, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 15, R.range(0.25, 0.5), R.pick([C[5], C[6], C[7]]), R.range(1, 1.8)); }
        }
        for (const b of bits) { b.age += dt; b.vx -= b.vx * 4 * dt; b.vy -= b.vy * 4 * dt + 26 * dt; b.x += (b.vx + Math.cos(b.age * 10 + b.ph) * 14) * dt; b.y += b.vy * dt; }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p, tt) {
        contact(p, tt, d, C[6]);
        if (tt < IN) { const u = tt / IN; p.ring(0, 0, 12 * Z * (1 - u) + 2, 1, C[5], u); p.disc(0, 0, 3 + 2 * u, C[0], 1); return; }
        cloud(p, bits.filter(b => b.age < b.life).map(b => { const u = b.age / b.life; return [b.x, b.y, b.r * (1 - u * u), u]; }));
        const u = (tt - IN) / 0.3;
        if (u < 1) { const r = (4 + 17 * ease.outCubic(u)) * Z; p.ring(0, 0, r, Math.max(1, 2.4 * (1 - u)), u < 0.25 ? WHITE : u < 0.6 ? C[6] : C[5], 1.1 - u); softRing(p, 0, 0, r, 5, C[5], 0.35 * (1 - u)); }
        const k = 1 - (tt - IN) / (o.crit ? 0.22 : 0.14); if (k > 0) darkStar(p, 0, 0, (o.crit ? 24 : 15) * Z * ease.outCubic(k), rot + tt * 2);
        ps.draw(p, 'front'); lights.draw(p);
        if (o.crit && tt < 0.25) sparkle(p, 0, 0, 20 * (1 - tt / 0.25) + 3, WHITE, C[6], 0.8);
      }
    };
  }
};

/* ---- Corruption on an enemy: o.h its height (effect px). Back to back while it lasts (its use's every = CORRUPT_T) ---- */
export const CORRUPT_T = 1.2;
export const CORRUPT = {
  meta: { name: 'Corruption', size: [140, 200], origin: [70, 180], duration: CORRUPT_T + 0.6, loop: false, fps: 30, options: { h: 60, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), H = o.h || 60;
    const curls = Array.from({ length: 16 }, (_, i) => ({ t0: (i + R.range(0, 0.6)) / 16 * CORRUPT_T, x: R.range(-0.24, 0.24) * H, y: -R.range(0.2, 0.85) * H, s: R.sign(), r: R.range(3, 4.8), up: R.range(22, 38), w: R.range(5, 9), life: R.range(0.5, 0.7) }));
    const motes = Array.from({ length: 7 }, () => ({ t0: R.range(0, CORRUPT_T), x: R.range(-0.28, 0.28) * H, y: -R.range(0.1, 0.8) * H, v: R.range(22, 40), ph: R.range(0, TAU) }));
    return {
      draw(p, t) {
        const all = [];
        for (const c of curls) {   /* a curl of shadow squeezes out of the body, swings up in an arc and thins out */
          const u = (t - c.t0) / c.life; if (u <= 0 || u >= 1) continue;
          for (let k = 5; k >= 0; k--) {
            const q = u - k * 0.07; if (q <= 0) continue;
            all.push([c.x + c.s * Math.sin(q * 4.2) * c.w, c.y - q * c.up, c.r * Math.sin(Math.min(1, q * 3) * Math.PI / 2) * (1 - q) * (1 - k * 0.13), q]);
          }
        }
        cloud(p, all);
        for (const c of curls) {
          const u = (t - c.t0) / c.life; if (u <= 0 || u >= 1) continue;
          const x = c.x + c.s * Math.sin(u * 4.2) * c.w, y = c.y - u * c.up; p.glow(x, y, 7, C[4], 0.4 * (1 - u)); if (u < 0.6) p.dot(x, y - 1, C[6]);
        }
        for (const m of motes) { const u = (t - m.t0) / 0.5; if (u > 0 && u < 1) { const x = m.x + Math.sin(u * 6 + m.ph) * 3; p.dot(x, m.y - u * m.v, u < 0.4 ? C[7] : C[5], 1 - u * 0.6); p.glow(x, m.y - u * m.v, 3, C[5], 0.3 * (1 - u)); } }
      }
    };
  }
};

/* ---- Soul drain: aim { R (his reach), left (s), list: [{ id, x, y }] } in effect px round his chest ---- */
export const DRAIN_FX = {
  meta: { name: 'Soul drain', size: [520, 520], origin: [260, 260], duration: 600, loop: true, fps: 30, options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] }), on = new Map();
    let t = 0, gulp = 0;
    const live = () => o.aim || {};
    const path = (s, u) => { const L = Math.hypot(s.x, s.y) || 1, b = s.bend * Math.sin(u * Math.PI) * Math.min(24, L * 0.28) * (1 + 0.25 * Math.sin(t * 3 + s.ph)); return [s.x * (1 - u) - s.y / L * b, s.y * (1 - u) + s.x / L * b]; };   /* bent, swaying */
    return {
      update(dt) {
        t += dt; gulp = Math.max(0, gulp - dt * 5);
        const seen = new Set();
        for (const e of live().list || []) {
          let s = on.get(e.id); if (!s) on.set(e.id, s = { age: 0, off: 0, bend: R.sign() * R.range(0.6, 1), ph: R.range(0, TAU), souls: [], acc: R.next() });
          s.x = e.x; s.y = e.y; s.off = 0; seen.add(e.id);
        }
        for (const [id, s] of on) {
          s.age += dt; if (!seen.has(id) && (s.off += dt) > 0.35) { on.delete(id); continue; }
          if (!s.off && (s.acc += dt * 4.5) > 1) { s.acc -= 1; s.souls.push(0); }   /* a wisp of it torn off */
          for (let i = s.souls.length - 1; i >= 0; i--) if ((s.souls[i] += dt / 0.6) >= 1) { s.souls.splice(i, 1); gulp = 1; }
          if (!s.off && R.chance(0.7)) { const a = R.range(0, TAU), r = R.range(3, 9); ps.spawn(P.MOTE, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r, -s.x * 0.5, -s.y * 0.5, R.range(0.25, 0.45), R.pick([C[5], C[6]]), 0.9); }
        }
        ps.update(dt);
      },
      drawBack(p) {
        const m = live(), r = m.R || 0, k = Math.min(1, t / 0.25) * Math.min(1, (m.left ?? 1) / 0.25);
        if (r) {   /* his reach: a thin ring, ripples closing in on him */
          oval(p, 0, 0, r, r, g => (Math.sin(g * 18 + t * 5) > 0 ? C[5] : C[3]), 0.75 * k); softRing(p, 0, 0, r, 7, C[4], 0.3 * k);
          for (let i = 0; i < 3; i++) { const u = (t * 0.9 + i / 3) % 1; p.ring(0, 0, r * (1 - u * 0.85), 1, C[4], 0.28 * k * Math.sin(u * Math.PI)); }
        }
        for (const s of on.values()) {
          const from = Math.min(1, s.off / 0.35), to = Math.min(1, s.age / 0.22), n = Math.max(6, Math.ceil(Math.hypot(s.x, s.y) / 1.6));   /* it grows out to him, and its tail runs in when the enemy is let go */
          for (const pass of [0, 1]) for (let i = 0; i <= n; i++) {
            const u = i / n; if (u > to || u < from) continue;
            const [x, y] = path(s, u), rr = (3.6 * (1 - u) + 1.5 + 0.7 * Math.sin(u * 22 - t * 22)) * k;   /* wide where it is torn off, swelling as it runs */
            if (pass) p.disc(x, y, rr * 0.75, u < 0.6 ? C[1] : C[2], 0.95); else p.disc(x, y, rr + 0.8, u > 0.6 ? C[5] : C[4], 0.85);
          }
          for (let i = 0; i < 7; i++) {   /* bright dashes riding it, quicker near him */
            const u = Math.pow((t * 1.5 + i / 7 + s.ph) % 1, 1.6); if (u > to || u < from) continue;
            const [x, y] = path(s, u), [x2, y2] = path(s, Math.max(0, u - 0.05 - 0.05 * u)); p.line(x2, y2, x, y, u > 0.6 ? C[7] : C[6], k); p.glow(x, y, 4, C[5], 0.4 * k);
          }
        }
        ps.draw(p, 'back');
      },
      draw(p) {
        const m = live(), k = Math.min(1, t / 0.2), end = 1 - Math.min(1, (m.left ?? 1) / 0.25);
        for (const s of on.values()) {
          if (!s.off) {   /* darkness pulled out of the body */
            p.glow(s.x, s.y, 13, C[5], 0.4 + 0.1 * Math.sin(t * 14 + s.ph));
            for (let i = 0; i < 3; i++) { const a = t * 6 + i * 2.1 + s.ph, u = (t * 2 + i / 3) % 1, r = 10 * (1 - u); wisp(p, s.x + Math.cos(a) * r, s.y + Math.sin(a) * r * 0.8, 2.2 * Math.sin(u * Math.PI)); }
          }
          for (const q of s.souls) {   /* a torn-off soul, hollow-eyed, dragged quicker and quicker */
            const u = Math.pow(q, 1.8), [x, y] = path(s, u);
            for (let j = 4; j > 0; j--) { const [tx, ty] = path(s, Math.pow(Math.max(0, q - j * 0.04), 1.8)); p.disc(tx, ty, 2.4 - j * 0.4, j < 3 ? C[6] : C[5], 0.8); }
            p.disc(x, y, 2.6 - u, C[7], 1); p.dot(x - 1, y, C[0]); p.dot(x + 1, y, C[0]); p.glow(x, y, 8, C[6], 0.5);
          }
        }
        const r = (4 + 3.5 * Math.min(1, t / 2) + 2 * gulp + 5 * Math.sin(end * Math.PI)) * k;
        p.glow(0, 0, 18 + 10 * gulp, C[5], 0.45 + 0.3 * gulp); voidBall(p, 0, 0, r, t, 0.6 + 0.4 * gulp, gulp * 0.8 + end);
        for (let i = 0; i < 5; i++) { const a = t * 7 + i * TAU / 5; p.dot(Math.cos(a) * (r + 5), Math.sin(a) * (r + 5) * 0.45, Math.sin(a) > 0 ? C[7] : C[4]); }
        ps.draw(p, 'front');
      }
    };
  }
};

/* ---- the Occult's aura: aim { R, pulse 0..1 } (effect px) ---- */
export const DARK_AURA = {
  meta: { name: 'Dark aura', size: [480, 480], origin: [240, 240], duration: 600, loop: true, fps: 30, options: { aim: null, R: 70, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] }), puffs = [];
    let t = 0;
    const live = () => o.aim || { R: o.R || 70, pulse: 0 };
    return {
      update(dt) {
        t += dt; const r = live().R;
        if (R.chance(0.55)) { const a = R.range(0, TAU); puffs.push({ x: Math.cos(a) * (r - 2), y: Math.sin(a) * (r - 2), age: 0, life: R.range(0.5, 0.9), r: R.range(1.6, 3), ph: R.range(0, TAU) }); }   /* shadow smoking off the edge */
        if (R.chance(0.5)) { const a = R.range(0, TAU), d = Math.sqrt(R.next()) * r * 0.95; ps.spawn(P.MOTE, Math.cos(a) * d, Math.sin(a) * d, R.range(-4, 4), -R.range(5, 14), R.range(0.6, 1), R.pick([C[4], C[5], C[6]]), 0.9); }
        for (let i = puffs.length - 1; i >= 0; i--) { const b = puffs[i]; if ((b.age += dt) >= b.life) { puffs.splice(i, 1); continue; } b.x += Math.sin(b.age * 6 + b.ph) * 6 * dt; b.y -= 13 * dt; }
        ps.update(dt);
      },
      drawBack(p) {
        const m = live(), r = m.R;
        wideDisc(p, 0, 0, r, C[1], 0.3); wideDisc(p, 0, 0, r, C[4], 0.08);   /* the dark ground */
        softRing(p, 0, 0, r - 2, 9, C[4], 0.45);
        for (let i = 0; i < 5; i++) { const a = -t * 0.5 + i * TAU / 5; for (let s = 0; s < 22; s++) { const u = s / 22, d = r * (0.96 - 0.5 * u), g = a + u * 1.1; p.dot(Math.cos(g) * d, Math.sin(g) * d, u < 0.5 ? C[4] : C[3], 0.6 * (1 - u)); } }   /* slow arms winding in (Void orb's vortex) */
        if (m.pulse > 0 && m.pulse < 1) { const k = m.pulse; p.ring(0, 0, Math.max(3, r * (1 - ease.inCubic(k) * 0.9)), Math.max(1, 3 * (1 - k)), k < 0.25 ? C[6] : C[5], 0.65 * (1 - k * 0.7)); }   /* each pulse is drawn in to him */
        ps.draw(p, 'back');
      },
      draw(p) {
        const m = live(), r = m.R, n = Math.ceil(r * TAU / 1.2);
        for (let j = 0; j < n; j++) { const g = (j / n) * TAU, on = Math.sin(g * 14 + t * 3) > -0.3, ca = Math.cos(g), sa = Math.sin(g); p.dot(ca * r, sa * r, on ? C[6] : C[3], on ? 0.95 : 0.6); p.dot(ca * (r - 1), sa * (r - 1), C[0], 0.8); p.dot(ca * (r - 2), sa * (r - 2), C[4], on ? 0.7 : 0.3); }
        cloud(p, puffs.map(b => { const u = b.age / b.life; return [b.x, b.y, b.r * Math.sin(Math.min(1, u * 0.8 + 0.2) * Math.PI), u]; }));
        for (let i = 0; i < 8; i++) { const a = -t * 0.35 + (i / 8) * TAU, x = Math.cos(a) * (r - 7), y = Math.sin(a) * (r - 7), f = 0.75 + 0.25 * Math.sin(t * 4 + i * 1.7); rune(p, i, x, y, a, 1.4, f > 0.9 ? C[7] : C[6], f); p.glow(x, y, 6, C[5], 0.3 * f); }   /* runes riding it */
        ps.draw(p, 'front');
      }
    };
  }
};
/* a pulse wraps an enemy: rings of darkness close over it from the head down, tightening at the feet. o.h its height */
export const DARK_WRAP = {
  meta: { name: 'Wrapped in darkness', size: [120, 150], origin: [60, 115], duration: 0.8, loop: false, fps: 30, options: { h: 24, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), H = o.h || 24, RX = Math.max(10, H * 0.32), motes = Array.from({ length: 8 }, (_, i) => ({ a: (i / 8) * TAU + R.range(-0.2, 0.2), t0: R.range(0, 0.12) }));
    const rings = (p, t, front) => {
      for (let i = 0; i < 2; i++) {
        const u = clamp((t - i * 0.1) / 0.5); if (u <= 0 || u >= 1) continue;
        const q = u * u * (3 - 2 * u), y = -H * 1.05 * (1 - q), rx = RX * (1.15 - 0.45 * u), keep = a => (Math.sin(a) >= 0) === front, a = 1 - u * 0.4;
        oval(p, 0, y + 2, rx - 1, rx * WRAP, C[4], a, keep); oval(p, 0, y + 1, rx, rx * WRAP, C[0], a, keep); oval(p, 0, y, rx, rx * WRAP, g => (Math.sin(g * 3 - t * 12) > 0.2 ? C[7] : C[5]), a, keep);
        if (front) p.glow(0, y, rx + 3, C[4], 0.35 * (1 - u));
      }
    };
    let t = 0;
    return {
      update(dt) { t += dt; },
      drawBack(p) { rings(p, t, false); },
      draw(p) {
        const g = clamp(1 - t / 0.55); if (g > 0) p.glow(0, -H * 0.5, H * 0.55, C[4], 0.4 * g);
        rings(p, t, true);
        for (const m of motes) { const u = (t - m.t0) / 0.55; if (u <= 0 || u >= 1) continue; const a = m.a - u * 8, r = RX * (1.4 - u * 0.8), x = Math.cos(a) * r, y = -H * (1 - u) + Math.sin(a) * r * WRAP; wisp(p, x, y, 1.6 * (1 - u)); p.dot(x, y, C[6], 1 - u); }
        const u = (t - 0.5) / 0.25; if (u > 0 && u < 1) oval(p, 0, 0, RX * (0.7 + 0.5 * u), RX * WRAP * (0.7 + 0.5 * u), C[5], 1 - u);   /* it snaps shut at the feet */
      }
    };
  }
};

/* ---- Doom's living bomb: aim { h (its height), k 0..1 (how close to death), R (the blast's reach) }, at the feet ---- */
export const BOMB = {
  meta: { name: 'Living bomb', size: [360, 360], origin: [180, 180], duration: 1e6, loop: true, fps: 30, options: { aim: null, h: 60, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] }), cracks = Array.from({ length: 6 }, (_, i) => ({ a: i * TAU / 6 + R.range(-0.3, 0.3), j: R.range(-0.5, 0.5) }));
    let t = 0, beat = 0, k = 0;
    const high = () => ((o.aim && o.aim.h) || o.h || 60);
    return {
      update(dt) {
        t += dt; k += (((o.aim && o.aim.k) || 0) - k) * Math.min(1, dt * 6);   /* it swells, never jumps */
        beat += dt * (1.1 + 3.6 * k * k);
        const y = -high() * 0.5;
        if (t < 0.3) for (let i = 0; i < 2; i++) { const a = R.range(0, TAU), d = R.range(18, 30); ps.spawn(P.MOTE, Math.cos(a) * d, y + Math.sin(a) * d, -Math.cos(a) * d * 4.5, -Math.sin(a) * d * 4.5, 0.2, C[6], 1); }
        else if (R.chance(0.25 + 0.6 * k)) { const a = R.range(0, TAU), d = 14 + 14 * k; ps.spawn(P.MOTE, Math.cos(a) * d, y + Math.sin(a) * d, -Math.cos(a) * d * 2.4, -Math.sin(a) * d * 2.4, 0.35, R.pick([C[5], C[6]]), 0.9); }
        ps.update(dt);
      },
      drawBack(p) {
        const r = (o.aim && o.aim.R) || 0, w = smooth(0.4, 0.75, k);
        if (r && w > 0) {   /* close to going off: its reach on the ground, blinking with the beat */
          const b = 0.55 + 0.45 * Math.pow(Math.max(0, Math.cos(beat * TAU)), 3), n = Math.ceil(r * TAU / 1.2);
          wideDisc(p, 0, 0, r, C[1], 0.3 * w); softRing(p, 0, 0, r, 12, C[5], 0.5 * w * b);
          for (let j = 0; j < n; j++) { const g = (j / n) * TAU; if (Math.sin(g * 12 + t * 4) < -0.2) continue; p.dot(Math.cos(g) * r, Math.sin(g) * r, b > 0.8 ? C[7] : C[5], w * b); for (let i = 1; i < 4; i++) p.dot(Math.cos(g) * (r - i), Math.sin(g) * (r - i), C[i === 1 ? 6 : i === 2 ? 5 : 4], w * b); }
        }
        ps.draw(p, 'back');
      },
      draw(p) {
        const H = high(), y = -H * 0.5, born = t < 0.22 ? 0 : ease.outBack(clamp((t - 0.22) / 0.2), 2.2);
        const ph = beat % 1, pump = Math.exp(-ph * 7) + 0.6 * Math.exp(-Math.abs(ph - 0.22) * 14), sh = k > 0.7 ? Math.round(Math.sin(t * 70) * (k - 0.7) * 4) : 0;   /* a heartbeat; at the end it shakes */
        if (t < 0.22) { sparkle(p, 0, y, 2 + 26 * t, C[7], C[5], 0.8); ps.draw(p, 'front'); return; }
        const r = Math.min(H * 0.42, 6 + 12.5 * k) * born * (1 + 0.14 * pump), hot = smooth(0.25, 0.9, k);
        p.glow(0, y, r + 10 + 8 * k, C[4], 0.45 + 0.25 * pump * k);
        voidBall(p, sh, y, r, t, 0.45 + 0.55 * k, 0.2 * pump + 0.5 * k * k);
        if (hot > 0) for (const c of cracks) { const L = (r - 1) * hot, mx = sh + Math.cos(c.a + c.j) * L * 0.55, my = y + Math.sin(c.a + c.j) * L * 0.55; p.line(sh, y, mx, my, pump > 0.5 ? WHITE : C[6]); p.line(mx, my, sh + Math.cos(c.a) * L, y + Math.sin(c.a) * L, pump > 0.5 ? C[7] : C[5]); }   /* light cracking through as it fills up */
        p.glow(sh, y, 3 + r * 0.6 * hot, pump > 0.5 ? WHITE : C[6], 0.5 * hot + 0.2);
        ps.draw(p, 'front');
      }
    };
  }
};
/* it goes off: o.R its reach, o.up the bomb's height over the feet (effect px) */
export const BOMB_BLAST = {
  meta: { name: 'Dark explosion', size: [320, 320], origin: [160, 160], duration: 1.5, loop: false, fps: 30, options: { R: 70, up: 15, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), RR = o.R || 70, Y = -(o.up ?? 15), IN = 0.07, T1 = IN + 0.16, rot = R.range(0, 1.5);
    const ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] }), rocks = new Bits({ ground: () => 1e3 }), lights = new Lights(), puffs = [];
    let t = 0, gone = false;
    return {
      update(dt) {
        t += dt;
        if (!gone && t >= IN) {
          gone = true; lights.add(0, Y, RR * 1.3, C[5], 1, 0.6); lights.add(0, Y, RR * 0.6, WHITE, 0.9, 0.12);
          for (let i = 0; i < 46; i++) { const a = R.range(0, TAU), v = R.range(0.5, 1) * RR * 3.4; puffs.push({ x: Math.cos(a) * 5, y: Y + Math.sin(a) * 5, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: R.range(0.5, 1.2), r: R.range(3, 6.5), ph: R.range(0, TAU) }); }   /* smoke rolling out, thinning as it rises */
          for (let i = 0; i < 40; i++) { const a = R.range(0, TAU), v = R.range(90, 260); ps.spawn(P.SPARK, 0, Y, Math.cos(a) * v, Math.sin(a) * v - 40, R.range(0.2, 0.5)); }
          for (let i = 0; i < 30; i++) { const a = R.range(0, TAU), v = R.range(30, 130); ps.spawn(P.EMBER, 0, Y, Math.cos(a) * v, Math.sin(a) * v - 45, R.range(0.6, 1.3), R.pick([C[5], C[6], C[7]]), R.range(1, 2)); }
          for (let i = 0; i < 14; i++) { const a = R.range(0, TAU), v = R.range(70, 150); rocks.add({ kind: BIT.CHUNK, x: 0, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 90, g: 0.7, drag: 1.2, bounce: 0, life: R.range(0.7, 1.1), a: R.range(0, TAU), va: R.range(-14, 14), s: R.range(1.4, 3), ramp: [C[0], C[1], C[2], C[4], C[6]] }); }   /* shards of the void on arcs */
        }
        for (const b of puffs) { b.age += dt; b.vx -= b.vx * 5 * dt; b.vy -= b.vy * 5 * dt + 22 * dt; b.x += (b.vx + Math.sin(b.age * 5 + b.ph) * 8) * dt; b.y += b.vy * dt; }
        ps.update(dt); rocks.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (t < IN) { p.ring(0, 0, RR * (1 - 0.8 * t / IN), 1, C[6], 0.7); return; }
        const r = RR * ease.outCubic(clamp((t - IN) / (T1 - IN))), f = t < T1 + 0.25 ? 1 : clamp(1 - (t - T1 - 0.25) / 0.6);
        if (f > 0) { wideDisc(p, 0, 0, r, C[0], 0.5 * f); wideDisc(p, 0, 0, r, C[4], 0.22 * f); }   /* the ground it caught, left dark a while */
        ps.draw(p, 'back');
      },
      draw(p) {
        if (t < IN) { const u = t / IN; voidBall(p, 0, Y, 15 * (1 - 0.7 * u * u), t, 0.3, 1); return; }   /* it sucks in on itself */
        const out = t >= T1, f = out ? clamp(1 - (t - T1 - 0.2) / 0.5) : 1, r = out ? RR + 2.5 * Math.sin(clamp((t - T1) / 0.14) * Math.PI) : RR * ease.outCubic((t - IN) / (T1 - IN));
        cloud(p, puffs.filter(b => b.age < b.life).map(b => { const q = b.age / b.life; return [b.x, b.y, b.r * (q < 0.15 ? 0.5 + q * 3.3 : 1 - (q - 0.15) / 0.85), q]; }));
        if (f > 0) { const w = out ? 2 + 2 * f : 4; for (let i = 0; i < w; i++) p.ring(0, 0, Math.max(1, r - i), 1, i === 0 ? WHITE : i === 1 ? C[6] : i === 2 ? C[5] : C[0], f); softRing(p, 0, 0, r, 12, C[5], 0.6 * f); }   /* the shock: out to its reach, and held there */
        rocks.draw(p);
        const s = 1 - (t - IN) / 0.24; if (s > 0) p.glow(0, Y, 30, C[6], 0.8 * s);
        ps.draw(p, 'front'); lights.draw(p);
        if (s > 0) { darkStar(p, 0, Y, RR * 0.75 * s, rot + t * 2.5, 0.5); sparkle(p, 0, Y, 14 * s, WHITE, C[6], s); }
      }
    };
  }
};

/* ---- the Summoner's imps: a small red dart ---- */
export const RED_SHOT = {
  meta: SHOT_META('Imp bolt', CRIMSON, 96),
  create(o) {
    const R = new Rng(o.seed), crit = !!(o.aim && o.aim.crit), K = crit ? 1.3 * CRIT_BIG : 1.3, w = new Wake(o, R, [WHITE, E[6], E[5], E[4]]);
    let t = 0; w.far = 46;
    return {
      update(dt) { t += dt; w.step(dt); if (t < GATHER) return; for (let i = w.count(dt, 0.1 * K, 8); i > 0; i--) { const [x, y] = w.on(R.range(-2, 1), R.range(-1.5, 1.5)); w.ps.spawn(P.EMBER, x, y, R.range(-10, 10), -R.range(0, 14), R.range(0.25, 0.5), R.pick([E[4], E[5], E[3]]), R.range(1, 1.6)); } },
      drawBack(p) {
        const a = aimOf(o), v = Math.hypot((o.aim && o.aim.vx) || 0, (o.aim && o.aim.vy) || 0);
        if (t >= GATHER && v > 30) {   /* the red trail, thinning */
          const L = Math.min(34, v * 0.1 + 6) * Math.min(1, (t - GATHER) / 0.1);
          p.glowLine(0, 0, ...along(a, -L * 0.7, 0), 5, E[3], 0.3);
          for (let s = L; s >= 0; s--) { const f = s / L, [x, y] = along(a, -s, Math.sin(t * 20 - s * 0.3) * 1.2 * f); p.disc(x, y, (2.3 * (1 - f) + 0.4) * K, f < 0.25 ? E[5] : f < 0.6 ? E[4] : E[3], 1 - f * 0.7); }
        }
        w.ps.draw(p, 'back');
      },
      draw(p) {
        if (t < GATHER) { gather(p, t, E[6], E[5], E[4]); return; }
        const [x, y] = along(aimOf(o), 1.5 * K * stretchOf(t), 0);
        p.glow(0, 0, 10 * K, E[4], 0.6); p.circle(0, 0, 2.5 * K, E[4]); p.circle(x * 0.5, y * 0.5, 1.8 * K, E[6]); p.dot(x, y, WHITE);
        w.ps.draw(p, 'front'); if (crit) sparkle(p, 0, 0, 6 + 2 * Math.sin(t * 30), WHITE, E[5], 0.8);
      }
    };
  }
};
export const RED_HIT = {
  meta: { ...HIT_META('Imp bolt pops', CRIMSON, 0.5), options: { dir: null, seed: 1, crit: false, big: false } },
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o), Z = (o.crit ? CRIT_BIG : 1) * (o.big ? 1.5 : 1), ps = new Particles({ rng: R, sparks: [WHITE, E[6], E[5], E[4]] }), lights = new Lights();
    lights.add(0, 0, 22 * Z, E[4], 0.75, 0.25);
    for (let i = 0; i < 7 * Z; i++) { const a = d + R.range(-1, 1), v = R.range(50, 120) * Z; ps.spawn(P.MOTE, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.12, 0.28), E[5], 1); }
    for (let i = 0; i < 9 * Z; i++) { const a = R.range(0, TAU), v = R.range(20, 65) * Z; ps.spawn(P.EMBER, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 18, R.range(0.25, 0.45), R.pick([E[4], E[5], E[6]]), R.range(1, 2)); }
    return {
      update(dt) { ps.update(dt); lights.update(dt); },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p, t) {
        contact(p, t, d, E[6]);
        const u = t / 0.24; if (u < 1) { p.ring(0, 0, (3 + 11 * ease.outCubic(u)) * Z, Math.max(1, 2.4 * (1 - u)), u < 0.25 ? WHITE : u < 0.6 ? E[5] : E[4], 1.1 - u); p.disc(0, 0, 5 * Z * (1 - u), u < 0.2 ? E[6] : E[4], 1); }
        if (o.big && t < 0.2) {   /* the demon's three claws */
          const L = 17 * Z * ease.outCubic(Math.min(1, t * 12)), k = 1 - t / 0.2, [ax, ay] = along(d + 0.9, -L, 0), [bx, by] = along(d + 0.9, L, 0);
          for (let i = -1; i <= 1; i++) { const [cx, cy] = along(d, 0, i * 6); p.line(cx + ax * 0.6, cy + ay * 0.6 + 1, cx + bx * 0.6, cy + by * 0.6 + 1, E[4], k); p.line(cx + ax, cy + ay, cx + bx, cy + by, i ? E[5] : WHITE, k); }
        }
        ps.draw(p, 'front'); lights.draw(p);
        if (o.crit && t < 0.2) sparkle(p, 0, 0, 15 * (1 - t / 0.2) + 3, E[6], E[4], 1);
      }
    };
  }
};

/* ---- Demon gate: the circle burns in, the ground bursts, the demon climbs out over o.rise s (the rules' pace) ---- */
export const SUMMON = {
  meta: { name: 'Summoning circle', size: [220, 220], origin: [110, 140], duration: 2.3, loop: false, fps: 30, options: { part: 'back', rise: 0.9, r: 52, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), front = o.part === 'front', R0 = o.r || 52, R1 = R0 * 0.72, SY = FLOOR, T = o.rise || 0.9, IGN = T * 0.3, BREAK = T * 0.36, FADE = T + 0.35;
    const ps = new FloorParticles({ rng: R, ground: () => 8, sparks: [WHITE, E[6], E[5], E[4]] }), rocks = new FloorBits({ ground: () => 6 }), lights = new Lights(), RUB = [ST[0], ST[1], mix(ST[2], E[2], 0.3), mix(ST[3], E[4], 0.3), mix(ST[4], E[5], 0.35)];
    const cracks = Array.from({ length: 8 }, (_, i) => { let a = i / 8 * TAU + R.range(-0.25, 0.25), r = 3; const pts = [[0, 0]], len = R.range(R1 * 0.6, R1 * 1.1); while (r < len) { r += R.range(3, 6); a += R.range(-0.3, 0.3); pts.push([Math.cos(a) * r, Math.sin(a) * r * SY]); } return pts; });
    const heat = t => smooth(0, IGN, t) * (1 - smooth(FADE, FADE + 0.8, t)) * (0.85 + 0.15 * noise(t * 9, 3) + 0.5 * Math.exp(-((t - BREAK) ** 2) / 0.01));
    const done = {}, once = (k, at) => !done[k] && t >= at && (done[k] = true);
    let t = 0;
    return {
      update(dt) {
        t += dt; if (!front) return;
        const h = heat(t);
        if (t < IGN) for (const s of [-1, 1]) { const a = Math.PI / 2 + s * t / IGN * Math.PI; ps.spawn(P.SPARK, Math.cos(a) * R0, Math.sin(a) * R0 * SY, R.range(-40, 40), -R.range(30, 110), R.range(0.15, 0.35)); }   /* sparks at the burning front */
        if (t < T + 0.3 && R.chance(Math.min(1, 0.7 * h))) { const a = R.range(0, TAU), r = R.pick([R0, R1]); ps.spawn(P.EMBER, Math.cos(a) * r, Math.sin(a) * r * SY, R.range(-8, 8), -R.range(22, 60), R.range(0.5, 0.9), R.pick([E[4], E[5], E[6]]), R.range(1, 1.8)); }
        if (once('break', BREAK)) {
          lights.add(0, -10, 70, E[4], 0.9, 0.5); lights.add(0, -4, 26, E[6], 0.9, 0.12);
          for (let i = 0; i < 18; i++) rocks.add({ kind: BIT.CHUNK, x: R.range(-16, 16), y: -2, vx: R.range(-80, 80), vy: -R.range(120, 230), g: 1, drag: 0.7, bounce: 0.32, life: R.range(0.9, 1.5), a: R.range(0, TAU), va: R.range(-14, 14), s: R.range(1.4, 3.2), ramp: RUB });
          for (let i = 0; i < 34; i++) { const u = R.range(-1, 1), a = -Math.PI / 2 + u * 0.8, v = R.range(70, 190); ps.spawn(P.GRIT, u * 14, -1, Math.cos(a) * v, Math.sin(a) * v, R.range(0.6, 1.1), R.pick([ST[2], ST[3], ST[4]]), R.chance(0.4) ? 2 : 1); }
          for (let i = 0; i < 14; i++) { const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a), gap = R.range(4, 18), v = R.range(30, 85); ps.spawn(P.SMOKE, ca * gap, R.range(-3, 5) + sa * gap * 0.6, ca * v, sa * v - R.range(2, 20), R.range(0.7, 1.2), DUST, R.range(3, 5.5), R.range(0, 0.08), PF.BIG); }
          for (let i = 0; i < 22; i++) { const a = -Math.PI / 2 + R.range(-1.1, 1.1), v = R.range(120, 280); ps.spawn(P.SPARK, R.range(-8, 8), -2, Math.cos(a) * v, Math.sin(a) * v, R.range(0.2, 0.5)); }
        }
        if (t > BREAK && t < T && R.chance(0.6)) { const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a), gap = R.range(8, 24), v = R.range(10, 50); ps.spawn(R.chance(0.5) ? P.GRIT : P.DUST, ca * gap, -R.range(0, 20) + sa * gap * 0.6, ca * v, sa * v - R.range(10, 60), R.range(0.4, 0.8), R.pick([ST[2], ST[3], DUST]), R.range(1, 2.2)); }   /* earth sliding off it */
        if (once('up', T)) { lights.add(0, -20, 50, E[4], 0.6, 0.3); for (let i = 0; i < 12; i++) { const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a), gap = R.range(10, 24), v = R.range(40, 100); ps.spawn(P.DUST, ca * gap, 2 + sa * gap * 0.6, ca * v, sa * v - R.range(3, 12), R.range(0.4, 0.7), DUST, R.range(1.6, 3)); } }   /* its feet land */
        rocks.update(dt); ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (front) { ps.draw(p, 'back'); return; }
        const h = heat(t), h1 = Math.min(1, h); if (h <= 0.01) return;
        p.glow(0, 0, R0 * 1.1, E[3], 0.3 * h); p.glow(0, 0, R1 * 0.7, E[4], 0.3 * h);
        const on = smooth(IGN * 0.5, IGN, t);
        for (let k = 0; k < 5 && on > 0; k++) { const a = k / 5 * TAU - Math.PI / 2, b = a + TAU * 2 / 5; p.line(Math.cos(a) * R1, Math.sin(a) * R1 * SY, lerp(Math.cos(a), Math.cos(b), on) * R1, lerp(Math.sin(a), Math.sin(b), on) * R1 * SY, E[4], h1 * 0.8); }   /* the star inside it */
        const ck = smooth(IGN, BREAK, t) * (1 - smooth(FADE, FADE + 0.6, t));
        for (const pts of cracks) for (let i = 1; i < pts.length; i++) { const u = i / pts.length; if (u <= ck * 1.1 && ck > 0) p.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], E[clamp(Math.round(6 - u * 2 - smooth(BREAK, FADE, t) * 2), 2, 6)], h1); }
        const hole = smooth(BREAK, BREAK + 0.12, t) * (1 - smooth(T, T + 0.5, t)); if (hole > 0.05) { p.ellipse(0, 0, 25 * hole + 1.5, 20 * hole + 1.5, E[4]); p.ellipse(0, 0, 25 * hole, 20 * hole, E[0]); }   /* the hole it climbs out of */
        const n = Math.ceil(R0 * TAU / 1.1), prog = clamp(t / IGN) * Math.PI;
        for (let j = 0; j < n; j++) {   /* two rings burnt in from the front round to the back */
          const a = j / n * TAU, d = Math.abs(((a - Math.PI / 2 + Math.PI * 3) % TAU) - Math.PI); if (d > prog) continue;
          const fresh = prog - d < 0.25 && t < IGN + 0.05, k = h * (0.7 + 0.5 * (noise(a * 6 + t * 5, 4) * 0.5 + 0.5)), ca = Math.cos(a), sa = Math.sin(a) * SY;
          for (const [r, e] of [[R0, 0], [R0 + 1.5, 1], [R1, 0]]) p.dot(ca * r, sa * r, fresh ? WHITE : E[clamp((k > 0.95 ? 6 : k > 0.6 ? 5 : k > 0.35 ? 4 : 3) - e, 2, 6)], Math.min(1, h * 1.3));
          if (j % 12 === 0) p.glow(ca * R0, sa * R0, 9, E[4], 0.25 * k);
        }
        for (let i = 0; i < 10; i++) { const a = i / 10 * TAU + 0.15 + t * 0.15, lit = smooth(IGN * (0.4 + i * 0.06), IGN * (0.6 + i * 0.06), t); if (lit > 0) rune(p, i * 5 + 2, Math.cos(a) * (R0 + R1) / 2, Math.sin(a) * (R0 + R1) / 2 * SY, a, 2, h > 0.8 ? E[6] : E[4], h1 * lit, 0.7); }
      },
      draw(p) { if (!front) return; rocks.draw(p); ps.draw(p, 'front'); lights.draw(p); }
    };
  }
};
