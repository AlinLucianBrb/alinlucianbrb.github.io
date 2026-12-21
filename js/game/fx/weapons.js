/* Arrows and thrown weapons and the physical hit (PROJECTILES-SPEC.md batch 2, Dec 12), in the pixelfx library's style
   like the casters' shots (shots.js: a lit head, a trail of particles left hanging in the air), after the Pixel Lab sheets
   (proj_arrow, proj_arrow_gold, proj_arrow_toxic, proj_dart, proj_dagger_toxic, proj_piercing, proj_sword,
   proj_boomerang, fx_impact_physical). Each follows its projectile (pixelfx.js drawShot); o.aim.a is where it points (the
   boomerang: its spin), o.aim.vx, vy how fast it moves, o.aim.kind the arrow's kind, o.aim.charge the piercing shot's wind-up.
   Disney's rules: a glint at the bow or hand first (anticipation; the piercing shot gathers light for its whole wind-up),
   the streak behind long when it leaves then settling (stretch, follow-through), arrows and darts fast and thin, the sword
   and spear heavier with a wider wake (timing), darts, daggers and the boomerang spinning, drips falling, motes drifting
   off on curves (arcs). The hit: a squashed flash, a four-point glint that swells and shrinks, sparks sprayed with the
   blow; an arrow sticks in the target and quivers for two pictures. Local px at the board's pixel. */
import { Particles, Lights, P, Rng, hex, sparkle, ease, clamp, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG, CRIT_MORE } from './crit-look.js';
import { TAR } from './venom.js';
import { shape, snapAng, stretchOf, along, aimOf, bigOf, dirOf, Wake, SHOT_META, HIT_META, gather, contact, GATHER } from './shots.js';
import { softRing } from './wide.js';
import { windOf, gust, WINDS } from './gust.js';

const H = s => s.split(' ').map(hex);
/* the references' colours */
export const WOOD = H('#2a1a0e #4a2e18 #7a4b26 #a06a38');
export const STEEL = H('#3a4250 #7d8a9c #c9d6e6 #eef3f8');
export const BRASS = H('#5a3a14 #c9a24a #ffd76a #fff0b0');
export const TOXIC = H('#123a14 #3f8a2a #7ad04b #e8ffd0');
export const SAGE = H('#1e3a1e #4c8a4c #8be28b #d4ffcc');
export const OUT = hex('#121a14');
/* the wind the Hunter's arrows cut, dark to light (the library Arrow's wind, #b8c8e8) */
export const WIND = H('#22324e #3e5a86 #6e94c4 #b8c8e8 #e4eefa');
/* the physical hit, dark to light */
export const PHYS = H('#1a0802 #7a2a0c #c2501a #f08a24 #ffc23d #ffe98a #fffbe3 #ffffff');
/* the fletching and the light of each kind of arrow */
const KINDS = { plain: { feather: H('#8a8478 #d9d3c7'), glow: STEEL[2] }, gold: { feather: [BRASS[1], BRASS[2]], glow: BRASS[2] }, toxic: { feather: [TOXIC[1], TOXIC[2]], glow: TOXIC[2] } };
/* the Poacher's tail: poison, dark to light */
const VENOM = H('#16300a #3f7a14 #7cc422 #c4f04a #f4ffc0');
const kindOf = o => KINDS[(o.aim && o.aim.kind) || o.kind] || KINDS.plain;

/* An arrow pointing along a, its tip at (x, y), L px long: a steel head, a wooden shaft, the fletching. */
export function arrow(p, x, y, a, L, kind, al = 1, z = 1) {   /* z: how thick */
  L /= z;
  shape(p, x, y, a, [-L * z, 0, -2.6 * z, 2.6 * z], (u, v) => {
    u /= z; v /= z;
    const av = Math.abs(v);
    if (u > -5) return av <= -u * 0.5 + 0.2 ? (v < 0 ? STEEL[3] : STEEL[2]) : 0;   /* the head */
    if (u < -L + 6 && av > 0.6 && av <= 2.4 - (u + L) * 0.15) return v < 0 ? kind.feather[1] : kind.feather[0];   /* the fletching */
    return av < 0.75 ? (u < -L + 1 ? WOOD[1] : v < 0 ? WOOD[3] : WOOD[2]) : 0;   /* the shaft */
  }, OUT, al);
}
/* a pale streak of the air it cut, behind the tip */
function streak(p, a, L, c, k = 1) {
  const [tx, ty] = along(a, -L, 0), [mx, my] = along(a, -L * 0.5, 0);
  p.glowLine(0, 0, tx, ty, 4, c, 0.22 * k);
  p.line(mx, my, tx, ty, c, 0.35 * k);
}

