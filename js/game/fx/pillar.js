/* The Sentinel's Barricade (Dec 15): "should invoke a stone pillar that blocks enemies path and crumbles when it ends",
   "should be a dirt pillar like a rock or stone, and it should have more effects", then "effects coherence and matching
   the same style": so it is built from the pixelfx library's own Earth spike (fx/nature/earth-spike.js in
   patch/pixel-effects) and its pieces (vendor nature/_lib.js: drawSpike, drawRock, floorCrack), sized up for our heroes:
   the floor cracks with a glowing seam and heaves, a faceted stone spike rams up with two side shards, white for its
   first frames, in a burst of chips, grit, sparks, dust and light; slabs of floor are shoved up round its foot.
   - STONE_PILLAR stands while the barrier lasts (render.js drawPillars, drawShot): aim.left, the seconds it has left.
     Light glints up its ridge, pebbles trickle off; near its end cracks run up it with light in them and grit dribbles out.
   - PILLAR_CRUMBLE plays where it stood when the barrier ends: the same spikes (same seed) flash, split along their
     ridges, the halves part and tip outwards, crumble from the top into tumbling rocks, and the stumps sink.
   Disney's rules:
   - anticipation: the cracks and the heaving mound before it breaks through; the glowing cracks before it splits;
   - squash & stretch: it rams up with an overshoot (outBack), the slabs pop up the same way;
   - follow-through: rocks, grit and dust fly, fall, bounce and settle; the rubble rains back down; the stump sinks last;
   - arcs: every rock, chip and grain falls on a curve;
   - timing: it breaks through in 0.09 s and holds still and heavy; the split and crumble take about a second.
   Local px at the hero's pixel size ('small'); (0, 0) is the middle of the path tile, on the ground. */
import { Lights, P, PF, B, Rng, fit, sparkle, clamp, smooth, ease, lerp, TAU, WHITE, hex, mix } from '../../vendor/pixelfx/core/index.js';
import { stoneShape, drawRock, drawSpike, spikeLook, spikeCrack, floorCrack } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { FloorParticles, FloorBits } from './floor.js';

const H = s => s.split(' ').map(hex);
/* the library's earth-spike stone, a step brighter so it reads on our board, and the Sentinel's sandy gold for the light
   in the cracks (the library's is orange-hot) */
export const EARTH = fit(H('#1a1210 #2e211c #46342a #644a38 #84644a #a6845e #c8a67c #ecd8b0'), 8);
export const GOLD = fit(H('#4a2e0c #a8701a #ffc23a #ffe27a #fff4d0'), 5);
export const PILLAR = { h: 108, seed: 5 };
const UP = 0.1, RISE = 0.09, CRACKS = 0.45, PART = 0.1, FALL = 0.42, SINK = 0.5;
const DUST = mix(EARTH[6], hex('#8c8494'), 0.45), DUST2 = mix(EARTH[5], hex('#6c6474'), 0.4);

