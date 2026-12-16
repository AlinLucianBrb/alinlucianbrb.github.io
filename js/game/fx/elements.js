/* Elemental shots, lobbed things, the Fusion orb, the lance of light and the swarm of locusts (PROJECTILES-SPEC.md batch 3,
   Dec 12), in the pixelfx library's style like shots.js and weapons.js, after the Pixel Lab sheets (proj_fireball,
   proj_ice_shard, proj_spark, proj_flask_fire, proj_flask_toxic, proj_hellfire).
   A lobbed thing gets its height above the ground (o.aim.h, hmax: frame px): it is drawn up there, its shadow on the
   ground under it, growing as it falls.
   Disney's rules: a gather at the hand (anticipation), the head long as it leaves (stretch), trails that flicker and
   linger (follow-through), the spark quick and jittery, the meteor and the bottles heavy and tumbling slowly (timing),
   lobbed things on a curve with their shadow below, the locusts circling (arcs). Each landing: the fireball bursts into
   flame, the ice shard shatters into ice, a bottle smashes into fire or a green splash, the meteor lands in flame and
   smoke. Local px at the board's pixel. */
import { Particles, Lights, P, PF, Rng, rng, hex, bolt, forks, sparkle, noise, ease, TAU, WHITE, FIRE_RAMP } from '../../vendor/pixelfx/core/index.js';
import { flameBlade, hotFirst, noiseFor, LAYERS } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { shape, snapAng, stretchOf, along, aimOf, bigOf, dirOf, Wake, SHOT_META, HIT_META, gather, contact, GATHER, FIRE, ICE, SPARK } from './shots.js';

const H = s => s.split(' ').map(hex);
export const TOXIC = H('#123a14 #3f7a2a #7ad04b #c8f08a #e8ffd0');
export const GLASS = H('#121a14 #8a5a32 #c9ccd2 #e6eef2');
export const HELL = H('#1a0606 #4a1a1a #7a1f2a #c2361f #ff6a3a #ffb070 #ffe9a0');
const OUT = hex('#121a14');

/* ---- the fireball: a boiling ball of flame, its tail flickering, embers and flames shed behind ---- */
export function flameBall(p, x, y, a, r, t, C, tail = 2) {
  const boil = Math.floor(t * 20);
  shape(p, x, y, a, [-r * tail - 2, r + 1.5, -r - 1.5, r + 1.5], (u, v) => {
    const d = Math.hypot(u, v), n = noise(Math.atan2(v, u) * 3 + boil * 0.7, 3) * 0.8;
    if (d <= r + n) return d < r * 0.4 ? C[7] : d < r * 0.7 ? C[6] : C[5];
    const L = r * tail * (0.8 + 0.4 * noise(boil * 0.9, 5));   /* the tail flickers */
    if (u < 0 && u > -L && Math.abs(v) <= r * (1 + u / L) + n * 0.5) return Math.abs(v) < r * 0.35 ? C[5] : C[4];
    return 0;
  }, C[2]);
}
/* Dec 15, the Fire Mage: "a big fire ball that leaves a flaming trail and explodes on hit". Half again as big, a tongue of
   flame streaming behind it (the library's fire tongue laid along its path, fire/_lib.js flameBlade), and flames left
   burning in the air behind, cooling to smoke. A critical one (aim.crit) is a third bigger again, with more flames and a
   white-hot heart. */
