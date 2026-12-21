/* An ice crystal (Dec 21: "the shards, almost across the whole game, look low polished compared to the other effects"):
   the ice library's blade (fx/ice/_lib.js) was drawn alone and small, a few rough pixels. Here it is a cluster: a main
   shard with one or two smaller ones leaning out of its foot, a gleam that runs up each as it grows, a twinkle at the
   tip, a cold sheen at its base and a little shadow under it.
   crystal(p, x, y, size, k, age, seed, opts): its foot at (x, y); size: the main shard's height (effect px); k: how far
   it has grown (0..1, past 1 to overshoot); age: seconds since it began (for the gleam); opts: { lean (sideways, -1..1),
   C (an ice ramp), a (alpha), white (flash it white) }. */
import { sparkle, WHITE } from '../../vendor/pixelfx/core/index.js';
import { blade } from '../../vendor/pixelfx/fx/ice/_lib.js';
import { ICE } from './shots.js';

const hash = (s, i) => { const v = Math.sin(s * 127.1 + i * 311.7) * 43758.5453; return v - Math.floor(v); };

export function crystal(p, x, y, size, k, age, seed, opts = {}) {
  if (k <= 0.04) return;
  const C = opts.C || ICE, a = opts.a ?? 1, lean = opts.lean ?? 0, h = size * k, w = Math.max(2.6, size * 0.36);
  const gleam = age < 0.22 ? age / 0.22 : -1;   /* a highlight runs up it once as it grows */
  p.ellipse(x, y + 0.5, w * 0.9, w * 0.32, C[0], 0.35 * a);   /* its shadow on the ground */
  p.glow(x, y - h * 0.3, size * 0.7, C[4], 0.18 * a);   /* a cold sheen, faint, so it stays ice, not magic */
  const sides = 1 + (hash(seed, 1) > 0.45 ? 1 : 0);
  for (let i = 0; i < sides; i++) {   /* the smaller shards behind, leaning out of its foot */
    const s = i ? -1 : 1, hs = h * (0.5 + 0.2 * hash(seed, 2 + i)), lx = s * (0.55 + 0.3 * hash(seed, 4 + i)) + lean * 0.5;
    blade(p, x + s * w * 0.35, y, x + s * w * 0.35 + lx * hs, y - hs * 0.85, w * 0.7, C, { a, white: opts.white, dim: 1, jag: 0.5, glint: gleam >= 0 ? gleam : -1 });
  }
  blade(p, x, y, x + lean * h * 0.35, y - h, w, C, { a, white: opts.white, jag: 0.55 + 0.2 * hash(seed, 6), glint: gleam >= 0 ? gleam : 0.35 });
  if (age > 0.05 && age < 0.3) { const u = (age - 0.05) / 0.25; sparkle(p, x + lean * h * 0.35, y - h, 1 + 4 * Math.sin(Math.PI * u), WHITE, C[6], a); }   /* a twinkle at the tip */
}
