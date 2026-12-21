/* The Paladin and his forms (Dec 19 notes), from the library's holy and fire effects (fx/holy: Smite, Halo, Sunburst; fx/fire:
   its flame tongues; fx/melee: Thrust's long star; fx/weather: Fog's soft puffs):
   - CONSECRATE, the Paladin's ultimate (drawn every frame): the ground burns with holy fire over exactly its reach: a ring of
     golden flames at its edge, a burning sun scorched into the floor, licks of fire over it; everything flares on each tick.
     HOLY_BURN: a tick on an enemy: golden fire runs up its body; a crit: taller, a pillar of light, a star, sparks.
   - The Heretic's Heresy on each hero is a buff mark (cues.js BUFF_MARK, buff-marks.js).
   - VERDICT, the Inquisitor's debuff (drawn every frame): one golden seal circling the enemy for every stack, so they can be
     counted (aim.n); a new one drops in with a glint; at the most stacks they burn white.
   - PURGE_WAVE, his ultimate: mist rolls out over his reach. PURGE_MIST (drawn every frame while it lasts): a shield of light
     shows over the enemy, cracks and falls apart (its armor is gone), a holy mist closes round it and plates go on flaking off.
     SENTENCE: those it kills: chains of light shoot out of the ground, bind it and pull tight, his spiked flail comes
     down on it, the links fly apart.
   - HOLY_SPEAR, the Crusader's throw: a spear of light wrapped in an aura; SPEAR_FADE where its flight ends.
   - FLAME_SPEAR, his ultimate: the same spear, huge and burning; SPEAR_BLAST where it lands: fire thrown on along its way;
     SPEAR_WAVE: the wave that shoves them, out to exactly the reach round him; SKID: the ground scorched where an enemy is shoved back; WALL_SLAM: it hits the wall.
   Disney's rules: the light gathers, the shield shows before it cracks, the chains pull tight before the flail falls
   (anticipation); spears are long as they leave, the slam is squashed flat on the wall (squash and stretch); embers, links,
   plates and chips fly on and settle (follow-through); the throw is quick, the flail and the great spear heavy (timing);
   seals circle, links and chips fall on arcs (arcs).
   The flame tongues are adapted from Sprite Fusion's open-source fire (https://www.spritefusion.com/pixel-art-vfx/fire),
   MIT License, Copyright (c) 2026 Hugo Duprez. */
import { Particles, Lights, P, PF, B as BIT, Rng, sparkle, clamp, smooth, lerp, ease, noise, noise2, TAU, WHITE, hex, mix } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { noiseFor, flameTongue, flameBlade } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { shape, along, aimOf, dirOf, stretchOf, gather, Wake, SHOT_META, HIT_META, GATHER } from './shots.js';
import { HOLY, plus } from './holy.js';
import { softRing, wideDisc, eachBand } from './wide.js';
import { gust, WINDS } from './gust.js';
import { FloorParticles, FloorBits } from './floor.js';

const C = HOLY.map(hex), OUT = hex('#2a1a24'), ST = ['#1a1a24', '#3a3d4a', '#6a7080', '#a0a8b8', '#dde2ea'].map(hex), DUST = hex('#8a7a64');
/* holy fire, hot first (the library's tongues): white, cream, gold, down to a deep ember, never red like a common fire */
const FIRE = ['#ffffff', '#fffbe0', '#fff0a0', '#ffe070', '#ffc840', '#f0a040', '#d87a30', '#a04a28', '#5a2420'].map(hex);
const N = noiseFor(0), noiseAt = t => (rate, seed, off) => N(t, rate, seed, off);
const SPARKS = [WHITE, C[6], C[5], C[4]];
function ring(p, x0, y0, rx, ry, c, a, keep) {
  const n = Math.max(12, Math.ceil(Math.max(rx, ry) * TAU / 1.1));
  for (let i = 0; i < n; i++) { const g = i / n * TAU; if (!keep || keep(g)) p.dot(x0 + Math.cos(g) * rx, y0 + Math.sin(g) * ry, typeof c === 'function' ? c(g) : c, a); }
}
/* a little holy fire thrown off something: gold embers that rise */
const embers = (ps, R, n, x, y, spread, up) => { for (let i = 0; i < n; i++) ps.spawn(P.STAR, x + R.range(-spread, spread), y + R.range(-3, 3), R.range(-12, 12), -R.range(up * 0.4, up), R.range(0.35, 0.8), R.pick([C[4], C[5], C[6]]), R.chance(0.3) ? 1.6 : 0.8); };

