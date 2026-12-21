/* The Earthcaller (Dec 19 notes: the attack's "concept right now is extremely good, but it needs new effects and partcles"; the
   ultimate "also needs new effects and particles and needs to be on the whole map since its global"), after the library's Quake
   (the rift: lit lip, dark walls, light deep inside; rocks, dust) and Earth spike (its faceted stone spikes):
   - FISSURE: the road tears open along the crack's own points, backward from the first enemy; stone teeth ram up on both its
     lips, rocks and dust burst out; it closes again. again: the aftershock: hotter, more teeth.
   - STONE_HIT: on each enemy hit: the ground bursts under it: spikes, chips, a puff of dust.
   - UPHEAVAL: Tectonic shift: the ground heaves from under him to every edge of the map: a wave of stone slabs rising and
     sinking again, rifts torn out to the far corners, dust rolling behind the front.
   Both big ones are played in two parts: 'back' on the floor under the figures, 'front' over them.
   Disney's rules: the stones tremble and light gathers before it goes (anticipation); spikes shoot past their height, settle and
   sink (squash and stretch); rocks bounce and roll, dust hangs, the glow cools last (follow-through); it opens in a blink and
   closes slowly: heavy (timing); every rock flies on an arc. */
import { Particles, Lights, P, PF, Rng, rand, hex, mix, clamp, ease, smooth, sparkle, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { stoneShape, drawRock, drawSpike, spikeLook } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { EARTH } from './pillar.js';
import { softRing, eachBand } from './wide.js';
import { dirOf } from './shots.js';

const GLOW = ['#4a1a0c', '#a8401a', '#ff8a2a', '#ffd27a', '#fff4d0'].map(hex), DUST = [mix(EARTH[6], hex('#9a9690'), 0.3), mix(EARTH[5], hex('#7a7670'), 0.3)];
const SPARKS = [WHITE, GLOW[3], GLOW[2]];

/* a list of points as steps with their way and how far along they are */
function walk(pts) {
  let d = 0;
  return pts.map(([x, y], i) => {
    const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(pts.length - 1, i + 1)];
    if (i) d += Math.hypot(x - ax, y - ay);
    return { x, y, d, ang: Math.atan2(by - ay, bx - ax) };
  });
}
/* the open rift (the library's Quake): dark walls, light deep in it, a lit lip on its upper side. L: how far it has torn open;
   gap(d): how wide; hot: 0..1 */
