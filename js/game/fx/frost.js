/* The Cold Mage's Blizzard as a nova (Dec 15: "a white nova from its feet that sends out a wave and freezes everyone
   touched by the wave"), after the library's Frost nova (ice/frost-nova.js): its spinning snowflake, its rings of ice
   crystals (core crystal) standing up where the frost passes, and the frost crust on the floor. The wave keeps the
   rules' pace (o.speed, effect px/s, after o.wait s: ultimates.js NOVA_SPEED) out to o.R, the far corner of the map; it
   is played on a canvas the size of the board (game.js), so it covers the whole map.
   Disney's rules: frost spirals in to a snowflake spinning up at her feet, which squeezes and flashes before the wave
   leaves (anticipation); the crystals shoot up past their height and settle (squash and stretch); they stand a moment,
   then melt back into the floor and the crust fades behind the wave (follow-through); the wave quick and even, the
   crystals' melt slow (timing); motes spiral in and snow drifts down on curves (arcs). */
import { Particles, Lights, P, Rng, crystal, clamp, ease, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { snowflake, flakeDesign } from '../../vendor/pixelfx/fx/ice/_lib.js';
import { ICE } from './shots.js';

const RAMP = ['#2c58aa', '#3a8bd8', '#62c8f4', '#a6ecff', '#dcfbff', '#ffffff'];   /* the library's ice, its two darkest dropped so the crystals read on grass */
const STAND = 0.45, MELT = 0.5;

export const FROST_NOVA = {
  meta: { name: 'Frost nova', size: [400, 300], origin: [200, 150], duration: 3, loop: false, fps: 30, options: { R: 300, speed: 1400, wait: 0.2, seed: 1 } },
  create(o) {
    const Rg = new Rng(o.seed || 1), R = o.R || 300, SP = o.speed || 1400, WAIT = o.wait ?? 0.2, END = WAIT + R / SP;
    const ps = new Particles({ rng: Rg, haze: ICE[4] }), lights = new Lights(), design = flakeDesign(Rg);
    /* the crystals: scattered over the whole reach, each standing up as the wave passes it */
    const shards = Array.from({ length: Math.round(Math.min(260, R * 0.35)) }, () => { const a = Rg.range(0, TAU), d = Math.sqrt(Rg.range(0.004, 1)) * R; return { x: Math.cos(a) * d, y: Math.sin(a) * d, d, h: Rg.range(6, 14) * (d < 60 ? 1.6 : 1), w: Rg.range(3, 6), lean: Rg.range(-2, 2), glint: Rg.chance(0.3) }; }).sort((a, b) => a.y - b.y);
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
          const back = Math.min(r, 70), fade = 1 - clamp((t - END) / 0.6);
          const BAND = [WHITE, WHITE, ICE[7], ICE[6], ICE[6], ICE[5], ICE[5], ICE[4]];
          if (fade > 0 && r < R + 4) for (let k = 0; k < BAND.length; k++) {   /* the wave: a white band, frost blue behind it */
            const rr = r - k * 1.5, n = Math.max(32, Math.round(rr * TAU / 1.1));
            if (rr <= 0) continue;
            for (let i = 0; i < n; i++) { const a = i / n * TAU; p.dot(Math.cos(a) * rr, Math.sin(a) * rr, BAND[k], (1 - k / BAND.length * 0.6) * fade); }
          }
          if (fade > 0 && r < R + 4) { p.glowRing(0, 0, Math.min(r, R), 14, ICE[5], 0.6 * fade); p.glowRing(0, 0, Math.min(r, R), 5, WHITE, 0.4 * fade); }
          for (const s of shards) {   /* a crust round each crystal's foot */
            const age = (t - WAIT) - s.d / SP; if (age < 0) continue;
            const a = (1 - clamp((age - STAND) / (MELT + 0.4))) * 0.55;
            if (a > 0) p.ellipse(s.x, s.y, s.w * 1.3, s.w * 0.5, ICE[5], a);
          }
          if (back > 0 && r < R) p.glowRing(0, 0, r - back * 0.5, back * 0.5, ICE[4], 0.12);
        }
        ps.draw(p, 'back');
      },
      draw(p) {
        if (t < WAIT + 0.35) {   /* the snowflake spinning up at her feet, squeezing before the wave leaves */
          const u = t / WAIT, sz = t < WAIT ? 4 + 10 * ease.outCubic(u) * (u > 0.8 ? 1 - (u - 0.8) * 1.5 : 1) : 14 * (1 + (t - WAIT) * 3), a = t < WAIT ? 1 : 1 - (t - WAIT) / 0.35;
          snowflake(p, 0, -12, sz, t * 9, design, ICE, { a, hot: t > WAIT * 0.8 && t < WAIT + 0.08 ? 1 : 0 });
          p.glow(0, -12, sz * 2.4, ICE[5], 0.5 * a);
        }
        for (const s of shards) {   /* the crystals: up past their height as the front passes, a moment standing, then melting down */
          const age = (t - WAIT) - s.d / SP; if (age < 0) continue;
          const up = age < 0.12 ? ease.outBack(age / 0.12, 2.4) : 1, melt = clamp((age - STAND) / MELT), h = s.h * up * (1 - melt);
          if (h >= 1.5) crystal(p, s.x, s.y, h, s.w * (1 - melt * 0.4), s.lean, RAMP, { a: 1 - melt * 0.5, glint: s.glint && age < 0.3 ? 0.5 : -1 });
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
