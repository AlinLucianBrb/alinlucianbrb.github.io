/* The last ability moments (PROJECTILES-SPEC.md batch 6, Dec 12), in the pixelfx library's style like the shots: glow,
   light, particles. After the Pixel Lab sheets fx_explosion, fx_moon, fx_moonburst, fx_spikes, fx_judgement (kept as the
   reference, shown only with "Fewer effects" on).
   Sizes: r is the ability's reach in effect px (2 a world px). No rings on the ground (README v0.126.0): light and dust are
   pushed out over it instead, as flat see-through ovals (the board's 2.5D look); things in the air stand up. */
import { Particles, P, PF, Rng, rng, hex, mix, clamp, ease, noise, sparkle, flare, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { FIRE, GOLD, ICE } from './shots.js';
import { softOval, flames, flameBall, HELL } from './elements.js';

const H = s => s.split(' ').map(hex);
export const MOONLIGHT = H('#1a2238 #3a4a70 #6f7fa8 #a9b6d6 #d6deef #eef2fa #fbfcff #ffffff');
const EARTH = H('#2a1c10 #4a3220 #6a5236 #9a8058');
const THORN = H('#1a2a10 #2e4a1a #4f7a2a #8ab84a #c8e07a');
const OVAL = 0.5;   /* how flat a ring on the ground is */

/* light pushed out over the ground (no rings on the ground: README v0.126.0): a see-through flat oval of light spreading
   and fading, brightest in the middle */
export function groundLight(p, r, c, a = 1) {   /* Dec 12: real light, smooth to its edge (was two flat see-through ovals, read as discs) */
  if (r < 1 || a <= 0.02) return;
  ovalLight(p, 0, 0, r, r * OVAL, c, 0.55 * Math.min(1, a));
}
/* light added over an oval on the ground, brightest in the middle and fading smoothly to nothing at its edge */
export function ovalLight(p, cx, cy, rx, ry, c, k) {
  for (let y = Math.floor(-ry); y <= Math.ceil(ry); y++) for (let x = Math.floor(-rx); x <= Math.ceil(rx); x++) {
    const d = (x / rx) ** 2 + (y / ry) ** 2; if (d >= 1) continue;
    const f = 1 - Math.sqrt(d); p.light(cx + x, cy + y, c, f * f * k);
  }
}
/* dust and light thrown out along the ground from the middle, n of them out to about r */
function pushOut(ps, R, n, r, cols, kind = P.DUST, life = [0.3, 0.45], size = [1.5, 2.5]) {
  for (let i = 0; i < n; i++) { const a = R.range(0, TAU), v = R.range(0.6, 1.1) * r / life[1]; ps.spawn(kind, Math.cos(a) * 4, Math.sin(a) * 2, Math.cos(a) * v, Math.sin(a) * v * OVAL, R.range(life[0], life[1]), R.pick(cols), R.range(size[0], size[1])); }
}

/* ---- Explosion: a squash-then-burst fireball, flames thrown out, smoke rolling up, a ring on the ground ---- */
export const EXPLOSION = {
  meta: { name: 'Explosion', size: [224, 208], origin: [112, 144], duration: 0.9, loop: false, fps: 30, options: { r: 40, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), S = clamp((o.r || 40) / 30, 0.8, 2.4), N = o.crit ? 2 : 1;   /* o.crit: a critical Fire Mage shot's, twice the flames and a star */
    const ps = new Particles({ rng: R, sparks: [WHITE, FIRE[6], FIRE[5], FIRE[4]] });
    const SQUASH = 0.06;
    let t = 0, boom = false;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        if (!boom && t >= SQUASH) {
          boom = true;
          flames(ps, R, -Math.PI / 2, 14 * N, 110 * S, 1.3 * S, 0);   /* the burst: flames and embers thrown up and out */
          for (let i = 0; i < 10 * N; i++) { const a = R.range(0, TAU), v = R.range(60, 150) * S; ps.spawn(P.FIRE, Math.cos(a) * 3, Math.sin(a) * 2 - 6, Math.cos(a) * v, Math.sin(a) * v * 0.6 - 30, R.range(0.2, 0.4), 0, R.range(2.4, 3.6) * S); }
          for (let i = 0; i < 7; i++) ps.spawn(P.SMOKE, R.range(-8, 8) * S, R.range(-14, -4) * S, R.range(-12, 12), R.range(-55, -30), R.range(0.5, 0.75), 0, R.range(2.2, 3.4) * S, R.range(0.05, 0.2));   /* smoke rolling up after */
          pushOut(ps, R, 10, 40 * S, [EARTH[2], EARTH[3]]);
          for (let i = 0; i < 8; i++) { const a = R.range(Math.PI * 1.1, Math.PI * 1.9), v = R.range(70, 150); ps.spawn(P.SPARK, 0, -4, Math.cos(a) * v, Math.sin(a) * v, R.range(0.2, 0.4), R.pick([WHITE, FIRE[6]]), 1); }
        }
      },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p, tt) {
        if (tt < SQUASH) {   /* anticipation: a hot ball squashed wide on the ground */
          const u = tt / SQUASH;
          p.ellipse(0, -4, (5 + 6 * u) * S, (5 - 2 * u) * S, u > 0.5 ? WHITE : FIRE[6]);
          p.glow(0, -4, 12 * S, FIRE[5], 0.5 + 0.4 * u);
          return;
        }
        const u = (tt - SQUASH) / (0.9 - SQUASH), b = ease.outCubic(clamp(u * 4));
        if (u < 0.28) {   /* the fireball, stretched up as it bursts, boiling */
          const rr = (8 + 14 * b) * S * (1 - clamp((u - 0.16) * 6)), boil = Math.floor(tt * 24);
          if (rr > 1) p.shade(-rr - 1, -rr * 1.25 - 6, rr + 1, rr * 0.8 - 6, (x, y) => {
            const yy = (y + 6) / 1.2, d = Math.hypot(x, yy) / rr + noise(Math.atan2(yy, x) * 3 + boil, 5) * 0.18;
            if (d > 1) return;
            return d < 0.35 ? WHITE : d < 0.55 ? FIRE[6] : d < 0.75 ? FIRE[5] : d < 0.9 ? FIRE[4] : FIRE[3];
          });
          p.glow(0, -8, (24 + 20 * b) * S, FIRE[5], 0.7 * (1 - u * 3));
        }
        if (u < 0.45) groundLight(p, (10 + 34 * ease.outCubic(clamp(u * 2.2))) * S, FIRE[5], 1 - u / 0.45);
        if (o.crit && u < 0.25) { const k = 1 - u / 0.25; sparkle(p, 0, -10, (20 * k + 6) * S, WHITE, FIRE[6], k); }   /* the blast's light pushed out over the ground */
        ps.draw(p, 'front');
      },
    };
  },
};

