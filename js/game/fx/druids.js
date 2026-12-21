/* The Druid and his forms, brought up to the favourites (Dec 19; the recipe is in gust.js: one strong colour, a shot to
   follow, something left on the enemy, the whole reach shown). Spring green for the Druid and the Naturist, amber for the
   Animalic's wolf, moon blue for the Lunar:
   - WHIRL, SCATTER: the Druid's leaf and where it lands.
   - VINE_WRAP: what a leaf or a thorn leaves on the enemy: vines winding up round its body, leaves opening on them, then
     they snap and the leaves blow off (the library's Root snare, thin and green). thorny: the Naturist's, with spikes.
   - ROOT_RUN: the Naturist's attack on its way: a seam racing over the floor from her to the patch, thorns punching up
     along it one after another (the library's Thorns).
   - JAWS: the wolf's bite: two rows of fangs (the library's thorn, as ivory) snapping shut on the enemy.
   - RAGE_RING: the ground the enraged wolf can bite, lit under it for as long as it rages: an amber floor, a crisp rim,
     claw rakes riding it (Dec 21 night).
   - MOON_MARK: the moon left shining on whoever a moonbeam hit: a crescent that waxes, hangs, then wanes away.
   Disney's rules: the jaws gape before they snap, the seam runs before the patch grows (anticipation); fangs overshoot as
   they meet, vines cinch, thorns stretch up (squash and stretch); leaves blow off and drift, the crescent wanes
   (follow-through); bite and seam fast, vines and moon held (timing); vines wind, leaves and drops curve (arcs). */
import { Particles, Lights, P, Rng, fit, sparkle, ease, clamp, smooth, noise, TAU, WHITE, hex } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG, CRIT_MORE } from './crit-look.js';
import { drawLeaf } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { HIT_META, SHOT_META, dirOf, LEAF, Wake, GATHER, gather, contact, aimOf, bigOf, along, snapAng, shape } from './shots.js';
import { WINDS, gust } from './gust.js';
import { burst, spot } from './bramble.js';
import { eachBand, softRing, wideDisc } from './wide.js';
import { fang } from './warriors.js';

const meta = (name, pal, dur, w, h, oy, options) => { const m = HIT_META(name, pal, dur); return { ...m, size: [w, h], origin: [w / 2, oy], options: { ...m.options, ...options } }; };
const H = s => s.split(' ').map(hex);
const VINE = H('#0c2410 #1c5a1e #35962a #74d436 #d0ff7a'), LEAVES = [VINE[0], WINDS.leaf[1], WINDS.leaf[2], WINDS.leaf[3]];

/* ---- the Druid's whirling leaf, green light round it, pollen and leaf bits left behind ---- */
function leafShape(p, x, y, b, len, C, thin = 1) {
  shape(p, x, y, b, [-len - 2, len, -3.5 * len / 7, 3.5 * len / 7], (u, v) => {
    if (u < -len - 2 || u > len) return 0;
    if (u < -len) return Math.abs(v) < 0.6 ? C[2] : 0;   /* the stem */
    const w = 3.3 * thin * (len / 7) * (1 - (u / len) ** 2), av = Math.abs(v);
    if (av > w) return 0;
    return av < 0.55 ? C[7] : v < 0 ? C[5] : C[4];
  }, C[1]);
}
const flutter = (b, dt) => { b.vx -= b.vx * 2.5 * dt; b.vy -= b.vy * 2.5 * dt - 30 * dt; b.x += Math.sin(b.age * 9 + b.ph) * 14 * dt; };
function leafBits(p, bits, C) {
  for (const b of bits) if (b.k === 'leaf') {
    const u = b.age / b.life, spin = b.age * 9 + b.ph;
    if (u > 0.8 && Math.floor(b.age * 30) % 2) continue;
    leafShape(p, b.x, b.y, snapAng(spin), b.len, C, 0.35 + 0.65 * Math.abs(Math.cos(spin * 1.5)));
  }
}
const EDGE = WINDS.leaf.slice(0, 1).concat(Array(7).fill(WINDS.leaf[4]));
/* as fast as an arrow, a thick tail of green wind behind it and leaves shed on the way; a critical leaf is bigger and
   brighter and trails more */
