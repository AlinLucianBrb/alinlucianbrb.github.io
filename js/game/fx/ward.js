/* A boss wards itself against a damage type (the game's own pixelfx effect; enemy look). Specks in that type's colour are
   sucked in from all round on inward spirals (anticipation, arcs), then lock on to its body in a flash (juice.js then
   draws the shimmering outline it keeps). No ring. Options: h (its height, px), palette. Origin at its feet; the board's
   own pixel (size 'small'). */
import { fit, ease, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { WRAP } from './floor.js';

export const meta = {
  name: 'Ward', size: [200, 220], origin: [100, 190], duration: 0.6, loop: false,
  options: { palette: ['#101018', '#20202c', '#404050', '#707088', '#a8a8c0', '#d0d0e0', '#eeeef8', '#ffffff'], h: 120, seed: 5 }
};
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), H = o.h;
  const specks = Array.from({ length: 20 }, () => ({ an: R.range(0, TAU), r: R.range(60, 90), y: -R.range(0.1, 0.9) * H, d: R.range(0, 0.1), land: [R.range(-0.25, 0.25) * H, -R.range(0.1, 0.9) * H] }));
  return {
    draw(p, t) {
      for (const s of specks) {
        const u = ease.inCubic(seg(t, s.d, 0.34));
        if (u <= 0) continue;
        if (u < 1) {   /* an inward spiral to its spot on the body, a short trail behind */
          for (let k = 0; k < 3; k++) {
            const uu = Math.max(0, u - k * 0.05), r = s.r * (1 - uu), an = s.an + uu * 3;
            const x = Math.cos(an) * r * (1 - uu) + s.land[0] * uu, y = s.y * (1 - uu) + Math.sin(an) * r * WRAP * (1 - uu) + s.land[1] * uu;
            p.dot(Math.round(x), Math.round(y), k ? C[4] : C[6], k ? 0.5 / k : 1);
          }
        } else if (t < 0.5) { const f = seg(t, 0.36, 0.5); p.dot(Math.round(s.land[0]), Math.round(s.land[1]), f < 0.4 ? WHITE : C[5], 1 - f); }   /* locked on */
      }
      if (t > 0.34 && t < 0.42) p.glow(0, -H * 0.5, H * 0.5, C[5], 0.6 * (1 - seg(t, 0.34, 0.42)));
    }
  };
}