const NF = noiseFor(0);
export const FIREBALL = {
  meta: SHOT_META('Fireball', FIRE),
  create(o) {
    const crit = !!(o.aim && o.aim.crit), more = crit ? 2 : 1;
    const R = new Rng(o.seed), B = bigOf(o) * 1.5 * (crit ? 1.35 : 1), w = new Wake(o, R, ['#fff3a6', '#ffe26b', '#ff8a2a', '#c9281f']), H = hotFirst(FIRE);
    let t = 0;
    return {
      update(dt) {
        t += dt; w.step(dt);
        if (t < GATHER) return;
        for (let i = w.count(dt, 0.8 * more, 50 * more); i > 0; i--) { const [x, y] = w.on(R.range(-3, 3), R.range(-3, 3)); w.ps.spawn(P.FIRE, x, y, R.range(-6, 6), R.range(-18, -2), R.range(0.25, 0.45), 0, R.range(1.6, 2.8) * B, 0, R.chance(0.25) ? PF.SMOKES : 0); }
        for (let i = w.count(dt, 0.12 * more, 10 * more); i > 0; i--) { const [x, y] = w.on(0, 0); w.ps.spawn(P.EMBER, x, y, R.range(-30, 30), R.range(-40, 0), R.range(0.35, 0.6), 0, 1); }
      },
      drawBack(p) { w.ps.draw(p, 'back'); },
      draw(p) {
        if (t < GATHER) { gather(p, t, FIRE[6], FIRE[4], FIRE[4]); return; }
        w.ps.draw(p, 'front');
        const a = snapAng(aimOf(o)), N = (rate, seed, off) => NF(t, rate, seed, off), st = stretchOf(t);
        flameBlade(p, 0, 0, -Math.cos(a), -Math.sin(a), 16 * B * st, 3.6 * B, 2 * Math.sin(t * 9), N, 3, H, LAYERS, 0.6, 1.4);   /* the tongue streaming behind */
        flameBall(p, 0, 0, a, 4.2 * B, t, FIRE, 1.2 * st);
        p.glow(0, 0, 16 * B, FIRE[4], 0.55);
        if (crit) { p.glow(0, 0, 6 * B, WHITE, 0.5); sparkle(p, 0, 0, 4 + 2 * Math.sin(t * 30), WHITE, FIRE[6], 0.7); }
      },
    };
  },
};

/* ---- the ice shard: a pale-blue crystal, frost specks and cold mist left behind, a glint on its point ---- */
export function iceCrystal(p, x, y, a, B, t = 0) {
  const L = 6 * B, T = -8 * B * stretchOf(t), W = 2.8 * B;
  shape(p, x, y, a, [T, L, -W, W], (u, v) => {
    if (u > L || u < T) return 0;
    const w = u >= 0 ? W * (1 - u / L) : W * (1 - u / T), av = Math.abs(v);
    if (av > w) return 0;
    return av < 0.6 ? ICE[7] : v < 0 ? ICE[6] : u > 0 ? ICE[4] : ICE[3];
  }, ICE[1]);
}
/* Dec 15, the Cold Mage: "a big ice lance that leaves a cold trail and shatters on hit". The library's Ice lance
   (ice/ice-lance.js) turned to where it flies: a faceted spear (a white top edge, a lit facet, a bright ridge, a cool
   underside, a dark rim) with a pulse of light running down it, rings of cold air sliding back off its point, frost
   puffs and tumbling crystals left hanging behind, a ribbon of cold light. A critical one (aim.crit) is a third longer,
   with more frost and a glint on its point. */
