/* A shop tile upgraded (the game's own pixelfx effect, js/game/pixelfx.js), lying flat on the ground, after Disney's rules
   (CLAUDE.md):
   - anticipation: the tile's outline pulls in a few pixels and dims;
   - then it snaps out past the tile's edge (stretch) and springs back onto it (follow-through), its corners flashing;
   - a faint second square runs out as a shockwave, a band of light sweeps in from the edges (timing: quick, it's small);
   - motes rise off it, swaying (arcs).
   No column (that means a legendary relic). Options: palette (the tile's colour as a dark-to-light ramp), half (half the
   tile's width, local px), level (1-3: brighter). */
import { fit, seg, ease, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { settle } from './_moves.js';

export const meta = {
  name: 'Tile glow', size: [90, 90], origin: [45, 45], duration: 1.2, loop: false,
  options: { palette: ['#08202c', '#0f3a50', '#17607e', '#2290b4', '#5ad1ff', '#9be6ff', '#d6f6ff', '#ffffff'], half: 20, level: 1, seed: 5 }
};
const SNAP = 0.14;

const square = (p, e, c, a) => { e = Math.round(e); p.rect(-e, -e, 2 * e, 1, c, a); p.rect(-e, e - 1, 2 * e, 1, c, a); p.rect(-e, -e, 1, 2 * e, c, a); p.rect(e - 1, -e, 1, 2 * e, c, a); };

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), H = Math.round(o.half);
  const motes = Array.from({ length: 6 + 3 * o.level }, () => ({ x: R.range(-H, H), y: R.range(-H, H), d: R.range(SNAP, SNAP + 0.35), ph: R.range(0, TAU) }));
  return {
    draw(p, t) {
      if (t < SNAP) { square(p, H - 3 * ease.inQuad(t / SNAP), C[3], 0.6); return; }   /* anticipation: pulling in */
      const b = t - SNAP, fade = 1 - seg(t, 0.65, 1.2), s = settle(b, 0.18, 22);
      square(p, H * s, C[6], fade); square(p, H * s - 1, C[5], fade * 0.7);   /* out past the edge and back */
      const sw = seg(b, 0, 0.3);   /* the shockwave square */
      if (sw < 1) square(p, H + 2 + ease.outExpo(sw) * 9, sw < 0.3 ? WHITE : C[5], 1 - sw);
      const u = seg(b, 0.02, 0.5), inset = Math.round(ease.outCubic(u) * (H - 3));   /* the band sweeping in */
      if (u < 1) for (let k = 0; k < 2; k++) square(p, H - inset - k, C[6], fade * (k ? 0.5 : 0.9) * (1 - u * 0.5));
      p.glow(0, 0, H, C[4], 0.25 * fade * (0.6 + 0.2 * o.level));
      if (b < 0.2) for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {   /* the corners flash */
        const x = sx * (H - 1), y = sy * (H - 1), a = 1 - b / 0.2;
        p.dot(x, y, WHITE, a); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.dot(x + dx * 2, y + dy * 2, C[6], a);
        p.light(x, y, C[6], 1.2 * a);
      }
      for (const m of motes) { const q = t - m.d; if (q > 0 && q < 0.6 && Math.sin(q * 25 + m.ph) > 0) p.dot(Math.round(m.x + Math.sin(q * 8 + m.ph) * 2), Math.round(m.y - q * 10), q < 0.25 ? WHITE : C[5], fade); }
    }
  };
}