/* ---- arrows: plain, the Marksman's gold, the Hunter's toxic ---- */
export const ARROW = {
  meta: SHOT_META('Arrow', PHYS, 216),
  create(o) {
    const WIND = windOf(o), BIG = 1.55;   /* Dec 19: half again as big, on a tail of wind (or poison) in its hero's colour (fx/gust.js) */
    const R = new Rng(o.seed), K = kindOf(o), kind = (o.aim && o.aim.kind) || 'plain', w = new Wake(o, R, [WHITE, K.glow, K.feather[0], OUT]);
    /* a critical arrow (the Hunter's, aim.crit, known when shot): half again as big, popping out with an overshoot, twice
       the wind, a glint running along it (Dec 15: "they need crit variants"; the same colours, like a critical swing) */
    /* the wind look: the Hunter's plain arrows and (Dec 15) his Ranger form's gold ones, which keep their gold fletching */
    const windy = kind === 'plain' || kind === 'gold', crit = (windy || kind === 'toxic') && !!(o.aim && o.aim.crit), more = crit ? CRIT_MORE : 1;
    let t = 0, B = bigOf(o) * BIG, went = 0;
    w.far = 104;
    return {
      update(dt) {
        t += dt; w.step(dt); went += w.flown;
        if (t < GATHER * 0.5) return;
        const a = aimOf(o);
        if (kind === 'toxic') {   /* the Poacher's (Dec 15: "a poisonous shot that should leave a trail of poison as it flies"): drops
                                     of poison falling off it and a ribbon of green vapour left hanging along its way, curling up
                                     and fraying (the library Toxic puddle's vapour, fx/venom.js) */
          for (let i = w.count(dt, 0.1 * more * more, 6); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(2, 10), 0)); w.bit({ k: 'drip', big: crit, x, y, vx: R.range(-6, 6), vy: R.range(0, 10), life: R.range(0.3, 0.45), move: (b, d) => { b.vy += 220 * d; } }); }
          for (let i = w.count(dt, 0.14 * more, 10); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(6, 26) * B, R.range(-2, 2))); w.bit({ k: 'gas', x, y, vx: R.range(-4, 4), vy: -R.range(4, 12), life: R.range(0.6, 1.0), r: R.range(3, 5) * (crit ? 1.8 : 1), c: R.pick([TAR[5], TAR[6], TAR[6], TAR[4]]) }); }
        }
        else {   /* the Hunter's (Dec 15: "quick and swift ... leave a trail behind and it should cut the wind"): streaks of air peeling
                    off its head and feathers and eddies spinning off them, as in the library's Arrow, left hanging where it passed */
          for (let i = w.count(dt, 0.09 * more, 0); i > 0; i--) { const head = R.chance(0.6), sd = R.sign(), [x, y] = w.on(...along(a, head ? -R.range(2, 6) : -R.range(24, 30), sd * R.range(2.5, 4.5))), [vx, vy] = along(a, 0, sd * R.range(6, 16)); w.bit({ k: 'air', x, y, vx, vy, a, len: R.range(8, 16), life: R.range(0.14, 0.24) }); }
          for (let i = w.count(dt, 0.025 * more, 0); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(28 * B, 32 * B), R.sign() * R.range(2, 4))); w.bit({ k: 'eddy', x, y, spin: R.range(0, TAU), life: R.range(0.15, 0.25) }); }
        }
      },
      draw(p) {
        if (t < GATHER * 0.5) { sparkle(p, 0, 0, 1 + t / GATHER * 3, K.glow, K.feather[0], 0.5); return; }   /* the glint at the bow: arrows are quick */
        if (crit) B = bigOf(o) * BIG * (1 + 0.55 * ease.outBack(clamp((t - GATHER * 0.5) / 0.12)));
        const a = snapAng(aimOf(o)), L = 30 * B, Th = Math.max(1, B * 0.95);
        gust(p, a, Math.min(crit ? 104 : 80, 14 + went) * (windy ? 1 : 0.9), (crit ? 8.5 : 6) * (windy ? 1 : 0.9), windy ? WIND : VENOM, t, 1);   /* the tail the eye follows */
        if (windy) {
          for (const b of w.bits) {
            const u = b.age / b.life;
            if (b.k === 'air') { const len = b.len * (0.5 + u), [ex, ey] = [b.x - Math.cos(b.a) * len, b.y - Math.sin(b.a) * len]; p.line(b.x, b.y, ex, ey, u < 0.35 ? WIND[4] : WIND[3], 0.9 * (1 - u)); }
            else if (b.k === 'eddy') { const r = 1.2 + u * 1.8; for (let i = 0; i < 4; i++) p.dot(b.x + Math.cos(b.spin + u * 14 + i * 0.5) * r, b.y + Math.sin(b.spin + u * 14 + i * 0.5) * r, WIND[3], (1 - u) * (1 - i * 0.2)); }
          }
          /* too fast to follow: two fading copies a frame's flight behind it, and a thin wind line along its path */
          const sp = Math.hypot((o.aim && o.aim.vx) || 0, (o.aim && o.aim.vy) || 0), gap = clamp(sp / 60, 0, 14);
          if (gap > 2) { const [x1, y1] = along(a, -gap, 0); arrow(p, x1, y1, a, L, K, 0.3, Th); }
          const [tx, ty] = along(a, -L * 1.8 * stretchOf(t), 0);
          p.glowLine(0, 0, tx, ty, crit ? 6 : 3, WIND[3], crit ? 0.4 : 0.25); p.line(...along(a, -L * 0.6, 0), tx, ty, WIND[4], 0.4);
          if (crit) { p.glow(0, 0, 12, WIND[4], 0.45); const g = (t * 3) % 1; sparkle(p, ...along(a, -L * g, 0), 1 + 2 * Math.sin(g * Math.PI), WHITE, WIND[4], 0.5); }
        } else streak(p, a, L * 0.9 * stretchOf(t), K.glow);
        if (kind === 'toxic') {
          p.glow(0, 0, 8 * B, K.glow, 0.35); p.glowLine(0, 0, ...along(a, -L * 1.6, 0), crit ? 7 : 4, TAR[5], crit ? 0.4 : 0.28);
          for (const b of w.bits) if (b.k === 'gas') { const u = b.age / b.life, r = b.r * (1 + 1.5 * u), al = Math.sin(Math.PI * Math.min(1, u * 1.4 + 0.1)) * 0.8; p.glow(b.x, b.y, r * 2.5, b.c, al * 0.6); if (u < 0.5) p.dot(b.x - 1, b.y - 1, TAR[7], al); p.circle(Math.round(b.x), Math.round(b.y), Math.round(r), u < 0.3 ? TAR[6] : b.c, al); }
          if (crit) { p.glow(0, 0, 12, TAR[6], 0.45); const g = (t * 3) % 1; sparkle(p, ...along(a, -L * g, 0), 1 + 2 * Math.sin(g * Math.PI), WHITE, TAR[7], 0.5); }
        }
        w.ps.draw(p, 'front');
        for (const b of w.bits) if (b.k === 'drip') { const u = b.age / b.life; p.px(b.x, b.y, u < 0.5 ? TOXIC[3] : TOXIC[2]); if (u < 0.6) p.px(b.x, b.y - 1, TOXIC[2]); if (b.big) { p.px(b.x + 1, b.y, TOXIC[3]); p.px(b.x, b.y + 1, TOXIC[2]); } }
        arrow(p, 0, 0, a, L, K, 1, Th);
        p.glow(0, 0, 9 * B, windy ? WIND[3] : TAR[6], 0.5); p.glow(0, 0, 4 * B, WHITE, 0.5);
      },
    };
  },
};

