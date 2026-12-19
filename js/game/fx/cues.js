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
import { noise2, rand } from '../../vendor/pixelfx/core/index.js';
import { reachRing } from './venom.js';
import { darkFlame } from './oath.js';
import { FLOOR, WRAP } from './floor.js';
const sparkleStar = (p, x, y, r) => { for (let i = -r; i <= r; i++) { const a = 1 - Math.abs(i) / r; p.dot(x + i, y, i ? TOXIC[4] : WHITE, a); p.dot(x, y + i * 0.6, i ? TOXIC[4] : WHITE, a); } };   /* a four-point glint */

const H = s => s.split(' ').map(hex);
const SHADOW = H('#0c0614 #24103a #5a2a8a #8a4ac8 #c48af0 #f0dcff');
const FRENZY = H('#3a0808 #7a1414 #c2361f #ff6a3a #ffb070 #ffe9a0');
/* Frenzy's blood red (Dec 14: he picked blood red for the buff) */
export const BLOOD = H('#2a0406 #5c0a10 #9a1420 #e02a36 #ff6a64 #ffd0c8');
export const ROYAL = H('#040c26 #0c2460 #1a4ab0 #3a86f0 #8cc4ff #e0f2ff');   /* Rally's aura (render.js GLOWS) */
const PALS = { blood: BLOOD, royal: ROYAL };
const SMOKES = { blood: ['#2a2224', '#4a3a3c', '#6e5a5a'], royal: ['#1a2440', '#2e4470', '#4a6aa0'] };
const LEAF = H('#14260c #2e4a1a #4f7a2a #8ab84a #c8e07a');
const OVAL = FLOOR;

/* ---- the Poacher's arrow bursts: a green bead squashes flat where it lands (anticipation, squash), pops into a puff of
   gas that rolls out over the ground, drops fly out and fall on arcs, the gas lingers and rises slowly while bubbles pop
   (follow-through). Quick: a light thing. Dec 15 ("a visual clue regarding the aoe damage"): o.ring, the burst's reach in
   effect px: a ripple of poison races flat over the ground out to it and holds there a moment (fx/venom.js reachRing).
   o.big: a critical arrow's, bigger with more drops. ---- */
