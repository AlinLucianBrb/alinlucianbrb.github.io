/* The Lightning Mage's Storm (Dec 15: "creates a zone with lightnings coming from the sky and wind and rain coming
   down"): over the zone's circle (aim.R effect px, aim.left its seconds left), the library's rain (weather/rain.js:
   two-tone slanted streaks, near drops that splash in a crown and ring the puddles, a low mist) falling only inside it,
   gusts of wind curling round it, and its edge marked by spray. The bolts from the sky are the zone's strikes
   (fx/lightning.js STRIKE, one per enemy it hits).
   Disney's rules: the rain starts as a few drops and thickens (anticipation); a splash is a crown squashed flat, its
   droplets thrown up and falling back (squash and stretch, follow-through); the rain fast, the gusts slower, the edge's
   spray lingering (timing); the gusts sweep round on curves and the rain falls slanted by the wind (arcs). */
import { Particles, Rng, clamp, TAU, WHITE, hex, P } from '../../vendor/pixelfx/core/index.js';
import { softRing } from './wide.js';
import { FLOOR } from './floor.js';

const RAIN = ['#0e1322', '#1a2440', '#283a5e', '#3a5482', '#5674a8', '#84a6d6', '#c0dcf8', '#f2f8ff'].map(hex);
const WIND = ['#5674a8', '#84a6d6', '#c0dcf8', '#f2f8ff'].map(hex);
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
        const n = Math.max(48, Math.round(r * TAU / 3));   /* the edge: a ring of spray and mist, turning slowly */
        for (let i = 0; i < n; i++) { const a = i / n * TAU + t * 0.4; if ((i + Math.floor(t * 8)) % 4 === 0) continue; p.dot(Math.cos(a) * r, Math.sin(a) * r, i % 3 ? RAIN[6] : WHITE, 0.7 * f); }
        softRing(p, 0, 0, r, 6, RAIN[5], 0.25 * f);
        ps.draw(p, 'back');
      },
      draw(p) {
        const f = fade();
        for (const d of drops) {   /* the rain: slanted two-tone streaks falling to where they splash */
          const u = d.t / FALL, h = HIGH * (1 - u), x = d.x + h * SLANT, y = d.y - h;
          p.line(x, y, x + d.len * SLANT * 0.5, y - d.len, RAIN[d.near ? 5 : 4], (d.near ? 0.9 : 0.55) * f);
          p.dot(x, y, d.near ? RAIN[7] : RAIN[6], f);
        }
        for (const g of gusts) {   /* gusts of wind curling round the zone, a bright head and a fading tail */
          const u = g.t / g.life, a0 = g.a + g.sp * g.t, al = Math.sin(u * Math.PI) * f, steps = 14;
          for (let k = 0; k < steps; k++) {
            const q = k / steps, a = a0 - q * g.len;
            p.dot(Math.cos(a) * g.r, Math.sin(a) * g.r - 18 - q * 4, WIND[Math.min(3, Math.floor((1 - q) * 4))], al * (1 - q));
          }
        }
        ps.draw(p, 'front');
      },
    };
  },
};