/* ---- the moon (Lunar Druid's Moonfall, drawn as it falls; the shadow is the zone's): a pale cratered disc, glowing,
   motes trailing up behind it ---- */
export function moonDisc(p, x, y, r, t) {   /* Dec 12: a big moon (r up to ~50), lit from the upper left, round craters */
  if (r < 20) p.glow(x, y, r * 2.4, MOONLIGHT[4], 0.45);
  else p.glowRing(x, y, r * 1.25, r * 0.45, MOONLIGHT[4], 0.35);   /* a big moon: a halo round it (light over its face would wash the craters out) */
  p.shade(x - r - 1, y - r - 1, x + r + 1, y + r + 1, (px, py) => {
    const dx = px - x, dy = py - y, d = Math.hypot(dx, dy) / r;
    if (d > 1) return;
    const lit = (-dx - dy) / (r * 1.4) + (1 - d) * 0.2;
    let c = lit > 0.45 ? WHITE : lit > 0.1 ? MOONLIGHT[6] : lit > -0.25 ? MOONLIGHT[5] : lit > -0.55 ? MOONLIGHT[4] : MOONLIGHT[3];
    for (const [cx, cy, cr] of CRATERS) {   /* a crater: its floor a shade darker, its lower right rim lit, its upper left in shadow */
      const qx = dx / r - cx, qy = dy / r - cy, q = Math.hypot(qx, qy) / cr;
      if (q > 1.15) continue;
      if (q > 0.85) { c = qx + qy > 0 ? (lit > -0.3 ? WHITE : MOONLIGHT[5]) : MOONLIGHT[4]; break; }
      c = lit > 0.1 ? MOONLIGHT[5] : lit > -0.3 ? MOONLIGHT[4] : MOONLIGHT[3]; break;
    }
    return d > 0.95 ? (lit > -0.1 ? MOONLIGHT[6] : MOONLIGHT[3]) : c;
  });
}
const CRATERS = [[-0.3, -0.25, 0.2], [0.3, 0.1, 0.24], [-0.05, 0.45, 0.14], [0.45, -0.4, 0.12], [-0.55, 0.2, 0.1], [0.1, -0.6, 0.09], [0.6, 0.45, 0.1]];   /* x, y, r as a share of the moon's radius */
/* ---- The Lunar Druid's moon, falling (Dec 12: "it should be a moon falling"): a big moon (aim.scale: r = 11 x scale)
   with a comet tail of moonlight streaming behind it (away from where it goes, aim.vx/vy), stars and motes shed off its
   edge that hang in the air behind it, the light round it brightening as it comes down (aim.k: 1 high up .. 0 landing).
   Arcs: it falls on a curve (render.js); timing: slow high up, fast as it lands. ---- */
