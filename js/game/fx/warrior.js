/* The Warrior's effects (Dec 13 notes: "For Warrior, lets use as example/reference Sword slash for the basic attack and Quake
   for the ultimate"; then "they are missing their key points"). The pixelfx library's own Sword slash (fx/melee/sword-slash.js)
   and Quake (fx/nature/quake.js), kept as they are made and only sized up: the library's stand-in character is about 24 px
   tall and ours are 125, so the shapes grow (k) and their detail (rift, slabs, stones, dust) doubles (d), all still drawn at
   the board's one pixel size. Their crescent, echo, trail, glint and spark recipe and their ground (grit thrown up that
   bounces and settles, stones that tumble, dust rolling out) are adapted, like the library's, from Sprite Fusion's
   open-source slash and explosion (https://www.spritefusion.com/pixel-art-vfx), MIT License, Copyright (c) 2026 Hugo Duprez.

   What makes them what they are (kept):
   - SWORD_SLASH: the crescent STANDS UP in the picture on a tilted oval, from behind and over his head down to the floor in
     front of him (his own art is an overhead slash), big next to him; it whips round in two pictures (timing), thickest just
     behind its edge and a hair at its tail (stretch), white on its rim and cooling to deep blue as it trails off; a thinner
     echo follows a beat behind and a dotted trace of the blade's path lingers (follow-through); the tip glints as the edge
     arrives and warm sparks spray off it, bouncing on the floor, against the cold blade. His attack's wind-up is the
     anticipation: it plays when the blade lands. Mirrored to face the enemy (the effect's flip).
     Options: k (its size: 1 is the library's), tint (null: the library's own white to blue; else a ramp in that colour: a
     form's colour, gold on a critical hit).
   - GROUND_QUAKE: ONE rift tears out along the floor through him to both edges of his reach, thick and molten in the middle,
     lit on its lip, glowing deep inside; the ground jolts three times, each weaker, and everything shakes with it (timing,
     follow-through); slabs of floor along it heave up, twist and drop back askew (arcs, squash on landing); pebbles hop and
     bounce, big dust puffs burst out of the split all along it; it breathes grit and embers, holds glowing, cools, closes
     and leaves a dark scar. Anticipation: his blade comes down first (game.js waits for it).
     Options: r (the reach, effect px: half the rift's length), d (detail size), part ('back': the rift, under the figures;
     'front': what heaves and flies, over them; 'all'). */