/* the spikes, floor cracks and slabs: the same for one seed, so the crumble breaks the pillar that stood */
function shape(seed) {
  const R = new Rng(seed), Hh = PILLAR.h;
  const spikes = [
    { x: -Hh * 0.25, H: Hh * 0.64, w: Hh * 0.34, lean: -Hh * R.range(0.13, 0.18), at: 0.045, back: true },
    { x: Hh * 0.27, H: Hh * 0.52, w: Hh * 0.32, lean: Hh * R.range(0.11, 0.15), at: 0.085, back: false },
    { x: 0, H: Hh, w: Hh * 0.54, lean: R.range(-2, 2), at: 0, back: false, main: true },
  ];
  for (const s of spikes) {
    s.look = spikeLook(R);
    s.cracks = [spikeCrack(R, R.range(0.04, 0.16), R.range(-0.6, -0.1), 1), spikeCrack(R, R.range(0.22, 0.4), R.range(0.1, 0.6), -1), spikeCrack(R, R.range(0.42, 0.58), R.range(-0.4, 0.4), R.sign())];
    s.cut = R.range(0.24, 0.32);
  }
  const cracks = [floorCrack(R, -1, R.range(66, 84)), floorCrack(R, 1, R.range(66, 84)), floorCrack(R, -1, R.range(20, 30)), floorCrack(R, 1, R.range(20, 30))];
  const slabs = [-1, 1].map(sd => ({ sd, x: sd * R.range(34, 39), pts: [[-1.2, -0.32], [1.1, -0.42], [1.2, 0.36], [-1.1, 0.4]], s: R.range(8, 10), a: sd * R.range(0.45, 0.65) }));
  return { spikes, cracks, slabs };
}
function sim(R) {
  const floor = () => 0;
  return { ps: new FloorParticles({ rng: R, ground: floor, sparks: [GOLD[4], GOLD[3], GOLD[2], GOLD[1]] }), bits: new FloorBits({ ground: floor }), lights: new Lights() };
}
const rockOf = (bits, R, b) => bits.add({ ...b, pts: stoneShape(R) });
/* rocks that land kick up a little dust */
function settle(ps, bits, R) {
  for (const b of bits.list) if (b.rest && !b.dusted) { b.dusted = true; for (let i = 0; i < 2; i++) { const a = R.range(0, TAU), v = R.range(8, 35); ps.spawn(P.DUST, b.x + R.range(-1.5, 1.5), -0.5, Math.cos(a) * v, Math.sin(a) * v - R.range(2, 14), R.range(0.3, 0.6), DUST2, R.range(1.5, 3)); } }
}
const glowCracks = (p, cracks, L, hk, fade) => {
  for (const c of cracks) {
    const m = Math.max(2, Math.ceil(c.length * L));
    for (let k = 1; k < m; k++) {
      const [x0, y0] = c[k - 1], [x1, y1] = c[k];
      p.line(x0, y0 + 1, x1, y1 + 1, EARTH[0], fade);
      p.line(x0, y0, x1, y1, hk > 0.65 ? GOLD[4] : hk > 0.35 ? GOLD[3] : hk > 0.12 ? GOLD[2] : hk > 0.03 ? GOLD[1] : EARTH[1], fade);
      if (k % 2 === 0) p.glow(x1, y1, 7, GOLD[2], 0.3 * hk);
    }
  }
};

