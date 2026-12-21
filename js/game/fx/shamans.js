/* What the Shaman's forms leave on whoever they hit (Dec 20: every hero as good as the Warlock, the Summoner and the Priest).
   Built from the library's own pieces: the Warlock's skull (shots.js) in the library's flame tongues, and the Earthcaller's
   stones (nature/_lib.js). The Shaman's is his current (storms.js JOLT, stay); the Totemist's are the Mage's ice and fire.
   - HEX_SKULL: the Witch Doctor's dart calls up a skull in jade fire that hangs over the wound, then snaps and bursts.
   - STONE_GRIP: the Earthcaller's road closes round the enemy's legs: stones with molten rock between them, then they crumble.
   Disney's rules: light gathers in the wound, the stones rise from the floor first (anticipation); the skull stretches as it
   comes and squashes before it bursts, the stones clench past their place and settle (squash and stretch); motes rise on,
   stones bounce away (follow-through); the skull light and quick, the stones heavy (timing); it sways, they fall on arcs (arcs). */
import { Particles, Lights, P, Rng, sparkle, ease, clamp, hex, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { noiseFor, flameTongue } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { stoneShape, drawRock } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { skull } from './shots.js';

/* spirit green, dark to light: bluer than the goblins' skin and the grass, so it reads on both */
export const JADE = ['#06100c', '#0a2418', '#0c4028', '#0f7040', '#17aa52', '#30e070', '#8affa6', '#e6fff0'].map(hex);
const FLAME = [JADE[7], JADE[7], JADE[6], JADE[6], JADE[5], JADE[5], JADE[4], JADE[3], JADE[2]], STONE = ['#0e0a0a', '#1c1513', '#2c211c', '#403028', '#584338', '#76604e', '#a08a70'].map(hex), MOLTEN = ['#4a1a0c', '#a8401a', '#ff8a2a', '#ffd27a', '#fff4d0'].map(hex);
const meta = (name, duration, w, h, oy, options) => ({ name, size: [w, h], origin: [w / 2, oy], duration, loop: false, fps: 30, options: { h: 80, crit: false, ...options, seed: 1 } });

export const HEX_SKULL = {
  meta: meta('A hex hangs over it', 1.15, 150, 190, 110, {}),
  create(o) {
    const R = new Rng(o.seed || 1), B = o.crit ? 4 : 3, Z = o.crit ? CRIT_BIG : 1, SNAP = 0.82, ps = new Particles({ rng: R, sparks: [WHITE, JADE[6], JADE[5]] }), lights = new Lights(), N = noiseFor(0), side = R.sign();
    const fires = Array.from({ length: o.crit ? 7 : 5 }, (_, i) => { const f = (i + 0.5) / (o.crit ? 7 : 5) * 2 - 1; return { x: f * 11 * Z, h: (34 - 14 * Math.abs(f)) * Z * R.range(0.9, 1.1), w: 7 * Z, n: i * 13 + 5 }; });
    lights.add(0, 0, 40 * Z, JADE[5], 0.7, 0.25);
    for (let i = 0; i < 12 * Z; i++) { const a = R.range(0, TAU), v = R.range(50, 150); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 20, R.range(0.15, 0.3), WHITE, 1); }
    let t = 0, gone = false;
    const pos = () => { const u = ease.outBack(clamp(t / 0.2), 1.8); return [Math.sin(t * 5) * 4 * side * clamp(t / 0.2), 6 - 20 * u + Math.sin(t * 7) * 2]; };
    return {
      update(dt) {
        t += dt;
        const [x, y] = pos();
        if (!gone && R.chance(dt * 26 * Z)) ps.spawn(P.STAR, x + R.range(-12, 12) * Z, y - R.range(4, 26) * Z, R.range(-8, 8), -R.range(16, 40), R.range(0.3, 0.55), R.pick([JADE[5], JADE[6]]), R.range(0.8, 1.6));
        if (!gone && t >= SNAP + 0.08) {
          gone = true; lights.add(x, y, 46 * Z, JADE[5], 0.8, 0.18);
          for (let i = 0; i < 18 * Z; i++) { const a = R.range(0, TAU), v = R.range(40, 140); ps.spawn(i % 3 ? P.SPARK : P.STAR, x, y, Math.cos(a) * v, Math.sin(a) * v - 20, R.range(0.15, 0.24), i % 3 ? WHITE : JADE[6], R.range(1, 2)); }
        }
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        const [x, y] = pos(), n = (rate, s, off) => N(t, rate, s, off);
        if (!gone) {
          const g = clamp((t - 0.03) / 0.14), snap = clamp((t - SNAP) / 0.08), k = ease.outBack(g, 2.2) * (1 - snap * 0.7);
          p.glow(x, y, 30 * Z, JADE[4], 0.5 * g);
          for (const q of fires) flameTongue(p, x + q.x, y + 10 * Z, q.h * k, q.w * (0.5 + 0.5 * k), Math.sin(t * 8 + q.n) * 6, n, q.n, FLAME, undefined, 0.9, 2.4);
          if (g > 0) skull(p, x, y + snap * 3, JADE, side, B * (0.7 + 0.3 * g + 0.35 * snap), B * (1.35 - 0.35 * g - 0.4 * snap));
          if (t < 0.05) p.circle(0, 0, 5, WHITE);
        } else { const u = (t - SNAP - 0.08) / 0.16; if (u < 1) { p.ring(x, y, (8 + 16 * ease.outCubic(u)) * Z, 4 * (1 - u) + 0.6, u < 0.35 ? WHITE : JADE[5]); sparkle(p, x, y, 16 * Z * (1 - u) + 2, WHITE, JADE[6], 1); } }
        if (o.crit && t < 0.2) sparkle(p, 0, 0, 32 * (1 - t / 0.2) + 4, WHITE, JADE[6], 1);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* o.wait: when the stones come (s) */
export const STONE_GRIP = {
  meta: meta('Stones close round it', 1.7, 190, 190, 80, { wait: 0 }),
  create(o) {
    const R = new Rng(o.seed || 1), h = Math.min(120, o.h || 80), Z = o.crit ? CRIT_BIG : 1, HOLD = 0.82, rx = h * 0.21 * Math.sqrt(Z), fl = h * 0.5, ps = new Particles({ rng: R, sparks: [WHITE, MOLTEN[3], MOLTEN[2]] }), lights = new Lights();
    const rows = o.crit ? 3 : 2, stones = [];
    for (let r = 0; r < rows; r++) for (let i = 0, n = 4; i <= n; i++) { const a = (i + (r % 2) * 0.5) / (n + 0.5) * Math.PI; stones.push({ x: Math.cos(a) * rx * (1 - r * 0.08), y: fl - 5 - r * 11 * Z + (i % 2) * 2 + Math.sin(a) * rx * 0.3, s: R.range(7, 9.5) * Z * (1 - r * 0.1), a: R.range(0, TAU), pts: stoneShape(R), at: r * 0.06 + R.range(0, 0.04), vx: 0, vy: 0, va: 0, dx: 0, dy: 0 }); }
    stones.sort((a, b) => a.y - b.y);
    let t = -(o.wait || 0), off = false, hit = false;
    return {
      update(dt) {
        t += dt; if (t < 0) return;
        if (!hit) { hit = true; lights.add(0, fl - 10, 44 * Z, MOLTEN[2], 0.8, 0.3); for (let i = 0; i < 14 * Z; i++) ps.spawn(P.SPARK, R.range(-rx, rx), fl - 4, R.range(-60, 60), -R.range(60, 190), R.range(0.2, 0.4), WHITE, 1); }
        if (!off && R.chance(dt * 24 * Z)) ps.spawn(P.STAR, R.range(-rx, rx), fl - R.range(4, 26) * Z, R.range(-8, 8), -R.range(18, 44), R.range(0.3, 0.6), R.pick([MOLTEN[2], MOLTEN[3]]), R.range(0.8, 1.6));
        if (!off && t >= HOLD) {
          off = true; lights.add(0, fl - 12, 40 * Z, MOLTEN[2], 0.7, 0.16);
          for (const s of stones) { s.vx = s.x * R.range(1.5, 3.5) + R.range(-20, 20); s.vy = -R.range(50, 130); s.va = R.range(-12, 12); }
          for (let i = 0; i < 12 * Z; i++) ps.spawn(P.SPARK, R.range(-rx, rx), fl - 12, R.range(-120, 120), -R.range(40, 150), R.range(0.2, 0.36), WHITE, 1);
        }
        if (off) for (const s of stones) { s.vy += 620 * dt; s.dx += s.vx * dt; s.dy += s.vy * dt; s.a += s.va * dt; if (s.y + s.dy > fl + 8 && s.vy > 0) { s.dy = fl + 8 - s.y; s.vy *= -0.35; s.vx *= 0.5; s.va *= 0.5; } }   /* they bounce and roll */
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        if (t < 0) return;
        const u = off ? 1 - clamp((t - HOLD) / 0.1) : clamp(t / 0.14), beat = 0.5 + 0.5 * Math.sin(t * 13), y0 = fl - 5 - (rows - 1) * 10 * Z;
        if (u > 0.05) {   /* the molten rock between them, squeezed up as they close */
          p.glow(0, fl - 14, 36 * Z, MOLTEN[2], 0.5 * u);
          for (let y = y0; y <= fl + 3; y++) { const w = rx * (0.92 - 0.1 * (fl - y) / h) * u; for (let x = -w; x <= w; x++) { const e = Math.abs(x) / w, yy = y + Math.sqrt(1 - e * e) * rx * 0.3; p.dot(x, yy, e > 0.8 ? MOLTEN[1] : e > 0.35 - beat * 0.3 ? MOLTEN[2] : MOLTEN[3]); } }
        }
        for (const s of stones) {
          const g = ease.outBack(clamp((t - s.at) / 0.13), 2.2); if (t < s.at) continue;
          const k = off ? 1 - clamp((t - HOLD - 0.28) / 0.22) : 1; if (k < 0.1) continue;
          drawRock(p, s.x * (1.5 - 0.5 * g) + s.dx, fl + 4 + (s.y - fl - 4) * g + s.dy, s.s * k, s.a, s.pts, STONE, 1, t - s.at < 0.05);
        }
        if (o.crit && t < 0.2) sparkle(p, 0, fl - 16, 32 * (1 - t / 0.2) + 4, WHITE, MOLTEN[3], 1);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
