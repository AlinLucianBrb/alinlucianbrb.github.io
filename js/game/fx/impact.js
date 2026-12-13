/* Weight and reach (Dec 13 notes: the Lunar Druid's and the Infernalist's ultimates "don't have weight on impact and also
   its not clear how big their range is"; the Hellfire ground "still has the old effects"). In the pixelfx library's look:
   glow, real light, its particles and its Blazes.
   - IMPACT_MARK: while the moon or the meteor falls, the ground it will hit lights up over its whole reach, a little more
     each moment, and motes or embers are pulled in to the middle (anticipation; the reach is seen before it lands).
   - CRATER: where it lands: the flash squashed flat on the ground, then stretched up; light over the whole reach; a wall
     of dust rolling out that stops at the edge of the reach and billows there; rocks thrown out on arcs, bouncing; a crater
     with cracks running out to the edge, frost-lit (the moon) or glowing and cooling (the meteor). The game adds a
     freeze-frame, a shake and the enemies thrown back (game.js).
   - HELL_GROUND: the Hellfire's burning ground, drawn each frame while it burns (drawShot): it splashes out when the
     fireball lands, chars the earth over its whole reach, flames lick up all over it (Blazes), cracks of lava glow, it
     surges with each tick of damage and dies down into smoke and embers.
   - MOON_HIT: the Lunar Druid's beam landing on an enemy, on every hit: a sliver of moonlight drops on it, a silver star
     opens, moon dust drifts down.
   Sizes in effect px (2 to a world px); r: the reach. The board has no squash (TILT 1), so a reach is a circle. */
import { Particles, Lights, Blazes, P, PF, Rng, hex, mix, clamp, ease, noise, sparkle, flare, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { MOONLIGHT } from './moments.js';
import { HELL } from './elements.js';
import { ICE } from './shots.js';

const H = s => s.split(' ').map(hex);
const EARTH = H('#1c130b #2e2014 #4a3220 #6a5236 #9a8058 #c2aa80');
const CHAR = hex('#140c08'), FROST_DARK = hex('#121a2e');
const LOOKS = {
  moon: { light: MOONLIGHT[4], hot: WHITE, dust: [MOONLIGHT[3], MOONLIGHT[4], MOONLIGHT[5], ICE[5]], rock: [MOONLIGHT[1], MOONLIGHT[2], MOONLIGHT[3], MOONLIGHT[4]],
    crack: [ICE[5], MOONLIGHT[5], MOONLIGHT[4], MOONLIGHT[3], MOONLIGHT[2]], floor: FROST_DARK, pull: [WHITE, MOONLIGHT[5], ICE[5]] },
  fire: { light: HELL[4], hot: HELL[6], dust: [EARTH[2], EARTH[3], EARTH[4], EARTH[3]], rock: [EARTH[1], EARTH[2], EARTH[3], EARTH[4]],
    crack: [HELL[6], HELL[5], HELL[4], HELL[3], HELL[2]], floor: CHAR, pull: [HELL[6], HELL[5], HELL[4]] },
};
/* [w, h, ox, oy] of a frame that holds a reach of r effect px and up px above it */
export const areaBox = (r, up = 80) => { const R = Math.ceil(r + 26); return [2 * R, 2 * R + up, R, R + up]; };

/* light over a circle on the ground, brightest in the middle, smooth to nothing at its edge (no ring on the ground) */
function areaLight(p, r, c, k, flat = 0.6) {
  if (r < 1 || k <= 0.01) return;
  const step = r > 90 ? 2 : 1;   /* a big one: every other pixel's light spread over two (cheaper, the same look) */
  for (let y = -r; y <= r; y += step) for (let x = -r; x <= r; x += step) {
    const d = (x * x + y * y) / (r * r); if (d >= 1) continue;
    const f = (1 - Math.sqrt(d)), a = (flat + (1 - flat) * f) * Math.min(1, f * 4) * k;
    p.light(x, y, c, a); if (step > 1) { p.light(x + 1, y, c, a); p.light(x, y + 1, c, a); p.light(x + 1, y + 1, c, a); }
  }
}
/* cracks from the middle out to about r: each a jagged line of points, branching once */
function makeCracks(R, r, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a0 = (i + R.range(-0.3, 0.3)) * TAU / n, len = r * R.range(0.78, 0.98), pts = [];
    let a = a0;
    for (let s = 0; s <= 7; s++) { const d = len * (0.18 + 0.82 * s / 7); a += R.range(-0.22, 0.22); pts.push([Math.cos(a) * d, Math.sin(a) * d]); }
    out.push(pts);
    const at = 3 + R.int(0, 2), b = pts[at], ba = a0 + R.sign() * R.range(0.5, 0.9), bl = len * R.range(0.25, 0.4);
    out.push([b, [b[0] + Math.cos(ba) * bl * 0.5, b[1] + Math.sin(ba) * bl * 0.5], [b[0] + Math.cos(ba + 0.15) * bl, b[1] + Math.sin(ba + 0.15) * bl]]);
  }
  return out;
}
function drawCracks(p, cracks, c, a, grow = 1) {
  for (const pts of cracks) {
    const m = Math.max(1, Math.round((pts.length - 1) * grow));
    for (let i = 0; i < m; i++) p.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c, a);
  }
}

