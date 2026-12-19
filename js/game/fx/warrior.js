/* The Warrior's effects. Dec 13 notes, after the library's Sword slash and Quake: "The ba effect should indicate where it will
   hit, and the previous ultimate splitting had a good idea", then his answers:
   - basic attack: a low sweep on the floor, a band at the edge of his reach over exactly the wedge he hits; only with the
     swing; medium strength; plain steel (a form in its colour); sparks where it crosses each enemy it hits; a critical hit
     brighter and bigger;
   - Ground slam (about 1.2 s): a big slam at his feet; rifts out to the edge of his reach (and since Dec 19 a ring of light over the whole of it), aimed at the enemies in it (and a
     few more so the circle reads), lit inside with a cold steel-white light; rocks and pebbles, dust puffs, a shake.
   Both use the pixelfx library's own recipes (its Sword slash's crescent: white rim cooling down the ramp, thickest just
   behind the edge, a dotted trace; its Quake's rift: lit lip, dark walls, light deep inside, opening from the middle; its
   stones and dust), adapted like the library's from Sprite Fusion's open-source slash and explosion
   (https://www.spritefusion.com/pixel-art-vfx), MIT License, Copyright (c) 2026 Hugo Duprez.

   - SWEEP: the blade's edge whips across the wedge in two pictures (timing: fast), a thick band that starts near him and
     rides out to the edge of his reach while it shows (Dec 13: "come from the center and move towards the outer edge")
     with a faint smear inside it, thickest just behind its head and a hair at its tail (stretch); it holds, then its tail
     eats it away and a dotted trace lingers (follow-through); everything on the swing's own curve (arcs). As the head
     passes each enemy hit, sparks spring off it along the swing. His attack's wind-up is the anticipation: it plays when
     the blade lands. Options: a, h (the swing's direction and half its arc), r (reach, effect px), tint (null: steel; a
     form's colour), crit (brighter and bigger), hits ([[x, y, crit]]: the enemies hit, effect px from him), part ('back':
     the band on the floor, under the figures; 'front': sparks and light, over them).
   - QUAKE_STAR: anticipation is his blade coming down (game.js waits for it); it lands: a white star flat on the floor and a
     freeze (squash), the dent; the rifts tear out to the edge in a few pictures, cold light deep inside them; rocks
     thrown out tumble and bounce, dust bursts from the cracks and a column rises at his feet (follow-through); the light
     cools, the cracks close to a scar and fade. Options: r (reach, effect px), aims (angles to the enemies in reach),
     part ('back' / 'front'). The board has no squash (TILT 1), so the reach is a circle. */
