/* Effects for the moments that had no picture of their own (Dec 12 notes: "Ult like blizzard doesn't seem to have any
   effects to indicate that was used, poacher's ba missing the burst ... Visual cues are necessary and mandatory"), in the
   pixelfx library's style like moments.js: glow, light, particles. No rings on the ground: light is pushed out over it as
   flat see-through ovals. Local px at the board's pixel (size 'small': 2 a world px).
   - TOXIC_BURST: the Poacher's arrow bursting into poison gas around its target (o.r: the burst's reach).
   - SNOW_GUST: one gust of Blizzard; the game sends several across the map, each a little later than the one upwind.
   - DOOM: the Occult's Doom, a dark wave out of the warlock (o.r: his aura's reach).
   - BUFF_AURA: shown while a timed buff lasts (Frenzy, Rally, Nature's grasp, Blessing...), in place of the old flat ring
     on the ground; o.aim.kind picks the look, o.aim.color its colour. A loop, drawn each frame (pixelfx.js drawShot). */
import { Particles, P, Rng, hex, rgb, mix, clamp, ease, seg, noise, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { softOval } from './elements.js';
import { TOXIC } from './elements.js';
import { ICE } from './shots.js';
import { groundLight, ovalLight } from './moments.js';
import { noiseFor, looped, hotFirst, flameTongue, firePuff, lick, smokePuff, ember, drift, LAYERS, BIG_LAYERS, BACK_LAYERS } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { fit } from '../../vendor/pixelfx/core/index.js';

const H = s => s.split(' ').map(hex);
const SHADOW = H('#0c0614 #24103a #5a2a8a #8a4ac8 #c48af0 #f0dcff');
const FRENZY = H('#3a0808 #7a1414 #c2361f #ff6a3a #ffb070 #ffe9a0');
/* Frenzy's blood red (Dec 14: he picked blood red for the buff) */
export const BLOOD = H('#2a0406 #5c0a10 #9a1420 #e02a36 #ff6a64 #ffd0c8');
const LEAF = H('#14260c #2e4a1a #4f7a2a #8ab84a #c8e07a');
const OVAL = 0.5;

/* ---- the Poacher's arrow bursts: a green bead squashes flat where it lands (anticipation, squash), pops into a puff of
   gas that rolls out over the ground, drops fly out and fall on arcs, the gas lingers and rises slowly while bubbles pop
   (follow-through). Quick: a light thing. ---- */
export const TOXIC_BURST = {
  meta: { name: 'Toxic burst', size: [220, 200], origin: [110, 150], duration: 0.85, loop: false, fps: 30, options: { r: 60, h: 30, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), S = clamp((o.r || 60) / 60, 0.7, 1.6), POP = 0.05, Y = -(o.h ?? 30) * 0.55;   /* the pop at the body's middle, the gas then sinks over the ground */
    const ps = new Particles({ rng: R, sparks: [TOXIC[4], TOXIC[3], TOXIC[2], TOXIC[1]] });
    const drops = Array.from({ length: 9 }, () => { const a = R.range(Math.PI * 1.05, Math.PI * 1.95), v = R.range(50, 95) * S; return { x: 0, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: R.range(0.35, 0.5) }; });
    const bubbles = Array.from({ length: 6 }, () => ({ x: R.range(-1, 1) * 22 * S, y: R.range(-1, 1) * 8 * S, d: R.range(0.2, 0.55), big: R.chance(0.5) }));
    let t = 0, popped = false;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        for (const d of drops) if (t > POP) { d.vy += 240 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
        if (!popped && t >= POP) {
          popped = true;
          for (let i = 0; i < 12; i++) { const a = R.range(0, TAU), v = R.range(35, 70) * S; ps.spawn(P.SMOKE, Math.cos(a) * 4, Y + Math.sin(a) * 4, Math.cos(a) * v, Math.sin(a) * v * 0.7 + 10, R.range(0.5, 0.8), R.pick([TOXIC[2], TOXIC[3]]), R.range(3, 5) * S, R.range(0, 0.08)); }
          for (let i = 0; i < 4; i++) ps.spawn(P.SMOKE, R.range(-6, 6), R.range(-8, -2), R.range(-6, 6), -R.range(10, 20), R.range(0.6, 0.85), TOXIC[2], R.range(3, 4.5) * S, R.range(0.1, 0.25));   /* rising after */
          for (let i = 0; i < 6; i++) ps.spawn(P.MOTE, R.range(-10, 10) * S, R.range(-6, 0), R.range(-20, 20), -R.range(10, 30), R.range(0.4, 0.7), TOXIC[4], 1, R.range(0.05, 0.3));
        }
      },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p, tt) {
        if (tt < POP) {   /* anticipation: a bright bead squashed flat on the target */
          const u = tt / POP;
          p.ellipse(0, Y, 2 + 5 * u, 3 - 1.5 * u, u > 0.6 ? TOXIC[4] : TOXIC[3]);
          p.glow(0, Y, 14, TOXIC[3], 0.6 * u);
          return;
        }
        const u = (tt - POP) / 0.4;
        if (u < 1) {
          groundLight(p, (8 + 22 * ease.outCubic(u)) * S, TOXIC[2], 1 - u);   /* the gas's light spreading over the ground */
          if (u < 0.35) { p.glow(0, Y, (16 + 14 * u) * S, TOXIC[3], 0.8 * (1 - u / 0.35)); if (u < 0.12) p.ellipse(0, Y, (7 + 10 * u) * S, (6 + 6 * u) * S, u < 0.06 ? TOXIC[4] : TOXIC[3]); }   /* the pop: a ball of gas that bursts open */
        }
        for (const d of drops) if (tt - POP < d.life) { p.dot(d.x, d.y, TOXIC[3]); p.dot(d.x, d.y - 1, TOXIC[4], 0.6); }
        for (const b of bubbles) {   /* bubbles rise in the gas and pop */
          const k = seg(tt, b.d, b.d + 0.28);
          if (k <= 0 || k >= 1) continue;
          const y = b.y - k * 7;
          if (k > 0.8) { for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) p.dot(b.x + dx, y + dy, TOXIC[4]); }
          else if (b.big) { p.ring(b.x, y, 2, 1, TOXIC[3]); p.dot(b.x - 1, y - 1, TOXIC[4]); } else p.dot(b.x, y, TOXIC[3]);
        }
        ps.draw(p, 'front');
      },
    };
  },
};