export const MOON = {
  meta: { name: 'Moon', size: [300, 300], origin: [150, 150], duration: 2, loop: true, fps: 30, options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [WHITE, MOONLIGHT[5], MOONLIGHT[4]] });
    let t = 0, acc = 0;
    const sc = () => (o.aim && o.aim.scale) || 1;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        const m = o.aim || {}, vx = m.vx || 0, vy = m.vy || 0;
        for (const q of ps.list) { q.x -= vx * dt; q.y -= vy * dt; }   /* what it leaves hangs in the air */
        const r = 11 * sc();
        for (acc += dt * (40 + 4 * r); acc >= 1; acc--) {
          const a = R.range(0, TAU), d = r * R.range(0.7, 1.05);
          ps.spawn(R.chance(0.55) ? P.MOTE : P.STAR, Math.cos(a) * d, Math.sin(a) * d, R.range(-8, 8), R.range(-12, 6), R.range(0.3, 0.7), R.pick([WHITE, MOONLIGHT[6], MOONLIGHT[5], MOONLIGHT[4]]), R.chance(0.35) ? 1.6 : 0.9);
        }
      },
      draw(p) {
        const m = o.aim || {}, r = 11 * sc(), sp = Math.hypot(m.vx || 0, m.vy || 0);
        if (sp > 1) {   /* the comet tail: soft light and a few bright streaks, away from where it goes */
          const ux = -(m.vx || 0) / sp, uy = -(m.vy || 0) / sp, L = r * 3.2;
          p.glowLine(ux * r, uy * r, ux * L, uy * L, r * 0.9, MOONLIGHT[4], 0.35);
          p.glowLine(ux * r, uy * r, ux * L * 0.7, uy * L * 0.7, r * 0.45, MOONLIGHT[6], 0.3);
          for (let i = -3; i <= 3; i++) {
            const ox = -uy * i * r * 0.25, oy = ux * i * r * 0.25, l = L * (0.55 + 0.4 * Math.cos(i * 0.9 + t * 9));
            for (let s = 0; s < l; s += 1) p.dot(ox + ux * (r * 0.6 + s), oy + uy * (r * 0.6 + s), s < l * 0.3 ? WHITE : MOONLIGHT[5], 0.8 * (1 - s / l));
          }
        }
        ps.draw(p, 'front');
        moonDisc(p, 0, 0, r, t);
      },
    };
  },
};

/* ---- The Infernal's meteor, falling (Dec 12: "why is the meteor so small?"): as big as the moon (aim.scale: r = 11 x
   scale), a boiling ball of hellfire pointing where it goes, a long tail of flame and smoke behind it, embers shed off it
   that hang in the air. Squash & stretch: the ball stretches along its fall; timing: slow high up, fast as it lands. ---- */
