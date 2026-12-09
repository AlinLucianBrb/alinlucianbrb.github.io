/* An evolution (the game's own pixelfx effect, js/game/pixelfx.js), the biggest moment on a hero, after Disney's rules
   (CLAUDE.md):
   - anticipation (BURST s): light spirals in to his chest and a dark ring pulls in on the ground under him;
   - then the burst: a white flash (the game lights his figure at BURST too), rays, and a shockwave on the ground;
   - arcs and squash & stretch: shards are flung out on arcs, long while fast, and bounce once where they land;
   - timing: heavy and slow to clear, longer than any other moment;
   - follow-through: the form's name stamps in letter by letter, each stretched as it drops and squashed as it lands,
     springing back; motes drift up after.
   No column (that means a legendary relic). Options: name, palette (the form's colour as a dark-to-light ramp), top. */
import { fit, ease, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { settle, text, spark, groundRing } from './_moves.js';

export const BURST = 0.35;
export const meta = {
  name: 'Evolution burst', size: [220, 190], origin: [110, 176], duration: 2.4, loop: false,
  options: { palette: ['#2a0c08', '#5a1810', '#8f2a1a', '#c8442a', '#e05a4a', '#ff9a7a', '#ffd6c8', '#ffffff'], name: 'EVOLVED', seed: 11, top: -66 }
};

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), chest = -32;
  const inward = Array.from({ length: 16 }, (_, i) => ({ an: i / 16 * TAU, r: R.range(34, 48), d: R.range(0, 0.08), c: i % 3 }));
  const rays = Array.from({ length: 18 }, (_, i) => ({ a: (i / 18) * TAU + R.range(-0.08, 0.08), L: R.range(40, 70) * (i % 3 ? 0.7 : 1) }));
  const shards = Array.from({ length: 22 }, () => { const a = R.range(-Math.PI, 0) + R.range(-0.3, 0.3), v = R.range(70, 150); return { x: 0, y: chest, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, g: 300, w: R.range(0, 1) }; });
  const motes = Array.from({ length: 10 }, () => ({ x: R.range(-20, 20), d: R.range(0.5, 1.1), ph: R.range(0, TAU), v: R.range(18, 32) }));
  const name = String(o.name || '').toUpperCase();
  return {
    draw(p, t) {
      /* anticipation: light spiralling in, the ground ring pulling in, the chest glowing brighter */
      if (t < BURST) {
        const g = seg(t, 0, BURST);
        for (const m of inward) {
          const u = ease.inCubic(seg(t, m.d, BURST)), r = m.r * (1 - u), an = m.an + u * 3;
          if (u <= 0) continue;
          p.dot(Math.round(Math.cos(an) * r), Math.round(chest + Math.sin(an) * r * 0.8), m.c ? C[5] : C[7], 0.3 + 0.7 * u);
          p.dot(Math.round(Math.cos(an - 0.15) * r * 1.08), Math.round(chest + Math.sin(an - 0.15) * r * 0.86), C[4], 0.3 * u);
        }
        groundRing(p, 0, 0, 30 - 22 * ease.inQuad(g), C[1], 0.8);
        p.glow(0, chest, 6 + 14 * g, C[5], 0.25 + 0.5 * g);
        return;
      }
      const b = t - BURST;
      /* the flash */
      if (b < 0.1) { p.circle(0, chest, 7 * (1 - b / 0.1) + 2, WHITE); p.glow(0, chest, 40, C[6], 0.8 * (1 - b / 0.1)); }   /* small: the hero's own figure lights up white (game.js) */
      /* the shockwave along the ground */
      const sw = seg(b, 0, 0.45);
      if (sw < 1) { groundRing(p, 0, 0, 8 + ease.outExpo(sw) * 60, sw < 0.25 ? WHITE : C[5], 1 - sw); groundRing(p, 0, 0, 6 + ease.outExpo(sw) * 44, C[4], 0.6 * (1 - sw)); }
      /* rays shooting out and thinning */
      const u = seg(b, 0.02, 0.6);
      if (u > 0 && u < 1) for (const r of rays) {
        const L = r.L * ease.outExpo(u), s = L * 0.35 * u;
        p.line(Math.cos(r.a) * s, chest + Math.sin(r.a) * s * 0.8, Math.cos(r.a) * L, chest + Math.sin(r.a) * L * 0.8, q => (q < 0.5 ? C[6] : C[4]), q => (1 - u) * (0.4 + 0.6 * (1 - q)));
      }
      /* shards on arcs, bouncing once on the ground, winking out */
      for (const sh of shards) {
        const life = 0.9 + sh.w * 0.5;
        if (b >= life || (b / life > 0.75 && Math.sin(b * 40 + sh.w * 9) < 0)) continue;
        spark(p, sh, b, b < 0.12 ? WHITE : sh.w > 0.5 ? C[5] : C[4], 1 - (b / life) * 0.6, 2);
      }
      /* motes drifting up after, swaying */
      for (const m of motes) { const q = b - m.d; if (q > 0 && q < 0.9 && Math.sin(q * 20 + m.ph) > -0.2) p.dot(Math.round(m.x + Math.sin(q * 5 + m.ph) * 3), Math.round(chest - 6 - q * m.v), C[6], 1 - q / 0.9); }
      /* the name: each letter drops in stretched, lands squashed, springs back */
      if (name) {
        const fade = seg(t, 2.0, 2.4), y = o.top - 6 - ease.inQuad(fade) * 6;
        const each = i => {
          const lt = b - 0.25 - i * 0.05;
          if (lt < 0) return { a: 0 };
          if (lt < 0.1) return { dy: -(1 - ease.inQuad(lt / 0.1)) * 14, sx: 0.8, sy: 1.45 };
          const s = settle(lt - 0.1, 0.45);
          return { sx: 2 - s, sy: s };
        };
        text(p, name, 0, Math.round(y), (gx, gy) => (gy < 2 ? C[7] : gy < 4 ? C[6] : C[5]), { outline: C[0], a: 1 - fade, each });
        const g = seg(b, 0.25, 0.7);
        if (g > 0 && g < 1) p.glow(0, y - 4, name.length * 3 + 8, C[5], 0.35 * (1 - g));
      }
    }
  };
}
