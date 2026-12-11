/* A boss splits in two (the game's own pixelfx effect; enemy look). Anticipation: it shudders (juice.js) while a bright
   jagged crack runs down it; then it tears: the crack flashes white and opens, its two edges sweeping apart towards the
   halves (stretch), shards are flung out sideways on arcs and bounce (follow-through); the halves land squashed
   (juice.js). Options: to ([x, y] px from the origin to where the other half stands), h (its height, px), palette.
   Origin at its feet; the board's own pixel (size 'small'). */
import { fit, ease, seg, Rng, WHITE } from '../../vendor/pixelfx/core/index.js';
import { spark } from './_moves.js';

export const TEAR = 0.16;
export const meta = {
  name: 'Split', size: [200, 200], origin: [100, 170], duration: 0.9, loop: false,
  options: { palette: ['#1a0a24', '#3a1450', '#6a2a8a', '#a050c8', '#e0a0ff', '#f0d0ff', '#fff0ff', '#ffffff'], to: [-20, 6], h: 120, seed: 3 }
};
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), H = o.h, [tx, ty] = o.to;
  const zig = Array.from({ length: 12 }, () => R.range(-4, 4));   /* the crack's jags */
  const crackX = k => Math.round(zig[Math.min(11, Math.floor(k * 12))] * (1 - Math.abs(k - 0.5)));
  const shards = Array.from({ length: 12 }, (_, i) => ({ x: 0, y: -R.range(0.2, 0.8) * H, vx: (i % 2 ? 1 : -1) * R.range(60, 140), vy: -R.range(40, 140), g: 480 }));
  return {
    draw(p, t) {
      if (t < TEAR) {   /* the crack running down it */
        const g = seg(t, 0, TEAR), len = Math.round(H * 0.9 * ease.outQuad(g));
        for (let i = 0; i < len; i++) { const k = i / (H * 0.9); p.dot(crackX(k), -H * 0.95 + i, i > len - 3 ? WHITE : C[5]); p.dot(crackX(k) + 1, -H * 0.95 + i, C[3], 0.6); }
        p.glow(0, -H * 0.5, 10 + 20 * g, C[4], 0.3 * g);
        return;
      }
      const b = t - TEAR, open = ease.outExpo(seg(b, 0, 0.25)), a = 1 - seg(b, 0.15, 0.45);
      if (b < 0.06) p.glow(0, -H * 0.5, 40, C[6], 1 - b / 0.06);
      if (a > 0) for (const side of [0, 1]) {   /* the crack's two edges sweeping apart, to this half and to the other */
        const ox = side ? tx * open : -tx * 0.3 * open, oy = side ? ty * open : 0;
        for (let i = 0; i < H * 0.9; i += 1) { const k = i / (H * 0.9); p.dot(Math.round(crackX(k) + ox), Math.round(-H * 0.95 + i + oy), b < 0.05 ? WHITE : C[5], a); }
      }
      for (const s of shards) if (b < 0.7) spark(p, s, b, s.vx > 0 ? C[5] : C[4], 1 - seg(b, 0.5, 0.7), 2);
    }
  };
}