const CRACKS = [[[-0.7, -0.2], [-0.3, -0.1], [-0.1, 0.3], [0.2, 0.4]], [[-0.3, -0.1], [0, -0.5], [0.4, -0.6]], [[0.1, 0.05], [0.5, 0.1], [0.7, 0.35]], [[-0.1, 0.3], [-0.4, 0.6]]];   /* lines across the rock, as a share of its radius */
const HELL8_DARK = [HELL[0], HELL[1], HELL[2], HELL[3], HELL[4], HELL[4], HELL[5], HELL[6]];   /* the flame round the rock: red outside, orange inside */
export const INFERNAL_METEOR = {
  meta: { name: 'Infernal meteor', size: [300, 300], origin: [150, 150], duration: 2, loop: true, fps: 30, options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [WHITE, HELL[6], HELL[5], HELL[4]] });
    let t = 0, acc = 0;
    const sc = () => (o.aim && o.aim.scale) || 1;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        const m = o.aim || {}, vx = m.vx || 0, vy = m.vy || 0, sp = Math.hypot(vx, vy) || 1;
        for (const q of ps.list) { q.x -= vx * dt; q.y -= vy * dt; }   /* what it leaves hangs in the air */
        const r = 11 * sc(), ux = -vx / sp, uy = -vy / sp;
        for (acc += dt * (50 + 5 * r); acc >= 1; acc--) {
          const a = R.range(0, TAU), d = r * R.range(0.5, 1);
          const k = R.next();
          if (k < 0.55) ps.spawn(P.FIRE, Math.cos(a) * d + ux * r * 0.5, Math.sin(a) * d + uy * r * 0.5, ux * 30 + R.range(-10, 10), uy * 30 + R.range(-20, 0), R.range(0.25, 0.45), 0, R.range(2.4, 4), 0, R.chance(0.35) ? PF.SMOKES : 0);
          else if (k < 0.8) ps.spawn(P.EMBER, Math.cos(a) * d, Math.sin(a) * d, R.range(-30, 30), R.range(-40, 0), R.range(0.4, 0.8), R.pick([WHITE, HELL[6], HELL[5]]), R.range(0.9, 1.5));
          else ps.spawn(P.SMOKE, Math.cos(a) * d + ux * r, Math.sin(a) * d + uy * r, ux * 20, uy * 20 - 10, R.range(0.5, 0.9), HELL[1], R.range(3, 5), 0, PF.BIG);
        }
      },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p) {
        const m = o.aim || {}, r = 11 * sc(), sp = Math.hypot(m.vx || 0, m.vy || 0), a = sp > 1 ? Math.atan2(m.vy, m.vx) : Math.PI / 2;
        if (sp > 1) { const ux = -m.vx / sp, uy = -m.vy / sp; p.glowLine(ux * r, uy * r, ux * r * 4, uy * r * 4, r, HELL[4], 0.35); }
        ps.draw(p, 'front');
        p.glowRing(0, 0, r * 1.3, r * 0.5, HELL[4], 0.4);
        flameBall(p, 0, 0, a, r, t, HELL8_DARK, 1.3);   /* the fire wrapped round it, a long flickering tail */
        const rr = r * 0.72, ca = Math.cos(a), sa = Math.sin(a);   /* the rock: dark, lit hot on the side it falls toward */
        p.shade(-rr - 1, -rr - 1, rr + 1, rr + 1, (x, y) => {
          const d = Math.hypot(x, y) / (rr * (1 + 0.08 * noise(Math.atan2(y, x) * 2.5, 7)));
          if (d > 1) return;
          const hot = (x * ca + y * sa) / rr;
          if (d > 0.86) return hot > 0.3 ? HELL[6] : hot > -0.3 ? HELL[4] : HELL[3];
          return hot > 0.6 ? HELL[5] : hot > 0.2 ? HELL[4] : hot > -0.3 ? HELL[3] : HELL[2];
        });
        const spin = t * 1.5;   /* glowing cracks across it, turning slowly as it tumbles */
        for (const c of CRACKS) for (let k = 1; k < c.length; k++) {
          const [ax, ay] = c[k - 1], [bx, by] = c[k], cs = Math.cos(spin), sn = Math.sin(spin);
          const x0 = (ax * cs - ay * sn) * rr, y0 = (ax * sn + ay * cs) * rr, x1 = (bx * cs - by * sn) * rr, y1 = (bx * sn + by * cs) * rr;
          p.line(x0, y0, x1, y1, ((x0 + x1) * ca + (y0 + y1) * sa) / 2 > 0 ? WHITE : HELL[6]);
        }
      },
    };
  },
};