/* ---- one gust of Blizzard. The cold gathers first: mist and motes are drawn in toward the gust's start and its light
   grows (anticipation); then the gust sweeps across, streaks of snow stretched long by its speed, curving down as they go
   (stretch, arcs), with a frost flash over the ground; after it, flakes drift down slowly, swaying side to side, and twinkle
   out on the ground (follow-through). Heavy and slow, not fast like a hit (timing). o.delay: when this gust starts. ---- */
export const SNOW_GUST = {
  meta: { name: 'Snow gust', size: [300, 220], origin: [150, 150], duration: 2.4, loop: false, fps: 30, options: { delay: 0, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), D = o.delay || 0, GATHER = 0.16, SWEEP = 0.45;
    const ps = new Particles({ rng: R });
    const gather = Array.from({ length: 14 }, () => ({ an: R.range(0, TAU), r: R.range(40, 80), y: -R.range(20, 70), d: R.range(0, 0.12) }));
    const streaks = Array.from({ length: 40 }, () => ({ y: -R.range(5, 100), d: R.range(0, 0.22), len: R.range(18, 36), drop: R.range(10, 34), c: R.pick([ICE[5], ICE[4], WHITE]) }));
    const glints = Array.from({ length: 12 }, () => ({ x: R.range(-120, 120), y: R.range(-14, 14), d: R.range(0.5, 1.4) }));
    let t = 0, snowed = false;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        if (!snowed && t >= D + GATHER + SWEEP * 0.4) {
          snowed = true;
          for (let i = 0; i < 40; i++) ps.spawn(P.FLAKE, R.range(-130, 130), -R.range(30, 120), R.range(10, 30), R.range(14, 26), R.range(1.1, 1.6), R.pick([WHITE, WHITE, ICE[5], ICE[4]]), R.chance(0.4) ? 2 : 1, R.range(0, 0.4));
          for (let i = 0; i < 10; i++) ps.spawn(P.VAPOUR, R.range(-110, 110), R.range(-40, -5), R.range(20, 45), -R.range(2, 6), R.range(0.8, 1.3), ICE[4], R.range(5, 8), R.range(0, 0.2));
        }
      },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p, tt) {
        const t0 = tt - D;
        if (t0 < 0) return;
        if (t0 < GATHER) {   /* anticipation: the cold is drawn in on spirals toward the gust's start, its light growing */
          const L = ease.inCubic(t0 / GATHER);
          for (const g of gather) {
            const u = ease.inCubic(seg(t0, g.d, GATHER));
            if (u <= 0) continue;
            const r = g.r * (1 - u), an = g.an + u * 2.5;
            p.dot(-110 + Math.cos(an) * r, g.y + Math.sin(an) * r * 0.4, u > 0.7 ? WHITE : ICE[4], 0.5 + 0.5 * u);
          }
          p.glow(-110, -50, 30 + 20 * L, ICE[4], 0.45 * L);
          return;
        }
        const s = t0 - GATHER;
        if (s < SWEEP + 0.25) for (const k of streaks) {   /* the gust: streaks of snow, long with speed, curving down */
          const u = seg(s, k.d, k.d + SWEEP);
          if (u <= 0 || u >= 1) continue;
          const e = ease.inOutSine(u), x = -130 + 260 * e, y = k.y + k.drop * e * e, sp = Math.sin(u * Math.PI);
          const L = k.len * (0.4 + sp);   /* stretched in the middle of the sweep, short as it starts and stops */
          p.glowLine(x - L, y - k.drop * 0.08, x, y, 2, ICE[4], 0.35 * sp);
          p.line(x - L, y - k.drop * 0.08, x, y, k.c, 0.5 + 0.5 * sp);
          p.dot(x, y, WHITE, 1); p.dot(x, y + 1, WHITE, sp);
        }
        if (s < 0.7) {   /* the frost flash over the ground, pushed along with the gust */
          const u = s / 0.7;
          ovalLight(p, -60 + 120 * ease.outCubic(u), 0, 130, 130 * OVAL, ICE[4], 0.35 * (1 - u));
          if (s < 0.3) p.glow(-80 + 400 * s, -40, 60, ICE[5], 0.5 * (1 - s / 0.3));
        }
        for (const g of glints) { const k = seg(s, g.d, g.d + 0.35); if (k > 0 && k < 1) { const a = Math.sin(k * Math.PI); p.dot(g.x, g.y, WHITE, a); if (a > 0.6) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.dot(g.x + dx, g.y + dy, ICE[5], a * 0.7); } }   /* frost twinkling where the snow settled */
        ps.draw(p, 'front');
      },
    };
  },
};

