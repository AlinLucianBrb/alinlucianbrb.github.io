/* The enraged wolf's bite (Dec 15: "blood like particles in the form's colour"): the library's blood drops (nature/_lib.js
   Drops, adapted from Sprite Fusion's open-source blood, MIT, as in Acid splash) in the Animalic Druid's amber, flung out
   with the bite on arcs, falling and splatting flat where they land in little stains that dry and fade; a burst at the
   teeth and a few beads hanging in the air. o.dir: the bite's direction; o.crit: twice the drops and a star.
   Disney's rules: the burst squashes flat across the bite (squash and stretch); the drops fly on arcs and fall
   (arcs); they land, splat and the stains linger and fade after the bite is over (follow-through); the burst quick,
   the stains slow (timing). */
import { Lights, Rng, fit, hex, smooth, sparkle, ease, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_MORE } from './crit-look.js';
import { Drops } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { HIT_META, dirOf } from './shots.js';

/* the Animalic Druid's colour (#c98a4b) as a liquid: dark to bright */
export const AMBER = ['#2a1206', '#4e220c', '#7a3a14', '#a8581e', '#c98a4b', '#e8b070', '#fde0a8'].map(hex);
const FLOOR = 44;   /* where the drops land: about the wolf's paws, below its jaws */

export const RAGE_SPATTER = {
  meta: { ...HIT_META('Rage spatter', AMBER, 1.3), size: [180, 140], origin: [80, 70] },
  create(o) {
    const C = fit(AMBER, 7), R = new Rng(o.seed), d = dirOf(o), N = o.crit ? CRIT_MORE : 1, drops = new Drops(() => FLOOR), stains = [], lights = new Lights();
    lights.add(0, 0, 24, C[5], 0.5, 0.25);
    for (let i = 0; i < 26 * N; i++) {
      const a = d + R.range(-0.8, 0.8), sp = R.range(110, 260);
      drops.add(R.range(-3, 3), R.range(-3, 3), Math.cos(a) * sp, Math.sin(a) * sp - R.range(60, 160), R.chance(0.5) ? 2 : 1, R.range(0, 0.08));
    }
    /* the spurt: thick streaks fanning out with the bite, stretched long as they fly, then shrinking */
    const spurts = Array.from({ length: 6 * N }, () => ({ a: d + R.range(-0.7, 0.7) - 0.35, L: R.range(10, 18), w: R.chance(0.5) ? 2 : 1 }));
    const beads = Array.from({ length: 4 * N }, () => ({ x: R.range(-6, 6) + Math.cos(d) * 6, y: R.range(-6, 2), t0: R.range(0, 0.1) }));
    let t = 0;
    return {
      update(dt) {
        t += dt; lights.update(dt);
        drops.update(dt, (q, g) => stains.push({ x: q.x, y: g, w: q.s > 1 ? R.int(2, 3) : R.int(1, 2), t }));
      },
      drawBack(p) {
        for (const s of stains) {   /* splats on the floor: flat, drying darker, fading */
          const age = t - s.t, a = 1 - smooth(0.5, 1.0, age);
          if (a <= 0) continue;
          for (let x = -s.w; x <= s.w; x++) p.dot(s.x + x, s.y, Math.abs(x) === s.w ? C[2] : age < 0.15 ? C[5] : C[3], a);
          if (age < 0.12) { p.dot(s.x - s.w - 1, s.y - 1, C[4], 1 - age / 0.12); p.dot(s.x + s.w + 1, s.y - 1, C[4], 1 - age / 0.12); }   /* the crown as it lands */
        }
      },
      draw(p, tt) {
        for (const q of spurts) {
          const u = tt / 0.22; if (u >= 1) break;
          const ca = Math.cos(q.a), sa = Math.sin(q.a), r0 = 3 + q.L * 1.6 * ease.outCubic(u), r1 = r0 - q.L * (1 - u);
          for (let r = Math.max(0, r1); r <= r0; r += 0.5) for (let o = 0; o < q.w; o++) p.dot(ca * r - sa * o, sa * r + ca * o + 20 * u * u, r > r0 - 2 ? C[6] : C[4], 1 - u * 0.6);
        }
        if (tt < 0.1) {   /* the burst at the teeth, squashed across the bite */
          const k = tt / 0.1, ca = Math.cos(d), sa = Math.sin(d), L = 6 + 14 * ease.outCubic(k);
          for (let s = -L; s <= L; s += 0.5) p.dot(-sa * s, ca * s * 0.6, k < 0.4 ? C[6] : C[5], 1 - k);
          p.glow(0, 0, 16, C[5], 0.7 * (1 - k)); p.circle(0, 0, 5 * (1 - k) + 1, C[6]);
        }
        for (const b of beads) { const u = (tt - b.t0) / 0.35; if (u < 0 || u > 1) continue; p.dot(b.x, b.y + 6 * u * u, u < 0.5 ? C[6] : C[4], 1 - u); }
        drops.draw(p, C);
        if (o.crit && tt < 0.22) { const s = 1 - tt / 0.22; sparkle(p, 0, 0, 16 * s + 4, WHITE, C[6], s); }
        lights.draw(p);
      },
    };
  },
};

/* While enraged: a mote of the form's amber lifting off the wolf like heat off its fur, swaying on a curve as it rises
   (arcs), swelling then shrinking away (squash and stretch, follow-through). */
export const RAGE_MOTE = {
  meta: { name: 'Rage mote', size: [40, 64], origin: [20, 56], duration: 0.8, loop: false, fps: 30, options: { seed: 1 } },
  create(o) {
    const C = fit(AMBER, 7), R = new Rng(o.seed), sway = R.range(4, 8) * (R.chance(0.5) ? 1 : -1), ph = R.range(0, 6.28);
    return {
      update() {},
      draw(p, tt) {
        const u = tt / 0.8, y = -40 * ease.outCubic(u), x = Math.sin(ph + u * 5) * sway * u, a = 1 - smooth(0.5, 1, u);
        p.glow(x, y, 5, C[4], 0.35 * a);
        p.dot(x, y, u < 0.3 ? C[6] : C[5], a);
        if (u < 0.6) p.dot(x, y + 1, C[3], a * 0.7);
      },
    };
  },
};