import { Particles, Bits, Lights, P, PF, B, Rng, fit, hex, mix, sparkle, clamp, smooth, ease, rand, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { stoneShape, drawRock } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { meta as swordMeta } from '../../vendor/pixelfx/fx/melee/sword-slash.js';
import { meta as quakeMeta } from '../../vendor/pixelfx/fx/nature/quake.js';

/* ---------------- the swing (the library's Sword slash) ---------------- */
const BLADE = swordMeta.options.palette, SPARKS = swordMeta.options.sparks;
const DARK = hex('#10121c');
/* seven steps, dark to white, in one colour (a form's, or gold for a critical hit) */
export function bladeRamp(tint) {
  const c = hex(tint);
  return [mix(DARK, c, 0.3), mix(DARK, c, 0.55), mix(DARK, c, 0.8), c, mix(c, WHITE, 0.45), mix(c, WHITE, 0.75), WHITE];
}
/* a point on the slash's tilted oval */
function onArc(s, r, a) {
  const lx = Math.cos(a) * r, ly = Math.sin(a) * r * s.sy, c = Math.cos(s.rot), n = Math.sin(s.rot);
  return [s.cx + lx * c - ly * n, s.cy + lx * n + ly * c];
}
/* the smear: thickest just behind the leading edge, tapering to a hair at the tail, white on the outer rim, cooling down the
   ramp with age and towards the tail; the tail dissolves through the dither */
function crescent(p, s, ta, L, W, age) {
  if (Math.abs(L) < 0.02 || W < 0.3) return;
  const R = s.ramp, n = R.length, dir = Math.sign(L), span = Math.abs(L), c = Math.cos(s.rot), sn = Math.sin(s.rot), Bx = s.R + 2, By = s.R * Math.max(Math.abs(sn), s.sy) + 3;
  p.shade(s.cx - Bx, s.cy - By, s.cx + Bx, s.cy + By, (x, y, out) => {
    const dx = x - s.cx, dy = y - s.cy, lx = dx * c + dy * sn, ly = (-dx * sn + dy * c) / s.sy, r = Math.hypot(lx, ly);
    if (r > s.R + 0.5 || r < s.R - W - 1) return;
    let u = (dir * (Math.atan2(ly, lx) - ta)) % TAU;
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
    const [x, y] = onArc(s, s.R - W * 0.4, ta + dir * u);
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
function tipOf(s) {
  const [x, y] = onArc(s, s.R - s.W * 0.3, s.a1), [x2, y2] = onArc(s, s.R - s.W * 0.3, s.a1 + Math.sign(s.a1 - s.a0) * 0.05);
  const l = Math.hypot(x2 - x, y2 - y) || 1;
  return { x, y, dx: (x2 - x) / l, dy: (y2 - y) / l };
}
export const SLASH_SIZE = 2.4;   /* the library's slash grown to our heroes (125 px tall against its 24) */
export const SWORD_SLASH = {
  meta: { name: 'Sword slash', size: [360, 180], origin: [110, 160], duration: 0.75, loop: false, fps: 30, options: { k: SLASH_SIZE, tint: null, seed: 2 } },
  create(o) {
    const k = o.k || SLASH_SIZE, C = o.tint ? bladeRamp(o.tint) : fit(BLADE, 7), Rg = new Rng(o.seed);
    const ps = new Particles({ rng: Rg, ground: () => 0, sparks: o.tint ? [WHITE, C[5], C[4], C[3]] : SPARKS });
    const R0 = 42 * k, a0 = -2.55, a1 = 0.95;
    /* the main smear, and a thinner echo just inside it a beat behind (the library's, k times as big) */
    const A = { cx: 6 * k, cy: -26 * k, R: R0, sy: 0.6, rot: -0.38, a0, a1, W: 12 * k * 0.85, t0: 0, sweep: 0.06, hold: 0.06, trail: 0.24, ramp: C };
    const E = { ...A, R: R0 * (33 / 42), W: R0 * (4.5 / 42) * 0.85, a0: a0 + (a1 - a0) * 0.1, a1: a1 - (a1 - a0) * (0.15 / 3.5), t0: 0.017, hold: 0.03, trail: 0.2, ramp: C.slice(0, 6) };
    const tip = tipOf(A), sp = Math.sqrt(k);
    let t = 0, landed = false;
    return {
      update(dt) {
        t += dt;
        if (!landed && t >= A.sweep) {
          landed = true;
          /* sparks off the edge where it stops (they bounce on the floor), and bright shavings flung off the arc */
          for (let i = 0; i < 16; i++) {
            const a = Math.atan2(tip.dy, tip.dx) + Rg.range(-0.5, 0.5), v = Rg.range(150, 400) * sp;
            ps.spawn(P.SPARK, tip.x, tip.y, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.12, 0.35));
          }
          for (let i = 0; i < 24; i++) {
            const a = a0 + (a1 - a0) * Rg.range(0.3, 1), [x, y] = onArc(A, A.R, a);
            const ox = x - A.cx, oy = y - A.cy, l = Math.hypot(ox, oy) || 1, v = Rg.range(30, 100) * sp;
            ps.spawn(P.MOTE, x, y, (ox / l) * v, (oy / l) * v - 10, Rg.range(0.25, 0.55), C[4 + Rg.int(0, 1)], 0.6);
          }
        }
        ps.update(dt);
      },
      draw(p) {
        drawSlash(p, E, t);
        drawSlash(p, A, t);
        /* the tip glints as the edge arrives */
        const g = t - A.sweep * 0.6;
        if (g > 0 && g < 0.22) sparkle(p, tip.x, tip.y, 9 * k * 0.8 * ease.outBack(Math.min(1, g / 0.05)) * (1 - g / 0.22), C[5], C[3], 0.6);
        /* light rides the head of the swing */
        if (t < 0.3) {
          const [x, y] = onArc(A, A.R - 4 * k, A.a0 + (A.a1 - A.a0) * ease.outExpo(clamp(t / A.sweep)));
          p.glow(x, y, 40 * k * 0.75, C[3], 0.5 * (1 - t / 0.3));
        }
        ps.draw(p);
      },
    };
  },
};
/* The frame for one slash at size k, facing right (face 1) or left (-1): [w, h, ox, oy], the feet at the origin. */
export function swordBox(face = 1, k = SLASH_SIZE) {
  const left = Math.ceil(46 * k), right = Math.ceil(110 * k), up = Math.ceil(66 * k), down = Math.ceil(6 * k);
  return [left + right, up + down, face < 0 ? right : left, up];
}

/* ---------------- the Ground slam (the library's Quake) ---------------- */
export const JOLTS = [0.06, 0.5, 0.92];   /* the ground jolts (s from when his blade lands): the game shakes with them */
const CLOSE = 2.2, D = 3.1;
const STONE = quakeMeta.options.palette, GLOW = quakeMeta.options.glow;
/* the library's stone is a dark purple-grey made for its dark backdrop; on the board's grass and dirt it reads black, so it
   leans halfway to the board's earth */
const EARTH = ['#1a1208', '#3a2a16', '#5a4428', '#7a5c38', '#9a7a50', '#b09068', '#c8ac84', '#e0cca8'].map(hex);
export const quakeBox = (r, d = 2) => { const w = Math.ceil(r + 30 * d); return [2 * w, Math.ceil(110 * d), w, Math.ceil(90 * d)]; };
export const GROUND_QUAKE = {
  meta: { name: 'Ground quake', size: [480, 220], origin: [240, 180], duration: D, loop: false, fps: 30, options: { r: 192, d: 2, part: 'all', seed: 12 } },
  create(o) {
    const part = o.part || 'all', back = part !== 'front', front = part !== 'back';
    const d = o.d || 2, REACH = o.r || 192, L1 = REACH / 118, up = Math.sqrt(d);   /* L1: how much longer than the library's; up: how much higher things fly */
    const S = fit(STONE, 8).map((c, i) => mix(c, EARTH[i], 0.45)), G = fit(GLOW, 5), R = new Rng(o.seed), floor = () => 0;
    const DUST = mix(S[6], hex('#8c8494'), 0.4), DUST2 = mix(S[5], hex('#6c6474'), 0.35);
    const ps = new Particles({ rng: R, ground: floor, sparks: [G[4], G[3], G[2], G[1]] });
    const bits = new Bits({ ground: floor }), lights = new Lights();
    /* the rift: a jagged line out both ways, its depth into the floor at each step */
    const rift = [];
    for (let x = -REACH; x <= REACH; x += R.range(2.5, 5) * d * 0.8) rift.push([x, R.int(0, 2) * d]);
    const slabs = [];
    for (let x = -REACH + 8 * d; x < REACH - 6 * d; x += R.range(12, 17) * d) slabs.push({ x: x + R.range(-2, 2) * d, y: 0, vy: 0, a: 0, va: 0, rest: true, s: R.range(4.5, 6) * d, side: R.sign(), pts: [[-1, -0.38], [1, -0.42], [1.02, 0.4], [-0.98, 0.38]] });
    let t = 0, j = 0;
    const open = () => ease.outCubic(clamp((t - JOLTS[0]) / 0.45)) * REACH * (0.55 + 0.45 * smooth(JOLTS[1], JOLTS[1] + 0.3, t));
    const gap = x => (1 - smooth(CLOSE, CLOSE + 0.5, t)) * (1 + 2.6 * (1 - Math.abs(x) / REACH)) * (0.6 + 0.4 * smooth(JOLTS[1], JOLTS[2] + 0.2, t)) * d;
    const heat = () => smooth(0, 0.3, t) * (1 - smooth(1.4, CLOSE + 0.3, t)) * (0.8 + 0.2 * Math.sin(t * 17));
    const shake = () => d * JOLTS.reduce((s, tj, i) => (t > tj ? s + Math.exp(-(t - tj) * 9) * Math.sin((t - tj) * 80) * (1.6 - i * 0.3) : s), 0);
    const left = () => Math.max(0.05, D - 0.1 - t);
    return {
      update(dt) {
        t += dt;
        if (!front) return;
        const f = Math.min(1, dt * 120);
        while (j < JOLTS.length && t >= JOLTS[j]) {
          const k = 1 - j * 0.2, L = open() + 10 * d;
          j++;
          lights.add(0, -2 * d, 60 * d, G[2], 0.7 * k, 0.5);
          lights.add(0, -2 * d, 26 * d, WHITE, 0.4 * k, 0.07);
          /* the floor heaves: slabs along the split jump and twist, pebbles and stones hop, dust bursts out */
          for (const s of slabs) {
            const q = Math.abs(s.x) / REACH;
            if (Math.abs(s.x) > L || R.chance(0.25 + q * 0.3)) continue;
            s.rest = false; s.vy = -R.range(70, 170) * k * (1 - q * 0.5) * up; s.va = s.side * R.range(3, 8);
          }
          for (let i = 0; i < 70 * k * L1; i++) {
            const x = R.range(-L, L), a = -Math.PI / 2 + R.range(-0.6, 0.6), v = R.range(40, 200) * k * up;
            ps.spawn(P.GRIT, x, -1, Math.cos(a) * v, Math.sin(a) * v, R.range(0.6, 1.2), R.pick([S[7], S[6], S[5], S[4]]), R.chance(0.35) ? 3 : 2);
          }
          for (let i = 0; i < 8 * k * L1; i++) {
            const x = R.range(-L, L) * 0.8, a = -Math.PI / 2 + R.range(-0.9, 0.9), v = R.range(100, 230) * k * up;
            bits.add({ kind: B.CHUNK, x, y: -2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, g: 1, drag: 0.5, bounce: 0.3, life: Math.min(R.range(1.1, 1.6), left()), a: R.range(0, TAU), va: R.range(-14, 14), s: R.range(1.6, 3.2) * d, pts: stoneShape(R) });
          }
          for (let i = 0; i < 14 * k * L1; i++) {
            const x = R.range(-L, L) * 0.9;
            ps.spawn(P.SMOKE, x, -R.range(1, 4) * d, R.range(-40, 40) * up, -R.range(15, 55) * k * up, R.range(1, 1.7), R.chance(0.5) ? DUST : DUST2, R.range(4, 7) * k * d, R.range(0, 0.15), PF.BIG);
          }
          for (let i = 0; i < 10 * k * L1; i++) {
            const x = R.range(-L, L) * 0.7, a = -Math.PI / 2 + R.range(-1, 1), v = R.range(120, 300) * up;
            ps.spawn(P.SPARK, x, -1, Math.cos(a) * v, Math.sin(a) * v, R.range(0.12, 0.3));
          }
        }
        /* between jolts the split keeps breathing grit and wisps of dust, embers float up out of it */
        if (t > JOLTS[0] && t < CLOSE && R.chance(Math.min(1, 0.3 * L1) * f)) {
          const x = R.range(-1, 1) * open();
          ps.spawn(P.GRIT, x, -1, R.range(-20, 20), -R.range(20, 70) * up, R.range(0.5, 0.8), R.pick([S[6], S[5]]), 2);
          if (R.chance(0.3)) ps.spawn(P.EMBER, x, -1, R.range(-10, 10), -R.range(20, 45) * up, Math.min(R.range(0.6, 1.2), left()), G[3], d);
          if (R.chance(0.25)) ps.spawn(P.DUST, x, -1, R.range(-15, 15), -R.range(4, 14), R.range(0.5, 0.8), DUST2, R.range(2, 3.5) * d);
        }
        for (const s of slabs) {
          if (s.rest) continue;
          s.vy += 950 * up * dt; s.y += s.vy * dt; s.a += s.va * dt;
          if (s.y >= 0 && s.vy > 0) {
            s.y = 0; s.a = clamp(s.a, -0.45, 0.45);
            if (s.vy > 160 * up) { s.vy *= -0.25; s.va *= -0.4; }
            else { s.rest = true; for (let i = 0; i < 3; i++) ps.spawn(P.DUST, s.x + R.range(-5, 5) * d, -0.5, R.sign() * R.range(10, 40) * up, -R.range(2, 12), R.range(0.4, 0.7), DUST2, R.range(1.5, 3) * d); }
          }
        }
        bits.update(dt);
        for (const b of bits.list)
          if (b.rest && !b.dusted) { b.dusted = true; ps.spawn(P.DUST, b.x, -0.5, R.sign() * R.range(8, 30), -R.range(2, 10), Math.min(R.range(0.3, 0.6), left()), DUST2, R.range(1.3, 2.4) * d); }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (!back || t >= D - 0.02) return;
        /* the rift: lit along its upper lip, dark inside with a deep glow, opening out from the middle */
        const L = open(), hk = heat(), jx = shake(), fade = 1 - smooth(CLOSE + 0.3, CLOSE + 0.7, t);
        if (t > JOLTS[0])
          for (let i = 1; i < rift.length; i++) {
            const [x0, d0] = rift[i - 1], [x1, d1] = rift[i];
            if (Math.abs(x0) > L) continue;
            for (let x = Math.ceil(x0); x < x1; x++) {
              const u = (x - x0) / (x1 - x0), dd = Math.round(d0 + (d1 - d0) * u), w = gap(x), X = x + jx;
              if (w < 0.4 * d) { p.dot(X, dd, S[1], fade); continue; }
              p.dot(X, dd - 1, S[6], fade);
              const deep = rand(Math.floor(x / (3 * d)), 41) + (w / d - 1.5) * 0.35, hot = hk * clamp(deep - 0.35, 0, 1) * 1.6;
              for (let y = 0; y < w; y++) p.dot(X, dd + y, y > w / 2 - d && hot > 0.25 ? (hot > 0.9 && rand(x, Math.floor(t * 12)) < 0.6 ? G[3] : G[2]) : y > w / 2 - d && hot > 0.08 ? G[1] : S[0], fade);
              p.dot(X, dd + Math.ceil(w), S[2], fade);
            }
            if (i % 3 === 0 && hk > 0) p.glow(x1 + jx, d1 + d, 9 * d, G[2], 0.55 * hk * (1 - Math.abs(x1) / (REACH * 1.2)));   /* stronger than the library's: the board is brighter than its dark backdrop */
          }
        if (front) ps.draw(p, 'back');
      },
      draw(p) {
        if (!front || t >= D - 0.02) return;
        if (!back) ps.draw(p, 'back');
        /* slabs of floor heaved up out of it, tilted, sinking back as it closes */
        const jx = shake(), sink = smooth(CLOSE, CLOSE + 0.6, t);
        for (const s of slabs) if (!(s.rest && s.a === 0 && s.y === 0) && sink < 1) drawRock(p, s.x + jx, s.y - 1.5 * d + sink * 4 * d, s.s, s.a, s.pts, S, 1 - sink);
        for (const b of bits.list) drawRock(p, b.x, b.y, b.s, b.a, b.pts, S, Math.min(1, b.life / 0.4));
        ps.draw(p, 'front');
        lights.draw(p);
      },
    };
  },
};