import { Particles, Lights, P, PF, Rng, hex, mix, sparkle, clamp, smooth, ease, rand, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { stoneShape, drawRock } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { eachBand, softRing } from './wide.js';
import { star } from '../../vendor/pixelfx/fx/impacts/_lib.js';

/* ---------------- the basic attack: a low steel sweep ---------------- */
export const STEEL = ['#1c2028', '#3a414e', '#5e6878', '#8e98a8', '#bcc4d0', '#e4e8ee', '#ffffff'].map(hex);
const DARK = hex('#10121c');
/* seven steps, dark to white, in one colour (a form's) */
export function bladeRamp(tint) {
  const c = hex(tint);
  return [mix(DARK, c, 0.3), mix(DARK, c, 0.55), mix(DARK, c, 0.8), c, mix(c, WHITE, 0.45), mix(c, WHITE, 0.75), WHITE];
}
export const SWEEP_TIME = { sweep: 0.07, hold: 0.07, trail: 0.24 }   /* Dec 19: a little longer, thicker, with solid speed lines: it was gone before it was seen */;
export const SWEEP_FROM = 0.2;   /* the band starts at this share of his reach and rides out to its edge as it plays */
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
export const SWEEP = {
  meta: { name: 'Steel sweep', size: [300, 300], origin: [150, 150], duration: 0.75, loop: false, fps: 30, options: { a: 0, h: 1, r: 120, tint: null, accent: null, crit: false, rev: false, hits: [], part: 'all', seed: 3 } },
  create(o) {
    const part = o.part || 'all', back = part !== 'front', front = part !== 'back';
    const C = o.tint ? bladeRamp(o.tint) : STEEL, n = C.length, Rg = new Rng(o.seed), crit = !!o.crit;
    const ps = new Particles({ rng: Rg, sparks: [WHITE, C[5], C[4], C[3]] });
    const H = Math.min(o.h || 1, Math.PI), RMAX = o.r || 120, a0 = (o.a || 0) - H, span = 2 * H;
    let R0 = RMAX * SWEEP_FROM, IN = R0 * 0.5;   /* where the band is now: from near him out to the edge of his reach (Dec 13) */
    const BOUNDS = sectorBounds(RMAX + 2, o.a || 0, H).map((v, i) => (i < 2 ? Math.floor(v) : Math.ceil(v)));   /* only the slice it covers */
    const W = clamp(RMAX * 0.18, 7, 24) * (crit ? 1.65 : 1);   /* the band's thickness at the edge (thinner nearer him); the faint smear reaches in to IN */
    const { sweep, hold } = SWEEP_TIME, trail = SWEEP_TIME.trail * (crit ? 1.6 : 1), life = sweep + hold + trail;   /* a crit stays longer */
    const AC = o.accent ? bladeRamp(o.accent) : C;   /* a crit's accent: the form's colour */
    /* rev: the swing comes from the other side (a quick second swing, Dec 13): drawn mirrored across its own middle */
    const c2 = Math.cos(2 * (o.a || 0)), s2 = Math.sin(2 * (o.a || 0)), M = o.rev ? (x, y) => [x * c2 + y * s2, x * s2 - y * c2] : (x, y) => [x, y];
    const hits = (o.hits || []).map(([x, y, c]) => { const [mx, my] = M(x, y); return { x, y, c, at: clamp(angDiff(Math.atan2(my, mx), a0 + H) / span + 0.5), done: false }; });
    let t = 0;
    const headAt = u => ease.outExpo(clamp(u / sweep)), tailAt = u => smooth(sweep + hold, life, u);
    const reach = u => RMAX * (SWEEP_FROM + (1 - SWEEP_FROM) * ease.outCubic(clamp(u / (life * 0.85))));   /* out fast, easing in to the edge */
    return {
      update(dt) {
        t += dt;
        R0 = reach(t); IN = R0 * 0.5;
        if (front) {
          const h = headAt(t);
          if (crit && t < sweep + 0.03) for (let i = 0; i < 3; i++) {   /* a crit throws sparks all along its edge as the head runs */
            const g = a0 + span * h * Rg.range(0.6, 1), tx = -Math.sin(g), ty = Math.cos(g), v = Rg.range(60, 160);
            const [px, py] = M(Math.cos(g) * R0, Math.sin(g) * R0), [vx, vy] = M(tx * v + Math.cos(g) * 50, ty * v + Math.sin(g) * 50);
            ps.spawn(P.SPARK, px, py, vx, vy, Rg.range(0.12, 0.3), Rg.pick([WHITE, AC[5], AC[4]]));
          }
          for (const e of hits) if (!e.done && h >= e.at) {   /* the head reaches an enemy: sparks spring off it along the swing */
            e.done = true;
            const g = a0 + span * e.at, tx = -Math.sin(g), ty = Math.cos(g), k = e.c || crit ? 2 : 1;
            for (let i = 0; i < 4 * k; i++) {
              const a = Math.atan2(ty, tx) + Rg.range(-0.7, 0.7), v = Rg.range(90, 220) * (e.c ? 1.3 : 1);
              const [vx, vy] = M(Math.cos(a) * v + Math.cos(g) * 40, Math.sin(a) * v + Math.sin(g) * 40);
              ps.spawn(P.SPARK, e.x, e.y, vx, vy, Rg.range(0.1, 0.25));
            }
            for (let i = 0; i < 2 * k; i++) { const [vx, vy] = M(tx * Rg.range(20, 60), ty * Rg.range(20, 60)); ps.spawn(P.MOTE, e.x, e.y, vx, vy - 10, Rg.range(0.2, 0.4), C[5], 0.6); }
            e.glint = t;
          }
        }
        ps.update(dt);
      },
      drawBack(p) {
        if (!back) return;
        const head = headAt(t), tail = tailAt(t), age = clamp(t / life), Wn = W * (1 - tail * 0.55) * (0.45 + 0.55 * R0 / RMAX);
        if (tail < 1 && head - tail > 0.005) {
          const g0 = a0 + span * tail, L = span * (head - tail);
          const [bx0, by0, bx1, by1] = BOUNDS;
          p.shade(bx0, by0, bx1, by1, (x0, y0, out) => {
            const [x, y] = M(x0, y0), r = Math.hypot(x, y);
            if (r > R0 + 0.5 || r < IN) return;
            let u = (Math.atan2(y, x) - g0) % TAU;
            if (u < 0) u += TAU;
            if (u > L) return;
            const v = u / L, w = Wn * Math.pow(Math.sin(Math.PI * Math.pow(v, 2.2)), 0.6);   /* thickest just behind the head */
            const q = (R0 - r) / Math.max(0.5, w);
            if (q <= 1 && w >= 0.35) {   /* the band: white on its rim, cooling inward, with age and towards the tail */
              const ci = q < (crit ? 0.4 : 0.25) && age < 0.5 ? 0 : Math.round(q * (n - 1) * (crit ? 0.75 : 0.7) + age * 2.4 - v * 0.8 + (crit ? -0.5 : 0.5));
              out.c = C[n - 1 - clamp(ci, 0, n - 1)];
              out.a = Math.min(1, v / 0.35);
              return;
            }
            /* speed lines inside it: solid strokes on the swing's curve, thinning out toward him, behind the head and with age */
            const s = (r - IN) / (R0 - w - IN), k = s * v * (1 - age) * (crit ? 1.1 : 0.85);
            if (rand(Math.floor((r - R0) / 2), 3, 41) > k - (1 - v) * 0.3) return;
            out.c = C[s > 0.75 ? 4 : s > 0.45 ? 3 : 2]; out.a = 1;
          });
          for (let u = 0; u <= L; u += 0.25) { const g = g0 + u, rr = R0 - Wn * 0.4, [gx, gy] = M(Math.cos(g) * rr, Math.sin(g) * rr); p.glow(gx, gy, 6 + Wn, crit ? C[n - 2] : C[n - 3], (crit ? 0.45 : 0.2) * (1 - age) * (u / L)); }
        }
        /* a dotted trace of the edge lingers where the band has gone */
        const th = 0.6 * (1 - clamp((t - sweep - hold) / (trail + 0.2)));
        if (tail > 0.02 && th > 0) for (let k = 0; k <= tail; k += 0.6 / (span * R0)) { const g = a0 + span * k, [dx, dy] = M(Math.cos(g) * (R0 - 0.5), Math.sin(g) * (R0 - 0.5)); p.dot(dx, dy, C[2], th * (0.4 + 0.6 * k)); }
        if (!front) return;
        ps.draw(p, 'back');
      },
      draw(p) {
        if (!front) return;
        const head = headAt(t);
        if (t < sweep + 0.08) { const g = a0 + span * head, [gx, gy] = M(Math.cos(g) * (R0 - 3), Math.sin(g) * (R0 - 3)); p.glow(gx, gy, crit ? 44 : 24, crit ? AC[5] : C[4], (crit ? 0.75 : 0.4) * (1 - t / (sweep + 0.08))); }   /* light rides the head */
        for (const e of hits) if (e.glint !== undefined) { const g = t - e.glint; if (g < 0.14) sparkle(p, e.x, e.y, (e.c || crit ? 8 : 5) * ease.outBack(Math.min(1, g / 0.04)) * (1 - g / 0.14), C[6], C[4], 0.6); }   /* a glint on each enemy hit */
        ps.draw(p, 'front');
      },
    };
  },
};
/* A swing goes from top to bottom (Dec 14: "the warrior swing should always be from top to bottom"): the band runs from
   ang - half to ang + half, reversed (rev) when that start is the lower end on the screen. */
export const downward = (ang, half) => Math.sin(ang + half) < Math.sin(ang - half);
/* The box round a slice of a circle (him at 0, 0; reach r; a +/- h): only the slice, not the whole circle, so the frame the
   game blends every frame stays small (Dec 13: performance). [x0, y0, x1, y1] */
export function sectorBounds(r, a = 0, h = Math.PI) {
  if (h >= Math.PI - 1e-6) return [-r, -r, r, r];
  const xs = [0, r * Math.cos(a - h), r * Math.cos(a + h)], ys = [0, r * Math.sin(a - h), r * Math.sin(a + h)];
  for (let k = -4; k <= 4; k++) { const g = k * Math.PI / 2; if (Math.abs(angDiff(g, a)) <= h) { xs.push(r * Math.cos(g)); ys.push(r * Math.sin(g)); } }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}
/* The frame for one sweep of reach r (effect px) over a +/- h, with room for its glow and sparks. [w, h, ox, oy] */
export const sweepBox = (r, a = 0, h = Math.PI) => {
  const [x0, y0, x1, y1] = sectorBounds(r, a, h), m = 18, L = Math.ceil(-x0 + m), T = Math.ceil(-y0 + m);
  return [L + Math.ceil(x1 + m), T + Math.ceil(y1 + m), L, T];
};

/* ---------------- the hit: a cut across each enemy his swing hits ---------------- */
/* Dec 13 notes: "make the hit look better, there is not impact on the hits", then his answers: a cut across the enemy's body
   along the swing, a white flash and sparks flying the way the blade goes; clear but quick; a crit the same cut much bigger,
   with its accent in the form's colour; a second swing on the same enemy while the cut still shows crosses it into an X.
   Disney's rules: anticipation, a glint on the spot for a frame before the cut opens; stretch, the cut shoots out from the
   middle to its full length in two pictures, thick in the middle and sharp at the ends; timing, fast (a quarter second, a
   crit a little longer, with a hold on its brightest picture); follow-through, it thins to a hairline and slides on a little
   along the blade's way while sparks fly on and fall; arcs, the sparks fly on curves and drop.
   Options: a (the blade's way across him), len (effect px), crit, tint (null: steel; a form's colour), accent (a crit's
   colour: the form's), seed. Drawn on the enemy's body (lift). */
export const CUT_TIME = { glint: 0.025, open: 0.05, hold: 0.04, fade: 0.14 };
export const SWORD_CUT = {
  meta: { name: 'Sword cut', size: [160, 160], origin: [80, 80], duration: 0.4, loop: false, fps: 30, options: { a: 0, len: 30, crit: false, tint: null, accent: null, seed: 5 } },
  create(o) {
    const crit = !!o.crit, C = o.tint ? bladeRamp(o.tint) : STEEL, AC = o.accent ? bladeRamp(o.accent) : C, Rg = new Rng(o.seed);
    const L = (o.len || 30) * (crit ? 1.8 : 1), Wd = crit ? 10 : 5.5, ux = Math.cos(o.a || 0), uy = Math.sin(o.a || 0);
    const { glint, open, hold } = CUT_TIME, fade = CUT_TIME.fade * (crit ? 1.5 : 1), life = glint + open + hold + fade;
    const ps = new Particles({ rng: Rg, sparks: crit ? [WHITE, AC[5], AC[4], AC[3]] : [WHITE, C[5], C[4]] });
    let t = 0, burst = false;
    return {
      update(dt) {
        t += dt;
        if (!burst && t >= glint) {   /* the cut opens: sparks fly the blade's way, on curves */
          burst = true;
          const n = crit ? 16 : 7;
          for (let i = 0; i < n; i++) {
            const a = Math.atan2(uy, ux) + Rg.range(-0.55, 0.55), v = Rg.range(70, 170) * (crit ? 1.2 : 1), at = Rg.range(-0.3, 0.3) * L;
            ps.spawn(P.SPARK, ux * at, uy * at, Math.cos(a) * v, Math.sin(a) * v - Rg.range(10, 50), Rg.range(0.12, 0.28) * (crit ? 1.3 : 1), crit && i % 2 ? AC[4] : undefined);
          }
          for (let i = 0; i < (crit ? 6 : 2); i++) ps.spawn(P.MOTE, Rg.range(-4, 4), Rg.range(-4, 4), ux * Rg.range(20, 60), uy * Rg.range(20, 60) - 15, Rg.range(0.2, 0.4), crit ? AC[5] : C[5], 0.7);
        }
        ps.update(dt);
      },
      drawBack() {},
      draw(p) {
        if (t < glint) { sparkle(p, 0, 0, crit ? 6 : 3, WHITE, C[5], 0.8); return; }   /* the glint before it opens */
        const u = t - glint;
        if (u < life - glint) {
          const grow = ease.outExpo(clamp(u / open)), thin = smooth(open + hold, life - glint, u), slide = ease.outCubic(clamp(u / (life - glint))) * (crit ? 8 : 4);
          const half = (L / 2) * grow, w = Wd * (1 - thin * 0.8), ox = ux * slide, oy = uy * slide;
          if (w > 0.3) for (let s = -half; s <= half; s += 0.5) {
            const q = Math.abs(s) / Math.max(1, L / 2), ww = w * Math.sqrt(Math.max(0, 1 - q * q));   /* thick in the middle, sharp at the ends */
            for (const c of [-ww / 2 - 1, ww / 2 + 1]) if (ww > 1 && thin < 0.5) p.dot(ox + ux * s - uy * c, oy + uy * s + ux * c, C[0], 0.55);   /* a dark outline, so it reads on any enemy */
            for (let c = -ww / 2; c <= ww / 2; c += 0.5) {
              const m = Math.abs(c) / Math.max(0.5, ww / 2), edge = m > 0.6;
              const col = thin > 0.6 ? C[3] : edge ? (crit ? AC[4] : C[4]) : thin > 0.3 ? C[5] : WHITE;
              p.dot(ox + ux * s - uy * c, oy + uy * s + ux * c, col, 1 - thin * 0.5);
            }
          }
          const fl = 1 - clamp(u / (open + hold));   /* the flash on the hit, held on its brightest picture */
          if (fl > 0) { p.glow(ox, oy, (crit ? 30 : 16) * (0.6 + 0.4 * grow), crit ? AC[5] : C[5], (crit ? 0.8 : 0.55) * fl); sparkle(p, ox, oy, (crit ? 12 : 6) * fl, WHITE, crit ? AC[5] : C[5], 0.9); }
        }
        ps.draw(p, 'back'); ps.draw(p, 'front');
      },
    };
  },
};
/* The cut's frame on an enemy of cut length len: big enough for a crit's (1.8x) and its sparks, no bigger. */
export const cutBox = len => { const R = Math.ceil(len * 0.95 + 36); return [2 * R, 2 * R, R, R]; };
/* The way a cut runs across an enemy hit at angle g from him: along the swing. The second cut on the same enemy while the
   first still shows (a Berserker's quick second swing) crosses it into an X. */
export const CROSS_AFTER = 0.35;
export const CUT_LEAN = 0.45;   /* leaned off upright, so a cut beside him still reads as a slash */
export const cutAngle = (g, prev) => (prev === undefined ? g + Math.PI / 2 + CUT_LEAN : prev + Math.PI / 2);

/* ---------------- the Ground slam: a star of steel-lit rifts ---------------- */
export const QUAKE_TIME = 1.8;   /* Dec 19: 1.2 before; the slam is as quick, the cracks stay lit longer after it */
const ROCK = ['#141418', '#24262c', '#3a3d46', '#555a64', '#737a86', '#959ca8', '#b8bec8', '#dde2ea'].map(hex);   /* grey stone for the steel look */
const LIGHT = ['#1a2230', '#3e5a78', '#8fb4d8', '#d8ecff', '#ffffff'].map(hex);   /* the cold light deep in the cracks, dark to white */
const EARTH = ['#1a1208', '#3a2a16', '#5a4428', '#7a5c38', '#9a7a50', '#b09068', '#c8ac84', '#e0cca8'].map(hex);
/* Where the rifts run: one toward each enemy in reach (at most 8), then more in the widest gaps until there are 6. */
export function riftAngles(aims = [], R) {
  const out = [...aims].slice(0, 8).sort((a, b) => a - b);
  if (!out.length) out.push(R.range(0, TAU));
  while (out.length < 6) {
    out.sort((a, b) => a - b);
    let best = 0, gap = -1;
    for (let i = 0; i < out.length; i++) { const g = ((out[(i + 1) % out.length] - out[i]) % TAU + TAU) % TAU || TAU; if (g > gap) { gap = g; best = i; } }
    out.push(out[best] + gap / 2 + R.range(-0.15, 0.15));
  }
  return out;
}
export const QUAKE_STAR = {
  meta: { name: 'Ground slam', size: [440, 480], origin: [220, 260], duration: QUAKE_TIME, loop: false, fps: 30, options: { r: 190, aims: [], crit: false, accent: null, part: 'all', seed: 12 } },
  create(o) {
    const part = o.part || 'all', back = part !== 'front', front = part !== 'back';
    const R = new Rng(o.seed), r = o.r || 190, K = clamp(r / 160, 0.8, 1.4), D = QUAKE_TIME, S = ROCK.map((c, i) => mix(c, EARTH[i], 0.3));
    const DUST = mix(S[6], hex('#9a9690'), 0.4), DUST2 = mix(S[5], hex('#7a7670'), 0.35);
    /* a crit (Dec 13: "make a crit version for warrior ultimate"): the same slam, bigger and hotter, like a critical swing:
       wider cracks lit whiter for longer, a bigger star and flash, more sparks and rocks, sparks spitting out of the cracks,
       its accent in his colour */
    const crit = !!o.crit, CK = crit ? 1.45 : 1, AC = o.accent ? bladeRamp(o.accent) : null;
    /* the rifts: jagged lines out from under him to the edge of the reach, each step with its way (for the lip) */
    const rifts = riftAngles(o.aims, R).map(a => {
      const pts = []; let x = Math.cos(a) * 6, y = Math.sin(a) * 6, d = 6, cur = a;
      while (d < r) { const s = Math.min(r - d, R.range(3, 6)); cur += R.range(-0.3, 0.3) + (a - cur) * 0.5; x += Math.cos(cur) * s; y += Math.sin(cur) * s; d += s; pts.push({ x, y, d, ang: cur }); }
      return { pts, t0: R.range(0, 0.03), puffed: false };
    });
    const ps = new Particles({ rng: R, sparks: crit && AC ? [WHITE, LIGHT[3], AC[5], AC[4]] : [WHITE, LIGHT[3], LIGHT[2]] }), lights = new Lights(), rocks = [];
    const burst = Array.from({ length: 8 }, (_, i) => ({ a: i * TAU / 8 + R.range(-0.15, 0.15), len: R.range(18, 28) * K * CK * (i % 2 ? 0.55 : 1), w: R.range(1.6, 2.2) }));
    const FLASH = [LIGHT[3], LIGHT[4], WHITE, WHITE];
    const open = (f, tt) => ease.outCubic(clamp((tt - f.t0) / 0.14)) * r;   /* the rifts tear out in a few pictures */
    const gap = dd => (1 - smooth(1.2, 1.65, t)) * (3.2 + 8 * Math.pow(1 - dd / r, 1.1)) * K * (crit ? 1.4 : 1);   /* wide at his feet, narrower at the edge; closing at the end */
    const glowK = () => (1 - smooth(crit ? 1 : 0.8, crit ? 1.55 : 1.4, t)) * (crit ? 1.35 : 1);   /* the light holds, then cools */
    let t = 0, landed = false;
    return {
      update(dt) {
        t += dt;
        if (front && !landed) {
          landed = true;
          lights.add(0, -8, 90 * K * CK, LIGHT[3], crit ? 1 : 0.8, crit ? 0.7 : 0.5);
          lights.add(0, -4, 40 * K * CK, WHITE, crit ? 1 : 0.9, crit ? 0.18 : 0.1);
          for (let i = 0; i < (crit ? 44 : 26); i++) { const a = -Math.PI / 2 + R.range(-1.3, 1.3), v = R.range(160, 380); ps.spawn(P.SPARK, R.range(-4, 4), -2, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.4), WHITE, 1, R.range(0, 0.03)); }
          for (let i = 0; i < 16; i++) {   /* the dust column at his feet: shoots up and spreads */
            const core = i < 8, s = R.sign();
            ps.spawn(P.SMOKE, core ? R.range(-6, 6) : s * R.range(6, 18), -R.range(2, 10), core ? R.range(-12, 12) : s * R.range(14, 40), -R.range(50, 120) * (core ? 1 : 0.5), R.range(0.8, 1.1), R.chance(0.4) ? DUST : DUST2, R.range(5, 9) * K, R.range(0, 0.1), PF.BIG);
          }
          for (const f of rifts) for (let i = 0; i < (crit ? 3 : 2); i++) {   /* rocks thrown up out of each crack, tumbling and bouncing */
            const q = f.pts[R.int(1, Math.max(1, Math.floor(f.pts.length * 0.7)))] || f.pts[0], a = R.range(0, TAU), go = R.range(10, 40);
            rocks.push({ x: q.x, y: q.y, h: 2, vx: Math.cos(a) * go, vy: Math.sin(a) * go, vh: R.range(130, 260), a: R.range(0, TAU), va: R.range(-14, 14), s: R.range(2, 4) * K, pts: stoneShape(R), life: R.range(0.8, 1.05), rest: false, delay: q.d / r * 0.12 });
          }
        }
        if (front) for (const f of rifts) if (!f.puffed && open(f, t) >= r - 1) {   /* dust bursts out of each crack, all along it */
          f.puffed = true;
          for (let i = 0; i < 4; i++) { const q = R.pick(f.pts); ps.spawn(P.SMOKE, q.x, q.y - R.range(1, 3), R.range(-20, 20), -R.range(15, 45), R.range(0.6, 0.9), R.chance(0.5) ? DUST : DUST2, R.range(4, 7) * K, R.range(0, 0.06), PF.BIG); }
          if (crit) for (let i = 0; i < 5; i++) { const q = R.pick(f.pts), a = -Math.PI / 2 + R.range(-0.9, 0.9), v = R.range(90, 220); ps.spawn(P.SPARK, q.x, q.y - 1, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.35)); }   /* a crit: the cracks spit sparks */
          for (let i = 0; i < 6; i++) { const q = R.pick(f.pts); ps.spawn(P.GRIT, q.x, q.y - 1, R.range(-30, 30), -R.range(40, 110), R.range(0.3, 0.5), R.pick([S[6], S[5], S[4]]), R.chance(0.35) ? 2 : 1); }
        }
        for (const k of rocks) {
          k.life -= dt; if (k.rest || (k.delay -= dt) > 0) continue;
          k.x += k.vx * dt; k.y += k.vy * dt; k.vh -= 760 * dt; k.h += k.vh * dt; k.a += k.va * dt;
          if (k.h <= 0) {
            k.h = 0;
            if (k.vh < -90) { k.vh = -k.vh * 0.32; k.vx *= 0.5; k.vy *= 0.5; k.va *= 0.6; { const a = R.range(0, TAU), v = R.range(8, 26); ps.spawn(P.DUST, k.x, k.y - 0.5, Math.cos(a) * v, Math.sin(a) * v - R.range(2, 10), R.range(0.25, 0.45), DUST2, R.range(1.5, 2.5)); } }
            else { k.rest = true; k.vx = k.vy = k.va = 0; }
          }
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (!back || t >= D - 0.02) return;
        const fade = 1 - smooth(D - 0.3, D - 0.05, t), gk = glowK();
        /* the dent at his feet: a dark blotch, broken up at its edge */
        const dr = 14 * K;
        for (let y = -dr; y <= dr; y++) for (let x = -dr; x <= dr; x++) { const q = Math.hypot(x, y) / dr; if (q < 1 && rand(x >> 1, y >> 1, 5) > q * q) p.dot(x, y, q < 0.5 ? S[0] : S[1], 0.7 * fade); }
        const run = ease.outCubic(clamp(t / 0.24)), rim = 1 - smooth(0.7, 1.3, t);   /* the blow runs out to the edge of his reach, which stays lit a moment */
        if (rim > 0) { const rr = r * run, th = (2 + 12 * (1 - run)) * (crit ? 1.5 : 1); eachBand(p, 0, 0, rr - th, rr, (x, y, dd) => p.blendPx(x, y, dd > rr - th * 0.4 ? LIGHT[4] : LIGHT[3], rim)); softRing(p, 0, 0, rr - 2, 9, LIGHT[2], 0.6 * rim); }
        for (const f of rifts) {
          const L = open(f, t);
          let prev = { x: Math.cos(f.pts[0].ang) * 6, y: Math.sin(f.pts[0].ang) * 6, d: 6 };
          for (let i = 0; i < f.pts.length; i++) {
            const q = f.pts[i];
            if (q.d > L) break;
            const nx = -Math.sin(q.ang), ny = Math.cos(q.ang), lip = ny < 0 ? 1 : -1, len = Math.hypot(q.x - prev.x, q.y - prev.y);
            for (let s = 0; s < len; s += 0.7) {
              const u = s / len, x = prev.x + (q.x - prev.x) * u, y = prev.y + (q.y - prev.y) * u, dd = prev.d + (q.d - prev.d) * u, w = gap(dd);
              if (w < 0.8) { p.dot(x, y, S[1], fade); continue; }
              /* inside: dark walls, the cold light deep in the middle (white where it is widest and freshest) */
              const hot = gk * clamp(1.15 - dd / r, 0, 1) * (0.8 + 0.4 * rand(Math.floor(dd / 4), 9));
              for (let c = -w / 2; c <= w / 2; c += 0.7) {
                const m = 1 - Math.abs(c) / (w / 2);
                const col = m > 0.7 && hot > 0.55 ? LIGHT[4] : m > 0.5 && hot > 0.3 ? LIGHT[3] : m > 0.35 && hot > 0.1 ? LIGHT[2] : m > 0.25 && hot > 0.03 ? LIGHT[1] : m > 0.12 ? S[0] : S[1];
                p.dot(x + nx * c, y + ny * c, col, fade);
              }
              for (let e = 0; e < 1.6; e += 0.7) {
                p.dot(x + nx * lip * (w / 2 + 0.5 + e), y + ny * lip * (w / 2 + 0.5 + e), e < 0.7 ? S[7] : S[5], fade);   /* the lit lip */
                p.dot(x - nx * lip * (w / 2 + 0.5 + e), y - ny * lip * (w / 2 + 0.5 + e), e < 0.7 ? S[1] : S[3], fade);   /* the far wall in shadow */
              }
            }
            if (i % 3 === 0 && gk > 0) p.glow(q.x, q.y, 10 * K, LIGHT[3], 0.45 * gk * (1 - q.d / (r * 1.25)));
            prev = q;
          }
        }
        if (gk > 0) p.glow(0, 0, 40 * K, LIGHT[3], 0.4 * gk);
        if (front) ps.draw(p, 'back');
      },
      draw(p) {
        if (!front || t >= D - 0.02) return;
        if (!back) ps.draw(p, 'back');
        for (const k of rocks) {
          if (k.life <= 0 || k.delay > 0) continue;
          if (k.h > 1) p.dot(k.x, k.y, S[0], 0.4);   /* its shadow */
          drawRock(p, k.x, k.y - k.h - k.s, k.s, k.a, k.pts, S, Math.min(1, k.life / 0.3));
        }
        ps.draw(p, 'front');
        /* the slam: a white star flat on the floor (squash), then a wider softer one, and a flash along the ground */
        if (t < (crit ? 0.06 : 0.04)) { p.ellipse(0, 0, 38 * K * CK, 6 * K * CK, d => (d > 0.8 ? LIGHT[3] : d > 0.5 ? LIGHT[4] : WHITE)); star(p, 0, -2, burst, 1, 1, FLASH); }
        else if (t < (crit ? 0.13 : 0.09)) star(p, 0, -2, burst, 1.3, 0.5, FLASH);
        if (t < 0.16) p.glowLine(-r * 0.6, 0, r * 0.6, 0, 10 * CK, LIGHT[3], (crit ? 0.7 : 0.45) * (1 - t / 0.16));
        lights.draw(p);
      },
    };
  },
};
export const quakeBox = r => { const R = Math.ceil(r + 26); return [2 * R, 2 * R + 90, R, R + 90]; };
