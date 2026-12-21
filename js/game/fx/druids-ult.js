/* The Druid's family acting out their ultimates (Dec 21, after the Rogue's): his staff first (his attack drawings, render.js
   POSES), the power gathering into it, then what it starts. What he asked for stays (the roots holding each enemy, the
   bigger wolf, the thorns erupting, the falling moon); this adds the cause:
   - the Druid's Grasping roots and the Naturist's Bramble spikes: green gathers into the staff and runs down it into the
     floor (fx/mages-ult.js RIME, in green), then roots race over the floor to each enemy or patch (fx/druids.js ROOT_RUN),
     and each is caught as its roots arrive (game.js ROOTS_AT). The big green ring round him is gone.
   - LINK: a stream from his staff to what he calls: the Animalic's wolf (amber: it grows as it lands; the torn ring is
     gone), the Lunar's moon (moonlight up into the sky where it begins to fall).
   Disney's rules: the staff raised and the light gathering (anticipation); the stream long in flight, the flash where it lands
   squashed (squash and stretch); sparks drifting after (follow-through); a gather, a fast stream, a slower fade (timing);
   the stream on a curve (arcs).
   One dot is one world px ('medium'); (0, 0) is the hero's feet. */
import { Particles, Lights, P, Rng, sparkle, clamp, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { WINDS } from './gust.js';
import { disc } from './slam.js';
import { tape } from './hunters-ult.js';

export const LINK_TIME = { wait: 0.18, run: 0.2 };   /* the gather at the staff, the stream's flight */
export const ROOTS_AT = 0.2 + 0.16;   /* when the roots reach an enemy (RIME_TIME, then ROOT_RUN's run) */

/* o.from, o.to: [x, y]; o.tint; o.up: how far it bows up (share of its length) */
export const LINK = {
  meta: { name: 'Link', size: [500, 600], origin: [250, 450], duration: 1, loop: false, fps: 30, options: { from: [20, -50], to: [80, 0], tint: 'amber', up: 0.2, seed: 11 } },
  create(o) {
    const W = WINDS[o.tint] || WINDS.amber, Rg = new Rng(o.seed || 11), [fx, fy] = o.from || [20, -50], [tx, ty] = o.to || [80, 0], L = Math.hypot(tx - fx, ty - fy) || 1, up = o.up ?? 0.2;
    const pos = u => [fx + (tx - fx) * u, fy + (ty - fy) * u - Math.sin(u * Math.PI) * L * up];
    const ps = new Particles({ rng: Rg, sparks: [WHITE, W[4], W[3], W[2]] }), lights = new Lights(); let t = 0, landed = false;
    return {
      update(dt) {
        t += dt;
        if (t < LINK_TIME.wait && Rg.next() < 0.6) { const a = Rg.range(0, TAU), r = Rg.range(10, 18); ps.spawn(P.SPARK, fx + Math.cos(a) * r, fy + Math.sin(a) * r, -Math.cos(a) * r * 5, -Math.sin(a) * r * 5, 0.2, Rg.pick([W[4], W[3]]), 1); }   /* motes drawn into the staff */
        if (!landed && t >= LINK_TIME.wait + LINK_TIME.run) { landed = true; lights.add(tx, ty, 30, W[2], 0.9, 0.3); for (let i = 0; i < 14; i++) { const a = Rg.range(0, TAU), v = Rg.range(40, 120); ps.spawn(P.SPARK, tx, ty, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.2, 0.45), Rg.pick([WHITE, W[4], W[3]]), 1); } }
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        const g = clamp(t / LINK_TIME.wait); if (t < LINK_TIME.wait + 0.1) { p.glow(fx, fy, 6 + 8 * g, W[3], 0.6 * g); sparkle(p, fx, fy, 3 + 10 * g * g, WHITE, W[3], 1); }
        const h = clamp((t - LINK_TIME.wait) / LINK_TIME.run), tail = clamp((t - LINK_TIME.wait - 0.12) / (LINK_TIME.run + 0.25));
        if (h > 0 && tail < 1) {
          tape(p, v => pos(tail + (h - tail) * v), Math.max(10, Math.ceil(L * (h - tail) / 2)), v => (3 * v + 0.6) * (1 - tail * 0.5), W[3], W[1], v => (v > 0.6 ? WHITE : W[4]));
          if (h < 1) { const [x, y] = pos(h); p.glow(x, y, 8, W[3], 0.8); disc(p, x, y, 1.8, WHITE); }
        }
        const k = (t - LINK_TIME.wait - LINK_TIME.run) / 0.3; if (k > 0 && k < 1) { const s = 1 - k; p.ellipse(tx, ty, 14 * s + 2, 6 * s + 1, k < 0.3 ? WHITE : W[3]); sparkle(p, tx, ty, 18 * s + 3, WHITE, W[3], 1); }
        ps.draw(p, 'back'); ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
