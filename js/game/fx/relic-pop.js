/* A relic taken (the game's own pixelfx effect, js/game/pixelfx.js): the relic's own icon comes out of the hero the way
   loot does (CLAUDE.md): 1. it wobbles and squashes at his chest (anticipation), 2. stretches as it shoots up, 3. slams
   into place over his head (overshoots, sinks in, springs back: follow-through), 4. a flash of light, 5. a shockwave ring,
   6. sparks thrown out on arcs. It hangs there in a star of rays in its rarity's colour, then floats away. A legendary relic:
   the same, twice as big; and with column (played as well, behind the hero) the column of light it rides up on.
   Options: icon (the icon's pixels: { w, h, c } from pixelfx.js imageCells; none: only the rays), big, column, top (the
   top of the hero's head, local px). */
import { fit, ease, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { keys, settle, icon, spark } from './_moves.js';

export const meta = {
  name: 'Relic pop', size: [150, 200], origin: [75, 190], duration: 1.9, loop: false,
  options: { palette: ['#1d0f33', '#33195c', '#53299a', '#7d46d6', '#9b6bff', '#c3a6ff', '#e8dcff', '#ffffff'], icon: null, big: false, column: false, top: -66, seed: 9 }
};
/* the beats, in seconds */
const WOB = 0.24, UP = 0.38, SLAM = 0.44, OUT = 1.35, END = 1.85;

export function create(o) {
  const C = fit(o.palette, 8), k = o.big ? 2 : 1, ic = o.icon || { w: 12, h: 12, c: new Uint32Array(144).fill(0) }, R = new Rng(o.seed);
  const chest = -30, rest = o.top + 2;   /* the icon's foot: at his chest, then just over his head */
  const sparks = Array.from({ length: o.big ? 16 : 10 }, (_, i) => { const an = -Math.PI / 2 + (i / (o.big ? 16 : 10) - 0.5) * 2.6 + R.range(-0.15, 0.15), v = R.range(70, 120) * (o.big ? 1.3 : 1); return { x: 0, y: 0, vx: Math.cos(an) * v, vy: Math.sin(an) * v, g: 260, w: R.range(0, 1) }; });
  /* where the icon's foot is, and its squash (sx, sy), at time t */
  const pose = t => {
    if (t < WOB) {   /* 1. wobbling, squashed, growing out of him */
      const u = t / WOB, sq = 0.72 + 0.1 * Math.sin(u * 22), grow = o.big ? 0.35 + 0.4 * u : 1;   /* a big one grows into it */
      return { y: chest + (o.big ? 10 : 0), dx: Math.round(Math.sin(u * 30) * 2 * (1 - u * 0.5)), sx: (1.25 - 0.1 * u) * grow, sy: sq * grow, a: Math.min(1, u * 4) };
    }
    if (t < UP) {   /* 2. shooting up, stretched, on a slight arc */
      const u = ease.inQuad(seg(t, WOB, UP));
      return { y: chest + (rest - 8 * k - chest) * u, dx: Math.round(Math.sin(u * Math.PI) * 3), sx: 0.8, sy: 1.35, a: 1, fast: true };
    }
    if (t < SLAM) {   /* 3. dropping the last bit into place */
      const u = seg(t, UP, SLAM);
      return { y: rest - 8 * k * (1 - ease.inQuad(u)), dx: 0, sx: 0.9, sy: 1.15, a: 1 };
    }
    const s = settle(t - SLAM, 0.32), out = seg(t, OUT, END);   /* the slam's squash, springing back; then floating off */
    return { y: rest - ease.inQuad(out) * 14, dx: 0, sx: 2 - s, sy: s, a: 1 - out };
  };
  return {
    draw(p, t) {
      const P = pose(t), cy = P.y - ic.h * k / 2;   /* the icon's middle */
      if (o.column) {   /* the column it rides up on: thin while it climbs, flaring at the slam, then fading */
        if (t < WOB * 0.6 || t > OUT) return;
        const top = t < SLAM ? P.y - ic.h * k * P.sy : rest - ic.h * k, flare = t >= SLAM ? 1 - seg(t, SLAM, SLAM + 0.5) : 0;
        const w = 1 + Math.round(3 * flare), a = t < SLAM ? 0.8 : 0.9 * (1 - seg(t, SLAM + 0.2, OUT));
        p.rect(-w - 1, Math.round(top), 2 * w + 2, -Math.round(top), C[4], a * 0.8);
        p.rect(-w, Math.round(top), 2 * w, -Math.round(top), flare > 0.5 ? WHITE : C[6], a);
        p.glowLine(0, 0, 0, top, 5 + 6 * flare, C[4], 0.45 * a);
        return;
      }
      const lit = t >= SLAM && t < SLAM + 0.07;   /* 4. the light: the icon white for a moment */
      /* behind it, once it has landed: a star of rays, overshooting out and settling, turning slowly */
      if (t > SLAM) {
        const rl = (o.big ? 44 : 26) * (1 - 0.35 * seg(t, OUT, END)) * Math.min(1.25, ease.outBack(seg(t, SLAM, SLAM + 0.3), 2.5)), turn = (t - SLAM) * 0.7;
        for (let i = 0; i < 10; i++) {
          const an = turn + i * TAU / 10, L = rl * (i % 2 ? 0.6 : 1);
          p.line(0, cy, Math.cos(an) * L, cy + Math.sin(an) * L, u => (u < 0.3 ? C[5] : C[4]), u => (1 - u) * P.a * 0.85);
        }
        p.glow(0, cy, 14 * k + 6, C[4], 0.5 * P.a);
      }
      /* the climb's smear: two fading copies below it, in its colour */
      if (P.fast) for (let i = 1; i <= 2; i++) icon(p, ic, P.dx, P.y + i * 5 * k, k, P.sx, P.sy, 0.45 / i, C[5]);
      if (o.icon) icon(p, ic, P.dx, P.y, k, P.sx, P.sy, P.a, 0, lit ? 0.6 : 0);
      if (lit) p.glow(0, cy, 12 + 4 * k, WHITE, o.big ? 0.4 : 0.7);
      /* 5. the shockwave: a ring snapping out from it */
      const sw = seg(t, SLAM, SLAM + 0.32);
      if (sw > 0 && sw < 1) { const r = ic.w * k / 2 + 2 + ease.outExpo(sw) * 22 * k; p.ring(0, cy, r, sw < 0.3 ? 2 : 1, sw < 0.3 ? WHITE : C[6], 1 - sw); }
      /* 6. sparks thrown out of it on arcs, stretched while fast */
      const st = t - SLAM;
      if (st > 0 && st < 0.9) for (const s of sparks) { const life = 0.6 + s.w * 0.3; if (st < life) spark(p, { ...s, y: cy }, st, st < 0.08 ? C[6] : s.w > 0.5 ? C[5] : C[4], 1 - st / life);   /* the rarity's own colour (Dec 12), not white */ }
      /* twinkles at its corners while it hangs */
      if (t > SLAM + 0.25 && t < OUT) for (let i = 0; i < 4; i++) {
        if (Math.sin(t * 17 + i * 1.9) < 0.3) continue;
        const an = i * TAU / 4 + 0.6, r = ic.w * k / 2 + 4, x = Math.round(Math.cos(an) * r), y = Math.round(cy + Math.sin(an) * r);
        p.dot(x, y, C[6], P.a); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.dot(x + dx, y + dy, C[4], P.a);
      }
    }
  };
}
