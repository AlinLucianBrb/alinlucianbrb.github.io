/* The Lunar Druid's moonbeams (Dec 15: "vertical beams or something else, lightning doesn't fit"): one shaft of the
   library's Holy pillar (holy/holy-pillar.js) in moonlight, short enough for a basic attack. A pale halo opens in the sky
   above the enemy, the shaft pours down from it (soft-edged, a fine bright line down its middle, a pulse running down
   it), lands in a flash with sparks, burns two silver rings onto the floor round its feet, lights the motes drifting
   through it, then thins and lifts away. o.crit: a wider, whiter shaft, more sparks and a star.
   Disney's rules: the halo opens before the light falls (anticipation); the shaft pours down fast and lands with a
   flash (timing), widens as it lands and thins as it lifts (squash and stretch); the rings burn in round from the front
   and cool after it is gone, sparks fly up on arcs and fall (follow-through, arcs). */
import { Lights, P, Rng, fit, sparkle, clamp, smooth, lerp, ease, rand, TAU, WHITE, hex } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { FLOOR, FloorParticles } from './floor.js';

const MOON = ['#101a44', '#1c2f78', '#2c54b8', '#4478e8', '#78a8ff', '#aed0ff', '#e2eeff', '#ffffff'].map(hex);
const TOP = -150, SKY = TOP + 10, SY = FLOOR, RX = 14;
const OPEN = 0.08, HIT = 0.17, HOLD = 0.32, LIFT = 0.48, END = 0.8;
const seg = (t, a, b) => clamp((t - a) / (b - a));
/* the library's oval: dots round an ellipse, coloured and kept by angle */
function oval(p, cx, cy, rx, ry, c, a = 1, keep = null) {
  if (rx < 0.5) return;
  const n = Math.ceil(Math.max(rx, ry) * TAU * 1.5) + 6, fc = typeof c === 'function';
  for (let j = 0; j < n; j++) { const g = (j / n) * TAU; if (keep && !keep(g)) continue; p.dot(cx + Math.cos(g) * rx, cy + Math.sin(g) * ry, fc ? c(g) : c, a); }
}