/* ---- Doom: dark motes are drawn into the warlock from all round (anticipation), squeeze into a dark flame that shoots
   up tall (squash, then stretch), and a wave of shadow wisps flies out on curves to the edge of his aura, light pushed
   dark over the ground; the flame sinks back and wisps curl up and fade (follow-through). Slow and heavy (timing). ---- */
export const DOOM = {
  meta: { name: 'Doom', size: [360, 260], origin: [180, 180], duration: 1.5, loop: false, fps: 30, options: { r: 150, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), RR = clamp(o.r || 150, 60, 170), IN = 0.35;
    const motes = Array.from({ length: 18 }, () => ({ an: R.range(0, TAU), r: R.range(30, 60), y: -R.range(5, 60), d: R.range(0, 0.15) }));
    const wisps = Array.from({ length: 20 }, (_, i) => ({ an: (i / 20) * TAU + R.range(-0.2, 0.2), bend: R.range(0.4, 0.9) * (R.chance(0.5) ? 1 : -1), d: R.range(0, 0.12), r: RR * R.range(0.75, 1) }));
    const ps = new Particles({ rng: R, sparks: [SHADOW[5], SHADOW[4], SHADOW[3], SHADOW[2]] });
    let t = 0, out = false;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        if (!out && t >= IN + 0.06) {
          out = true;
          for (let i = 0; i < 8; i++) ps.spawn(P.SMOKE, R.range(-8, 8), R.range(-30, -10), R.range(-10, 10), -R.range(20, 40), R.range(0.6, 0.9), SHADOW[1], R.range(3, 4.5), R.range(0.1, 0.3));
          for (let i = 0; i < 10; i++) ps.spawn(P.EMBER, R.range(-10, 10), R.range(-40, -10), R.range(-15, 15), -R.range(10, 30), R.range(0.6, 1), SHADOW[4], 1, R.range(0, 0.4));
        }
      },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p, tt) {
        if (tt < IN) {   /* anticipation: motes pulled in on spirals, the warlock's light dimming to violet */
          for (const m of motes) {
            const u = ease.inCubic(seg(tt, m.d, IN));
            if (u <= 0) continue;
            const r = m.r * (1 - u), an = m.an + u * 3;
            p.dot(Math.cos(an) * r, m.y * (1 - u) - 24 * u + Math.sin(an) * r * 0.35, u > 0.6 ? SHADOW[5] : SHADOW[4], 0.4 + 0.6 * u);
          }
          p.glow(0, -24, 20 + 14 * (tt / IN), SHADOW[4], 0.7 * tt / IN);
          return;
        }
        const s = tt - IN;
        /* the dark flame: squashed wide for a moment, then shooting up tall and sinking back */
        const sq = s < 0.06 ? s / 0.06 : 0, up = s >= 0.06 ? ease.outCubic(clamp((s - 0.06) / 0.18)) * (1 - ease.inCubic(clamp((s - 0.4) / 0.5))) : 0;
        const w = 12 + 8 * sq - 4 * up, h = 12 - 5 * sq + 72 * up, boil = Math.floor(tt * 20);
        if (h > 2) p.shade(-w - 2, -h - 8, w + 2, 2, (x, y) => {
          const v = -y / h, half = w * (1 - v * v * 0.85) + noise(v * 4 + boil, 3) * 2;
          if (v < 0 || v > 1 || Math.abs(x) > half) return;
          const c = Math.abs(x) / half;
          return c < 0.3 && v < 0.75 ? SHADOW[5] : c < 0.65 ? SHADOW[4] : SHADOW[3];
        });
        if (s < 0.5) p.glow(0, -28, 44, SHADOW[4], 0.9 * (1 - s / 0.5));
        /* the wave: wisps flying out on curves to the aura's edge, each with a short trail */
        for (const k of wisps) {
          const u = ease.outCubic(seg(s, 0.05 + k.d, 0.65 + k.d));
          if (u <= 0 || u >= 1) continue;
          for (let j = 0; j < 4; j++) {
            const uu = Math.max(0, u - j * 0.04), an = k.an + k.bend * uu, r = k.r * uu;
            const x = Math.cos(an) * r, y = Math.sin(an) * r * OVAL - 6 - 10 * Math.sin(uu * Math.PI);
            if (!j) p.glow(x, y, 5, SHADOW[4], 0.6 * (1 - u));
            p.dot(x, y, j ? SHADOW[4] : SHADOW[5], (1 - u * 0.7) * (j ? 0.7 / j : 1)); if (!j) p.dot(x + 1, y, SHADOW[5], 1 - u);
          }
        }
        if (s < 0.75) groundLight(p, 20 + (RR - 20) * ease.outCubic(clamp(s / 0.75)), SHADOW[4], 1.4 * (1 - s / 0.75));
        ps.draw(p, 'front');
      },
    };
  },
};

