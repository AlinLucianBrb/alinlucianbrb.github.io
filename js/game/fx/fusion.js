/* The Mage's Fusion orb as a bomb (Dec 15: "throw a big bomb that explodes on impact creating an aoe well telegraphed
   with the effects from the ba"). Its pieces are the fusion bolt's own (fx/shots.js: the fireball, the ice shard, the
   spark, the braid of the three colours) and its hit's (the ball of flame, the frost spikes, the arcs).
   - FUSION_MARK: where it will land, drawn on the ground while it flies: a ring at exactly its reach, made of the three
     colours chasing round it, an inner ring closing in as the bomb comes (the time left), embers, flakes and sparks
     drawn in towards the middle (anticipation). aim: R, its reach; k, 0..1 how far the bomb has come.
   - FUSION_BLAST: the bomb going off. o.R: its reach. A white-hot pinch (anticipation), then the three burst out together
     to exactly that reach: a fire ring, a frost ring a beat behind, lightning arcs from the heart to the edge; the edge
     holds a moment (the area it hurt) as flames, frost spikes and sparks stand along it, then it all settles into smoke,
     melting frost and fading sparks (follow-through). o.crit: a critical bomb, bigger and brighter. */
import { Particles, Lights, P, Rng, rng, bolt, sparkle, crystal, ease, clamp, hex, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG, CRIT_MORE } from './crit-look.js';
import { FIRE, ICE, SPARK, iceShard } from './shots.js';
import { flameTongue, hotFirst, noiseFor, LAYERS } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { softRing, eachBand } from './wide.js';
import { FloorParticles } from './floor.js';

const SMOKE = hex('#4a4450'), NF = noiseFor(0), HOT = hotFirst(FIRE), COLD = ['#2c58aa', '#3a8bd8', '#62c8f4', '#a6ecff', '#dcfbff', '#ffffff'];
const GROUND = [[WHITE, FIRE[5], FIRE[4]], [WHITE, ICE[4], ICE[3]], [WHITE, SPARK[4], SPARK[3]]];   /* the same three, strong enough to read on grass */
const ELEM = [[FIRE[7], FIRE[6], FIRE[5], FIRE[4]], [ICE[7], ICE[6], ICE[5], ICE[4]], [WHITE, SPARK[6], SPARK[5], SPARK[4]]];

export const FUSION_MARK = {
  meta: { name: 'Fusion mark', size: [240, 240], origin: [120, 120], duration: 60, loop: false, fps: 0, options: { aim: null, seed: 1 } },
  create(o) {
    const Rg = new Rng(o.seed || 1), aim = o.aim || {}, ps = new Particles({ rng: Rg });
    let t = 0;
    return {
      update(dt) {
        t += dt;
        const R = aim.R || 90, k = clamp(aim.k || 0);
        for (let i = 0; i < (dt * (40 + 80 * k)) + (Rg.chance(0.5) ? 1 : 0); i++) {   /* the three drawn in from the edge */
          const a = Rg.range(0, TAU), e = Rg.int(0, 2), v = Rg.range(40, 80);
          ps.spawn(e === 0 ? P.EMBER || P.FIRE : e === 1 ? P.FLAKE : P.SPARK, Math.cos(a) * R, Math.sin(a) * R, -Math.cos(a) * v, -Math.sin(a) * v, R / v * Rg.range(0.5, 0.9), e === 0 ? FIRE[5] : e === 1 ? ICE[5] : SPARK[5], Rg.range(1, 1.8));
        }
        ps.update(dt);
      },
      drawBack(p) {
        const R = aim.R || 90, k = clamp(aim.k || 0), open = ease.outBack(clamp(t / 0.25), 1.8), r = R * open;
        p.glow(0, 0, r, [FIRE[4], ICE[4], SPARK[4]][Math.floor(t * 6) % 3], 0.12 + 0.2 * k);   /* the ground lit, brighter as it comes */
        const spin = t * (2 + 6 * k), cx = p.toX(0, 0), cy = p.toY(0, 0), W = 7;
        const turn = (x, y, s) => (((Math.atan2(y - cy, x - cx) - s) / TAU) % 1 + 1) % 1 * 3;   /* 0..3: which colour, and how far along its arc */
        eachBand(p, 0, 0, Math.max(0, r - W), r, (x, y, d) => {   /* the edge: three thick arcs of the three colours chasing round, each a comet: full at its head, thin at its tail */
          const q = turn(x, y, spin), e = Math.floor(q) % 3, g = q % 1, v = Math.abs((r - d) / W * 2 - 1); if (v > 0.25 + 0.75 * g || g < 0.06) return;
          p.blendPx(x, y, GROUND[e][g > 0.94 ? 0 : v < 0.5 ? 1 : 2], 1);
        });
        const ri = r * (1 - k);   /* the time left: a ring closing in as the bomb comes */
        if (ri > 3) eachBand(p, 0, 0, ri, ri + 3, (x, y) => { const q = turn(x, y, -spin * 0.5); if (q % 1 < 0.8) p.blendPx(x, y, k > 0.8 ? WHITE : GROUND[Math.floor(q) % 3][1], 1); });
        softRing(p, 0, 0, r, 5, WHITE, 0.15 + 0.25 * k);
      },
      draw(p) { ps.draw(p, 'front'); },
    };
  },
};