/* ---- a dart, the Toxicologist's dagger: a short blade spinning end over end; the dagger drips green bubbles ---- */
function blade(p, x, y, a, B, toxic) {
  if (!toxic) {   /* the dart: a steel needle with a green flight */
    shape(p, x, y, a, [-7 * B, 6 * B, -2, 2], (u, v) => { const av = Math.abs(v); if (u > 0) return av <= (6 * B - u) * 0.25 ? (v < 0 ? STEEL[3] : STEEL[2]) : 0; if (u > -4 * B) return av < 0.7 ? WOOD[2] : 0; return av <= 1.8 ? (v < 0 ? TOXIC[3] : TOXIC[2]) : 0; }, OUT);
    return;
  }
  /* the dagger: a green blade, a brass guard, a wooden grip */
  shape(p, x, y, a, [-7 * B, 9 * B, -3, 3], (u, v) => {
    const av = Math.abs(v);
    if (u > 0) return av <= 1.6 * (1 - u / (9 * B)) + 0.4 ? (av < 0.5 ? TOXIC[3] : v < 0 ? TOXIC[2] : TOXIC[1]) : 0;
    if (u > -1.5) return av <= 2.6 ? BRASS[av < 1 ? 2 : 1] : 0;
    return av < 0.8 ? WOOD[2] : 0;
  }, OUT);
}
const DART_META = (name, toxic) => ({ ...SHOT_META(name, PHYS), options: { palette: PHYS, aim: null, seed: 1, toxic } });
function makeBlade(o) {
  const R = new Rng(o.seed), B = bigOf(o), toxic = !!o.toxic, w = new Wake(o, R, [WHITE, TOXIC[3], TOXIC[2], OUT]);
  let t = 0;
  return {
    update(dt) {
      t += dt; w.step(dt);
      if (t < GATHER * 0.5) return;
      if (toxic) {
        for (let i = w.count(dt, 0.12, 8); i > 0; i--) { const [x, y] = w.on(R.range(-2, 2), R.range(-2, 2)); w.bit({ k: 'bubble', x, y, vx: R.range(-8, 8), vy: R.range(-6, 4), life: R.range(0.3, 0.5), r: R.chance(0.4) ? 2 : 1, move: (b, d) => { b.vy += 40 * d; b.vx -= b.vx * 2 * d; } }); }
      } else for (let i = w.count(dt, 0.12, 6); i > 0; i--) { const [x, y] = w.on(R.range(-2, 2), R.range(-2, 2)); w.ps.spawn(P.FLAKE, x, y, R.range(-4, 4), R.range(-4, 4), R.range(0.2, 0.3), R.pick([STEEL[2], TOXIC[3]]), R.chance(0.3) ? 1.6 : 0.8); }   /* glints of steel and its green flight */
    },
    draw(p) {
      if (t < GATHER * 0.5) { sparkle(p, 0, 0, 1 + t / GATHER * 3, STEEL[3], TOXIC[2], 0.4); return; }
      const a = aimOf(o), spin = a + t * TAU * 3.5;   /* end over end */
      streak(p, a, 22 * stretchOf(t), toxic ? TOXIC[2] : STEEL[3], 0.9);
      w.ps.draw(p, 'front');
      for (const b of w.bits) if (b.k === 'bubble') {   /* a bubble: a ring with a light on it, popping at the end */
        const u = b.age / b.life;
        if (u > 0.85) { for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) p.px(b.x + dx, b.y + dy, TOXIC[3]); continue; }
        if (b.r > 1) { p.ring(b.x, b.y, 2, 1, TOXIC[2], 0.9); p.px(b.x - 1, b.y - 1, TOXIC[3]); } else p.px(b.x, b.y, TOXIC[2]);
      }
      if (toxic) p.glow(0, 0, 8, TOXIC[2], 0.3);
      blade(p, 0, 0, snapAng(spin), B, toxic);
    },
  };
}
export const DAGGER = { meta: DART_META('Toxic dagger', true), create: makeBlade };