/* ---- a timed buff's aura, while it lasts. It gathers in quickly when it starts (anticipation), then keeps rising around
   the hero on slow curves (arcs) with a soft light at the feet: Frenzy as licks of red flame, Nature's grasp as leaves
   circling up, any other (Rally, Blessing...) as motes of its colour. Things rise and fade, never a hard edge
   (follow-through). ---- */
export const BUFF_AURA = {
  meta: { name: 'Buff aura', size: [110, 170], origin: [55, 150], duration: 1.2, loop: true, fps: 30, options: { seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), aim = o.aim || {}, kind = aim.kind || 'motes', fire = kind === 'frenzy', N = kind === 'grasp' ? 12 : fire ? 16 : 16;
    const C = fire ? BLOOD : kind === 'grasp' ? LEAF : rampOf(aim.color || '#7fb3ff');
    /* Frenzy (Dec 14: "well telegraphed... obvious and easy to spot"): tall flames off his whole body, up past his head */
    const bits = Array.from({ length: N }, (_, i) => fire
      ? { an: (i % 2 ? Math.PI : 0) + (i % 4 < 2 ? 1 : -1) * R.range(0.1, 0.9), d: R.range(0, 1), sp: R.range(0.8, 1.2), r: R.range(14, 22) }   /* at his sides, not over his chest */
      : { an: (i / N) * TAU + R.range(-0.2, 0.2), d: R.range(0, 1), sp: R.range(0.8, 1.2), r: R.range(17, 24) });
    let t = 0;
    return {
      update(dt) { t += dt; },
      draw(p) {
        const inK = ease.outBack(clamp(t / 0.2)), pulse = 0.8 + 0.2 * Math.sin(t * 6);   /* the start: drawn in, with a small overshoot */
        const K = aim.k === undefined ? 1 : aim.k;   /* its strength now (render.js: it flickers in the buff's last second) */
        softOval(p, 0, 0, 20 * inK, 20 * OVAL * inK, C[3], 0.2 * pulse * K);
        for (const b of bits) {
          const u = (t * (fire ? 0.9 : 0.7) * b.sp + b.d) % 1, an = b.an + u * (fire ? 0.25 : 2.2), r = b.r * (1 - u * 0.45) * inK;
          const x = Math.round(Math.cos(an) * r), y = Math.round(Math.sin(an) * r * OVAL - u * (fire ? 100 : 48)), a = Math.sin(u * Math.PI) * K;
          const front = Math.sin(an) > 0;   /* behind the hero half the time: dimmer */
          const k0 = front ? 1 : 0.55;
          if (fire) {   /* a tall tongue of flame, solid (no see-through dots, it reads at any zoom): 5 px wide at its root,
                           narrowing to a flickering tip, bending as it rises (arcs); white-hot at the root, dark red at the tip */
            if (a < 0.25) continue;
            const hh = Math.round(8 + 14 * a + 3 * noise(t * 9 + b.d * 7, 3)), sway = 2.5 * Math.sin(t * 7 + b.d * 9);
            p.glow(x, y - hh / 2, 8, C[3], 0.5 * a * k0);
            const out = Math.sign(Math.cos(an)) * 4;   /* leaning out, away from him */
            for (let k = 0; k < hh; k++) {
              const v = k / hh, hw = Math.round(2 * Math.pow(1 - v, 1.3)), xx = x + Math.round((sway + out) * v * v);
              const c = !front ? (v < 0.5 ? C[3] : C[2]) : v < 0.15 ? C[5] : v < 0.4 ? C[4] : v < 0.75 ? C[3] : C[2];
              for (let q = -hw; q <= hw; q++) p.dot(xx + q, y - k, q === -hw && hw ? C[2] : c);
            }
          } else if (kind === 'grasp') {   /* a leaf turning as it rises: 4 px, its two sides catching the light in turn */
            const fl = Math.cos(an * 2 + t * 5) > 0, al = a * k0;
            p.rect(x, y, 2, 1, fl ? C[3] : C[2], al); p.dot(x + (fl ? 2 : -1), y, C[2], al); p.dot(x + (fl ? 1 : 0), y - 1, C[4], al);
            p.glow(x, y, 3, C[3], 0.3 * al);
          } else {   /* a mote of light: a bright 2 px spark with a glow, a short trail below it */
            if (a < 0.2) continue;   /* whole dots, not dithered see-through ones: they read at any zoom */
            p.glow(x, y, 6, C[4], 0.8 * a * k0);
            p.rect(x, y, 2, 2, front ? C[5] : C[4]); if (front) p.dot(x, y, WHITE); p.dot(x, y + 2, C[4], k0); p.dot(x + 1, y + 3, C[3], 0.6 * k0);
          }
        }
      },
    };
  },
};
/* a ramp of 6 from one colour: dark to light (for BUFF_AURA's motes) */
function rampOf(c) {
  const m = /rgba?\(([^)]+)\)/.exec(c), v = m ? m[1].split(',').map(Number) : null;
  const base = v ? rgb(v[0], v[1], v[2]) : hex(c), K = hex('#000000');
  return [mix(K, base, 0.25), mix(K, base, 0.5), mix(K, base, 0.8), base, mix(base, WHITE, 0.45), mix(base, WHITE, 0.8)];
}