function rift(p, path, L, gap, hot, fade) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1], b = path[i]; if (a.d > L) break;
    const nx = -Math.sin(b.ang), ny = Math.cos(b.ang), lip = ny < 0 ? 1 : -1, len = b.d - a.d;
    for (let s = 0; s < len && a.d + s <= L; s += 0.7) {
      const u = s / len, x = a.x + (b.x - a.x) * u, y = a.y + (b.y - a.y) * u, d = a.d + s, w = gap(d);
      if (w < 0.8) { p.dot(x, y, EARTH[0], fade); continue; }
      const h = hot * (0.75 + 0.5 * rand(Math.floor(d / 4), 9));
      for (let c = -w / 2; c <= w / 2; c += 0.7) { const m = 1 - Math.abs(c) / (w / 2); p.dot(x + nx * c, y + ny * c, m > 0.9 && h > 0.8 ? GLOW[4] : m > 0.8 && h > 0.55 ? GLOW[3] : m > 0.66 && h > 0.25 ? GLOW[2] : m > 0.45 && h > 0.06 ? GLOW[h > 0.4 ? 1 : 0] : m > 0.2 ? EARTH[0] : EARTH[1], fade); }
      for (let e = 0; e < Math.min(2, w / 3); e += 0.7) {
        p.dot(x + nx * lip * (w / 2 + 0.5 + e), y + ny * lip * (w / 2 + 0.5 + e), e < 0.7 ? EARTH[7] : EARTH[6], fade);
        p.dot(x - nx * lip * (w / 2 + 0.5 + e), y - ny * lip * (w / 2 + 0.5 + e), e < 0.7 ? EARTH[1] : EARTH[3], fade);
      }
    }
    if (i % 3 === 0 && hot > 0.03) p.glow(b.x, b.y, 14, GLOW[2], 0.45 * hot);
  }
}
/* rocks thrown up, bouncing, rolling to rest */
class Rocks {
  constructor(R, ps) { this.R = R; this.ps = ps; this.list = []; }
  add(x, y, go, up, s, delay = 0, life = 1) { const R = this.R, a = R.range(0, TAU); this.list.push({ x, y, h: 1, vx: Math.cos(a) * go, vy: Math.sin(a) * go * 0.7, vh: up, a: R.range(0, TAU), va: R.range(-14, 14), s, pts: stoneShape(R), delay, life }); }
  update(dt) {
    for (const k of this.list) {
      if ((k.delay -= dt) > 0) continue;
      k.life -= dt; if (k.rest) continue;
      k.x += k.vx * dt; k.y += k.vy * dt; k.vh -= 760 * dt; k.h += k.vh * dt; k.a += k.va * dt;
      if (k.h <= 0) { k.h = 0; if (k.vh < -90) { k.vh *= -0.32; k.vx *= 0.5; k.vy *= 0.5; k.va *= 0.6; this.ps.spawn(P.DUST, k.x, k.y, this.R.range(-20, 20), -4, 0.35, DUST[1], 2); } else k.rest = true; }
    }
  }
  draw(p) {
    for (const k of this.list) {
      if (k.delay > 0 || k.life <= 0) continue;
      if (k.h > 1) p.ellipse(k.x, k.y, k.s, k.s * 0.4, EARTH[0], 0.4);
      drawRock(p, k.x, k.y - k.h - k.s, k.s, k.a, k.pts, EARTH, Math.min(1, k.life / 0.25));
    }
  }
}
/* a spike's height over its life: rams up past its height, stands, sinks back */
const rise = (age, stand, sink) => (age < 0 ? 0 : ease.outBack(clamp(age / 0.09), 2.6) * (1 - ease.inQuad(clamp((age - stand) / sink))));
const spike = (p, s, age, h, shine) => { if (h > 2) drawSpike(p, s.x, s.y, h, s.w, s.lean * h / s.h, s.look, EARTH, { white: age < 0.035, glint: age < shine ? age / shine : -1 }); };

