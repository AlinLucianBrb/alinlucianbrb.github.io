/* Afterglow (Dec 12: the ultimates need "more umf, more particles, pleasant to the eye"): wraps an ultimate's own picture
   and adds, at the moment it lands, what makes the pixelfx library's effects feel big: real light that blooms and fades,
   a star flare, a fountain of sparks falling on arcs and bouncing, stars that hang in the air and twinkle, embers that
   drift up swaying. The picture itself is unchanged; the afterglow lives on after it (about 1.4 s), so the moment is
   worth watching again.
   Disney's rules: the flare holds on the impact (timing), the sparks fly up and fall on curves (arcs), the stars and
   embers settle and drift long after (follow-through); fast in, slow out.
   afterglow(mod, { at, pal, up, k }): at = the effect's impact time (s), pal = a library ramp (dark to light), up = how high
   above the origin the impact is (art px), k = how much (1 = an ultimate). The effect's own r option scales it.
   o.crit: a critical one, half as much again. only: plain hits stay as they are, just a critical one gets it. */
import { Lights, P, Rng, fit, flare, sparkle, clamp, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { FloorParticles } from './floor.js';

export function afterglow(mod, { at = 0, pal, up = 0, k = 1, only = false }) {
  const meta = { ...mod.meta, duration: Math.max(mod.meta.duration, at + 1.5), options: { ...mod.meta.options, crit: false } };
  return {
    meta,
    create(o) {
      if (only && !o.crit) return mod.create(o);
      const inner = mod.create(o), C = fit(pal, 7), R = new Rng((o.seed || 1) + 77), S = clamp((o.r || 50) / 50, 0.7, 1.8) * k * (o.crit ? CRIT_BIG : 1);
      const ps = new FloorParticles({ rng: R, sparks: [C[6], C[5], C[4], C[3]], ground: () => 3 }), lights = new Lights();
      let t = 0, done = false;
      const land = () => {
        done = true;
        lights.add(0, -up, 70 * S, C[4], 0.9, 0.55);
        lights.add(0, -up, 30 * S, WHITE, 0.45, 0.1);
        for (let i = 0; i < Math.round(44 * S); i++) {   /* the fountain */
          const a = -Math.PI / 2 + R.range(-1.3, 1.3), v = R.range(120, 300) * Math.sqrt(S);
          ps.spawn(P.SPARK, R.range(-5, 5), -up, Math.cos(a) * v, Math.sin(a) * v, R.range(0.6, 1.2), WHITE, R.range(0.8, 1.5));
        }
        for (let i = 0; i < Math.round(26 * S); i++) {   /* stars hanging in the air, twinkling */
          const a = R.range(0, TAU), d = R.range(8, 46) * S;
          ps.spawn(P.STAR, Math.cos(a) * d, -up - R.range(0, 50) * S + Math.sin(a) * d * 0.8, R.range(-10, 10), R.range(-24, -6), R.range(0.7, 1.05), R.pick([WHITE, C[6], C[5], C[5], C[4]]), R.range(0.8, 1.8), R.range(0, 0.4));
        }
        for (let i = 0; i < Math.round(18 * S); i++) ps.spawn(P.EMBER, R.range(-24, 24) * S, -up - R.range(0, 20), R.range(-20, 20), R.range(-50, -20), R.range(0.8, 1.05), R.pick([C[6], C[5], C[4]]), R.range(0.8, 1.3), R.range(0, 0.4));   /* all gone by at + 1.45 s */
      };
      return {
        update(dt) { t += dt; inner.update(dt); if (!done && t >= at) land(); ps.update(dt); lights.update(dt); },
        drawBack(p, tt) { if (inner.drawBack) inner.drawBack(p, tt); ps.draw(p, 'back'); },
        draw(p, tt) {
          if (tt <= mod.meta.duration) inner.draw(p, tt);
          const s = tt - at;
          if (s >= 0 && s < 0.28) flare(p, 0, -up, 56 * S * Math.pow(1 - s / 0.28, 1.2), 1 - s / 0.28, C.slice(2));
          if (s > 0.1 && s < 1.2) for (let i = 0; i < 4; i++) {   /* a few big twinkles the eye catches */
            const q = (s * 1.8 + i * 0.29) % 1, x = Math.sin(i * 5.1 + 1) * 30 * S, y = -up - 14 - i * 12 * S;
            if (q < 0.3) sparkle(p, x, y, 2 + 3 * Math.sin(q / 0.3 * Math.PI), WHITE, C[5]);
          }
          ps.draw(p, 'front');
          lights.draw(p);
        },
      };
    },
  };
}