/* ---- the Marksman's piercing shot: light gathering on the bow for the whole wind-up, then a long white-gold streak ---- */
const GOLDEN = H('#7a5a1a #c9a24a #ffe08a #fff6c8');
export const PIERCE = {
  meta: SHOT_META('Piercing shot', GOLDEN, 224),
  create(o) {
    const R = new Rng(o.seed), w = new Wake(o, R, [WHITE, GOLDEN[3], GOLDEN[2], GOLDEN[1]]), lights = new Lights();
    w.far = 108;
    const LEN = (o.aim && o.aim.len) || 84;   /* the streak's length (the Archangel's lance: shorter) */
    let t = 0, flew = -1;
    const charging = () => o.aim && o.aim.charge > 0;
    return {
      update(dt) {
        t += dt; w.step(dt); lights.update(dt);
        if (charging()) {   /* light pulled in from round the bow */
          for (let i = w.count(dt, 0, 50); i > 0; i--) { const b = R.range(0, TAU), r = R.range(14, 26); w.ps.spawn(P.MOTE, Math.cos(b) * r, Math.sin(b) * r, -Math.cos(b) * r * 4, -Math.sin(b) * r * 4, 0.2, R.pick([GOLDEN[2], GOLDEN[3], WHITE]), 0.8); }
          return;
        }
        if (flew < 0) { flew = t; lights.add(0, 0, 40, GOLDEN[2], 0.8, 0.25); }   /* the release: a flash at the bow */
        const a = aimOf(o);
        for (let i = w.count(dt, 0.25, 0); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(0, 30), R.range(-3, 3))), b = a + Math.PI + R.sign() * R.range(0.4, 1.2); w.ps.spawn(P.MOTE, x, y, Math.cos(b) * 40, Math.sin(b) * 40, R.range(0.2, 0.35), R.pick([GOLDEN[2], GOLDEN[3]]), 0.8); }
        for (let i = w.count(dt, 0.06, 0); i > 0; i--) { const [x, y] = w.on(R.range(-4, 4), R.range(-4, 4)); w.ps.spawn(P.STAR, x, y, 0, -R.range(3, 10), R.range(0.3, 0.5), GOLDEN[3], R.chance(0.4) ? 2 : 0.8); }
      },
      drawBack(p) { if (!charging() && flew >= 0) { const a = aimOf(o), u = t - flew, [tx, ty] = along(a, -LEN * stretchOf(u + GATHER), 0); p.glowLine(0, 0, tx, ty, 10, GOLDEN[2], 0.35); } },
      draw(p) {
        if (charging()) {
          const k = 1 - o.aim.charge / 0.35;
          w.ps.draw(p, 'front');
          p.glow(0, 0, 8 + 14 * k, GOLDEN[2], 0.3 + 0.4 * k);
          sparkle(p, 0, 0, 1 + 5 * k, GOLDEN[3], GOLDEN[2], 0.5 + 0.3 * k);
          return;
        }
        const a = snapAng(aimOf(o)), u = t - Math.max(0, flew), L = LEN * stretchOf(u + GATHER);
        shape(p, 0, 0, a, [-L, 4, -4, 4], (uu, v) => {   /* the streak: a white core, gold round it, thinning behind */
          const k = 1 + uu / L, av = Math.abs(v);
          if (uu > 0) return av <= 3 - uu * 0.7 ? (av < 1.2 ? WHITE : GOLDEN[3]) : 0;
          if (av > 3.4 * k) return 0;
          return av < 1.2 * k && k > 0.25 ? WHITE : av < 2.3 * k ? GOLDEN[3] : GOLDEN[2];
        });
        w.ps.draw(p, 'front');
        p.glow(0, 0, 16, GOLDEN[2], 0.55); p.glow(0, 0, 6, WHITE, 0.4);
        lights.draw(p);
      },
    };
  },
};

