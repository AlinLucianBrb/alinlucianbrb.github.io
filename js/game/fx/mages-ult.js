/* The Mage's family acting out their ultimates (Dec 21, after the Hunter's): the staff is the one focal thing, the power
   gathers into its head and leaves from it. What each had and he asked for on Dec 15 stays (the Inferno's red screen and
   the enemies engulfed, the Blizzard's white wave from her feet, the Storm's rain and lightning); this adds the cause:
   - FUSE: the Fusion orb. Three streams, fire, frost and lightning, spiral into the staff's crystal and fuse; a flash, and
     the orb is born there (render.js PROJ_DRAW.orb holds it at the staff for FUSE_TIME, then lets it fly).
   - PYRE: the Inferno. Embers spiral into the staff's head, it flares, and a stream of fire arcs from it to every enemy,
     nearest first; each catches fire as its stream lands (game.js starts its flames then).
   - RIME: the Blizzard. Snow spirals into the staff, then a white streak runs down the staff into the floor, where the
     wave starts (NOVA_WAIT, the rules').
   (The Storm: a bolt from the sky strikes her raised staff, the 'strike' effect; game.js.)
   Each stream follows Soul drain's recipe: a thick stroke with a bright rim, a dark heart and a white core.
   Disney's rules: the streams spiralling in, the staff held up (anticipation); the flare squashed, the streams long and thin
   in flight (squash and stretch); embers, sparks and steam after (follow-through); a slow gather, a fast release, a hold on
   the flare (timing); everything on curves, spirals in and arcs out (arcs).
   One dot is one world px ('medium'); (0, 0) is the hero's feet. */
import { Particles, Lights, P, Rng, sparkle, clamp, ease, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_MORE } from './crit-look.js';
import { WINDS } from './gust.js';
import { disc } from './slam.js';
import { tape } from './hunters-ult.js';

/* the staff's head from her feet, facing face, in the pose each ultimate holds (their attack drawings, render.js POSES) */
const HEADS = { fusionorb: [19, -59], inferno: [12, -60], blizzard: [8, -55], storm: [11, -51],
  roots: [25, -60], spikes: [26, -55], enrage: [20, -40], moonfall: [17, -54] };   /* the Druid and his forms (fx/druids-ult.js) */
export const staffOf = (ult, face) => { const [x, y] = HEADS[ult] || [12, -58]; return [face * x, y]; };
export const FUSE_TIME = 0.16, PYRE_TIME = { flare: 0.42, speed: 900 }, RIME_TIME = 0.2;   /* PYRE speed: world px/s (game.js FIRE_SPEED) */
export const pyreLands = (d, k = 1) => PYRE_TIME.flare + d * k / PYRE_TIME.speed;   /* when a stream reaches an enemy d effect px away */

/* motes spiralling in to (x, y) from r0 out, over [a, b] s: each a short comet in its own palette */
function gather(p, t, a, b, x, y, motes, r0) {
  const g = (t - a) / (b - a); if (g < 0 || g >= 1.05) return;
  for (const m of motes) {
    const u = clamp((g - m.d) / (1 - m.d)); if (u <= 0 || u >= 1) continue;
    const at = v => { const q = clamp(u - 0.18 * (1 - v)), r = r0 * m.r * (1 - ease.inQuad(q)), an = m.a + 3.2 * q; return [x + Math.cos(an) * r, y + Math.sin(an) * r * 0.75]; };
    tape(p, at, 26, v => 1.8 * v + 0.3, m.W[3], m.W[1], v => (v > 0.7 ? WHITE : m.W[4]));
  }
  p.glow(x, y, 8 + 10 * g, motes[0].W[3], 0.5 * clamp(g));
}
const motesOf = (Rg, pals, n) => Array.from({ length: n }, (_, i) => ({ a: i / n * TAU + Rg.range(-0.3, 0.3), r: Rg.range(0.75, 1.15), d: Rg.range(0, 0.4), W: pals[i % pals.length] }));
/* the moment it fuses: a flash squashed flat, sparks out */
function flare(p, x, y, k, W) { if (k < 0 || k >= 1) return; const s = 1 - k; p.ellipse(x, y, 9 * s + 2, 4 * s + 1, k < 0.3 ? WHITE : W[3]); sparkle(p, x, y, 16 * s + 3, WHITE, W[3], 1); }

