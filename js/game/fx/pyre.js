/* The Fire Mage's Inferno (Dec 15: "turns the screen reddish and envelop the enemies on fire igniting them"): on every
   enemy, a ring of the library's flame tongues as tall as its body (Dec 20: it engulfs it) (fire/_lib.js flameTongue, as its fire ring and campfire draw them) leaps
   up round its body, burns, and dies down into smoke and embers. The red over the board is render.js tintScreen.
   Disney's rules: embers drawn in to its feet and a hot glow first (anticipation); the tongues leap up past their height
   and settle (squash and stretch, overshoot); they burn down a few at a time, smoke curling off and embers rising after
   (follow-through); the leap quick, the burning held (timing); embers and smoke rise on curves (arcs).
   o.small: what the Fire Mage's fireball leaves burning on its target: lower and shorter. o.h: the body's height.
   o.delay: seconds before it starts (the fire spreads across the map from the Mage). o.big: a boss's, wider and taller. */
import { hex, Particles, Lights, P, PF, Rng, rng, clamp, ease, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { flameTongue, hotFirst, noiseFor, LAYERS, BACK_LAYERS } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { FIRE } from './shots.js';
import { FLOOR } from './floor.js';

const NF = noiseFor(0), H = hotFirst(FIRE), H_HELL = ['#fff0b0', '#ffc060', '#ff8a3a', '#ff5a2a', '#e03420', '#a81c1c', '#6a0e18', '#3a0810'].map(hex), L_HELL = [[1, 1, 6], [0.78, 0.88, 4], [0.54, 0.7, 3], [0.32, 0.48, 1]], GATHER = 0.1, LEAP = 0.16, DOWN = 0.35;

export const INFERNO_WRAP = {
  meta: { name: 'Inferno wrap', size: [190, 250], origin: [95, 205], duration: 2.2, loop: false, fps: 30, options: { delay: 0, big: false, small: false, hell: false, h: 80, crit: false, seed: 1 } },
  create(o) {
    const Rg = new Rng(o.seed || 1), X = o.small ? (o.crit ? 1.3 * CRIT_BIG : 1.3) : o.big ? 2.1 : 1.7, S = X, TALL = Math.min(130, o.h || 80) * (o.small ? (o.crit ? 1.05 : 0.8) : 1.15), BURN = o.small ? 0.5 : 0.95, D = o.delay || 0, ps = new Particles({ rng: Rg, sparks: [WHITE, FIRE[6], FIRE[5], FIRE[4]] }), lights = new Lights();
    const n = o.hell ? 4 : o.small ? 5 : 8, tongues = Array.from({ length: n }, (_, i) => { const a = i / n * TAU + Rg.range(-0.2, 0.2); return { a, x: Math.cos(a) * 11 * S, y: Math.sin(a) * 4 * S, h: TALL * Rg.range(0.45, 1.05), w: Rg.range(6.5, 9) * S * (o.hell ? 0.8 : 1), out: Rg.range(0, 0.25), n: i * 5 + 1 }; });
    let t = -D, lit = false;
    const tongue = (p, q, back, tt) => {
      const u = tt - GATHER;
      if (u < 0) return;
      const up = u < LEAP ? ease.outBack(u / LEAP, 2.2) : 1, down = clamp((u - LEAP - BURN - q.out * DOWN) / DOWN), h = q.h * up * (1 - down) * (0.9 + 0.1 * Math.sin(tt * 17 + q.n));
      const N = (rate, seed, off) => NF(tt, rate, seed, off);
      flameTongue(p, q.x, q.y, h, q.w * (1 - down * 0.5), Math.cos(q.a) * 3 * S, N, q.n, o.hell ? H_HELL : H, o.hell ? L_HELL : back ? BACK_LAYERS : LAYERS, 0.6, 1.4);
    };
    return {
      update(dt) {
        t += dt; if (t < 0) return;
        if (t < GATHER) for (let i = 0; i < 2; i++) { const a = Rg.range(0, TAU), r = 22 * S; ps.spawn(P.EMBER, Math.cos(a) * r, Math.sin(a) * r * FLOOR, -Math.cos(a) * r * 8, -Math.sin(a) * r * 3, 0.12, 0, 1); }
        if (!lit && t >= GATHER) {
          lit = true;
          lights.add(0, -14 * S, 40 * S, FIRE[4], 0.8, LEAP + BURN); lights.add(0, -10 * S, 18 * S, WHITE, 0.6, 0.08);
          for (let i = 0; i < 14; i++) { const a = Rg.range(Math.PI * 1.1, Math.PI * 1.9), v = Rg.range(60, 140); ps.spawn(P.SPARK, 0, -6, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.2, 0.4), Rg.pick([WHITE, FIRE[6]]), 1); }
        }
        const u = t - GATHER;
        if (u > 0 && u < LEAP + BURN) {   /* burning: flames and embers rising off it */
          if (Rg.chance(dt * 30)) { const q = Rg.pick(tongues); ps.spawn(P.FIRE, q.x, q.y - q.h * 0.6, Rg.range(-6, 6), Rg.range(-40, -20), Rg.range(0.2, 0.35), 0, Rg.range(2, 3) * S, 0, Rg.chance(0.3) ? PF.SMOKES : 0); }
          if (Rg.chance(dt * 12)) ps.spawn(P.EMBER, Rg.range(-12, 12) * S, Rg.range(-30, -10) * S, Rg.range(-20, 20), Rg.range(-60, -30), Rg.range(0.4, 0.7), 0, 1);
        }
        if (u > LEAP + BURN && u < LEAP + BURN + DOWN && Rg.chance(dt * 20)) ps.spawn(P.SMOKE, Rg.range(-10, 10) * S, Rg.range(-20, -6) * S, Rg.range(-8, 8), Rg.range(-30, -15), Rg.range(0.4, 0.6), 0, Rg.range(2.5, 4) * S);
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (t < 0) return;
        if (t < GATHER) p.glow(0, -4, 16 * S * (t / GATHER), FIRE[5], 0.6);
        for (const q of tongues) if (q.y < 0) tongue(p, q, true, t);
        ps.draw(p, 'back');
      },
      draw(p) {
        if (t < 0) return;
        for (const q of tongues) if (q.y >= 0) tongue(p, q, false, t);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
