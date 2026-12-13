/* The Warrior's effects (Dec 13 notes: "For Warrior, lets use as example/reference Sword slash for the basic attack and Quake
   for the ultimate"): the pixelfx library's own Sword slash (fx/melee/sword-slash.js) and Quake (fx/nature/quake.js), made to
   lie on the board round him. Their crescent, echo, trail, glint and spark recipe and their ground (grit thrown up that
   bounces and settles, stones that tumble, dust rolling out) are adapted, like the library's, from Sprite Fusion's
   open-source slash and explosion (https://www.spritefusion.com/pixel-art-vfx), MIT License, Copyright (c) 2026 Hugo Duprez.

   - SWORD_SLASH (his swing; also his Berserker and Sentinel, in their colour): the crescent whips round his arc in two
     pictures (timing: fast; arcs: on the swing's own curve), thick just behind its head and a hair at its tail (stretch),
     white on its rim and cooling down to deep blue as it trails off; a thinner echo follows a beat behind and a dotted trace
     of the blade's path lingers (follow-through); the tip glints as the edge arrives, sparks fly off it and bright
     shavings off the arc. His attack's wind-up is the anticipation: it plays when the blade lands.
     Options: a (the swing's direction), h (half its arc), r (reach, effect px), tint (null: the library's own white to
     blue; else a ramp in that colour: a form's colour, gold on a critical hit).
   - GROUND_QUAKE (his Ground slam): the ground jolts three times, each weaker (timing, follow-through); rifts tear out from
     him to the edge of his reach (the reach is seen), lit on their lip and glowing deep inside; slabs of floor heave up,
     tumble and drop back askew (squash on landing, arcs in the air); pebbles hop and bounce, dust bursts out of the
     splits and puffs up where each rift ends; then the rifts close and the slabs sink back. Anticipation: his blade comes
     down first (game.js waits for it). Options: r (reach, effect px), part ('back': the rifts, under the figures;
     'front': what heaves and flies, over them; 'all'). The board has no squash (TILT 1), so the reach is a circle. */
import { Particles, Lights, P, PF, Rng, fit, hex, mix, sparkle, clamp, smooth, ease, rand, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { stoneShape, drawRock } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { meta as swordMeta } from '../../vendor/pixelfx/fx/melee/sword-slash.js';
import { meta as quakeMeta } from '../../vendor/pixelfx/fx/nature/quake.js';

/* ---------------- the swing ---------------- */
const BLADE = swordMeta.options.palette, SPARKS = swordMeta.options.sparks;
const DARK = hex('#10121c');
/* seven steps, dark to white, in one colour (a form's, or gold for a critical hit) */
export function bladeRamp(tint) {
  const c = hex(tint);
  return [mix(DARK, c, 0.3), mix(DARK, c, 0.55), mix(DARK, c, 0.8), c, mix(c, WHITE, 0.45), mix(c, WHITE, 0.75), WHITE];
}
/* a point on the slash's arc (round the hero: no tilt on the board) */
const onArc = (s, r, a) => [Math.cos(a) * r, Math.sin(a) * r];
/* the box round an arc from a0 spanning L, between radii r0 and r1 */
function arcBox(a0, L, r0, r1) {
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i <= 12; i++) for (const r of [r0, r1]) { const a = a0 + L * i / 12, x = Math.cos(a) * r, y = Math.sin(a) * r; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }
  return [Math.floor(x0) - 1, Math.floor(y0) - 1, Math.ceil(x1) + 1, Math.ceil(y1) + 1];
}
/* the smear: thickest just behind the leading edge, tapering to a hair at the tail, white on the outer rim, cooling down
   the ramp with age and towards the tail; the tail dissolves through the dither (the library's crescent) */