function lanceAt(p, a, L, H, pulse, glint) {
  const T = Math.min(16, L * 0.5), half = x => (x > -T ? H * (-x / T) + 0.3 : x < -L + 3 ? H * (0.7 + 0.3 * ((x + L) / 3)) : H);
  shape(p, 0, 0, a, [-L - 1, 1, -H - 2, H + 2], (x, y) => {
    if (x > 0 || x < -L) return 0;
    const h = half(x);
    if (Math.abs(y) > h + 0.5) return Math.abs(y) < h + 1.5 ? ICE[1] : 0;
    const v = y / Math.max(0.5, h);
    if (x > -1.5) return WHITE;
    if (v > -0.3 && v < 0.35 && Math.abs(x - pulse) < 2.5) return WHITE;
    if (v < -0.3 && Math.abs(x - glint) < 1) return WHITE;
    return v < -0.72 ? WHITE : v < -0.36 ? ICE[6] : v < -0.18 ? ICE[7] : v < 0.38 ? ICE[4] : v < 0.78 ? ICE[2] : ICE[1];
  });
}
export const ICESHARD = {
  meta: SHOT_META('Ice lance', ICE),
  create(o) {
    const crit = !!(o.aim && o.aim.crit), more = crit ? 2 : 1;
    const R = new Rng(o.seed), B = bigOf(o) * 1.3 * (crit ? 1.25 : 1), w = new Wake(o, R, [ICE[7], ICE[6], ICE[4], ICE[2]]), L = Math.min(48, 30 * B), HH = 3.5 * B;
    w.ps.haze = ICE[4];
    let t = 0;
    return {
      update(dt) {
        t += dt; w.step(dt);
        if (t < GATHER) return;
        const a = aimOf(o);
        for (let i = w.count(dt, 0.35 * more, 20 * more); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(0, L), R.range(-2.5, 2.5))); w.ps.spawn(P.VAPOUR, x, y, R.range(-6, 6), R.range(-6, 4), R.range(0.35, 0.6), R.pick([ICE[5], ICE[6]]), R.range(1.5, 3) * B); }   /* frost peeling off into puffs */
        for (let i = w.count(dt, 0.25 * more, 14 * more); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(6, L), R.range(-3, 3))), b = R.range(0, TAU), v = R.range(10, 35); w.ps.spawn(P.FLAKE, x, y, Math.cos(b) * v, Math.sin(b) * v + 10, R.range(0.4, 0.6), R.pick([ICE[5], ICE[6], ICE[7]]), R.range(1, 2)); }   /* crystals shed */
      },
      drawBack(p) {
        w.ps.draw(p, 'back');
        if (t < GATHER) return;
        const a = snapAng(aimOf(o)), [bx, by] = along(a, -L - 50 * B, 0);
        p.glowLine(bx, by, 0, 0, 12 * B, ICE[4], 0.25);   /* the cold light trailing behind */
      },
      draw(p) {
        if (t < GATHER) { gather(p, t, ICE[6], ICE[4], ICE[4]); return; }
        w.ps.draw(p, 'front');
        const a = snapAng(aimOf(o)), ph = (t / 0.8) % 1;
        for (let i = 0; i < 3; i++) {   /* rings of cold air sliding back off the point, the near arc bright */
          const q = (ph * 3 + i / 3) % 1, x = -4 - q * (L + 16), ry = (4.5 + q * 7) * B / 1.2, rx = 1.2 + q * 2.6;
          if (q > 0.8) continue;
          for (let k = 0; k < 32; k++) {
            const an = k / 32 * TAU, u = x + Math.cos(an) * rx, v = Math.sin(an) * ry;
            if (Math.abs(v) < HH + 1 && u > -L - 2) continue;
            const [px, py] = along(a, u, v); p.dot(px, py, Math.cos(an) > 0 ? (q < 0.35 ? WHITE : ICE[6]) : ICE[4], 1 - q);
          }
        }
        const pulse = -L + ((ph * 2) % 1) * (L + 6), glint = -((ph * 2 + 0.5) % 1) * L * 1.2;
        lanceAt(p, a, L, HH, pulse, glint);
        p.glow(0, 0, 8 * B, WHITE, 0.4); p.glow(...along(a, -L * 0.4, 0), 20 * B, ICE[3], 0.2);
        if (crit) sparkle(p, 0, 0, 4 + 2 * Math.sin(t * 30), WHITE, ICE[6], 0.8);
      },
    };
  },
};

/* ---- the spark: a zigzag of lightning re-struck every picture, jittering sideways, sparks spat behind ---- */
/* Dec 15, the Lightning Mage: bigger and brighter, forks crackling off it and a trail of sparks and motes left buzzing
   behind; a critical one (aim.crit) bigger again with a white heart and twice the sparks. */