/* ---- while it falls: the whole reach lights up, things pulled in ---- */
export const IMPACT_MARK = {
  meta: { name: 'Impact mark', size: [360, 400], origin: [180, 220], duration: 0.6, loop: false, fps: 30, options: { r: 120, kind: 'moon', fall: 0.6, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), r = o.r || 120, L = LOOKS[o.kind] || LOOKS.moon, fall = o.fall || 0.6;
    const ps = new Particles({ rng: R });
    let t = 0, acc = 0;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        if (t < fall - 0.28) for (acc += dt * (20 + 40 * t / fall); acc > 1; acc--) {   /* pulled in from the edge to the middle: anticipation */
          const a = R.range(0, TAU), d = r * R.range(0.75, 1), life = R.range(0.2, 0.27);
          ps.spawn(o.kind === 'fire' ? P.EMBER : P.MOTE, Math.cos(a) * d, Math.sin(a) * d - 2, -Math.cos(a) * d / life * 0.8, -Math.sin(a) * d / life * 0.8, life, R.pick(L.pull), 1);
        }
      },
      draw(p) {
        if (t >= fall) return;   /* it has landed: the crater takes over */
        const k = clamp(t / fall), e = k * k;   /* slow to start, strongest as it lands */
        p.disc(0, 0, r, L.floor, (d) => (1 - d * d * d * d) * 0.28 * (0.3 + 0.7 * e));   /* the ground under it darkens over the whole reach */
        areaLight(p, r, L.light, 0.12 + 0.3 * e, 0.75);   /* and lights from above: how far it will reach */
        ps.draw(p, 'front');
      },
    };
  },
};

