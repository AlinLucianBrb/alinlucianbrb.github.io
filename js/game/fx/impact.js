/* Weight and reach (Dec 13 notes: the Lunar Druid's and the Infernalist's ultimates "don't have weight on impact and also
   its not clear how big their range is"; then "the ground effects dont look that good": redone with the pixelfx library's
   own ground parts (fx/impacts/_lib.js, as its Ground slam): cracks that glow and cool with embers caught in them, faceted
   rocks that tumble and bounce, big rolling smoke for dust, Blazes for fire on the ground. No flat
   discs of light.
   - IMPACT_MARK: while the moon or the meteor falls: its shadow grows and darkens, and dust lifts off the ground all round
     the edge of its reach, more as it comes (anticipation; the reach is seen before it lands).
   - CRATER: where it lands: a flat flash and a hit star on the ground, light flooding out; a dent with cracks running out to
     the edge of the reach, white-hot (frost-white for the moon) and cooling, embers flickering in them; rocks thrown out,
     tumbling and bouncing; a dust column rising and a bank of dust rolling out that stops at the edge, torn into clumps as
     it thins. The game adds a freeze-frame, a shake and the enemies thrown back (game.js).
   - HELL_GROUND: the Hellfire's burning ground, drawn each frame while it burns (drawShot): it splashes out when the
     fireball lands; scorch blotches over its reach; library Blazes burning all over it; glowing cracks with embers; it
     flares with each tick of damage and dies down into smoke and embers.
   - MOON_HIT: the Lunar Druid's beam landing on an enemy, on every hit.
   Sizes in effect px (2 to a world px); r: the reach. The board has no squash (TILT 1), so a reach is a circle. */