export const WHIRL = {
  meta: SHOT_META('Whirling leaf', LEAF, 230),
  create(o) {
    const C = fit(o.palette, 8), R = new Rng(o.seed), crit = !!(o.aim && o.aim.crit), B = bigOf(o) * 1.25 * (crit ? CRIT_BIG : 1), w = new Wake(o, R, [C[7], C[6], C[5], C[3]]), N = crit ? CRIT_MORE : 1;
    let t = 0, went = 0;
    return {
      update(dt) {
        t += dt; w.step(dt); if (t >= GATHER) went += w.flown;
        if (t < GATHER) return;
        for (let i = w.count(dt, 0.2, 12); i > 0; i--) { const [x, y] = w.on(R.range(-2, 2), R.range(-3, 3)); w.ps.spawn(P.FLAKE, x, y, R.range(-12, 12), R.range(-12, 6), R.range(0.35, 0.6), R.pick([C[5], C[6], C[7]]), R.range(0.8, 1.6)); }
        for (let i = w.count(dt, 0.08, 6); i > 0; i--) { const [x, y] = w.on(0, 0); w.ps.spawn(P.STAR, x, y, R.range(-5, 5), R.range(-8, 0), R.range(0.3, 0.5), C[7], 0.7); }
        for (let i = w.count(dt, 0.04, 14 * N); i > 0; i--) { const [x, y] = w.on(R.range(-6, 0), R.range(-4, 4)); w.ps.spawn(P.MOTE, x, y, R.range(-8, 8), R.range(-8, 8), R.range(0.25, 0.45), R.pick([C[5], C[6]]), 0.8); }
        for (let i = w.count(dt, 0.02, 1.5); i > 0; i--) { const [x, y] = w.on(0, 0); w.bit({ k: 'leaf', x, y, vx: R.range(-20, 20), vy: R.range(-20, 0), life: R.range(0.35, 0.55), len: 2, ph: R.range(0, TAU), move: flutter }); }
      },
      draw(p) {
        if (t < GATHER) { gather(p, t, C[7], C[5], C[5]); return; }
        const a = aimOf(o), off = Math.sin(t * 9) * 3, [ox, oy] = along(a, 0, off);   /* the wavy path */
        gust(p, a, Math.min(crit ? 104 : 80, 14 + went), (crit ? 9 : 6.5), WINDS.leaf, t, 1);   /* Dec 19: the tail the eye follows */
        p.glow(ox, oy, 10 * B, C[4], crit ? 0.6 : 0.4);
        if (crit) sparkle(p, ox, oy, 8 * B + Math.sin(t * 30) * 2, C[7], C[5], 0.7);
        w.ps.draw(p, 'front'); leafBits(p, w.bits, C);
        const spin = t * TAU * 1.6, thin = 0.35 + 0.65 * Math.abs(Math.cos(spin * 2));   /* turning edge-on: thin */
        for (const [len, pal] of [[12.4 * B, EDGE], [11 * B, C]]) leafShape(p, ox, oy, snapAng(a + Math.sin(spin * 0.5) * 0.35), len, pal, thin * (pal === EDGE ? 1.15 : 1));   /* point first, turning edge-on as it spins, a bright rim round it */
      },
    };
  },
};

