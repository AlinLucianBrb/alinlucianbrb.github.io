/* The Cold Mage's Blizzard as a nova (Dec 15: "a white nova from its feet that sends out a wave and freezes everyone
   touched by the wave"), after the library's Frost nova (ice/frost-nova.js): its spinning snowflake, its rings of ice
   crystals (core crystal) standing up where the frost passes, and the frost crust on the floor. The wave keeps the
   rules' pace (o.speed, effect px/s, after o.wait s: ultimates.js NOVA_SPEED) out to o.R, the far corner of the map; it
   is played on a canvas the size of the board (game.js), so it covers the whole map.
   Disney's rules: frost spirals in to a snowflake spinning up at her feet, which squeezes and flashes before the wave
   leaves (anticipation); the crystals shoot up past their height and settle (squash and stretch); they stand a moment,
   then melt back into the floor and the crust fades behind the wave (follow-through); the wave quick and even, the
   crystals' melt slow (timing); motes spiral in and snow drifts down on curves (arcs). */
import { Particles, Lights, P, Rng, crystal, noise, clamp, ease, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { snowflake, flakeDesign } from '../../vendor/pixelfx/fx/ice/_lib.js';
import { ICE } from './shots.js';
import { eachBand, softRing } from './wide.js';

const RAMP = ['#2c58aa', '#3a8bd8', '#62c8f4', '#a6ecff', '#dcfbff', '#ffffff'];   /* the library's ice, its two darkest dropped so the crystals read on grass */
const TORN = Array.from({ length: 1441 }, (_, i) => Math.abs(noise(i * 0.175 + 200, 7)) * 0.45);   /* how deep the wave's back is torn, by quarter degrees (worked out once: it is read for every pixel) */
const STAND = 0.45, MELT = 0.5;

export const FROST_NOVA = {
  meta: { name: 'Frost nova', size: [400, 300], origin: [200, 150], duration: 3, loop: false, fps: 30, options: { R: 300, speed: 1400, wait: 0.2, seed: 1 } },
  create(o) {
    const Rg = new Rng(o.seed || 1), R = o.R || 300, SP = o.speed || 1400, WAIT = o.wait ?? 0.2, END = WAIT + R / SP;
    const ps = new Particles({ rng: Rg, haze: ICE[4] }), lights = new Lights(), design = flakeDesign(Rg);
    /* the crystals: scattered over the whole reach, each standing up as the wave passes it */
    const shards = Array.from({ length: Math.round(Math.min(170, R * 0.24)) }, () => { const a = Rg.range(0, TAU), d = Math.sqrt(Rg.range(0.004, 1)) * R; return { x: Math.cos(a) * d, y: Math.sin(a) * d, d, h: Rg.range(13, 30) * (d < 60 ? 1.4 : 1), w: Rg.range(6, 11), lean: Rg.range(-2, 2), glint: Rg.chance(0.3) }; }).sort((a, b) => a.y - b.y);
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
          const TH = 40 * fade * Math.min(1, r / 60), cx = p.toX(0, 0), cy = p.toY(0, 0);   /* Dec 20: a thick wave, its back torn like drifting snow */
          if (fade > 0 && r < R + 4) eachBand(p, 0, 0, Math.max(0, r - TH), r, (sx, sy, d) => { let q = (r - d) / TH; if (q > 0.22) q += TORN[(Math.atan2(sy - cy, sx - cx) * 57.3 + 180) * 4 | 0] || 0; if (q < 1) p.blendPx(sx, sy, q < 0.28 ? WHITE : q < 0.5 ? ICE[6] : q < 0.72 ? ICE[5] : ICE[4], 1); });   /* the wave: a white band, frost blue behind it */
          if (fade > 0 && r < R + 4) { softRing(p, 0, 0, Math.min(r, R), 14, ICE[5], 0.6 * fade); }
          for (const s of shards) {   /* a crust round each crystal's foot */
            const age = (t - WAIT) - s.d / SP; if (age < 0) continue;
            const a = Math.min(1, age / 0.1) * (1 - clamp((age - STAND) / (MELT + 0.2)));   /* it draws in as it melts */
            if (a > 0.1) { p.ellipse(s.x, s.y, s.w * 1.4 * a, s.w * 0.65 * a, ICE[4]); p.ellipse(s.x, s.y, s.w * 0.9 * a, s.w * 0.4 * a, ICE[6]); }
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
        for (const s of shards) {   /* the crystals: up past their height as the front passes, a moment standing, then melting down */
          const age = (t - WAIT) - s.d / SP; if (age < 0) continue;
          const up = age < 0.12 ? ease.outBack(age / 0.12, 2.4) : 1, melt = clamp((age - STAND) / MELT), h = s.h * up * (1 - melt);
          if (h >= 1.5) crystal(p, s.x, s.y, h, s.w * (1 - melt * 0.4), s.lean, RAMP, { glint: s.glint && age < 0.3 ? 0.5 : -1 });
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
