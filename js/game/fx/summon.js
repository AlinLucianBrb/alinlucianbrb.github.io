/* A minion summoned (the game's own pixelfx effect, one on each new minion; enemy look). Anticipation: dark specks are
   pulled in to a spot on the ground and a dark hole opens there with a bright core (the minion is kept unseen meanwhile,
   juice.js); then it pops up squashed and springs to its height (juice.js), and dark wisps kick out and curl up (arcs,
   follow-through). Options: palette. Origin at the minion's feet, lying on the ground (layer under); the board's own pixel
   (size 'small'). */
import { fit, ease, seg, Rng, TAU } from '../../vendor/pixelfx/core/index.js';

export const POP = 0.28;   /* when the minion pops up */
export const meta = {
  name: 'Summon', size: [120, 120], origin: [60, 90], duration: 0.85, loop: false,
  options: { palette: ['#0c0614', '#1e0c34', '#3a1a5c', '#5e2c8a', '#8a4cc8', '#b080e8', '#dcc0ff', '#ffffff'], seed: 4 }
};
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const specks = Array.from({ length: 12 }, (_, i) => ({ an: i / 12 * TAU, r: R.range(24, 40), d: R.range(0, 0.08) }));
  const wisps = Array.from({ length: 6 }, (_, i) => ({ s: i % 2 ? 1 : -1, v: R.range(30, 60), ph: R.range(0, TAU) }));
  return {
    draw(p, t) {
      const hole = t < POP ? ease.outQuad(seg(t, 0.05, POP)) : 1 - ease.inQuad(seg(t, POP, POP + 0.3));
      if (hole > 0) { p.ellipse(0, 0, 4 + 12 * hole, 2 + 4 * hole, C[0], 0.9); if (t < POP) p.ellipse(0, 0, 2 + 3 * hole, 1 + hole, C[5], hole); }
      if (t < POP) for (const s of specks) { const u = ease.inCubic(seg(t, s.d, POP)), r = s.r * (1 - u); if (u > 0) p.dot(Math.round(Math.cos(s.an + u * 2) * r), Math.round(Math.sin(s.an + u * 2) * r * 0.4), u > 0.6 ? C[6] : C[4], 0.4 + 0.6 * u); }
      const b = t - POP; if (b < 0) return;
      for (const w of wisps) {   /* kicked out, then curling up */
        const u = seg(b, 0, 0.5); if (u >= 1) continue;
        for (let k = 0; k < 3; k++) { const uu = Math.max(0, u - k * 0.04), x = w.s * w.v * (1 - Math.exp(-4 * uu)) / 4 * 3 + Math.sin(w.ph + uu * 9) * 2, y = -uu * 30 * uu;
          p.dot(Math.round(x), Math.round(y), k ? C[3] : C[5], (1 - u) * (k ? 0.5 : 1)); }
      }
    }
  };
}