export const MOONBEAM_FX = {
  meta: { name: 'Moonbeam', size: [96, 180], origin: [48, 164], duration: END, loop: false, fps: 30, options: { crit: false, seed: 1 } },
  create(o) {
    const C = MOON, R = new Rng(o.seed), W = o.crit ? CRIT_BIG : 1, ps = new FloorParticles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[3]] }), lights = new Lights();
    const motes = Array.from({ length: 16 }, () => ({ x: R.range(-6, 6) * W, y: R.range(0, 1), v: R.range(20, 50), ph: R.range(0, TAU) }));
    const D = -TOP;
    let t = 0, hit = false;
    const front = () => D * (1 - ease.inQuad(seg(t, OPEN, HIT)));            /* how far down the light has poured */
    const lift = () => D * ease.inQuad(seg(t, HOLD, LIFT));                     /* where it lifts away at the end */
    const width = d => (7 + d * 0.06) * W * lerp(1, 0.3, smooth(HOLD, LIFT, t)) * (t > HIT && t < HIT + 0.06 ? 1.4 : 1);
    function shaft(p) {
      const fr = front(), lf = lift();
      if (t < OPEN || t > LIFT) return;
      for (let y = TOP; y < 0; y++) {
        const d = -y;   /* height above the floor; the light pours from the top: its front is at D - fr from the top */
        const fromTop = y - TOP;
        if (fromTop > D - fr + 4 || fromTop < lf) continue;
        const soft = smooth(D - fr + 4, D - fr - 6, fromTop) * smooth(lf, lf + 6, fromTop);
        const pulse = t > HIT ? 1 + 0.8 * Math.exp(-(((fromTop - ((t - HIT) / 0.15 % 1) * D) / 12) ** 2)) : 1;
        const hw = width(fromTop) / 2, I0 = soft * pulse;
        for (let x = Math.floor(-hw); x <= Math.ceil(hw); x++) {
          const v = (x + 0.5) / hw; if (Math.abs(v) >= 1) continue;
          const I = I0 * Math.pow(1 - v * v, 1.3);
          p.blend(x, y, I > 0.6 ? C[6] : C[5], Math.min(0.85, I * 0.75)); p.light(x, y, C[4], Math.min(0.9, I * 0.5));
        }
        p.dot(0, y, I0 > 0.8 ? WHITE : C[6], Math.min(1, I0)); p.dot(1, y, C[6], Math.min(1, I0) * 0.8);   /* the fine bright line down its middle */
        if (o.crit) p.dot(-1, y, C[6], Math.min(1, I0) * 0.7);
      }
    }
    function halo(p) {   /* the pale halo in the sky: opens like an iris, closes with a glint */
      const r = 7 * W * ease.outBack(seg(t, 0, OPEN + 0.04), 1.8) * (1 - ease.inBack(seg(t, HOLD, LIFT + 0.05), 1.5));
      if (r > 0.5) { p.glow(0, SKY, r * 3, C[4], 0.5); p.circle(0, SKY, r * 0.45, WHITE); oval(p, 0, SKY, r, r, g => (Math.sin(g * 6 + t * 8) > 0.5 ? WHITE : C[5]), 1); }
    }
    function rings(p, back) {   /* burnt onto the floor round its feet, in from the front both ways, then cooling */
      if (t < HIT) return;
      const u = seg(t, HIT, HIT + 0.1), heat = 1 - smooth(HOLD, END - 0.1, t), out = 1 - smooth(LIFT, END, t);
      const keep = g => (back ? Math.sin(g) < 0 : Math.sin(g) >= 0) && Math.abs(((g - Math.PI / 2 + Math.PI) % TAU + TAU) % TAU - Math.PI) <= u * Math.PI + 0.01;
      const col = hot => (t < HIT + 0.05 ? WHITE : heat > 0.6 ? (hot ? C[6] : C[5]) : heat > 0.3 ? C[4] : C[3]);
      oval(p, 0, 0, RX * W, RX * W * SY, col(true), out, keep);
      oval(p, 0, 0, RX * W * 0.65, RX * W * 0.65 * SY, col(false), out, keep);
      if (!back) p.glow(0, -1, 12 * W, C[5], 0.35 * out);
    }
    return {
      update(dt) {
        t += dt;
        if (t < OPEN && R.chance(0.6)) { const a = R.range(0, TAU), d = R.range(10, 16); ps.spawn(P.STREAK, Math.cos(a) * d, SKY + Math.sin(a) * d, -Math.cos(a) * 60, -Math.sin(a) * 60, 0.12, C[6]); }   /* light gathers to the halo */
        if (!hit && t >= HIT) {
          hit = true;
          lights.add(0, -16, 30 * W, C[5], 0.8, 0.3); lights.add(0, -4, 16 * W, WHITE, 0.8, 0.1);
          for (let i = 0; i < (o.crit ? 22 : 12); i++) { const a = -Math.PI / 2 + R.range(-1.2, 1.2), sp = R.range(50, 140) * W; ps.spawn(P.SPARK, R.range(-2, 2), -2, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.2, 0.45)); }
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { shaft(p); rings(p, true); ps.draw(p, 'back'); },
      draw(p) {
        rings(p, false);
        if (t > HIT && t < LIFT) for (const m of motes) {   /* motes drifting down through it, lit by it */
          const y = TOP + ((m.y * D + t * m.v) % D), x = m.x + Math.sin(t * 6 + m.ph);
          if (Math.abs(x) > width(y - TOP) / 2) continue;
          p.dot(x, y, C[7], 0.8);
        }
        halo(p);
        if (t > HIT - 0.02 && t < HIT + 0.15) sparkle(p, 0, -2, (o.crit ? 16 : 9) * (1 - (t - HIT) / 0.15), WHITE, C[5], 0.7);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