/* o.face, o.crit */
export const FUSE = {
  meta: { name: 'Fusion', size: [200, 200], origin: [100, 130], duration: 0.7, loop: false, fps: 30, options: { face: -1, crit: false, seed: 6 } },
  create(o) {
    const Rg = new Rng(o.seed || 6), [x, y] = staffOf('fusionorb', o.face || -1), pals = [WINDS.ember, WINDS.frost, WINDS.shade];
    const motes = motesOf(Rg, pals, o.crit ? Math.round(6 * CRIT_MORE) : 6), ps = new Particles({ rng: Rg, sparks: [WHITE, WINDS.ember[3], WINDS.frost[3], WINDS.shade[3]] });
    let t = 0, out = false;
    return {
      update(dt) {
        t += dt;
        if (!out && t >= FUSE_TIME) { out = true; for (let i = 0; i < (o.crit ? Math.round(14 * CRIT_MORE) : 14); i++) { const a = Rg.range(0, TAU), v = Rg.range(50, 150); ps.spawn(P.SPARK, x, y, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.15, 0.4), Rg.pick(pals)[Rg.int(2, 4)], 1); } }
        ps.update(dt);
      },
      draw(p) { gather(p, t, 0, FUSE_TIME, x, y, motes, 34); flare(p, x, y, (t - FUSE_TIME) / 0.25, WINDS.shade); ps.draw(p, 'back'); ps.draw(p, 'front'); },
    };
  },
};