export const STONE_PILLAR = {
  meta: { name: 'Earth pillar', size: [200, 240], origin: [100, 170], duration: 60, loop: false, fps: 0, options: { aim: null, seed: 1 } },
  create(o) {
    const aim = o.aim || {}, R = new Rng(7), { spikes, cracks, slabs } = shape(PILLAR.seed), { ps, bits, lights } = sim(R);
    let t = 0;
    const T = s => t - UP - s.at;   /* how long since this spike broke through */
    const grown = s => (T(s) < 0 ? 0 : ease.outBack(clamp(T(s) / RISE), 2.2));
    const left = () => (aim.left === undefined ? 1 : aim.left), crack = () => clamp(1 - left() / CRACKS);
    const erupt = s => {
      const k = s.H / PILLAR.h;
      lights.add(s.x, -s.H * 0.4, 46 * k + 18, WHITE, 0.5 * k + 0.1, 0.1);
      lights.add(s.x, -12, 90 * k + 26, GOLD[2], 0.34 * k, 0.5);
      for (let i = 0; i < Math.round(18 * k) + 3; i++) {
        const a = -Math.PI / 2 + R.range(-1.1, 1.1), sp = R.range(180, 440) * (0.6 + 0.4 * k);
        rockOf(bits, R, { kind: B.CHUNK, x: s.x + R.range(-s.w / 3, s.w / 3), y: -R.range(1, 8), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 1, drag: 0.35, bounce: 0.32, life: R.range(1.4, 2.4), a: R.range(0, TAU), va: R.range(-14, 14), s: R.range(2.2, 5.5) * (0.6 + 0.4 * k) });
      }
      for (let i = 0; i < Math.round(70 * k) + 12; i++) {
        const u = R.range(-1, 1), a = -Math.PI / 2 + u * 0.9, sp = R.range(110, 420) * (1 - 0.35 * Math.abs(u));
        ps.spawn(P.GRIT, s.x + u * s.w * 0.4, -1, Math.cos(a) * sp, Math.sin(a) * sp, R.range(1, 2), R.pick([EARTH[6], EARTH[5], EARTH[4], EARTH[4], EARTH[3]]), R.chance(0.4) ? 2 : 1);
      }
      for (let i = 0; i < Math.round(10 * k) + 2; i++) { const a = -Math.PI / 2 + R.range(-1.2, 1.2), sp = R.range(200, 460); ps.spawn(P.SPARK, s.x, -R.range(2, 14), Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.4)); }
      for (let i = 0; i < Math.round(12 * k) + 3; i++) { const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a), gap = R.range(2, 14), v = R.range(60, 210) * (0.5 + 0.5 * k); ps.spawn(P.SMOKE, s.x + ca * gap, -R.range(1, 5) + sa * gap * 0.6, ca * v, sa * v - R.range(3, 18), R.range(0.9, 1.6), R.chance(0.5) ? DUST : DUST2, R.range(4.5, 8) * (0.6 + 0.4 * k), R.range(0, 0.05), PF.BIG); }
      for (let i = 0; i < Math.round(16 * k) + 4; i++) { const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a), gap = R.range(0, 10), v = R.range(50, 200); ps.spawn(P.DUST, s.x + ca * gap, -R.range(0, 3) + sa * gap * 0.6, ca * v, sa * v - R.range(2, 24), R.range(0.5, 1), R.chance(0.5) ? DUST : DUST2, R.range(2, 4.5)); }
      for (let i = 0; i < Math.round(3 * k) + 1; i++) ps.spawn(P.SMOKE, s.x + R.range(-8, 8), -R.range(2, 16), R.range(-25, 25), -R.range(18, 55), R.range(1, 1.6), DUST, R.range(6, 9) * k + 3, R.range(0.02, 0.12), PF.BIG);
      if (s.main) {
        for (let i = 0; i < 3; i++) ps.spawn(P.STAR, s.x + R.range(-6, 6), -R.range(14, s.H * 0.9), 0, -3, R.range(0.25, 0.5), EARTH[7], R.range(1.5, 3), R.range(0.1, 0.4));
        for (let i = 0; i < 16; i++) ps.spawn(P.GRIT, R.range(-80, 80), -R.range(150, 170), R.range(-15, 15), R.range(10, 60), R.range(1.2, 1.8), R.pick([EARTH[5], EARTH[4], EARTH[3]]), R.chance(0.35) ? 2 : 1, R.range(0.25, 0.9));   /* rubble raining back */
      }
    };
    const shard = (p, s) => {
      const g = grown(s); if (g <= 0) return;
      const cr = crack(), white = T(s) < 0.04, sw = T(s) * 0.9 - 0.15, glint = sw > 0 && sw % 1.2 < 0.55 ? (sw % 1.2) / 0.55 : -1;
      drawSpike(p, s.x, 0, s.H * g, s.w, s.lean * Math.min(1, g), s.look, EARTH, { white, glint, cracks: s.cracks, crack: cr, heat: cr, glowRamp: GOLD });
    };
    return {
      update(dt) {
        t += dt;
        const f = Math.min(1, dt * 120);
        if (t < UP) for (const c of cracks) if (R.chance(0.35 * f)) {   /* grit hops out of the cracks as they run */
          const q = c[Math.min(c.length - 1, Math.floor(R.range(0, clamp(t / UP)) * c.length))];
          ps.spawn(P.GRIT, q[0], -1, R.range(-20, 20), -R.range(40, 140), R.range(0.5, 1), R.pick([EARTH[5], EARTH[4]]), 1);
          if (R.chance(0.3)) ps.spawn(P.DUST, q[0], -1, R.range(-15, 15), -R.range(4, 14), R.range(0.3, 0.6), DUST2, R.range(2, 3.5));
        }
        for (const s of spikes) {
          if (!s.up && T(s) >= 0) { s.up = true; erupt(s); }
          if (!s.up) continue;
          if (crack() > 0 && R.chance(0.15 * f)) {   /* near its end grit and dust dribble out of the cracks */
            const u = R.range(0.1, 0.7);
            ps.spawn(P.GRIT, s.x + s.lean * u + R.range(-2, 2), -u * s.H, R.range(-15, 15), -R.range(0, 20), R.range(0.6, 1.1), R.pick([EARTH[5], EARTH[4]]), 1);
            if (R.chance(0.3)) ps.spawn(P.DUST, s.x + s.lean * u, -u * s.H, R.range(-10, 10), -R.range(2, 8), R.range(0.4, 0.7), DUST, R.range(2, 3));
          }
          if (T(s) > 0.2 && R.chance(0.06 * f)) {   /* pebbles trickle off its flanks */
            const u = R.range(0.2, 0.8), sd = R.sign();
            ps.spawn(P.GRIT, s.x + s.lean * u + sd * (s.w / 2) * (1 - u), -u * s.H, sd * R.range(10, 30), -R.range(0, 15), R.range(0.7, 1.2), R.pick([EARTH[6], EARTH[5]]), 1);
          }
          if (s.main && T(s) > 0.25 && R.chance(0.03 * f)) ps.spawn(P.STAR, s.x + R.range(-6, 3), -R.range(10, s.H * 0.85), 0, -2, R.range(0.25, 0.45), R.chance(0.5) ? EARTH[7] : GOLD[3], R.range(1.2, 2.5));
        }
        bits.update(dt); settle(ps, bits, R); ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        const open = ease.outCubic(clamp((t + 0.04) / 0.16)), hk = t < UP ? smooth(0, UP, t) * 0.8 : Math.max(0.8 - smooth(UP, UP + 0.9, t) * 0.8, crack() * 0.8);
        glowCracks(p, cracks, open, hk, 1);
        if (hk > 0) p.glow(0, -4, 36, GOLD[2], 0.35 * hk);
        ps.draw(p, 'back');
        for (const s of spikes) if (s.back) shard(p, s);
      },
      draw(p) {
        if (t < UP + 0.02) {   /* before it breaks through, the floor heaves into a trembling mound */
          const k = smooth(0, UP, t), hm = 12 * k, jx = Math.sin(t * 95) * 1.2 * k;
          if (hm > 0.6) p.shade(-24, -hm - 1, 24, 1, (x, y, out) => { const dx = (x - jx) / 23, dy = y / hm, d = dx * dx + dy * dy; if (y > 0.5 || d > 1.18) return; out.c = d > 1 ? EARTH[0] : dy < -0.72 ? EARTH[6] : dx < -0.3 ? EARTH[5] : dx > 0.35 ? EARTH[3] : EARTH[4]; });
        }
        if (t >= UP) for (const sl of slabs) { const g = ease.outBack(clamp((t - UP) / 0.1), 2); drawRock(p, sl.x, -2, sl.s * Math.min(1, g), sl.a * g, sl.pts, EARTH, 1, t - UP < 0.04); }
        for (const s of spikes) if (!s.back) shard(p, s);
        const m = spikes[2], cr = crack();
        if (cr > 0) p.glowLine(m.x, -4, m.x + m.lean * 0.6, -m.H * 0.6, 26, GOLD[2], 0.22 * cr);   /* light leaking from the cracks */
        for (const b of bits.list) drawRock(p, b.x, b.y, b.s, b.a, b.pts, EARTH, Math.min(1, b.life / 0.4));
        ps.draw(p, 'front');
        const e = T(m);   /* the hero frame: a flare where the tip breaks through, light running up it */
        if (e > 0 && e < 0.2) { const g = ease.outBack(clamp(e / RISE), 2.2); sparkle(p, m.x + m.lean, -m.H * g, 14 * (1 - e / 0.2), EARTH[7], GOLD[3], 0.5); p.glowLine(m.x, 0, m.x + m.lean, -m.H * g, 14, GOLD[3], 0.3 * (1 - e / 0.2)); }
        lights.draw(p);
      },
    };
  },
};

