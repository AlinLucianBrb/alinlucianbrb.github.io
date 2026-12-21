/* The Alchemist's bottles landing (Dec 15: "each with its own effects and two impact frames"): two beats, each bottle
   its own.
   1. The smash (0 s): a white flash squashed flat on the ground, the glass flung out in glinting shards that fall, and
      the liquid thrown up in a crown of drops (the library's blood drops, nature/_lib.js Drops, as in Acid splash) that
      land in a spreading stain.
   2. The contents go off (BEAT s later, after a beat of stillness):
      fire:  a burst of flame roars up out of the stain (the fire ramp's flames, a column driven up, embers, smoke)
             with a light flaring and a ring of heat rolling out;
      toxic: a puff of green gas blooms out of the stain and billows up (the library's Gas, as in Acid splash's steam
             and the Poison cloud), bubbles swelling and popping in the stain.
   o.kind: 'fire' or 'toxic'; o.crit: bigger, twice the drops and flames, a star on the second beat; o.dir: the throw.
   Disney's rules: the bottle smashes flat (squash) and its liquid leaps up in a crown (stretch); a beat of stillness,
   then the second burst (anticipation and timing: the smash fast, the burst heavier); the drops and shards fly on arcs
   and fall (arcs); the gas and smoke roll on after it is over, the stain fades last (follow-through). */
import { Lights, P, PF, Rng, clamp, ease, smooth, sparkle, hex, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG, CRIT_MORE } from './crit-look.js';
import { Drops, Gas } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { wideDisc, softRing } from './wide.js';
import { HIT_META, dirOf, FIRE } from './shots.js';
import { TOXIC, GLASS, softOval, flames } from './elements.js';
import { FLOOR, FloorParticles, FloorDrops, stain } from './floor.js';

const BEAT = 0.16, GROUND = 0;
const LIQ = {
  fire: ['#3a0e06', '#7a2410', '#c9281f', '#f2561d', '#ff8a2a', '#ffc23d', '#fff3a6'],
  toxic: ['#0a2410', '#123a14', '#2a5e1e', '#3f7a2a', '#7ad04b', '#c8f08a', '#e8ffd0'],
};