/* ---- the Commander's sword: a steel blade with a brass guard and a blue gem, cutting a wake of air ---- */
const GEM = hex('#7fb3ff');
export function sword(p, x, y, a, B, al = 1) {
  const L = 30 * B;
  shape(p, x, y, a, [-L - 9, 0, -5, 5], (u, v) => {
    const av = Math.abs(v);
    if (u > -L) { const w = u > -5 ? 2.2 * (-u / 5) + 0.3 : 2.4; return av <= w ? (av < 0.6 ? STEEL[3] : v < 0 ? STEEL[2] : STEEL[1]) : 0; }   /* the blade */
    if (u > -L - 2) return av <= 5 ? (av < 4 ? BRASS[2] : BRASS[1]) : 0;   /* the guard */
    if (u > -L - 7) return av < 1.1 ? (v < 0 ? WOOD[3] : WOOD[1]) : 0;   /* the grip */
    return av < 1.6 ? GEM : 0;   /* the gem */
  }, OUT, al);
}
/* The Commander's spectral sword (Dec 14: "a big glowing blue ghost sword ... shoots out point first, with a bright trail and
   sparks on each enemy it passes"): a blade of blue light about twice the steel one, its point leading, a white core down
   its middle, a soft blue glow round it and three fading after-images left behind it. Disney's rules: a blue glint
   gathers at his hand first (anticipation); it leaves long and thin, its after-images strung out, then settles to its size
   with a little overshoot (squash & stretch, follow-through); it is heavy and steady, not flickering (timing); the motes
   it sheds drift up and sideways on curves and fade (arcs). Each enemy it passes gets a blue cut (render.js sword). */
export const GHOST = H('#0a1a4a #1a46b0 #3f86f0 #8cc4ff #d4ecff #ffffff');
const GHOST_C = GHOST;
export const GHOST8 = H('#06102e #0a1a4a #1a46b0 #3f86f0 #8cc4ff #d4ecff #f0faff #ffffff');   /* its hits' starburst (render.js swordCuts) */
export function ghostSword(p, x, y, a, B, al = 1, GHOST = GHOST_C) {   /* (x, y): the point; the blade lies back along a; GHOST: its colours */
  const L = 44 * B, G = 6 * B, mid = (L + G + 8) / 2, [cx, cy] = along(a, -mid, 0);
  shape(p, x + cx, y + cy, a, [-mid, mid, -7 * B, 7 * B], (u, v) => {
    const k = u + mid, av = Math.abs(v);   /* k: px back from the pommel; mid * 2 - k: px back from the point */
    const back = mid * 2 - k;
    if (back < L) { const w = back < 10 * B ? 3.4 * B * back / (10 * B) + 0.4 : 3.4 * B; return av <= w ? (av < w * 0.3 ? GHOST[5] : av < w * 0.65 ? GHOST[4] : GHOST[3]) : 0; }   /* the blade: white core, pale blue, blue edge */
    if (back < L + 2.5 * B) return av <= 6.5 * B ? (av < 5 * B ? GHOST[4] : GHOST[3]) : 0;   /* the guard */
    if (back < L + G) return av < 1.3 * B ? GHOST[3] : 0;   /* the grip */
    return av < 2.2 * B ? GHOST[5] : 0;   /* the pommel, a bright bead */
  }, GHOST[1], al);
}
export const SWORD = {
  meta: SHOT_META('Spectral sword', GHOST, 340),   /* room for the blade and its trail behind the point */
  create(o) {
    const R = new Rng(o.seed), B0 = bigOf(o), w = new Wake(o, R, [WHITE, GHOST[4], GHOST[3], GHOST[2]]);
    w.far = 64;   /* its trail reaches far back */
    let t = 0, critAt = -1, went = 0;
    return {
      update(dt) {
        t += dt; w.step(dt); went += w.flown;
        if (t < GATHER) return;
        const crit = !!(o.aim && o.aim.crit), a = aimOf(o), more = crit ? CRIT_MORE : 1;   /* a crit sheds more */
        for (let i = w.count(dt, 0.18 * more, 8 * more); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(10, 60), R.sign() * R.range(2, 8))); w.ps.spawn(P.STREAK, x, y, Math.cos(a) * 18, Math.sin(a) * 18, R.range(0.14, 0.24), R.pick([GHOST[4], GHOST[5]]), 1); }
        for (let i = w.count(dt, 0.1 * more, 4 * more); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(4, 50), R.range(-6, 6))); w.ps.spawn(P.MOTE, x, y, R.range(-12, 12), -R.range(8, 20), R.range(0.35, 0.6), R.pick([GHOST[4], GHOST[5], WHITE]), 0.9); }
        for (let i = w.count(dt, 0.04 * more * more, 2 * more); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(0, 30), 0)); w.ps.spawn(P.STAR, x, y, R.range(-6, 6), -R.range(4, 10), R.range(0.25, 0.4), GHOST[5], R.chance(0.4) ? 1.5 : 0.8); }
      },
      draw(p) {
        /* a crit (o.aim.crit, known when he throws): the same blue (Dec 15: "swing doesnt change color on crit"), half again
           as big, popping out with an overshoot (squash & stretch) and a flash as it grows */
        const crit = !!(o.aim && o.aim.crit);
        if (crit && critAt < 0) critAt = t;
        const pop = crit ? ease.outBack(clamp((t - critAt) / 0.15)) : 0, B = 1.2 * B0 * (1 + 0.5 * pop);   /* a crit: half again as big, like a swing's band */
        if (t < GATHER) { gather(p, t, GHOST[4], WHITE, GHOST[3]); return; }
        if (crit && t - critAt < 0.12) p.glow(0, 0, 26, GHOST[4], 0.7 * (1 - (t - critAt) / 0.12));
        const a = snapAng(aimOf(o)), st = stretchOf(t), L = 52 * B;
        gust(p, a, Math.min(150, 14 + went), 9 * B, WINDS.royal, t, 0.95);   /* Dec 19: the tail the eye follows, in his royal blue */
        for (let i = 0; i < 6; i++) { const u0 = L * 0.6 + i * 9 * st, u1 = u0 + 10 * st; p.glowLine(...along(a, -u0, 0), ...along(a, -u1, 0), (7 - i) * B, i < 2 ? GHOST[4] : GHOST[3], 0.4 * (1 - i / 6)); }   /* a ribbon of light streaming behind it, fading */
        p.line(...along(a, -L, 0), ...along(a, -L - 40 * st, 0), GHOST[5], 0.5);   /* its bright thread */
        p.glowLine(...along(a, -2, 0), ...along(a, -L, 0), 10 * B, GHOST[3], 0.5);   /* the soft light round the blade */
        p.glow(...along(a, -L * 0.35, 0), 18 * B, GHOST[2], 0.35);
        for (const [i, al] of [[3, 0.15], [2, 0.28], [1, 0.45]]) ghostSword(p, ...along(a, -i * 13 * st, 0), a, B, al, GHOST);   /* after-images, strung out while fast */
        w.ps.draw(p, 'front');
        ghostSword(p, 0, 0, a, B, 0.95, GHOST);
        if (Math.floor(t * 12) % 3 === 0) sparkle(p, ...along(a, -3, 0), 2.5, GHOST[5], GHOST[4], 0.6);   /* a glint at the point */
      },
    };
  },
};