/* ---- where it lands ---- */
export const CRATER = {
  meta: { name: 'Crater', size: [360, 400], origin: [180, 220], duration: 1.7, loop: false, fps: 30, options: { r: 120, kind: 'moon', part: 'all', seed: 1 } },
  create(o) {
    const part = o.part || 'all', back = part !== 'front', front = part !== 'back';   /* back: on the ground, under the figures; front: what flies, over them */
    const R = new Rng(o.seed), r = o.r || 120, L = LOOKS[o.kind] || LOOKS.moon, fire = o.kind === 'fire', S = clamp(r / 120, 0.6, 1.4);
    const ps = new Particles({ rng: R, sparks: [WHITE, L.crack[1], L.crack[2]] }), lights = new Lights(), blazes = new Blazes(ps);
    const cracks = makeCracks(R, r, 9);
    /* the wall of dust: puffs that roll out and stop at the edge of the reach, then billow up and thin */
    const puffs = Array.from({ length: Math.round(30 * S) }, () => ({ a: R.range(0, TAU), end: r * R.range(0.72, 1), size: R.range(7, 13) * S, rise: R.range(8, 26), late: R.range(0, 0.08), c: R.pick(L.dust) }));
    for (let i = 0; i < Math.round(22 * S); i++) {   /* more inside, so it is a cloud rolling out and not a line of puffs */
      puffs.push({ a: R.range(0, TAU), end: r * R.range(0.2, 0.75), size: R.range(6, 11) * S, rise: R.range(12, 30), late: R.range(0.02, 0.12), c: R.pick(L.dust) });
    }
    /* rocks: thrown up and out on arcs, landing inside the reach, bouncing once (x, y on the ground, h above it) */
    const rocks = Array.from({ length: Math.round(22 * S) }, () => {
      const a = R.range(0, TAU), go = r * R.range(0.35, 0.95), T = R.range(0.45, 0.7);
      return { x: 0, y: 0, h: 2, vx: Math.cos(a) * go / T, vy: Math.sin(a) * go / T, vh: R.range(0.8, 1.1) * 600 * T / 2, s: R.chance(0.3) ? 3 : 2, c: R.pick(L.rock), hot: fire && R.chance(0.5), rest: 0 };
    });
    lights.add(0, -6, r * 1.1, L.light, 0.9, 0.7);
    lights.add(0, -10, 40, WHITE, 0.7, 0.15);
    if (fire) for (let i = 0; i < 9; i++) { const pts = cracks[2 * (i % 9)], q = pts[pts.length - 1]; blazes.add(q[0], q[1], R.range(0.4, 0.7), R.range(0.6, 1)); }   /* fires where the cracks end */
    for (let i = 0; i < Math.round(10 * S); i++) { const a = R.range(Math.PI * 1.15, Math.PI * 1.85), v = R.range(120, 240); ps.spawn(P.STREAK, 0, -4, Math.cos(a) * v * 0.5, Math.sin(a) * v, R.range(0.12, 0.2), WHITE, 1); }   /* the stretch: streaks shot up */
    if (!fire) for (let i = 0; i < 14; i++) ps.spawn(P.FLAKE, R.range(-r, r) * 0.7, R.range(-50, -10), R.range(-12, 12), R.range(-18, 6), R.range(0.7, 1.1), R.pick([WHITE, ICE[6], ICE[5]]), 1, R.range(0.1, 0.4));
    let t = 0;
    return {
      update(dt) {
        t += dt; ps.update(dt); lights.update(dt); blazes.update(dt);
        for (const k of rocks) {
          if (k.rest) { k.rest += dt; continue; }
          k.x += k.vx * dt; k.y += k.vy * dt; k.vh -= 600 * dt; k.h += k.vh * dt;
          if (k.h <= 0) {
            k.h = 0;
            if (k.vh < -80) { k.vh = -k.vh * 0.3; k.vx *= 0.4; k.vy *= 0.4; ps.spawn(P.DUST, k.x, k.y, 0, -6, 0.35, L.dust[0], 2); }   /* it hits, kicks up a little dust, bounces */
            else { k.rest = 1e-6; k.vx = k.vy = 0; }
          }
        }
      },
      drawBack(p, tt) { if (front && tt < 1.65) { ps.draw(p, 'back'); blazes.drawBack(p); } },   /* the last wisps of smoke cut at its end */
      draw(p, tt) {
        const fade = 1 - clamp((tt - 1.1) / 0.6);
        if (back) ground(p, tt, fade);
        if (front) air(p, tt);
      },
    };
    function ground(p, tt, fade) {
        /* the crater: the ground pushed down and dark in the middle, a lit lip, cracks to the edge of the reach */
        const cr = r * 0.3 * ease.outCubic(clamp(tt / 0.08));
        p.disc(0, 0, cr * 1.3, L.floor, (d) => (d < 0.6 ? 0.5 : 0.5 * (1 - (d - 0.6) / 0.4)) * fade);
        const grow = ease.outCubic(clamp(tt / 0.18)), hot = clamp(1 - tt / 1.3);
        drawCracks(p, cracks, L.floor, 0.8 * fade, grow);
        if (hot > 0) for (const pts of cracks) {   /* lit inside: white-hot (frost-white) at first, cooling */
          const m = Math.max(1, Math.round((pts.length - 1) * grow)), c = L.crack[Math.min(4, Math.floor((1 - hot) * 4))];
          for (let i = 0; i < m; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; p.line(x0, y0 - 1, x1, y1 - 1, c, hot * (fire ? 1 : 0.8)); if (fire) p.glowLine(x0, y0, x1, y1, 3, c, 0.3 * hot); }
        }
        for (let i = 0; i < 24; i++) { const a = i * TAU / 24, x = Math.cos(a) * cr, y = Math.sin(a) * cr; if (i % 3) p.dot(x, y - (y < 0 ? 1 : 0), y < 0 ? L.rock[3] : L.rock[1], 0.8 * fade); }   /* the lip */
        if (!fire && hot > 0.2) for (let i = 0; i < 5; i++) { const pts = cracks[2 * i], q = pts[Math.min(pts.length - 1, 4 + (i % 3))]; if ((tt * 3 + i * 0.37) % 1 < 0.35) sparkle(p, q[0], q[1] - 2, 2, WHITE, ICE[5]); }   /* frost glints along the cracks */
        /* light over the whole reach, at once, fading: how far it hit */
        areaLight(p, r, L.light, 0.55 * clamp(1 - tt / 0.7), 0.5);
    }
    function air(p, tt) {
        const end = 1 - clamp((tt - 1.3) / 0.35);   /* everything gone by its end */
        /* contact: squashed flat on the ground, then stretched up (Disney: squash and stretch) */
        if (tt < 0.09) { const u = tt / 0.09; p.ellipse(0, -2, 10 + 14 * u, 4 + 2 * u, L.hot); p.glow(-r * 0.15, -3, r * 0.3, L.hot, 0.5); p.glow(r * 0.15, -3, r * 0.3, L.hot, 0.5); p.glow(0, -4, r * 0.4, L.hot, 0.7); }   /* squashed: wide and low on the ground */
        else if (tt < 0.26) { const u = (tt - 0.09) / 0.17; p.glowLine(0, -4, 0, -4 - 90 * S * ease.outCubic(u), 10 * S * (1 - u), L.hot, 0.6 * (1 - u)); }
        if (tt < 0.22) flare(p, 0, -6, 70 * S * (1 - tt / 0.22), 1 - tt / 0.22, [L.crack[3], L.crack[2], L.crack[1], WHITE]);
        /* the wall of dust */
        for (const f of puffs) {
          const s = tt - f.late; if (s <= 0) continue;
          const go = ease.outCubic(clamp(s / 0.32)), life = clamp(1 - (s - 0.3) / 1.1);
          if (life <= 0) continue;
          const x = Math.cos(f.a) * f.end * go, y = Math.sin(f.a) * f.end * go - f.rise * clamp((s - 0.2) / 1) - 2;
          p.disc(x, y, f.size * (0.5 + 0.8 * go + 0.5 * clamp(s - 0.3)), f.c, (d) => (1 - d) * (1 - d) * 0.55 * life * end);
        }
        /* the rocks: a shadow on the ground, the rock above it */
        for (const k of rocks) {
          const a = (k.rest ? clamp(1 - (k.rest - 0.4) / 0.5) : 1) * end; if (a <= 0) continue;
          if (k.h > 1) p.dot(k.x, k.y, CHAR, 0.4 * a);
          const y = k.y - k.h, c = k.hot && tt < 0.9 ? HELL[5] : k.c;
          p.rect(k.x - k.s / 2, y - k.s / 2, k.s, k.s, c, a); p.dot(k.x - k.s / 2, y - k.s / 2, k.hot ? HELL[6] : L.rock[3], a);
        }
        if (end > 0) ps.draw(p, 'front');
        lights.draw(p);
    }
  },
};
/* Two effects played as one (the old burst and the crater): the bigger frame, the longer time. */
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

