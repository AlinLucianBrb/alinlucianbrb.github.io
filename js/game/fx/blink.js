/* A boss blinks forward (the game's own pixelfx effect; enemy look). Where it leaves (mode 'out'): dark specks pulled in to
   it as it crouches (juice.js squashes it), a dark smudge pinching shut. Where it lands (mode 'in'): a streak from where
   it left, stretched along the jump and thinning from the back (stretch), then it lands squashed (juice.js) in a puff
   kicked out flat along the ground with specks (squash, follow-through). Options: mode, from ([x, y] px from the landing
   spot to where it left), h (its height, px), palette. Origin at its feet; the board's own pixel (size 'small'). */
import { fit, ease, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { WRAP } from './floor.js';

export const meta = {
  name: 'Blink', size: [320, 240], origin: [160, 200], duration: 0.6, loop: false,
  options: { palette: ['#100c24', '#201848', '#3a2c78', '#6a58b0', '#b8a8ff', '#d0c4ff', '#ece6ff', '#ffffff'], mode: 'in', from: [-80, 0], h: 120, seed: 2 }
};
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), H = o.h, [fx, fy] = o.from;
  const specks = Array.from({ length: 16 }, () => ({ an: R.range(0, TAU), r: R.range(30, 60), y: -R.range(0, 1) * H }));
  const kick = Array.from({ length: 10 }, (_, i) => ({ s: i % 2 ? 1 : -1, v: R.range(80, 160), r: R.range(2, 5) }));
  return {
    draw(p, t) {
      if (o.mode === 'out') {   /* pulled in, the smudge pinching shut */
        for (const s of specks) { const u = ease.inCubic(seg(t, 0, 0.2)), r = s.r * (1 - u); if (u < 1) p.dot(Math.round(Math.cos(s.an) * r), Math.round(s.y * (1 - u * 0.5) + Math.sin(s.an) * r * WRAP), u > 0.6 ? C[6] : C[3], 0.4 + 0.6 * u); }
        const w = Math.round(24 * (1 - ease.inQuad(seg(t, 0.1, 0.3))));
        if (w > 0) { p.ellipse(0, -2, w, Math.max(1, w * WRAP), C[1], 0.8); p.ellipse(0, -2, w * 0.5, Math.max(1, w * 0.5 * WRAP), C[4], 0.8); }
        return;
      }
      const s = seg(t, 0, 0.16), back = ease.inQuad(seg(t, 0.04, 0.2));   /* the streak: its back end catches up */
      if (s < 1 || back < 1) {
        const L = Math.hypot(fx, fy) || 1, nx = -fy / L, ny = fx / L;
        for (let i = 0; i <= L; i += 1) {
          const k = i / L; if (k < back) continue;   /* k 0 at where it left, 1 here */
          const x = fx * (1 - k), y = fy * (1 - k) - H * 0.45, w = Math.round(1 + 6 * k);
          for (let j = -w; j <= w; j++) p.dot(Math.round(x + nx * j), Math.round(y + ny * j * 4), Math.abs(j) < w * 0.3 ? C[6] : C[3], 0.35 + 0.65 * k);
        }
      }
      const b = t - 0.14; if (b < 0) return;
      if (b < 0.05) p.ellipse(0, -2, 28, 6, C[6], 1 - b / 0.05);
      for (const d of kick) {   /* a puff kicked out flat along the ground */
        const u = seg(b, 0, 0.4); if (u >= 1) continue;
        const x = d.s * d.v * (1 - Math.exp(-6 * u)) / 6 * 1.4, r = Math.max(1, Math.round(d.r * (1 - u)));
        p.circle(Math.round(x), -r, r, C[3]); p.dot(Math.round(x) - 1, -r - 1, C[5]);
      }
    }
  };
}
