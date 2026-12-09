/* A shop tile upgraded (the game's own pixelfx effect, js/game/pixelfx.js), lying flat on the ground: the tile's square lights
   up from its edges inward, its corners flash, a few motes rise. No column (that means a legendary relic).
   Options: palette (the tile's colour as a dark-to-light ramp), half (half the tile's width in art px), level (1-3: brighter). */
import { fit, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Tile glow', size: [72, 72], origin: [36, 36], duration: 1.1, loop: false,
  options: { palette: ['#08202c', '#0f3a50', '#17607e', '#2290b4', '#5ad1ff', '#9be6ff', '#d6f6ff', '#ffffff'], half: 25, level: 1, seed: 5 }
};

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), H = Math.round(o.half);
  const motes = Array.from({ length: 6 + 3 * o.level }, () => ({ x: R.range(-H, H), y: R.range(-H, H), d: R.range(0, 0.4), ph: R.range(0, TAU) }));
  return {
    draw(p, t) {
      const fade = 1 - seg(t, 0.6, 1.1);
      /* the edge band moving in from the border, two px wide */
      const u = seg(t, 0, 0.55), inset = Math.round(u * (H - 3));
      for (let b = 0; b < 2; b++) {
        const e = H - inset - b, a = fade * (b ? 0.6 : 1);
        if (e < 1) continue;
        p.rect(-e, -e, 2 * e, 1, C[6], a); p.rect(-e, e - 1, 2 * e, 1, C[6], a);
        p.rect(-e, -e, 1, 2 * e, C[6], a); p.rect(e - 1, -e, 1, 2 * e, C[6], a);
      }
      /* the border itself, lit and staying a moment */
      p.rect(-H, -H, 2 * H, 1, C[5], fade); p.rect(-H, H - 1, 2 * H, 1, C[5], fade); p.rect(-H, -H, 1, 2 * H, C[5], fade); p.rect(H - 1, -H, 1, 2 * H, C[5], fade);
      p.glow(0, 0, H, C[4], 0.25 * fade * (0.6 + 0.2 * o.level));
      /* the corners flash */
      if (t < 0.25) for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { const x = sx * (H - 1), y = sy * (H - 1); p.dot(x, y, WHITE); p.light(x, y, C[6], 1.2 * (1 - t / 0.25)); }
      /* motes winking on the tile */
      for (const m of motes) { const q = t - m.d; if (q > 0 && q < 0.6 && Math.sin(q * 25 + m.ph) > 0) p.dot(m.x, m.y - q * 6, q < 0.3 ? WHITE : C[5], fade); }
    }
  };
}
