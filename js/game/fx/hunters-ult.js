/* The Hunter's family acting out their ultimates (Dec 21, after the Warrior's forms): first what she does with her own bow
   or boomerang (render.js POSES plays her attack drawings), then what she started answers her. What each already had and
   he asked for stays (the Hunter's gathering wind, the Ranger's ring of wind, the wind round the Boomerang, the Poacher's
   boiling pools); this adds the cause before them:
   - LOOSE: arrows she looses on an arc from her bow, each a thick streak in her colour with a white core (the recipe of
     Soul drain's streams), landing with a burst: the Ranger's one gold arrow driven into the toughest enemy, where her ring
     opens; the Poacher's three green arrows lobbed high, a trap opening where each lands (game.js hides the ring and the
     pools until then, render.js hideUntil).
   - THROW: the Boomerang's throw: a crescent of green air swept from her hand round to where her blade starts circling.
   Disney's rules: the bow drawn and held, a glint gathering at the arrow (anticipation); the arrows stretched long in
   flight, the bursts squashed flat (squash and stretch); dust, drops and the streak's tail settling after (follow-through);
   a hold before each release, quick flight, slower bursts (timing); every arrow and the throw on a curve (arcs).
   One dot is one world px ('medium'); (0, 0) is the hero's feet. */
import { Particles, Lights, P, Rng, sparkle, clamp, ease, TAU, WHITE, hex } from '../../vendor/pixelfx/core/index.js';
import { WINDS } from './gust.js';
import { disc } from './slam.js';

/* her bow, from her feet: her picture's muzzle (sprites.js ranger [40, 42], about the same in her forms), 2 art px a world px */
export const bowOf = face => [face * 20, -49];
/* when an arrow loosed at `at` with this flight time lands */
export const LOOSE_FLY = 0.32;
const OUT = hex('#1a1008'), GLASS = hex('#c8d8d4');   /* a bottle's outline and its neck */

/* a thick stroke along at(u): a bright rim, a dark heart, a hot core (Soul drain's streams; fx/forms-ult.js has the same) */
export function tape(p, at, n, wid, rim, core, hot) {
  for (const pass of [0, 1, 2]) for (let i = 0; i <= n; i++) {
    const u = i / n, [x, y] = at(u), w = wid(u); if (w <= 0.3) continue;
    if (pass === 0) disc(p, x, y, w + 1, rim);
    else if (pass === 1) disc(p, x, y, w * 0.6, core);
    else if (i) { const [x0, y0] = at((i - 1) / n); p.line(x0, y0, x, y, typeof hot === 'function' ? hot(u) : hot); }   /* hot: a colour, or one per point along it */
  }
}