/* ---- Consecration: aim { r (effect px), left (s), next (s to the next tick) } ---- */
export const CONSECRATE = {
  meta: { name: 'Holy burning ground', size: [340, 360], origin: [170, 200], duration: 60, loop: true, fps: 20, options: { aim: null, r: 140, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), m = () => o.aim || {}, ps = new Particles({ rng: R, sparks: SPARKS }), lights = new Lights();
    const RR = m().r || o.r || 140;
    const edge = Array.from({ length: 38 }, (_, i) => ({ a: i / 38 * TAU + R.range(-0.05, 0.05), h: R.range(17, 30), w: R.range(4.4, 6.4), n: i * 7 + 1 }));
    const inner = Array.from({ length: 24 }, (_, i) => { const a = i * 2.4 + R.range(-0.3, 0.3), d = RR * Math.sqrt(R.range(0.1, 0.78)); return { x: Math.cos(a) * d, y: Math.sin(a) * d, h: R.range(15, 32), w: R.range(4, 6.4), n: i * 11 + 400, t0: R.range(0.1, 0.4) }; }).sort((q, s) => q.y - s.y);
    edge.sort((q, s) => Math.sin(q.a) - Math.sin(s.a));
    let t = 0, last = null, surge = 0;
    return {
      update(dt) {
        t += dt;
        const a = m(), left = a.left ?? 5;
        if (a.next !== undefined && last !== null && a.next > last + 0.05) { surge = 1; lights.add(0, 0, RR * 0.9, C[5], 0.4, 0.3); embers(ps, R, 14, 0, 0, RR * 0.6, 70); }   /* a tick: it flares */
        last = a.next ?? null; surge = Math.max(0, surge - dt * 3.5);
        if (left > 0.3 && t > 0.15) { const g = R.range(0, TAU), d = RR * Math.sqrt(R.next()); if (R.chance(0.7)) ps.spawn(P.STAR, Math.cos(g) * d, Math.sin(g) * d, R.range(-5, 5), -R.range(14, 34), R.range(0.6, 1.1), R.pick([C[5], C[6], WHITE]), R.chance(0.25) ? 1.6 : 0.8); }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        const left = m().left ?? 5, grow = ease.outBack(clamp(t / 0.22)), f = clamp(left / 0.5), r = RR * Math.min(1, grow);
        /* the floor lit from within, hotter toward the middle and at the edge; a sun burned into it, its rays long and short */
        wideDisc(p, 0, 0, r, FIRE[6], (0.26 + 0.14 * surge) * f); wideDisc(p, 0, 0, r * 0.62, FIRE[4], (0.12 + 0.12 * surge) * f);
        const turn = t * 0.12, r0 = 0.2;
        p.shade(-r, -r, r, r, (x, y, out) => {
          const d = Math.hypot(x, y) / r; if (d > 1) return;
          if (d > 0.965) { out.a = f; return C[6]; }
          if (d > 0.925) { out.a = f; return FIRE[5]; }
          const g = (Math.atan2(y, x) - turn) / TAU * 12, k = Math.round(g), long = !(k & 1), top = long ? 0.72 : 0.48, w = (long ? 0.075 : 0.05) * (1 - d / top), off = Math.abs(g - k) / 12 * TAU * d;
          if (d < top && d > r0 && off < w) { out.a = f; return off > w - 0.016 ? FIRE[6] : d < 0.36 || surge > 0.5 ? C[6] : FIRE[4]; }
        });
        ring(p, 0, 0, r * 0.18, r * 0.18, C[5], 0.9 * f); ring(p, 0, 0, r * 0.16, r * 0.16, C[3], 0.8 * f);
        p.glow(0, 0, r * 0.9, C[4], (0.16 + 0.2 * surge) * f); softRing(p, 0, 0, r, 12, C[4], (0.35 + 0.25 * surge) * f);
        ps.draw(p, 'back');
      },
      draw(p) {
        const left = m().left ?? 5, f = clamp(left / 0.5), n = noiseAt(t);
        const tongue = (x, y, h, w, seed, born) => { const k = ease.outBack(clamp((t - born) / 0.2)) * f; if (k > 0.05) flameTongue(p, x, y, h * k * (0.85 + 0.2 * n(5, seed, 0) + 0.45 * surge), w * (0.6 + 0.4 * k), n(2, seed + 3, 0) * 3, n, seed, FIRE, undefined, 0.6, 1.4); };
        for (const e of edge) tongue(Math.cos(e.a) * RR, Math.sin(e.a) * RR + 2, e.h, e.w, e.n, 0.08 + (e.n % 5) * 0.02);   /* the fire round its edge */
        for (const e of inner) tongue(e.x, e.y, e.h, e.w, e.n, e.t0);
        if (t < 0.2) p.glow(0, 0, RR * t * 5, WHITE, 0.6 * (1 - t / 0.2));
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
/* a tick of it on an enemy: golden fire runs up the body (o.h effect px) */
export const HOLY_BURN = {
  meta: { name: 'Holy fire', size: [200, 260], origin: [100, 225], duration: 0.95, loop: false, fps: 30, options: { h: 60, seed: 1, crit: false } },
  create(o) {
    const R = new Rng(o.seed), H = o.h || 60, crit = !!o.crit, W = Math.max(8, H * 0.2), ps = new Particles({ rng: R, sparks: SPARKS }), lights = new Lights(), D = crit ? 0.75 : 0.5;
    const tongues = Array.from({ length: crit ? 9 : 5 }, (_, i) => ({ x: lerp(-W, W, (i + 0.5) / (crit ? 9 : 5)) + R.range(-2, 2), y: -R.range(0, H * 0.3), h: H * R.range(0.34, 0.55) * (crit ? 1.5 : 1), w: R.range(6, 8.5) * (crit ? 1.3 : 1), t0: R.range(0, 0.1), n: i * 13 + (o.seed || 1) }));
    lights.add(0, -H * 0.4, Math.min(90, H * (crit ? 0.9 : 0.6)), C[4], crit ? 0.5 : 0.35, D);
    embers(ps, R, crit ? 22 : 8, 0, -H * 0.3, W, crit ? 130 : 80);
    if (crit) for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + R.range(-1.4, 1.4), v = R.range(110, 230); ps.spawn(P.SPARK, 0, -H * 0.5, Math.cos(a) * v, Math.sin(a) * v, R.range(0.2, 0.4), WHITE); }
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); lights.update(dt); },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p) {
        const n = noiseAt(t);
        if (crit && t < 0.4) { const k = 1 - t / 0.4; p.beam(0, -H * 1.5, 0, 0, 2 + 7 * k, (u, v) => (v < 0.45 ? WHITE : v < 0.8 ? C[6] : C[5]), u => Math.min(1, u * 1.6) * k); p.glowLine(0, -H * 1.3, 0, 0, 14, C[4], 0.35 * k); }   /* a crit: a pillar of light in it */
        for (const g of tongues) { const u = (t - g.t0) / (D - 0.1); if (u <= 0 || u >= 1) continue; const k = Math.max(0, Math.sin(Math.min(1, u * 1.15) * Math.PI)) ** 0.6; flameTongue(p, g.x, g.y - u * H * 0.35, g.h * k, g.w * (1 - u * 0.5), n(3, g.n, 0) * 4, n, g.n, FIRE, undefined, 0.6, 1.5); }
        if (crit && t < 0.24) sparkle(p, 0, -H * 0.5, 20 * (1 - t / 0.24) + 4, WHITE, C[6], 1);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* ---- Verdict: aim { h, n (stacks), max } ---- */
function seal(p, x, y, s, c, edge, a) {   /* a diamond of gold with a dark rim, s its half height */
  for (let j = -s - 1; j <= s + 1; j++) for (let i = -s - 1; i <= s + 1; i++) { const d = Math.abs(i) * 1.5 + Math.abs(j); if (d <= s + 1.6) p.dot(x + i, y + j, d > s + 0.2 ? edge : i + j < 0 ? c[0] : c[1], a); }
}
export const VERDICT = {
  meta: { name: 'Verdict seals', size: [150, 190], origin: [75, 160], duration: 60, loop: true, fps: 30, options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: SPARKS }), born = [];
    let t = 0;
    return {
      update(dt) {
        t += dt; const a = o.aim || {}, n = a.n || 0;
        while (born.length < n) born.push(t);
        born.length = n;
        if (n >= (a.max || 10) && R.chance(dt * 12)) embers(ps, R, 1, R.range(-1, 1) * (a.h || 60) * 0.3, -(a.h || 60) * 0.5, 4, 40);
        ps.update(dt);
      },
      draw(p) {
        const a = o.aim || {}, H = a.h || 60, n = born.length, full = n >= (a.max || 10), rx = clamp(H * 0.42, 24, 50), ry = rx * 0.38, y0 = -H * 0.52;
        if (!n) return;
        for (let w = -1; w <= 2; w++) ring(p, 0, y0 + w, rx, ry, w < 0 ? C[6] : w < 2 ? C[4] : C[2], 1, g => Math.sin(g) > 0.06 * Math.abs(w));   /* the ring they run on, its near side */
        const list = born.map((b, i) => { const g = t * 1.5 + i / n * TAU; return { g, z: Math.sin(g), b }; }).sort((q, s) => q.z - s.z);
        for (const q of list) {
          const age = t - q.b, drop = age < 0.18 ? (1 - ease.inQuad(age / 0.18)) * 26 : age < 0.3 ? -3 * Math.sin((age - 0.18) / 0.12 * Math.PI) : 0;   /* a new one drops in, dips and settles */
          const x = Math.round(Math.cos(q.g) * rx), y = Math.round(y0 + q.z * ry - drop), far = q.z < -0.15;
          p.glow(x, y, far ? 8 : 14, full ? WHITE : C[5], far ? 0.25 : full ? 0.7 : 0.5);
          seal(p, x, y, far ? 5 : 8, full ? [WHITE, C[6]] : far ? [C[4], C[3]] : [C[6], C[4]], far ? C[1] : OUT, 1);
          if (age > 0.16 && age < 0.34) sparkle(p, x, y, 12 * Math.sin((age - 0.16) / 0.18 * Math.PI), WHITE, C[6], 0.8);
        }
        ps.draw(p, 'front');
      },
    };
  },
};

/* ---- Purge ---- */
/* holy mist: drifting banks of light in 2 px blocks, in three steps of thickness (the library's Fog). within(x, y): how much
   of it there is at a point, 0..1; it drifts by (dx, dy) */
function mist(p, x0, y0, x1, y1, dx, dy, a, within) {
  if (a <= 0.02) return;
  for (let y = Math.floor(y0 / 2) * 2; y < y1; y += 2) for (let x = Math.floor(x0 / 2) * 2; x < x1; x += 2) {
    const k = within(x, y); if (k < 0.22) continue;   /* too thin there to show: no noise to work out */
    const d = k * (0.75 + 0.55 * noise2((x - dx) * 0.06, (y - dy) * 0.09, 5) + 0.25 * noise2((x - dx * 1.7) * 0.15, (y - dy * 1.6) * 0.18, 9));
    if (d < 0.34) continue;
    const c = d > 0.78 ? C[5] : d > 0.55 ? C[4] : C[3], al = a * (d > 0.78 ? 0.62 : d > 0.55 ? 0.46 : 0.28);   /* golden light (Dec 20: it was a grey fog) */
    p.blend(x, y, c, al); p.blend(x + 1, y, c, al); p.blend(x, y + 1, c, al); p.blend(x + 1, y + 1, c, al);
  }
}
export const PURGE_WAVE = {
  meta: { name: 'Purge rolls out', size: [480, 480], origin: [240, 240], duration: 1.1, loop: false, fps: 30, options: { R: 100, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), RR = o.R || 100, ps = new Particles({ rng: R, sparks: SPARKS });
    let t = 0;
    return {
      update(dt) { t += dt; if (t < 0.35) for (let i = 0; i < 3; i++) { const a = R.range(0, TAU), d = RR * ease.outCubic(clamp(t / 0.4)); ps.spawn(P.STAR, Math.cos(a) * d, Math.sin(a) * d, Math.cos(a) * 20, Math.sin(a) * 20 - 14, R.range(0.4, 0.7), R.pick([C[5], WHITE]), 1); } ps.update(dt); },
      drawBack(p) { const f = 1 - smooth(0.45, 1, t), r = RR * ease.outCubic(clamp(t / 0.4)); wideDisc(p, 0, 0, r, C[4], 0.14 * f);
        const run = 1 - clamp(t / 0.4), th = (5 + RR * 0.1 * run) * f; if (th < 0.6 || r < 4) return;   /* a solid wave of gold out to exactly his reach; it thins away at the end */
        eachBand(p, 0, 0, Math.max(0, r - th), r, (x, y, d) => { const q = (r - d) / th; p.blendPx(x, y, q < 0.25 ? WHITE : q < 0.5 ? C[6] : q < 0.78 ? C[4] : C[3], 1); });
        for (let i = 0; i < 12; i++) { const a = i / 12 * TAU + TAU / 24, L = (i % 2 ? 12 : 20) * ease.outBack(clamp((t - 0.22) / 0.2), 2) * f; if (L > 2) p.tri(Math.cos(a - 0.05) * (r - th), Math.sin(a - 0.05) * (r - th), Math.cos(a + 0.05) * (r - th), Math.sin(a + 0.05) * (r - th), Math.cos(a) * (r - th - L), Math.sin(a) * (r - th - L), C[5]); }   /* spikes turned in on them, like the bars of a cell */
      },
      draw(p) {
        const f = 1 - smooth(0.45, 1, t), r = RR * ease.outCubic(clamp(t / 0.4));
        if (f > 0) {
          mist(p, -r, -r, r, r, t * 14, -t * 10, 0.6 * f, (x, y) => { const d = Math.hypot(x, y) / r; return d > 1 ? 0 : clamp((d - 0.35) / 0.45) * clamp((1 - d) / 0.06); });
          softRing(p, 0, 0, r, 12, C[4], 0.5 * f);
        }
        if (t < 0.15) p.glow(0, 0, 40, WHITE, 0.7 * (1 - t / 0.15));
        ps.draw(p, 'front');
      },
    };
  },
};
/* a shield, w half its width, its point h below its middle; half: only its left (-1) or right (1) part of the crack */
const crackAt = v => Math.sin(v * 0.9) * 2 + Math.sin(v * 0.37 + 1) * 2;
function shield(p, x0, y0, w, h, a, half, tilt = 0, crack = 0) {
  if (a <= 0) return;
  const c = Math.cos(tilt), s = Math.sin(tilt), B0 = h * 1.3;
  p.shade(x0 - B0, y0 - B0, x0 + B0, y0 + B0, (x, y, out) => {
    const dx = x - x0, dy = y - y0, u = dx * c + dy * s, v = dy * c - dx * s;
    if (v < -h * 0.8 || v > h) return;
    const hw = v < 0 ? w : w * Math.sqrt(Math.max(0, 1 - (v / h) ** 1.7)), k = crackAt(v);
    if (Math.abs(u) > hw || (half && (half < 0 ? u > k : u < k))) return;
    out.a = a;
    if (!half && crack && Math.abs(u - k) < 1.2 && v < -h * 0.8 + crack * h * 1.8) return OUT;
    if (hw - Math.abs(u) < 1.3 || v < -h * 0.8 + 1.3) return C[2];
    if (hw - Math.abs(u) < 3.2 || v < -h * 0.8 + 3.2) return u < 0 ? C[6] : C[4];
    return Math.abs(u) < 1.6 || Math.abs(v + h * 0.25) < 1.6 ? C[5] : u < 0 ? ST[4] : ST[3];
  });
}
/* while it lasts: aim { h, left } */
const SHOW = 0.1, CRACK = 0.22, APART = 0.6;
export const PURGE_MIST = {
  meta: { name: 'Purged', size: [170, 210], origin: [85, 170], duration: 60, loop: true, fps: 30, options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), ps = new FloorParticles({ rng: R, ground: () => 0, sparks: SPARKS }), plates = [];
    let t = 0, next = 0.7, burst = false;
    const plate = (x, y, vx, vy) => plates.push({ x, y, vx, vy, a: R.range(0, TAU), va: R.range(-5, 5), s: R.range(2, 3.4), age: 0 });
    return {
      update(dt) {
        t += dt; const H = (o.aim && o.aim.h) || 60;
        if (!burst && t > CRACK) { burst = true; for (let i = 0; i < 8; i++) plate(R.range(-6, 6), -H * 0.5 + R.range(-8, 8), R.range(-70, 70), -R.range(30, 90)); for (let i = 0; i < 10; i++) { const a = R.range(0, TAU); ps.spawn(P.SPARK, 0, -H * 0.5, Math.cos(a) * 120, Math.sin(a) * 120, R.range(0.12, 0.25), WHITE); } }
        if (t > next) { next = t + R.range(0.35, 0.6); plate(R.range(-0.28, 0.28) * H, -H * R.range(0.35, 0.8), R.range(-10, 10), -6); }   /* armor goes on flaking off it */
        for (let i = plates.length - 1; i >= 0; i--) { const q = plates[i]; q.age += dt; if (q.age > 1) { plates.splice(i, 1); continue; } if (q.y < 0) { q.vy += 260 * dt; q.x += q.vx * dt; q.y = Math.min(0, q.y + q.vy * dt); q.a += q.va * dt; } }
        if (R.chance(dt * 7)) ps.spawn(P.STAR, R.range(-0.35, 0.35) * H, -R.range(0, H), R.range(-4, 4), -R.range(8, 20), R.range(0.5, 0.9), R.pick([C[5], C[6], WHITE]), 0.9);
        ps.update(dt);
      },
      draw(p) {
        const a = o.aim || {}, H = a.h || 60, left = a.left ?? 6, f = clamp(left / 0.5) * smooth(0.12, 0.6, t), W = H * (0.62 - 0.12 * f);
        mist(p, -W - 6, -H * 1.02, W + 6, 6, Math.sin(t * 0.7) * 12 + t * 9, -t * 7, f, (x, y) => { const v = (y + H * 0.42) / (H * 0.6), u = x / (W * (1.05 + 0.12 * Math.sin(y * 0.08 + t * 1.6))), d = Math.sqrt(u * u + v * v); return clamp((1 - d) / 0.45) * (y > -H * 0.35 ? 1 : 0.5); });   /* closing round it, drifting, thickest round its legs so its face still shows */
        p.glow(0, -H * 0.5, H * 0.7, C[5], 0.22 * f);
        for (const q of plates) shape(p, q.x, q.y, q.a, [-q.s, q.s, -q.s * 0.7, q.s * 0.7], (u, v) => (Math.abs(u) / q.s + Math.abs(v) / (q.s * 0.8) < 1.25 ? (v < 0 ? ST[4] : ST[2]) : 0), OUT, clamp((1 - q.age) * 3));
        if (t < APART) {   /* the shield: shows, cracks, its halves fall apart */
          const w = H * 0.17, h = H * 0.23, y = -H * 0.5;
          if (t < CRACK) shield(p, 0, y, w * (t < SHOW ? ease.outBack(t / SHOW) : 1), h, 1, 0, 0, clamp((t - SHOW) / (CRACK - SHOW)));
          else { const u = (t - CRACK) / (APART - CRACK), d = ease.outCubic(u) * H * 0.22; for (const s of [-1, 1]) shield(p, s * d, y + u * u * H * 0.4, w, h, 1 - u * u, s, s * u * 0.6); }
          if (t > CRACK && t < CRACK + 0.12) sparkle(p, 0, y, 16 * (1 - (t - CRACK) / 0.12), WHITE, C[6], 1);
        }
        ps.draw(p, 'front');
      },
    };
  },
};
/* the execution: chains bind it, the flail falls */
const BIND = 0.16, TIGHT = 0.28;
export const FALL = 0.38;   /* when the flail lands (game.js: the kill's own effects wait for it) */
const LINK_SIDE = [[0, -1], [0, 0], [0, 1]], LINK_FLAT = [[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1], [-2, 0], [2, 0]];
function chain(p, x0, y0, x1, y1, bow, a = 1, hot = 0) {   /* links of light from a to b, sagging by bow */
  const L = Math.hypot(x1 - x0, y1 - y0), n = Math.max(1, Math.round(L / 4));
  for (let i = 0; i <= n; i++) {
    const u = i / n, x = Math.round(lerp(x0, x1, u)), y = Math.round(lerp(y0, y1, u) + Math.sin(u * Math.PI) * bow), link = i % 2 ? LINK_SIDE : LINK_FLAT;
    for (const [q, j] of link) p.dot(x + q, y + j + 1, OUT, a * 0.5);
    for (const [q, j] of link) p.dot(x + q, y + j, hot > 0.5 ? WHITE : j < 0 ? C[6] : C[4], a);
  }
  p.glowLine(x0, y0, x1, y1, 6, C[5], 0.3 * a);
}
function flail(p, y, r, a, sy) {   /* his spiked ball on its chain, long as it falls (sy) */
  if (a <= 0) return;
  chain(p, 0, y - r * sy, 0, y - r * sy - 34, 0, a);
  for (let i = 0; i < 8; i++) { const g = i / 8 * TAU + 0.39, x1 = Math.cos(g) * (r + 5), y1 = y + Math.sin(g) * (r + 5) * sy; for (const k of [-1, 0, 1]) p.line(Math.cos(g + k * 0.25) * r * 0.9, y + Math.sin(g + k * 0.25) * r * 0.9 * sy, x1, y1, k < 0 ? C[6] : C[4], a); }
  p.ellipse(0, y, r + 1, (r + 1) * sy, OUT, a);
  p.ellipse(0, y, r, r * sy, d => (d > 0.85 ? C[2] : C[4]), a); p.ellipse(-r * 0.2, y - r * 0.25, r * 0.65, r * 0.65 * sy, C[5], a); p.ellipse(-r * 0.35, y - r * 0.4, r * 0.25, r * 0.25, WHITE, a);
  p.glow(0, y, r * 2.4, C[5], 0.5 * a);
}
export const SENTENCE = {
  meta: { name: 'Sentence', size: [200, 300], origin: [100, 250], duration: 1.25, loop: false, fps: 30, options: { h: 60, body: null, foot: [0, 0], K: 1, flip: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), H = o.h || 60, B = o.body, K = Math.max(1, Math.round(o.K || 1)), yb = -H * 0.45, ps = new FloorParticles({ rng: R, ground: () => 0, sparks: SPARKS }), links = new FloorBits({ ground: () => 0 }), lights = new Lights();
    const ends = [[-H * 0.75, 2], [H * 0.75, 2], [-H * 0.45, -H * 0.2 + 10], [H * 0.45, -H * 0.2 + 10]], ball = clamp(H * 0.17, 8, 14);
    for (const [x, y] of ends) for (let i = 0; i < 4; i++) ps.spawn(P.SPARK, x, y, R.range(-40, 40), -R.range(40, 100), R.range(0.15, 0.3), C[6]);
    /* the one it kills stands there, held (its picture as it died): it strains, is pulled tight, goes white under the blow */
    const body = (p, white) => {
      if (!B) return;
      const pull = smooth(BIND, TIGHT, t), dx = t > BIND ? (Math.floor(t * 30) % 2 ? 1 : -1) : 0, sx = 1 - 0.08 * pull;
      for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
        const c = B.c[y * B.w + x]; if ((c >>> 24) < 128) continue;
        const X = ((o.flip ? o.foot[0] - x : x - o.foot[0]) * K) * sx + dx, Y = (y - o.foot[1]) * K;
        for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) p.dot(Math.round(X) + a, Y + b, white ? WHITE : mix(c, C[5], 0.25 * pull));
      }
    };
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit && t >= FALL) {
          hit = true; lights.add(0, yb, H * 1.3, C[5], 1, 0.45); lights.add(0, yb, H * 0.6, WHITE, 1, 0.12);
          for (let i = 0; i < 20; i++) { const a = R.range(0, TAU), v = R.range(60, 190); links.add({ kind: BIT.CHUNK, x: Math.cos(a) * 6, y: yb + Math.sin(a) * 6, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 70, a, va: R.range(-12, 12), s: R.range(1, 2), c: C[5], ramp: [C[2], C[4], C[6]], bounce: 0.4, life: R.range(0.5, 0.8) }); }
          for (let i = 0; i < 24; i++) { const a = R.range(0, TAU), v = R.range(120, 280); ps.spawn(P.SPARK, 0, yb, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.4), WHITE); }
          for (let i = 0; i < 12; i++) { const a = R.range(0, TAU), v = R.range(15, 55); ps.spawn(P.SMOKE, R.range(-10, 10), -R.range(0, 6), Math.cos(a) * v, Math.sin(a) * v - R.range(4, 16), R.range(0.5, 0.8), DUST, R.range(3, 6), 0, PF.BIG); }
          embers(ps, R, 18, 0, yb, 14, 90);
        }
        ps.update(dt); links.update(dt); lights.update(dt);
      },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p) {
        if (t < FALL + 0.06) body(p, t >= FALL);
        if (t < FALL) {
          const out = ease.outCubic(clamp(t / BIND)), pull = smooth(BIND, TIGHT, t);   /* they lash out of the ground, bind it, pull tight */
          for (const [x, y] of ends) { const bx = Math.sign(x) * H * 0.14 * (1 - pull); chain(p, x, y, lerp(x, bx, out), lerp(y, yb, out), (1 - pull) * 12 * Math.sin(t * 30), 1, pull > 0.9 ? 1 : 0); }
          if (out >= 1) for (const q of [-0.62, -0.45, -0.28]) ring(p, 0, H * q, H * (0.24 - 0.07 * pull), H * 0.06, g => (Math.sin(g * 9) > 0 ? C[6] : C[4]), 1, g => Math.sin(g) > -0.2);
          const u = (t - TIGHT) / (FALL - TIGHT);
          if (t > 0.1) { const y = u <= 0 ? -H * 1.75 - 10 * clamp((t - 0.1) / 0.18) : lerp(-H * 1.75 - 10, yb, u * u); flail(p, y, ball, clamp((t - 0.1) / 0.06), u > 0 ? 1 + u * 0.5 : 1); }   /* it hangs a moment, drawn up, then falls */
        } else {
          const u = t - FALL;
          if (u < 0.18) flail(p, yb, ball * (u < 0.05 ? 1.2 : 1), 1 - smooth(0.08, 0.18, u), u < 0.05 ? 0.7 : 1);   /* squashed as it lands */
          if (u < 0.05) p.ellipse(0, yb, H * 0.6, H * 0.2, WHITE);
          if (u < 0.3) { sparkle(p, 0, yb, 30 * (1 - u / 0.3), WHITE, C[6], 1); const r = H * (0.2 + 0.75 * ease.outCubic(u / 0.3)); p.ring(0, yb, r, Math.max(1, 3 * (1 - u / 0.3)), u < 0.08 ? WHITE : C[5], 1 - u / 0.3); }
          links.draw(p);
          for (let i = 0; i < 3; i++) { const q = (u - 0.1 - i * 0.08) / 0.6; if (q > 0 && q < 1) plus(p, (i - 1) * 12, yb - q * 34, 2, 1, 1 - q); }
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* ---- the Crusader's spears ---- */
/* a spear of light, its point at (0, 0) along a; B its size */
export function spear(p, a, L, B) {
  const half = 0.55 + B * 0.45, ux = Math.cos(a), uy = Math.sin(a);   /* the shaft, its dark edge first, white down the middle */
  for (const edge of [1, 0]) for (let d = 7 * B; d <= L; d += 0.6) for (let v = -half - edge; v <= half + edge; v += 0.5) p.dot(-ux * d - uy * v, -uy * d + ux * v, edge ? C[2] : Math.abs(v) < 0.5 ? WHITE : v < 0 ? C[6] : C[4]);
  const Z = 9 * B;   /* the blade: a leaf, a white ridge down it, two small wings behind */
  shape(p, ...along(a, -Z, 0), a, [-Z * 0.55, Z, -3.4 * B - 1, 3.4 * B + 1], (u, v) => {
    const q = u < 0 ? 1 + u / (Z * 0.55) : 1 - u / Z, w = 3 * B * Math.pow(Math.max(0, q), 0.75), av = Math.abs(v);
    if (av <= w) return av < 0.3 * B + 0.3 ? WHITE : v < 0 ? C[6] : C[5];
    return u < -Z * 0.2 && av < 3.4 * B && av > (-u - Z * 0.2) * 0.5 ? C[4] : 0;
  }, C[1]);
}
export const HOLY_SPEAR = {
  meta: { ...SHOT_META('Holy spear', HOLY, 280), options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), crit = !!(o.aim && o.aim.crit), B = crit ? 2.6 : 2, L = crit ? 96 : 76, w = new Wake(o, R, SPARKS);
    w.far = 135; let t = 0, far = 0;   /* far: how far it has flown: its tail of light grows out of the hand (Dec 20) */
    return {
      update(dt) {
        t += dt; w.step(dt); if (t < GATHER * 0.5) return; far += w.flown;
        const a = aimOf(o), k = crit ? 2 : 1;
        for (let i = w.count(dt, 0.22 * k, 10 * k); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(0, L), R.range(-4, 4) * B)); w.ps.spawn(P.STAR, x, y, R.range(-8, 8), -R.range(4, 18), R.range(0.25, 0.5), R.pick([C[5], C[6], WHITE]), R.chance(0.3) ? 1.6 : 0.8); }
      },
      drawBack(p) { w.ps.draw(p, 'back'); if (t >= GATHER * 0.5) gust(p, aimOf(o), Math.min(132, far), 5 * B, WINDS.gold, t); },
      draw(p) {
        if (t < GATHER * 0.5) { gather(p, t * 2, WHITE, C[6], C[5]); return; }
        const a = aimOf(o), s = stretchOf(t), n = noiseAt(t);
        p.glowLine(0, 0, ...along(a, -L * 1.5 * s, 0), 15 * B, C[4], 0.5); p.glowLine(...along(a, 2, 0), ...along(a, -L * 0.6, 0), 8 * B, C[6], 0.45);
        /* the aura wrapping it: two bands of light winding round the shaft, a bow wave opening off the point */
        for (let d = 4; d < L * 1.35 * s; d += 0.8) for (const q of [0, Math.PI]) { const ph = d * 0.22 - t * 34 + q, amp = (3 + d * 0.07) * B; if (Math.cos(ph) > -0.3) p.dot(...along(a, -d, Math.sin(ph) * amp), Math.cos(ph) > 0.5 ? C[6] : C[4], 0.95 * (1 - d / (L * 1.4 * s))); }
        for (const q of [-1, 1]) for (let d = -5; d < 20 * B; d += 0.7) { const v = q * (Math.sqrt(d + 5) * 2.2 * B + n(8, 5 + q, d * 0.2)); p.dot(...along(a, -d, v), d < 5 ? WHITE : C[5], 0.95 * (1 - Math.max(0, d) / (20 * B))); }
        spear(p, a, L * s, B);
        w.ps.draw(p, 'front');
        p.glow(...along(a, -5, 0), 12 * B, WHITE, 0.35);
        if (crit) sparkle(p, 0, 0, 8 + 3 * Math.sin(t * 34), WHITE, C[6], 0.8);
      },
    };
  },
};
/* the end of its flight: it comes apart into light that flies on a little and rises */
export const SPEAR_FADE = {
  meta: { ...HIT_META('Spear of light fades', HOLY, 0.7), size: [160, 130], origin: [80, 75] },
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o), ps = new Particles({ rng: R, sparks: SPARKS }), n = o.crit ? 24 : 14;
    for (let i = 0; i < n; i++) { const [x, y] = along(d, -i * (44 / n), R.range(-1.5, 1.5)), v = R.range(20, 70); ps.spawn(i % 4 ? P.STAR : P.MOTE, x, y, Math.cos(d) * v + R.range(-12, 12), Math.sin(d) * v - R.range(8, 30), R.range(0.3, 0.6), R.pick([C[5], C[6], WHITE]), R.range(0.8, 1.8)); }
    return { update(dt) { ps.update(dt); }, drawBack(p) { ps.draw(p, 'back'); }, draw(p, t) { if (t < 0.14) { const k = 1 - t / 0.14; p.glowLine(0, 0, ...along(d, -44, 0), 10, C[5], 0.6 * k); sparkle(p, 0, 0, 9 * k, WHITE, C[6], k); } ps.draw(p, 'front'); } };
  },
};
/* the ultimate's: huge, burning */
export const FLAME_SPEAR = {
  meta: { ...SHOT_META('Flaming spear', HOLY, 640), options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), big = o.aim && o.aim.crit ? CRIT_BIG : 1, S = 1.45 * big, B = 3 * S, L = 128 * S, w = new Wake(o, R, SPARKS); w.far = 280;
    let t = 0;
    return {
      update(dt) {
        t += dt; w.step(dt); const a = aimOf(o);
        for (let i = w.count(dt, 0.42, 26); i > 0; i--) {
          const [x, y] = w.on(...along(a, -R.range(10, L), R.range(-13, 13)));
          if (R.chance(0.55)) w.ps.spawn(P.STAR, x, y, R.range(-14, 14), -R.range(10, 40), R.range(0.35, 0.75), R.pick([C[4], C[5], C[6], WHITE]), R.range(0.9, 2.4));
          else w.bit({ x, y, vx: R.range(-10, 10), vy: -R.range(12, 34), life: R.range(0.28, 0.5), s: R.range(9, 18), n: R.int(1, 999) });   /* tongues of fire left burning in the air */
        }
      },
      drawBack(p) { w.ps.draw(p, 'back'); },
      draw(p) {
        const a = aimOf(o), s = stretchOf(t), n = noiseAt(t), k = ease.outBack(clamp(t / 0.08)), ux = -Math.cos(a), uy = -Math.sin(a);
        p.glowLine(0, 0, ...along(a, -L * 1.1, 0), 44, C[4], 0.5);
        for (const b of w.bits) { const u = b.age / b.life; flameTongue(p, b.x, b.y, b.s * (1 - u) * 1.5, 4.6 * (1 - u * 0.6), 0, n, b.n, FIRE); }
        for (const [d, v, len, wd, sd] of [[14, 0, 96, 12, 1], [8, -7, 70, 6.5, 2], [8, 7, 70, 6.5, 3], [44, -4, 80, 6, 4], [44, 4, 80, 6, 5]]) flameBlade(p, ...along(a, -d * S, v * S), ux, uy, len * S * s * k * (0.9 + 0.12 * n(9, sd, 0)), wd * S * k, n(5, sd + 20, 0) * 8, n, sd * 31, FIRE, undefined, 1.1, 3);   /* the fire streaming back off the blade */
        spear(p, a, L * 0.86 * Math.min(1, k), B * Math.max(0.2, Math.min(1, k)));
        w.ps.draw(p, 'front');
        p.glow(...along(a, -14, 0), 34, WHITE, 0.35); sparkle(p, 0, 0, 16 + 4 * Math.sin(t * 40), WHITE, C[6], 0.9);
      },
    };
  },
};
/* where it lands: a burst of fire on along its way, the spear standing in the ground and burning out, light rolled out to its reach (o.R effect px) */
export const SPEAR_BLAST = {
  meta: { name: 'Flaming spear lands', size: [420, 420], origin: [210, 230], duration: 1.4, loop: false, fps: 30, options: { dir: null, crit: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o), Z = o.crit ? CRIT_BIG : 1, ps = new FloorParticles({ rng: R, ground: () => 60, sparks: SPARKS }), lights = new Lights();
    lights.add(0, -10, 130, C[4], 0.5, 0.6); lights.add(0, -10, 40, WHITE, 0.4, 0.1);
    const licks = Array.from({ length: 26 }, (_, i) => { const a = i < 17 ? d + R.range(-0.75, 0.75) : R.range(0, TAU), v = (i < 17 ? R.range(130, 300) : R.range(60, 130)) * Z; return { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.9, h: R.range(16, 32) * Z, w: R.range(6, 9.5) * Z, life: R.range(0.45, 0.85), n: i * 17 }; });
    for (let i = 0; i < 46; i++) { const a = i < 30 ? d + R.range(-0.9, 0.9) : R.range(0, TAU), v = R.range(140, 380) * Z; ps.spawn(P.SPARK, 0, -8, Math.cos(a) * v, Math.sin(a) * v - 40, R.range(0.2, 0.55), WHITE); }
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU, v = R.range(60, 150); ps.spawn(P.SMOKE, Math.cos(a) * 10, Math.sin(a) * 8, Math.cos(a) * v, Math.sin(a) * v * 0.8, R.range(0.6, 1), DUST, R.range(4, 8), 0, PF.BIG); }
    embers(ps, R, 34, 0, 0, 40, 110);
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); lights.update(dt); },
      drawBack(p) {
        const f = 1 - smooth(0.7, 1.3, t);
        if (f > 0) for (let i = 0; i < 26; i++) { const g = i / 26 * TAU; p.disc(Math.cos(g) * 12, Math.sin(g) * 8, 8 + 5 * noise(i * 1.7, 3), C[0], 0.16 * f); }
        ps.draw(p, 'back');
      },
      draw(p) {
        const n = noiseAt(t);
        for (const q of licks) { const k = t / q.life; if (k >= 1) continue; const e = (1 - Math.exp(-4 * t)) / 4; flameTongue(p, q.vx * e, q.vy * e, q.h * Math.max(0, Math.sin(Math.min(1, k * 0.85 + 0.15) * Math.PI)), q.w * (1 - k * 0.5), q.vx * 0.02, n, q.n, FIRE, undefined, 0.8, 2); }
        /* the spear itself stands where it struck: it quivers, burns down its length and goes out from the butt (follow-through) */
        const stay = 1 - smooth(0.75, 1.15, t);
        if (stay > 0.02) {
          const a = Math.atan2(0.85 + Math.sin(d) * 0.3, Math.cos(d) * 0.75) + Math.sin(t * 46) * 0.13 * Math.exp(-6 * t), L = 160 * Z * stay, pop = 1 + 0.12 * Math.exp(-9 * t) * Math.cos(t * 40);
          p.glowLine(0, 0, ...along(a, -L, 0), 24, C[4], 0.35 * stay);
          for (let i = 0; i < 7; i++) { const [x, y] = along(a, -L * (0.1 + i * 0.13), (i % 2 ? 3 : -3)); flameTongue(p, x, y, (30 - i * 2.5) * Z * stay, 8 * Z * stay, 0, n, i * 23 + 7, FIRE, undefined, 0.9, 2); }
          spear(p, a, L * pop, 4.2 * Z);
        }
        if (t < 0.06) p.ellipse(0, -4, 40, 12, WHITE);
        if (t < 0.26) sparkle(p, 0, -6, 58 * Z * (1 - t / 0.26), WHITE, C[6], 1);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
/* the shove's wave: it starts where the spear landed (o.from, effect px from the hero, the origin) and opens into the circle
   round him that it reaches (o.R), holding there a moment */
export const SPEAR_WAVE = {
  meta: { name: 'Wave of the great spear', size: [380, 400], origin: [190, 210], duration: 0.9, loop: false, fps: 30, options: { from: [0, 0], R: 160, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), RR = o.R || 160, [fx, fy] = o.from || [0, 0], ps = new Particles({ rng: R, sparks: SPARKS }), dust = Array.from({ length: 40 }, (_, i) => ({ a: i / 40 * TAU + R.range(-0.07, 0.07), r: R.range(4, 8) }));
    let t = 0;
    const open = () => ease.outCubic(clamp(t / 0.34));
    return {
      update(dt) { t += dt; if (t < 0.34) for (let i = 0; i < 3; i++) { const u = open(), a = R.range(0, TAU); ps.spawn(P.STAR, fx * (1 - u) + Math.cos(a) * RR * u, fy * (1 - u) + Math.sin(a) * RR * u, Math.cos(a) * 24, Math.sin(a) * 24 - 10, R.range(0.25, 0.45), R.pick([C[5], C[6], WHITE]), 1); } ps.update(dt); },
      draw(p) {
        const u = open(), f = 1 - smooth(0.4, 0.8, t), x = fx * (1 - u), y = fy * (1 - u), r = Math.max(3, RR * u);
        if (f > 0) {
          for (const q of dust) p.disc(x + Math.cos(q.a) * r * 0.95, y + Math.sin(q.a) * r * 0.95, q.r * (0.5 + u * 0.7), DUST, 0.3 * f);
          const th = (4 + 14 * (1 - u)) * f;   /* a solid wave of gold, thinning away at the end (Dec 20) */
          if (th > 0.6) eachBand(p, x, y, Math.max(0, r - th), r, (X, Y, d) => { const q = (r - d) / th; p.blendPx(X, Y, q < 0.25 ? WHITE : q < 0.55 ? C[6] : q < 0.8 ? C[4] : C[3], 1); });
          softRing(p, x, y, r, 12, C[4], 0.5 * f);
        }
        ps.draw(p);
      },
    };
  },
};
/* an enemy shoved back: the ground scorched and smoking where it slid. o.to: how far (effect px), o.dur: in how long */
export const SKID = {
  meta: { name: 'Shoved back', size: [480, 480], origin: [240, 240], duration: 1, loop: false, fps: 30, options: { to: [80, 0], dur: 0.25, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), [X, Y] = o.to || [80, 0], D = o.dur || 0.25, L = Math.hypot(X, Y) || 1, ux = X / L, uy = Y / L, ps = new Particles({ rng: R, sparks: SPARKS });
    let t = 0, shed = 0;
    return {
      update(dt) {
        t += dt; const u = clamp(t / D);
        if (u < 1) for (shed += dt * 150; shed > 1; shed--) { const x = X * u, y = Y * u, soft = R.chance(0.5); ps.spawn(soft ? P.SMOKE : P.STAR, x + R.range(-6, 6), y + R.range(-2, 5), -ux * R.range(5, 30), -uy * R.range(5, 30) - R.range(8, 26), R.range(0.3, 0.6), soft ? DUST : C[5], soft ? R.range(2, 4) : 1); }
        ps.update(dt);
      },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p) {
        const u = clamp(t / D), f = 1 - smooth(D + 0.1, 0.95, t);
        if (f > 0) for (const s of [-5, 5]) for (let d = 0; d < L * u; d += 0.8) { const w = 1 + noise(d * 0.3, s + 20) * 0.8; for (let v = -w; v <= w; v += 0.8) p.dot(ux * d - uy * (s + v), uy * d + ux * (s + v) + 2, Math.abs(v) < 0.5 && L * u - d < 40 ? C[5] : C[1], f * 0.8 * (0.35 + 0.65 * d / L)); }   /* two ruts, still glowing near it */
        ps.draw(p, 'front');
      },
    };
  },
};
/* it hits the wall: o.dir the way it was going, o.h its height, o.wait until it gets there (s), o.hard 0..1 */
export const WALL_SLAM = {
  meta: { name: 'Slammed into the wall', size: [240, 240], origin: [120, 160], duration: 1.4, loop: false, fps: 30, options: { dir: null, h: 60, wait: 0, hard: 1, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o), H = o.h || 60, W = o.wait || 0, Z = 0.75 + 0.35 * (o.hard ?? 1), cx = Math.cos(d) * H * 0.24, cy = -H * 0.45 + Math.sin(d) * H * 0.2, nx = -Math.sin(d), ny = Math.cos(d);
    const ps = new FloorParticles({ rng: R, ground: () => 4, sparks: SPARKS }), chips = new FloorBits({ ground: () => 4 }), lights = new Lights();
    const cracks = Array.from({ length: 8 }, (_, i) => { const a = i / 8 * TAU + R.range(-0.25, 0.25), L = R.range(0.25, 0.45) * H * Z, pts = [[0, 0]]; for (let q = 4; q < L; q += 4) { const g = a + R.range(-0.5, 0.5), [x, y] = pts[pts.length - 1]; pts.push([x + Math.cos(g) * 4, y + Math.sin(g) * 4]); } return pts; });
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit && t >= W) {
          hit = true; lights.add(cx, cy, H * 0.9 * Z, C[4], 0.45, 0.35); lights.add(cx, cy, H * 0.3, WHITE, 0.5, 0.08);
          for (let i = 0; i < 16 * Z; i++) { const a = d + Math.PI + R.range(-1.3, 1.3), v = R.range(60, 190); chips.add({ kind: BIT.CHUNK, x: cx + nx * R.range(-12, 12), y: cy + ny * R.range(-12, 12), vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, a, va: R.range(-14, 14), s: R.range(1.2, 3), c: ST[3], ramp: [ST[1], ST[2], ST[3], ST[4]], bounce: 0.35, life: R.range(0.6, 1) }); }
          for (let i = 0; i < 18 * Z; i++) { const a = d + Math.PI + R.range(-1.4, 1.4), v = R.range(110, 260); ps.spawn(P.SPARK, cx, cy, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.35), WHITE); }
          for (let i = 0; i < 14; i++) { const s = R.sign(); ps.spawn(P.SMOKE, cx, cy + R.range(-6, 6), nx * s * R.range(30, 110) - Math.cos(d) * 12, ny * s * R.range(30, 110) - Math.sin(d) * 12, R.range(0.45, 0.8), DUST, R.range(4, 7) * Z, 0, PF.BIG); }   /* dust squeezed out along the wall */
        }
        ps.update(dt); chips.update(dt); lights.update(dt);
      },
      drawBack(p) { if (hit) ps.draw(p, 'back'); },
      draw(p) {
        if (!hit) return;
        const u = t - W, f = 1 - smooth(0.3, 0.65, u), open = ease.outCubic(clamp(u / 0.08));
        if (f > 0) for (const c of cracks) for (let i = 1; i < c.length * open; i++) { const [x0, y0] = c[i - 1], [x1, y1] = c[i]; p.line(cx + x0, cy + y0 + 1, cx + x1, cy + y1 + 1, OUT, f); p.line(cx + x0, cy + y0, cx + x1, cy + y1, u < 0.2 ? C[6] : C[3], f); }   /* the blow cracks the stone behind it */
        if (u < 0.22) {   /* a star squashed flat on the wall: long along it, short across it */
          const k = 1 - u / 0.22, L = H * 0.75 * Z * (0.4 + 0.6 * ease.outBack(clamp(u / 0.05))) * (0.4 + 0.6 * k);
          for (const s of [-1, 1]) for (let q = 0; q < L; q += 0.7) { const w = 5 * Z * k * (1 - q / L); for (let v = -w; v <= w; v += 0.8) p.dot(cx + nx * s * q + Math.cos(d) * v, cy + ny * s * q + Math.sin(d) * v, Math.abs(v) < w * 0.6 ? WHITE : C[5]); }
          p.circle(cx, cy, 8 * Z * k + 1, WHITE); p.glow(cx, cy, H * 0.45, C[5], 0.35 * k);
        }
        chips.draw(p); ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* ---- the Heretic's Heresy ---- */
/* black fire: the library's flame tongue turned inside out, a crimson rim round a black heart with an ember deep in it */
export const DARK = ['#ffd0a0', '#ff8a5a', '#ff4a3a', '#d0282a', '#8a141a', '#4a0a18', '#1c0612'].map(hex), BLACK = [[1, 1, 3], [0.74, 0.86, 5], [0.56, 0.7, 6], [0.22, 0.26, 2]];
export function darkFlame(p, x, y, h, w, sx, t, n, hot = false) { flameTongue(p, x, y, h, w, sx, noiseAt(t), n, DARK, hot ? [[1, 1, 2], ...BLACK.slice(1)] : BLACK, 0.4, 1.2); }
/* it takes hold of a hero: embers drawn in to the chest, then black fire bursts up round him (o.paid: taller, for a life) */
export const CREED = {
  meta: { name: 'Heresy', size: [170, 280], origin: [85, 250], duration: 2, loop: false, fps: 30, options: { h: 100, paid: false, delay: 0, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), H = o.h || 100, k = o.paid ? 1.35 : 1, cy = -H * 0.45, ps = new Particles({ rng: R, sparks: [DARK[0], DARK[1], DARK[2], DARK[3]] }), lights = new Lights(), G = 0.16;
    const pull = Array.from({ length: 12 }, (_, i) => ({ a: i / 12 * TAU + R.range(-0.2, 0.2), r: R.range(30, 52) }));
    const fires = Array.from({ length: 13 }, (_, i) => { const a = i / 13 * TAU; return { x: Math.cos(a) * 25, y: Math.sin(a) * 9, h: R.range(24, 40) * k * (Math.sin(a) > 0.3 ? 0.65 : 1), w: R.range(4, 6) * k, d: R.range(0, 0.1), n: i * 9 + 2 }; }).sort((a, b) => a.y - b.y);
    let t = -(o.delay || 0), lit = false;   /* o.delay: s until the Heretic's wave reaches this one */
    const fire = (p, back) => { for (const f of fires) if (f.y < 0 === back) { const u = (t - G - f.d) / 0.62; if (u > 0 && u < 1) darkFlame(p, f.x * (1 + u * 0.15), f.y - u * 10, f.h * Math.sin(Math.min(1, u * 1.6 + 0.1) * Math.PI * 0.5) * (1 - smooth(0.5, 1, u)), f.w * (1 - u * 0.4), Math.sin(t * 7 + f.n) * 4, t, f.n, o.paid); } };
    return {
      update(dt) {
        t += dt;
        if (!lit && t >= G) { lit = true; lights.add(0, cy, 70 * k, DARK[2], 0.8, 0.35); for (let i = 0; i < 18 * k; i++) { const a = -Math.PI / 2 + R.range(-1.3, 1.3), v = R.range(50, 130); ps.spawn(P.STAR, Math.cos(a) * 8, cy + Math.sin(a) * 8, Math.cos(a) * v, Math.sin(a) * v, R.range(0.35, 0.7), R.pick([DARK[1], DARK[2], DARK[3]]), R.chance(0.3) ? 1.6 : 0.9); } }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { if (t > 0) fire(p, true); },
      draw(p) {
        if (t < 0) return;
        if (t < G) { const u = t / G, q = 1 - u * u; for (const e of pull) { const a = e.a + u * 1.6; p.dot(Math.cos(a) * e.r * q, cy + Math.sin(a) * e.r * q, u > 0.6 ? DARK[1] : DARK[3]); p.dot(Math.cos(a - 0.1) * e.r * q * 1.1, cy + Math.sin(a - 0.1) * e.r * q * 1.1, DARK[4]); } p.glow(0, cy, 6 + 14 * u, DARK[2], 0.6 * u); }
        fire(p, false); ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
