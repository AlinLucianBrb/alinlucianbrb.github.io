/* A hit landing (the game's own pixelfx effect, js/game/pixelfx.js), the most common effect, so the lightest: a contact
   star for a picture or two, stretched along the blow (squash & stretch, fast timing), then a few pieces of the hit's
   damage type flying on with the blow on arcs (follow-through, arcs): glints for physical and holy, flames that lick up
   swaying for fire, shards that fall and bounce for cold, wobbling bubbles for toxic, zigzag sparks for lightning, puffs for
   shadow; a dull grey clink when armour stopped most of it. Drawn at the board's own pixel (size 'small').
   Options: kind (as above, or 'clink'), n (pieces), dir ([x, y], the blow's direction, or none: to both sides), floor (px
   below the origin where the ground is), palette (the type's colour as a ramp), seed. Local px, the origin at the body's
   middle. */
import { fit, ease, seg, Rng, TAU, hex, WHITE } from '../../vendor/pixelfx/core/index.js';

const GREY = [0, 0, 0, hex('#6c7078'), hex('#a8acb4'), hex('#c8ccd4'), 0, 0];   /* a clink: armour stopped it */
export const meta = {
  name: 'Hit', size: [64, 64], origin: [32, 36], duration: 0.6, loop: false,
  options: { palette: ['#3a3026', '#5a4c3a', '#8a7a62', '#b8a890', '#e8e4da', '#f4f0e6', '#fbf9f2', '#ffffff'], kind: 'glint', n: 2, dir: null, floor: 40, seed: 1 }
};
/* how each kind moves: speed (px/s along the blow), up (px/s), gravity, drag, life (s) */
const MOVE = {
  glint:  { sp: 110, up: 70, g: 0, drag: 5, life: 0.22 },
  clink:  { sp: 130, up: 60, g: 0, drag: 7, life: 0.16 },
  flame:  { sp: 50, up: 150, g: -60, drag: 2.5, life: 0.42 },
  shard:  { sp: 130, up: 150, g: 700, drag: 0, life: 0.5 },
  bubble: { sp: 30, up: 80, g: -20, drag: 1.5, life: 0.5 },
  spark:  { sp: 170, up: 60, g: 0, drag: 7, life: 0.2 },
  puff:   { sp: 30, up: 50, g: 0, drag: 2, life: 0.42 }
};
/* a 4-pointed star, arms a long (sx, sy stretch them), the heart white */
export function star(p, x, y, a, C, al = 1, sx = 1, sy = 1) {
  const ax = Math.max(1, Math.round(a * sx)), ay = Math.max(1, Math.round(a * sy));
  for (let i = -ax; i <= ax; i++) p.dot(Math.round(x + i), Math.round(y), i ? (Math.abs(i) === ax ? C[3] : C[5]) : WHITE, al);
  for (let i = -ay; i <= ay; i++) if (i) p.dot(Math.round(x), Math.round(y + i), Math.abs(i) === ay ? C[3] : C[5], al);
}
export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), kind = MOVE[o.kind] ? o.kind : 'glint', M = MOVE[kind];
  const d = o.dir && Math.hypot(o.dir[0], o.dir[1]) > 0.01 ? [o.dir[0] / Math.hypot(o.dir[0], o.dir[1]), o.dir[1] / Math.hypot(o.dir[0], o.dir[1])] : null;
  const pieces = Array.from({ length: Math.max(1, o.n | 0) }, (_, i) => {
    const side = d ? R.range(-0.45, 0.45) : 0, s = M.sp * R.range(0.6, 1);
    const ux = d ? d[0] - d[1] * side : (i % 2 ? 1 : -1) * R.range(0.4, 1), uy = d ? (d[1] + d[0] * side) * 0.5 : 0;
    return { x: R.range(-4, 4), y: R.range(-6, 6), vx: ux * s, vy: uy * s - M.up * R.range(0.6, 1), d: R.range(0, 0.04), ph: R.range(0, TAU), life: M.life * R.range(0.8, 1.2) };
  });
  const at = (q, t) => {   /* where a piece is t s after it leaves: drag, gravity, one bounce on the floor for shards */
    const k = M.drag ? (1 - Math.exp(-M.drag * t)) / M.drag : t;
    let x = q.x + q.vx * k, y = q.y + q.vy * k + 0.5 * M.g * t * t, vy = q.vy * (M.drag ? Math.exp(-M.drag * t) : 1) + M.g * t;
    if (kind === 'shard' && y > o.floor) { y = o.floor - Math.abs(Math.sin((y - o.floor) * 0.08)) * 6; vy = 0; }
    return [x, y, q.vx * (M.drag ? Math.exp(-M.drag * t) : 1), vy];
  };
  return {
    draw(p, t) {
      /* the contact: a white star, long along the blow for one picture, then snapping back small */
      if (t < 0.07) {
        const big = t < 0.035, along = d ? Math.abs(d[0]) > 0.5 : true;
        star(p, 0, 0, kind === 'clink' ? 2 : big ? 4 : 2, kind === 'clink' ? GREY : C, 1, big && along ? 1.6 : 1, big && !along ? 1.6 : 0.7);
      }
      for (const q of pieces) {
        const u = t - q.d; if (u < 0 || u > q.life) continue;
        const [x, y, vx, vy] = at(q, u), left = 1 - u / q.life, sp = Math.hypot(vx, vy);
        switch (kind) {
          case 'glint': case 'clink': {
            const cc = kind === 'clink' ? GREY : C;
            star(p, x, y, left > 0.6 ? 2 : 1, cc, 1); break;
          }
          case 'flame': {   /* licks up swaying; tall while fast, a dot at the end */
            const sx = x + Math.sin(q.ph + u * 14) * 3 * u * 3, h = Math.max(1, Math.round(1 + sp / 40 * left));
            for (let i = 0; i <= h; i++) p.dot(Math.round(sx), Math.round(y + i), i === 0 ? C[7] : i < h * 0.5 ? C[5] : C[3]);
            if (left > 0.5) { p.dot(Math.round(sx) - 1, Math.round(y + h * 0.6), C[3]); p.dot(Math.round(sx) + 1, Math.round(y + h * 0.6), C[3]); }
            break;
          }
          case 'shard': {   /* a sliver stretched along its path while fast */
            const len = Math.max(1, Math.round(sp / 60));
            for (let i = 0; i <= len; i++) p.dot(Math.round(x - vx / (sp || 1) * i), Math.round(y - vy / (sp || 1) * i), i ? C[4] : C[7]);
            break;
          }
          case 'bubble': {   /* a hollow bubble wobbling (wide, tall) as it rises; it pops into four dots */
            if (left < 0.15) { for (const [a, b] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) p.dot(Math.round(x + a), Math.round(y + b), C[5]); break; }
            const w = Math.floor(u * 10) % 2 ? 2 : 1, h = 3 - w;
            p.ellipse(Math.round(x), Math.round(y), w + 0.5, h + 0.5, C[4]); p.dot(Math.round(x) - 1, Math.round(y) - 1, C[7]);
            for (let a = 0; a < 8; a++) { const an = a / 8 * TAU; p.dot(Math.round(x + Math.cos(an) * (w + 1)), Math.round(y + Math.sin(an) * (h + 1)), C[2]); }
            break;
          }
          case 'spark': {   /* a zigzag along its path, flickering */
            if (Math.floor(u * 30) % 3 === 2) break;
            const nx = -vy / (sp || 1), ny = vx / (sp || 1), L = 2 + Math.round(sp / 50);
            let px = x, py = y;
            for (let i = 1; i <= 3; i++) { const qx = x - vx / (sp || 1) * L * i / 3 + nx * (i % 2 ? 2 : -2), qy = y - vy / (sp || 1) * L * i / 3 + ny * (i % 2 ? 2 : -2); p.line(Math.round(px), Math.round(py), Math.round(qx), Math.round(qy), i === 1 ? C[7] : C[5]); px = qx; py = qy; }
            break;
          }
          case 'puff': {   /* swells, then shrinks away a pixel at a time */
            const r = Math.max(1, Math.round((u < 0.1 ? 1 + u * 20 : 3 * left + 0.5)));
            p.circle(Math.round(x), Math.round(y), r, C[3]); p.circle(Math.round(x) - (r > 1 ? 1 : 0), Math.round(y) - (r > 1 ? 1 : 0), Math.max(1, r - 1), C[4]);
            break;
          }
        }
      }
    }
  };
}
