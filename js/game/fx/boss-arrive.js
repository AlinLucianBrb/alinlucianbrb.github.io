/* A boss arrives (the game's own pixelfx effect; enemy look, EFFECTS-SPEC.md: things pull in, dark with a bright core).
   Anticipation: the ground under it darkens and spreads while dark specks are pulled in and the view's shake builds
   (juice.js); then one stomp: dust blasts out sideways along the ground and pebbles are thrown up on arcs and bounce
   (follow-through); the dark pool drains away. Heavy, so slow (timing). No ring. Origin at its feet, lying on the
   ground (layer under); the board's own pixel (size 'small'). */
import { fit, ease, seg, Rng, TAU, hex } from '../../vendor/pixelfx/core/index.js';
import { spark } from './_moves.js';
import { FLOOR } from './floor.js';

export const STOMP = 0.5;   /* when it stamps: the big shake (game.js) */
export const meta = {
  name: 'Boss arrives', size: [260, 200], origin: [130, 104], duration: 1.4, loop: false,
  options: { palette: ['#120608', '#2a0c0e', '#4a1412', '#7a2018', '#a8322a', '#d8503a', '#ff8a5a', '#ffd0b0'], seed: 8 }
};
const DUST = [hex('#8a7a5c'), hex('#bfae8c'), hex('#d8cbb0')];
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const specks = Array.from({ length: 24 }, (_, i) => ({ an: i / 24 * TAU + R.range(-0.1, 0.1), r: R.range(60, 100), d: R.range(0, 0.15) }));
  const dust = Array.from({ length: 14 }, (_, i) => ({ an: (i + 0.5) / 14 * TAU + R.range(-0.2, 0.2), v: R.range(140, 260), r: R.range(3, 6), d: R.range(0, 0.06) }));
  const pebbles = Array.from({ length: 10 }, (_, i) => ({ x: R.range(-20, 20), y: 0, vx: (i % 2 ? 1 : -1) * R.range(30, 90), vy: -R.range(90, 160), g: 520 }));
  return {
    draw(p, t) {
      /* the dark pool: spreads during the wind-up, drains after the stomp */
      const grow = ease.outQuad(seg(t, 0, STOMP)), drain = seg(t, STOMP + 0.2, 1.3), rx = 18 + 56 * grow + 10 * seg(t, STOMP, STOMP + 0.1), a = (1 - drain) * 0.85;
      if (a > 0) {
        p.ellipse(0, 0, rx, rx * FLOOR, C[0], a); p.ellipse(0, 0, rx * 0.7, rx * 0.7 * FLOOR, C[1], a);
        if (t < STOMP) p.ellipse(0, 0, 6 + 10 * grow, 6 + 10 * grow, C[4], 0.5 * grow);   /* the bright core */
      }
      if (t < STOMP) for (const s of specks) {   /* pulled in along the ground */
        const u = ease.inCubic(seg(t, s.d, STOMP)), r = s.r * (1 - u);
        if (u > 0) p.dot(Math.round(Math.cos(s.an + u) * r), Math.round(Math.sin(s.an + u) * r * FLOOR), u > 0.7 ? C[6] : C[3], 0.4 + 0.6 * u);
      }
      const b = t - STOMP;
      if (b < 0) return;
      if (b < 0.06) { p.ellipse(0, 0, 30, 30 * FLOOR, C[6], 1 - b / 0.06); }
      for (const d of dust) {   /* blasted out all round, fast then slowing; swells, then shrinks away */
        const u = b - d.d; if (u < 0 || u > 0.7) continue;
        const run = d.v * (1 - Math.exp(-5 * u)) / 5 * 2.2, x = Math.cos(d.an) * run, y = Math.sin(d.an) * run * 0.8, r = Math.max(1, Math.round(d.r * (u < 0.1 ? 0.4 + u * 6 : 1 - (u - 0.1) / 0.6)));
        p.circle(Math.round(x), Math.round(y - r * 0.5), r, DUST[0]); p.circle(Math.round(x) - 1, Math.round(y - r * 0.5) - 1, Math.max(1, r - 1), DUST[1]);
        if (r > 2) p.dot(Math.round(x) - 2, Math.round(y - r), DUST[2]);
      }
      for (const q of pebbles) if (b < 0.8) spark(p, q, b, C[3], 1, 4);
    }
  };
}
