/* Wind with weight, for the Hunter and her forms (Dec 19: "every hero should have effects as amazing as" the Warlock's and
   the Priest's). What those have and the thin grey wind lacked: one strong colour a hero, a shot the eye can follow from the
   hand to the enemy, something that stays on whoever it hit, and an ultimate whose whole reach shows.
   - WINDS: the colour of each hero's wind: the Hunter's blue gale, her Ranger form's golden one, the Boomerang's jade.
   - gust: the cone of wind a shot drags: a filled, tapering tail with two bands twisting round it (the library Tornado's
     bands, lying along the flight).
   - WIND_HIT: an arrow lands: a pinch, a white cut, three thick blades of wind torn on through the enemy, and a little
     whirlwind left turning round it. The tail it flew on fades behind it.
   - GALE_RING: what the Piercing shot leaves along its whole way: rings of air punched open one after another.
   Disney's rules: the pinch before the cut, the ring small and bright before it opens (anticipation); tails long at the
   start, the flash squashed across the blow (squash and stretch); the whirlwind turns on and thins upward after the hit,
   rings drift and break (follow-through); arrows and cuts fast, the whirl slower (timing); everything turns (arcs). */
import { Particles, Lights, P, Rng, sparkle, ease, clamp, noise, TAU, WHITE, hex } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { along, dirOf, HIT_META } from './shots.js';
import { WRAP } from './floor.js';

const H = s => s.split(' ').map(hex);
/* dark to light, five steps, like the old WIND ramp they replace */
export const WINDS = {
  azure: H('#0c2a66 #1a5cc0 #35a0f4 #8adcff #eafaff'),
  gold: H('#5c2a06 #b8640a #f2a01c #ffd75c #fff8d6'),
  venom: H('#16300a #3f7a14 #7cc422 #c4f04a #f4ffc0'),   /* the Poacher's: not wind but fumes, coiling round whoever she hit */
  teal: H('#06282c #12707a #2cc0b8 #8cf4e4 #effffc'), steel: H('#2a3440 #66758a #aebccc #e2eaf2 #ffffff'),   /* the Rogue's cuts and her knives */
  shade: H('#1a0838 #4a1c94 #8c44ec #c89cff #f6ecff'), acid: H('#241040 #5c2a86 #8fc024 #d4f048 #fbffd4'),   /* the Assassin's, the Toxicologist's (violet poison, not the Poacher's green) */
  blood: H('#3a0408 #9a1420 #e8303a #ff8a78 #ffe6dc'), sand: H('#3e2608 #9a661a #f0b434 #ffe07a #fff8dc'), royal: H('#081c5c #1a4ad0 #3a8cff #98d0ff #f0f8ff'),   /* the Berserker's, the Sentinel's, the Commander's */
  ember: H('#5c1404 #c2361f #ff7a2a #ffc35a #fffbe8'), frost: H('#123a6a #2f86cc #62c8f4 #bfeeff #ffffff'),   /* the Fire Mage's, the Cold Mage's */
  jade: H('#083a26 #108a50 #2fce78 #98f7b6 #effff2'),
  leaf: H('#0e3a10 #2a8c1c #6fe034 #c8ff6a #f8ffdc'), amber: H('#3a1404 #a04a08 #f2821c #ffbc5c #fff0d0'), moon: H('#101c54 #2a50bc #5f94fc #b0d2ff #f2f8ff'),   /* the Druid's and the Naturist's, the Animalic's, the Lunar's */
};
export const windOf = o => WINDS[(o.aim && o.aim.tint) || o.tint] || WINDS.azure;

/* the tail of wind behind a shot whose tip is at (0, 0) flying along a: len long, w its half-width at the widest. k fades it */
export function gust(p, a, len, w, W, t, k = 1) {
  if (len < 3 || k <= 0.02) return;
  const ca = Math.cos(a), sa = Math.sin(a), put = (u, v, c, al) => p.dot(u * ca - v * sa, u * sa + v * ca, c, al);
  p.glowLine(0, 0, -len * 0.75 * ca, -len * 0.75 * sa, w * 2.2, W[2], 0.3 * k);
  for (let u = 0; u < len; u += 0.8) {
    const f = u / len, h = w * Math.min(1, 0.25 + u / (w * 2.5)) * Math.pow(1 - f, 0.75) + noise(u * 0.22 - t * 26, 5) * 0.7;
    for (let v = -h; v <= h; v += 0.8) {
      const e = Math.abs(v) / Math.max(0.5, h), c = e < 0.22 * (1 - f) + 0.08 ? WHITE : e < 0.5 ? W[4] : e < 0.8 ? W[3] : W[2];
      put(-u, v, f > 0.55 && e > 0.4 ? W[2] : c, k * (1 - f * f * f));
    }
  }
  for (const s of [0, Math.PI]) for (let u = 2; u < len * 0.95; u += 0.7) {   /* the two bands twisting round it */
    const f = u / len, ph = u * 0.16 - t * 34 + s, r = w * (0.9 + 1.1 * Math.min(1, f * 2.5)) * (1 - f * 0.45), v = Math.sin(ph) * r;
    const near = Math.cos(ph) > 0; put(-u, v, near ? W[4] : W[1], k * (1 - f)); put(-u, v + 1, near ? W[3] : W[1], k * (1 - f) * 0.8);
  }
}

