/* A boss's prize paid (the game's own pixelfx effect; EFFECTS-SPEC.md batch 4): it pops like a pinata. A ball of gold
   light swells where the boss fell and wobbles, flat then tall then flat (anticipation, squash & stretch), bursts in a
   white star, and gold shards arc out and bounce (arcs, follow-through); the coins come out at the burst (juice.js) and
   fly to the counter. Options: lift (the body's middle, effect px), palette. Origin at its feet; the board's own pixel. */
import { fit, ease, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { spark } from './_moves.js';
import { star } from './hit.js';

export const BURST = 0.32;   /* when it bursts (the coins come out then) */
export const meta = {
  name: 'Pinata', size: [200, 220], origin: [100, 190], duration: 0.95, loop: false,
  options: { palette: ['#2a1a04', '#5a3a08', '#9a6a14', '#d09a24', '#f2b84b', '#ffd87a', '#fff0b8', '#ffffff'], lift: 50, seed: 2 }
};
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), cy = -o.lift;
  const shards = Array.from({ length: 16 }, (_, i) => ({ x: 0, y: cy, vx: Math.cos(i / 16 * TAU) * R.range(50, 110), vy: Math.sin(i / 16 * TAU) * R.range(40, 90) - 90, g: 420 }));
  return {
    draw(p, t) {
      if (t < BURST) {   /* it swells and wobbles: flat, tall, flat, then held tall for a beat */
        const u = t / BURST, r = 4 + 12 * ease.outQuad(u), w = Math.sin(u * 3 * Math.PI) * 0.3 * (1 - u * 0.5), sx = 1 + w, sy = 1 - w;
        p.ellipse(0, Math.round(cy), Math.round(r * sx), Math.round(r * sy), C[3]);
        p.ellipse(0, Math.round(cy), Math.round(r * sx * 0.7), Math.round(r * sy * 0.7), C[5]);
        p.ellipse(-Math.round(r * 0.3), Math.round(cy - r * 0.3), Math.max(1, Math.round(r * 0.2)), Math.max(1, Math.round(r * 0.2)), C[7]);
        return;
      }
      const b = t - BURST;
      if (b < 0.12) star(p, 0, Math.round(cy), Math.round(20 * (1 - b / 0.12) + 4), C, 1);
      const a = 1 - seg(b, 0.4, 0.62);
      for (const s of shards) { const [x, y] = spark(p, s, b, C[5], a, 0); p.dot(Math.round(x), Math.round(y) - 1, C[7], a); }
    }
  };
}
