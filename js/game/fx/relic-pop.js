/* A relic taken (the game's own pixelfx effect, js/game/pixelfx.js): the relic's own icon pops up over the hero's head on
   a spinning star of rays in its rarity colour, hangs a moment and floats away. A legendary relic: the same, twice as big,
   on a column of light.
   Options: icon (the icon's pixels: { w, h, c } from pixelfx.js imageCells; none: only the rays), big. */
import { fit, ease, seg, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';

export const meta = {
  name: 'Relic pop', size: [120, 190], origin: [60, 184], duration: 1.7, loop: false,
  options: { palette: ['#1d0f33', '#33195c', '#53299a', '#7d46d6', '#9b6bff', '#c3a6ff', '#e8dcff', '#ffffff'], icon: null, big: false, column: false, top: -84 }
};

export function create(o) {
  const C = fit(o.palette, 8), k = o.big ? 2 : 1, ic = o.icon;
  return {
    draw(p, t) {
      const rise = ease.outBack(seg(t, 0, 0.3), 1.8), out = seg(t, 1.2, 1.7);
      const half = (ic ? ic.h : 20) * k / 2, cy = Math.round(-30 + (o.top + 6 - half + 30) * rise - out * 10), a = 1 - out;
      /* the star of rays behind it, turning slowly, longer for a big one */
      const rays = 10, R = (o.big ? 46 : 26) * ease.outCubic(seg(t, 0.05, 0.4)) * (1 - 0.3 * out), turn = t * 0.8;
      if (R > 2) for (let i = 0; i < rays; i++) {
        const an = turn + (i / rays) * TAU, L = R * (i % 2 ? 0.65 : 1);
        p.line(0, cy, Math.cos(an) * L, cy + Math.sin(an) * L, (u) => (u < 0.4 ? C[6] : C[4]), (u) => (1 - u) * a * 0.9);
      }
      /* column: only the column of light from the ground up to where a big one hangs (a legendary relic, the only moment
         with one), played as well, behind the hero */
      if (o.column) {
        const c = ease.outCubic(seg(t, 0, 0.25)), ca = a * (1 - 0.6 * seg(t, 0.5, 1.2)), wd = 1 + Math.round(3 * (1 - seg(t, 0.1, 0.6)));
        const yTop = cy * c;
        p.rect(-wd, Math.round(yTop), 2 * wd, Math.round(-yTop), C[5], ca);
        p.rect(-Math.max(1, wd - 2), Math.round(yTop), 2 * Math.max(1, wd - 2), Math.round(-yTop), WHITE, ca);
        p.glowLine(0, 0, 0, yTop, 6, C[4], 0.5 * ca);
        return;
      }
      p.glow(0, cy, 14 * k + 6, C[4], 0.45 * a);
      /* the pop: a white flash where it appears */
      if (t < 0.12) p.circle(0, cy, 8 * k * (1 - t / 0.12) + 2, WHITE);
      /* the icon itself, k art px per icon px, just over the head */
      if (ic) {
        const x0 = Math.round(-ic.w * k / 2), y0 = Math.round(cy - ic.h * k / 2);
        for (let y = 0; y < ic.h; y++) for (let x = 0; x < ic.w; x++) {
          const c = ic.c[y * ic.w + x];
          if ((c >>> 24) < 128) continue;
          if (k === 1) p.dot(x0 + x, y0 + y, c, a); else p.rect(x0 + x * k, y0 + y * k, k, k, c, a);
        }
      }
      /* twinkles at its corners */
      const tw = seg(t, 0.3, 1.2);
      if (tw > 0 && tw < 1) for (let i = 0; i < 4; i++) {
        const an = i * TAU / 4 + 0.6, r = (ic ? ic.w * k / 2 : 10) + 4, on = Math.sin(t * 18 + i * 1.7) > 0.2;
        if (!on) continue;
        const x = Math.cos(an) * r, y = cy + Math.sin(an) * r;
        p.dot(x, y, WHITE, a); p.dot(x - 1, y, C[6], a); p.dot(x + 1, y, C[6], a); p.dot(x, y - 1, C[6], a); p.dot(x, y + 1, C[6], a);
      }
    }
  };
}
