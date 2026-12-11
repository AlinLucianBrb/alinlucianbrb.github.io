/* An enemy dying (the game's own pixelfx effect), its spirit leaving, after Disney's rules (CLAUDE.md):
   - anticipation and squash: the body sinks, squashed flat for a picture, in its own colours;
   - stretch: it turns to light in the colour of the blow that killed it and stretches up;
   - arcs: it rises on an S-curve, swaying;
   - follow-through: it breaks into motes from the top down, each drifting up on its own sway; a boss also kicks dust out
     sideways along the ground as it sinks.
   No ring. Options: body (the enemy's picture this moment: { w, h, c }), foot ([x, y] in it), K (board px a pixel of it,
   whole), flip, big, palette (the blow's colour as a ramp). Origin at its feet; the board's own pixel (size 'small'). */
import { fit, ease, seg, Rng, TAU, hex, WHITE } from '../../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Spirit', size: [160, 220], origin: [80, 200], duration: 0.85, loop: false,
  options: { palette: ['#3a2a08', '#6b4c0c', '#a4780f', '#d9a41c', '#ffc94a', '#ffe7a0', '#fff3c4', '#ffffff'], body: null, foot: [0, 0], K: 1, flip: false, big: false, seed: 2 }
};
const SINK = 0.06, TURN = 0.14, DUST = hex('#bfae8c'), DUST_HI = hex('#d8cbb0');
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), B = o.body, K = Math.max(1, Math.round(o.K)), [fx, fy] = o.foot;
  const lum = c => ((c & 255) * 0.3 + ((c >>> 8) & 255) * 0.59 + ((c >>> 16) & 255) * 0.11) / 255;
  /* its pixels as [x, y (px from the feet, up is negative), shade 0-1, hash], the ones that show */
  const px = [];
  if (B) for (let y = 0; y < B.h; y++) for (let x = 0; x < B.w; x++) {
    const c = B.c[y * B.w + x]; if ((c >>> 24) < 128) continue;
    const solid = (a, b) => a >= 0 && b >= 0 && a < B.w && b < B.h && (B.c[b * B.w + a] >>> 24) >= 128;
    const edge = !solid(x - 1, y) || !solid(x + 1, y) || !solid(x, y - 1) || !solid(x, y + 1);
    px.push([((o.flip ? B.w - 1 - x : x) - (o.flip ? B.w - 1 - fx : fx)) * K, (y - fy) * K, edge ? 2 : lum(c), c, (x * 7 + y * 13) % 5]);
  }
  const top = px.reduce((m, q) => Math.min(m, q[1]), 0), H = -top || 1;
  const dust = o.big ? Array.from({ length: 8 }, (_, i) => ({ s: i % 2 ? 1 : -1, v: R.range(60, 120), r: R.range(2, 4) })) : [];
  return {
    draw(p, t) {
      if (t < SINK) {   /* sinks: squashed flat in its own colours (rows dropped, so whole pixels) */
        const sy = 0.8;
        for (const [x, y, , c] of px) for (let a = 0; a < K; a++) for (let b = 0; b < K; b++) { const yy = Math.round((y + b) * sy); p.dot(x + a + Math.round((x + a) * 0.08), yy, c); }
        return;
      }
      const b = t - SINK, rise = ease.inOutSine(seg(b, 0.03, 0.6)), up = rise * 34, sway = Math.sin(rise * TAU * 0.9) * 6;
      const st = 1 + 0.25 * Math.exp(-b * 10) * (b < TURN ? b / TURN : 1);   /* stretched up as it lifts, then back */
      const cut = top + H * seg(b, 0.08, 0.42) * 1.05;   /* above this row it has broken into motes */
      for (const [x, y, l, , h] of px) {
        const yy = y * st - up, xx = x + sway * (1 - y / top * 0.4);
        if (y >= cut) {   /* still whole: light in the blow's colour, its shading kept */
          const c = b < 0.04 || l > 1 ? WHITE : l > 0.55 ? C[6] : l > 0.3 ? C[5] : l > 0.15 ? C[4] : C[3];   /* its own shading, lit; a bright edge */
          for (let a = 0; a < K; a++) for (let q = 0; q < K; q++) p.dot(Math.round(xx + a), Math.round(yy + q * st), c);
        } else if (h === 0) {   /* broken off: a mote drifting up on its own sway */
          const k = (cut - y) / H, my = yy - k * 40, mx = xx + Math.sin(x * 0.3 + k * 8) * 4 * k;
          p.dot(Math.round(mx), Math.round(my), k < 0.3 ? C[7] : C[5], Math.max(0, 1 - k * 1.6) * (1 - seg(b, 0.45, 0.7)));
        }
      }
      for (const d of dust) {   /* a boss: dust kicked out sideways along the ground */
        const u = seg(t, 0, 0.5); if (u >= 1) continue;
        const x = d.s * d.v * (1 - Math.exp(-4 * u)) / 4 * 2, r = Math.max(1, Math.round(d.r * (u < 0.2 ? 0.5 + u * 2.5 : 1 - (u - 0.2))));
        p.circle(Math.round(x), -r, r, DUST, 1 - u); p.circle(Math.round(x) - 1, -r - 1, Math.max(1, r - 1), DUST_HI, 1 - u);
      }
    }
  };
}
