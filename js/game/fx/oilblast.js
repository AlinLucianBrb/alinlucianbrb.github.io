/* The Alchemist's oil catching fire (Dec 15: "puddles that explode with a new explosion when touched by fire"): the
   library's Barrel explosion (explosions/barrel-explosion.js) with the barrel taken away, kept as it is otherwise: the
   white core and flare, a fireball bursting out and a column of fire driven up, oily black smoke, sparks and embers,
   burning fuel flung out in arcs that lands and keeps burning, the slick on the floor lit by its own fire, the shock
   band rolling over the ground and the scorch left behind. Shorter than the library's (2.4 s, not 5.2) for a match.
   Options: r (the blast's reach, game px: the floor fires spread over it), crit (bigger, a star).
   Disney's rules: flames run along the slick's edge for a moment and it swells before it goes (anticipation); the white
   core squashes as it bursts and the column stretches up (squash and stretch); the fuel flies on arcs, lands and keeps
   burning, the smoke rolls on after (arcs, follow-through); the burst fast, the smoke and floor fires slow (timing). */
import { Lights, Blazes, P, PF, Rng, fit, band, flare, clamp, smooth, ease, rand, TAU, WHITE, hex, mix, sparkle } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG, CRIT_MORE } from './crit-look.js';
import { fireRamp, heatRamp, drawPs, cull, fadeEdges, pool } from '../../vendor/pixelfx/fx/explosions/_lib.js';
import { FLOOR, FloorParticles, scorch } from './floor.js';

const PAL = ['#4a1712', '#c9281f', '#f2561d', '#ff8a2a', '#ffc23d', '#ffe26b', '#fff3a6', '#ffffff'];
const CATCH = 0.18, LIFE = 2.4;

