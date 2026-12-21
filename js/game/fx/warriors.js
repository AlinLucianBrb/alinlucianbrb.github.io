/* The Warrior's forms, brought up to the favourites (Dec 19; the recipe is in gust.js: one strong colour, a shot to follow,
   something left on the enemy, the whole reach shown). Their swings and cuts stay in warrior.js; here is what was missing:
   - BOULDER_HIT: the Sentinel's blows land like a boulder: the floor breaks under whoever he hits, gold light in the cracks,
     rocks thrown up (the library's Earth spike pieces, small).
   - PILLAR_LAND: his pillar coming down on the path: a ring of dust rolling out over the tile, the floor's edge lit gold.
   - REACH: a wave of light running out to an ultimate's whole reach, its rim staying lit a moment: the Commander's Rally in
     royal blue, rank chevrons marching out over the ground; the Berserker's Frenzy in blood red, its edge torn.
   - RALLY_MARK: on every hero the Rally reached, once: his stripes stamped over him, a ring of blue light at his feet.
   Disney's rules: light gathers before the wave leaves, the stripes drop in small (anticipation); they land wide and
   overshoot, the wave starts thick and thins (squash and stretch); cracks cool, dust rolls on, the rim lingers
   (follow-through); blows fast, dust and rim slow (timing); rocks and dust on curves (arcs). */
import { Particles, Lights, P, Rng, sparkle, ease, clamp, smooth, noise, TAU, WHITE, hex } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { stoneShape, drawRock, drawLeaf } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { HIT_META } from './shots.js';
import { WINDS } from './gust.js';
import { EARTH, GOLD } from './pillar.js';
import { eachBand, softRing } from './wide.js';

const meta = (name, pal, dur, w, h, oy, options) => { const m = HIT_META(name, pal, dur); return { ...m, size: [w, h], origin: [w / 2, oy], options: { ...m.options, ...options } }; };
const DUSTS = ['#6a5844', '#8a765c', '#a8947a'].map(hex);