/* ---- Hellfire's burning ground, while it burns (drawShot; aim: left = seconds still burning, life, every, next) ---- */
export const HELL_GROUND = {
  meta: { name: 'Burning ground', size: [300, 320], origin: [150, 170], duration: 30, loop: false, fps: 0, options: { aim: null, r: 40, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), m = () => o.aim || {}, r = (m().r || o.r || 40) * 2;
    const ps = new Particles({ rng: R, sparks: [HELL[6], HELL[5], HELL[4]] }), blazes = new Blazes(ps), lights = new Lights();
    const cracks = makeCracks(R, r * 0.95, 6);
    const spots = Array.from({ length: 11 }, (_, i) => { const a = (i + R.range(-0.3, 0.3)) * TAU / 11, d = r * (i % 2 ? R.range(0.75, 0.92) : R.range(0.15, 0.6)); return [Math.cos(a) * d, Math.sin(a) * d]; });
    const edge = Array.from({ length: 60 }, (_, i) => noise(i * 0.35, 7) * 0.12);   /* the charred edge, a little ragged */
    let t = 0, lastNext = null, lit = false, surge = 0, acc = 0;
    return {
      update(dt) {
        t += dt;
        const a = m(), left = a.left ?? 2;
        if (!lit) {   /* it lands: a splash of fire out over the ground, a flash */
          lit = true;
          for (let i = 0; i < 26; i++) { const g = R.range(0, TAU), v = r * R.range(1.4, 2.6); ps.spawn(P.FIRE, Math.cos(g) * 4, Math.sin(g) * 4 - 2, Math.cos(g) * v, Math.sin(g) * v - 10, R.range(0.2, 0.35), 0, R.range(2, 3.2), 0, R.chance(0.3) ? PF.SMOKES : 0); }
          for (let i = 0; i < 12; i++) { const g = R.range(Math.PI * 1.1, Math.PI * 1.9), v = R.range(80, 170); ps.spawn(P.SPARK, 0, -3, Math.cos(g) * v, Math.sin(g) * v, R.range(0.25, 0.45), HELL[6], 1); }
          lights.add(0, -4, r * 1.2, HELL[5], 0.8, 0.35);
          for (const [x, y] of spots) blazes.add(x, y, Math.max(0.3, left - 0.15), R.range(0.9, 1.4));
        }
        if (a.next !== undefined && lastNext !== null && a.next > lastNext + 0.05) {   /* a tick of damage: it surges */
          surge = 1; lights.add(0, -2, r, HELL[4], 0.45, 0.25);
          for (let i = 0; i < 8; i++) { const [x, y] = R.pick(spots); ps.spawn(P.FIRE, x + R.range(-3, 3), y, R.range(-6, 6), R.range(-60, -35), R.range(0.2, 0.32), 0, R.range(1.8, 2.8), 0, PF.SMOKES); }
        }
        lastNext = a.next ?? null; surge = Math.max(0, surge - dt * 4);
        if (left > 0.3) for (acc += dt * (34 + 40 * surge); acc > 1; acc--) {   /* tongues of flame all over it, up to its edge */
          const g = R.range(0, TAU), d = r * Math.sqrt(R.next()) * 0.92;
          ps.spawn(P.FIRE, Math.cos(g) * d, Math.sin(g) * d, R.range(-5, 5), R.range(-70, -40), R.range(0.3, 0.5), 0, R.range(3.2, 5.2), 0, PF.BACK | (R.chance(0.2) ? PF.SMOKES : 0));
        }
        if (left < 0.35 && R.chance(dt * 30)) { const [x, y] = R.pick(spots); ps.spawn(R.chance(0.5) ? P.EMBER : P.SMOKE, x, y - 2, R.range(-8, 8), R.range(-40, -20), R.range(0.5, 0.9), R.chance(0.5) ? HELL[5] : 0, R.range(1, 2)); }   /* dying down: smoke and embers */
        ps.update(dt); blazes.update(dt); lights.update(dt);
      },
      drawBack(p) {
        const a = m(), left = a.left ?? 2, fade = clamp(left / 0.4) * clamp(t / 0.08);
        /* charred earth over the whole reach, its edge ragged, a dull red glow under it */
        p.disc(0, 0, r, CHAR, (d, ang) => { const e = edge[Math.floor(((ang + Math.PI) / TAU) * 59)] || 0; return d > 1 - e ? 0 : (0.62 - 0.22 * d * d) * fade; });
        areaLight(p, r, HELL[4], (0.3 + 0.2 * surge + 0.05 * Math.sin(t * 13)) * fade, 0.6);
        for (const pts of cracks) for (let i = 0; i < pts.length - 1; i++) {
          const c = (Math.sin(t * 6 + i) > 0.2 || surge > 0.3) ? HELL[5] : HELL[4];
          p.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], c, 0.85 * fade); p.glowLine(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], 3, HELL[4], (0.25 + 0.25 * surge) * fade);
        }
        ps.draw(p, 'back'); blazes.drawBack(p);
      },
      draw(p) { ps.draw(p, 'front'); lights.draw(p); },
    };
  },
};