/* The throw (Dec 15, "a bit more flashy"): a blue flash at his hand, squashed across the throw, a ring of light opening
   round it and sparks thrown forward. Fast: the ring opens in 0.25 s (timing: light and quick), the sparks fall on arcs. */
export const GHOST_LAUNCH = {
  meta: HIT_META('Spectral throw', GHOST, 0.4),
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o), ps = new Particles({ rng: R, sparks: [WHITE, GHOST[4], GHOST[3], GHOST[2]] });
    const S = o.crit ? CRIT_BIG : 1;   /* a crit's flash: bigger, more sparks */
    for (let i = 0; i < 8 * S * S; i++) { const a = d + R.range(-0.7, 0.7), sp = R.range(70, 150) * S; ps.spawn(P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp - 20, R.range(0.15, 0.3), WHITE, 1, 0.02); }
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); },
      draw(p, tt) {
        contact(p, tt, d, GHOST[4]);
        const u = tt / 0.25;
        if (u < 1) { const r = (3 + 14 * ease.outCubic(u)) * S; p.ring(0, 0, r, Math.max(1, 2.5 * (1 - u)), u < 0.3 ? WHITE : GHOST[4], 1 - u); softRing(p, 0, 0, r, 4, GHOST[3], 0.35 * (1 - u)); }
        if (tt < 0.15) p.glow(0, 0, 14 * S, GHOST[3], 0.6 * (1 - tt / 0.15));
        ps.draw(p, 'front');
      },
    };
  },
};
/* The end of its flight: the blade breaks into blue shards that spin away on arcs, fall and fade, and a last glow
   (follow-through: it does not just vanish). o.dir: its flight; the shards keep some of its speed. */
export const GHOST_SHATTER = {
  meta: { ...HIT_META('Spectral sword breaks', GHOST, 0.6), size: [160, 112], origin: [80, 56] },
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o);
    const bits = Array.from({ length: 9 }, (_, i) => { const back = -i * 6, a = d + R.range(-1.1, 1.1), sp = R.range(30, 80); const [x, y] = along(d, back, R.range(-2, 2)); return { x, y, vx: Math.cos(d) * 60 + Math.cos(a) * sp, vy: Math.sin(d) * 60 + Math.sin(a) * sp - R.range(30, 60), a: d, spin: R.range(-14, 14), L: R.range(2, 4.5) }; });
    let t = 0;
    return {
      update(dt) { t += dt; for (const b of bits) { b.vy += 240 * dt; b.vx -= b.vx * 2.5 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.spin * dt; } },
      draw(p, tt) {
        if (tt < 0.12) p.glowLine(0, 0, ...along(d, -50, 0), 8, GHOST[3], 0.5 * (1 - tt / 0.12));   /* the blade's light going out */
        const fade = 1 - clamp((tt - 0.3) / 0.3);
        for (const b of bits) {   /* each shard a short bright sliver, turning */
          const [ux, uy] = along(b.a, b.L, 0);
          p.line(Math.round(b.x - ux), Math.round(b.y - uy), Math.round(b.x + ux), Math.round(b.y + uy), tt < 0.15 ? WHITE : GHOST[4], fade);
          p.dot(Math.round(b.x), Math.round(b.y), GHOST[5], fade);
        }
      },
    };
  },
};