/* ---- Moonburst: where the moon lands: a pale flash, rings racing out on the ground (dashed as they end), rock and frost
   thrown out on arcs, motes drifting up ---- */
export const MOONBURST = {
  meta: { name: 'Moonburst', size: [320, 200], origin: [160, 120], duration: 0.7, loop: false, fps: 30, options: { r: 140, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), RR = o.r || 140;
    const ps = new Particles({ rng: R, sparks: [WHITE, MOONLIGHT[5], MOONLIGHT[4]] });
    for (let i = 0; i < 14; i++) { const a = R.range(Math.PI * 1.05, Math.PI * 1.95), v = R.range(80, 190); ps.spawn(R.chance(0.5) ? P.GRIT : P.SPARK, R.range(-6, 6), -2, Math.cos(a) * v, Math.sin(a) * v, R.range(0.3, 0.55), R.pick([MOONLIGHT[3], MOONLIGHT[5], WHITE]), R.chance(0.4) ? 2 : 1); }
    for (let i = 0; i < 12; i++) ps.spawn(P.MOTE, R.range(-RR, RR) * 0.6, R.range(-10, 6), R.range(-8, 8), R.range(-40, -15), R.range(0.35, 0.6), R.pick([WHITE, MOONLIGHT[5], ICE[5]]), 1, R.range(0, 0.15));
    pushOut(ps, R, 18, RR * 0.9, [MOONLIGHT[4], MOONLIGHT[5], ICE[5]], P.MOTE, [0.35, 0.55], [1, 1.5]);   /* frost light racing out over the ground */
    for (let i = 0; i < 6; i++) ps.spawn(P.FLAKE, R.range(-RR, RR) * 0.5, R.range(-30, 0), R.range(-10, 10), R.range(-20, 10), R.range(0.35, 0.6), ICE[6], 1, 0.05);
    return {
      update(dt) { ps.update(dt); },
      draw(p, tt) {
        const u = tt / 0.7;
        if (tt < 0.08) { p.glow(0, -10, 40, WHITE, 0.9); p.ellipse(0, -2, 22 + 120 * tt, 9 + 40 * tt, WHITE); }   /* the flash, squashed on the ground */
        const g1 = ease.outCubic(clamp(u * 1.6)), g2 = ease.outCubic(clamp((u - 0.12) * 1.8));
        p.glow(0, -6, 30 + 40 * g1, MOONLIGHT[4], 0.5 * (1 - u));
        groundLight(p, 10 + RR * 0.8 * g1, MOONLIGHT[5], 1 - u);   /* pale light pushed out over the ground */
        if (u > 0.12) groundLight(p, 8 + RR * 0.5 * g2, WHITE, 0.6 - u);
        ps.draw(p, 'front');
      },
    };
  },
};

/* ---- Bramble spikes: thorny spikes shoot up out of the ground in a wave from the middle out, then sink back; dirt and
   leaves thrown up ---- */
