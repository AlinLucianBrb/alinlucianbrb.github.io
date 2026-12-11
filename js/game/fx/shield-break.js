/* A summoner's shield breaks (its minions are gone; the game's own pixelfx effect). Anticipation: cracks spread across
   the bubble from one point for two pictures; then it shatters: the bubble's pieces are flung out on arcs, long while
   fast, and bounce once on the ground (follow-through); a flash in the middle. Options: r (the bubble's radius, px),
   lift (its middle above the feet, px), palette. Origin at its feet; the board's own pixel (size 'small'). */
import { fit, ease, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { spark } from './_moves.js';

export const meta = {
  name: 'Shield breaks', size: [240, 240], origin: [120, 200], duration: 0.9, loop: false,
  options: { palette: ['#1a0a24', '#3a1450', '#6a2a8a', '#a45bd6', '#c8a0ff', '#d6a0ff', '#f0e0ff', '#ffffff'], r: 70, lift: 60, seed: 7 }
};
const CRACK = 0.14;
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), r = o.r, cy = -o.lift;
  const hit = R.range(0, TAU), from = [Math.cos(hit) * r * 0.6, cy + Math.sin(hit) * r * 0.6];
  const cracks = Array.from({ length: 6 }, (_, i) => { const an = hit + Math.PI + (i - 2.5) * 0.5; return Array.from({ length: 5 }, (_, k) => [Math.cos(an + R.range(-0.3, 0.3)) * r * 0.32 * (k + 1), Math.sin(an + R.range(-0.3, 0.3)) * r * 0.32 * (k + 1)]); });
  const pieces = Array.from({ length: 18 }, (_, i) => { const an = i / 18 * TAU; return { x: Math.cos(an) * r, y: cy + Math.sin(an) * r, vx: Math.cos(an) * R.range(60, 120), vy: Math.sin(an) * R.range(40, 90) - 60, g: 420 }; });
  return {
    draw(p, t) {
      if (t < CRACK) {   /* the bubble still there, cracks running across it */
        p.ring(0, cy, r, 1, C[5], 0.9);
        const g = seg(t, 0, CRACK);
        for (const c of cracks) {
          let [x0, y0] = from;
          for (let k = 0; k < Math.ceil(g * c.length); k++) { const x1 = from[0] + c[k][0], y1 = from[1] + c[k][1]; p.line(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), C[6]); x0 = x1; y0 = y1; }
        }
        p.dot(Math.round(from[0]), Math.round(from[1]), WHITE);
        return;
      }
      const b = t - CRACK;
      if (b < 0.08) p.glow(0, cy, r, C[5], 0.8 * (1 - b / 0.08));
      for (const q of pieces) spark(p, q, b, C[5], 1 - seg(b, 0.5, 0.75), -cy * 0 + 6);
    }
  };
}