export const BOULDER_HIT = {
  meta: meta('The floor breaks', GOLD, 1, 190, 190, 120, { crit: false, part: 'all' }),
  create(o) {
    const R = new Rng(o.seed || 1), Z = o.crit ? CRIT_BIG : 1, ps = new Particles({ rng: R, sparks: [WHITE, GOLD[4], GOLD[3], GOLD[2]] }), lights = new Lights(), rocks = [], cracks = [], turn = R.range(0, TAU);
    for (let i = 0; i < 6; i++) { const a = turn + i / 6 * TAU + R.range(-0.25, 0.25), len = R.range(24, 38) * Z, way = []; let x = 0, y = 0, b = a; for (let d = 0; d < len; d += 4) { way.push([x, y, d / len]); b = a + R.range(-0.7, 0.7); x += Math.cos(b) * 4; y += Math.sin(b) * 4; } cracks.push(way); }
    for (let i = 0; i < 8 * Z; i++) { const a = R.range(0, TAU), v = R.range(20, 62) * Z; rocks.push({ x: Math.cos(a) * 8, y: Math.sin(a) * 8, h: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, vh: R.range(130, 230), a: a, va: R.range(-12, 12), s: R.range(2.2, 4.6) * Z, pts: stoneShape(R) }); }
    for (let i = 0; i < 9 * Z; i++) { const a = R.range(0, TAU), v = R.range(40, 110) * Z; ps.spawn(P.DUST, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.35, 0.7), R.pick(DUSTS), R.range(3, 5.5)); }
    for (let i = 0; i < 10 * Z; i++) { const a = -Math.PI / 2 + R.range(-1, 1), v = R.range(120, 260); ps.spawn(P.SPARK, 0, -4, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.35), WHITE, 1); }
    lights.add(0, -8, 48 * Z, GOLD[2], 0.8, 0.3);
    let t = 0;
    return {
      update(dt) {
        t += dt; ps.update(dt); lights.update(dt);
        for (const k of rocks) { if (k.rest) continue; k.x += k.vx * dt; k.y += k.vy * dt; k.vh -= 720 * dt; k.h += k.vh * dt; k.a += k.va * dt; if (k.h < 0) { k.h = 0; if (k.vh < -90) { k.vh *= -0.35; k.vx *= 0.5; k.vy *= 0.5; k.va *= 0.5; } else k.rest = true; } }
      },
      drawBack(p) {
        if (o.part === 'front') return;   /* the cracks lie under the figures, the rocks fly over them: two plays, like the Ground slam */
        const run = ease.outCubic(clamp(t / 0.09)), hot = 1 - smooth(0.15, 0.6, t), k = 1 - smooth(0.7, 0.98, t);
        if (k <= 0) return;
        p.glow(0, 0, 34 * Z, GOLD[2], 0.5 * hot);
        for (const pass of [0, 1]) for (const way of cracks) for (let i = 1; i < way.length; i++) {
          const [x, y, f] = way[i], [x0, y0] = way[i - 1]; if (f > run) break;
          const w = Math.max(1, 3.4 * Z * (1 - f) * k), c = hot > 0.6 ? GOLD[4] : hot > 0.3 ? GOLD[3] : hot > 0.08 ? GOLD[2] : EARTH[1];
          for (let v = -w / 2 - (pass ? 0 : 1); v <= w / 2 + (pass ? -0.4 : 1); v++) p.line(x0 + v, y0 + v * 0.5, x + v, y + v * 0.5, pass ? c : EARTH[0]);
        }
      },
      draw(p) {
        if (o.part === 'back') return;
        ps.draw(p, 'back');
        if (t < 0.07) { const u = t / 0.07; p.ellipse(0, 0, (30 - 10 * u) * Z, (7 - 4 * u) * Z, WHITE); }   /* the blow, flat on the floor */
        for (const k of rocks) drawRock(p, k.x, k.y - k.h - k.s * 0.5, k.s, k.a, k.pts, EARTH, 1 - smooth(0.75, 0.98, t));
        ps.draw(p, 'front'); lights.draw(p);
        if (o.crit && t < 0.24) sparkle(p, 0, -6, 6 + 22 * (1 - t / 0.24), WHITE, GOLD[3], 1);
      },
    };
  },
};

export const PILLAR_LAND = {
  meta: meta('The pillar lands', GOLD, 1.2, 280, 260, 140, {}),
  create(o) {
    const R = new Rng(o.seed || 1), ps = new Particles({ rng: R, sparks: [WHITE, GOLD[3], GOLD[2]] }), lights = new Lights(), AT = 0.1; let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit && t >= AT) {
          hit = true; lights.add(0, 0, 90, GOLD[2], 0.9, 0.4);
          for (let i = 0; i < 34; i++) { const a = i / 34 * TAU + R.range(-0.1, 0.1), v = R.range(150, 240); ps.spawn(P.DUST, Math.cos(a) * 20, Math.sin(a) * 20, Math.cos(a) * v, Math.sin(a) * v, R.range(0.5, 0.95), R.pick(DUSTS), R.range(5, 10)); }
          for (let i = 0; i < 18; i++) { const a = R.range(0, TAU), v = R.range(140, 320); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.2, 0.4), WHITE, 1); }
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (t < AT) { softRing(p, 0, 0, 60 * (1 - t / AT) + 12, 8, GOLD[2], 0.8); return; }   /* light drawn in before it breaks through */
        const u = clamp((t - AT) / 0.3), r = 24 + 78 * ease.outCubic(u), k = 1 - smooth(0.45, 1, t), th = 10 * (1 - u) + 2;
        if (k > 0) { eachBand(p, 0, 0, r - th, r, (x, y, d) => p.blendPx(x, y, d > r - 1.5 ? GOLD[4] : d > r - th * 0.5 ? GOLD[3] : GOLD[2], k)); softRing(p, 0, 0, r, 14, GOLD[2], 0.5 * k); }
        ps.draw(p, 'back');
      },
      draw(p) { ps.draw(p, 'front'); lights.draw(p); },
    };
  },
};