export const SPIKES = {
  meta: { name: 'Bramble spikes', size: [160, 120], origin: [80, 80], duration: 0.6, loop: false, fps: 30, options: { r: 52, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), RR = o.r || 52;
    const spikes = [];
    for (let ring = 0; ring < 3; ring++) {   /* rings from the middle out: each comes up a moment after the last */
      const n = ring === 0 ? 3 : ring === 1 ? 6 : 9, rr = RR * (ring === 0 ? 0.12 : ring === 1 ? 0.5 : 0.88);
      for (let i = 0; i < n; i++) { const a = (i / n) * TAU + R.range(-0.3, 0.3); spikes.push({ x: Math.cos(a) * rr, y: Math.sin(a) * rr * OVAL, at: ring * 0.05 + R.range(0, 0.03), h: R.range(14, 24) * (ring === 2 ? 0.8 : 1), lean: Math.cos(a) * R.range(0.15, 0.35) }); }
    }
    spikes.sort((a, b) => a.y - b.y);   /* the far ones first */
    const ps = new Particles({ rng: R, sparks: [EARTH[3], THORN[3]] });
    for (const s of spikes) for (let i = 0; i < 2; i++) ps.spawn(P.GRIT, s.x, s.y, R.range(-30, 30), R.range(-90, -40), R.range(0.3, 0.45), R.pick([EARTH[2], EARTH[3], THORN[2]]), 1, s.at);
    return {
      update(dt) { ps.update(dt); },
      draw(p, tt) {
        for (const s of spikes) {
          const k = tt - s.at;
          if (k < 0) continue;
          const up = k < 0.07 ? ease.outBack(k / 0.07) : k < 0.26 ? 1 : 1 - ease.inQuad(clamp((k - 0.26) / 0.14));   /* shoots up past its height, settles, sinks back */
          if (up <= 0.02) continue;
          const h = s.h * up, w = 3.2 * (k < 0.05 ? 0.7 : 1);   /* thin as it shoots (stretch), full once up */
          softOval(p, s.x, s.y, 5, 2, EARTH[0], 0.35);   /* the hole it comes out of */
          for (let y = 0; y <= h; y += 0.6) {
            const v = y / h, half = w * (1 - v) + 0.3, cx = s.x + s.lean * y;
            for (let x = -half; x <= half; x += 0.6) p.px(cx + x, s.y - y, x < -half * 0.3 ? THORN[1] : x > half * 0.4 ? THORN[3] : v > 0.75 ? THORN[4] : THORN[2]);
            if (v > 0.3 && v < 0.8 && Math.floor(y) % 5 === 0) p.px(cx + half + 1, s.y - y, THORN[4]);   /* a thorn on its side */
          }
          if (k < 0.06) p.glow(s.x, s.y - h, 6, THORN[4], 0.4);
        }
        ps.draw(p, 'front');
      },
    };
  },
};

/* ---- Judgement: a glint of light high up (anticipation), then a great sword of light drops point-first (fast, stretched),
   slams into the ground: a flash, a ring and rays; it stays lodged, shining, and fades ---- */