function leafCut(p, tt, d, C, Z, crit) {
  const cuts = crit ? [d - 0.5, d + 0.7] : [d - 0.5];
  cuts.forEach((c, i) => {
    const u = (tt - i * 0.04) / 0.2;
    if (u < 0 || u >= 1) return;
    const L = 16 * Z * ease.outCubic(Math.min(1, u * 3)), cut = 1 - ease.inCubic(u), ca = Math.cos(c), sa = Math.sin(c);
    for (let s = -L; s <= L; s += 0.5) { const e = 1 - Math.abs(s) / L; if (e < u * 0.8) continue; p.dot(ca * s, sa * s, e > 0.6 ? C[7] : C[6], cut); if (e > 0.5) p.dot(ca * s - sa, sa * s + ca, C[5], cut * 0.7); }
  });
}
export const SCATTER = {
  meta: HIT_META('Leaf scatters', LEAF, 0.85),
  create(o) {
    const C = fit(o.palette, 8), R = new Rng(o.seed), d = dirOf(o), crit = !!o.crit, Z = crit ? CRIT_BIG : 1, ps = new Particles({ rng: R, sparks: [C[7], C[6], C[5], C[3]] }), lights = new Lights();
    lights.add(0, 0, 26, C[5], 0.45, 0.3);
    for (let i = 0; i < 12; i++) { const a = R.range(0, TAU), sp = R.range(40, 100); ps.spawn(P.FLAKE, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.4, 0.7), R.pick([C[5], C[6], C[7]]), R.range(1, 2), 0.03); }
    for (let i = 0; i < 5; i++) { const a = R.range(0, TAU), sp = R.range(15, 35); ps.spawn(P.STAR, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp - 10, R.range(0.35, 0.55), C[7], R.chance(0.4) ? 1.8 : 0.8, 0.05); }
    const bits = Array.from({ length: crit ? 16 : 10 }, () => { const a = d + R.range(-1.4, 1.4), sp = R.range(70, 170); return { k: 'leaf', x: 0, y: 0, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 20, age: -0.03, life: R.range(0.55, 0.75), len: R.chance(0.5) ? 6 : 4, ph: R.range(0, TAU) }; });
    let t = 0;
    return {
      update(dt) {
        t += dt; ps.update(dt); lights.update(dt);
        for (const b of bits) { if ((b.age += dt) < 0) continue; flutter(b, dt); b.x += b.vx * dt; b.y += b.vy * dt; }
      },
      draw(p, tt) {
        contact(p, tt, d, C[5]);
        leafCut(p, tt, d, C, Z, crit);
        if (tt < 0.14) sparkle(p, 0, 0, (3 + tt * 20) * Z, C[7], C[5], 0.6);
        if (crit && tt < 0.25) { const s = 1 - tt / 0.25; sparkle(p, 0, 0, 18 * s + 4, WHITE, C[7], s); }
        const u = (tt - 0.02) / 0.3;
        if (u > 0 && u < 1) p.ring(0, 0, 3 + 14 * ease.outCubic(u), 1, C[6], 1 - u);
        ps.draw(p, 'front'); leafBits(p, bits.filter(b => b.age >= 0 && b.age < b.life), C); lights.draw(p);
      },
    };
  },
};

/* h: the enemy's height (effect px), (0, 0) at its body's middle */
export const VINE_WRAP = {
  meta: meta('Vines wind round it', WINDS.leaf, 1.15, 150, 190, 95, { h: 80, crit: false, thorny: false }),
  create(o) {
    const R = new Rng(o.seed || 1), h = Math.min(130, o.h || 80), n = o.crit ? 3 : 2, r = 17 * (o.crit ? CRIT_BIG : 1), SNAP = 0.78, ps = new Particles({ rng: R, sparks: [WHITE, VINE[4], VINE[3]] }), lights = new Lights(), off = [], N = 64;
    const vines = Array.from({ length: n }, (_, i) => { const dir = i % 2 ? -1 : 1, a0 = R.range(0, 1) + i * 2.1, turns = 1.7;
      return { at: 0.04 + i * 0.05, pts: Array.from({ length: N + 1 }, (_, j) => { const s = j / N, b = a0 + dir * TAU * turns * s; return [Math.cos(b) * r * (1.15 - 0.3 * s), h * (0.4 - 0.68 * s) + Math.sin(b) * 6, Math.sin(b), s]; }), buds: [0.14, 0.3, 0.46, 0.62, 0.78, 0.94].map(b => b + R.range(-0.04, 0.04)) }; });
    let t = 0, snapped = false;
    const grown = v => ease.outCubic(clamp((t - v.at) / 0.26));
    return {
      update(dt) {
        t += dt;
        if (!snapped && t >= SNAP) {
          snapped = true; lights.add(0, 0, 40, VINE[3], 0.6, 0.2);
          for (const v of vines) for (let j = 3; j < N; j += 5) { const [x, y] = v.pts[j], s = Math.sign(x) || 1; off.push({ x, y, vx: s * R.range(40, 110), vy: -R.range(20, 90), a: R.range(0, TAU), va: R.range(-9, 9), len: R.range(7, 11), ph: R.range(0, TAU), t0: t, life: R.range(0.24, 0.36) }); }
          for (let i = 0; i < 12; i++) { const a = R.range(0, TAU), q = R.range(60, 160); ps.spawn(P.SPARK, 0, R.range(-h * 0.2, h * 0.3), Math.cos(a) * q, Math.sin(a) * q, R.range(0.15, 0.28), WHITE, 1); }
        }
        for (const q of off) { q.vx *= 1 - 3 * dt; q.vy += 160 * dt; q.x += (q.vx + Math.sin(t * 14 + q.ph) * 30) * dt; q.y += q.vy * dt; q.a += q.va * dt; }
        ps.update(dt); lights.update(dt);
      },
      drawBack() {},   /* only the near halves are drawn, so the vines pass behind the body */
      draw(p) {
        if (t < SNAP) {
          const pull = 1 - 0.14 * Math.sin(Math.PI * clamp((t - 0.34) / 0.16)), flash = t > SNAP - 0.04;   /* they cinch */
          for (const v of vines) {
            const g = grown(v), m = Math.floor(N * g);
            for (const pass of [0, 1]) for (let j = 1; j <= m; j++) {
              const [x, y, z, s] = v.pts[j], [x0, y0] = v.pts[j - 1]; if (z < -0.12) continue;
              const w = Math.max(1, 4.2 * (1 - 0.6 * s) * (o.crit ? 1.25 : 1));
              for (let q = pass ? 0 : -1; q < (pass ? w : w + 1); q++) p.line(x0 * pull, y0 + q, x * pull, y + q, !pass ? VINE[0] : flash ? WHITE : q < 1 ? VINE[4] : q < w * 0.55 ? VINE[3] : VINE[2]);
              if (pass && o.thorny && j % 5 === 2) { const d = j % 2 ? 1 : -1; p.tri(x * pull - 1.5, y, x * pull + 2, y, x * pull + d * 3, y - 6, VINE[4]); p.dot(x * pull + d * 3, y - 7, WHITE); }
            }
            for (const b of v.buds) { const [x, y, z] = v.pts[Math.min(N, Math.floor(b * N))], k = ease.outBack(clamp((t - v.at - 0.14 - b * 0.16) / 0.16), 2); if (z < 0 || k <= 0) continue; const s = x < 0 ? -1 : 1, la = -Math.PI / 2 + s * 0.95 + Math.sin(t * 6 + b * 9) * 0.12, L = 11 * k; drawLeaf(p, x * pull + Math.cos(la) * L * 0.5, y + Math.sin(la) * L * 0.5, L, 2.8, la, 0.3, LEAVES); }
          }
        }
        for (const q of off) { const u = (t - q.t0) / q.life; if (u < 1) drawLeaf(p, q.x, q.y, q.len * (1 - 0.5 * u), 2.4, q.a, Math.sin(t * 16 + q.ph), LEAVES); }
        ps.draw(p, 'front'); lights.draw(p);
        if (o.crit && t < 0.22) sparkle(p, 0, 0, 5 + 18 * (1 - t / 0.22), WHITE, VINE[3], 1);
      },
    };
  },
};