/* a thick blade of wind: an arc from angle b0 over span, radius rx (ry tall), th px at its middle, thin at both ends */
function arcBlade(p, x, y, rx, ry, b0, span, th, W, k) {
  const n = Math.ceil(Math.abs(span) * Math.max(rx, ry) * 1.2);
  for (let i = 0; i <= n; i++) {
    const f = i / n, b = b0 + span * f, g = th * Math.sin(Math.PI * Math.pow(f, 0.7));
    for (let q = 0; q <= g; q += 0.8) p.dot(x + Math.cos(b) * (rx - q), y + Math.sin(b) * (ry - q * (ry / rx)), q < g * 0.3 ? WHITE : q < g * 0.6 ? W[4] : q < g * 0.85 ? W[3] : W[2], k);
  }
}
/* a little whirlwind standing round something: rings of wind one above the other, wider at the top. front: the near halves */
function whirl(p, h, r, t, W, k, front, way = 1) {
  for (let j = 0; j < 4; j++) {
    const f = j / 3, y = h * 0.42 - h * 0.85 * f, rx = r * (0.62 + 0.38 * f) + Math.sin(t * 9 + j * 1.7) * 1.5, ry = rx * WRAP * 0.62, a0 = way * (t * (13 - j * 1.5) + j * 1.9);
    let was = null;
    for (let i = 0; i <= 26; i++) {
      const u = i / 26, b = a0 - way * u * 4.4, sx = Math.cos(b) * rx, sy = y + Math.sin(b) * ry;
      if ((Math.sin(b) > 0) !== front) { was = null; continue; }
      const al = Math.min(1, k * 1.6 * Math.min(1, (1 - u) * 2.6)) * (front ? 1 : 0.85), c = u < 0.2 ? WHITE : u < 0.5 ? W[4] : W[3], th = Math.max(1, Math.round(4.4 * (1 - u) * Math.min(1, k * 1.5)));   /* solid strokes that thin out, not fade to dots */
      if (was) for (let q = 0; q < th; q++) p.line(was[0], was[1] + q, sx, sy + q, q === 0 ? c : q < th * 0.6 ? W[3] : W[2], al);
      was = [sx, sy];
    }
  }
}

export const WIND_HIT = {
  meta: (() => { const m = HIT_META('Wind hit', WINDS.azure, 0.85); return { ...m, size: [200, 180], origin: [100, 90], options: { ...m.options, tint: 'azure', crit: false, tail: 0, h: 70, whirl: true } }; })(),
  create(o) {
    const R = new Rng(o.seed || 1), W = windOf(o), d = dirOf(o), Z = o.crit ? CRIT_BIG : 1, way = Math.cos(d) >= 0 ? 1 : -1, ps = new Particles({ rng: R, sparks: [WHITE, W[4], W[3]] }), lights = new Lights();
    const AT = 0.035, h = (o.h || 70) * (o.crit ? 1.1 : 1), cuts = [[-0.5, 0], [0.45, 0.03], [0.02, 0.055]].concat(o.crit ? [[-1, 0.07], [0.95, 0.09]] : []);
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit && t >= AT) {
          hit = true; lights.add(0, 0, 46 * Z, W[2], 0.8, 0.28); lights.add(0, 0, 18 * Z, WHITE, 0.8, 0.08);
          for (let i = 0; i < 12 * Z; i++) { const a = d + R.range(-0.55, 0.55), v = R.range(140, 300) * Z; ps.spawn(P.SPARK, 0, R.range(-4, 4), Math.cos(a) * v, Math.sin(a) * v, R.range(0.16, 0.32), WHITE, 1); }
          for (let i = 0; i < 10 * Z; i++) { const a = d + R.range(-0.7, 0.7), v = R.range(50, 150) * Z; ps.spawn(P.DUST, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.3, 0.55), R.pick([W[2], W[3]]), R.range(2, 4)); }
          for (let i = 0; i < 6 * Z; i++) { const a = R.range(0, TAU), v = R.range(20, 60); ps.spawn(P.STAR, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 20, R.range(0.4, 0.7), W[4], R.range(0.8, 1.8)); }
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { if (t > AT && o.whirl !== false) whirl(p, h, 25 * Z * ease.outBack(clamp((t - AT) / 0.16), 1.6), t, W, 1 - clamp((t - 0.42) / 0.4), false, way); },
      draw(p) {
        if (o.tail && t < 0.2) gust(p, d, o.tail * (1 - 0.6 * t / 0.2), 6 * Z * (1 - t / 0.25), W, t, 1 - 0.5 * t / 0.2);   /* the way it came, fading */
        if (t < AT) { p.glow(0, 0, 18, W[3], 0.7); p.ellipse(0, 0, 3, 3, WHITE); return; }
        const s = t - AT;
        if (o.whirl !== false) whirl(p, h, 25 * Z * ease.outBack(clamp(s / 0.16), 1.6), t, W, 1 - clamp((t - 0.42) / 0.4), true, way);
        if (s < 0.09) { const k = 1 - s / 0.09; for (let v = -15 * Z * k; v <= 15 * Z * k; v += 0.7) for (let u = -3 * k; u <= 3 * k; u += 0.7) { const [x, y] = along(d, u * (1 - Math.abs(v) / (15 * Z * k + 0.1)), v); p.dot(x, y, WHITE); } p.glow(0, 0, 30 * Z, W[3], 0.6 * k); }   /* the cut, flat across the blow */
        for (const [off, t0] of cuts) {   /* blades of wind torn on through it, bending as they go */
          const u = clamp((s - t0) / 0.24); if (u <= 0 || u >= 1) continue;
          const go = ease.outCubic(u), [x, y] = along(d + off * 0.5, 30 * Z * go - 14, 0), r = (17 + 12 * go) * Z;
          arcBlade(p, x, y, r, r, d + off - 0.95 * (0.6 + 0.4 * go), 1.9 * (0.6 + 0.4 * go), 5.5 * Z * (1 - u), W, Math.min(1, 2.4 * (1 - u)));
        }
        ps.draw(p, 'front'); lights.draw(p);
        if (o.crit && s < 0.24) sparkle(p, 0, 0, 5 + 20 * (1 - s / 0.24), WHITE, W[3], 1);
      },
    };
  },
};