/* the frame round a crack's points (effect px): [w, h, ox, oy] */
export function crackBox(pts) {
  const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
  const x0 = Math.floor(Math.min(...xs) - 50), y0 = Math.floor(Math.min(...ys) - 100), x1 = Math.ceil(Math.max(...xs) + 50), y1 = Math.ceil(Math.max(...ys) + 40);
  return [x1 - x0, y1 - y0, -x0, -y0];
}
const TEAR = 0.11;
export const FISSURE = {
  meta: { name: 'Fissure', size: [300, 300], origin: [150, 150], duration: 1.15, loop: false, fps: 30, options: { pts: [[0, 0], [-60, 4], [-120, 0]], part: 'all', again: false, crit: false, seed: 1 } },
  create(o) {
    const back = o.part !== 'front', front = o.part !== 'back', R = new Rng(o.seed), path = walk(o.pts), L = path[path.length - 1].d || 1, Z = o.crit ? CRIT_BIG : 1, hotK = o.again || o.crit ? 1.4 : 1;
    const ps = new Particles({ rng: R, sparks: SPARKS }), rocks = new Rocks(R, ps), lights = new Lights(), open = tt => ease.outQuad(clamp(tt / TEAR)) * L;
    const at = d => { let i = 1; while (i < path.length - 1 && path[i].d < d) i++; const a = path[i - 1], b = path[i], u = clamp((d - a.d) / (b.d - a.d || 1)); return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, ang: b.ang }; };
    const n = Math.max(5, Math.round(L / (o.again ? 10 : 13)));
    const teeth = Array.from({ length: n }, (_, i) => {
      const d = (i + R.range(0.2, 0.8)) / n * L, q = at(d), s = i % 2 ? 1 : -1, off = R.range(7, 12) * Z;
      return { x: q.x - Math.sin(q.ang) * s * off, y: q.y + Math.cos(q.ang) * s * off, t0: TEAR * d / L * 0.9 + R.range(0, 0.02), h: R.range(16, 30) * Z * (1 - 0.35 * d / L), w: R.range(8, 12) * Math.sqrt(Z), lean: -Math.sin(q.ang) * s * R.range(4, 9) + R.range(-3, 3), look: spikeLook(R), stand: R.range(0.22, 0.34) };
    }).sort((a, b) => a.y - b.y);
    let t = 0, next = 0;
    const gap = d => (1 - smooth(0.6, 1.05, t)) * (8 + 8 * Math.sin(Math.PI * clamp(d / L * 0.8 + 0.12))) * Z * clamp((open(t) - d) / 12 + 0.3);
    if (front) {
      lights.add(path[0].x, path[0].y, 40 * Z, GLOW[3], 0.8, 0.2);
      for (let i = 0; i < n * 1.4 * Z; i++) { const d = R.range(0, L), q = at(d); rocks.add(q.x, q.y, R.range(15, 55), R.range(120, 250) * Math.sqrt(Z), R.range(1.8, 4) * Math.sqrt(Z), TEAR * d / L, R.range(0.6, 0.95)); }
    }
    return {
      update(dt) {
        t += dt;
        if (front) {
          const head = open(t);
          while (next < head - 0.1) {   /* dust and grit burst out as it tears */
            const q = at(next); next += 7;
            ps.spawn(P.SMOKE, q.x, q.y - 2, R.range(-26, 26), -R.range(18, 60), R.range(0.45, 0.8), R.pick(DUST), R.range(4, 7.5) * Math.sqrt(Z), R.range(0, 0.05), PF.BIG);
            for (let i = 0; i < 3; i++) ps.spawn(P.GRIT, q.x, q.y, R.range(-60, 60), -R.range(70, 190), R.range(0.35, 0.6), R.pick([EARTH[6], EARTH[5], EARTH[4]]), R.chance(0.4) ? 2 : 1);
            for (let i = 0; i < 2 * hotK; i++) ps.spawn(P.SPARK, q.x, q.y, R.range(-60, 60), -R.range(60, 210), R.range(0.2, 0.45), WHITE);
          }
          rocks.update(dt);
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (!back) return;
        const f = 1 - smooth(0.9, 1.12, t);
        for (const q of path) if (q.d < open(t)) p.disc(q.x, q.y, 13 * Z, EARTH[1], 0.12 * f);
        rift(p, path, open(t), gap, hotK * 1.25 * (1 - smooth(0.45, 1, t)), f);
      },
      draw(p) {
        if (!front) return;
        ps.draw(p, 'back');
        for (const s of teeth) spike(p, s, t - s.t0, s.h * rise(t - s.t0, s.stand, 0.35), 0.3);
        rocks.draw(p); ps.draw(p, 'front');
        if (t < 0.09) sparkle(p, path[0].x, path[0].y, 20 * Z * (1 - t / 0.1), WHITE, GLOW[3], 1);
        lights.draw(p);
      },
    };
  },
};