/* ends at (0, 0), coming along a from len px away (dashBox sizes its frame, as the Assassin's dash) */
export const ROOT_RUN = {
  meta: meta('Roots race over', WINDS.leaf, 0.75, 60, 60, 30, { a: 0, len: 120, crit: false }),
  create(o) {
    const a = o.a || 0, L = o.len || 120, R = new Rng(o.seed || 1), W = WINDS.leaf, RUN = 0.16, n = Math.max(2, Math.round(L / 24)), ca = Math.cos(a), sa = Math.sin(a), Z = o.crit ? CRIT_BIG : 1;
    const at = f => { const u = -L * (1 - f), v = Math.sin(f * 9) * 5 * (1 - f); return [u * ca - v * sa, u * sa + v * ca]; };
    const b = burst(Array.from({ length: n }, (_, i) => { const f = (i + 0.5) / n, [x, y] = at(f); return spot(R, x, y, (13 + 13 * f) * Z, f * RUN, f * RUN + 0.2); }), R, { flash: false });
    return {
      update(dt) { b.update(dt); },
      drawBack(p) {
        const t = b.t, run = clamp(t / RUN), k = 1 - smooth(0.25, 0.6, t), N = Math.ceil(L);
        for (const pass of [0, 1]) for (let i = 0; i < N * run; i++) {
          const f = i / N, [x, y] = at(f), hot = clamp(1 - (run - f) * 2.2), w = (1 + 3 * hot) * Z * k; if (w < 0.4) continue;
          for (let q = -w - (pass ? 0 : 1.5); q <= w + (pass ? 0 : 1.5); q++) p.dot(x - sa * q, y + ca * q, !pass ? W[0] : Math.abs(q) < w * 0.35 && hot > 0.3 ? WHITE : hot > 0.5 ? W[3] : W[2]);
        }
        const [x, y] = at(run); if (run < 1) p.glow(x, y, 22, W[2], 0.8);
        b.drawBack(p);
      },
      draw(p) { b.draw(p); },
    };
  },
};

export { dashBox as runBox } from './rogues.js';