/* ---- Frenzy ends (Dec 14: "burst in, puff out"): a puff of dark red smoke off his body that swells, rises on a curve and
   thins away (follow-through), embers dropping out of it. 0.8 s. ---- */
export const RAGE_PUFF = {
  meta: { name: 'Rage puff', size: [110, 170], origin: [55, 150], duration: 0.8, fps: 30, options: { seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), C = BLOOD, SMOKE = [hex('#2a2224'), hex('#4a3a3c'), hex('#6e5a5a')];
    const puffs = Array.from({ length: 9 }, (_, i) => ({ x: R.range(-14, 14), y: -R.range(20, 110), vx: R.range(-10, 10), r: R.range(6, 11), d: R.range(0, 0.12), c: i % 3 }));
    const embers = Array.from({ length: 10 }, () => ({ x: R.range(-16, 16), y: -R.range(30, 100), vx: R.range(-25, 25), vy: R.range(-30, 0), d: R.range(0, 0.15) }));
    let t = 0;
    return {
      update(dt) { t += dt; },
      draw(p) {
        for (const q of puffs) {
          const s = clamp((t - q.d) / (0.8 - q.d)); if (s <= 0 || s >= 1) continue;
          const sw = ease.outCubic(s), r = q.r * (0.5 + 0.9 * sw), x = q.x + q.vx * s + 6 * Math.sin(s * 3 + q.r), y = q.y - 26 * sw;   /* swells and rises on a curve */
          p.glow(x, y, r * 1.4, C[1], 0.35 * (1 - s));
          softOval(p, x, y, r, r * 0.8, SMOKE[q.c], 0.75 * (1 - s * s));
        }
        for (const e of embers) {
          const s = clamp((t - e.d) / 0.6); if (s <= 0 || s >= 1) continue;
          const x = Math.round(e.x + e.vx * s), y = Math.round(e.y + e.vy * s + 60 * s * s);   /* falling on an arc */
          p.glow(x, y, 3, C[3], 0.6 * (1 - s)); p.dot(x, y, s < 0.4 ? C[5] : C[4], 1 - s);
        }
      },
    };
  },
};