/* o.face; o.foes: [{ x, y }] (effect px from her feet, at the middle of their bodies), nearest first */
export const PYRE = {
  meta: { name: 'Pyre', size: [900, 600], origin: [450, 300], duration: 2, loop: false, fps: 30, options: { face: -1, foes: [], seed: 7 } },
  create(o) {
    const W = WINDS.ember, Rg = new Rng(o.seed || 7), [sx, sy] = staffOf('inferno', o.face || -1), motes = motesOf(Rg, [W], 8);
    const ps = new Particles({ rng: Rg, sparks: [WHITE, W[4], W[3], W[2]] }), lights = new Lights();
    const foes = (o.foes || []).map(f => { const L = Math.hypot(f.x - sx, f.y - sy) || 1; return { ...f, L, land: pyreLands(L), hit: false, bend: Rg.range(0.1, 0.2) * (Rg.next() < 0.5 ? -1 : 1) }; });
    const pos = (f, u) => { const nx = -(f.y - sy) / f.L, ny = (f.x - sx) / f.L, b = Math.sin(u * Math.PI) * f.L * f.bend; return [sx + (f.x - sx) * u + nx * b, sy + (f.y - sy) * u + ny * b - Math.sin(u * Math.PI) * f.L * 0.18]; };
    let t = 0, flared = false;
    return {
      update(dt) {
        t += dt;
        if (!flared && t >= PYRE_TIME.flare) { flared = true; lights.add(sx, sy, 40, W[2], 1, 0.3); for (let i = 0; i < 16; i++) { const a = -Math.PI / 2 + Rg.range(-1.3, 1.3), v = Rg.range(40, 120); ps.spawn(P.SPARK, sx, sy, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.2, 0.5), Rg.pick([W[4], W[3], W[2]]), 1); } }
        for (const f of foes) if (!f.hit && t >= f.land) { f.hit = true; lights.add(f.x, f.y, 24, W[2], 0.8, 0.25); for (let i = 0; i < 8; i++) { const a = Rg.range(0, TAU), v = Rg.range(30, 90); ps.spawn(P.SPARK, f.x, f.y, Math.cos(a) * v, Math.sin(a) * v - 30, Rg.range(0.2, 0.4), Rg.pick([W[4], W[3]]), 1); } }
        if (t < PYRE_TIME.flare + 0.6 && Rg.next() < 0.5) ps.spawn(P.SPARK, sx + Rg.range(-3, 3), sy, Rg.range(-10, 10), Rg.range(-50, -20), Rg.range(0.3, 0.6), Rg.pick([W[3], W[2]]), 1);   /* the staff head burning */
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        gather(p, t, 0.05, PYRE_TIME.flare, sx, sy, motes, 40);
        flare(p, sx, sy, (t - PYRE_TIME.flare) / 0.3, W);
        if (t > PYRE_TIME.flare && t < PYRE_TIME.flare + 0.7) p.glow(sx, sy, 12, W[3], 0.8 * (1 - (t - PYRE_TIME.flare) / 0.7));
        for (const f of foes) {
          const fly = f.land - PYRE_TIME.flare, h = clamp((t - PYRE_TIME.flare) / fly), tail = clamp((t - PYRE_TIME.flare - 0.12) / fly);
          if (h <= 0 || tail >= 1) continue;
          const n = Math.max(6, Math.ceil(f.L * (h - tail) / 2));
          tape(p, v => pos(f, tail + (h - tail) * v), n, v => (3.2 * v + 0.6) * (1 - tail * 0.5), W[3], W[1], v => (v > 0.6 ? WHITE : W[4]));
          if (h < 1) { const [x, y] = pos(f, h); p.glow(x, y, 7, W[3], 0.8); disc(p, x, y, 1.8, WHITE); }
        }
        ps.draw(p, 'back'); ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* o.face, o.crit */
export const RIME = {
  meta: { name: 'Rime', size: [200, 200], origin: [100, 130], duration: 0.8, loop: false, fps: 30, options: { face: -1, tint: 'frost', ult: 'blizzard', seed: 8 } },
  create(o) {   /* o.tint, o.ult: the Druid's Grasping roots and the Naturist's Bramble spikes play it too, in green */
    const W = WINDS[o.tint] || WINDS.frost, Rg = new Rng(o.seed || 8), [sx, sy] = staffOf(o.ult || 'blizzard', o.face || -1), motes = motesOf(Rg, [W], 7);
    const ps = new Particles({ rng: Rg, sparks: [WHITE, W[4], W[3]] }), base = [sx * 0.6, 0];   /* where the staff's foot meets the floor */
    let t = 0, down = false;
    return {
      update(dt) {
        t += dt;
        if (!down && t >= RIME_TIME) { down = true; for (let i = 0; i < 14; i++) { const a = Rg.range(Math.PI, TAU), v = Rg.range(40, 120); ps.spawn(P.SPARK, base[0], base[1], Math.cos(a) * v, Math.sin(a) * v * 0.6, Rg.range(0.2, 0.45), Rg.pick([WHITE, W[4], W[3]]), 1); } }
        ps.update(dt);
      },
      draw(p) {
        gather(p, t, 0, RIME_TIME, sx, sy, motes, 32);
        const k = (t - RIME_TIME) / 0.12, s = clamp((t - RIME_TIME - 0.08) / 0.2);   /* the streak running down the staff, then its tail following */
        if (k > 0 && s < 1) tape(p, v => { const u = s + (clamp(k) - s) * v; return [sx + (base[0] - sx) * u, sy + (base[1] - sy) * u]; }, 16, v => 2.4 * v + 0.6, W[3], W[1], v => (v > 0.5 ? WHITE : W[4]));
        flare(p, base[0], base[1], (t - RIME_TIME - 0.1) / 0.3, W);
        ps.draw(p, 'back'); ps.draw(p, 'front');
      },
    };
  },
};