import { Particles, Lights, Blazes, P, PF, Rng, hex, mix, clamp, ease, smooth, rand, sparkle, flare, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { stone, star, drawCracks, rock, rockShape, SOOT } from '../../vendor/pixelfx/fx/impacts/_lib.js';
import { MOONLIGHT } from './moments.js';
import { HELL } from './elements.js';
import { ICE } from './shots.js';

const LOOKS = {
  moon: { stone: '#5a6488', hot: [ICE[6], ICE[5], MOONLIGHT[4], MOONLIGHT[3]], warm: 0.5, glow: MOONLIGHT[4], flash: [MOONLIGHT[4], ICE[6], WHITE, WHITE], dust: hex('#8f9ab8'), pull: [WHITE, MOONLIGHT[5], ICE[5]] },
  fire: { stone: '#5a4434', hot: [HELL[6], HELL[5], HELL[4], HELL[3]], warm: 0.85, glow: HELL[4], flash: [HELL[4], HELL[6], WHITE, WHITE], dust: hex('#7a6a5c'), pull: [HELL[6], HELL[5], HELL[4]] },
};
/* [w, h, ox, oy] of a frame that holds a reach of r effect px and up px above it */
export const areaBox = (r, up = 80) => { const R = Math.ceil(r + 26); return [2 * R, 2 * R + up, R, R + up]; };

/* Cracks across the ground from near the middle out to about len, in every direction (the library's cracks run down a
   floor seen from the side; on the board they run out flat): { pts: [[x, y, d]], len, t0, kids } for its drawCracks. */
function groundCracks(R, n, len, from = 3) {
  const walk = (x, y, a, L, d0 = 0, jit = 0.5) => {
    const pts = [[x, y, d0]]; let d = 0, cur = a;
    while (d < L - 0.01) { const s = Math.min(L - d, R.range(2.5, 5)); cur += R.range(-jit, jit) + (a - cur) * 0.45; x += Math.cos(cur) * s; y += Math.sin(cur) * s; d += s; pts.push([x, y, d0 + d]); }
    return pts;
  };
  return Array.from({ length: n }, (_, i) => {
    const a = (i + R.range(-0.35, 0.35)) * TAU / n, L = len * R.range(0.55, 1), pts = walk(Math.cos(a) * from, Math.sin(a) * from, a, L);
    const kids = [];
    for (let j = 2; j < pts.length - 1; j++) if (R.chance(0.22)) { const [x, y, d] = pts[j]; kids.push(walk(x, y, a + R.sign() * R.range(0.5, 1), R.range(4, 12), d, 0.7)); }
    return { pts, len: L, t0: R.range(0, 0.05), kids };
  });
}
/* scorched ground: dark blotches, solid in the middle, broken up toward the edge (dithered, never a clean disc) */
function scorch(p, r, k, seed, c = SOOT) {
  if (k <= 0.01) return;
  for (let y = -r; y <= r; y += 1) for (let x = -r; x <= r; x += 1) {
    const d = Math.hypot(x, y) / r; if (d >= 1) continue;
    const n = rand(Math.floor(x / 5), Math.floor(y / 5), seed) * 0.6 + rand(Math.floor(x / 2), Math.floor(y / 2), seed + 1) * 0.4;
    if (n < d * d * 1.2 - 0.1) continue;   /* whole blotches, more of them toward the middle */
    p.blend(x, y, c, k * (0.75 - 0.3 * d));
  }
}

/* ---- while it falls: its shadow grows, dust lifts off all round the edge of its reach ---- */
export const IMPACT_MARK = {
  meta: { name: 'Impact mark', size: [360, 400], origin: [180, 220], duration: 0.6, loop: false, fps: 30, options: { r: 120, kind: 'moon', fall: 0.6, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), r = o.r || 120, L = LOOKS[o.kind] || LOOKS.moon, fall = o.fall || 0.6, st = stone(L.stone);
    const ps = new Particles({ rng: R });
    let t = 0, acc = 0, pull = 0;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        const k = clamp(t / fall);
        if (t < fall - 0.1) for (acc += dt * (40 + 140 * k * k); acc > 1; acc--) {   /* dust lifting off at the edge of the reach, more as it comes */
          const a = R.range(0, TAU), d = r * R.range(0.86, 0.97);
          if (R.chance(0.55)) ps.spawn(P.SMOKE, Math.cos(a) * d, Math.sin(a) * d, -Math.cos(a) * R.range(4, 14), -R.range(6, 16), R.range(0.35, 0.5), R.chance(0.3) ? st.lip : L.dust, R.range(2, 3.5) * (0.6 + k), 0, PF.BIG);
          else ps.spawn(P.DUST, Math.cos(a) * d, Math.sin(a) * d, -Math.cos(a) * R.range(10, 30), -R.range(10, 30), R.range(0.25, 0.4), st.lip, R.range(1, 1.8));
        }
        if (t < fall - 0.28) for (pull += dt * (14 + 30 * k); pull > 1; pull--) {   /* motes or embers pulled in to the middle */
          const a = R.range(0, TAU), d = r * R.range(0.5, 0.85), life = R.range(0.2, 0.27);
          ps.spawn(o.kind === 'fire' ? P.EMBER : P.MOTE, Math.cos(a) * d, Math.sin(a) * d - 2, -Math.cos(a) * d / life * 0.8, -Math.sin(a) * d / life * 0.8, life, R.pick(L.pull), 1);
        }
      },
      drawBack(p) { if (t < fall) ps.draw(p, 'back'); },
      draw(p) {
        if (t >= fall) return;   /* it has landed: the crater takes over */
        const k = clamp(t / fall), e = k * k;
        p.disc(0, 0, r * (0.25 + 0.3 * e), SOOT, (d) => (1 - d * d) * (0.2 + 0.45 * e));   /* its shadow, growing and darkening */
        p.glow(0, -10, r * 0.7, L.glow, 0.12 + 0.25 * e);   /* lit from above as it comes */
        ps.draw(p, 'front');
      },
    };
  },
};

