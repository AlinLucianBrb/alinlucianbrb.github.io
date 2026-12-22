/* The living circle's pieces, shared (Dec 22), with the numbers measured on Alin's favourite circles (EFFECTS-RECIPES.md,
   sections 2 and 6): the work goes into the edge, the middle stays almost empty.
   - pace(t, beats): where a one-shot circle is: it gathers, runs out fast and slows, overshoots a little, holds (loud),
     fades. All its parts read the same clock, so they start and end together.
   - livingEdge: a crisp white line, the light shade behind it, the hero's colour, a soft glow. It can crawl (dashes sliding
     round) and be written on bit by bit (lit). It fades by breaking into dots.
   - riders: the hero's own signs riding the edge, evenly spaced, turning slowly, each twinkling on its own beat.
   r in effect px; p: the library's Painter. */
import { clamp, ease, TAU } from '../../vendor/pixelfx/core/index.js';
import { eachBand, softRing } from './wide.js';

export function pace(t, { gather = 0.07, run = 0.26, hold = 0.26, fade = 0.45, over = 3 } = {}) {
  const T1 = gather + run, since = t - T1;
  return {
    wind: clamp(t / gather), gone: t >= gather, there: since >= 0, since,
    out: ease.outCubic(clamp((t - gather) / run)),                              /* 0..1 of its reach */
    push: since > 0 ? over * Math.sin(clamp(since / 0.15) * Math.PI) : 0,       /* px past its reach, settling */
    loud: since >= 0 && since < hold ? 1 - since / hold : 0,
    f: 1 - clamp((since - hold) / fade),
  };
}
/* pal: [the line, light shade, main colour]; w: solid px; a: how much of it is left; glow: [px wide, strength];
   crawl: the clock (s) of its dashes, or null; lit(angle): 0..1, how much of the edge is there yet */
export function livingEdge(p, r, { pal, w = 4, a = 1, glow = [12, 0.5], crawl = null, lit = null, dash = 14 }) {
  if (r < 2 || a <= 0) return;
  const light = Math.max(1, w * 0.45), ang = crawl !== null || lit, cx = p.toX(0, 0), cy = p.toY(0, 0);
  eachBand(p, 0, 0, Math.max(0, r - w), r, (sx, sy, d) => {
    const q = r - d; let c = q < 1 ? pal[0] : q < 1 + light ? pal[1] : pal[2], k = q < 1 ? 1 : 1 - 0.5 * q / w;
    if (ang) {
      const g = Math.atan2(sy + 0.5 - cy, sx + 0.5 - cx);
      if (lit) { k *= lit(g); if (k <= 0) return; }
      if (crawl !== null && Math.sin(g * dash - crawl * 3) <= -0.3) { c = pal[2]; k *= 0.6; }
    }
    p.put(sx, sy, c, k * a);
  });
  if (!lit) softRing(p, 0, 0, r, glow[0], pal[2], glow[1] * a);
}
/* fn(x, y, angle, twinkle 0.5..1, i) for each of n riders */
export function riders(n, r, spin, t, fn) {
  for (let i = 0; i < n; i++) { const g = spin + i / n * TAU; fn(Math.cos(g) * r, Math.sin(g) * r, g, 0.75 + 0.25 * Math.sin(t * 4 + i * 1.7), i); }
}