export const FUSION_BLAST = {
  meta: { name: 'Fusion blast', size: [320, 300], origin: [160, 170], duration: 1.3, loop: false, fps: 30, options: { R: 90, crit: false, seed: 1 } },
  create(o) {
    const Rg = new Rng(o.seed || 1), R0 = o.R || 90, Z = o.crit ? CRIT_BIG : 1, N = o.crit ? CRIT_MORE : 1, PINCH = 0.06;
    const ps = new FloorParticles({ rng: Rg, ground: () => 0, sparks: ['#ffffff', '#ece0ff', '#b08af0', '#5a3a8a'] }), lights = new Lights();
    const shards = Array.from({ length: Math.round(12 * N) }, () => { const a = Rg.range(0, TAU), d = Rg.range(0.7, 1) * R0; return { a, d, T: Rg.range(0.25, 0.4), h: Rg.range(20, 40), spin: Rg.range(-12, 12) }; });
    const spikes = Array.from({ length: 24 }, (_, i) => ({ a: i / 24 * TAU + Rg.range(-0.1, 0.1), l: Rg.range(8, 16) * Z }));
    let t = 0, blown = false;
    return {
      update(dt) {
        t += dt; ps.update(dt); lights.update(dt);
        if (!blown && t >= PINCH) {
          blown = true;
          lights.add(0, -8, 40 * Z, WHITE, 1, 0.1); lights.add(0, -8, R0 * 1.3, FIRE[4], 0.8, 0.5); lights.add(0, -8, R0, ICE[4], 0.5, 0.6);
          for (let i = 0; i < 40 * N; i++) { const a = Rg.range(0, TAU), v = Rg.range(0.6, 1) * R0 * 2.2; ps.spawn(P.FIRE, Math.cos(a) * 4, Math.sin(a) * 4 - 6, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.3, 0.5), 0, Rg.range(2.5, 4.5) * Z, 0.04); }
          for (let i = 0; i < 12 * N; i++) ps.spawn(P.SMOKE, Rg.range(-12, 12), Rg.range(-12, 0), Rg.range(-15, 15), -Rg.range(15, 35), Rg.range(0.6, 0.85), SMOKE, Rg.range(5, 8) * Z, Rg.range(0.1, 0.25));
          for (let i = 0; i < 30 * N; i++) { const a = Rg.range(0, TAU), v = Rg.range(0.5, 1) * R0 * 2; ps.spawn(P.FLAKE, 0, -6, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.5, 0.9), Rg.pick([ICE[5], ICE[6], ICE[4]]), Rg.range(1.2, 2.4), 0.03); }
          for (let i = 0; i < 24 * N; i++) { const a = Rg.range(0, TAU), v = Rg.range(180, 320); ps.spawn(P.SPARK, 0, -6, Math.cos(a) * v, Math.sin(a) * v - 40, Rg.range(0.25, 0.4), WHITE, 1, 0.03); }
        }
      },
      drawBack(p) {
        if (t < PINCH) return;
        const b = t - PINCH, go = 0.22, hold = 0.55;
        const ring = (lag, cols, w, inn) => {   /* a ring racing out to the reach and holding there */
          const u = clamp((b - lag) / go), al = b - lag < hold ? 1 : 1 - clamp((b - lag - hold) / 0.4), th = w * (1 + 1.6 * (1 - u)) * al, r = R0 * ease.outCubic(u) - inn;   /* thick as it runs, thinning away at the end */
          if (u <= 0 || al <= 0 || r < 2) return;
          eachBand(p, 0, 0, Math.max(0, r - th), r, (x, y, d) => p.blendPx(x, y, cols[Math.min(3, Math.floor((r - d) / th * 4))], 1));
          softRing(p, 0, 0, r, 6, cols[2], 0.35 * al);
        };
        ring(0.05, ELEM[1], 6 * Z, 6 * Z); ring(0, ELEM[0], 7 * Z, 0);
        p.glow(0, 0, R0 * 1.1, FIRE[3], 0.4 * (1 - clamp(b / 1)));   /* the ground lit by it */
        ps.draw(p, 'back');
      },
      draw(p) {
        if (t < PINCH) {   /* the pinch: the bomb drawn tight into a white-hot point (anticipation) */
          const k = t / PINCH;
          for (let e = 0; e < 3; e++) { const a = e / 3 * TAU + t * 40, r = 14 * (1 - k); p.circle(Math.round(Math.cos(a) * r), Math.round(Math.sin(a) * r) - 8, 3, ELEM[e][1]); }
          p.glow(0, -8, 30 * Z, WHITE, 0.4 + 0.5 * k); p.circle(0, -8, Math.round(2 + 3 * k), WHITE);
          return;
        }
        const b = t - PINCH;
        if (b < 0.3) {   /* the fireball: a ball of flame swelling and burning out */
          const k = b / 0.3, r = (14 + 26 * ease.outCubic(k)) * Z * (k < 0.55 ? 1 : 1 - (k - 0.55) / 0.5);   /* swells, then burns in */
          p.circle(0, -8, Math.round(r), FIRE[4]); p.circle(0, -8, Math.round(r * 0.8), FIRE[5]); p.circle(0, -8, Math.round(r * 0.6), FIRE[6]); p.circle(0, -8, Math.round(r * 0.35), FIRE[7]);
          p.glow(0, -8, r * 2, FIRE[5], 0.7 * (1 - k));
          if (b < 0.06) p.glow(0, -8, 60 * Z, WHITE, 0.9 * (1 - b / 0.06));
        }
        if (b < 0.5) {   /* the lightning: arcs from the heart to the edge, re-struck every picture */
          const left = 1 - b / 0.5, r = rng(o.seed || 1, 5, Math.floor(b * 30));
          for (let i = 0; i < Math.round(6 * N); i++) {
            const a = r.range(0, TAU), L = R0 * r.range(0.6, 1) * Math.min(1, b / 0.15 + 0.3), path = bolt(r, 0, -8, Math.cos(a) * L, Math.sin(a) * L, { jag: 0.3, depth: 4 });
            for (let j = 1; j < path.length; j++) { p.glowLine(path[j - 1][0], path[j - 1][1], path[j][0], path[j][1], 5, SPARK[3], 0.3 * left); p.line(path[j - 1][0], path[j - 1][1], path[j][0], path[j][1], j < 3 ? WHITE : SPARK[5], left); }
          }
        }
        const su = clamp((b - 0.1) / 0.85);   /* what stands round its edge, one after another: flames, ice crystals, arcs of lightning; they shrink away */
        if (su > 0) {
          const g = su < 0.6 ? ease.outBack(Math.min(1, su * 6), 2) : 1 - (su - 0.6) / 0.4, N = (rate, seed, off) => NF(t, rate, seed, off), r = rng(o.seed || 1, 8, Math.floor(b * 20));
          spikes.forEach((s, i) => {
            const x = Math.cos(s.a) * R0 * 0.97, y = Math.sin(s.a) * R0 * 0.97, h = s.l * 2 * g; if (h < 2) return;
            if (i % 3 === 0) flameTongue(p, x, y, h * 1.2, 5.5 * Z * g, 0, N, i * 5, HOT, LAYERS, 0.6, 1.4);
            else if (i % 3 === 1) crystal(p, x, y, h, 8 * Z * g, s.a > Math.PI / 2 && s.a < Math.PI * 1.5 ? -3 : 3, COLD, {});
            else { const path = bolt(r, x, y, x + r.range(-6, 6), y - h * 1.3, { jag: 0.35, depth: 3 }); for (let j = 1; j < path.length; j++) { p.line(path[j - 1][0] + 1, path[j - 1][1], path[j][0] + 1, path[j][1], SPARK[3]); p.line(path[j - 1][0], path[j - 1][1], path[j][0], path[j][1], WHITE); } p.glow(x, y - h * 0.5, 10, SPARK[3], 0.4); }
          });
        }
        if (o.crit && b < 0.25) { const k = 1 - b / 0.25; sparkle(p, 0, -8, 34 * k + 6, WHITE, SPARK[6], k); }
        for (const s of shards) {   /* shards of ice flung out on arcs, landing at the edge */
          if (b > s.T + 0.3) continue;
          const k = Math.min(1, b / s.T), x = Math.cos(s.a) * s.d * k, y = Math.sin(s.a) * s.d * k - s.h * 4 * k * (1 - k) - 8 * (1 - k);
          iceShard(p, x, y, b < s.T ? s.a + s.spin * b : s.a, 1.1 * Z);
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
