/* The Lightning Mage's Storm (Dec 15: "creates a zone with lightnings coming from the sky and wind and rain coming
   down"): over the zone's circle (aim.R effect px, aim.left its seconds left), the library's rain (weather/rain.js:
   two-tone slanted streaks, near drops that splash in a crown and ring the puddles, a low mist) falling only inside it,
   gusts of wind curling round it, and its edge marked by spray. The bolts from the sky are the zone's strikes
   (fx/lightning.js STRIKE, one per enemy it hits).
   Disney's rules: the rain starts as a few drops and thickens (anticipation); a splash is a crown squashed flat, its
   droplets thrown up and falling back (squash and stretch, follow-through); the rain fast, the gusts slower, the edge's
   spray lingering (timing); the gusts sweep round on curves and the rain falls slanted by the wind (arcs). */
import { Particles, Rng, rng, bolt, clamp, TAU, WHITE, hex, P } from '../../vendor/pixelfx/core/index.js';
import { softRing, eachBand } from './wide.js';
import { drawBolt, ramp } from './lightning.js';
import { FLOOR } from './floor.js';

const RAIN = ['#0e1322', '#1a2440', '#283a5e', '#3a5482', '#5674a8', '#84a6d6', '#c0dcf8', '#f2f8ff'].map(hex);
const WIND = ['#5674a8', '#84a6d6', '#c0dcf8', '#f2f8ff'].map(hex);
const VOLT = ramp('#ffd84a'), GLOW = hex('#3a5ad0');
const FALL = 0.28, HIGH = 46, SLANT = 0.35;

export const STORM_ZONE = {
  meta: { name: 'Storm', size: [720, 640], origin: [360, 340], duration: 30, loop: false, fps: 0, options: { aim: null, seed: 1 } },
  create(o) {
    const Rg = new Rng(o.seed || 1), aim = o.aim || {}, ps = new Particles({ rng: Rg });
    const drops = [], splashes = [], gusts = [];
    let t = 0, acc = 0, gacc = 0;
    const R = () => aim.R || 120, fade = () => clamp(Math.min(aim.left ?? 1, t * 3));
    const inside = () => { const a = Rg.range(0, TAU), d = Math.sqrt(Rg.next()) * R(); return [Math.cos(a) * d, Math.sin(a) * d]; };
    return {
      update(dt) {
        t += dt;
        const r = R(), rate = r * r * 0.012 * Math.min(1, 0.2 + t * 2) * fade();   /* starts as a few drops, thickens */
        for (acc += rate * dt; acc >= 1; acc--) { const [x, y] = inside(); drops.push({ x, y, t: 0, near: Rg.chance(0.45), len: Rg.range(6, 11) }); }
        for (gacc += r * 0.05 * dt * fade(); gacc >= 1; gacc--) gusts.push({ a: Rg.range(0, TAU), r: Rg.range(0.35, 1.05) * r, t: 0, life: Rg.range(0.5, 0.9), len: Rg.range(0.5, 1.1), sp: Rg.range(1.6, 2.6) });
        for (let i = drops.length - 1; i >= 0; i--) {
          const d = drops[i]; d.t += dt;
          if (d.t >= FALL) {
            drops.splice(i, 1);
            if (d.near) { splashes.push({ x: d.x, y: d.y, t: 0 }); for (let k = 0; k < 2; k++) ps.spawn(P.SPARK, d.x, d.y - 1, Rg.range(-25, 25), -Rg.range(30, 60), Rg.range(0.2, 0.3), RAIN[6], 1); }
          }
        }
        for (let i = splashes.length - 1; i >= 0; i--) if ((splashes[i].t += dt) > 0.35) splashes.splice(i, 1);
        for (let i = gusts.length - 1; i >= 0; i--) if ((gusts[i].t += dt) > gusts[i].life) gusts.splice(i, 1);
        if (Rg.chance(dt * r * 0.25 * fade())) { const a = Rg.range(0, TAU); ps.spawn(P.VAPOUR, Math.cos(a) * r, Math.sin(a) * r, -Math.sin(a) * 20, Math.cos(a) * 20 - 5, Rg.range(0.5, 0.8), RAIN[6], Rg.range(3, 5)); }   /* spray at the edge */
        ps.update(dt);
      },
      drawBack(p) {
        const f = fade(), r = R();
        for (const s of splashes) {   /* rings on the puddles, a crown squashed flat */
          const u = s.t / 0.35, rr = 1 + u * 5;
          p.ellipse(s.x, s.y, rr, rr * FLOOR, RAIN[5], (1 - u) * 0.8 * f);
          if (u < 0.3) { p.dot(s.x - 2, s.y - 1, WHITE, f); p.dot(s.x + 2, s.y - 1, WHITE, f); p.dot(s.x, s.y - 2, RAIN[7], f); }
        }
        /* Dec 20: its edge a solid band of storm light, springing out from the Mage, and lightning running round it */
        const open = Math.min(1, t / 0.22), re = r * (1 - (1 - open) ** 3), w = 5 * f;
        if (w > 0.5 && re > 8) {
          eachBand(p, 0, 0, re - w, re, (x, y, d) => p.blendPx(x, y, d > re - w * 0.4 ? VOLT[2] : d > re - w * 0.7 ? VOLT[1] : RAIN[4], 1));
          softRing(p, 0, 0, re, 16, GLOW, 0.5 * f);
          const g = rng(o.seed || 1, 4, Math.floor(t * 15));
          for (let i = 0; i < 6; i++) {
            const a = i / 6 * TAU + t * 1.5, L = 0.3 * f; let was = null;
            for (let j = 0; j < 4; j++) { const b = a + L * j / 3, q = re + g.range(-6, 6), pt = [Math.cos(b) * q, Math.sin(b) * q]; if (was) drawBolt(p, bolt(g, ...was, ...pt, { jag: 0.3, depth: 2 }), VOLT, 2, 1); was = pt; }
          }
        }
        ps.draw(p, 'back');
      },
      draw(p) {
        const f = fade();
        for (const d of drops) {   /* the rain: slanted two-tone streaks falling to where they splash */
          const u = d.t / FALL, h = HIGH * (1 - u), x = d.x + h * SLANT, y = d.y - h;
          const len = d.len * (d.near ? 1.6 : 1.1) * f;
          p.line(x, y, x + len * SLANT, y - len, RAIN[d.near ? 6 : 5]); if (d.near) p.line(x + 1, y, x + 1 + len * SLANT, y - len, RAIN[5]);
          p.dot(x, y, RAIN[7]);
        }
        for (const g of gusts) {   /* gusts of wind curling round the zone, a bright head and a fading tail */
          const u = g.t / g.life, a0 = g.a + g.sp * g.t, th = 4 * Math.sin(u * Math.PI) * f, steps = 16; let was = null;
          for (let k = 0; k <= steps; k++) {   /* solid strokes, thick at the head and thin at the tail */
            const q = k / steps, a = a0 - q * g.len, x = Math.cos(a) * g.r, y = Math.sin(a) * g.r - 18 - q * 4, n = Math.round(th * (1 - q));
            if (was) for (let z = 0; z < n; z++) p.line(was[0], was[1] + z, x, y + z, z ? WIND[q < 0.5 ? 2 : 1] : WIND[q < 0.4 ? 3 : 2]);
            was = [x, y];
          }
        }
        ps.draw(p, 'front');
      },
    };
  },
};