export const ZAP = {
  meta: SHOT_META('Spark', SPARK),
  create(o) {
    const crit = !!(o.aim && o.aim.crit), more = crit ? 2 : 1;
    const R = new Rng(o.seed), B = bigOf(o) * 1.5 * (crit ? 1.3 : 1), w = new Wake(o, R, ['#ffffff', '#ece0ff', '#b08af0', '#5a3a8a']);
    let t = 0;
    return {
      update(dt) {
        t += dt; w.step(dt);
        if (t < GATHER) return;
        for (let i = w.count(dt, 0.3 * more, 20 * more); i > 0; i--) { const [x, y] = w.on(0, 0), b = R.range(0, TAU), v = R.range(40, 90); w.ps.spawn(P.SPARK, x, y, Math.cos(b) * v, Math.sin(b) * v, R.range(0.12, 0.3), R.pick([WHITE, SPARK[5]]), 1); }
        for (let i = w.count(dt, 0.15 * more, 10 * more); i > 0; i--) { const [x, y] = w.on(R.range(-3, 3), R.range(-3, 3)); w.ps.spawn(P.MOTE, x, y, R.range(-10, 10), R.range(-10, 10), R.range(0.25, 0.45), R.pick([SPARK[4], SPARK[5], SPARK[6]]), 1); }
      },
      drawBack(p) { w.ps.draw(p, 'back'); },
      draw(p) {
        if (t < GATHER) { gather(p, t, SPARK[6], SPARK[4], SPARK[4]); return; }
        const a = aimOf(o), f = Math.floor(t * 30), r = rng(o.seed, 4, f), jit = (f % 2 ? 1.5 : -1.5) * B;   /* it jitters sideways */
        const [ax, ay] = along(a, -14 * B * stretchOf(t), jit), [bx, by] = along(a, 4 * B, -jit * 0.5);
        const path = bolt(r, ax, ay, bx, by, { jag: 0.35, depth: 3 });
        for (let i = 1; i < path.length; i++) {
          const [x0, y0] = path[i - 1], [x1, y1] = path[i];
          p.glowLine(x0, y0, x1, y1, 7, SPARK[3], 0.35);
          p.line(x0 + 1, y0, x1 + 1, y1, SPARK[2]); p.line(x0, y0 + 1, x1, y1 + 1, SPARK[4]);
          p.line(x0, y0, x1, y1, i > path.length / 2 ? WHITE : SPARK[5]);
        }
        for (const fk of forks(r, path, { count: 2 * more, len: 7 * B, spread: 1.1 })) for (let i = 1; i < fk.length; i++) p.line(fk[i - 1][0], fk[i - 1][1], fk[i][0], fk[i][1], SPARK[5]);   /* forks crackling off it */
        w.ps.draw(p, 'front');
        p.glow(bx, by, 11 * B, SPARK[4], 0.5); p.circle(Math.round(bx), Math.round(by), Math.max(1, Math.round(1.6 * B)), WHITE);   /* a ball of light at its head */
        if (crit) { p.glow(bx, by, 6 * B, WHITE, 0.5); sparkle(p, bx, by, 4 + 2 * Math.sin(t * 30), WHITE, SPARK[6], 0.8); }
      },
    };
  },
};

