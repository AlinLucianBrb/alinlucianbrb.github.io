/* The Shaman's storm (Dec 19 notes: "a weaker chain lightning compared to the lightning mage, it jumps from on target to
   another with a lightning strike, with particles and impact hits, lightning style"; "a tornado spawns and follows the first
   target gradually over 3 sec and then fades, in this time it attacks all enemies every 0.3s"), after the library's Chain
   lightning (lightning/chain-lightning.js) and Tornado (nature/tornado.js, its funnel, bands, crown, debris and skirt, ported
   and scaled to our heroes):
   - CHAIN_BOLT: one leap of the chain: light gathers where it leaves, a hot head races over an arch and strikes down on the
     next one, the arc hums, stutters out and leaves a cooling dotted trace. o.wait: when it leaps (one after another).
   - JOLT: where it strikes: a flash and a star, arcs crawling over the body and grounding to the floor, sparks, smoke.
   - TORNADO (drawn every frame while its zone lasts): part 'ground': the wind sweeping the floor out to exactly its reach;
     part 'sky': the funnel, its lit crown, leaves and stones whirling round it; lightning lashes out of it on each tick.
   Disney's rules: the charge gathers first, the funnel touches down thin and swells past its size (anticipation); the arc
   leaves stretched, the flash is squashed (squash and stretch); sparks bounce, the trace cools, the debris is flung off
   (follow-through); the bolt is instant, the tornado heavy and steady (timing); the chain arches, everything in the funnel
   spirals (arcs). */
