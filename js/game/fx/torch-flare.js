/* An enemy got through: a gate torch flares (the game's own pixelfx effect). Anticipation: the flame ducks low for a
   picture; then it shoots up tall and thin (stretch), falls back past its size and settles (follow-through); embers are
   thrown up on arcs and fall. Origin at the torch's flame; the board's own pixel (size 'small'). */
import { fit, ease, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { settle } from './_moves.js';

export const meta = {
  name: 'Torch flare', size: [70, 140], origin: [35, 120], duration: 0.8, loop: false,
  options: { palette: ['#2a0a04', '#5a1408', '#a02a0c', '#d8501a', '#ff8a2c', '#ffb84a', '#ffe08a', '#ffffff'], seed: 6 }
};
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const embers = Array.from({ length: 12 }, () => ({ vx: R.range(-50, 50), vy: R.range(-160, -100), d: R.range(0.08, 0.16) }));
  return {
    draw(p, t) {
      const duck = t < 0.06, b = t - 0.06, s = duck ? 0.6 : Math.max(0, settle(b, 0.5, 18) * (1 - ease.inQuad(seg(b, 0.35, 0.6))));
      const h = Math.round((duck ? 10 : 16 + 60 * Math.exp(-b * 4)) * s), w = Math.max(1, Math.round((duck ? 7 : 6 - 3 * Math.exp(-b * 6)) * Math.min(1, s + 0.3)));
      for (let y = 0; y < h; y++) {   /* a tongue of flame, widest low, swaying at the top */
        const k = y / (h || 1), half = Math.round(w * (1 - k * 0.8)), sx = Math.round(Math.sin(t * 20 + k * 3) * k * 3);
        for (let x = -half; x <= half; x++) p.dot(sx + x, -y, Math.abs(x) < half * 0.4 && k < 0.6 ? C[7] : k < 0.5 ? C[5] : C[4]);
      }
      if (!duck && b < 0.15) p.glow(0, -16, 30, C[5], 1 - b / 0.15);
      for (const e of embers) {
        const u = t - e.d; if (u < 0 || u > 0.6) continue;
        p.dot(Math.round(e.vx * u), Math.round(-14 + e.vy * u + 300 * u * u), u < 0.3 ? C[6] : C[4], 1 - u / 0.6);
      }
    }
  };
}