/* ---- the Lunar Druid's beam landing on an enemy, every hit ---- */
export const MOON_HIT = {
  meta: { name: 'Moonlight hit', size: [72, 96], origin: [36, 60], duration: 0.45, loop: false, fps: 30, options: { seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), ps = new Particles({ rng: R, sparks: [WHITE, MOONLIGHT[5], ICE[5]] });
    const DROP = 0.05;
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        if (!hit && t >= DROP) {
          hit = true;
          for (let i = 0; i < 7; i++) { const a = R.range(0, TAU), v = R.range(25, 60); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 15, R.range(0.15, 0.3), R.pick([WHITE, MOONLIGHT[5]]), 1); }
          for (let i = 0; i < 6; i++) ps.spawn(P.MOTE, R.range(-6, 6), R.range(-6, 2), R.range(-6, 6), R.range(8, 22), R.range(0.25, 0.38), R.pick([WHITE, MOONLIGHT[5], ICE[5]]), 1, R.range(0, 0.06));   /* moon dust drifting down */
        }
      },
      draw(p, tt) {
        if (tt < DROP) { const u = tt / DROP; p.glowLine(0, -40, 0, -40 + 40 * u, 2, MOONLIGHT[5], 0.6); p.line(0, -40 + 30 * u, 0, -40 + 40 * u, WHITE); return; }   /* a sliver of moonlight drops onto it */
        const s = (tt - DROP) / 0.4, k = 1 - s;
        if (s < 0.5) sparkle(p, 0, 0, 3 + 7 * Math.sin((1 - s * 2) * Math.PI / 2), WHITE, MOONLIGHT[5]);   /* a silver star opens and closes */
        p.glow(0, 0, 14 + 8 * s, MOONLIGHT[4], 0.7 * k);
        if (s < 0.6) p.arc(0, 0, 7 + 6 * s, 2, Math.PI * 0.6, Math.PI * 1.5, MOONLIGHT[5], 1 - s / 0.6);   /* a crescent of light round it */
        ps.draw(p, 'front');
      },
    };
  },
};