/* where it stood, as the barrier ends: the spikes flash, split along their ridges, the halves part and tip outwards,
   crumbling from the top into tumbling rocks and grit; the stumps and slabs sink */
export const PILLAR_CRUMBLE = {
  meta: { name: 'Earth pillar crumbles', size: [240, 200], origin: [120, 170], duration: 1.4, loop: false, fps: 30, options: { seed: 1 } },
  create() {
    const R = new Rng(11), { spikes, cracks, slabs } = shape(PILLAR.seed), { ps, bits, lights } = sim(R);
    for (const s of spikes) { s.top = 1; s.split = s.main ? 0 : s.back ? -0.03 : 0.04; }
    let t = 0, flashed = false;
    const gap = s => smooth(s.split, s.split + PART, t) * (s.main ? 4 : 3);
    const tip = s => smooth(s.split, s.split + PART + FALL, t) * 0.12 * s.H;
    const topAt = s => lerp(1, s.cut, ease.inQuad(clamp((t - s.split - 0.04) / FALL)));
    const crumble = (s, u0, u1) => {   /* one band of a spike breaks off both halves into rubble */
      const g = gap(s), tp = tip(s);
      for (const half of [-1, 1]) {
        const u = (u0 + u1) / 2, hw = (s.w / 2) * Math.pow(1 - u, 0.85), x = s.x + s.lean * u + half * (g / 2 + hw * 0.45 + tp * u), y = -u * s.H;
        if (hw < 0.8 && half > 0) continue;
        rockOf(bits, R, { kind: B.CHUNK, x, y, vx: half * R.range(10, 55) + s.lean * 0.6, vy: -R.range(0, 60), g: 1, drag: 0.3, bounce: 0.3, life: Math.max(0.2, Math.min(R.range(0.8, 1.2), 1.35 - t)), a: R.range(0, TAU), va: R.range(-8, 8), s: clamp(hw * 0.62, 2.2, 7) });
        for (let i = 0; i < 3; i++) ps.spawn(P.GRIT, x + R.range(-2, 2), y + R.range(-2, 2), half * R.range(5, 55), -R.range(10, 80), R.range(0.6, 1.1), R.pick([EARTH[6], EARTH[5], EARTH[4], EARTH[3]]), R.chance(0.35) ? 2 : 1);
      }
      if (R.chance(0.6)) ps.spawn(P.DUST, s.x + s.lean * u1 + R.range(-5, 5), -u1 * s.H, R.sign() * R.range(15, 50), R.range(20, 60), R.range(0.35, 0.6), DUST, R.range(2.5, 4));
    };
    const half = (p, s) => {
      if (t < s.split) { drawSpike(p, s.x, 0, s.H, s.w, s.lean, s.look, EARTH, { white: t > s.split - 0.045, cracks: s.cracks, crack: 1, heat: 1, glowRamp: GOLD }); return; }
      const top = topAt(s), gp = gap(s), tp = tip(s), sink = smooth(s.split + FALL, s.split + FALL + SINK, t) * s.H * (s.cut + 0.06);
      if (sink >= s.H * (s.cut + 0.05)) return;
      for (const hf of [-1, 1]) drawSpike(p, s.x + (hf * gp) / 2, sink, s.H, s.w, s.lean + hf * tp, s.look, EARTH, { half: hf, clip: top, floor: 0, cracks: s.cracks, crack: 1, heat: 1 - smooth(s.split, s.split + 0.45, t), glowRamp: GOLD, white: t - s.split < 0.04 });
    };
    return {
      update(dt) {
        t += dt;
        const f = Math.min(1, dt * 120);
        if (!flashed) {
          flashed = true;
          for (const s of spikes) { lights.add(s.x, -s.H * 0.5, 40, WHITE, 0.3, 0.08); ps.spawn(P.STAR, s.x + s.lean * 0.5, -s.H * 0.55, 0, -2, 0.3, EARTH[7], 3); }
          for (let i = 0; i < 8; i++) { const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a), gap = R.range(4, 20), v = R.range(30, 120); ps.spawn(P.SMOKE, ca * gap, -R.range(4, 30) + sa * gap * 0.6, ca * v, sa * v - R.range(5, 25), R.range(0.8, 1.3), R.chance(0.5) ? DUST : DUST2, R.range(5, 8), 0, PF.BIG); }
        }
        for (const s of spikes) {
          if (t < s.split) continue;
          const top = topAt(s);
          while (s.top - top > 0.045 || (top <= s.cut + 1e-6 && s.top > s.cut + 1e-6)) {
            const u0 = Math.max(top, s.top - 0.11); crumble(s, u0, s.top); s.top = u0;
            if (u0 <= s.cut + 1e-6) break;
          }
          if (t > s.split + FALL && t < s.split + FALL + SINK * 0.8 && R.chance(0.15 * f)) { const a = R.range(0, TAU), v = R.range(20, 70); ps.spawn(P.DUST, s.x + R.range(-s.w / 2, s.w / 2), -R.range(0, 2), Math.cos(a) * v, Math.sin(a) * v - R.range(0, 6), R.range(0.4, 0.7), DUST2, R.range(2, 3.5)); }
        }
        bits.update(dt); settle(ps, bits, R); ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        const fade = 1 - smooth(0.7, 1.3, t), hk = 0.6 * (1 - smooth(0, 0.45, t));
        glowCracks(p, cracks, 1, hk, fade);
        ps.draw(p, 'back');
        for (const s of spikes) if (s.back) half(p, s);
      },
      draw(p) {
        const sink = smooth(FALL, FALL + SINK, t) * 10, a = 1 - smooth(FALL, FALL + SINK, t);
        if (a > 0) for (const sl of slabs) drawRock(p, sl.x, -2 + sink, sl.s, sl.a, sl.pts, EARTH, a);
        for (const s of spikes) if (!s.back) half(p, s);
        for (const b of bits.list) drawRock(p, b.x, b.y, b.s, b.a, b.pts, EARTH, Math.min(1, b.life / 0.4));
        ps.draw(p, 'front');
        lights.draw(p);
      },
    };
  },
};