/* o.shots: [{ to: [x, y], at (s) }]; o.from: the bow; o.tint: WINDS key; o.arc: how high it flies (share of its way) */
export const LOOSE = {
  meta: { name: 'Loosed arrows', size: [480, 400], origin: [240, 260], duration: 1.6, loop: false, fps: 30, options: { shots: [], from: [20, -49], tint: 'gold', arc: 0.25, seed: 4 } },
  create(o) {
    const W = WINDS[o.tint] || WINDS.gold, Rg = new Rng(o.seed || 4), [fx, fy] = o.from || [20, -49], arc = o.arc ?? 0.25;
    const ps = new Particles({ rng: Rg, sparks: [WHITE, W[4], W[3], W[2]] }), lights = new Lights();
    const shots = (o.shots || []).map(s => ({ ...s, landed: false, L: Math.hypot(s.to[0] - fx, s.to[1] - fy) || 1 }));
    const pos = (s, u) => [fx + (s.to[0] - fx) * u, fy + (s.to[1] - fy) * u - Math.sin(u * Math.PI) * s.L * arc];
    let t = 0;
    return {
      update(dt) {
        t += dt;
        for (const s of shots) if (!s.landed && t >= s.at + LOOSE_FLY) {
          s.landed = true; const [x, y] = s.to; lights.add(x, y, 34, W[2], 0.9, 0.25);
          for (let i = 0; i < 14; i++) { const a = -Math.PI / 2 + Rg.range(-1.4, 1.4), v = Rg.range(60, 170); ps.spawn(P.SPARK, x, y, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.18, 0.4), Rg.pick([WHITE, W[4], W[3]]), 1); }
          for (let i = 0; i < 6; i++) { const a = Rg.range(0, TAU), v = Rg.range(20, 50); ps.spawn(P.DUST, x, y, Math.cos(a) * v, Math.sin(a) * v * 0.5, Rg.range(0.3, 0.55), W[1], Rg.range(2, 3.5)); }
        }
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        for (const s of shots) {
          const g = clamp(1 - (s.at - t) / 0.18);   /* a glint gathering at the arrow on her bow */
          if (t < s.at && g > 0) { p.glow(fx, fy, 10, W[3], 0.7 * g); sparkle(p, fx, fy, 3 + 9 * g * g, WHITE, W[3], 1); }
          const u = (t - s.at) / LOOSE_FLY; if (u < 0) continue;
          if (u < 1) {   /* the arrow in flight: a streak, its head bright, its tail thinning behind it */
            const h = o.bottle ? u : ease.inQuad(u) * 0.35 + u * 0.65, tail = Math.max(0, h - (o.bottle ? 0.14 : 0.3)), n = Math.ceil(s.L * (h - tail) / 1.4) + 2;
            tape(p, v => pos(s, tail + (h - tail) * v), n, v => (o.bottle ? 1.6 : 3.2) * v * v + 0.4, W[3], W[1], v => (v > 0.7 ? WHITE : W[4]));
            const [x, y] = pos(s, h);
            if (o.bottle) {   /* a bottle tumbling end over end: its belly, its neck, a glint */
              const r = 3 * (1 + 0.15 * Math.sin(u * 20)), a = u * 14, nx = Math.cos(a), ny = Math.sin(a);
              disc(p, x, y, r + 1, OUT); disc(p, x, y, r, W[2]); p.line(x + nx * r, y + ny * r, x + nx * (r + 4), y + ny * (r + 4), GLASS); disc(p, x - 1, y - 1, 0.4, WHITE);
            } else { p.glow(x, y, 7, W[3], 0.7); disc(p, x, y, 1.6, WHITE); }
          } else {   /* it lands: a flash squashed flat on the floor, a ring of light that does not linger */
            const k = (t - s.at - LOOSE_FLY) / 0.3; if (k < 1) { const [x, y] = s.to; p.ellipse(x, y, 16 * (1 - k) + 3, 4 * (1 - k) + 1, k < 0.3 ? WHITE : W[3]); sparkle(p, x, y - 2, 16 * (1 - k) + 3, WHITE, W[3], 1); }
          }
        }
        ps.draw(p, 'back'); ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* The Boomerang's throw: o.R the circle it flies round her (effect px); o.face; o.lead: where on it the blade starts (rad) */
export const THROW = {
  meta: { name: 'The throw', size: [360, 360], origin: [180, 200], duration: 0.8, loop: false, fps: 30, options: { R: 90, face: -1, lead: 0, seed: 5 } },
  create(o) {
    const W = WINDS.jade, R = o.R || 90, face = o.face || -1, Rg = new Rng(o.seed || 5), [hx, hy] = [face * 22, -46], CY = -12;   /* the circle's middle: his tile's, 12 px above his feet */
    const ps = new Particles({ rng: Rg, sparks: [WHITE, W[4], W[3]] }); let t = 0, out = false;
    const end = o.lead ?? (face > 0 ? 0 : Math.PI);
    /* from her hand, out on a widening curve onto the circle, sweeping round to where the blade begins */
    const at = u => { const a = end - (1 - u) * 2.2, r = R * ease.outCubic(u) + 6 * (1 - u); return [hx * (1 - u) + Math.cos(a) * r * u, hy * (1 - u) + (CY + Math.sin(a) * r) * u]; };
    return {
      update(dt) { t += dt; if (!out && t > 0.08) { out = true; for (let i = 0; i < 12; i++) { const a = Rg.range(0, TAU), v = Rg.range(60, 150); ps.spawn(P.SPARK, hx, hy, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.15, 0.35), Rg.pick([WHITE, W[4]]), 1); } } ps.update(dt); },
      draw(p) {
        if (t < 0.1) { const g = t / 0.1; sparkle(p, hx, hy, 4 + 12 * g, WHITE, W[3], 1); }   /* her hand, the moment it lets go */
        const u = clamp((t - 0.08) / 0.3), tail = clamp((t - 0.25) / 0.4);
        if (u > 0 && tail < u) tape(p, v => at(tail + (u - tail) * v), 60, v => (4 * v + 0.5) * (1 - tail * 0.7), W[3], W[1], v => (v > 0.75 ? WHITE : W[4]));   /* the air swept after it, a crescent */
        ps.draw(p, 'back'); ps.draw(p, 'front');
      },
    };
  },
};