const IVORY = H('#3a1404 #a86a34 #e8c890 #fff4d8 #ffffff');
export const JAWS = {
  meta: meta('The jaws snap', WINDS.amber, 0.5, 150, 150, 75, { crit: false, big: false }),
  create(o) {
    const W = WINDS.amber, R = new Rng(o.seed || 1), d = dirOf(o), way = Math.cos(d) < 0 ? -1 : 1, Z = (o.big ? 1.45 : 1) * (o.crit ? CRIT_BIG : 1), SHUT = 0.08, ps = new Particles({ rng: R, sparks: [WHITE, W[4], W[3]] }), lights = new Lights(); let t = 0, hit = false;
    /* one row: fangs along an arch, the eye teeth longest; up: 1 the lower jaw (pointing up), -1 the upper */
    const row = (p, up, gap, k) => {
      for (const pass of [0, 1]) for (let i = -3; i <= 3; i++) {
        const x = i * 6.4 * Z, len = (Math.abs(i) === 2 ? 20 : Math.abs(i) === 1 ? 11 : i ? 9 : 12) * Z * k, w = (Math.abs(i) === 2 ? 3.8 : 2.8) * Z * (0.4 + 0.6 * k), root = up * (gap + 11 * Z - (i * i) * 1.1 * Z), hook = way * 2.4 * Z;
        for (let u = pass ? 0 : -1; u <= len + (pass ? 0 : 1.5); u += 0.7) { const f = clamp(u / len), h = w * Math.pow(1 - f, 0.75) + (pass ? 0 : 1.2); for (let v = -h; v <= h; v += 0.7) p.dot(x + v + hook * f * f, root - up * u, !pass ? IVORY[0] : t < SHUT + 0.05 && t > SHUT ? WHITE : v < -h * 0.3 ? IVORY[4] : v < h * 0.35 ? IVORY[3] : f < 0.25 ? IVORY[1] : IVORY[2]); }
      }
    };
    return {
      update(dt) {
        t += dt;
        if (!hit && t >= SHUT) { hit = true; lights.add(0, 0, 46 * Z, W[2], 0.9, 0.25); lights.add(0, 0, 18 * Z, WHITE, 0.8, 0.08); for (let i = 0; i < 16 * Z; i++) { const a = R.chance(0.5) ? R.range(-0.5, 0.5) : Math.PI + R.range(-0.5, 0.5), v = R.range(90, 230); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.3), WHITE, 1); } }
        ps.update(dt); lights.update(dt);
      },
      drawBack() {},
      draw(p) {
        const u = t / SHUT, gap = u < 1 ? 26 * Z * (1 - u * u) : -3 * Z * Math.exp(-(t - SHUT) * 30) + 14 * Z * ease.inCubic(clamp((t - 0.26) / 0.2)), k = u < 1 ? Math.min(1, 0.5 + u) : 1 - ease.inCubic(clamp((t - 0.26) / 0.2));
        if (k > 0.08) { p.glow(0, 0, 34 * Z, W[2], 0.45 * k); row(p, -1, gap, k); row(p, 1, gap, k); }
        const s = t - SHUT;
        if (s > 0 && s < 0.12) { const q = 1 - s / 0.12; for (let x = -30 * Z * q; x <= 30 * Z * q; x += 0.7) for (let y = -2.4 * q; y <= 2.4 * q; y += 0.7) p.dot(x, y, WHITE); }   /* the snap: flat across the bite */
        ps.draw(p, 'front'); lights.draw(p);
        if (o.crit && s > 0 && s < 0.22) sparkle(p, 0, 0, 6 + 22 * (1 - s / 0.22), WHITE, W[3], 1);
      },
    };
  },
};

