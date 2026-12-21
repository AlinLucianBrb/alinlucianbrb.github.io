/* A critical hit (the game's own pixelfx effect), after Disney's rules (CLAUDE.md):
   - anticipation: a hit-stop: the enemy is held still for two pictures (juice.js holdOf) while a point of light pinches in;
   - squash & stretch: a sharp 4-pointed star cracks open, its arm along the blow long, the other short, then springs back
     to its shape (settle) and snaps shut a pixel at a time;
   - arcs and follow-through: hot streaks fly on along the blow, curving down a little as they slow.
   Options: dir ([x, y], the blow's direction), palette. Origin at the body's middle; the board's own pixel (size 'small'). */
import { fit, ease, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { settle } from './_moves.js';
import { CRIT_MORE } from './crit-look.js';

const STAR = 1.5;   /* Dec 21: the star half as big again and CRIT_MORE times the streaks, so a crit is told apart at a glance */

export const HOLD = 0.08;   /* the hit-stop, real s */
export const meta = {
  name: 'Critical hit', size: [120, 100], origin: [60, 52], duration: 0.55, loop: false,
  options: { palette: ['#3a1c06', '#6b3408', '#a45a10', '#d9861c', '#ffc94a', '#ffe27a', '#fff3c4', '#ffffff'], dir: null, seed: 4 }
};
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const l = o.dir ? Math.hypot(o.dir[0], o.dir[1]) : 0, d = l > 0.01 ? [o.dir[0] / l, o.dir[1] / l * 0.5] : [R.range(-1, 1) < 0 ? -1 : 1, 0];
  const dl = Math.hypot(d[0], d[1]), ux = d[0] / dl, uy = d[1] / dl;
  const streaks = Array.from({ length: Math.round(6 * CRIT_MORE) }, () => { const side = R.range(-0.6, 0.6), s = R.range(160, 260); return { vx: (ux - uy * side) * s, vy: (uy + ux * side) * s - R.range(20, 60), L: R.range(0.22, 0.34) }; });
  /* an arm of the star from the middle along (ax, ay), n px long, 3 px wide at the root */
  const arm = (p, ax, ay, n, a) => {
    for (let i = 0; i <= n; i++) {
      const k = i / (n || 1), w = k < 0.3 ? 1 : 0, c = k < 0.35 ? WHITE : k < 0.75 ? C[5] : C[3];
      p.dot(Math.round(ax * i), Math.round(ay * i), c, a);
      if (w) { p.dot(Math.round(ax * i - ay), Math.round(ay * i + ax), C[5], a); p.dot(Math.round(ax * i + ay), Math.round(ay * i - ax), C[5], a); }
    }
  };
  return {
    draw(p, t) {
      if (t < HOLD) {   /* the pinch: a point of light drawing in */
        const g = seg(t, 0, HOLD), r = Math.round(6 * STAR * (1 - g));
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.dot(a * r, b * r, C[6], 0.5 + 0.5 * g);
        p.dot(0, 0, WHITE, g);
        return;
      }
      const b = t - HOLD, shut = seg(b, 0.2, 0.32), s = settle(b, 0.3, 30) * (1 - ease.inQuad(shut));
      if (b < 0.05) p.glow(0, 0, 14 * STAR, C[5], 0.9 * (1 - b / 0.05));
      if (s > 0.05) {
        const longA = Math.round(16 * STAR * s * (1 + 0.5 * Math.exp(-b * 18))), shortA = Math.round(8 * STAR * s / (1 + 0.4 * Math.exp(-b * 18)));
        arm(p, ux, uy, longA, 1); arm(p, -ux, -uy, Math.round(longA * 0.7), 1);
        arm(p, -uy, ux, shortA, 1); arm(p, uy, -ux, shortA, 1);
      }
      for (const q of streaks) {   /* hot streaks on along the blow, bending down as they slow */
        const u = seg(b, 0.01, q.L); if (u <= 0 || u >= 1) continue;
        const k = (1 - Math.exp(-6 * b)) / 6, x = q.vx * k, y = q.vy * k + 120 * b * b, len = Math.round(6 * (1 - u)) + 1, sp = Math.hypot(q.vx, q.vy);
        p.line(Math.round(x), Math.round(y), Math.round(x - q.vx / sp * len), Math.round(y - q.vy / sp * len), i => (i < 0.3 ? C[7] : C[4]));
      }
    }
  };
}
