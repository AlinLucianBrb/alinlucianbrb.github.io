/* Level up (the game's own pixelfx effect, js/game/pixelfx.js): gold arrows rising up the hero, then LEVEL UP in pixel
   letters jumping up over the head. No column and no ring: those mean a legendary relic and an ultimate.
   Local art px, the origin at the hero's feet, up is negative y. */
import { fit, ease, clamp, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Level up', size: [80, 124], origin: [40, 118], duration: 1.4, loop: false,
  options: { palette: ['#3a2108', '#6b3c0c', '#a4610f', '#d98a1c', '#ffc94a', '#ffe27a', '#fff3c4', '#ffffff'], seed: 7, top: -84 }
};

/* An arrow head (^), w wide and 2 px thick, its tip at (x, y). */
function chevron(p, x, y, w, c, a) {
  for (let i = 0; i <= w; i++) { p.dot(x - i, y + i, c, a); p.dot(x - i, y + i + 1, c, a); p.dot(x + i, y + i, c, a); p.dot(x + i, y + i + 1, c, a); }
}

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const motes = Array.from({ length: 8 }, () => ({ x: R.range(-14, 14), y: R.range(-60, -10), v: R.range(30, 55), d: R.range(0, 0.4), ph: R.range(0, TAU) }));
  return {
    draw(p, t) {
      const top = o.top;
      /* three arrows rising one after another, bright at the tip, fading at the top */
      for (let i = 0; i < 3; i++) {
        const u = seg(t, i * 0.12, i * 0.12 + 0.75);
        if (u <= 0 || u >= 1) continue;
        const y = -14 - ease.outCubic(u) * (-top - 30), a = u < 0.15 ? u / 0.15 : 1 - Math.max(0, u - 0.6) / 0.4;
        chevron(p, 0, Math.round(y), 6, u < 0.3 ? C[6] : C[4], a);
        chevron(p, 0, Math.round(y) + 3, 4, C[3], a * 0.8);
        p.glow(0, y + 3, 9, C[4], 0.35 * a);
      }
      /* sparks drifting up with them */
      for (const m of motes) {
        const u = t - m.d;
        if (u <= 0 || u > 0.9) continue;
        if (Math.sin(u * 30 + m.ph) < -0.3) continue;
        p.dot(m.x + Math.sin(u * 6 + m.ph) * 2, m.y - u * m.v, u < 0.4 ? C[6] : C[4], 1 - u / 0.9);
      }
      /* LEVEL UP: jumps up into place over the head, holds, then floats a little higher as it fades */
      const s = seg(t, 0.18, 0.45);
      if (s > 0) {
        const fade = 1 - seg(t, 1.05, 1.4), y = top - 6 + (1 - ease.outBack(s, 2.4)) * 12 - seg(t, 1.05, 1.4) * 6;
        const shade = (gx, gy) => (gy < 2 ? C[6] : gy < 4 ? C[5] : gy < 6 ? C[4] : C[3]);
        p.text('LEVEL UP', 0, Math.round(y), shade, { font: 'big', align: 'center', outline: C[0], a: fade });
        if (t < 0.5) p.glow(0, y + 3, 26, C[5], 0.5 * (1 - seg(t, 0.2, 0.5)));
        /* a glint running along the word */
        const g = seg(t, 0.45, 0.75);
        if (g > 0 && g < 1) { const gx = -24 + g * 48; p.dot(gx, y - 2, WHITE, fade); p.dot(gx, y + 8, WHITE, fade); p.light(gx, y + 3, C[6], 0.8); }
      }
    }
  };
}