/* a ring of air punched open by the great arrow, standing across its way; they hang along the whole lane, then drift and
   break into beads. big: a critical shot's */
export const GALE_RING = {
  meta: (() => { const m = HIT_META('Gale ring', WINDS.azure, 0.95); return { ...m, size: [160, 160], origin: [80, 80], options: { ...m.options, tint: 'azure', big: false } }; })(),
  create(o) {
    const R = new Rng(o.seed || 1), W = windOf(o), d = dirOf(o), Z = o.big ? 1.3 : 1, ps = new Particles({ rng: R, sparks: [WHITE, W[4], W[3]] }), turn = R.range(0, TAU), lean = R.range(0.3, 0.42);
    for (let i = 0; i < 8 * Z; i++) { const s = R.sign(), [vx, vy] = along(d, -R.range(10, 60), s * R.range(60, 150)); ps.spawn(P.DUST, 0, 0, vx, vy, R.range(0.35, 0.6), R.pick([W[2], W[3]]), R.range(2, 4)); }
    let t = 0;
    const half = (p, front) => {
      const open = ease.outCubic(clamp(t / 0.22)), r = (8 + 36 * open + 8 * t) * Z, k = 1 - clamp((t - 0.3) / 0.6), th = (front ? 5 : 3) * (1 - 0.75 * clamp(t / 0.7)), n = Math.ceil(r * 5);
      for (let i = 0; i < n; i++) {
        const b = i / n * TAU; if ((Math.cos(b) > 0) !== front) continue;
        if (t > 0.4 && ((i * 7) % 11) < (t - 0.4) * 20) continue;   /* breaking into beads */
        const lit = 0.5 + 0.5 * Math.cos(b * 2 - turn - t * 14);
        for (let q = 0; q < th; q += 0.8) { const [x, y] = along(d, Math.cos(b) * (r - q) * lean + 4 * t, Math.sin(b) * (r - q)); p.dot(x, y, t < 0.06 ? WHITE : q < th * 0.35 ? (lit > 0.55 ? WHITE : W[4]) : q < th * 0.7 ? W[3] : W[2], k * (front ? 1 : 0.7)); }
      }
      if (front && t < 0.3) p.glow(0, 0, r, W[2], 0.35 * (1 - t / 0.3));
    };
    return {
      update(dt) { t += dt; ps.update(dt); },
      drawBack(p) { half(p, false); },
      draw(p) { const [a, b] = along(d, -26, 0), [x, y] = along(d, 26, 0), k = 1 - clamp(t / 0.55); if (k > 0) { p.glowLine(a, b, x, y, 12 * k + 2, W[2], 0.35 * k); for (const v of [-4, 0, 4]) p.line(...along(d, -26, v), ...along(d, 26, v), v ? W[3] : WHITE, k * (v ? 0.6 : 0.9)); } half(p, true); ps.draw(p, 'front'); },
    };
  },
};
