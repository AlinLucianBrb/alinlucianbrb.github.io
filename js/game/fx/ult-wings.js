/* An ultimate (his pick, Dec 11: no rings on the ground): wings of light in the hero's colour. Anticipation: the wings are folded tight up the hero's back and gather light; then
   they sweep open upward on arcs, overshoot and settle (follow-through), beat once, and shed feathers of light that drift
   down swaying. Fast to open, slow to fade (timing). Origin at the hero's feet. */
import { fit, ease, seg, Rng, TAU } from '../../vendor/pixelfx/core/index.js';
import { settle } from './_moves.js';

export const meta = {
  name: 'Ultimate', size: [150, 150], origin: [75, 140], duration: 1.65, loop: false,
  options: { palette: ['#1a1030', '#3a2060', '#6a38a8', '#9a5ad8', '#c890ff', '#e0c0ff', '#f4e8ff', '#ffffff'], seed: 9 }
};
export const WIND = 0.22;   /* the wind-up: the hero flashes white and the view shakes as the wings open (juice.js) */
const GO = WIND, SH = -44;   /* between the shoulders */
const FEATHERS = [[0.25, 40], [0.55, 44], [0.85, 42], [1.15, 36], [1.45, 28]];   /* angle from straight up when open, length */
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const fall = Array.from({ length: 14 }, (_, i) => ({ side: i % 2 ? 1 : -1, f: i % 5, k: R.range(0.5, 1), d: R.range(0.5, 0.85), ph: R.range(0, TAU) }));
  /* one feather: a curve out of the shoulder that bends down at its tip, 2 px thick */
  const feather = (p, side, an, L, a, c, tip) => {
    let px = side * 3, py = SH;
    for (let i = 1; i <= L; i++) {
      const k = i / L, aa = an + side * 0.5 * k * k, x = side * 3 + Math.sin(aa) * side * i, y = SH - Math.cos(aa) * i;
      p.line(Math.round(px), Math.round(py), Math.round(x), Math.round(y), k > 0.85 ? tip : c, a);
      p.line(Math.round(px), Math.round(py) + 1, Math.round(x), Math.round(y) + 1, k > 0.85 ? tip : c, a * 0.7);
      px = x; py = y;
    }
  };
  const tipAt = (side, f, open) => { const [an, L] = FEATHERS[f], aa = an * open + 0.5; return [side * 3 + Math.sin(aa) * side * L, SH - Math.cos(aa) * L]; };
  return {
    draw(p, t) {
      if (t < GO) {   /* folded tight up his back, gathering light */
        const g = ease.inQuad(seg(t, 0, GO));
        for (const side of [-1, 1]) feather(p, side, 0.05, Math.round(10 + 14 * g), g, C[5], C[7]);
        p.glow(0, SH, 10 + 14 * g, C[5], 0.5 * g);
        return;
      }
      const b = t - GO, open = Math.min(1.2, ease.outBack(seg(b, 0, 0.14), 2.4)) * (b > 0.14 ? settle(b - 0.14, 0.1, 20) : 1);
      const beat = b > 0.32 && b < 0.58 ? 0.3 * Math.sin(seg(b, 0.32, 0.58) * Math.PI) : 0, a = 1 - ease.inQuad(seg(b, 0.55, 0.95));
      if (b < 0.1) p.glow(0, SH, 46, C[5], 1 - b / 0.1);
      if (a > 0) for (const side of [-1, 1]) FEATHERS.forEach(([an, L], f) => feather(p, side, an * (open - beat), L, a, f % 2 ? C[4] : C[5], C[7]));
      for (const q of fall) {   /* feathers shed from the tips, drifting down on a sway */
        const u = seg(b, q.d, q.d + 0.55);
        if (u <= 0 || u >= 1) continue;
        const [tx, ty] = tipAt(q.side, q.f, 1), x = tx * q.k + Math.sin(q.ph + u * 7) * 5, y = ty * q.k + u * 34;
        p.line(Math.round(x - 2), Math.round(y + Math.cos(q.ph + u * 7)), Math.round(x + 2), Math.round(y), C[6], 1 - u);
      }
    }
  };
}