export const STONE_HIT = {   /* its origin: the enemy's feet */
  meta: { name: 'Stone bursts', size: [190, 210], origin: [95, 165], duration: 0.95, loop: false, fps: 30, options: { dir: [0, -1], wait: 0, crit: false, big: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), Z = (o.crit ? CRIT_BIG : 1) * (o.big ? 1.25 : 1), ps = new Particles({ rng: R, sparks: SPARKS }), rocks = new Rocks(R, ps), lights = new Lights(), n = o.crit ? 5 : 3, d = dirOf(o);
    const spikes = Array.from({ length: n }, (_, i) => { const s = i / (n - 1) * 2 - 1; return { x: s * 15 * Z, y: 3 - Math.abs(s) * 5, h: (34 - 13 * Math.abs(s)) * Z * R.range(0.9, 1.1), w: 12 * Math.sqrt(Z), lean: s * 13 * Z, t0: Math.abs(s) * 0.03, look: spikeLook(R) }; }).sort((a, b) => a.y - b.y);
    let t = -(o.wait || 0), hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit && t >= 0) {
          hit = true; lights.add(0, -10, 44 * Z, GLOW[2], 0.8, 0.25); lights.add(0, -10, 18 * Z, WHITE, 0.8, 0.08);
          for (let i = 0; i < 6 * Z; i++) rocks.add(R.range(-8, 8), R.range(-4, 4), R.range(25, 80) * Math.sqrt(Z), R.range(130, 270), R.range(1.8, 4) * Math.sqrt(Z), 0, R.range(0.5, 0.85));
          for (let i = 0; i < 16 * Z; i++) { const a = d + R.range(-1.3, 1.3), v = R.range(40, 150); ps.spawn(P.GRIT, 0, -8, Math.cos(a) * v, Math.sin(a) * v - 90, R.range(0.35, 0.6), R.pick([EARTH[7], EARTH[6], EARTH[4]]), R.chance(0.4) ? 2 : 1); }
          for (let i = 0; i < 8 * Z; i++) { const a = R.range(-2.7, -0.4), v = R.range(70, 200); ps.spawn(P.SPARK, 0, -4, Math.cos(a) * v, Math.sin(a) * v, R.range(0.2, 0.4), WHITE); }
          for (let i = 0; i < 5; i++) ps.spawn(P.SMOKE, R.range(-12, 12), R.range(-5, 2), R.range(-30, 30), -R.range(10, 34), R.range(0.4, 0.7), R.pick(DUST), R.range(3, 6) * Math.sqrt(Z), 0, PF.BIG);
        }
        ps.update(dt); lights.update(dt); if (t >= 0) rocks.update(dt);
      },
      drawBack(p) {
        if (t < 0) return;
        p.ellipse(0, 1, 22 * Z, 8 * Z, EARTH[0], 0.6 * clamp((0.8 - t) / 0.3)); p.ellipse(0, 1, 14 * Z, 4 * Z, GLOW[t < 0.25 ? 2 : 1], 0.7 * clamp((0.5 - t) / 0.3)); ps.draw(p, 'back');
      },
      draw(p) {
        if (t < 0) return;
        for (const s of spikes) spike(p, s, t - s.t0, s.h * rise(t - s.t0, 0.2, 0.3), 0.3);
        rocks.draw(p); ps.draw(p, 'front');
        if (t < 0.12 * Z) sparkle(p, 0, -14, (o.crit ? 26 : 15) * (1 - t / (0.12 * Z)) + 3, WHITE, GLOW[3], 1);
        lights.draw(p);
      },
    };
  },
};

