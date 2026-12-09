/* An evolution (the game's own pixelfx effect, js/game/pixelfx.js): a white flash on the hero (the game also lights the
   figure itself), a burst of rays and shards in the new form's colour, and the form's name stamped over the head a letter
   at a time. No column (that means a legendary relic). Options: name, palette (the form's colour as a dark-to-light ramp). */
import { fit, ease, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { textWidth } from '../../vendor/pixelfx/core/font.js';

export const meta = {
  name: 'Evolution burst', size: [220, 180], origin: [110, 170], duration: 2, loop: false,
  options: { palette: ['#2a0c08', '#5a1810', '#8f2a1a', '#c8442a', '#e05a4a', '#ff9a7a', '#ffd6c8', '#ffffff'], name: 'EVOLVED', seed: 11, top: -84 }
};

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), chest = -36;
  const rays = Array.from({ length: 18 }, (_, i) => ({ a: (i / 18) * TAU + R.range(-0.08, 0.08), L: R.range(40, 70) * (i % 3 ? 0.7 : 1) }));
  const shards = Array.from({ length: 22 }, () => { const a = R.range(0, TAU), v = R.range(60, 130); return { vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.8 - 40, s: R.range(1, 2.6), w: R.range(0, 1) }; });
  const name = String(o.name || '').toUpperCase();
  return {
    draw(p, t) {
      /* the flash */
      if (t < 0.14) { p.circle(0, chest, 26 * (1 - t / 0.14) + 4, WHITE); p.glow(0, chest, 44, C[6], 0.9 * (1 - t / 0.14)); }
      /* rays shooting out and thinning */
      const u = seg(t, 0.02, 0.6);
      if (u > 0 && u < 1) for (const r of rays) {
        const L = r.L * ease.outExpo(u), s = L * 0.35 * u;
        p.line(Math.cos(r.a) * s, chest + Math.sin(r.a) * s * 0.8, Math.cos(r.a) * L, chest + Math.sin(r.a) * L * 0.8, (q) => (q < 0.5 ? C[6] : C[4]), (q) => (1 - u) * (0.4 + 0.6 * (1 - q)));
      }
      /* shards flung out, falling, winking out */
      for (const sh of shards) {
        const life = 0.9 + sh.w * 0.4, q = t / life;
        if (q >= 1) continue;
        const x = sh.vx * t, y = chest + sh.vy * t + 90 * t * t, n = Math.max(1, Math.round(sh.s * (1 - q)));
        if (q > 0.7 && Math.sin(t * 40 + sh.w * 9) < 0) continue;
        p.rect(x, y, n, n, q < 0.3 ? C[6] : sh.w > 0.5 ? C[5] : C[4], 1 - q * 0.6);
      }
      /* the name, a letter at a time, each dropping into place */
      if (name) {
        const w = textWidth(name, 'big'), x0 = -Math.round(w / 2), fade = 1 - seg(t, 1.6, 2), y = o.top - 8;
        let x = x0;
        for (let i = 0; i < name.length; i++) {
          const ch = name[i], cw = textWidth(ch, 'big');
          const s = seg(t, 0.3 + i * 0.04, 0.5 + i * 0.04);
          if (s > 0 && ch !== ' ') {
            const dy = (1 - ease.outBack(s, 2.2)) * -10;
            p.text(ch, x, Math.round(y + dy), (gx, gy) => (gy < 2 ? C[7] : gy < 4 ? C[6] : C[5]), { font: 'big', outline: C[0], a: fade });
          }
          x += cw + 1;
        }
        const g = seg(t, 0.3, 0.7);
        if (g > 0 && g < 1) p.glow(0, y + 3, w / 2 + 8, C[5], 0.4 * (1 - g));
      }
    }
  };
}