function crescent(p, s, ta, L, W, age) {
  if (Math.abs(L) < 0.02 || W < 0.3) return;
  const R = s.ramp, n = R.length, span = Math.abs(L), [bx0, by0, bx1, by1] = arcBox(ta, L, s.R + 1, s.R - W - 1);
  p.shade(bx0, by0, bx1, by1, (x, y, out) => {
    const r = Math.hypot(x, y);
    if (r > s.R + 0.5 || r < s.R - W - 1) return;
    let u = (Math.atan2(y, x) - ta) % TAU;
    if (u < 0) u += TAU;
    if (u > span) return;
    const v = u / span, w = W * Math.pow(Math.sin(Math.PI * Math.pow(v, 2.2)), 0.6);
    if (w < 0.35) return;
    const q = (s.R - r) / w;
    if (q < 0 || q > 1) return;
    const ci = q < 0.22 && age < 0.5 ? 0 : Math.round(q * (n - 1) * 0.75 + age * 2.4 - v * 0.8 + 0.4);
    out.c = R[n - 1 - clamp(ci, 0, n - 1)];
    out.a = Math.min(1, v / 0.4);
  });
  for (let u = 0; u <= span; u += 0.3) {
    const [x, y] = onArc(s, s.R - W * 0.4, ta + u);
    p.glow(x, y, 5 + W, R[n - 3], 0.22 * (1 - age) * (u / span));
  }
}
function drawSlash(p, s, t) {
  const u = t - s.t0;
  if (u < 0) return;
  const span = s.a1 - s.a0, head = ease.outExpo(clamp(u / s.sweep)), tail = smooth(s.sweep + s.hold, s.sweep + s.hold + s.trail, u);
  const age = clamp(u / (s.sweep + s.hold + s.trail));
  if (tail < 1) crescent(p, s, s.a0 + span * tail, span * (head - tail), s.W * (1 - tail * 0.55), age);
  /* a dotted trace of the blade's path lingers where the smear has already gone */
  const th = 0.7 * (1 - clamp((u - s.sweep - s.hold) / (s.trail + 0.2)));
  if (tail > 0.02 && th > 0)
    for (let k = 0; k <= tail; k += 0.6 / (Math.abs(span) * s.R)) {
      const [x, y] = onArc(s, s.R - 0.5, s.a0 + span * k);
      p.dot(x, y, s.ramp[1], th * (0.4 + 0.6 * k));
    }
}
export const SWING = { sweep: 0.06, hold: 0.05, trail: 0.22 };
export const SWORD_SLASH = {
  meta: { name: 'Sword slash', size: [200, 200], origin: [100, 100], duration: 0.6, loop: false, fps: 30, options: { a: 0, h: 1, r: 60, tint: null, seed: 2 } },
  create(o) {
    const C = o.tint ? bladeRamp(o.tint) : fit(BLADE, 7), Rg = new Rng(o.seed), ps = new Particles({ rng: Rg, sparks: o.tint ? [WHITE, C[5], C[4], C[3]] : SPARKS });
    const H = Math.min(o.h || 1, 1.25) * 0.92, R0 = (o.r || 60) * 0.92, a0 = (o.a || 0) - H, a1 = (o.a || 0) + H, sc = clamp(R0 / 42, 0.8, 2);
    /* the main smear, and a thinner echo just inside it a beat behind */
    const A = { R: R0, a0, a1, W: clamp(R0 * 0.27, 5, 18), t0: 0, ...SWING, ramp: C };
    const E = { ...A, R: R0 * (33 / 42), W: A.W * 0.38, a0: a0 + (a1 - a0) * 0.1, a1: a1 - (a1 - a0) * 0.043, t0: 0.017, hold: 0.03, trail: 0.2, ramp: C.slice(0, 6) };
    const tr = R0 - A.W * 0.3, tip = { x: Math.cos(a1) * tr, y: Math.sin(a1) * tr, dx: -Math.sin(a1), dy: Math.cos(a1) };   /* the tip, and the way the blade was going */
    let t = 0, landed = false;
    return {
      update(dt) {
        t += dt;
        if (!landed && t >= A.sweep) {
          landed = true;
          /* sparks off the edge where it stops, and bright shavings flung off the arc */
          for (let i = 0; i < 10; i++) {
            const a = Math.atan2(tip.dy, tip.dx) + Rg.range(-0.5, 0.5), sp = Rg.range(110, 260) * sc;
            ps.spawn(P.SPARK, tip.x, tip.y, Math.cos(a) * sp, Math.sin(a) * sp, Rg.range(0.12, 0.3));
          }
          for (let i = 0; i < 16; i++) {
            const a = a0 + (a1 - a0) * Rg.range(0.3, 1), [x, y] = onArc(A, A.R, a), sp = Rg.range(30, 100) * sc;
            ps.spawn(P.MOTE, x, y, Math.cos(a) * sp, Math.sin(a) * sp - 10, Rg.range(0.25, 0.5), C[4 + Rg.int(0, 1)], 0.6);
          }
        }
        ps.update(dt);
      },
      draw(p) {
        drawSlash(p, E, t);
        drawSlash(p, A, t);
        /* the tip glints as the edge arrives */
        const g = t - A.sweep * 0.6;
        if (g > 0 && g < 0.22) sparkle(p, tip.x, tip.y, 9 * sc * ease.outBack(Math.min(1, g / 0.05)) * (1 - g / 0.22), C[5], C[3], 0.6);
        /* light rides the head of the swing */
        if (t < 0.3) {
          const a = a0 + (a1 - a0) * ease.outExpo(clamp(t / A.sweep));
          p.glow(Math.cos(a) * (R0 - 4), Math.sin(a) * (R0 - 4), 40 * sc, C[3], 0.5 * (1 - t / 0.3));
        }
        ps.draw(p);
      },
    };
  },
};
/* The frame for one slash, with the hero at the origin: the arc and room for the sparks off its tip. */
export function swordBox(a, h, r) {
  const H = Math.min(h, 1.25) * 0.92, R = r * 0.92 + 30, [x0, y0, x1, y1] = arcBox(a - H, 2 * H, R, 0);
  return [x1 - x0, y1 - y0, -x0, -y0];
}

