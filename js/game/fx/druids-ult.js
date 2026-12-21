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

export const LINK_TIME = { wait: 0.18, run: 0.2 };   /* the gather at the staff, the stream's flight */
export const ROOTS_AT = 0.2 + 0.16;   /* when the roots reach an enemy (RIME_TIME, then ROOT_RUN's run) */

/* each tint's own small symbol riding its stream (Dec 21 night): lying in the stream's way (a), s its size, 3 shades and white */
const plusT = (p, x, y, a, s, W, k) => { for (let i = -s; i <= s; i += 0.6) { const c = Math.abs(i) < 0.7 ? WHITE : Math.abs(i) > s - 1 ? W[2] : W[4]; p.dot(x + i, y, c, k); p.dot(x, y + i, c, k); } };
const diamondT = (p, x, y, a, s, W, k) => { for (let v = -s; v <= s; v += 0.6) for (let u = -s; u <= s; u += 0.6) { const d = Math.abs(u) + Math.abs(v) * 1.4; if (d <= s) p.dot(x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a), d < s * 0.35 ? WHITE : d > s - 1 ? W[2] : W[4], k); } };
const dropT = (p, x, y, a, s, W, k) => { for (let v = -s; v <= s; v += 0.6) for (let u = -s * 1.6; u <= s; u += 0.6) { const r = u < 0 ? s * (1 + u / (s * 1.6)) * 0.9 : Math.sqrt(Math.max(0, s * s - u * u)); if (Math.abs(v) <= r) p.dot(x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a), u > 0 && v < 0 && Math.abs(v) < r * 0.6 ? WHITE : Math.abs(v) > r - 1 ? W[2] : W[3], k); } };
const moonT = (p, x, y, a, s, W, k) => { for (let v = -s; v <= s; v += 0.6) for (let u = -s; u <= s; u += 0.6) { const d = Math.hypot(u, v), e = Math.hypot(u + s * 0.5, v - s * 0.2); if (d <= s && e > s * 0.8) p.dot(x + u, y + v, d > s - 1 ? W[2] : e < s * 0.8 + 1 ? WHITE : W[4], k); } };
const starT = (p, x, y, a, s, W, k) => sparkle(p, x, y, s * 1.4, WHITE, W[3], k);
const fangT = (p, x, y, a, s, W, k) => { for (const sd of [-1, 1]) for (let q = 0; q <= s; q += 0.5) { const w = (1 - q / s) * 1.6; for (let v = -w; v <= w; v += 0.5) { const u = -q + s * 0.4, vv = sd * s * 0.45 + v + sd * q * 0.2; p.dot(x + u * Math.cos(a) - vv * Math.sin(a), y + u * Math.sin(a) + vv * Math.cos(a), Math.abs(v) < 0.6 ? WHITE : W[3], k); } } };
export const TOKEN = { gold: plusT, sand: diamondT, ember: diamondT, blood: dropT, venom: dropT, moon: moonT, azure: starT, amber: fangT };

/* o.from, o.to: [x, y]; o.tint; o.up: how far it bows up (share of its length).
   Dec 21 night (CLOUD-TASKS 2, "fluid like Soul drain"): no longer a ribbon of one width: a living stream that bends and sways,
   swells and thins as waves run down it, wider in the middle of its flight; three layers at their own pace (the body's
   waves, bright dashes riding it quicker near the end, the tint's own symbol carried along it); its head a white-hot bead. */