/* ---- a bottle (the Alchemist's and the Toxicologist's): round glass, a neck, a cork, the liquid in it, tumbling ---- */
const LIQUID = { fire: [FIRE[2], FIRE[4], FIRE[6]], toxic: [TOXIC[1], TOXIC[2], TOXIC[3]] };
export function bottle(p, x, y, a, kind, B = 1) {
  const L = LIQUID[kind] || LIQUID.fire, r = 4 * B;
  shape(p, x, y, a, [-r - 1, r + 5 * B, -r - 1, r + 1], (u, v) => {   /* u: towards the cork */
    const d = Math.hypot(u, v), av = Math.abs(v);
    if (d <= r) { if (u > r * 0.35) return GLASS[3]; if (d > r - 0.9) return GLASS[2]; return u < -r * 0.3 && v > 0 ? L[0] : v < -r * 0.3 && u > -r * 0.2 ? L[2] : L[1]; }   /* glass, the liquid, a light on it */
    if (u > r - 1 && u <= r + 2.5 * B && av <= 1.4 * B) return GLASS[3];   /* the neck */
    if (u > r + 2.5 * B && u <= r + 4.5 * B && av <= 1.4 * B) return GLASS[1];   /* the cork */
    return 0;
  }, OUT);
}
/* a see-through oval on the ground (blended, not dithered: a shadow, a splash) */
export function softOval(p, cx, cy, rx, ry, c, a) {
  for (let y = Math.floor(-ry); y <= Math.ceil(ry); y++) for (let x = Math.floor(-rx); x <= Math.ceil(rx); x++) { const d = (x / rx) ** 2 + (y / ry) ** 2; if (d <= 1) p.blend(cx + x, cy + y, c, a * (d > 0.6 ? 0.7 : 1)); }
}
/* the shadow on the ground, bigger and darker as it comes down */
function shadow(p, h, hmax, r) { const k = 1 - Math.min(1, h / (hmax || 1)); softOval(p, 0, 0, r * (0.5 + 0.5 * k), r * (0.25 + 0.25 * k), 0xff0a0a0a, 0.2 + 0.25 * k); }
const LOB_META = (name, kind) => ({ ...SHOT_META(name, FIRE, 192), options: { palette: FIRE, aim: null, seed: 1, kind } });
function makeFlask(o) {
  const R = new Rng(o.seed), B = bigOf(o), kind = (o.aim && o.aim.kind) || o.kind || 'fire', toxic = kind === 'toxic';
  const w = new Wake(o, R, toxic ? [TOXIC[4], TOXIC[3], TOXIC[2], TOXIC[1]] : ['#fff3a6', '#ffe26b', '#ff8a2a', '#c9281f']);
  w.far = 92;
  let t = 0;
  const up = () => -((o.aim && o.aim.h) || 0);
  return {
    update(dt) {
      t += dt; w.step(dt);
      if (t < GATHER) return;
      const y = up();
      if (toxic) for (let i = w.count(dt, 0.12, 8); i > 0; i--) { const [x, yy] = w.on(R.range(-2, 2), y + R.range(-2, 2)); w.bit({ x, y: yy, vx: R.range(-6, 6), vy: R.range(-4, 6), life: R.range(0.3, 0.5), r: R.chance(0.4) ? 2 : 1, move: (b, d) => { b.vy += 60 * d; } }); }
      else for (let i = w.count(dt, 0.2, 14); i > 0; i--) { const [x, yy] = w.on(R.range(-1, 1), y - 5 * B); w.ps.spawn(P.FIRE, x, yy, R.range(-5, 5), R.range(-14, -4), R.range(0.12, 0.24), 0, R.range(0.9, 1.5), 0, R.chance(0.2) ? PF.SMOKES : 0); }   /* the lit rag in its neck */
    },
    drawBack(p) { w.ps.draw(p, 'back'); },
    draw(p) {
      const h = (o.aim && o.aim.h) || 0, y = up();
      if (h > 0.5) shadow(p, h, o.aim.hmax, 7 * B);
      if (t < GATHER) { gather(p, t, toxic ? TOXIC[3] : FIRE[6], toxic ? TOXIC[2] : FIRE[4], toxic ? TOXIC[2] : FIRE[4]); return; }
      w.ps.draw(p, 'front');
      for (const b of w.bits) { const u = b.age / b.life; if (u > 0.85) { for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) p.px(b.x + dx, b.y + dy, TOXIC[3]); } else if (b.r > 1) { p.ring(b.x, b.y, 2, 1, TOXIC[2], 0.9); p.px(b.x - 1, b.y - 1, TOXIC[4]); } else p.px(b.x, b.y, TOXIC[2]); }
      p.glow(0, y, 9 * B, toxic ? TOXIC[2] : FIRE[4], 0.3);
      bottle(p, 0, y, snapAng(-Math.PI / 2 + t * 7), kind, B);   /* tumbling slowly: a heavy thing */
    },
  };
}
export const FLASK = { meta: LOB_META('Bottle', 'fire'), create: makeFlask };