/* aim: { R, left } */
export const RAGE_RING = {
  meta: { ...SHOT_META('The enraged wolf\'s reach', WINDS.amber, 320), options: { aim: null, seed: 1 } },
  create(o) {
    const W = WINDS.amber, R = new Rng(o.seed || 1), ps = new Particles({ rng: R, sparks: [WHITE, W[4], W[3]] }); let t = 0;
    return {
      update(dt) { t += dt; const r = (o.aim && o.aim.R) || 130; if (R.chance(22 * dt)) { const a = R.range(0, TAU); ps.spawn(P.MOTE, Math.cos(a) * r, Math.sin(a) * r, 0, -R.range(14, 34), R.range(0.4, 0.8), R.pick([W[3], W[4]]), 1); } ps.update(dt); },
      drawBack(p) {
        const aim = o.aim || {}, left = aim.left ?? 9, k = clamp(left * 3), r = (aim.R || 130) * ease.outBack(clamp(t / 0.22), 1.4) * (0.6 + 0.4 * k), beat = 0.5 + 0.5 * Math.sin(t * 9), cx = p.toX(0, 0), cy = p.toY(0, 0);
        if (k <= 0 || r < 6) return;
        /* Dec 21 night (CLOUD-TASKS 7, no bare ring): a lit amber floor, a crisp dotted rim (the lightning surge's) over the licking
           edge, and the wolf's claw rakes riding it, turning slowly and beating with its rage */
        wideDisc(p, 0, 0, r, W[2], (0.08 + 0.05 * beat) * k);
        softRing(p, 0, 0, r, 16, W[2], (0.35 + 0.2 * beat) * k);
        eachBand(p, 0, 0, Math.max(0, r - 12), r, (x, y, d) => { const b = Math.atan2(y - cy, x - cx), q = r - d - Math.abs(noise(b * 8 + 40, t * 2.2)) * 7 * (0.7 + 0.3 * beat); if (q >= 0 && q < 3.6 * k) p.blendPx(x, y, q < 1.2 ? W[4] : q < 2.4 ? W[3] : W[2], k); });   /* the ragged edge of amber fire, licking inside the rim */
        const m = Math.round(r * TAU / 1.2);
        for (let i = 0; i < m; i++) { const a = i / m * TAU, c = Math.cos(a), sn = Math.sin(a); for (let j = 0; j < 3; j++) p.dot(c * (r - j * 1.2), sn * (r - j * 1.2), j === 0 ? WHITE : j === 1 ? W[4] : W[3], (1 - j / 4) * k); }
        const N = 6, spin = t * 0.3, s = (10 + 1.5 * beat) * Math.min(1, t / 0.22);
        for (let i = 0; i < N; i++) { const a = spin + i / N * TAU, x = Math.cos(a) * (r - s - 6), y = Math.sin(a) * (r - s - 6); p.glow(x, y, s * 1.6, W[2], 0.3 * k); fang(p, x, y, a + Math.PI / 2, s, W, (0.75 + 0.25 * beat) * k); }
        ps.draw(p, 'back');
      },
      draw() {},
    };
  },
};

export const MOON_MARK = {
  meta: meta('Moonlit', WINDS.moon, 1.15, 110, 110, 55, { crit: false, wait: 0.17 }),
  create(o) {
    const W = WINDS.moon, R = new Rng(o.seed || 1), r = o.crit ? 17 : 12, WAIT = o.wait ?? 0.17, ps = new Particles({ rng: R, sparks: [WHITE, W[4], W[3]] }); let t = 0;
    return {
      update(dt) { t += dt; if (t > WAIT && t < 0.9 && R.chance((o.crit ? 30 : 16) * dt)) { const a = R.range(0, TAU); ps.spawn(P.STAR, Math.cos(a) * r * 1.4, Math.sin(a) * r * 1.4, 0, R.range(6, 16), R.range(0.3, 0.5), W[4], R.range(0.8, 1.8)); } ps.update(dt); },
      drawBack() {},
      draw(p) {
        const s = t - WAIT; if (s < 0) return;
        const open = ease.outBack(clamp(s / 0.14), 2), wane = ease.inCubic(clamp((t - 0.68) / 0.36)), q = r * open, y = -4 * Math.sin(clamp(s / 0.8) * Math.PI);
        if (wane < 1) {
          p.glow(0, y, q * 2.4, W[2], 0.55 * (1 - wane));
          const bite = q * (0.5 - 0.5 * wane);   /* the shadow slides back over it: it wanes */
          for (const pass of [0, 1]) for (let j = -q - 1; j <= q + 1; j++) for (let i = -q - 1; i <= q + 1; i++) {
            const d = Math.hypot(i, j), e = Math.hypot(i - bite, j + bite * 0.35), R0 = q + (pass ? 0 : 1.1), R1 = q * 0.86 - (pass ? 0 : 1.1);
            if (d <= R0 && e > R1) p.dot(i, y + j, !pass ? W[0] : s < 0.06 || d > q - 1.3 ? WHITE : e < q * 1.05 ? W[3] : W[4]);
          }
        }
        ps.draw(p, 'front');
        if (o.crit && s < 0.24) sparkle(p, 0, 0, 6 + 20 * (1 - s / 0.24), WHITE, W[3], 1);
      },
    };
  },
};