/* a rank stripe lying on the floor at (x, y), its point leading along a; s: its half width */
function stripe(p, x, y, a, s, C, k) {
  const ca = Math.cos(a), sa = Math.sin(a);
  for (let v = -s; v <= s; v += 0.6) for (let q = 0; q < 5; q += 0.6) { const u = -Math.abs(v) * 0.75 - q; p.dot(x + u * ca - v * sa, y + u * sa + v * ca, q < 1.2 ? GOLD[3] : q < 3 ? C[3] : C[2], k); }
}
/* R: the reach (effect px); tint: 'royal' or 'blood'; marks: rank stripes marching out; torn: a ragged edge */
export const REACH = {
  meta: meta('An ultimate\'s reach', WINDS.royal, 1.5, 480, 480, 240, { R: 220, tint: 'royal', marks: true, torn: false }),
  create(o) {
    const W = WINDS[o.tint] || WINDS.royal, Rr = new Rng(o.seed || 1), ps = new Particles({ rng: Rr, sparks: [WHITE, W[4], W[3]] }), R = o.R || 220, WAIT = 0.08, RUN = 0.42, lights = new Lights(); let t = 0, gone = false;
    const at = () => R * ease.outCubic(clamp((t - WAIT) / RUN));
    const roots = o.marks === 'leaf' ? Array.from({ length: 9 }, (_, i) => ({ a: i / 9 * TAU + Rr.range(-0.12, 0.12), ph: Rr.range(0, TAU), bend: Rr.range(-0.25, 0.25) })) : [];
    return {
      /* Dec 19, the Druid's: roots running out under the grass to the rim, leaves opening along them as they pass; then they draw back into the ground */
      grow(p, r, k) {
        for (const q of roots) {
          const spot = d => { const f = d / R, a = q.a + q.bend * f + Math.sin(f * 11 + q.ph) * 0.05; return [Math.cos(a) * d, Math.sin(a) * d]; };
          for (const pass of [0, 1]) for (let d = 14, [x0, y0] = spot(13); d < (r - 3) * k; d += 2) { const [x, y] = spot(d), w = (pass ? 1.6 : 2.8) * (1 - 0.6 * d / R); for (let v = -w; v <= w; v += 0.8) p.line(x0 + v, y0 + v, x + v, y + v, !pass ? W[0] : r - d < 24 ? W[4] : v < 0 ? W[3] : W[2]); x0 = x; y0 = y; }
          for (let i = 1; i <= 5; i++) { const d = R * (0.12 + i * 0.165), u = ease.outBack(clamp((r * k - d) / (R * 0.2)), 2); if (u <= 0.1) continue; const [x, y] = spot(d), sd = i % 2 ? 1 : -1, la = q.a + sd * 0.9, L = 10 * u; drawLeaf(p, x + Math.cos(la) * L * 0.5, y + Math.sin(la) * L * 0.5, L, 2.4, la, 0.3, [W[0], W[1], W[2], W[3]]); }
        }
      },
      update(dt) {
        t += dt; const r = at();
        if (!gone && t > WAIT) { gone = true; lights.add(0, 0, Math.min(120, R), W[2], 0.8, 0.4); }
        if (t > WAIT && t < WAIT + RUN) for (let i = 0; i < 3; i++) { const a = Rr.range(0, TAU); ps.spawn(P.STAR, Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * 30, Math.sin(a) * 30 - 20, Rr.range(0.4, 0.8), W[4], Rr.range(0.8, 1.8)); }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (t < WAIT) { softRing(p, 0, 0, 40 * (1 - t / WAIT) + 8, 8, W[3], 0.9); return; }
        const r = at(), u = clamp((t - WAIT) / RUN), k = 1 - smooth(1.05, 1.45, t), th = ((o.torn ? 6 : 4) + R * 0.12 * (1 - u)) * (0.3 + 0.7 * k);
        if (k <= 0 || r < 4) return;
        const torn = o.torn ? (x, y) => Math.abs(noise(Math.atan2(y, x) * 9 + 40, 3)) * 9 + Math.abs(noise(Math.atan2(y, x) * 23 + 80, 5)) * 4 : null, cx = p.toX(0, 0), cy = p.toY(0, 0);
        eachBand(p, 0, 0, Math.max(0, r - th - (torn ? 15 : 0)), r, (x, y, d) => {
          const q = (r - d - (torn ? torn(x - cx, y - cy) : 0)) / th; if (q < 0 || q > 1) return;
          p.blendPx(x, y, q < 0.2 && u < 1 ? WHITE : q < 0.45 ? W[4] : q < 0.75 ? W[3] : W[2], Math.min(1, 1.4 * k));
        });
        softRing(p, 0, 0, r, 10, W[2], 0.55 * k);
        if (o.marks === 'leaf') this.grow(p, r, k);
        else if (o.marks) for (let i = 0; i < 8; i++) for (const back of [0, 0.16]) {   /* the stripes march out with the wave, and halt inside its rim */
          const a = i / 8 * TAU + TAU / 16, f = ease.outBack(clamp((t - WAIT - back) / (RUN + 0.1)), 0.8) * (0.8 - back * 0.8);
          if (f > 0.12) stripe(p, Math.cos(a) * R * f, Math.sin(a) * R * f, a, 8 * Math.min(1, f * 3) * k, W, 1);
        }
        ps.draw(p, 'back');
      },
      draw(p) { ps.draw(p, 'front'); lights.draw(p); },
    };
  },
};
export const reachBox = R => { const r = Math.ceil(R + 18); return [2 * r, 2 * r, r, r]; };

