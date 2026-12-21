/* The Cold Mage's Blizzard as a nova (Dec 15: "a white nova from its feet that sends out a wave and freezes everyone
   touched by the wave"), after the library's Frost nova (ice/frost-nova.js): its spinning snowflake, its rings of ice
   crystals (core crystal) standing up where the frost passes, and the frost crust on the floor. The wave keeps the
   rules' pace (o.speed, effect px/s, after o.wait s: ultimates.js NOVA_SPEED) out to o.R, the far corner of the map; it
   is played on a canvas the size of the board (game.js), so it covers the whole map.
   Disney's rules: frost spirals in to a snowflake spinning up at her feet, which squeezes and flashes before the wave
   leaves (anticipation); the crystals shoot up past their height and settle (squash and stretch); they stand a moment,
   then melt back into the floor and the crust fades behind the wave (follow-through); the wave quick and even, the
   crystals' melt slow (timing); motes spiral in and snow drifts down on curves (arcs).
   Dec 21 night (CLOUD-TASKS 6, like the totem breath he picked): all of it flat on the floor now: the wave is 3 flat,
   see-through shades with hard steps and a crisp dotted rim at its front (the lightning surge's), and many small ice bits (the breath's diamonds) popping up white as the front passes, glinting, then
   winking out; no crystals standing up out of the flat frost. */