/* ---- Frenzy's flames (Dec 14: "you can copy the fire from brazier or campfire... thats how a flame looks like"): the
   library's Campfire (fire/campfire.js) on him, in blood red with a hot orange heart. Three fire bodies, one up each side of
   him and one rising off his head and shoulders. Each is Campfire's recipe: a cluster of tongues, the tallest in the middle,
   that leap and lean together (fire/_lib.js flameTongue: nested layers, rows rippling); puffs of flame torn off the tips that
   burn out above, some into smoke; licks shed from the tips; embers carried up, wandering and cooling; a warm glow
   breathing with them. They flare on each beat of the red rim's heartbeat (aim.beat, render.js: timing), lean outward
   (arcs), shed and smoke (follow-through) and grow in with an overshoot when Frenzy starts. aim.k: its strength (low while
   it flickers at the end). Drawn at size 'small' (his own pixel size, 2 a world px), feet at 0, 0; he is about 142 tall. ---- */
const RAGE_PAL = hotFirst(fit(['#3a0a0e', '#7a1018', '#b8161f', '#e8261e', '#ff4a26', '#ff7a36', '#ffb45a', '#ffe8a8', '#ffffff'], 9));   /* Campfire's ramp pulled to blood red, its hot heart kept */
/* Campfire's tongues: [x, base, height (share of the body's height), half-width, back row?] */
const CAMP_TONGUES = [[-7.5, -7, 0.42, 1.8, 1], [7.5, -7, 0.46, 1.8, 1], [-3, -9, 0.78, 2.0, 1], [3.2, -9, 0.82, 2.0, 1], [-9.5, -4.5, 0.3, 1.9, 0], [9.5, -4.5, 0.34, 1.9, 0], [-5, -6, 0.6, 2.6, 0], [5.2, -6, 0.66, 2.6, 0], [0, -7, 1, 3.4, 0]];
/* the fire bodies on him: [x, y, height, width (x share), lean (-1 left, 1 right)] */
const RAGE_BODIES = [[-30, -58, 34, 1, -1], [32, -62, 36, 1, 1], [2, -118, 32, 1.1, 0]];   /* his sword side, his cape side, over his hair (not his face) */
export const RAGE_FIRE = { meta: { name: 'Rage fire', size: [180, 240], origin: [90, 205], duration: 3, loop: true, fps: 30, options: { seed: 1 } }, create: o => rageFire(o) };
function rageFire(o) {
  const aim = o.aim || {}, D = 3, NL = noiseFor(D), H = RAGE_PAL, SMOKE = mix(hex('#3a2a2e'), H[6], 0.2), EMB = [H[1], H[2], H[4], H[6]];
  const bodies = RAGE_BODIES.map(([bx, by, HC, sc, side], b) => {   /* Campfire's fire is 22 high: everything scales by HC / 22 (z) */
    const R = new Rng(17 + b * 31);
    return { bx, by, HC, sc, side, b, z: HC / 22, T: CAMP_TONGUES.map(([dx, y, h, w, back], i) => ({ dx: dx * sc * HC / 24 + R.range(-0.4, 0.4), y: y * HC / 24, h: 3 + HC * h * R.range(0.92, 1.08), w: w * R.range(0.9, 1.1) * sc * HC / 22, back, env: h, n: (b * 7 + i) * 13 })) };
  });
  let t = 0;
  /* Campfire's motion for one body at time tt and strength g */
  const motion = (B, g) => {
    const fla = tt => 0.74 + 0.16 * NL(tt, 7.3, B.b + 1) + 0.1 * NL(tt, 19, B.b + 2);
    const lean = tt => NL(tt, 0.67, B.b + 90) * 0.12 + B.side * 0.18;   /* leaning out, away from him */
    const height = (i, tt) => { const { h, n } = B.T[i], leap = Math.max(0, NL(tt, 2.6, n + 70) - 0.55) * 1.4; return (h + 0.25 * h * NL(tt, 3.3, n) + h * leap) * (0.9 + 0.1 * fla(tt)) * g; };
    const sweep = (i, tt, h) => NL(tt, 2.2, B.T[i].n + 40) * (1 + h * 0.08) + lean(tt) * h * 0.9 - clamp(B.T[i].dx * 0.3, -2.5, 2.5);
    const tip = (i, tt) => { const h = height(i, tt); return [B.bx + B.T[i].dx + sweep(i, tt, h) * 0.85, B.by + B.T[i].y - h * 0.88 + 3, h]; };
    return { fla, height, sweep, tip };
  };
  const strength = () => (aim.k === undefined ? 1 : aim.k) * ease.outBack(clamp(t / 0.3)) * (1 + 0.3 * (aim.beat || 0));   /* flares on the beat */
  return {
    update(dt) { t += dt; },
    drawBack(p) {   /* smoke curling off the tops, behind the flames */
      const tt = t % D, g = strength();
      if (g < 0.3) return;
      for (const B of bodies) {
        looped(tt, D, 10, 300 + B.b, r => ({ x: r.range(-5, 5) * B.sc, y: -B.HC * 0.8 - r.range(0, 8), vx: r.range(-2, 2) + B.side * 4, vy: -r.range(10, 17), life: r.range(1.4, 2), s: r.range(2.4, 3.8) }), (q, age) => {
          const [x, y] = drift(q.x, q.y, q.vx, q.vy, age, 4 * (B.side || 1), -20, 1.6, 1);
          smokePuff(p, B.bx + x + NL(tt - age, 0.8, B.b + 60) * (2 + 3 * age), B.by + y, (1 - age / q.life) * g, q.s, SMOKE);
        });
      }
    },
    draw(p) {
      const tt = t % D, g = strength();
      if (g <= 0.02) return;
      const N = (rate, seed = 0, off = 0) => NL(tt, rate, seed, off);
      for (const B of bodies) {
        const { fla, sweep, height, tip } = motion(B, g), fl = fla(tt);
        const tongueAt = i => { const T = B.T[i], h = height(i, tt); flameTongue(p, B.bx + T.dx, B.by + T.y, h, T.w, sweep(i, tt, h), N, T.n, H, T.back ? BACK_LAYERS : T.w > 2.2 ? BIG_LAYERS : LAYERS, 0.5, 1.1 + h * 0.04); };
        /* flame puffs torn off the tips: they burn out above the fire, some into smoke */
        const puffs = [];
        looped(tt, D, B.T.length * 10, 200 + B.b, (r, j) => { const i = j % B.T.length, fire = r.range(0.14, 0.3), smokes = r.chance(0.4); return { i, fire, smokes, sl: r.range(0.6, 1.1), ox: r.range(-1, 1), oy: r.range(0, 4), vx: r.range(-4, 4) + B.side * 6, vy: -r.range(15, 30), s: r.range(0.9, 1.8) * (0.8 + 0.6 * B.T[i].env) * B.z, f: r.next(), life: fire + (smokes ? 1.1 : 0) }; }, (q, age) => {
          const [tx, ty] = tip(q.i, tt - age);
          const [x, y, vx, vy] = drift(tx + q.ox, ty + q.oy, q.vx, q.vy, Math.min(age, q.fire), 0, -95, 5, 3.2);
          if (age < q.fire) return puffs.push([x, y, 1 - age / q.fire, q.s * g, q.f]);
          if (age - q.fire > q.sl) return;
          const [sx, sy] = drift(x, y, vx * 0.6, vy * 0.6 - 6, age - q.fire, 2, -16, 1.6, 1.2);
          smokePuff(p, sx, sy, 1 - (age - q.fire) / q.sl, q.s * 0.7, 0);
        });
        for (let i = 0; i < B.T.length; i++) if (B.T[i].back) tongueAt(i);
        /* flames licking up off the base */
        looped(tt, D, 30, 210 + B.b, r => ({ x: r.range(-10, 10) * B.sc * B.z, y: -r.range(3, 8), vx: r.range(-5, 5), vy: -r.range(20, 40) * B.z, life: r.range(0.16, 0.3), s: r.range(1, 1.8) * B.z, f: r.next() }), (q, age) => {
          const [x, y] = drift(q.x, q.y, q.vx, q.vy, age, 0, -95, 5, 3.2);
          firePuff(p, B.bx + x, B.by + y, 1 - age / q.life, q.s * g, q.f, H);
        });
        for (let i = 0; i < B.T.length; i++) if (!B.T[i].back) tongueAt(i);
        /* licks torn off the tips, rising and shrinking */
        looped(tt, D, B.T.length * 6, 220 + B.b, (r, j) => ({ i: j % B.T.length, vx: r.range(-3, 3) + B.side * 4, vy: -r.range(12, 22), s: r.range(0.9, 1.6) * (0.8 + 0.5 * B.T[j % B.T.length].env) * B.z, life: 0.26 }), (q, age) => {
          const [tx, ty] = tip(q.i, tt - age);
          lick(p, tx + q.vx * age, ty - 2 + q.vy * age, 1 - age / q.life, q.s * g, H);
        });
        for (const [x, y, k, s, f] of puffs) firePuff(p, x, y, k, s, f, H);
        /* embers carried up by the heat, wandering and cooling */
        looped(tt, D, 12, 500 + B.b, r => ({ x: r.range(-7, 7) * B.sc, y: -r.range(8, 18), vx: r.range(-15, 15) + B.side * 10, vy: -r.range(25, 60), life: r.range(0.9, 1.8), s: r.chance(0.15) ? 2 : r.range(1, 1.6), a: r.range(0, 6.3), b: r.range(0, 6.3) }), (q, age) => {
          const [x, y] = drift(q.x, q.y, q.vx, q.vy, age, 0, -30, 1.6, 1.6);
          ember(p, B.bx + x + 7 * (Math.sin(age * 2.3 + q.a) - Math.sin(q.a)), B.by + y + 2 * (Math.sin(age * 3 + q.b) - Math.sin(q.b)), 1 - age / q.life, q.s, EMB, age * 40 + q.a);
        });
        /* the light: a warm glow breathing with the flames */
        const GLOW = mix(mix(H[3], H[4], 0.5), WHITE, 0.25), gk = fl * Math.min(1, g);   /* Campfire's light */
        p.glow(B.bx, B.by - B.HC * 0.35, B.HC * 2.2, GLOW, 0.22 * gk);
        p.glow(B.bx, B.by - B.HC * 0.6, B.HC * 1.2, GLOW, 0.25 * gk);
        p.glow(B.bx, B.by - 4, 14, H[0], 0.2 * gk);
      }
    },
  };
}