/* ---- where it lands ---- */
export const CRATER = {
  meta: { name: 'Crater', size: [360, 400], origin: [180, 220], duration: 2.2, loop: false, fps: 30, options: { r: 120, kind: 'moon', part: 'all', seed: 1 } },
  create(o) {
    const part = o.part || 'all', back = part !== 'front', front = part !== 'back';   /* back: on the ground, under the figures; front: what flies, over them */
    const R = new Rng(o.seed), r = o.r || 120, L = LOOKS[o.kind] || LOOKS.moon, fire = o.kind === 'fire', S = clamp(r / 120, 0.6, 1.4), D = 2.2;
    const st = stone(L.stone), dustLit = mix(L.dust, WHITE, 0.2);
    const ps = new Particles({ rng: R, sparks: [L.hot[0], L.hot[1], L.hot[2], L.hot[3]] }), lights = new Lights(), blazes = new Blazes(ps);
    const cracks = groundCracks(R, fire ? 12 : 9, r * (fire ? 0.95 : 0.8), r * 0.12);
    const embers = [];
    for (const c of cracks) for (const [x, y, d] of c.pts) if (d > 6 && R.chance(0.3)) embers.push({ x, y, life: R.range(0.8, 1.8), ph: R.range(0, TAU) });
    const burst = Array.from({ length: 8 }, (_, i) => ({ a: i * TAU / 8 + R.range(-0.15, 0.15), len: R.range(16, 26) * S * (i % 2 ? 0.6 : 1), w: R.range(1.5, 2) }));
    const heat = t => Math.pow(clamp(1 - t / 1.1), 1.3);
    const bank = t => r * 0.15 + r * 0.85 * ease.outCubic(clamp(t / 0.45));   /* the dust bank rolling out to the edge */
    /* rocks: x, y on the ground, h above it; tumbling, bouncing, settling */
    const rocks = Array.from({ length: Math.round(16 * S) }, (_, i) => {
      const a = R.range(0, TAU), go = r * R.range(0.3, 0.9), T = R.range(0.5, 0.75), s = i < 4 ? 3 : R.int(1, 2);
      return { x: Math.cos(a) * 4, y: Math.sin(a) * 4, h: 2, vx: Math.cos(a) * go / T, vy: Math.sin(a) * go / T, vh: 300 * T, a: R.range(0, TAU), va: R.range(-12, 12), s, pts: rockShape(R), life: R.range(1.6, 2.1), rest: false };
    });
    if (front) {
      lights.add(0, -8, r * 1.1, L.glow, 0.75, 0.7);
      lights.add(0, -4, r * 0.5, WHITE, 0.9, 0.14);
      for (let i = 0; i < Math.round(40 * S); i++) { const a = -Math.PI / 2 + R.range(-1.2, 1.2), v = R.range(160, 420); ps.spawn(P.SPARK, R.range(-4, 4), -2, Math.cos(a) * v, Math.sin(a) * v, R.range(0.25, 0.6), WHITE, 1, R.range(0, 0.04)); }
      for (let i = 0; i < 22; i++) {   /* the dust column: shoots up and spreads, lit on top */
        const core = i < 11, s = R.sign();
        ps.spawn(P.SMOKE, core ? R.range(-6, 6) : s * R.range(6, 16), -R.range(2, 10), core ? R.range(-12, 12) : s * R.range(14, 40), -R.range(50, 120) * (core ? 1 : R.range(0.3, 0.6)), R.range(1.4, 2), R.chance(0.35) ? dustLit : L.dust, (core ? R.range(5, 9) : R.range(4, 7)) * S, R.range(0.02, 0.2), PF.BIG);
      }
      for (let i = 0; i < 18; i++) ps.spawn(P.FLAKE, R.range(-30, 30) * S, -R.range(14, 70), R.range(-12, 12), R.range(-10, 4), R.range(1, 1.6), R.chance(0.5) ? st.lip : (fire ? HELL[5] : ICE[6]), R.range(0.5, 1.2), R.range(0.25, 0.5));
      if (fire) for (let i = 0; i < 7; i++) { const c = cracks[i]; const q = c.pts[c.pts.length - 1]; blazes.add(q[0], q[1], R.range(0.5, 0.8), R.range(0.7, 1.1)); }
    }
    let t = 0, acc = 0;
    return {
      update(dt) {
        t += dt;
        const u = clamp(t / 0.45);
        if (front && u < 1) for (acc += dt * 260 * (1 - u * 0.6); acc > 1; acc--) {   /* dust kicked up along the bank as it rolls out */
          const a = R.range(0, TAU), d = bank(t) - R.range(0, 8);
          ps.spawn(P.SMOKE, Math.cos(a) * d, Math.sin(a) * d - 1, Math.cos(a) * R.range(10, 40) * (1 - u), -R.range(4, 16), R.range(0.9, 1.5), R.chance(0.3) ? dustLit : L.dust, R.range(3, 6) * S * (1 - 0.3 * u), 0, PF.BIG);
          if (R.chance(0.3)) ps.spawn(P.GRIT, Math.cos(a) * d, Math.sin(a) * d - 1, Math.cos(a) * R.range(10, 40), -R.range(30, 90), R.range(0.3, 0.6), R.pick([st.light, st.body, st.lip]), 1);
        }
        for (const k of rocks) {
          k.life -= dt; if (k.rest) continue;
          k.x += k.vx * dt; k.y += k.vy * dt; k.vh -= 700 * dt; k.h += k.vh * dt; k.a += k.va * dt;
          if (k.h <= 0) {
            k.h = 0;
            if (k.vh < -90) { k.vh = -k.vh * 0.35; k.vx *= 0.5; k.vy *= 0.5; k.va *= 0.6; for (let i = 0; i < 3; i++) ps.spawn(P.DUST, k.x + R.range(-2, 2), k.y, R.sign() * R.range(8, 30), -R.range(2, 14), R.range(0.3, 0.6), L.dust, R.range(1.3, 2.4)); }
            else { k.rest = true; k.vx = k.vy = k.va = 0; }
          }
        }
        if (front) { ps.update(dt); lights.update(dt); blazes.update(dt); }
      },
      drawBack(p) {
        if (t >= D - 0.05) return;   /* over: nothing lingers past its time */
        const fade = 1 - smooth(D - 0.8, D - 0.1, t), H = heat(t);
        if (back) {
          scorch(p, r * 0.34, 0.9 * fade, 7);   /* the dent: scorched, broken up at its edge */
          for (let i = 0; i < 28; i++) { const a = i * TAU / 28, q = r * (0.2 + 0.03 * Math.sin(i * 2.3)); if (i % 4) p.dot(Math.cos(a) * q, Math.sin(a) * q - 1, Math.sin(a) < 0 ? st.lip : st.shade, fade); }   /* its lip, lit on the far side */
          drawCracks(p, cracks, c => c.len * ease.outCubic(clamp((t - c.t0) / 0.14)), d => L.warm * H * clamp(1.25 - d / (r * 0.9)), L.hot, SOOT, st.light, fade);   /* the moon's: frost, barely glowing (not lightning) */
          for (const e of embers) {
            const k = 1 - (t - 0.1) / e.life; if (t < 0.1 || k <= 0) continue;
            const f = 0.6 + 0.4 * Math.sin(t * 23 + e.ph);
            p.px(e.x, e.y, k * f > 0.55 ? L.hot[1] : k * f > 0.25 ? L.hot[2] : L.hot[3]); p.glow(e.x, e.y, 4, L.hot[2], 0.35 * k * f);
          }
          if (H > 0) p.glow(0, 0, r * 0.4, L.glow, 0.3 * H);
        }
        if (front) {
          ps.draw(p, 'back'); blazes.drawBack(p);
        }
      },
      draw(p) {
        if (!front || t >= D - 0.05) return;
        for (const k of rocks) {
          if (k.life <= 0) continue;
          if (k.h > 1) p.dot(k.x, k.y, SOOT, 0.45);
          rock(p, { x: k.x, y: k.y - k.h - k.s, a: k.a, s: k.s, pts: k.pts, life: k.life }, st);
        }
        ps.draw(p, 'front');
        if (t < 0.04) { p.ellipse(0, 0, 34 * S, 5 * S, d => (d > 0.8 ? L.flash[0] : d > 0.5 ? L.flash[1] : WHITE)); star(p, 0, -2, burst, 1, 1, L.flash); }   /* contact: flat on the ground, a star (squash) */
        else if (t < 0.09) star(p, 0, -2, burst, 1.3, 0.5, L.flash);
        if (t < 0.16) p.glowLine(-r * 0.7, 0, r * 0.7, 0, 10, L.hot[2], 0.5 * (1 - t / 0.16));   /* the ground flashes */
        if (t < 0.24) flare(p, 0, -8, 60 * S * (1 - t / 0.24), 1 - t / 0.24, [L.hot[3], L.hot[2], L.hot[1], WHITE]);
        lights.draw(p);
      },
    };
  },
};
export function together(a, b, bOpts = {}) {
  return {
    meta: { ...a.meta, duration: Math.max(a.meta.duration, b.meta.duration), options: { ...b.meta.options, ...a.meta.options, ...bOpts } },
    create(o) {
      const x = a.create(o), y = b.create({ ...o, ...bOpts });
      return {
        update(dt) { x.update(dt); y.update(dt); },
        drawBack(p, t) { if (x.drawBack) x.drawBack(p, t); if (y.drawBack) y.drawBack(p, t); },
        draw(p, t) { if (t <= a.meta.duration) x.draw(p, t); if (t <= b.meta.duration) y.draw(p, t); },
      };
    },
  };
}

