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
import { eachBand, softRing, wideDisc } from './wide.js';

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
/* the hero's own symbol, lying flat on the floor at (x, y), facing along a (out from the middle), s its size, in 3 flat shades
   and a white hot spot (Dec 21 night, after the Incantation circle's plus signs riding its ring) */
function crescent(p, x, y, a, s, C, k) {   /* the Lunar's moon, horns pointing along the rim */
  const ca = Math.cos(a), sa = Math.sin(a), o = s * 0.45;
  for (let v = -s; v <= s; v += 0.6) for (let u = -s; u <= s; u += 0.6) {
    const d = Math.hypot(u, v); if (d > s) continue; const e = Math.hypot(u + o, v); if (e < s * 0.82) continue;
    p.dot(x + u * ca - v * sa, y + u * sa + v * ca, d > s - 1 ? C[2] : e < s * 0.82 + 1.2 ? WHITE : u > s * 0.4 ? C[4] : C[3], k);
  }
}
export function fang(p, x, y, a, s, C, k) {   /* the Berserker's: three claw rakes, torn across the rim */
  const ca = Math.cos(a), sa = Math.sin(a);
  for (const off of [-0.55, 0, 0.55]) for (let q = -s; q <= s; q += 0.5) { const w = 1.4 * (1 - Math.abs(q) / s) + 0.4; for (let v = -w; v <= w; v += 0.5) { const u = off * s + v + q * 0.25, tv = q; p.dot(x + u * ca - tv * sa, y + u * sa + tv * ca, Math.abs(v) < 0.6 ? (Math.abs(q) < s * 0.4 ? WHITE : C[4]) : C[2], k); } }
}
const SYMBOL = { royal: (p, x, y, a, s, C, k) => stripe(p, x - Math.cos(a) * s * 0.3, y - Math.sin(a) * s * 0.3, a, s, C, k), moon: crescent, blood: fang,
  leaf: (p, x, y, a, s, C, k) => drawLeaf(p, x, y, s * 2, s * 0.55, a + Math.PI / 2, 0.3, [C[0], C[1], C[2], C[3]], k) };
/* R: the reach (effect px); tint: 'royal', 'moon', 'blood' or 'leaf'; marks: the hero's symbol riding the rim ('leaf': roots
   running out under it); torn: a ragged edge.
   Dec 21 night (CLOUD-TASKS 1: "no plain hoop"): built like the lightning surge and the Incantation circle: light gathers, a
   white-hot band runs out over a lit floor, then a crisp dotted rim holds at the reach with the hero's symbol riding it,
   turning slowly, each symbol stamped as the band passes its spot. */