const BLADE = 64, HILT = 22;
function sword(p, x, y, stretch, k) {   /* y: the point; the sword stands up from it */
  const L = BLADE * stretch;
  for (let i = 0; i <= L; i += 0.6) { const v = i / L, half = v < 0.12 ? 3.2 * (v / 0.12) + 0.4 : 3.6 - v * 0.6; for (let d = -half; d <= half; d += 0.6) p.dot(x + d, y - i, Math.abs(d) < 0.9 ? WHITE : d < 0 ? GOLD[6] : GOLD[5], k); }   /* the blade: a white edge, pale gold sides */
  const gy = y - L;
  for (let d = -11; d <= 11; d += 0.6) for (let e = 0; e < 3; e += 0.6) p.dot(x + d, gy - e, Math.abs(d) > 9 ? GOLD[4] : GOLD[5], k);   /* the crossguard */
  for (let i = 3; i < HILT; i += 0.6) for (let d = -1.5; d <= 1.5; d += 0.6) p.dot(x + d, gy - i, i > HILT - 4 ? GOLD[6] : GOLD[3], k);   /* the grip and pommel */
  p.glowLine(x, y, x, gy - HILT, 10, GOLD[5], 0.45 * k);
}
export const JUDGEMENT = {
  meta: { name: 'Judgement', size: [160, 264], origin: [80, 240], duration: 0.6, loop: false, fps: 30, options: { r: 52, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), RR = o.r || 52, GLINT = 0.08, DROP = 0.16, TOP = 120;
    const ps = new Particles({ rng: R, sparks: [WHITE, GOLD[6], GOLD[5]] });
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        if (!hit && t >= DROP) {
          hit = true;
          for (let i = 0; i < 14; i++) { const a = R.range(Math.PI * 1.05, Math.PI * 1.95), v = R.range(80, 170); ps.spawn(P.SPARK, R.range(-4, 4), -2, Math.cos(a) * v, Math.sin(a) * v, R.range(0.2, 0.4), R.pick([WHITE, GOLD[6], GOLD[5]]), 1); }
          for (let i = 0; i < 8; i++) ps.spawn(P.GRIT, R.range(-8, 8), 0, R.range(-60, 60), R.range(-110, -50), R.range(0.3, 0.45), R.pick([EARTH[2], EARTH[3]]), 1);
          pushOut(ps, R, 10, RR, [GOLD[5], GOLD[6], WHITE], P.MOTE, [0.25, 0.4], [1, 1.5]);
        }
      },
      draw(p, tt) {
        if (tt < GLINT) { sparkle(p, 0, -TOP - BLADE, 2 + tt / GLINT * 4, GOLD[5], WHITE, 0.6); return; }   /* a glint up high */
        if (tt < DROP) {   /* it drops, accelerating, stretched long */
          const u = ease.inQuad((tt - GLINT) / (DROP - GLINT)), y = -TOP * (1 - u);
          sword(p, 0, y, 1 + 0.25 * u, 1);
          for (let i = 1; i <= 3; i++) p.glowLine(0, y - BLADE - 10 * i, 0, y - BLADE - 10 * i - 12, 3, GOLD[5], 0.25 / i);   /* a streak above it */
          return;
        }
        const u = (tt - DROP) / (0.6 - DROP), sq = u < 0.08 ? 0.88 : 1;   /* lodged: squashed a moment as it slams */
        sword(p, 0, 6, sq, u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4);
        if (u < 0.12) { p.glow(0, -4, 36, WHITE, 0.9); flare(p, 0, -2, 26 * (1 - u * 4), 0.5, ['#7a3a14', '#fac04b', '#fee19b', '#ffffff']); }   /* the flash */
        groundLight(p, 8 + RR * ease.outCubic(clamp(u * 2)), GOLD[6], 1 - u);   /* light pushed out over the ground */
        p.glow(0, -20, 30, GOLD[5], 0.45 * (1 - u));
        ps.draw(p, 'front');
      },
    };
  },
};

/* ---- the slam where the Crusader's spear lands: a flash, a wave of dust and gold light shoved out (the enemies are pushed back) ---- */
export const SLAM = {
  meta: { name: 'Spear slam', size: [320, 200], origin: [160, 110], duration: 0.5, loop: false, fps: 30, options: { r: 80, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), RR = o.r || 80;
    const ps = new Particles({ rng: R, sparks: [WHITE, GOLD[6], GOLD[5]] });
    pushOut(ps, R, 22, RR, [EARTH[3], EARTH[2]]);   /* a wave of dust shoved out over the ground */
    pushOut(ps, R, 10, RR * 0.8, [GOLD[5], GOLD[6]], P.MOTE, [0.25, 0.4], [1, 1.5]);
    for (let i = 0; i < 8; i++) { const a = R.range(Math.PI * 1.1, Math.PI * 1.9), v = R.range(70, 140); ps.spawn(P.SPARK, 0, -2, Math.cos(a) * v, Math.sin(a) * v, R.range(0.15, 0.3), R.pick([WHITE, GOLD[6]]), 1); }
    return {
      update(dt) { ps.update(dt); },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p, tt) {
        const u = tt / 0.5, g = ease.outCubic(clamp(u * 1.5));
        if (tt < 0.06) { p.glow(0, -4, 26, WHITE, 0.85); p.ellipse(0, -1, 14, 5, WHITE); }
        groundLight(p, 8 + RR * 0.7 * g, GOLD[6], 1 - u);   /* light pushed out over the ground */
        p.glow(0, -4, 20 + 30 * g, GOLD[5], 0.4 * (1 - u));
        ps.draw(p, 'front');
      },
    };
  },
};

/* The frame for something spreading on the ground out to r (effect px) and rising up to `up`: the hero or spot at its origin. */
export function groundBox(r, up = 60) { const R = Math.ceil(r + 20); return [2 * R, Math.ceil(R * OVAL + up + 10), R, Math.ceil(up)]; }