export const TOXIC_BURST = {
  meta: { name: 'Toxic burst', size: [300, 240], origin: [150, 160], duration: 0.85, loop: false, fps: 30, options: { r: 60, h: 30, ring: 0, big: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), S = clamp((o.r || 60) / 60, 0.7, 1.6) * (o.big ? 1.7 : 1), N = o.big ? 2.2 : 1, POP = 0.05, Y = -(o.h ?? 30) * 0.55;   /* the pop at the body's middle, the gas then sinks over the ground */
    const ps = new Particles({ rng: R, sparks: [TOXIC[4], TOXIC[3], TOXIC[2], TOXIC[1]] });
    const drops = Array.from({ length: o.big ? 16 : 9 }, () => { const a = R.range(Math.PI * 1.05, Math.PI * 1.95), v = R.range(50, 95) * S; return { x: 0, y: Y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: R.range(0.35, 0.5) }; });
    const bubbles = Array.from({ length: Math.round(6 * N) }, () => ({ x: R.range(-1, 1) * 22 * S, y: R.range(-1, 1) * 8 * S, d: R.range(0.2, 0.55), big: R.chance(0.5) }));
    let t = 0, popped = false;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        for (const d of drops) if (t > POP) { d.vy += 240 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }
        if (!popped && t >= POP) {
          popped = true;
          for (let i = 0; i < 16 * N; i++) { const a = R.range(0, TAU), v = R.range(45, 110) * S; ps.spawn(P.SMOKE, Math.cos(a) * 4, Y + Math.sin(a) * 4, Math.cos(a) * v, Math.sin(a) * v * 0.7 + 10, R.range(0.5, 0.8), R.pick([TOXIC[2], TOXIC[3], TOXIC[3]]), R.range(5, 8) * S, R.range(0, 0.08)); }
          for (let i = 0; i < 4 * N; i++) ps.spawn(P.SMOKE, R.range(-6, 6), R.range(-8, -2), R.range(-6, 6), -R.range(10, 20), R.range(0.6, 0.85), TOXIC[2], R.range(5, 7) * S, R.range(0.1, 0.25));   /* rising after */
          for (let i = 0; i < 6 * N; i++) ps.spawn(P.MOTE, R.range(-10, 10) * S, R.range(-6, 0), R.range(-20, 20), -R.range(10, 30), R.range(0.4, 0.7), TOXIC[4], 1, R.range(0.05, 0.3));
        }
      },
      drawBack(p, tt) { if (o.ring && tt >= POP) reachRing(p, o.ring, clamp((tt - POP) / 0.75), o.big ? 1 : 0.85); ps.draw(p, 'back'); },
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
          if (o.big && u < 0.2) { p.glow(0, Y, 40 * S, WHITE, 0.5 * (1 - u / 0.2)); sparkleStar(p, 0, Y, 14 * (1 - u / 0.2) + 4); }   /* a critical arrow's: a white flash and a star */
          if (u < 0.35) { p.glow(0, Y, (16 + 14 * u) * S, TOXIC[3], 0.8 * (1 - u / 0.35)); if (u < 0.12) p.ellipse(0, Y, (11 + 16 * u) * S, (10 + 12 * u) * S, u < 0.06 ? TOXIC[4] : TOXIC[3]); }   /* the pop: a ball of gas that bursts open */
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
            p.dot(-110 + Math.cos(an) * r, g.y + Math.sin(an) * r * FLOOR, u > 0.7 ? WHITE : ICE[4], 0.5 + 0.5 * u);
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
            p.dot(Math.cos(an) * r, m.y * (1 - u) - 24 * u + Math.sin(an) * r * WRAP, u > 0.6 ? SHADOW[5] : SHADOW[4], 0.4 + 0.6 * u);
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
    const R = new Rng(o.seed), C = PALS[o.pal] || BLOOD, SMOKE = (SMOKES[o.pal] || SMOKES.blood).map(hex);   /* o.pal: whose (render.js GLOWS) */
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

/* ---- Frenzy's aura (Dec 14: "how super sayan works, that way i want the flame to show", then "make it fit the berserker
   and its also too tall"): one flame-shaped aura drawn BEHIND him, so he stands inside it. It follows his own outline
   (aim.shape: his picture's [left, right] row by row up from his feet, render.js silhouette, gives his height and where his
   head is; the aura wraps his body there, BODY; aim.flip when he faces right; aim.sc: effect px per art px) a margin out, rounded under his feet, and rises above his head into one flowing point about a
   third of his height. Its edge is torn by noise that scrolls upward, so the outline keeps licking up (arcs: the tongues
   bend as they climb); bands from a bright edge to a see-through heart; streaks of light rise through it; wisps tear off the
   point and fly up, thinning (follow-through). It bursts in big and settles (anticipation, squash & stretch), and swells on
   each beat of the rim's heartbeat (aim.beat, render.js: timing). aim.k: its strength (low while it flickers at the end).
   Drawn at size 'small' (2 px a world px), feet at 0, 0. ---- */
const AURA_MARGIN = 5, AURA_POINT = 0.34;   /* px outside his body; the point's height, a share of his */
const ENVELOPES = new WeakMap();
const PLAIN_SHAPE = Array.from({ length: 120 }, () => [-20, 20]);   /* when his outline is not known (tests): a plain figure */
/* His body, not his sword arm or cape (Dec 14: "make it a little bigger than the body, not the arm with the sword, not the
   cape"): a person's outline, [up from his feet (share of his height), half-width (share of his height)], stood on the
   middle of his head (his picture's top 14 rows), as tall as his picture. */
const BODY = [[0, 0.13], [0.1, 0.12], [0.35, 0.11], [0.5, 0.12], [0.62, 0.15], [0.72, 0.17], [0.8, 0.15], [0.88, 0.11], [0.95, 0.095], [1, 0.085]];
const bodyHalf = u => { for (let i = 1; i < BODY.length; i++) if (u <= BODY[i][0]) { const [u0, w0] = BODY[i - 1], [u1, w1] = BODY[i], k = (u - u0) / (u1 - u0), sm = k * k * (3 - 2 * k); return w0 + (w1 - w0) * sm; } return BODY[BODY.length - 1][1]; };
function envelope(rows) {
  let e = ENVELOPES.get(rows);
  if (e) return e;
  const n = rows.length;
  let hl = 0, hr = 0, m = 0;
  for (let r = Math.max(0, n - 14); r < n; r++) if (rows[r]) { hl += rows[r][0]; hr += rows[r][1]; m++; }
  const hc = m ? (hl + hr) / (2 * m) : 0, env = Array.from({ length: n }, (_, r) => { const w = bodyHalf(r / n) * n; return [hc - w, hc + w]; });
  e = { env, H: n, head: [hc, bodyHalf(1) * n], minL: Math.min(...env.map(v => v[0])), maxR: Math.max(...env.map(v => v[1])) };
  ENVELOPES.set(rows, e);
  return e;
}
export const RAGE_AURA = { meta: { name: 'Rage aura', size: [176, 220], origin: [88, 200], duration: 2, loop: true, fps: 30, options: { seed: 1 } }, create: o => rageAura(o) };
function rageAura(o) {
  const aim = o.aim || {}, C = PALS[aim.pal] || BLOOD, EDGE = mix(C[4], WHITE, 0.25), HOT = mix(C[5], WHITE, 0.3);   /* aim.pal: whose colours (render.js GLOWS) */
  let t = 0;
  return {
    update(dt) { t += dt; },
    drawBack(p) {
      const K = aim.k === undefined ? 1 : aim.k, beat = aim.beat || 0;
      if (K <= 0.02) return;
      const E = envelope(aim.shape && aim.shape.length ? aim.shape : PLAIN_SHAPE), sc = aim.sc || 1, fx = aim.flip ? -1 : 1;
      const grow = 0.15 + 0.85 * ease.outBack(clamp(t / 0.3)), M = AURA_MARGIN * grow * (1 + 0.08 * Math.sin(t * 9));   /* bursts in; breathes smoothly (the heartbeat stays on the rim: its quick thumps made the aura pop) */
      const H = E.H, P = H * AURA_POINT * grow, [hc, hw] = E.head, rise = t * 6.5;   /* rise: the flames race up (Dec 14: "faster, more energy") */   /* the point grows out of his head's rows */
      const X0 = Math.min(fx * E.minL, fx * E.maxR) * sc - M - 8, X1 = Math.max(fx * E.minL, fx * E.maxR) * sc + M + 8;
      const TALL = [0, 1, 2, 3, 4].map(i => 0.35 + 0.65 * (0.5 + 0.5 * noise2(i * 7.3, rise * 0.45, 9)));   /* each tongue's height now */
      p.shade(X0, -(H + P * 1.25) * sc - M, X1, M, (x, y, out) => {
        const ax = fx * x / sc, row = -y / sc, u = row / H;   /* in his picture's px, up from his feet */
        if (row < -M) return;
        let inside = -Infinity;
        /* one outline, no seams (Dec 14: "a clear cut" round his head where two shapes met): round his body a margin out,
           rounded under his feet, then on up from his head into the point, its height shifting along it as it climbs */
        let half;
        if (row <= H) { const [L, R] = E.env[Math.max(0, Math.min(H - 1, Math.round(row)))]; half = (R - L) / 2 + M / sc; }
        else half = -1e3;
        inside = (half - Math.abs(ax - hc)) * sc;
        /* Dec 19: five tongues off his head and shoulders, each its own height and sway (one point looked like a hat) */
        if (row > H * 0.7) for (let i = -2; i <= 2; i++) {
          const n = Math.abs(i), b = H * (n === 2 ? 0.72 : 0.84), v = (row - b) / (H * [1.12, 1.02, 0.86][n] - b + P * TALL[i + 2]);
          if (v < 0 || v >= 1) continue;
          inside = Math.max(inside, (hw * (n === 2 ? 0.75 : 0.85) * (1 - Math.pow(v, 1.5)) + M / sc * (1 - v) - Math.abs(ax - hc - i * hw * 0.95 - Math.sin(t * 6 + i * 1.9) * hw * 0.55 * v * v)) * sc);
        }
        if (inside < -40) return;
        if (row < 0) inside = Math.min(inside, (row + M * 0.7 / sc) * sc * 1.5);
        /* the torn edge: noise scrolling upward, stronger toward the top, finer near his feet: it keeps licking up. Only
           worked out near the edge (Dec 14: it was every pixel, every frame) */
        const amp = 2 + 4 * clamp(u);
        if (inside < -amp) return;
        /* tall narrow tongues (the noise is stretched up and down) sliding up the sides */
        const d = inside > 8 + amp ? inside : inside + (noise2(x * 0.16, y * 0.035 + rise, 3) * 0.65 + noise2(x * 0.3, y * 0.07 + rise * 1.6, 7) * 0.35) * amp;   /* px inside its edge */
        if (d <= 0) return;
        const a = K * (row < 0 ? 0.8 : 1);
        out.l = C[4];
        if (d < 2.5) { out.k = 0.35 * a; out.a = 0.95 * a; return EDGE; }      /* the bright edge, thinner (Dec 14: "too thick") */
        if (d < 5) { out.k = 0.18 * a; out.a = 0.75 * a; return C[4]; }
        if (d < 8) { out.a = 0.5 * a; return C[3]; }
        out.a = 0.28 * a; out.k = 0.06 * a; return C[2];                       /* a see-through heart */
      });
      /* streaks of light rising through it, inside his outline */
      for (let i = 0; i < 8; i++) {
        const sp = 150 + 90 * rand(i, 0, 22), len = 10 + 12 * rand(i, 0, 23), row = ((t * sp / sc + rand(i, 0, 24) * H) % H), [L, R] = E.env[Math.floor(row)], life = Math.sin(Math.PI * row / H);   /* fades in at his feet and out at the top (no jump back) */
        const x = fx * (L - 2 + (R - L + 4) * rand(i, 0, 21)) * sc, y0 = -row * sc;
        p.line(x, y0, x, y0 - len, w => (w > 0.6 ? WHITE : HOT), w => 0.55 * K * life * Math.sin(Math.PI * w));
      }
      /* wisps torn off the point, flying up and thinning */
      for (let i = 0; i < 8; i++) {
        const life = 0.35 + 0.2 * rand(i, 1, 31), ph = ((t + rand(i, 1, 32) * life) % life) / life, x0 = fx * (hc + (rand(i, 1, 33) * 2 - 1) * hw) * sc;
        const x = x0 + Math.sin(ph * 3 + i) * 5 * ph, y = -(H + P * (0.5 + 0.4 * rand(i, 1, 34))) * sc - ph * 60, r = 3 * (1 - ph) * Math.min(1, ph / 0.15);   /* grows in, then thins as it flies up */
        if (r < 0.6) continue;
        p.glow(x, y, r * 3, C[4], 0.4 * K * (1 - ph));
        p.disc(x, y, r, ph < 0.4 ? EDGE : C[4], K * (1 - ph * ph));
      }
      p.glow(fx * hc * sc, -H * 0.5 * sc, H * 0.75 * sc, C[3], 0.18 * K * (1 + 0.5 * beat));   /* the light it gives off */
    },
    draw() {},
  };
}

/* ---- A buff's particles (Dec 15, js/game/buff-marks.js: "distinct particles that scream commander, while others will
   have their own"): quiet, no glow pool or aura, but a shape only that buff has, rising round the hero while it lasts.
   aim.kind: the buff; aim.top: his height (px); aim.k: how strong (it pulses smoothly in its last seconds, render.js).
   Rally (the Commander): rank chevrons, royal blue with a gold top edge, like a soldier's stripes, some double, rising
   from his knees past his shoulders. Disney's rules: each pops in small and grows with an overshoot (anticipation,
   squash & stretch); it rises slowing, swaying side to side, and fades at the top (follow-through, arcs); a few at a time,
   slow and steady (timing). */
const GOLDS = H('#5a3a14 #c9a24a #ffd76a #fff0b0');
export const BUFF_MARK = { meta: { name: 'Buff particles', size: [110, 230], origin: [55, 214], duration: 6, loop: true, fps: 30, options: { seed: 1 } }, create: o => buffMark(o) };
const CHEVRONS = 7;
function chevron(p, x, y, s, C, a, two) {   /* a ^ of two bands, s: its size (0..1+); two: a second one under it */
  const w = Math.round(5 * s);
  if (w < 1) { p.dot(x, y, C[5], a); return; }
  for (const dy of two ? [0, 4] : [0]) for (let i = -w; i <= w; i++) {
    const yy = y + dy + Math.round(Math.abs(i) * 0.7);
    p.dot(x + i, yy, GOLDS[i === 0 ? 3 : 2], a);   /* the gold top edge */
    p.dot(x + i, yy + 1, C[4], a);
    p.dot(x + i, yy + 2, C[3], a);
  }
}
/* Heresy (the Heretic): small black flames with a crimson rim, rising at his sides, big enough to tell from the
   chevrons at a glance; each catches with a pop (overshoot), leans one way then the other as it climbs, and goes out
   from the bottom, an ember flying on off its tip. more: he paid a life: more of them, taller, rimmed brighter. */
const BLOOD_EMBER = H('#ff4a3a #ff8a5a #d0282a');
function blackFlames(p, t, K, top, more) {
  for (let i = 0; i < (more ? 9 : 6); i++) {
    const life = 1.3 + 0.5 * rand(i, 5, 61), u = ((t + rand(i, 5, 62) * life) % life) / life;
    if (t < u * life) continue;   /* none before the buff began */
    const side = i % 2 ? 1 : -1, x = Math.round(side * (27 + 13 * rand(i, 5, 63)) + Math.sin(u * 5 + i) * 3), y = Math.round(-top * (0.12 + 0.5 * rand(i, 5, 64)) - ease.outQuad(u) * top * 0.34);
    const s = ease.outBack(clamp(u / 0.18)) * (1 - clamp((u - 0.6) / 0.4)) * (0.4 + 0.6 * K), h = (more ? 30 : 23) * s;
    if (h > 2) darkFlame(p, x, y, h, (more ? 7 : 5.6) * (0.5 + 0.5 * s), Math.sin(u * 6 + i) * 3, t, i * 7 + 3, more);
    if (u > 0.55) p.dot(x + Math.round(Math.sin(u * 14 + i) * 3), y - Math.round(h + (u - 0.55) * 34), i % 3 ? BLOOD_EMBER[0] : BLOOD_EMBER[1], K * (1 - (u - 0.55) / 0.45));
    p.glow(x, y - h * 0.4, 8, BLOOD_EMBER[2], 0.3 * s * K);
  }
}
function buffMark(o) {
  const aim = o.aim || {};
  let t = 0;
  return {
    update(dt) { t += dt; },
    draw(p) {
      const K = aim.k === undefined ? 1 : aim.k, C = PALS[aim.pal] || ROYAL, top = aim.top || 140;
      if (K <= 0.02) return;
      if (aim.kind === 'heresy') { blackFlames(p, t, K, top, !!aim.more); return; }
      for (let i = 0; i < CHEVRONS; i++) {
        const life = 1.8 + 0.6 * rand(i, 3, 51), u = ((t + rand(i, 3, 52) * life) % life) / life;
        if (t < u * life) continue;   /* none before the buff began */
        const x0 = (rand(i, 3, 53) * 2 - 1) * 26, y0 = -top * (0.2 + 0.15 * rand(i, 3, 54)), up = ease.outCubic(u) * top * 0.6;
        const x = Math.round(x0 + Math.sin(u * 4 + i * 2) * 4 * u), y = Math.round(y0 - up);
        const size = ease.outBack(clamp(u / 0.15)), a = K * (u < 0.7 ? 1 : 1 - (u - 0.7) / 0.3);
        p.glow(x, y + 2, 7, C[3], 0.3 * a);
        chevron(p, x, y, size, C, a, rand(i, 3, 55) < 0.4);
      }
    },
  };
}