import { Particles, Lights, P, Rng, rng, rand, hex, mix, clamp, lerp, smooth, ease, sparkle, cycle, tileNoise, bolt, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { drawRock, stoneShape, drawLeaf } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { drawBolt, ramp } from './lightning.js';
import { dirOf } from './shots.js';
import { softRing, wideDisc, eachBand } from './wide.js';
import { FLOOR, FloorParticles } from './floor.js';

export const STORM_TINT = '#2aa4ff';
/* an arch from (0, 0) to (x, y): a jagged bolt bent upward by bow */
export function arch(r, x, y, bow, jag = 0.14) {
  const path = bolt(r, 0, 0, x, y, { jag, depth: Math.max(3, Math.min(6, 2 + Math.round(Math.log2(Math.hypot(x, y) / 8 + 1)))) }), n = path.length - 1;
  return path.map(([a, b], i) => { const u = i / n; return [a, b - bow * 4 * u * (1 - u)]; });
}
export const archOf = (x, y) => clamp(Math.hypot(x, y) * 0.16, 4, 34);
/* the frame for one leap: the box round its two ends, its arch and its glow */
export function chainBox(x, y) {
  const pad = 26, up = archOf(x, y) + Math.hypot(x, y) * 0.1;
  const x0 = Math.floor(Math.min(0, x) - pad), y0 = Math.floor(Math.min(0, y) - pad - up), x1 = Math.ceil(Math.max(0, x) + pad), y1 = Math.ceil(Math.max(0, y) + pad);
  return [x1 - x0, y1 - y0, -x0, -y0];
}
const LEAP = 0.05, HOLD = 0.2, BREAK = 0.12, TRACE = 0.28;
export const LEAP_GAP = 0.06;   /* from one leap to the next (game seconds) */
export const CHAIN_BOLT = {
  meta: { name: 'Chain bolt', size: [64, 64], origin: [32, 32], duration: 1.1, loop: false, fps: 30, options: { x2: 60, y2: 0, wait: 0, crit: false, w: 2, tint: STORM_TINT, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), C = ramp(o.tint || STORM_TINT), ps = new Particles({ rng: R, sparks: [WHITE, C[2], C[1]] }), bow = archOf(o.x2, o.y2), W = (o.w || 2) * (o.crit ? 1.7 : 1);
    const at = f => arch(rng(o.seed, 5, f), o.x2, o.y2, bow);
    let t = -(o.wait || 0), shed = false;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        if (!shed && t >= LEAP) { shed = true; const path = at(0), n = o.crit ? 14 : 8; for (let i = 0; i < n; i++) { const [x, y] = R.pick(path), b = R.range(0, TAU), v = R.range(30, 90); ps.spawn(P.SPARK, x, y, Math.cos(b) * v, Math.sin(b) * v, R.range(0.12, 0.3), WHITE, 1); } }
      },
      draw(p) {
        if (t < 0) { if (t > -0.05) { sparkle(p, 0, 0, 4, WHITE, C[2], 0.8); p.glow(0, 0, 12, C[1], 0.5); } return; }
        const f = Math.floor(t * 30), end = LEAP + HOLD;
        if (t < LEAP) {   /* it races out with a hot head */
          const u = ease.outQuad(t / LEAP), path = at(0), m = Math.max(2, Math.ceil(path.length * u)), [hx, hy] = path[m - 1];
          drawBolt(p, path.slice(0, m), C, W, 1); p.circle(hx, hy, 2 + W * 0.4, WHITE); p.glow(hx, hy, 16, C[2], 0.7);
        } else if (t < end + BREAK) {
          const b = t - end, k = b < 0 ? 1 : 1 - b / BREAK, path = at(f >> 1);
          drawBolt(p, path, C, b < 0 ? W : W * (0.3 + 0.6 * k), 1);   /* it thins as it breaks, never to dots (Dec 20) */
          if (b < 0) { const r = rng(o.seed, 8, f >> 1), [x, y] = path[1 + Math.floor(r.next() * (path.length - 2))], a = r.range(0, TAU), L = r.range(7, 14) * (o.crit ? 1.5 : 1); drawBolt(p, bolt(r, x, y, x + Math.cos(a) * L, y + Math.sin(a) * L, { jag: 0.4, depth: 2 }), C, 1, 0.8, false); }   /* a fork spat off it */
          p.glow(0, 0, 9 + W * 2, C[2], 0.4 * k);
        } else if (t < end + BREAK + TRACE) {   /* the spent channel cooling */
          const k = 1 - (t - end - BREAK) / TRACE, path = at((Math.floor((end + BREAK) * 30)) >> 1);
          drawBolt(p, path.slice(Math.floor((1 - k) * (path.length - 1))), C, 1, 1, k > 0.6);   /* a thin line drawn in after the bolt, to the one it struck */
        }
        ps.draw(p, 'front');
      },
    };
  },
};
/* where it strikes: o.floor: how far down the ground is */
export const JOLT = {
  meta: { name: 'Jolt', size: [170, 190], origin: [85, 100], duration: 0.95, loop: false, fps: 30, options: { tint: STORM_TINT, dir: [1, 0], floor: 34, wait: 0, crit: false, stay: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), C = ramp(o.tint || STORM_TINT), Z = (o.crit ? CRIT_BIG : 1) * (o.stay ? 1.15 : 1), fl = o.floor || 30, ps = new FloorParticles({ rng: R, ground: () => fl, sparks: [WHITE, C[2], C[1]] }), lights = new Lights(), d = dirOf(o), gx = R.range(-8, 8);
    const HUM = o.stay ? (o.crit ? 0.95 : 0.72) : o.crit ? 0.42 : 0.28;   /* o.stay: the Lightning Mage's: the current keeps crawling over it */
    let t = -(o.wait || 0), hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit && t >= 0) {
          hit = true; lights.add(0, 0, 46 * Z, C[1], 0.8, 0.25); lights.add(0, 0, 18 * Z, WHITE, 0.9, 0.09);
          for (let i = 0; i < 16 * Z * Z; i++) { const a = R.chance(0.6) ? d + R.range(-1.1, 1.1) : R.range(0, TAU), v = R.range(70, 210) * Math.sqrt(Z); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 40, R.range(0.18, 0.45), WHITE); }
          for (let i = 0; i < 3 * Z; i++) ps.spawn(P.STAR, R.range(-10, 10), R.range(-14, 4), R.range(-8, 8), -R.range(8, 22), R.range(0.3, 0.5), C[2], R.range(1, 2.2));
          for (let i = 0; i < 2; i++) ps.spawn(P.SMOKE, R.range(-5, 5), R.range(-4, 4), R.range(-6, 6), -R.range(8, 18), R.range(0.45, 0.7), mix(hex('#5b5566'), C[0], 0.35), R.range(2, 3.5), 0.08);
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { if (t > 0 && t < 0.5) { const k = 1 - t / 0.5; p.ellipse(gx, fl, 9 * Z, 9 * Z * FLOOR, mix(C[0], 0, 0.6), 0.35 * k); p.ellipse(gx, fl, 4 * Z, 4 * Z * FLOOR, C[1], 0.7 * k); } ps.draw(p, 'back'); },   /* the floor scorched where it grounds */
      draw(p) {
        if (t < 0) return;
        const f = Math.floor(t * 30);
        if (t < 0.07) { const q = t / 0.07; p.ellipse(0, 0, (12 - 6 * q) * Z, (6 + 3 * q) * Z, C[2]); p.ellipse(0, 0, (8 - 5 * q) * Z, (4 + q) * Z, WHITE); }
        if (t < 0.16 * Z) sparkle(p, 0, 0, (o.crit ? 24 : 13) * (1 - t / (0.16 * Z)) + 3, WHITE, C[2], 1);
        if (t < HUM && f % 4 !== 3) {   /* arcs crawl over it and down to the floor */
          const r = rng(o.seed, 11, o.stay ? f >> 1 : f), k = o.stay ? 1 : 1 - t / HUM * 0.6, fat = o.stay ? (o.crit ? 3.4 : 2.6) * (1 - t / HUM * 0.6) : o.crit ? 1.6 : 1;   /* o.stay: thick arcs that thin out */
          for (let i = 0; i < (o.crit ? 4 : o.stay ? 3 : 2); i++) { const a0 = r.range(0, TAU), a1 = a0 + r.sign() * r.range(0.8, 1.6), q = r.range(9, 15) * Z; drawBolt(p, bolt(r, Math.cos(a0) * q * 0.7, Math.sin(a0) * q, Math.cos(a1) * q * 0.8, Math.sin(a1) * q * 1.2, { jag: 0.4, depth: 3 }), C, 1, k, i === 0); }
          if (f % 2 === 0) { drawBolt(p, bolt(r, r.range(-3, 3), 4, gx + r.range(-5, 5), fl, { jag: 0.3, depth: 4 }), C, fat, k); p.glow(gx, fl, 12, C[2], 0.5 * k); }
        }
        if (o.crit && t < 0.3) { const u = t / 0.3; p.ring(0, 0, 6 + 34 * ease.outCubic(u), Math.max(1, 3 * (1 - u)), u < 0.2 ? WHITE : C[2], 1 - u); }
        p.glow(0, 0, 20 * Z, C[1], 0.5 * Math.max(0, 1 - t / HUM));
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* ---- the Tornado: aim { part, R (its reach, effect px), left (s), n (ticks so far), zap: [[x, y], ...] what the last tick struck } ---- */
const SKY = ['#0e1824', '#1a2a3c', '#2b4258', '#47657c', '#6d94a8', '#9cc4d0', '#ccecf2', '#f4ffff'].map(hex);
const DIRT = ['#2a2018', '#4e3e2e', '#76624a', '#a08a6a', '#cbb894'].map(hex), LEAVES = ['#4a200c', '#a8541c', '#e8962e', '#ffd27a', '#123818', '#2f7a2a', '#6cb83a', '#c8f070'].map(hex);
const VOLTS = ramp('#3cb4ff'), TURN = 1.6, SY = 0.42, HIGH = 178;
/* its axis snakes, its radius flares at the top; H its height now, k how wide it has opened */
const geo = (t, H, k) => { const ph = TAU * t / TURN; return { H, k, ax: u => (12 * Math.sin(ph - 2.6 * u) * (0.2 + 0.8 * u) + 4 * Math.sin(2 * ph + 1.3 - 4.5 * u) * u) * k, rad: u => (6 + 34 * Math.pow(u, 1.4) + 24 * Math.pow(smooth(0.78, 1, u), 2)) * k }; };
function funnel(p, g, t, seed, al) {
  for (let y = -Math.ceil(g.H) + 2; y <= 0; y++) {
    const u = -y / g.H, cx = g.ax(u), r = g.rad(u), rot = TAU * (2 + (rand(y >> 1, seed) < 0.35 ? 1 : 0)) * t / TURN, fade = Math.min(1, u * 8 + 0.3) * (1 - smooth(0.9, 1.02, u)) * al;
    for (let x = Math.floor(cx - r); x <= Math.ceil(cx + r); x++) {
      const c = (x + 0.5 - cx) / r; if (Math.abs(c) > 1) continue;
      const v = -c * 0.55 + 0.15 + tileNoise((Math.acos(c) + rot) * 6 / TAU, y * 0.2, 6, 0, seed) * 0.6;
      let col = v > 0.6 ? SKY[6] : v > 0.28 ? SKY[5] : v > -0.05 ? SKY[4] : v > -0.4 ? SKY[3] : SKY[2];
      if (u < 0.25) col = mix(col, DIRT[v > 0.3 ? 3 : v > -0.2 ? 2 : 1], 0.7 * (1 - u / 0.25));
      p.blend(x, y, col, (0.2 + 0.4 * Math.sqrt(1 - c * c)) * fade);
    }
  }
}
function bands(p, g, t, seed, back, al) {   /* streaks of wind wrapped round it, bright at the head */
  for (let j = 0; j < 64; j++) {
    const R = rng(seed, j), u = (j + R.range(0.1, 0.9)) / 64, K = R.int(2, 4), span = R.range(0.8, 2.2), lvl = R.next(); if (u > 0.97) continue;
    const cx = g.ax(u), r = g.rad(u) * R.range(1, 1.12), y0 = -u * g.H, head = R.range(0, TAU) + TAU * K * t / TURN;
    for (let s = 0; s <= span; s += 0.7 / Math.max(2, r)) {
      const th = head - s, sn = Math.sin(th); if (sn > 0 === back) continue;
      const k = s / span, x = cx + r * Math.cos(th), y = y0 + r * SY * sn, lit = Math.cos(th) < 0.2;
      let i = lvl < 0.18 ? 2 : k < 0.15 && lvl > 0.55 ? 7 : k < 0.45 ? (lit ? 6 : 5) : lit ? 5 : 4; if (back) i = Math.max(1, i - 2);
      p.dot(x, y, SKY[i], (k < 0.5 ? 1 : 2 * (1 - k)) * al); if (lvl > 0.7 && k < 0.4) p.dot(x, y + 1, SKY[Math.max(1, i - 1)], al);
    }
    if (!back && lvl > 0.6 && Math.sin(head) > 0) p.glow(cx + r * Math.cos(head), y0 + r * SY * Math.sin(head), 6, SKY[6], 0.3 * al);
  }
}
function crown(p, g, t, seed, back, flash, al) {   /* the churning lid of cloud on top, lit from inside when it strikes */
  const cx = g.ax(1), r = g.rad(1), L = c => mix(c, WHITE, flash * 0.6), y0 = -g.H - 4;
  if (back) { p.ellipse(cx, y0 + 1, r * 0.85, 9, SKY[1], 0.7 * al); p.ellipse(cx - 5, y0 - 4, r * 0.6, 5, L(SKY[3]), 0.5 * al); }
  for (let j = 0; j < 18; j++) {
    const R = rng(seed, j), rr = r * R.range(0.4, 1.15), K = R.int(1, 2), span = R.range(1.4, 2.8), head = R.range(0, TAU) + TAU * K * t / TURN, th0 = R.range(5, 9), lift = R.range(-6, 4) - (1 - rr / (r * 1.15)) * 8;
    for (let s = 0; s <= span; s += 0.7 / Math.max(3, rr)) {
      const th = head - s, sn = Math.sin(th); if (sn > 0 === back) continue;
      const k = s / span, x = cx + rr * Math.cos(th), y = y0 + lift + rr * SY * sn, T = Math.max(1, Math.round(th0 * Math.sin(Math.PI * Math.pow(1 - k, 0.7)))), d = back ? 1 : 0, lit = Math.cos(th) < 0.3;
      for (let i = 0; i < T; i++) p.blend(x, y - T / 2 + i, i === 0 ? L(SKY[(lit ? 6 : 5) - d]) : i === T - 1 && T > 2 ? SKY[1] : L(SKY[(i < T / 2 ? 4 : 3) - d]), (0.55 + 0.35 * (1 - k)) * (back ? 0.75 : 1) * al);
    }
  }
}
function debris(p, g, t, seed, back, al) {   /* leaves, twigs and stones skid in, spiral up, and are flung off the top */
  cycle(t, 4, 44, seed, q => q.range(1.2, 1.8), (age, life, R) => {
    const k = age / life, sk = R.range(0.15, 0.3), q = clamp((k - sk) / (1 - sk)), u = lerp(0.03, 0.98, Math.pow(q, 0.85)), th = R.range(0, TAU) + R.range(2, 3.2) * TAU * k, sn = Math.sin(th);
    if (sn > 0 === back) return;
    const fling = smooth(0.78, 1, q), inward = 1 - smooth(0, sk, k), rr = lerp(g.rad(u) * (1.12 + fling * 0.9) + R.range(3, 12), R.range(44, 80), inward) * Math.min(1, g.k + 0.2), x = g.ax(u) + rr * Math.cos(th), y = Math.min(-1, -u * g.H + rr * SY * sn - fling * 12);
    const a = Math.min(1, k * 8) * (1 - smooth(0.85, 1, k)) * al, kind = R.next(), spin = R.range(-14, 14) * age, dk = back ? 1 : 0;
    if (kind < 0.6) { const o = R.next() < 0.5 ? 0 : 4; drawLeaf(p, x, y, R.range(8, 13), R.range(2.4, 3.6), spin, age * R.range(5, 10), [LEAVES[o], LEAVES[o + 1], LEAVES[o + 2 - dk], LEAVES[o + 3 - dk]], a); }
    else if (kind < 0.8) { const c = Math.cos(spin) * 4, s = Math.sin(spin) * 4; p.line(x - c, y - s, x + c, y + s, LEAVES[back ? 0 : 1], a); p.dot(x + c, y + s, LEAVES[2], a); }
    else drawRock(p, x, y, R.range(2.4, 4.4), spin, stoneShape(R, 5), SKY, a);
  });
}
function skirt(p, g, t, seed, back, al) {   /* dust boiling round its foot */
  cycle(t, 4, 56, seed, q => q.range(0.7, 1.3), (age, life, R) => {
    const k = age / life, th = R.range(0, TAU) + R.range(5, 9) * age, sn = Math.sin(th); if (sn > 0 === back) return;
    const rr = 6 + k * R.range(22, 50), x = g.ax(0) + rr * Math.cos(th), y = -2 - k * R.range(6, 24) + rr * 0.3 * sn, s = R.range(5, 10) * (0.6 + 0.8 * k), a = Math.min(1, k * 6) * (1 - k) * 0.65 * al;
    p.disc(x, y + s * 0.2, s, DIRT[back ? 1 : 2], a); p.disc(x - s * 0.2, y - s * 0.3, s * 0.55, DIRT[back ? 2 : 3], a * 0.8);
  });
}
export const TORNADO_FX = {
  meta: { name: 'Tornado', size: [300, 360], origin: [150, 236], duration: 60, loop: true, fps: 30, options: { aim: null, seed: 4 } },
  create(o) {
    const R = new Rng(o.seed), S = o.seed || 4, ps = new Particles({ rng: R, sparks: [WHITE, VOLTS[2], VOLTS[1]] });
    let t = 0, n = 0, zapT = -1, zaps = [];
    const m = () => o.aim || {}, out = () => clamp((m().left ?? 3) / 0.5);
    return {
      update(dt) {
        t += dt; ps.update(dt);
        if ((m().n || 0) > n) { n = m().n; zapT = t; zaps = m().zap || []; }
      },
      drawBack(p) {
        if (m().part === 'sky') return;
        /* on the floor: how far it reaches: gusts sweeping round and in, the edge a turning ring of dust and light */
        const r = (m().R || 110) * ease.outBack(clamp(t / 0.3)), a = out(), hot = clamp(1 - (t - zapT) / 0.2) * (zapT >= 0 ? 1 : 0);
        wideDisc(p, 0, 0, r, SKY[1], 0.2 * a); p.glow(0, 0, r * 0.8, SKY[4], (0.12 + 0.2 * hot) * a);
        for (let j = 0; j < 46; j++) {   /* gusts: each winds in from the edge toward the foot */
          const q = rng(S, 70, j), per = q.range(0.5, 0.9), u = (t / per + q.next()) % 1, len = q.range(0.5, 1.1), a0 = q.range(0, TAU) + u * 3.4, fade = Math.sin(Math.PI * u) * a, c = q.next() < 0.35 ? DIRT[4] : q.next() < 0.5 ? SKY[6] : SKY[5];
          for (let s = 0; s < 1; s += 0.04) { const uu = u - s * 0.22, d = r * (1 - 0.78 * Math.max(0, uu)), g = a0 - s * len; p.dot(Math.cos(g) * d, Math.sin(g) * d, c, fade * (1 - s)); if (j % 3 === 0) p.dot(Math.cos(g) * d, Math.sin(g) * d + 1, c, fade * (1 - s) * 0.7); }
        }
        /* the edge: five thick blades of wind chasing each other round it (Dec 20: it was a thin line) */
        const cx = p.toX(0, 0), cy = p.toY(0, 0), TH = 8 * a;
        if (TH > 0.6 && r > 10) eachBand(p, 0, 0, r - TH, r, (x, y, d) => { const g = Math.atan2(y + 0.5 - cy, x + 0.5 - cx), u = (((t * 7 - g) / TAU * 5) % 1 + 1) % 1, w = TH * Math.sin(Math.PI * Math.pow(1 - u, 0.6)) * (u < 0.94 ? 1 : 0), q = (r - d) / Math.max(0.1, w); if (q < 1) p.blendPx(x, y, hot > 0.5 || q < 0.22 ? WHITE : q < 0.5 ? VOLTS[2] : q < 0.8 ? VOLTS[1] : VOLTS[0], 1); });
        softRing(p, 0, 0, r, 8, SKY[5], (0.25 + 0.4 * hot) * a);
      },
      draw(p) {
        if (m().part !== 'sky') return;
        const inn = clamp(t / 0.35), a = out(), H = HIGH * ease.outBack(inn) * (0.75 + 0.25 * a), g = geo(t, Math.max(8, H), (0.25 + 0.75 * ease.outBack(clamp((t - 0.05) / 0.4))) * (0.5 + 0.5 * a)), hot = zapT >= 0 ? clamp(1 - (t - zapT) / 0.16) : 0;
        skirt(p, g, t, S * 5 + 1, true, a); crown(p, g, t, S * 7 + 2, true, hot, a); bands(p, g, t, S * 3 + 5, true, a); debris(p, g, t, S * 11 + 3, true, a);
        funnel(p, g, t, S, a * 0.9);
        bands(p, g, t, S * 3 + 5, false, a); crown(p, g, t, S * 7 + 2, false, hot, a); skirt(p, g, t, S * 5 + 1, false, a); debris(p, g, t, S * 11 + 3, false, a);
        p.glowLine(g.ax(0.1), -H * 0.1, g.ax(1), -H * 0.9, 30, SKY[5], (0.08 + 0.25 * hot) * a);
        if (hot > 0 && zaps.length) {   /* it strikes: lightning lashes out of the funnel at everyone in it */
          const f = Math.floor(t * 30);
          zaps.slice(0, 8).forEach(([x, y], i) => { const r = rng(S, 40 + i, f >> 1), u = 0.45 + 0.1 * (i % 3), sx = g.ax(u) + Math.sign(x || 1) * g.rad(u) * 0.6, sy = -H * u, path = bolt(r, sx, sy, x, y, { jag: 0.2, depth: 5 }); drawBolt(p, path, VOLTS, 1 + 2.4 * hot, 1); });
        }
        if (Math.floor(t * 7) % 5 === 0) { const r = rng(S, 99, Math.floor(t * 15)), q = g.rad(1) * 0.8; drawBolt(p, bolt(r, g.ax(1) - q, -H - 8, g.ax(1) + q, -H + 2, { jag: 0.3, depth: 4 }), VOLTS, 1, 0.8 * a); }   /* its crown flickers */
        ps.draw(p, 'front');
      },
    };
  },
};