/* ---- Hellfire's burning ground, while it burns (drawShot; aim: r (world px), left = seconds still burning, next) ---- */
export const HELL_GROUND = {
  meta: { name: 'Burning ground', size: [300, 320], origin: [150, 170], duration: 30, loop: false, fps: 0, options: { aim: null, r: 40, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), m = () => o.aim || {}, r = (m().r || o.r || 40) * 2, seed = R.int(1, 1000);
    const ps = new Particles({ rng: R, sparks: [HELL[6], HELL[5], HELL[4]] }), blazes = new Blazes(ps), lights = new Lights();
    const st = stone('#5a4434'), HOT = [HELL[6], HELL[5], HELL[4], HELL[3]];
    const cracks = groundCracks(R, 6, r * 0.8, 4);
    const embers = [];
    for (const c of cracks) for (const [x, y, d] of c.pts) if (d > 4 && R.chance(0.35)) embers.push({ x, y, ph: R.range(0, TAU) });
    /* fires all over it, more toward the middle, some right at the edge so its reach shows */
    const spots = Array.from({ length: 16 }, (_, i) => { const a = R.range(0, TAU), d = r * (i < 6 ? R.range(0.78, 0.95) : Math.sqrt(R.next()) * 0.7); return [Math.cos(a) * d, Math.sin(a) * d]; });
    let t = 0, lastNext = null, lit = false, surge = 0;
    return {
      update(dt) {
        t += dt;
        const a = m(), left = a.left ?? 2;
        if (!lit) {   /* it lands: a splash of fire thrown out over the ground, sparks, a flash */
          lit = true;
          for (let i = 0; i < 24; i++) { const g = R.range(0, TAU), v = r * R.range(1.6, 2.6); ps.spawn(P.FIRE, Math.cos(g) * 4, Math.sin(g) * 4 - 2, Math.cos(g) * v, Math.sin(g) * v - 12, R.range(0.22, 0.38), 0, R.range(2.4, 3.6), 0, R.chance(0.35) ? PF.SMOKES : 0); }
          for (let i = 0; i < 16; i++) { const g = -Math.PI / 2 + R.range(-1.2, 1.2), v = R.range(90, 220); ps.spawn(P.SPARK, 0, -3, Math.cos(g) * v, Math.sin(g) * v, R.range(0.25, 0.5), HELL[6], 1); }
          lights.add(0, -6, r * 1.2, HELL[5], 0.8, 0.4); lights.add(0, -4, r * 0.4, WHITE, 0.6, 0.1);
          spots.forEach(([x, y], i) => blazes.add(x, y, Math.max(0.3, left - 0.1 - (i % 4) * 0.08), i < 6 ? R.range(1, 1.3) : R.range(1.3, 1.8)));
        }
        if (a.next !== undefined && lastNext !== null && a.next > lastNext + 0.05) {   /* a tick of damage: the fire flares up */
          surge = 1; lights.add(0, -4, r * 0.9, HELL[4], 0.45, 0.3);
          for (let i = 0; i < 10; i++) { const [x, y] = R.pick(spots); ps.spawn(P.FIRE, x + R.range(-3, 3), y, R.range(-6, 6), R.range(-70, -45), R.range(0.22, 0.34), 0, R.range(2.6, 3.8), 0, PF.SMOKES | PF.BACK); }
        }
        lastNext = a.next ?? null; surge = Math.max(0, surge - dt * 4);
        if (left < 0.4 && R.chance(dt * 40)) { const [x, y] = R.pick(spots); ps.spawn(R.chance(0.5) ? P.EMBER : P.SMOKE, x, y - 2, R.range(-8, 8), R.range(-40, -20), R.range(0.5, 0.9), R.chance(0.5) ? HELL[5] : 0, R.range(1.5, 3), 0, PF.BIG); }   /* dying down: smoke and embers */
        ps.update(dt); blazes.update(dt); lights.update(dt);
      },
      drawBack(p) {
        const a = m(), left = a.left ?? 2, fade = clamp(left / 0.45) * clamp(t / 0.06), H = (0.55 + 0.25 * Math.sin(t * 9) + 0.45 * surge) * fade;
        scorch(p, r, 0.85 * fade, seed);   /* scorched earth over its reach, in blotches */
        drawCracks(p, cracks, c => c.len * ease.outCubic(clamp((t - c.t0) / 0.12)), d => H * clamp(1.1 - d / (r * 1.1)), HOT, SOOT, st.light, fade);
        for (const e of embers) { const f = 0.55 + 0.45 * Math.sin(t * 17 + e.ph); p.px(e.x, e.y, f * fade > 0.6 ? HELL[6] : HELL[5]); p.glow(e.x, e.y, 4, HELL[4], 0.3 * f * fade); }
        p.glow(0, -4, r * 0.85, HELL[4], (0.22 + 0.18 * surge) * fade);   /* the fire's light on the ground */
        ps.draw(p, 'back'); blazes.drawBack(p);
      },
      draw(p) { ps.draw(p, 'front'); lights.draw(p); },
    };
  },
};