export const OIL_BLAST = {
  meta: { name: 'Oil blast', size: [300, 284], origin: [150, 204], duration: LIFE, loop: false, fps: 30, options: { r: 40, crit: false, seed: 1 } },
  create(o) {
    const F = fit(PAL.map(hex), 8), FR = fireRamp(F), HR = heatRamp(FR), R = new Rng(o.seed), floor = () => 0;
    const Z = (o.crit ? CRIT_BIG : 1) * clamp((o.r || 40) / 40, 0.8, 1.6), N = o.crit ? CRIT_MORE : 1, SPAN = 34 * Z;
    const [W, H] = OIL_BLAST.meta.size, [OX, OY] = OIL_BLAST.meta.origin, X0 = -OX + 3, X1 = W - OX - 3, Y0 = -OY + 3, Y1 = H - OY - 3;
    let blazes;
    const ps = new FloorParticles({ rng: R, ground: floor, sparks: [F[6], F[5], F[3], F[2]], onLand: (x, y) => blazes.add(x, y - 0.25, R.range(1.2, 2.2), R.range(0.6, 1)) });
    blazes = new Blazes(ps);
    const lights = new Lights(), OIL = hex('#221a22'), SOOT = hex('#1f1a24'), pools = [];
    for (let i = 0; i < 7; i++) { const a = i * 2.4, d = SPAN * Math.sqrt((i + 0.4) / 7) * 0.85; pools.push({ x: Math.cos(a) * d, y: Math.sin(a) * d * FLOOR, w: R.range(6, 10) * Z }); }
    let t = 0, blown = false;
    const blow = () => {
      blown = true;
      const y = -8 * Z;
      lights.add(0, y - 20, 90 * Z, mix(F[3], F[6], 0.45), 0.85, 0.9);
      lights.add(0, y, 44 * Z, WHITE, 0.7, 0.09);
      for (let i = 0; i < 5; i++) ps.spawn(P.FIRE, R.range(-3, 3), y + R.range(-3, 3), R.range(-20, 20), R.range(-40, -10), R.range(0.18, 0.28), 0, R.range(9, 12) * Z);
      for (let i = 0; i < 30 * N; i++) {
        const a = R.range(-Math.PI - 0.15, 0.15), d = R.range(0, 8), sp = R.range(50, 190) * Z;
        ps.spawn(P.FIRE, Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * sp, Math.sin(a) * sp * 0.8 - 40, R.range(0.45, 0.8), 0, R.range(5, 10) * Z, 0, R.chance(0.4) ? PF.SMOKES | PF.BIG : 0);
      }
      for (let i = 0; i < 10 * N; i++) ps.spawn(P.FIRE, R.range(-6, 6), y - R.range(0, 10), R.range(-14, 14), -R.range(170, 300) * Z, R.range(0.55, 0.85), 0, R.range(6, 10) * Z, R.range(0, 0.1), R.chance(0.6) ? PF.SMOKES | PF.BIG : 0);
      for (let i = 0; i < 10; i++) { const a = R.range(-Math.PI, 0), d = R.range(4, 16); ps.spawn(P.SMOKE, Math.cos(a) * d, y + Math.sin(a) * d, Math.cos(a) * 30, -R.range(30, 90), R.range(1.1, 1.7), SOOT, R.range(8, 13) * Z, R.range(0.1, 0.3), PF.BIG); }
      for (let i = 0; i < 70 * N; i++) { const a = R.range(0, TAU), sp = R.range(160, 400) * Z; ps.spawn(P.SPARK, 0, y, Math.cos(a) * sp, Math.sin(a) * sp - 70, R.range(0.2, 0.5)); }
      for (let i = 0; i < 30 * N; i++) { const a = R.range(0, TAU), sp = R.range(30, 140) * Z; ps.spawn(P.EMBER, Math.cos(a) * 8, y + Math.sin(a) * 8, Math.cos(a) * sp, Math.sin(a) * sp - 70, R.range(0.9, 1.8), F[3]); }
      for (let i = 0; i < 12 * N; i++) { const a = -Math.PI / 2 + R.range(-1.2, 1.2), sp = R.range(120, 260) * Z; ps.spawn(P.BRAND, R.range(-4, 4), y, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.7, 1.1)); }
      for (const q of pools) blazes.add(q.x, q.y - 0.25, R.range(2.2, 3) * Z, R.range(0.6, 0.9));
      for (let i = 0; i < 10; i++) { const a = R.range(0, TAU), ca = Math.cos(a), sa = Math.sin(a), gap = R.range(0, 10), v = R.range(80, 220) * Z; ps.spawn(P.SMOKE, ca * gap, -R.range(1, 4) + sa * gap * 0.6, ca * v, sa * v - R.range(2, 12), R.range(0.8, 1.3), hex('#7d7280'), R.range(6, 9), R.range(0, 0.05), PF.BIG); }
    };
    return {
      update(dt) {
        t += dt;
        if (!blown) {   /* the fire runs along the slick's edge, quicker as it goes */
          const k = t / CATCH;
          if (R.chance((20 + 80 * k) * dt)) { const q = R.pick(pools); ps.spawn(P.FIRE, q.x + R.range(-q.w, q.w), q.y - 1, R.range(-15, 15), -R.range(20, 50), R.range(0.15, 0.25), 0, R.range(2, 4)); }
          if (t >= CATCH) blow();
        }
        blazes.update(dt); ps.update(dt); for (const l of ps.lanes) { cull(l, X0, Y0, X1, Y1); fadeEdges(l, X0, X1, 24, Y1); } lights.update(dt);
      },
      drawBack(p) {
        const u = t - CATCH, out = 1 - smooth(LIFE - CATCH - 0.6, LIFE - CATCH - 0.1, u);
        if (blown) scorch(p, HR, u, 34 * Z, 2.2, out);
        const left = blown ? 1 - smooth(0.7, 1.7, u) : 1;   /* the slick, lit by its fire, burning off */
        if (left > 0) for (const q of pools) {   /* blobs of oil run together, flames licking at their rims */
          const r = q.w * left; for (let y = Math.floor(-r); y <= r; y++) for (let x = Math.floor(-r); x <= r; x++) {
            const e = Math.hypot(x, y) / (r + 0.01); if (e > 1) continue;
            p.dot(q.x + x, q.y + y, e > 0.7 && rand(Math.floor(q.x + x), Math.floor(q.y + y), Math.floor(t * 12)) < (blown ? 0.3 : 0.12) ? F[4] : OIL, out * (e < 0.85 ? 0.9 : 0.5));
          }
        }
        const k = u / 0.45;
        if (blown && k < 1) band(p, 0, 0.5, 70 * Z * ease.outCubic(k), FLOOR, Math.max(1, 4.5 * (1 - k)), 1.15 - k, [hex('#4a3f69'), hex('#6e6390'), F[3], F[6]], g => Math.sin(g) < 0);
        for (const l of ps.lanes) drawPs(p, l, 'back', FR); blazes.drawBack(p);
      },
      draw(p) {
        const u = t - CATCH, k = u / 0.45;
        if (!blown) p.glow(0, -2, (10 + 10 * t / CATCH) * Z, F[4], 0.3 + 0.4 * t / CATCH);   /* swelling before it goes */
        if (blown && k < 1) band(p, 0, 0.5, 70 * Z * ease.outCubic(k), FLOOR, Math.max(1, 4.5 * (1 - k)), 1.15 - k, [hex('#4a3f69'), hex('#6e6390'), F[3], F[6]], g => Math.sin(g) >= 0);
        for (const l of ps.lanes) drawPs(p, l, 'front', FR);
        if (blown) {
          const y = -8 * Z;
          if (u < 0.08) { const k2 = 1 - u / 0.08, r = 18 * Z * (0.85 + 0.15 * k2); p.circle(0, y, r + 1.4, F[2]); p.circle(0, y, r, k2 > 0.45 ? F[6] : F[5]); p.circle(0, y, r * 0.6, k2 > 0.45 ? WHITE : F[6]); }
          if (u < 0.22) flare(p, 0, y, 54 * Z * Math.pow(1 - u / 0.22, 1.4), 1 - u / 0.22, F);
          if (o.crit && u < 0.25) { const s = 1 - u / 0.25; sparkle(p, 0, y, 30 * s + 6, WHITE, F[6], s); }
          pool(p, 0, 1, 70 * Z, 70 * Z * FLOOR, F[3], 0.5 * Math.max(0, 1 - u / 0.7) + 0.22 * (1 - smooth(0.7, 1.7, u)));
        }
        lights.draw(p);
      },
    };
  },
};
