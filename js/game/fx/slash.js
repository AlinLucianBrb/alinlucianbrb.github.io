/* The melee slash over a sword swing (PROJECTILES-SPEC.md batch 4, Dec 12), in the pixelfx library's style like the shots,
   after the Pixel Lab sheet fx_slash2 (a white crescent flung out, specks behind it).
   Options: a (the swing's direction, radians), h (half its arc), r (its reach, effect px), color (the hero's, on the outer
   edge; gold on a critical hit), size (the frame, square, around the hero).
   Disney's rules: the head sweeps along the blade's arc in a few pictures (fast: timing; on a curve: arcs), the crescent
   thick at the head and thin at its tail (squash & stretch), then flung a little outwards while its tail is eaten away
   and specks fly off the head (follow-through). */
import { Particles, P, Rng, hex, mix, clamp, ease, WHITE } from '../../vendor/pixelfx/core/index.js';

export const STEEL = ['#3a4250', '#7d8a9c', '#c9d6e6', '#eef3f8'].map(hex);
export const SWEEP = 0.07, FLY = 0.4;   /* the sweep along the arc; the whole slash (s at speed 1) */

export const SLASH = {
  meta: { name: 'Slash', size: [160, 160], origin: [80, 80], duration: FLY, loop: false, fps: 30, options: { a: 0, h: 1, r: 60, color: '#ffffff', seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), H = Math.min(o.h || 1, 1.25) * 0.92, r = o.r || 60, edge = hex(o.color || '#ffffff');
    const ps = new Particles({ rng: R, sparks: [WHITE, STEEL[3], STEEL[2], STEEL[1]] });
    const W = clamp(r * 0.13, 3, 9);   /* the crescent's thickness at its head */
    let t = 0, shed = 0;
    const headAt = tt => ease.outCubic(clamp(tt / SWEEP));   /* how far along the arc the head is (0..1) */
    return {
      update(dt) {
        t += dt; ps.update(dt);
        if (t < SWEEP + 0.03) {   /* specks shed from the head as it sweeps, flying off along it */
          shed += dt * 260;
          for (; shed >= 1; shed--) {
            const s = headAt(t), g = o.a - H + 2 * H * s, rr = r * 0.9 + R.range(-W, W * 0.5), x = Math.cos(g) * rr, y = Math.sin(g) * rr, tg = g + Math.PI / 2;
            ps.spawn(R.chance(0.5) ? P.SPARK : R.chance(0.6) ? P.MOTE : P.STAR, x, y, Math.cos(tg) * R.range(30, 80) + Math.cos(g) * 30, Math.sin(tg) * R.range(30, 80) + Math.sin(g) * 30, R.range(0.12, 0.25), R.pick([WHITE, STEEL[3], STEEL[2], edge]), R.chance(0.3) ? 1.4 : 0.7);
          }
        }
      },
      draw(p, tt) {
        const head = headAt(tt), late = clamp((tt - SWEEP) / (FLY - SWEEP)), tail = ease.inQuad(late) * 1.05, out = ease.outCubic(late) * r * 0.1;   /* flung outwards */
        if (tail < head) {   /* drawn along the arc, not over a box: a few thousand pixels however long the reach */
          const Rm = r * 0.88 + out, th = W * (1 - late * 0.55), a0 = o.a - H + 2 * H * tail, a1 = o.a - H + 2 * H * head, step = 0.6 / (Rm + W);
          for (let g = a0; g <= a1; g += step) {
            const k = (g - a0) / Math.max(0.001, a1 - a0), c = Math.cos(g), sn = Math.sin(g);
            const w = th * (0.25 + 0.75 * Math.pow(k, 0.7)), smear = w * 2.2;   /* thick at the head, thin at the tail; the smear inside it */
            for (let dr = 1.5; dr >= -smear; dr -= 0.6) {
              const x = c * (Rm + dr), y = sn * (Rm + dr);
              if (dr > 0.5) p.px(x, y, mix(edge, WHITE, 0.25));   /* the hero's colour on the very edge */
              else if (dr > -Math.max(1.2, w * 0.35)) { p.px(x, y, WHITE); p.light(x, y, mix(WHITE, edge, 0.3), 0.45 * (1 - late)); }   /* the white-hot leading edge, shining */
              else { const u = (-dr - w * 0.35) / (smear - w * 0.35); p.dot(x, y, mix(mix(WHITE, STEEL[2], u), edge, 0.25 + 0.45 * u), (1 - u) * (0.5 + 0.5 * k) * (1 - late * 0.6)); }   /* fading into a smear tinted by the hero */
            }
          }
          const n = Math.max(3, Math.ceil((a1 - a0) * Rm / 14)); for (let i = 0; i <= n; i++) { const g = a0 + (a1 - a0) * i / n, kk = i / n; p.glow(Math.cos(g) * Rm, Math.sin(g) * Rm, 7 + W * 1.4 * kk, mix(edge, WHITE, 0.3), (0.12 + 0.3 * kk) * (1 - late)); }   /* a glow in the hero's colour, strongest at the head */
        }
        if (tt < SWEEP + 0.02) { const g = o.a - H + 2 * H * head; p.glow(Math.cos(g) * r * 0.88, Math.sin(g) * r * 0.88, 12 + W * 1.5, WHITE, 0.8); }   /* the bright head */
        ps.draw(p, 'front');
      },
    };
  },
};

/* The frame for one slash: just the box around its arc (and the specks flying off), with the hero at the origin. */
export function slashBox(a, h, r) {
  const H = Math.min(h, 1.25) * 0.92, pad = 18;
  let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
  for (let i = 0; i <= 8; i++) { const g = a - H + 2 * H * i / 8, R = r * 1.02; x0 = Math.min(x0, Math.cos(g) * R); x1 = Math.max(x1, Math.cos(g) * R); y0 = Math.min(y0, Math.sin(g) * R); y1 = Math.max(y1, Math.sin(g) * R); }
  x0 = Math.floor(x0 - pad); y0 = Math.floor(y0 - pad); x1 = Math.ceil(x1 + pad); y1 = Math.ceil(y1 + pad);
  return [x1 - x0, y1 - y0, -x0, -y0];
}