/* ---- the Lunar Druid's moonlight on an enemy: rides on it, loops while the beam keeps hitting it, fades when it stops ----
   Drawn each frame (drawShot) at the enemy, aim.on: hit lately and alive. Each round: a sliver of moonlight drops onto it
   (anticipation), a silver star opens wide and closes (squash and stretch), dust falls off it (follow-through); a crescent
   circles it on an arc and a soft glow holds while it is lit. Off: no new round, the glow and crescent fade, the dust
   finishes falling. */
export const MOON_HIT = {
  meta: { name: 'Moonlight on an enemy', size: [72, 96], origin: [36, 60], duration: 3600, loop: false, fps: 30, options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), ps = new Particles({ rng: R, sparks: [WHITE, MOONLIGHT[5], ICE[5]] }), m = () => o.aim || { on: true };
    const DROP = 0.06, ROUND = 0.5;
    let t = 0, level = 0, c = -1, burst = false;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        const on = m().on !== false;
        level = on ? Math.min(1, level + dt / 0.1) : Math.max(0, level - dt / 0.35);
        if (c < 0 && on) { c = 0; burst = false; }   /* a new round */
        if (c >= 0) {
          c += dt;
          if (!burst && c >= DROP) {   /* the sliver lands: sparks and moon dust off it */
            burst = true;
            for (let i = 0; i < 7; i++) { const a = R.range(0, TAU), v = R.range(25, 60); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 15, R.range(0.15, 0.3), R.pick([WHITE, MOONLIGHT[5]]), 1); }
            for (let i = 0; i < 6; i++) ps.spawn(P.MOTE, R.range(-6, 6), R.range(-6, 2), R.range(-6, 6), R.range(8, 22), R.range(0.25, 0.4), R.pick([WHITE, MOONLIGHT[5], ICE[5]]), 1, R.range(0, 0.06));
          }
          if (c >= ROUND) c = on ? 0 : -1, burst = false;   /* still hit: round again; else this was the last */
        }
      },
      draw(p) {
        const k = level;
        if (k > 0.01) {
          p.glow(0, 0, 12 + 2 * Math.sin(t * 7), MOONLIGHT[4], 0.5 * k);   /* holds while it is lit */
          const a = t * 5;   /* a crescent circling it */
          p.fade = k; p.arc(0, 0, 9 + Math.sin(t * 3), 2, a, a + Math.PI * 0.8, MOONLIGHT[5], 1); p.fade = 1;
        }
        if (c >= 0 && c < DROP) { const u = c / DROP; p.glowLine(0, -40, 0, -40 + 40 * u, 2, MOONLIGHT[5], 0.6); p.line(0, -40 + 30 * u, 0, -40 + 40 * u, WHITE); }   /* the sliver drops */
        else if (c >= DROP) {
          const s = (c - DROP) / (ROUND - DROP);
          if (s < 0.55) sparkle(p, 0, 0, 3 + 7 * Math.sin((1 - s / 0.55) * Math.PI / 2), WHITE, MOONLIGHT[5]);   /* the star opens wide, then closes */
          p.glow(0, 0, 14 + 8 * s, MOONLIGHT[4], 0.6 * (1 - s));
        }
        ps.draw(p, 'front');
      },
    };
  },
};