/* ---------------- the Ground slam ---------------- */
export const JOLTS = [0.03, 0.3, 0.55];   /* the ground jolts (s from when his blade lands): the game shakes with them */
const CLOSE = 1.2, D = 1.85;
const STONE = quakeMeta.options.palette, GLOW = quakeMeta.options.glow;
/* the library's stone is a dark purple-grey (its own backdrop); on the board it reads black, so it leans to the board's earth */
const EARTH = ['#1a1208', '#3a2a16', '#5a4428', '#7a5c38', '#9a7a50', '#b09068', '#c8ac84', '#e0cca8'].map(hex);
export const GROUND_QUAKE = {
  meta: { name: 'Ground quake', size: [440, 480], origin: [220, 260], duration: D, loop: false, fps: 30, options: { r: 160, part: 'all', seed: 12 } },
  create(o) {
    const part = o.part || 'all', back = part !== 'front', front = part !== 'back';
    const S = fit(STONE, 8).map((c, i) => mix(c, EARTH[i], 0.6)), G = fit(GLOW, 5), R = new Rng(o.seed), r = o.r || 160, K = clamp(r / 140, 0.7, 1.4);
    const DUST = mix(S[6], hex('#8c8494'), 0.4), DUST2 = mix(S[5], hex('#6c6474'), 0.35);
    /* the rifts: jagged lines out from him to the edge of the reach, each step with its way (for the lip) and depth */
    const rifts = Array.from({ length: 6 }, (_, i) => {
      const a = (i + R.range(-0.3, 0.3)) * TAU / 6, L = r * R.range(0.86, 1), pts = [];
      let x = Math.cos(a) * 4, y = Math.sin(a) * 4, d = 4, cur = a;
      while (d < L) { const s = R.range(2.5, 5); cur += R.range(-0.35, 0.35) + (a - cur) * 0.5; x += Math.cos(cur) * s; y += Math.sin(cur) * s; d += s; pts.push({ x, y, d, ang: cur, dep: R.int(0, 2) }); }
      return { L, pts, puffed: false };
    });
    /* slabs of floor along them, either side of the split */
    const slabs = [];
    for (const f of rifts) for (let i = 3; i < f.pts.length; i += R.int(7, 10)) {   /* a few, not a wall of them */
      const q = f.pts[i], side = R.sign(), off = R.range(3, 6);
      slabs.push({ x: q.x - Math.sin(q.ang) * off * side, y: q.y + Math.cos(q.ang) * off * side, d: q.d, base: q.ang, h: 0, vh: 0, a: 0, va: 0, rest: true, s: R.range(4, 5.5) * K, side, pts: [[-1, -0.38], [1, -0.42], [1.02, 0.4], [-0.98, 0.38]] });
    }
    const ps = new Particles({ rng: R, sparks: [G[4], G[3], G[2], G[1]] }), lights = new Lights(), pebbles = [];
    let t = 0, j = 0;
    const open = () => ease.outCubic(clamp((t - JOLTS[0]) / 0.25)) * r * (0.6 + 0.4 * smooth(JOLTS[1], JOLTS[1] + 0.2, t));
    const gap = d => (1 - smooth(CLOSE, CLOSE + 0.4, t)) * (1 + 2.6 * (1 - d / r)) * K * (0.6 + 0.4 * smooth(JOLTS[1], JOLTS[2] + 0.15, t));
    const heat = () => smooth(0, 0.15, t) * (1 - smooth(0.8, CLOSE + 0.2, t)) * (0.8 + 0.2 * Math.sin(t * 17));
    const shake = () => JOLTS.reduce((s, tj, i) => (t > tj ? s + Math.exp(-(t - tj) * 9) * Math.sin((t - tj) * 80) * (1.6 - i * 0.3) : s), 0);
    /* a point somewhere on the open part of a rift */
    const onRift = L => { const f = R.pick(rifts), n = f.pts.filter(q => q.d <= L).length; return n ? f.pts[R.int(0, n - 1)] : { x: 0, y: 0, d: 0 }; };
    return {
      update(dt) {
        t += dt;
        if (!front) return;
        const fr = Math.min(1, dt * 120);
        while (j < JOLTS.length && t >= JOLTS[j]) {
          const k = 1 - j * 0.2, L = open() + 10;
          j++;
          lights.add(0, -2, 70 * K, G[2], 0.55 * k, 0.5);
          lights.add(0, -2, 30 * K, WHITE, 0.45 * k, 0.07);
          /* the floor heaves: slabs along the splits jump and twist, pebbles hop, dust and grit burst out */
          for (const s of slabs) {
            const dd = s.d / r;
            if (s.d > L || R.chance(0.25 + dd * 0.3)) continue;
            s.rest = false; s.vh = R.range(70, 170) * k * (1 - dd * 0.5); s.va = s.side * R.range(3, 8);
          }
          for (let i = 0; i < 60 * k * K; i++) {
            const q = onRift(L), a = -Math.PI / 2 + R.range(-0.6, 0.6), sp = R.range(40, 170) * k;
            ps.spawn(P.GRIT, q.x, q.y - 1, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.3, 0.55), R.pick([S[7], S[6], S[5], S[4]]), R.chance(0.35) ? 2 : 1);
          }
          for (let i = 0; i < 9 * k * K; i++) {
            const q = onRift(L * 0.85), a = R.range(0, TAU), sp = R.range(10, 45);
            pebbles.push({ x: q.x, y: q.y, h: 2, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, vh: R.range(100, 220) * k, a: R.range(0, TAU), va: R.range(-14, 14), s: R.range(1.6, 3) * K, pts: stoneShape(R), life: Math.min(R.range(1, 1.4), D - 0.1 - t), rest: false });
          }
          for (let i = 0; i < 14 * k * K; i++) {
            const q = onRift(L * 0.9);
            ps.spawn(P.SMOKE, q.x, q.y - R.range(1, 4), R.range(-30, 30), -R.range(15, 50) * k, R.range(0.8, 1.3), R.chance(0.5) ? DUST : DUST2, R.range(4, 7) * k * K, R.range(0, 0.1), PF.BIG);
          }
          for (let i = 0; i < 10 * k; i++) {
            const q = onRift(L * 0.7), a = -Math.PI / 2 + R.range(-1, 1), sp = R.range(120, 280);
            ps.spawn(P.SPARK, q.x, q.y - 1, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.12, 0.28));
          }
        }
        /* dust puffs up where each rift reaches its end: the edge of his reach */
        const Lo = open();
        for (const f of rifts) if (!f.puffed && Lo >= f.L - 2) {
          f.puffed = true;
          const q = f.pts[f.pts.length - 1];
          for (let i = 0; i < 5; i++) ps.spawn(P.SMOKE, q.x + R.range(-3, 3), q.y - R.range(1, 3), R.range(-25, 25), -R.range(10, 35), R.range(0.7, 1.1), R.chance(0.5) ? DUST : DUST2, R.range(3, 5) * K, 0, PF.BIG);
          for (let i = 0; i < 5; i++) ps.spawn(P.GRIT, q.x, q.y - 1, R.range(-40, 40), -R.range(40, 110), R.range(0.3, 0.5), R.pick([S[6], S[5]]), 1);
        }
        /* between the jolts the splits keep breathing grit and wisps of dust, embers float up out of them */
        if (t > JOLTS[0] && t < CLOSE && R.chance(0.5 * fr)) {
          const q = onRift(Lo);
          ps.spawn(P.GRIT, q.x, q.y - 1, R.range(-20, 20), -R.range(20, 70), R.range(0.35, 0.6), R.pick([S[6], S[5]]), 1);
          if (R.chance(0.35)) ps.spawn(P.EMBER, q.x, q.y - 1, R.range(-10, 10), -R.range(20, 45), Math.min(R.range(0.5, 1), D - 0.1 - t), G[3], 1);
          if (R.chance(0.25)) ps.spawn(P.DUST, q.x, q.y - 1, R.range(-15, 15), -R.range(4, 14), R.range(0.5, 0.8), DUST2, R.range(2, 3.5));
        }
        for (const s of slabs) {
          if (s.rest) continue;
          s.vh -= 950 * dt; s.h += s.vh * dt; s.a += s.va * dt;
          if (s.h <= 0 && s.vh < 0) {
            s.h = 0; s.a = clamp(s.a, -0.45, 0.45);
            if (s.vh < -160) { s.vh *= -0.25; s.va *= -0.4; }
            else { s.rest = true; for (let i = 0; i < 3; i++) ps.spawn(P.DUST, s.x + R.range(-5, 5), s.y - 0.5, R.sign() * R.range(10, 40), -R.range(2, 12), R.range(0.4, 0.7), DUST2, R.range(1.5, 3)); }
          }
        }
        for (const b of pebbles) {
          b.life -= dt; if (b.rest) continue;
          b.x += b.vx * dt; b.y += b.vy * dt; b.vh -= 700 * dt; b.h += b.vh * dt; b.a += b.va * dt;
          if (b.h <= 0) {
            b.h = 0;
            if (b.vh < -80) { b.vh = -b.vh * 0.3; b.vx *= 0.5; b.vy *= 0.5; b.va *= 0.6; }
            else { b.rest = true; b.vx = b.vy = b.va = 0; ps.spawn(P.DUST, b.x, b.y - 0.5, R.sign() * R.range(8, 30), -R.range(2, 10), Math.min(R.range(0.3, 0.6), Math.max(0.05, D - 0.1 - t)), DUST2, R.range(1.3, 2.4)); }
          }
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (!back || t >= D - 0.02) return;
        /* the rifts: lit on the lip facing the light, dark inside with a deep glow, opening out from him */
        const L = open(), hk = heat(), jx = shake(), fade = 1 - smooth(CLOSE + 0.3, CLOSE + 0.6, t);
        if (t <= JOLTS[0]) return;
        for (const f of rifts) {
          let prev = { x: Math.cos(f.pts[0].ang) * 4, y: Math.sin(f.pts[0].ang) * 4, d: 4, dep: 0 };
          for (let i = 0; i < f.pts.length; i++) {
            const q = f.pts[i];
            if (q.d > L) break;
            const nx = -Math.sin(q.ang), ny = Math.cos(q.ang), lip = ny < 0 ? 1 : -1;   /* the side facing up the screen catches the light */
            const len = Math.hypot(q.x - prev.x, q.y - prev.y);
            for (let s = 0; s < len; s += 0.7) {
              const u = s / len, x = prev.x + (q.x - prev.x) * u + jx, y = prev.y + (q.y - prev.y) * u, dd = prev.d + (q.d - prev.d) * u, w = gap(dd);
              if (w < 0.6) { p.dot(x, y, S[1], fade); continue; }
              const deep = rand(Math.floor(dd / 3), 41 + i) + (w - 1.5) * 0.35, hot = hk * clamp(deep - 0.35, 0, 1) * 1.6;
              for (let c = -w / 2; c <= w / 2; c += 0.7) {
                const mid = Math.abs(c) < w * 0.25;
                const col = mid && hot > 0.25 ? (hot > 0.9 && rand(Math.floor(dd), Math.floor(t * 12)) < 0.6 ? G[3] : G[2]) : mid && hot > 0.08 ? G[1] : S[0];
                p.dot(x + nx * c, y + ny * c, col, fade);
              }
              p.dot(x + nx * lip * (w / 2 + 1), y + ny * lip * (w / 2 + 1), S[6], fade);   /* its lit lip */
              p.dot(x - nx * lip * (w / 2 + 1), y - ny * lip * (w / 2 + 1), S[2], fade);   /* its dark edge */
            }
            if (i % 3 === 0 && hk > 0) p.glow(q.x + jx, q.y, 9 * K, G[2], 0.35 * hk * (1 - q.d / (r * 1.2)));
            prev = q;
          }
        }
        if (front) ps.draw(p, 'back');
      },
      draw(p) {
        if (!front || t >= D - 0.02) return;
        if (!back) ps.draw(p, 'back');
        /* slabs of floor heaved up out of the splits, tilted, sinking back as they close */
        const jx = shake(), sink = smooth(CLOSE, CLOSE + 0.5, t);
        if (sink < 1) for (const s of slabs) {
          if (s.rest && s.a === 0) continue;
          if (s.h > 1) p.dot(s.x + jx, s.y, S[0], 0.45);   /* its shadow */
          drawRock(p, s.x + jx, s.y - s.h - 1.5 + sink * 4, s.s, s.base + s.a, s.pts, S, 1 - sink);
        }
        for (const b of pebbles) if (b.life > 0) drawRock(p, b.x, b.y - b.h - b.s, b.s, b.a, b.pts, S, Math.min(1, b.life / 0.4));
        ps.draw(p, 'front');
        lights.draw(p);
      },
    };
  },
};