/* ---- the boomerang: a green chevron spinning on its curved path, a blur of its spin behind it, motes left in the air ---- */
const BLADE = H('#8a4a1c #d08a34 #f6c65a #fff6cc');
export function boomerang(p, x, y, a, B, al = 1) {
  const S = 8 * B, seg = (u, v, bu, bv) => { const k = Math.max(0, Math.min(1, (u * bu + v * bv) / (bu * bu + bv * bv))); return Math.hypot(u - bu * k, v - bv * k); };
  shape(p, x, y, a, [-S - 2, 2, -S - 2, S + 2], (u, v) => {
    const d = Math.min(seg(u, v, -S, -S), seg(u, v, -S, S));
    return d <= 2.3 * B ? (d < 0.5 * B ? BLADE[3] : d > 1.5 * B && u < -S * 0.2 ? BLADE[0] : u + Math.abs(v) * 0.2 > -S * 0.5 ? BLADE[2] : BLADE[1]) : 0;   /* warm wood, so it stands out of its green wind */
  }, OUT, al);
}
/* Dec 15: "a nice boomerang spinning and creating air circles while it spins": every part of a turn it throws off a ring of
   air where it is, which flares white, swells, cools and breaks into dots as it hangs behind (the library Spin slash's closed
   ring); sparks flung off its tips along the spin and speed lines peeling off it (the library Energy disc). The faster it
   flies (it leaves his hand quick and slows to the turn), the more stretched the rings' trail; at the turn they bunch up. */
const RING_LIFE = 0.45;
function airRing(p, b, WIND) {
  const f = b.age / b.life, R = b.r * (0.4 + 0.6 * ease.outCubic(Math.min(1, f * 1.8))), n = Math.max(16, Math.round(R * 3));
  let prev = null;
  for (let i = 0; i <= n; i++) {
    const u = i / n, a = b.a + u * TAU, x = b.x + Math.cos(a) * R, y = b.y + Math.sin(a) * R * 0.8;
    if (f > 0.5 && ((i * 7 + b.seed) % 6) < (f - 0.5) * 12) { prev = null; continue; }   /* breaking into dots */
    const c = f < 0.15 ? WHITE : f < 0.45 ? WIND[4] : WIND[3], al = 1 - f * f;
    if (prev) { p.line(prev[0], prev[1], x, y, c, al); for (let w = 1; w < 4 * (1 - f); w++) p.line(prev[0], prev[1] + w, x, y + w, w < 2 ? WIND[3] : WIND[2], al * 0.9); }
    else p.dot(x, y, c, al);
    prev = [x, y];
  }
  if (f < 0.3) p.glow(b.x, b.y, R + 3, WIND[3], 0.18 * (1 - f / 0.3));
}
/* the blur of its spin: a see-through disc of wind with three curved blades of light racing round it (the library's Energy
   disc), so it reads as one fast, solid thing at any speed */
function disc(p, a, B, W, t) {
  const r = 13 * B;
  p.disc(0, 0, r, W[2], d => 0.06 + 0.26 * d * d * d);
  for (let i = 0; i < 3; i++) for (let q = 0; q < 26; q++) {
    const f = q / 26, b = a * 1.0 + i / 3 * TAU - f * 1.7, w = 3 * (1 - f);
    for (let k = 0; k < w; k += 0.8) p.dot(Math.cos(b) * (r - k), Math.sin(b) * (r - k), k < 1 ? (f < 0.35 ? WHITE : W[4]) : k < w * 0.6 ? W[3] : W[2], 1 - f);
  }
  p.glow(0, 0, r * 1.5, W[2], 0.3);
}
export const BOOMERANG = {
  meta: SHOT_META('Boomerang', PHYS, 176),
  create(o) {
    const WIND = windOf({ tint: 'jade' });
    /* a critical one (aim.crit, known when thrown): bigger, twice the rings and sparks, a glint at its heart (same colours) */
    const crit = !!(o.aim && o.aim.crit), more = crit ? CRIT_MORE : 1;
    const R = new Rng(o.seed), B = bigOf(o) * 1.9 * (crit ? CRIT_BIG : 1), w = new Wake(o, R, [WHITE, SAGE[3], SAGE[2], SAGE[1]]);
    let t = 0, ring = 0, gone = 0, sd = 1;
    return {
      update(dt) {
        t += dt; w.step(dt);
        const a = aimOf(o);
        gone += w.flown;
        if ((ring -= dt) <= 0 || gone > 20 * B / more) { ring = 0.075 / more; gone = 0;   /* each part of a turn, or each stretch of its way when it flies fast */ w.bit({ k: 'ring', x: 0, y: 0, a, r: R.range(11, 14) * B, life: RING_LIFE, seed: R.int ? R.int(0, 99) : (R.next() * 99) | 0 }); }
        for (let i = w.count(dt, 0.05 * more, 14 * more); i > 0; i--) {   /* sparks off its tips, flung along the spin */
          const tip = a + (sd = -sd) * 0.8, [x, y] = along(tip, -8 * B, 0), v = R.range(70, 130);
          w.ps.spawn(P.SPARK, x, y, -Math.sin(tip) * v, Math.cos(tip) * v, R.range(0.12, 0.22), R.pick([WHITE, SAGE[3], WIND[4]]), 1, 0.02);
        }
        for (let i = w.count(dt, 0.12, 10); i > 0; i--) { const [x, y] = w.on(R.range(-4, 4), R.range(-4, 4)); w.ps.spawn(P.MOTE, x, y, R.range(-10, 10), R.range(-10, 10), R.range(0.2, 0.35), R.pick([SAGE[2], SAGE[3]]), 0.7); }
      },
      draw(p) {
        const a = aimOf(o), sp = Math.hypot((o.aim && o.aim.vx) || 0, (o.aim && o.aim.vy) || 0);
        for (const b of w.bits) if (b.k === 'ring') airRing(p, b, WIND);
        disc(p, a, B, WIND, t);
        p.glow(0, 0, 13 * B, SAGE[2], 0.3); p.glow(0, 0, 9 * B, WIND[3], 0.2);
        if (sp > 40) { const d = Math.atan2(o.aim.vy, o.aim.vx), L = Math.min(26, sp / 30); for (const v of [-7 * B, 7 * B]) { const [x0, y0] = along(d, -4, v), [x1, y1] = along(d, -4 - L, v); p.line(x0, y0, x1, y1, WIND[4], 0.55); } }   /* speed lines peeling off it, longer the faster */
        w.ps.draw(p, 'front');
        boomerang(p, 0, 0, snapAng(a - 0.8), B, 0.2);   /* the blur of where it just was in its spin (follow-through) */
        boomerang(p, 0, 0, snapAng(a - 0.4), B, 0.4);
        boomerang(p, 0, 0, snapAng(a), B);
        if (crit) { p.glow(0, 0, 18 * B, WIND[3], 0.3); sparkle(p, 0, 0, 2 + 1.5 * Math.sin(t * 30), WHITE, WIND[4], 0.6); }
      },
    };
  },
};