/* the wave: after HEAVE.wait it crosses the map at HEAVE.speed world px a (game) second; game.js times the enemies' hits with it */
export const HEAVE = { wait: 0.12, speed: 1300 };
export const UPHEAVAL = {
  meta: { name: 'Upheaval', size: [400, 300], origin: [200, 150], duration: 1.9, loop: false, fps: 30, options: { R: 900, speed: 2600, wait: 0.12, part: 'all', crit: false, seed: 1, box: null } },
  create(o) {
    const back = o.part !== 'front', front = o.part !== 'back', R = new Rng(o.seed), Z = o.crit ? CRIT_BIG : 1, SP = o.speed, W = o.wait, b = o.box || [400, 300, 200, 150], far = o.R || 900;
    const X0 = -b[2], Y0 = -b[3], X1 = b[0] - b[2], Y1 = b[1] - b[3], inside = (x, y) => x > X0 - 8 && x < X1 + 8 && y > Y0 - 8 && y < Y1 + 60;
    const ps = new Particles({ rng: R, sparks: SPARKS }), rocks = new Rocks(R, ps), lights = new Lights();
    /* rifts torn out to the edges, each with a branch or two */
    const rifts = [], grow = (x, y, a0, d0, len, w) => {
      const pts = [[x, y]]; let a = a0, d = 0;
      while (d < len && inside(x, y)) { const s = R.range(6, 11); a += R.range(-0.75, 0.75) + (a0 - a) * 0.6; x += Math.cos(a) * s; y += Math.sin(a) * s; d += s; pts.push([x, y]); }
      if (pts.length > 2) rifts.push({ path: walk(pts), d0, w });
      return pts;
    };
    const n = 9, turn = R.range(0, TAU);
    for (let i = 0; i < n; i++) {
      const a = turn + i / n * TAU + R.range(-0.15, 0.15), pts = grow(Math.cos(a) * 10, Math.sin(a) * 10, a, 10, far, 1);
      for (const q of [0.3, 0.6]) if (pts.length > 14) { const [x, y] = pts[Math.floor(pts.length * q)]; grow(x, y, a + R.sign() * R.range(0.5, 0.9), Math.hypot(x, y), R.range(50, 130), 0.6); }
    }
    /* stone slabs the wave heaves up, all over the map */
    const slabs = [];
    for (let i = 0, N = Math.min(230, Math.round((X1 - X0) * (Y1 - Y0) / 2300 * Z)); i < N; i++) {
      const x = R.range(X0 + 6, X1 - 6), y = R.range(Y0 + 14, Y1 - 2), d = Math.hypot(x, y), a = Math.atan2(y, x), big = R.chance(0.3); if (d < 24) continue;
      slabs.push({ x, y, t0: W + d / SP, big, h: (big ? R.range(22, 34) : R.range(9, 18)) * Z, w: big ? R.range(10, 14) : R.range(6, 9), lean: Math.cos(a) * R.range(4, 11), look: spikeLook(R), stand: R.range(0.28, 0.6), sink: R.range(0.3, 0.45), burst: false });
    }
    slabs.sort((p, q) => p.y - q.y);
    let t = 0, went = false;
    return {
      update(dt) {
        t += dt; const r = (t - W) * SP;
        if (front) {
          if (t < W) for (let i = 0; i < 2; i++) { const a = R.range(0, TAU), d = R.range(16, 46); ps.spawn(P.GRIT, Math.cos(a) * d, Math.sin(a) * d, 0, -R.range(50, 110), 0.3, R.pick([EARTH[6], EARTH[5]]), 2); }   /* the stones tremble round him */
          if (!went && t >= W) {
            went = true; lights.add(0, -6, 130 * Z, GLOW[2], 1, 0.5); lights.add(0, -6, 22 * Z, WHITE, 1, 0.1);   /* Dec 21: smaller, it read as a white blob */
            for (let i = 0; i < 16; i++) rocks.add(R.range(-14, 14), R.range(-10, 10), R.range(40, 130), R.range(170, 330), R.range(3, 6), 0, R.range(0.8, 1.2));
            for (let i = 0; i < 40; i++) { const a = R.range(-2.9, -0.2), v = R.range(120, 340); ps.spawn(P.SPARK, 0, -4, Math.cos(a) * v, Math.sin(a) * v, R.range(0.2, 0.5), WHITE); }
          }
          for (const s of slabs) if (!s.burst && t >= s.t0) {
            s.burst = true;
            if (s.big) { rocks.add(s.x, s.y, R.range(20, 60), R.range(120, 260), R.range(2, 4.4), 0, R.range(0.6, 1)); ps.spawn(P.SMOKE, s.x, s.y - 4, R.range(-20, 20), -R.range(16, 50), R.range(0.6, 1), R.pick(DUST), R.range(6, 10), 0, PF.BIG); }
            for (let i = 0; i < 2; i++) ps.spawn(P.GRIT, s.x, s.y, R.range(-50, 50), -R.range(60, 170), R.range(0.3, 0.6), R.pick([EARTH[7], EARTH[5], EARTH[4]]), R.chance(0.4) ? 2 : 1);
            if (o.crit) ps.spawn(P.SPARK, s.x, s.y, R.range(-50, 50), -R.range(80, 200), R.range(0.25, 0.45), WHITE);
          }
          if (r > 0 && r < far) for (let i = 0; i < 9; i++) { const a = R.range(0, TAU), x = Math.cos(a) * r, y = Math.sin(a) * r; if (inside(x, y)) ps.spawn(P.DUST, x, y, Math.cos(a) * 70, Math.sin(a) * 60 - 10, R.range(0.4, 0.8), R.pick(DUST), R.range(4, 8)); }
          rocks.update(dt);
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (!back) return;
        if (t < W) { p.glow(0, 0, 30 + 40 * t / W, GLOW[2], 0.6 * t / W); return; }
        const r = (t - W) * SP, f = 1 - smooth(1.55, 1.88, t), hot = (o.crit ? 1.6 : 1.3) * (1 - smooth(0.7, 1.45, t)), shut = 1 - smooth(0.85, 1.5, t);
        for (const q of rifts) if (r > q.d0) rift(p, q.path, r - q.d0, d => shut * q.w * (2.6 + 8 * Math.max(0, 1 - (d + q.d0) / 460)) * (0.65 + 0.7 * rand(Math.floor(d / 9), 4)) * (q.w < 1 ? clamp(1.1 - d / q.path[q.path.length - 1].d) : 1) * Z * clamp((r - q.d0 - d) / 30 + 0.2), hot * clamp(1.15 - q.d0 / far), f);
        for (const s of slabs) { const age = t - s.t0; if (age > 0 && age < 1) p.ellipse(s.x, s.y, s.w * 0.95, s.w * 0.34, EARTH[0], (1 - smooth(0.4, 1, age)) * 0.6); }
        if (r < far) {   /* the front: the ground itself rolling, lit on its crest, dark behind */
          const cx = p.toX(0, 0), cy = p.toY(0, 0), TH = 34 * Z, jag = Float32Array.from({ length: 127 }, (_, i) => (rand(i, 3) - 0.5) * 12);   /* a thick, broken wave of molten rock (Dec 20) */
          eachBand(p, 0, 0, Math.max(0, r - TH - 6), r + 6, (x, y, d) => { const q = (r + jag[Math.floor((Math.atan2(y - cy, x - cx) + Math.PI) * 20)] - d) / TH; if (q > 0 && q < 1) p.blendPx(x, y, q < 0.1 ? GLOW[4] : q < 0.25 ? GLOW[3] : q < 0.48 ? GLOW[2] : q < 0.68 ? GLOW[1] : EARTH[1], q < 0.68 ? 1 : 0.7 * (1 - q) / 0.32); });
          softRing(p, 0, 0, r, 20, GLOW[2], 0.4);
        }
      },
      draw(p) {
        if (!front) return;
        ps.draw(p, 'back');
        for (const s of slabs) spike(p, s, t - s.t0, s.h * rise(t - s.t0, s.stand, s.sink), 0.25);
        rocks.draw(p); ps.draw(p, 'front');
        if (t > W && t < W + 0.16) { const u = (t - W) / 0.16; p.ellipse(0, 0, 60 * Z * (1 - u * 0.4), 44 * Z * (1 - u), u < 0.4 ? WHITE : GLOW[4]); sparkle(p, 0, -6, 44 * Z * (1 - u) + 4, WHITE, GLOW[3], 1); }
        lights.draw(p);
      },
    };
  },
};