export const LINK = {
  meta: { name: 'Link', size: [500, 600], origin: [250, 450], duration: 1, loop: false, fps: 30, options: { from: [20, -50], to: [80, 0], tint: 'amber', up: 0.2, seed: 11 } },
  create(o) {
    const W = WINDS[o.tint] || WINDS.amber, Rg = new Rng(o.seed || 11), [fx, fy] = o.from || [20, -50], [tx, ty] = o.to || [80, 0], L = Math.hypot(tx - fx, ty - fy) || 1, up = o.up ?? 0.2;
    const nx = -(ty - fy) / L, ny = (tx - fx) / L, side = Rg.sign(), ph = Rg.range(0, TAU), token = TOKEN[o.tint] || plusT;
    let t = 0, landed = false;
    const pos = u => { const b = side * Math.sin(u * Math.PI) * Math.min(26, L * 0.16) * Math.sin(t * 7 + ph + u * 3);   /* it sways, the bend running down it */
      return [fx + (tx - fx) * u + nx * b, fy + (ty - fy) * u - Math.sin(u * Math.PI) * L * up + ny * b]; };
    const ps = new Particles({ rng: Rg, sparks: [WHITE, W[4], W[3], W[2]] }), lights = new Lights();
    return {
      update(dt) {
        t += dt;
        if (t < LINK_TIME.wait && Rg.next() < 0.6) { const a = Rg.range(0, TAU), r = Rg.range(10, 18); ps.spawn(P.SPARK, fx + Math.cos(a) * r, fy + Math.sin(a) * r, -Math.cos(a) * r * 5, -Math.sin(a) * r * 5, 0.2, Rg.pick([W[4], W[3]]), 1); }   /* motes drawn into the staff */
        if (!landed && t >= LINK_TIME.wait + LINK_TIME.run) { landed = true; lights.add(tx, ty, 30, W[2], 0.9, 0.3); for (let i = 0; i < 14; i++) { const a = Rg.range(0, TAU), v = Rg.range(40, 120); ps.spawn(P.SPARK, tx, ty, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.2, 0.45), Rg.pick([WHITE, W[4], W[3]]), 1); } }
        const h = clamp((t - LINK_TIME.wait) / LINK_TIME.run), tail = clamp((t - LINK_TIME.wait - 0.12) / (LINK_TIME.run + 0.25));
        if (h > tail && Rg.chance(0.5)) { const [x, y] = pos(tail + (h - tail) * Rg.next()); ps.spawn(P.MOTE, x, y, Rg.range(-12, 12), -Rg.range(8, 24), Rg.range(0.2, 0.4), Rg.pick([W[3], W[4]]), 0.9); }   /* flecks shed as it flows */
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        const g = clamp(t / LINK_TIME.wait); if (t < LINK_TIME.wait + 0.1) { p.glow(fx, fy, 6 + 8 * g, W[3], 0.6 * g); sparkle(p, fx, fy, 3 + 10 * g * g, WHITE, W[3], 1); }
        const h = clamp((t - LINK_TIME.wait) / LINK_TIME.run), tail = clamp((t - LINK_TIME.wait - 0.12) / (LINK_TIME.run + 0.25));
        if (h > 0 && tail < 1) {
          const n = Math.max(10, Math.ceil(L * (h - tail) / 1.6)), breathe = 1 + 0.2 * Math.sin(t * 11 + ph);
          const wid = u => { const v = (u - tail) / Math.max(1e-3, h - tail); return (1.2 + 2.6 * Math.sin(Math.PI * Math.min(1, v * 1.1)) + 0.8 * Math.sin(u * 20 - t * 26)) * breathe * (1 - tail * 0.6); };   /* swells and thins as waves run down it */
          for (const pass of [0, 1, 2]) for (let i = 0; i <= n; i++) {
            const u = tail + (h - tail) * i / n, [x, y] = pos(u), w = wid(u); if (w <= 0.4) continue;
            if (pass === 0) p.disc(x, y, w + 1, W[2], 0.9); else if (pass === 1) p.disc(x, y, w * 0.7, W[3], 1); else if (w > 1.8) p.disc(x, y, w * 0.3, u > 0.55 ? WHITE : W[4], 1);
          }
          for (let i = 0; i < 5; i++) {   /* bright dashes riding it, quicker as they near the end */
            const u = tail + (h - tail) * Math.pow((t * 2.2 + i / 5 + ph) % 1, 1.5), [x, y] = pos(u), [x2, y2] = pos(Math.max(tail, u - 0.06));
            p.line(x2, y2, x, y, W[4], 0.9); p.glow(x, y, 4, W[3], 0.35);
          }
          for (let i = 0; i < 2; i++) {   /* the tint's own symbol carried along it, turning as it rides */
            const v = (t * 1.6 + i * 0.5) % 1, u = tail + (h - tail) * Math.pow(v, 1.4); if (h - tail < 0.15) continue;
            const [x, y] = pos(u), [x2, y2] = pos(Math.min(1, u + 0.02)), sz = 3.6 + 1.4 * Math.sin(v * Math.PI), ka = Math.min(1, Math.sin(v * Math.PI) * 1.6); if (ka < 0.1) continue;
            p.disc(x, y, sz + 2.2, W[0], 0.85 * ka); p.glow(x, y, sz + 6, W[3], 0.4 * ka); token(p, x, y, Math.atan2(y2 - y, x2 - x), sz, W, ka);   /* on a dark bead of its own, so it reads over the bright stream */
          }
          if (h < 1) { const [x, y] = pos(h); p.glow(x, y, 9, W[3], 0.8); disc(p, x, y, 2.2, WHITE); }   /* the head, white-hot */
        }
        const k = (t - LINK_TIME.wait - LINK_TIME.run) / 0.3; if (k > 0 && k < 1) { const s = 1 - k; p.ellipse(tx, ty, 14 * s + 2, 6 * s + 1, k < 0.3 ? WHITE : W[3]); sparkle(p, tx, ty, 18 * s + 3, WHITE, W[3], 1); }
        ps.draw(p, 'back'); ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