/* h: the hero's height (effect px); (0, 0) at his feet */
export const RALLY_MARK = {
  meta: meta('Rallied', WINDS.royal, 1.1, 150, 280, 250, { h: 120 }),
  create(o) {
    const W = WINDS.royal, R = new Rng(o.seed || 1), h = o.h || 120, ps = new Particles({ rng: R, sparks: [WHITE, W[4], GOLD[3]] }), lights = new Lights(), LAND = 0.2; let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit && t >= LAND) { hit = true; lights.add(0, -h - 14, 44, W[2], 0.9, 0.35); for (let i = 0; i < 16; i++) { const a = R.range(0, TAU), v = R.range(60, 170); ps.spawn(P.SPARK, 0, -h - 14, Math.cos(a) * v, Math.sin(a) * v - 30, R.range(0.2, 0.4), WHITE, 1); } }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        const k = ease.outBack(clamp(t / 0.16)) * (1 - smooth(0.5, 0.95, t)); if (k <= 0) return;
        p.glow(0, 0, 34, W[2], 0.5 * k); softRing(p, 0, 0, 30 * Math.min(1.1, 0.4 + k), 4, W[3], 0.9 * k);
      },
      draw(p) {
        const out = smooth(0.75, 1.05, t);
        for (let i = 0; i < 3; i++) {   /* three stripes, one under the other, dropping in and landing wide */
          const u = clamp((t - i * 0.05) / LAND); if (u <= 0) continue;
          const s = (u < 1 ? 5 + 9 * u : 14 + 4 * Math.max(0, 1 - (t - i * 0.05 - LAND) / 0.12)) * (1 - out), y = -h - 26 + i * 8 - 34 * (1 - ease.inQuad(u)) - 8 * out; if (s < 1) continue;
          for (const pass of [0, 1]) for (let x = -s; x <= s; x += 0.7) for (let q = pass ? 0 : -1; q <= (pass ? 4 : 5); q++) p.dot(x * (pass ? 1 : 1.07), y + Math.abs(x) * 0.55 + q, !pass ? W[0] : t > LAND && t < LAND + 0.07 ? WHITE : q < 1.5 ? GOLD[3] : q < 3 ? W[3] : W[2]);
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