import { Particles, Lights, P, Rng, noise, clamp, ease, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { snowflake, flakeDesign } from '../../vendor/pixelfx/fx/ice/_lib.js';
import { ICE } from './shots.js';
import { eachBand, softRing } from './wide.js';

const RAMP = ['#2c58aa', '#3a8bd8', '#62c8f4', '#a6ecff', '#dcfbff', '#ffffff'];   /* the library's ice, its two darkest dropped so the crystals read on grass */
const TORN = Array.from({ length: 1441 }, (_, i) => Math.abs(noise(i * 0.175 + 200, 7)) * 0.45);   /* how deep the wave's back is torn, by quarter degrees (worked out once: it is read for every pixel) */

export const FROST_NOVA = {
  meta: { name: 'Frost nova', size: [400, 300], origin: [200, 150], duration: 3, loop: false, fps: 30, options: { R: 300, speed: 1400, wait: 0.2, seed: 1 } },
  create(o) {
    const Rg = new Rng(o.seed || 1), R = o.R || 300, SP = o.speed || 1400, WAIT = o.wait ?? 0.2, END = WAIT + R / SP;
    const ps = new Particles({ rng: Rg, haze: ICE[4] }), lights = new Lights(), design = flakeDesign(Rg);
    const bits = Array.from({ length: Math.round(Math.min(520, R * 0.75)) }, () => { const a = Rg.range(0, TAU), d = Math.sqrt(Rg.range(0.002, 1)) * R; return { x: Math.cos(a) * d, y: Math.sin(a) * d, d, s: Rg.chance(0.3) ? 2 : 1, ph: Rg.range(0, 1), life: Rg.range(0.5, 0.8), up: Rg.range(3, 7) }; });   /* the breath's small ice bits */
    let t = 0, went = false;
    return {
      update(dt) {
        t += dt;
        if (t < WAIT) for (let i = 0; i < 3; i++) { const a = Rg.range(0, TAU), r = Rg.range(30, 50), tw = 1.4; ps.spawn(P.MOTE, Math.cos(a) * r, Math.sin(a) * r * 0.6 - 10, (-Math.cos(a) - Math.sin(a) * tw) * r * 4, (-Math.sin(a) + Math.cos(a) * tw) * r * 2.4, 0.2, Rg.pick([ICE[6], WHITE]), 1); }
        if (!went && t >= WAIT) { went = true; lights.add(0, -10, 80, ICE[5], 1, 0.4); lights.add(0, -10, 30, WHITE, 1, 0.12); }
        const r = (t - WAIT) * SP;
        if (t > WAIT && t < END) for (let i = 0; i < 6; i++) { const a = Rg.range(0, TAU); ps.spawn(P.FLAKE, Math.cos(a) * r, Math.sin(a) * r - Rg.range(4, 20), Rg.range(-10, 10), Rg.range(5, 20), Rg.range(0.5, 0.9), Rg.pick([ICE[6], WHITE, ICE[5]]), Rg.range(1, 2)); }   /* snow thrown up by the front, drifting down */
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        const r = (t - WAIT) * SP;
        if (t > WAIT) {
          /* the frost left on the floor behind the front: dithered crust, thinning further back, fading after */
          const fade = 1 - clamp((t - END) / 0.6);
          const TH = 56 * fade * Math.min(1, r / 60), cx = p.toX(0, 0), cy = p.toY(0, 0);   /* Dec 20: a thick wave, its back torn like drifting snow */
          if (fade > 0 && r < R + 4) eachBand(p, 0, 0, Math.max(0, r - TH), r, (sx, sy, d) => { let q = (r - d) / TH; if (q > 0.22) q += TORN[(Math.atan2(sy - cy, sx - cx) * 57.3 + 180) * 4 | 0] || 0; if (q < 1) { const st = q < 0.22 ? 0 : q < 0.5 ? 1 : q < 0.76 ? 2 : 3; p.blendPx(sx, sy, [WHITE, ICE[6], ICE[5], ICE[4]][st], [0.85, 0.72, 0.55, 0.38][st]); } });   /* the wave: 3 flat see-through shades with hard steps, white at its front */
          if (fade > 0 && r < R + 4) {   /* the crisp dotted rim at the front (the lightning surge's), only where it is in the picture */
            const q = Math.min(r, R), m = Math.round(q * TAU / 1.2), x0 = p.ox - cx - 2, x1 = p.ox + p.w - cx + 2, y0 = p.oy - cy - 2, y1 = p.oy + p.h - cy + 2;
            for (let i = 0; i < m; i++) { const a = i / m * TAU, c = Math.cos(a), sn = Math.sin(a), X = c * q, Y = sn * q; if (X < x0 || X > x1 || Y < y0 || Y > y1) continue; for (let k = 0; k < 4; k++) p.dot(c * (q - k * 1.2), sn * (q - k * 1.2), k === 0 ? WHITE : k < 2 ? ICE[6] : ICE[5], (1 - k / 5) * fade); }
            softRing(p, 0, 0, q, 14, ICE[5], 0.5 * fade);
          }
        }
        ps.draw(p, 'back');
      },
      draw(p) {
        if (t < WAIT + 0.35) {   /* the snowflake spinning up at her feet, squeezing before the wave leaves */
          const u = t / WAIT, sz = t < WAIT ? 6 + 22 * ease.outCubic(u) * (u > 0.8 ? 1 - (u - 0.8) * 1.5 : 1)  : 26 * (1 + (t - WAIT) * 2.5), a = t < WAIT ? 1 : 1 - (t - WAIT) / 0.35;
          snowflake(p, 0, -12, sz, t * 9, design, ICE, { a, hot: t > WAIT * 0.8 && t < WAIT + 0.08 ? 1 : 0 });
          p.glow(0, -12, sz * 2.4, ICE[5], 0.5 * a);
        }
        for (const b of bits) {   /* the ice bits: white as the front passes, a little hop (an arc), glinting, winking out */
          const age = (t - WAIT) - b.d / SP; if (age < 0 || age > b.life) continue;
          const k = age / b.life; if (k > 0.8 && (age * 30) % 2 < 1) continue;
          const x = b.x, y = b.y - b.up * Math.sin(Math.PI * Math.min(1, k * 2.2)) * 0.6, s2 = b.s, c = age < 0.06 ? WHITE : ICE[6];
          p.dot(x, y + 1, ICE[2]); p.dot(x, y - s2, c); p.dot(x - s2, y, ICE[5]); p.dot(x + s2, y, ICE[5]); p.dot(x, y + s2 - 1 + (s2 > 1 ? 1 : 0), ICE[4]); p.dot(x, y, c);
          if (Math.sin((age * 3 + b.ph) * TAU) > 0.85) { p.dot(x, y - s2 - 1, WHITE); p.dot(x - s2 - 1, y, WHITE); p.dot(x + s2 + 1, y, WHITE); }
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