/* ---- Hellfire: a dark-red meteor lobbed high, trailing flame and smoke, its shadow coming in under it ---- */
export const METEOR = {
  meta: LOB_META('Hellfire', 'fire'),
  create(o) {
    const R = new Rng(o.seed), B = bigOf(o), w = new Wake(o, R, ['#fff3a6', '#ffe26b', '#ff8a2a', '#c9281f']);
    w.far = 92;
    let t = 0, last = 0, vy = 0;
    return {
      update(dt) {
        t += dt;
        const h = (o.aim && o.aim.h) || 0;
        vy = dt > 0 ? (last - h) / dt : 0; last = h;   /* how fast it climbs or falls in the frame */
        w.step(dt);
        if (t < GATHER) return;
        for (let i = w.count(dt, 0.4, 30); i > 0; i--) { const x = R.range(-2, 2), y = -h + R.range(-2, 2); w.ps.spawn(P.FIRE, x, y, R.range(-8, 8), -vy * 0.3 + R.range(-10, 4), R.range(0.2, 0.35), 0, R.range(1.6, 2.6) * B, 0, R.chance(0.35) ? PF.SMOKES | PF.BIG : 0); }
      },
      drawBack(p) { w.ps.draw(p, 'back'); },
      draw(p) {
        const h = (o.aim && o.aim.h) || 0, m = o.aim || {};
        if (h > 0.5) shadow(p, h, o.aim.hmax, 9 * B);
        if (t < GATHER) { gather(p, t, HELL[6], HELL[4], HELL[4]); return; }
        w.ps.draw(p, 'front');
        const dir = Math.atan2((m.vy || 0) + vy, (m.vx || 0) || Math.cos(aimOf(o)));   /* it points along its curve: the ground's motion and its climb or fall */
        flameBall(p, 0, -h, snapAng(dir), 5 * B, t, [HELL[0], HELL[1], HELL[2], HELL[3], HELL[4], HELL[4], HELL[5], HELL[6]], 1.6);
        p.glow(0, -h, 16 * B, HELL[4], 0.5);
      },
    };
  },
};

/* ---- the Mage's Fusion orb: the fusion bolt big, in a glow that pulses through its three colours ---- */
export const ORB_TINTS = [FIRE[4], ICE[4], SPARK[4]];

/* ---- the swarm of locusts: a buzzing cloud of little bodies circling over the path, wings flickering, a sickly haze ---- */
const LOCUST = H('#1a240c #3a4a14 #6a8a2a #a8c84a');
export const SWARM = {
  meta: { ...SHOT_META('Swarm of locusts', LOCUST, 96), loop: true, duration: 2 },
  create(o) {
    const R = new Rng(o.seed), bugs = Array.from({ length: 26 }, () => ({ r: R.range(4, 22), ph: R.range(0, TAU), sp: R.range(3, 7) * R.sign(), y: R.range(-14, 4), wob: R.range(0, TAU) }));
    let t = 0;
    return {
      update(dt) { t += dt; },
      draw(p) {
        p.glow(0, -6, 26, LOCUST[2], 0.18);
        for (const b of bugs) {
          const a = b.ph + t * b.sp, x = Math.cos(a) * b.r + Math.sin(t * 9 + b.wob) * 1.5, y = -6 + b.y * 0.6 + Math.sin(a * 1.3) * b.r * 0.45;
          const wing = Math.floor(t * 30 + b.wob * 3) % 2;   /* the wings, a blur every other picture */
          p.px(x, y, LOCUST[0]); p.px(x + (Math.cos(a) > 0 ? -1 : 1), y, LOCUST[1]);
          if (wing) { p.px(x, y - 1, LOCUST[3]); p.px(x + (Math.cos(a) > 0 ? -1 : 1), y - 1, LOCUST[3]); }
        }
      },
    };
  },
};