export const FLASK_HIT = {
  meta: { ...HIT_META('Bottle bursts', FIRE, 1.5), size: [230, 220], origin: [115, 140], options: { palette: FIRE, dir: null, seed: 1, kind: 'fire', crit: false } },
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o), toxic = o.kind === 'toxic', Z = o.crit ? 1.45 * CRIT_BIG : 1.45, N = o.crit ? CRIT_MORE : 1;
    const L = LIQ[toxic ? 'toxic' : 'fire'].map(hex);
    const ps = new FloorParticles({ rng: R, ground: () => GROUND, sparks: toxic ? [TOXIC[4], TOXIC[3], TOXIC[2], TOXIC[1]] : ['#fff3a6', '#ffe26b', '#ff8a2a', '#c9281f'] });
    const lights = new Lights(), drops = new FloorDrops(10), gas = new Gas(), stains = [];
    lights.add(0, -2, 22 * Z, WHITE, 0.6, 0.08);
    lights.add(0, -4, 30 * Z, toxic ? TOXIC[2] : FIRE[4], 0.4, 0.25);
    /* beat 1: the crown of liquid, the glass */
    for (let i = 0; i < 16 * N; i++) { const a = -Math.PI / 2 + R.range(-1.2, 1.2) + Math.cos(d) * 0.3, v = R.range(70, 160) * Z; drops.add(R.range(-3, 3), -1, Math.cos(a) * v, Math.sin(a) * v, R.chance(0.35) ? 2 : 1, R.range(0, 0.04)); }
    const glass = Array.from({ length: 7 * N }, () => { const a = R.range(Math.PI * 1.05, Math.PI * 1.95), v = R.range(70, 140) * Z; return { x: 0, y: -2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, a: R.range(0, TAU), life: R.range(0.35, 0.55), f: R.range(-6, 10) }; });
    const bubbles = toxic ? Array.from({ length: 6 * N }, () => ({ x: R.range(-12, 12) * Z, y: R.range(-9, 9) * Z, t0: BEAT + R.range(0, 0.4), r: R.chance(0.5) ? 2 : 1 })) : [];
    let t = 0, second = false;
    const go = () => {   /* beat 2 */
      second = true;
      if (toxic) {
        lights.add(0, -8, 34 * Z, TOXIC[2], 0.55, 0.5);
        for (let i = 0; i < 11 * N; i++) gas.add(t, R.range(-9, 9) * Z, R.range(-8, 6), R.range(-60, 60) * Z, -R.range(0, 50) * Z, R.range(2, 4) * Z, R.range(4, 8) * Z, t + R.range(0.7, 1.1), R.range(6, 14));
        for (let i = 0; i < 8 * N; i++) { const a = -Math.PI / 2 + R.range(-1, 1), v = R.range(40, 100) * Z; ps.spawn(P.SPARK, R.range(-4, 4), -2, Math.cos(a) * v, Math.sin(a) * v, R.range(0.3, 0.5), TOXIC[3], 1); }
      } else {
        lights.add(0, -16, 44 * Z, FIRE[4], 0.75, 0.55); lights.add(0, -6, 18 * Z, WHITE, 0.6, 0.08);
        flames(ps, R, -Math.PI / 2, Math.round(10 * N * Z), 80 * Z, 1.2 * Z, 0.3);
        for (let i = 0; i < 10 * N; i++) ps.spawn(P.FIRE, R.range(-11, 11) * Z, -R.range(0, 6), R.range(-34, 34), -R.range(40, 150) * Math.min(Z, 1.5), R.range(0.3, 0.6), 0, R.range(3, 7.5), R.range(0, 0.06), R.chance(0.5) ? PF.SMOKES : 0);   /* the column driven up */
        for (let i = 0; i < 12 * N; i++) { const a = R.range(0, TAU), v = R.range(30, 110) * Z; ps.spawn(P.EMBER, Math.cos(a) * 4, -4, Math.cos(a) * v, Math.sin(a) * v - 60, R.range(0.6, 1.1), FIRE[3]); }
      }
    };
    return {
      update(dt) {
        t += dt;
        if (!second && t >= BEAT) go();
        drops.update(dt, (q, g) => stains.push({ x: q.x, y: g, w: q.s > 1 ? 2 : 1, t }));
        for (const g of glass) { g.vy += 380 * dt; g.vx -= g.vx * 2 * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.a += 14 * dt; if (g.vy > 0 && g.y > g.f) { g.y = g.f; g.vy *= -0.3; g.vx *= 0.5; } }
        gas.prune(t); ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        const u = t / 0.25, out = 1 - smooth(0.95, 1.45, t);
        stain(p, (5 + 15 * ease.outCubic(Math.min(1, u))) * Z, L[2], 0.7 * out, o.seed);   /* the stain spreading on the ground */
        if (second) { const b = t - BEAT, r = 36 * ease.outCubic(clamp(b / 0.2)), k = 1 - smooth(0.35, 0.9, b); wideDisc(p, 0, 0, r, L[toxic ? 3 : 4], 0.2 * k); softRing(p, 0, 0, r, 3, L[toxic ? 4 : 5], 0.6 * k); }   /* all the ground it splashes (Dec 19) */
        if (!toxic && second) softOval(p, 0, 0, 14 * Z, 14 * Z * FLOOR, L[4], 0.35 * (1 - smooth(BEAT, 0.7, t)));   /* lit by the fire */
        for (const s of stains) { const a = 1 - smooth(0.5, 1.0, t - s.t); for (let x = -s.w; x <= s.w; x++) p.dot(s.x + x, s.y, x === 0 ? L[4] : L[3], a); }
        if (toxic) gas.draw(p, t, L[1], L[3], L[5], L[6], 0.6, L[4]);
        ps.draw(p, 'back');
      },
      draw(p, tt) {
        if (tt < 0.07) { const k = tt / 0.07; for (let x = -10 * Z * k - 3; x <= 10 * Z * k + 3; x += 0.5) p.dot(x, -1, k < 0.5 ? WHITE : L[5], 1 - k); p.glow(0, -2, 14 * Z, WHITE, 0.7 * (1 - k)); }   /* the smash, squashed flat */
        for (const g of glass) if (tt < g.life) { const a = 1 - tt / g.life; p.dot(g.x, g.y, GLASS[3], a); p.dot(g.x + Math.cos(g.a), g.y + Math.sin(g.a), GLASS[2], a); if (Math.sin(g.a * 3) > 0.7) p.dot(g.x, g.y - 1, WHITE, a); }
        drops.draw(p, L);
        for (const b of bubbles) { const k = (tt - b.t0) / 0.3; if (k < 0 || k > 1) continue; if (k > 0.8) { for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) p.dot(b.x + dx, b.y + dy, L[6]); } else { p.ring(b.x, b.y - b.r, Math.max(1, b.r * ease.outBack(k)), 1, L[5], 0.9); p.dot(b.x - 1, b.y - b.r - 1, L[6]); } }
        if (!toxic && second && tt < BEAT + 0.3) { const k = (tt - BEAT) / 0.3, r = (6 + 22 * ease.outCubic(k)) * Z; for (let i = 0; i < 32; i++) { const a = (i / 32) * TAU; p.dot(Math.cos(a) * r, Math.sin(a) * r * FLOOR, k < 0.3 ? L[6] : L[4], 1 - k); } }   /* the ring of heat rolling out */
        if (toxic) gas.draw(p, t, L[1], L[3], L[5], 0, 0.3);
        if (o.crit && second && tt < BEAT + 0.25) { const s = 1 - (tt - BEAT) / 0.25; sparkle(p, 0, -10, 20 * s + 4, WHITE, L[6], s); }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