export const REACH = {
  meta: meta('An ultimate\'s reach', WINDS.royal, 1.5, 480, 480, 240, { R: 220, tint: 'royal', marks: true, torn: false }),
  create(o) {
    const W = WINDS[o.tint] || WINDS.royal, Rr = new Rng(o.seed || 1), ps = new Particles({ rng: Rr, sparks: [WHITE, W[4], W[3]] }), R = o.R || 220, WAIT = 0.08, RUN = 0.42, lights = new Lights(); let t = 0, gone = false;
    const at = () => R * ease.outCubic(clamp((t - WAIT) / RUN));
    const roots = o.marks === 'leaf' ? Array.from({ length: 9 }, (_, i) => ({ a: i / 9 * TAU + Rr.range(-0.12, 0.12), ph: Rr.range(0, TAU), bend: Rr.range(-0.25, 0.25) })) : [];
    const sym = SYMBOL[o.tint] || SYMBOL.royal, N = Math.max(6, Math.min(12, Math.round(R * TAU / 110))), turn = Rr.range(0, TAU);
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
        if (t > WAIT && t < WAIT + RUN) for (let i = 0; i < 2; i++) { const a = Rr.range(0, TAU); ps.spawn(P.STAR, Math.cos(a) * r, Math.sin(a) * r, Math.cos(a) * 40, Math.sin(a) * 40 - 20, Rr.range(0.3, 0.6), W[4], Rr.range(0.8, 1.6)); }   /* thrown off the band on arcs */
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (t < WAIT) { softRing(p, 0, 0, 40 * (1 - t / WAIT) + 8, 8, W[3], 0.9); p.glow(0, 0, 16, W[3], 0.7 * t / WAIT); return; }   /* light drawn in first */
        const r = at(), u = clamp((t - WAIT) / RUN), k = 1 - smooth(1.05, 1.45, t), hot = 1 - smooth(WAIT, WAIT + RUN + 0.15, t);
        if (k <= 0 || r < 4) return;
        wideDisc(p, 0, 0, r, W[2], (0.1 + 0.16 * hot) * k);   /* the lit floor inside, as the lightning's tint */
        if (u < 1) {   /* the band running out: thick and white-hot at first, thinning as it slows (stretch, then settle) */
          const th = (4 + R * 0.1 * (1 - u)) * (1 - 0.6 * u), torn = o.torn ? (x, y) => Math.abs(noise(Math.atan2(y, x) * 9 + 40, 3)) * 9 + Math.abs(noise(Math.atan2(y, x) * 23 + 80, 5)) * 4 : null, cx = p.toX(0, 0), cy = p.toY(0, 0);
          eachBand(p, 0, 0, Math.max(0, r - th - (torn ? 15 : 0)), r, (x, y, d) => {
            const q = (r - d - (torn ? torn(x - cx, y - cy) : 0)) / th; if (q < 0 || q > 1) return;
            p.blendPx(x, y, q < 0.25 && u < 0.6 ? WHITE : q < 0.5 ? W[4] : q < 0.8 ? W[3] : W[2], (1 - u * 0.7) * k);
          });
        }
        const m = Math.round(r * TAU / 1.2), e = t < WAIT + RUN + 0.2 ? 1 : k;   /* the crisp dotted rim (the lightning's), exactly at the reach */
        for (let i = 0; i < m; i++) { const a = i / m * TAU, c = Math.cos(a), s = Math.sin(a), ragged = o.torn ? Math.abs(noise(a * 9 + 40, 3)) * 3 : 0; for (let j = 0; j < 4; j++) p.dot(c * (r - ragged - j * 1.2), s * (r - ragged - j * 1.2), j === 0 ? WHITE : j === 1 ? W[4] : j === 2 ? W[3] : W[2], (1 - j / 6) * e); }
        softRing(p, 0, 0, r, 12, W[2], (0.35 + 0.3 * hot) * k);
        if (o.marks === 'leaf') this.grow(p, r, k);
        else if (o.marks !== false) {   /* the symbols ride the band out, then turn slowly on the rim; each beats as it lands */
          const spin = turn + 0.35 * Math.max(0, t - WAIT - RUN), land = ease.outBack(clamp((t - WAIT) / (RUN * 0.6)), 2.2);
          for (let i = 0; i < N; i++) {
            const a = spin + i / N * TAU, tw = 0.8 + 0.2 * Math.sin(t * 5 + i * 1.7), s = (7.5 + Math.min(5, R / 50)) * land * (u < 1 ? 0.7 + 0.3 * u : 1), rr = r - s - 4;
            if (s > 1) { p.glow(Math.cos(a) * rr, Math.sin(a) * rr, s * 1.6, W[2], 0.35 * k); sym(p, Math.cos(a) * rr, Math.sin(a) * rr, a + Math.PI / 2, s, W, tw * k); }
          }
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
      /* Dec 21 night (CLOUD-TASKS 3): the Commander's banner over the head, not three stripes: it drops in on its pole, lands
         with a squash, its cloth waves (each column a little later than the one by the pole), his gold chevron on it */
      draw(p) {
        const out = smooth(0.75, 1.05, t), u = clamp(t / LAND); if (out >= 1) return;
        const drop = 30 * (1 - ease.inQuad(u)), sq = t > LAND ? 1 + 0.35 * Math.max(0, 1 - (t - LAND) / 0.1) * Math.sin((t - LAND) / 0.1 * Math.PI) : 1 - 0.15 * u;
        const base = -h - 8 - drop - 6 * out, poleH = 30 / sq, fw = 18 * Math.sqrt(sq) * (1 - out * 0.5), fh = 13 / Math.sqrt(sq), top = base - poleH, flash = t > LAND && t < LAND + 0.07, k = 1 - out;
        for (let y = top - 2; y <= base; y++) { p.dot(-1, y, W[0], k); p.dot(0, y, y < top + 2 ? WHITE : GOLD[3], k); p.dot(1, y, GOLD[2], k); p.dot(2, y, W[0], k); }   /* the pole, a gold knob on top */
        p.disc(0.5, top - 2, 1.8, GOLD[3], k); p.dot(0, top - 3, WHITE, k);
        for (let x = 0; x <= fw; x += 0.7) {
          const f = x / fw, wave = Math.sin(x * 0.42 - t * 11) * 2.2 * f + 1.2 * f, y0 = top + wave, tail = f > 0.82 ? (f - 0.82) / 0.18 * fh * 0.45 : 0;   /* a swallowtail at its end */
          for (let y = -1; y <= fh + 1; y++) {
            const yy = y0 + y; if (tail && Math.abs(y - fh / 2) < tail) continue;
            const edge = y < 0 || y > fh || x + 0.7 > fw, cx = x - fw * 0.22 - Math.abs(y - fh / 2) * 0.9, chev = cx >= 0 && cx < 3.6 && x < fw * 0.75;
            p.dot(2.5 + x, yy, edge ? W[0] : flash ? WHITE : chev ? GOLD[3] : y < fh * 0.3 ? W[3] : y > fh * 0.75 ? W[1] : W[2], k);
          }
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