/* ---- the landings ---- */
/* the fireball bursts into flame: a flash, a ball of fire puffs, embers flying with the blow, smoke rising */
export function flames(ps, R, d, n, sp, S = 1, smoke = 0.3) {
  for (let i = 0; i < n; i++) { const a = d + R.range(-1.8, 1.8), v = R.range(sp * 0.3, sp); ps.spawn(P.FIRE, Math.cos(a) * 2, Math.sin(a) * 2, Math.cos(a) * v, Math.sin(a) * v - 10, R.range(0.25, 0.45), 0, R.range(1.8, 3) * S, 0.03, R.chance(smoke) ? PF.SMOKES : 0); }
  for (let i = 0; i < n; i++) { const a = d + R.range(-1.2, 1.2), v = R.range(60, 130); ps.spawn(P.EMBER, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 30, R.range(0.35, 0.6), 0, R.range(1, 2), 0.03); }
}
export const FIRE_HIT = {
  meta: { ...HIT_META('Fireball bursts', FIRE, 0.6) },
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o), ps = new Particles({ rng: R, sparks: ['#fff3a6', '#ffe26b', '#ff8a2a', '#c9281f'] }), lights = new Lights();
    lights.add(0, 0, 30, FIRE[4], 0.6, 0.35);
    flames(ps, R, d, 8, 70, 1, 0);
    return {
      update(dt) { ps.update(dt); lights.update(dt); },
      draw(p, tt) {
        contact(p, tt, d, FIRE[5]);
        const u = (tt - 0.02) / 0.28;
        if (u > 0 && u < 1) p.ring(0, 0, 3 + 13 * ease.outCubic(u), Math.max(1, 2 * (1 - u)), u < 0.3 ? FIRE[7] : FIRE[4], 1.1 - u);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
/* the ice shard shatters: a flash, shards of ice flying and falling, frost flakes, a puff of cold mist */
export const ICE_HIT = {
  meta: HIT_META('Ice shatters', ICE, 0.75),
  create(o) {
    /* Dec 15: the lance shatters: a white flash, the lance's shards flung out tumbling and falling, frost flakes and a
       puff of cold mist, a ring of frost cracking out. o.crit: much bigger, more shards and a star. */
    const Z = o.crit ? 1.6 : o.big ? 1.2 : 1, N = o.crit ? 2 : 1;
    const R = new Rng(o.seed), d = dirOf(o), ps = new Particles({ rng: R, haze: ICE[4] }), lights = new Lights();
    lights.add(0, 0, 30 * Z, ICE[4], 0.6, 0.3); lights.add(0, 0, 14 * Z, WHITE, 0.8, 0.08);
    for (let i = 0; i < 18 * N; i++) { const a = R.range(0, TAU), v = R.range(40, 130) * Z; ps.spawn(P.FLAKE, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.4, 0.7), R.pick([ICE[5], ICE[6], ICE[7]]), R.range(1, 2.2), 0.03); }
    for (let i = 0; i < 5 * N; i++) ps.spawn(P.VAPOUR, R.range(-4, 4), R.range(-4, 4), R.range(-14, 14), R.range(-14, 0), R.range(0.4, 0.6), ICE[6], R.range(3, 6) * Z, 0.03);
    const bits = Array.from({ length: 9 * N }, (_, i) => { const a = d + (i / (9 * N) - 0.5) * 4.4 + R.range(-0.3, 0.3), v = R.range(70, 150) * Z; return { x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 40, a: R.range(0, TAU), life: R.range(0.35, 0.6), s: R.range(0.5, 0.8) }; });
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); lights.update(dt); if (t > 0.04) for (const b of bits) { b.vy += 280 * dt; b.vx -= b.vx * 2.5 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += 11 * dt; } },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p, tt) {
        contact(p, tt, d, ICE[5]);
        if (tt < 0.08) p.glow(0, 0, 18 * Z, WHITE, 0.8 * (1 - tt / 0.08));
        const u = (tt - 0.03) / 0.3;
        if (u > 0 && u < 1) { const r = (4 + 16 * ease.outCubic(u)) * Z; for (let i = 0; i < 28; i++) { const a = i / 28 * TAU; if ((i * 7) % 5 === 0) continue; p.dot(Math.cos(a) * r, Math.sin(a) * r, u < 0.3 ? WHITE : ICE[6], 1 - u); } }
        if (o.crit && tt > 0.02 && tt < 0.2) { const k = 1 - (tt - 0.02) / 0.18; sparkle(p, 0, 0, 16 * k + 4, WHITE, ICE[6], k); }
        for (const b of bits) if (tt > 0.04 && tt - 0.04 < b.life) iceCrystal(p, b.x, b.y, snapAng(b.a), b.s * Math.min(Z, 1.3), 1);
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
/* a bottle smashes (o.kind fire or toxic; o.big for the lobbed ones and Hellfire): glass flying, then fire, or a green
   splash of drops and bubbles that pop */
export const SPLASH = {
  meta: { ...HIT_META('Bottle smashes', FIRE, 0.85), options: { palette: FIRE, dir: null, seed: 1, kind: 'fire', big: false, glass: true } },
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o), S = o.big ? 1.5 : 1, toxic = o.kind === 'toxic';
    const ps = new Particles({ rng: R, sparks: toxic ? [TOXIC[4], TOXIC[3], TOXIC[2], TOXIC[1]] : ['#fff3a6', '#ffe26b', '#ff8a2a', '#c9281f'] }), lights = new Lights();
    lights.add(0, 0, 32 * S, toxic ? TOXIC[2] : FIRE[4], 0.55, 0.4);
    if (toxic) {
      for (let i = 0; i < 4; i++) ps.spawn(P.SMOKE, R.range(-4, 4), R.range(-3, 2), R.range(-10, 10), -R.range(4, 12), R.range(0.5, 0.75), TOXIC[1], R.range(2.5, 4) * S, 0.03);
      for (let i = 0; i < 10; i++) { const a = R.range(Math.PI, TAU), v = R.range(50, 110) * S; ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.3, 0.5), TOXIC[3], 1, 0.03); }
    } else { flames(ps, R, -Math.PI / 2, Math.round(9 * S), 60 * S, S, 0); for (let i = 0; i < 3; i++) ps.spawn(P.SMOKE, R.range(-5, 5), R.range(-6, 0), R.range(-8, 8), -R.range(8, 16), R.range(0.45, 0.65), 0, R.range(2.5, 3.5) * S, R.range(0.1, 0.2)); }
    const glass = o.glass ? Array.from({ length: 5 }, () => { const a = R.range(Math.PI * 1.1, Math.PI * 1.9), v = R.range(60, 120); return { x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: R.range(0.3, 0.45) }; }) : [];
    const bubbles = toxic ? Array.from({ length: 7 }, () => ({ x: R.range(-10, 10) * S, y: R.range(-3, 3), d: R.range(0.05, 0.4), r: R.chance(0.5) ? 2 : 1 })) : [];
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); lights.update(dt); for (const g of glass) { g.vy += 300 * dt; g.x += g.vx * dt; g.y += g.vy * dt; } },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p, tt) {
        contact(p, tt, d, toxic ? TOXIC[3] : FIRE[5]);
        const u = (tt - 0.02) / 0.3;
        if (u > 0 && u < 1) softOval(p, 0, 0, (4 + 14 * ease.outCubic(u)) * S, (2 + 6 * ease.outCubic(u)) * S, toxic ? TOXIC[1] : FIRE[3], 0.55 * (1 - u));   /* the splash spreading on the ground */
        for (const g of glass) if (tt < g.life) { p.px(g.x, g.y, GLASS[3]); p.px(g.x + 1, g.y, GLASS[2]); }
        for (const b of bubbles) { const k = (tt - b.d) / 0.3; if (k < 0 || k > 1) continue; const y = b.y - k * 6; if (k > 0.8) { for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) p.px(b.x + dx, y + dy, TOXIC[3]); } else if (b.r > 1) { p.ring(b.x, y, 2, 1, TOXIC[2]); p.px(b.x - 1, y - 1, TOXIC[4]); } else p.px(b.x, y, TOXIC[3]); }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
export { FIRE_RAMP };
