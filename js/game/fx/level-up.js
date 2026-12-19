/* Level up (the game's own pixelfx effect, js/game/pixelfx.js), after Disney's rules (CLAUDE.md):
   - anticipation: gold motes gather in to his feet on curling paths and the ground under him brightens;
   - timing and arcs: three arrows launch fast up the hero, one after another, the outer two curving out;
   - squash & stretch: the arrows are long and thin while fast and squat as they slow; LEVEL UP pops up squashed,
     stretches as it jumps, squashes when it lands;
   - follow-through: the word springs back into shape, a glint runs along it, it drifts up as it fades.
   No column and no ring: those mean a legendary relic and an ultimate. Local px, the origin at the hero's feet. */
import { fit, ease, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { keys, settle, text } from './_moves.js';
import { WRAP } from './floor.js';

export const meta = {
  name: 'Level up', size: [96, 130], origin: [48, 122], duration: 1.55, loop: false,
  options: { palette: ['#3a2108', '#6b3c0c', '#a4610f', '#d98a1c', '#ffc94a', '#ffe27a', '#fff3c4', '#ffffff'], seed: 7, top: -66 }
};
const GO = 0.2;   /* the arrows launch */

/* An arrow head (^) w wide each side, 2 px thick, its tip at (x, y); long: extra copies trailing below (the stretch). */
function chevron(p, x, y, w, c, a, long = 0) {
  for (let s = long; s >= 0; s--) {
    const cs = s ? c : c, as = a * (s ? 0.35 / s : 1), yy = y + s * 3;
    for (let i = 0; i <= w; i++) for (const d of [0, 1]) { p.dot(x - i, yy + i + d, cs, as); p.dot(x + i, yy + i + d, cs, as); }
  }
}

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), top = o.top;
  const gather = Array.from({ length: 10 }, (_, i) => ({ an: i / 10 * TAU + R.range(-0.2, 0.2), r: R.range(16, 24), d: R.range(0, 0.05) }));
  const motes = Array.from({ length: 8 }, () => ({ x: R.range(-12, 12), y: R.range(-50, -12), v: R.range(30, 55), d: R.range(GO, GO + 0.35), ph: R.range(0, TAU) }));
  return {
    draw(p, t) {
      /* anticipation: motes spiralling in to his feet, the ground under him brightening */
      if (t < GO + 0.04) {
        for (const m of gather) {
          const u = ease.inQuad(seg(t, m.d, GO)), r = m.r * (1 - u), an = m.an + u * 2.2;
          p.dot(Math.round(Math.cos(an) * r), Math.round(-4 + Math.sin(an) * r * WRAP - u * 6), u > 0.7 ? C[7] : C[5], 0.4 + 0.6 * u);
        }
        const g = seg(t, 0, GO);
        p.ellipse(0, 0, 6 + 8 * g, 2 + 3 * g, C[4], 0.35 * g);
        p.glow(0, -6, 10 + 6 * g, C[4], 0.3 * g);
      }
      /* three arrows, launched fast and slowing (outExpo), the outer two curving out; long while fast, squat when slow */
      for (let i = 0; i < 3; i++) {
        const u = seg(t, GO + i * 0.09, GO + i * 0.09 + 0.8);
        if (u <= 0 || u >= 1) continue;
        const e = ease.outExpo(u), y = -12 - e * (-top - 18), side = (i - 1) * 6 * Math.sin(e * Math.PI * 0.6);
        const fastness = 1 - Math.min(1, u * 3), a = u < 0.08 ? u / 0.08 : 1 - Math.max(0, u - 0.55) / 0.45;
        const w = Math.round(4 + 2 * (1 - fastness)), long = Math.round(fastness * 3);
        chevron(p, Math.round(side), Math.round(y), w, u < 0.25 ? C[6] : C[4], a, long);
        chevron(p, Math.round(side), Math.round(y) + 3, Math.max(2, w - 2), C[3], a * 0.8);
        p.glow(side, y + 3, 9, C[4], 0.35 * a);
      }
      /* sparks drifting up with them, swaying (arcs) */
      for (const m of motes) {
        const u = t - m.d;
        if (u <= 0 || u > 0.9 || Math.sin(u * 30 + m.ph) < -0.3) continue;
        p.dot(Math.round(m.x + Math.sin(u * 6 + m.ph) * 3), Math.round(m.y - u * m.v), u < 0.4 ? C[6] : C[4], 1 - u / 0.9);
      }
      /* LEVEL UP: squashed as it appears, stretched as it jumps, squashed as it lands, springing back, drifting up */
      const T0 = GO + 0.12;
      if (t > T0) {
        const lt = t - T0, land = 0.22, fade = seg(t, 1.2, 1.55);
        let sx, sy, y;
        if (lt < 0.08) { sx = 1.3; sy = 0.55; y = top; }   /* crouched */
        else if (lt < land) { const u = seg(lt, 0.08, land); sx = 0.85; sy = 1.4; y = top - Math.sin(u * Math.PI) * 9; }   /* the jump */
        else { const s = settle(lt - land, 0.4); sx = 2 - s; sy = s; y = top; }   /* the landing */
        y -= ease.inQuad(fade) * 7;
        const shade = (gx, gy) => (gy < 2 ? C[6] : gy < 4 ? C[5] : gy < 6 ? C[4] : C[3]);
        const w = text(p, 'LEVEL UP', 0, Math.round(y), shade, { sx, sy, outline: C[0], a: 1 - fade });
        if (lt < 0.3) p.glow(0, y - 3, 24, C[5], 0.45 * (1 - lt / 0.3));
        const g = seg(lt, 0.4, 0.65);   /* a glint running along the word */
        if (g > 0 && g < 1) { const gx = Math.round(-w / 2 + g * w); for (const yy of [-9, -8, 1]) p.dot(gx, Math.round(y) + yy, WHITE, 1 - fade); p.light(gx, y - 4, C[6], 0.9); }
      }
    }
  };
}