/* ---- the physical hit: a squashed flash, a four-point glint that swells and shrinks, sparks sprayed with the blow; an
   arrow (o.stick: its kind) sticks in the target, quivers for two pictures, then fades. ---- */
export const PHYS_HIT = {
  meta: { ...HIT_META('Physical hit', PHYS, 0.5), options: { palette: PHYS, dir: null, seed: 1, stick: null, big: false, wind: false, crit: false } },
  create(o) {
    const C = PHYS, R = new Rng(o.seed), d = dirOf(o), S = o.crit ? 1.9 : o.big ? 1.4 : 1,   /* a critical arrow's: bigger, more wind */ ps = new Particles({ rng: R, sparks: [C[7], C[5], C[4], C[2]] }), lights = new Lights();
    lights.add(0, 0, 22 * S, C[4], 0.5, 0.22);
    for (let i = 0; i < 7; i++) { const a = d + R.range(-0.9, 0.9), sp = R.range(110, 200) * S; ps.spawn(P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp - 30, R.range(0.18, 0.32), WHITE, 1, 0.03); }
    for (let i = 0; i < 4; i++) { const a = d + R.range(-1.4, 1.4), sp = R.range(30, 70); ps.spawn(P.STAR, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.25, 0.4), C[6], R.chance(0.5) ? 1.6 : 0.8, R.range(0.04, 0.1)); }
    const K = o.stick && KINDS[o.stick];
    /* the Hunter's arrow (o.wind): no arrow left in it, a puff of the wind it cut going on through, past the enemy */
    if (o.wind) for (let i = 0; i < (o.crit ? 16 : 7); i++) { const a = d + R.range(-0.5, 0.5), sp = R.range(60, 150); ps.spawn(P.DUST, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.2, 0.35), R.pick([WIND[3], WIND[4]]), R.range(1.5, 2.5)); }
    const gusts = o.wind ? Array.from({ length: o.crit ? 8 : 4 }, () => ({ v: R.range(-4, 4) * S, len: R.range(8, 16) * S, sp: R.range(90, 160) * S })) : [];
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); lights.update(dt); },
      draw(p, tt) {
        if (K && tt < 0.4 && !(tt > 0.3 && Math.floor(tt * 30) % 2)) {   /* the arrow stuck in it, quivering for two pictures */
          const q = tt < 0.07 ? (Math.floor(tt * 30) % 2 ? 1 : -1) * 0.12 : 0, [x, y] = along(d, -3, 0);
          arrow(p, x, y, snapAng(d + q), 24, K);
        }
        contact(p, tt, d, C[4]);
        for (const g of gusts) if (tt < 0.2) { const u = tt / 0.2, [x0, y0] = along(d, g.sp * tt, g.v * (1 + u)), [x1, y1] = along(d, g.sp * tt - g.len * (0.5 + u), g.v * (1 + u)); p.line(x0, y0, x1, y1, u < 0.4 ? WIND[4] : WIND[3], 1 - u); }
        /* the glint: out with an overshoot, then shrinking (a four-point star, longer along the blow) */
        const g = tt < 0.06 ? ease.outBack(tt / 0.06) : Math.max(0, 1 - (tt - 0.06) / 0.2);
        if (g > 0.05) {
          const L = 9 * S * g, Wd = 6 * S * g;
          for (let r = -L; r <= L; r++) { const k = 1 - Math.abs(r) / L; p.dot(Math.round(r), 0, k > 0.6 ? WHITE : k > 0.3 ? C[5] : C[4]); }
          for (let r = -Wd; r <= Wd; r++) { const k = 1 - Math.abs(r) / Wd; p.dot(0, Math.round(r), k > 0.6 ? WHITE : k > 0.3 ? C[5] : C[4]); }
          p.circle(0, 0, 1.5 * g, C[6]);
          p.glow(0, 0, 10 * S * g, C[4], 0.45 * g);
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
