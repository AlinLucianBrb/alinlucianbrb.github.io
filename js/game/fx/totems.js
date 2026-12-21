/* The Totemist's totems (Dec 19 notes: "create totems that attack, each totem attacks with its element"; "Ultimate needs new
   effects for the area of effect, each totem creating an unique pulse related to its element"), after the library's Fire ring
   (its flame tongues), Frost nova and Ice spikes (the jagged blades) and Chain lightning:
   - PLANT: a totem slams into the road: dust and stones, then its element wakes in it.
   - FIRE_JET: the flame totem spits a tongue of fire that races across to its target.
   - FROST_RING: the frost totem breathes out a thin ring of cold to its reach (twice a second, so it stays light). Not
     used since Dec 21 ("cold totem attack doesn't look that good, needs a new look"): FROST_JET.
   - FROST_JET (Dec 21): the frost totem's own jet, the fire jet's twin in ice: a stream of cold with a white core and
     shards along it races to its target, flakes thrown off it, a puff of frost where it lands.
   - TOTEM_SCORCH, TOTEM_RIME (Dec 21): what the fire and frost totems leave on an enemy, built like the lightning totem's crackle that
     he likes (storms.js JOLT, stay): a squashed flash, then the element crawling over it, then gone. scorch: flame tongues
     licking over it, embers rising; rime: frost shards snapping up round its feet, glints, flakes. Both as quick as the crackle.
   - SURGE: one pulse of the ultimate, out to exactly its reach (R): kind 'flame': a wall of fire rolling out; 'frost': ice
     blades bursting up ring after ring; 'storm': a ring of lightning with forks thrown out from the totem. Dec 21 ("fire and
     cold look really bad but lightning looks amazing"): fire and frost now follow the lightning's shape: one ring at the
     edge, and streams of their element thrown out to it from the totem (no rings in between). Played in two
     parts, 'back' on the floor under the figures and 'front' over them. n: 0, 1, 2 (the last is the strongest).
   (The storm totem's lightning is CHAIN_BOLT and JOLT, storms.js.)
   Disney's rules: light draws in to the totem before each pulse (anticipation); tongues, blades and the totem itself shoot past
   their height and settle (squash and stretch); embers, melting ice and stray sparks stay behind the front (follow-through);
   fire rolls, ice snaps up and holds, lightning is instant (timing); embers and shards fly on curves (arcs). */
import { Particles, Lights, P, Rng, rng, rand, clamp, ease, smooth, sparkle, flare, bolt, mix, fit, tileFbm, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG, CRIT_MORE } from './crit-look.js';
import { tape } from './hunters-ult.js';
import { smallFire, flatFire, FLAME } from './small-fire.js';
import { band } from '../../vendor/pixelfx/core/sim.js';
import { LAYERS as F_LAYERS, BACK_LAYERS as F_BACK, simDraw } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { noiseFor, flameTongue, flameBlade } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { blade, snowflake, flakeDesign } from '../../vendor/pixelfx/fx/ice/_lib.js';
import { stoneShape, drawRock } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { FIRE, ICE } from './shots.js';
import { drawBolt, ramp } from './lightning.js';
import { EARTH } from './pillar.js';
import { softRing, wideDisc, eachBand } from './wide.js';

const HOT = [...FIRE].reverse(), COLD = [...ICE].reverse(), N = noiseFor(0), noiseAt = t => (rate, seed, off) => N(t, rate, seed, off);
export const STORM_TOTEM = '#ffd84a';
const VOLT = ramp(STORM_TOTEM), LOOK = { flame: [FIRE[4], FIRE[6]], frost: [ICE[4], ICE[6]], storm: [VOLT[1], VOLT[2]] };

/* a jet of fire or cold along at(u) (0: its mouth, 1: where it lands), L px long, drawn from tail to head (shares of the
   way): the library's ragged flame blades (fire/_lib.js) in its colours H, a glow behind, swelling in the middle (Dec 21:
   the fire jet he likes; the frost jet and the surge's streams are the same thing) */
function jet(p, at, L, head, tail, t, Z, H, glowC, s0, n) {
  if (tail >= 1 || head <= tail) return;
  const [hx, hy] = at(head); p.glowLine(...at(tail), hx, hy, 14 * Z, glowC, 0.45);
  for (let u = tail; u < head; u += 7 / L) {
    const [x, y] = at(u), [x2, y2] = at(Math.min(1, u + 0.02)), d = Math.hypot(x2 - x, y2 - y) || 1, w = (4 + 2.4 * Math.sin(u * 9 - t * 36)) * Z * (0.6 + 0.4 * Math.sin(Math.PI * clamp((u - tail) / (head - tail || 1))));
    flameBlade(p, x, y, (x2 - x) / d, (y2 - y) / d, 15 * Z, w, 2 * Math.sin(u * 14 + t * 30), n, s0 + Math.floor(u * 40), H, undefined, 0.7, 1.6);
  }
}

export const PLANT_DROP = 0.14;   /* it falls for this long (kit-art.js draws the fall) */
export const PLANT = {
  meta: { name: 'Totem planted', size: [130, 130], origin: [65, 92], duration: 0.95, loop: false, fps: 30, options: { kind: 'flame', seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), L = LOOK[o.kind] || LOOK.flame, ps = new Particles({ rng: R, sparks: [WHITE, L[1], L[0]] }), lights = new Lights();
    const rocks = Array.from({ length: 7 }, () => { const a = R.range(0, TAU), v = R.range(20, 60); return { x: 0, y: 0, h: 1, vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.6, vh: R.range(70, 150), s: R.range(1.6, 3), a: R.range(0, TAU), va: R.range(-12, 12), pts: stoneShape(R, 6) }; });
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit && t >= PLANT_DROP) {
          hit = true; lights.add(0, -30, 34, L[0], 0.7, 0.4);
          for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, v = R.range(30, 60); ps.spawn(P.DUST, Math.cos(a) * 6, Math.sin(a) * 4, Math.cos(a) * v, Math.sin(a) * v * 0.6 - 3, R.range(0.35, 0.6), R.pick([EARTH[5], EARTH[6], EARTH[4]]), R.range(3, 5)); }
          for (let i = 0; i < 12; i++) { const a = R.range(-2.6, -0.5), v = R.range(40, 130); ps.spawn(o.kind === 'frost' ? P.FLAKE : P.SPARK, R.range(-6, 6), -R.range(16, 46), Math.cos(a) * v, Math.sin(a) * v, R.range(0.3, 0.6), L[1], R.range(1, 2), 0.06); }
        }
        if (hit) for (const k of rocks) {
          if (k.rest) continue;
          k.x += k.vx * dt; k.y += k.vy * dt; k.vh -= 620 * dt; k.h += k.vh * dt; k.a += k.va * dt;
          if (k.h <= 0) { k.h = 0; if (k.vh < -70) { k.vh *= -0.3; k.vx *= 0.5; k.vy *= 0.5; } else k.rest = true; }
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (hit) { const u = clamp((t - PLANT_DROP) / 0.3); if (u < 1) p.ellipse(0, 0, 8 + 26 * ease.outCubic(u), 5 + 14 * ease.outCubic(u), EARTH[6], 0.4 * (1 - u)); }
        ps.draw(p, 'back');
      },
      draw(p) {
        if (!hit) return;
        const al = clamp((0.95 - t) / 0.25), s = t - PLANT_DROP;
        for (const k of rocks) drawRock(p, k.x, k.y - k.h - k.s, k.s, k.a, k.pts, EARTH, al);
        if (s < 0.16) { p.ellipse(0, 0, 24 * (1 - s / 0.2), 5, s < 0.05 ? WHITE : EARTH[7]); sparkle(p, 0, -34, 12 * (1 - s / 0.16) + 2, WHITE, L[1], 1); }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

export const FIRE_JET = {
  meta: { name: 'Fire jet', size: [64, 64], origin: [32, 32], duration: 0.6, loop: false, fps: 30, options: { x2: 60, y2: 0, crit: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), ps = new Particles({ rng: R, sparks: [FIRE[7], FIRE[5], FIRE[4]] }), L = Math.hypot(o.x2, o.y2) || 1, ux = o.x2 / L, uy = o.y2 / L, Z = o.crit ? 1.4 * CRIT_BIG : 1.4, s0 = o.seed % 50, sag = Math.min(14, L * 0.12);
    const at = u => [o.x2 * u, o.y2 * u - Math.sin(u * Math.PI) * sag];
    let t = 0;
    return {
      update(dt) {
        t += dt; ps.update(dt);
        if (t < 0.28) for (let i = 0; i < 3 * Z; i++) { const [x, y] = at(R.range(clamp((t - 0.12) / 0.2), clamp(t / 0.07))); ps.spawn(P.SPARK, x, y, ux * 40 + R.range(-30, 30), uy * 40 - R.range(10, 50), R.range(0.2, 0.45), FIRE[5]); }
      },
      draw(p) {
        const n = noiseAt(t), head = ease.outQuad(clamp(t / 0.07)), tail = ease.inQuad(clamp((t - 0.14) / 0.2));
        if (t < 0.12) { p.glow(0, 0, 18 * Z, FIRE[5], 0.8); p.circle(0, 0, 4 * Z * (1 - t / 0.14), FIRE[7]); }   /* it flares in the totem's mouth */
        if (tail < 1) {
          for (let u = tail; u < head; u += 7 / L) {
            const [x, y] = at(u), w = (4 + 2.6 * Math.sin(u * 9 - t * 40)) * Z * (0.6 + 0.4 * Math.sin(Math.PI * clamp((u - tail) / (head - tail || 1))));
            flameBlade(p, x, y, ux, uy, 15 * Z, w, 2 * Math.sin(u * 14 + t * 30), n, s0 + Math.floor(u * 40), HOT, undefined, 0.7, 1.6);
          }
          const [hx, hy] = at(head); p.glowLine(...at(tail), hx, hy, 14 * Z, FIRE[4], 0.45); if (t < 0.1) p.circle(hx, hy, 5 * Z, FIRE[7]);
        }
        ps.draw(p, 'front');
      },
    };
  },
};

/* the cold totem's breath (Dec 21: "the cold totem attack is better, but it lost its originality doing aoe in a circle"):
   it hits everything in its reach at once, so it is a circle again, now drawn like the surge's edge (the ragged blades of
   the fire library in cold colours) instead of a thin ring: the cold drawn in, a band of it bursting out past the reach and
   settling back on it, flakes thrown out, frost left on the ground. o.R: its reach (effect px) */
/* Dec 21: built from the library's Snowflake burst (fx/ice/snowflake-burst.js), which he picked ("I really like the
   snowflake burst, can we transform that into our totem nova?"). Its recipe, kept: the cold gathers (streaks spiral in, a
   tiny flake spins up, brighter), a white flash with a flare and a ring of frost, crisp six-armed snowflakes spinning out,
   twinkling, landing and melting into a sparkling smear. Changed for the totem: it pops at the totem's head and is quick
   (it breathes twice a second), the ring runs out along the ground to the totem's reach (it hits everything inside), and
   the flakes fly out on arcs to the edge of the reach and land there. o.R: its reach (effect px) */
const SNOW = ['#151a3d', '#212f6b', '#2c58aa', '#3a8bd8', '#62c8f4', '#a6ecff', '#dcfbff', '#ffffff'];   /* the burst's own palette */
export const TOTEM_NOVA = {
  meta: { name: 'Totem frost nova', size: [200, 200], origin: [100, 100], duration: 0.85, loop: false, fps: 30, options: { R: 70, crit: false, count: 7, seed: 1 } },
  create(o) {
    const C = fit(SNOW, 8), R = new Rng(o.seed), r = o.R || 70, Z = o.crit ? CRIT_BIG : 1, CY = -24, POP = 0.1;
    const ps = new Particles({ rng: R, ground: () => 0, sparks: [C[7], C[6], C[5], C[4]], haze: C[5] }), lights = new Lights();
    const SIZES = [2, 0, 1, 0, 2, 0, 1, 0, 1], n = Math.round((o.count || 7) * (o.crit ? CRIT_MORE * 0.6 : 1));
    const flakes = Array.from({ length: n }, (_, i) => {
      const z = SIZES[i % SIZES.length], fr = (z === 2 ? R.range(5.5, 7) : z === 1 ? R.range(4, 5) : R.range(2.5, 3.2)) * Z, a = i / n * TAU + R.range(-0.25, 0.25);
      return { a, d: r * R.range(0.75, 1), r: fr, rot: R.range(0, TAU), w: R.sign() * R.range(8, 14), arc: R.range(10, 22), fly: R.range(0.34, 0.44), design: flakeDesign(R), tw0: R.range(0.05, 0.25), popped: false };
    });
    const MELT = 0.25;
    let t = 0, popped = false;
    const where = f => {   /* along an arc from the totem's head down to the ground at the edge of the reach */
      const u = clamp((t - POP) / f.fly), e = ease.outCubic(u);
      return [Math.cos(f.a) * f.d * e, Math.sin(f.a) * f.d * e + CY * (1 - e) - Math.sin(Math.PI * u) * f.arc, u];
    };
    return {
      update(dt) {
        t += dt;
        if (t < POP - 0.02 && R.chance(0.9)) {   /* the cold gathers: streaks of frost spiral in to the totem's head */
          const a = R.range(0, TAU), D = R.range(16, 30), T = R.range(0.07, 0.09), v = (D * 3) / (Math.exp(3 * T) - 1);
          ps.spawn(P.STREAK, Math.cos(a) * D, CY + Math.sin(a) * D, -Math.cos(a) * v, -Math.sin(a) * v, T, R.chance(0.5) ? C[6] : C[5]);
        }
        if (!popped && t >= POP) {
          popped = true; lights.add(0, CY, 36 * Z, WHITE, 0.8, 0.08); lights.add(0, 0, r * 0.9, C[4], 0.4, 0.4);
          for (let i = 0; i < 14 * Z; i++) { const a = R.range(0, TAU), sp = R.range(80, 150); ps.spawn(P.MOTE, 0, CY, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.2, 0.4), R.chance(0.5) ? C[6] : C[5], R.range(0.6, 1)); }
          for (let i = 0; i < 8 * Z; i++) { const a = R.range(0, TAU), d = R.range(0.3, 1) * r; ps.spawn(P.STAR, Math.cos(a) * d, Math.sin(a) * d, 0, -R.range(2, 6), R.range(0.25, 0.5), R.chance(0.5) ? WHITE : C[6], R.range(0.8, 2), R.range(0.1, 0.4)); }
        }
        for (const f of flakes) if (!f.popped && t > POP + f.fly + MELT - 0.06) {   /* a melted flake goes out with a glint */
          f.popped = true; const [x, y] = where(f); ps.spawn(P.STAR, x, y - 1, R.range(-5, 5), -R.range(2, 8), R.range(0.2, 0.35), R.chance(0.5) ? WHITE : C[6], R.range(0.8, 1.5));
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {   /* the ring of frost running out along the ground to the reach, and the cold light left inside it */
        const q = t - POP; if (q < 0) return;
        const e = ease.outCubic(clamp(q / 0.32)), rr = 6 + (r - 6) * e, fade = 1 - smooth(0.3, 0.7, q);
        p.glow(0, 0, rr, C[4], 0.22 * fade);
        p.ring(0, 0, rr, Math.max(1, 2.6 * (1 - e) + 1), q < 0.06 ? WHITE : q < 0.18 ? C[6] : C[5], fade);
        p.glowRing(0, 0, rr, 5, C[5], 0.45 * fade);
      },
      draw(p) {
        if (t < POP) { const k = t / POP; snowflake(p, 0, CY, 1 + 3 * k * k, t * 30, flakes[0].design, C, { hot: k }); p.glow(0, CY, 6 + 12 * k, C[5], 0.3 + 0.4 * k); }   /* a tiny flake spins up */
        const q = t - POP;
        if (q >= 0 && q < 0.26) { if (q < 0.06) p.circle(0, CY, 5 * (1 - q / 0.06) + 1, WHITE); flare(p, 0, CY, 22 * Z * Math.pow(Math.max(0, 1 - q / 0.22), 1.5), 1 - q / 0.22, C); }   /* the pop */
        if (popped) for (const f of flakes) {
          const [x, y, u] = where(f), age = q - f.fly;
          if (age > MELT) continue;
          if (age >= 0) {   /* landed: a sparkling smear on the ground that shrinks away */
            const L = Math.max(1, Math.round(f.r * 1.2 * (1 - age / MELT)));
            for (let i = -L; i <= L; i++) p.px(x + i, y, Math.abs(i) === L ? C[5] : i === 0 ? WHITE : C[6]);
            p.glow(x, y, 3 + L, C[4], 0.3); continue;
          }
          const sz = f.r * Math.min(1, ease.outBack(clamp(q / 0.1), 2)), tw = Math.max(0, Math.sin((q - f.tw0) / 0.2 * TAU)) ** 8 * (q > f.tw0 ? 1 : 0);
          snowflake(p, x, y, sz, f.rot + f.w * q * (1 - u * 0.7), f.design, C, { hot: Math.max(tw, 1 - clamp(q / 0.08)) });
          p.glow(x, y, 5 + sz * 1.4, C[4], 0.12);
          if (tw > 0.5) flare(p, x, y, (3 + sz * 0.7) * tw, tw, C);
        }
        ps.draw(p); lights.draw(p);
      },
    };
  },
};

/* Dec 21, a second version to compare with TOTEM_NOVA: the library's Frost breath (pixel-effects fx/ice/frost-breath.js, a
   cone of icy wind) made round ("make the frost breath into a circular version that expands as our ice nova"). Its
   pieces, kept: soft frost puffs (a body, a denser low core, a lit cap while young) that billow out, swell and sink, wind
   streaks with a white head and a cool tail, snow carried along, ice crystals tumbling and glinting, a white-hot mouth.
   Changed: it is one breath out in every direction from the totem's head (not a looping cone), out to its reach. */
function puff(p, C, x, y, r, a, k, front) {
  /* Dec 21, in the game's style (as the lightning): flat steps with hard edges, no soft fall-off */
  const body = front ? C[5] : C[4], cap = front ? C[7] : C[6], flat = q => () => q;
  if (a < 0.08) return;
  p.disc(x, y, r, body, flat(Math.min(0.7, a * 0.8)));
  p.disc(x + r * 0.06, y + r * 0.12, r * 0.68, C[3], flat(Math.min(0.6, a * 0.6)));
  if (k < 0.55) p.disc(x - r * 0.25, y - r * 0.3, r * 0.45, cap, flat(Math.min(0.85, a)));
}
/* Dec 21: its colours are the frost breath's own (SNOW: the same ramp) ("closer to the frost breath") */
export const TOTEM_BREATH = {
  meta: { name: 'Totem frost breath', size: [200, 200], origin: [100, 100], duration: 0.95, loop: false, fps: 30, options: { R: 70, crit: false, seed: 1, palette: null } },
  create(o) {
    const C = fit(o.palette || SNOW, 8), R = new Rng(o.seed), r = o.R || 70, Z = o.crit ? CRIT_BIG : 1, HEAD = 0,   /* the core sits in the disc's centre */ POP = 0.06;   /* Dec 21: the surges' beats (WIND 0.06, out in 0.26, edge held to 0.46, gone by 0.75, 0.95 long), so they start and end together */   /* fit: the hex colours made the painter's own */
    /* Dec 21, closer to the frost breath: the nova is LOBES breaths (the library's cone) blown out at once all round,
       with gaps between, so it reads as broken wisps, not one grey disc; everything flies out along a lobe */
    const LOBES = 7, a0 = R.range(0, TAU), lobes = Array.from({ length: LOBES }, (_, i) => a0 + (i + R.range(-0.2, 0.2)) / LOBES * TAU), SP = Math.tan(0.21) * 2;
    const out = (n, fn, w = 0.8) => Array.from({ length: Math.round(n) }, (_, i) => fn(i, lobes[i % LOBES] + R.range(-w, w) * SP));
    /* each thing flies out from the head: d (share of the reach it gets to), life, born (s after the pop) */
    const back = out(14 * Z, (i, a) => ({ a, d: R.range(0.6, 1.05), life: R.range(0.5, 0.62), born: R.range(0, 0.06) }));
    const front = out(11 * Z, (i, a) => ({ a, d: R.range(0.45, 0.95), life: R.range(0.4, 0.55), born: R.range(0, 0.05) }));
    const streaks = out(36 * Z, (i, a) => ({ a, d: R.range(0.75, 1.1), life: R.range(0.22, 0.36), born: R.range(0, 0.3) }), 0.9);
    const snow = out(48 * Z, (i, a) => ({ a, d: R.range(0.2, 1), life: R.range(0.45, 0.65), born: R.range(0, 0.1), ph: R.range(0, TAU), c: R.chance(0.5) }));
    const ice = out(34 * Z, (i, a) => ({ a, d: R.range(0.25, 1), life: R.range(0.4, 0.6), born: R.range(0, 0.1), spin: R.range(9, 15) * R.sign(), a0: R.range(0, TAU), L: i % 4 ? R.range(1, 1.8) : R.range(1.8, 2.6) }), 2);   /* Dec 21: many small ice bits all through the ring (he asked) */
    /* Dec 21, the crit ("needs more effects and to be more impressive"), from the snowflake burst he likes: a flake
       spins up in the core as it breathes in, a star flare at the burst, the flake grows over the disc and turns away,
       a frost shockwave runs out ahead of the disc, and ice shards shoot out on arcs, stand at the edge and wink out */
    const design = o.crit ? flakeDesign(R) : null;
    const shards = o.crit ? lobes.map(a => ({ a: a + R.range(-0.15, 0.15), d: R.range(0.8, 1), L: R.range(9, 14), w: R.range(2.2, 3.2), born: R.range(0, 0.05) })) : [];
    /* Dec 21, small ice bits all through the ring (he asked): little diamond shards spread evenly over the disc, each
       pops up as the front passes it (a white flash, then its own colour), glints now and then, and winks out */
    const bits = Array.from({ length: Math.round(70 * Z) }, () => { const a = R.range(0, TAU), d = r * Math.sqrt(R.range(0.02, 0.92)); return { x: Math.cos(a) * d, y: Math.sin(a) * d, d, s: R.chance(0.3) ? 2 : 1, ph: R.range(0, 1), life: R.range(0.3, 0.42), up: R.range(4, 9) }; });
    let t = 0;
    /* where a thing is at k (0..1 of its life): out along the ground with the drag of the library's fly() (fast, then
       slowing), and down from the head's height as it goes, so it arcs and the cold sinks */
    const at = (q, k, lift = 1) => { const e = 1 - Math.pow(1 - k, 2.4), d = r * q.d * e; return [Math.cos(q.a) * d, Math.sin(q.a) * d + HEAD * lift * (1 - e) - 3 * Math.sin(Math.PI * k)]; };
    const each = (list, fn) => { for (const q of list) { const age = t - POP - q.born; if (age > 0 && age < q.life) fn(q, age, age / q.life); } };
    return {
      update(dt) { t += dt; },
      drawBack(p) {
        if (t > POP) { const k = clamp((t - POP) / 0.5); p.glow(0, 0, r * (0.3 + 0.7 * k), C[3], 0.18 * (1 - k)); }   /* the cold light on the ground */
        if (t > POP) {   /* the body of the breath (the library's gust): turbulent, see-through cold air, here a band rolling out to the reach */
          const age = t - POP, q = r * 1.15 * (1 - Math.pow(1 - clamp(age / 0.26), 3)) + 4,   /* fills out to the reach, as the surges do (its faint rim past R) */ fade = 1 - smooth(0.3, 0.66, age), S = o.seed;
          /* Dec 21, speed: the noise is worked out once a frame on a polar grid (every 2 px out, 128 steps round) and read
             back smoothly per pixel; per pixel it took ~40 ms a frame and the ultimate dropped frames */
          if (fade <= 0) return;
          const AB = 72, RS = 3, RB = Math.ceil(q / RS) + 2, NT = new Float32Array(RB * AB);
          for (let ri = 0; ri < RB; ri++) for (let ai = 0; ai < AB; ai++) NT[ri * AB + ai] = tileFbm(ri * RS * 0.055 - age * 9, ai / AB * 14 + 7, 0, 14, S, 2);
          const noiseAt = (d, ang) => {
            const rf = d / RS, af = (ang / TAU + 0.5) * AB, r0 = Math.min(RB - 2, rf | 0), a0 = Math.floor(af), fr = rf - r0, fa = af - a0, i0 = ((a0 % AB) + AB) % AB, i1 = (i0 + 1) % AB;
            const top = NT[r0 * AB + i0] * (1 - fa) + NT[r0 * AB + i1] * fa, bot = NT[(r0 + 1) * AB + i0] * (1 - fa) + NT[(r0 + 1) * AB + i1] * fa;
            return top * (1 - fr) + bot * fr;
          };
          /* per radius (whole px): the fall-off toward the front, the heart's extra density, and whether any noise could lift
             it over the first step at all (most of the outer band can't: skipped before any angle is worked out) */
          const DN = Math.ceil(q) + 2, EDG = new Float32Array(DN), HRT = new Float32Array(DN), CAN = new Uint8Array(DN), K = fade * 0.68;
          for (let di = 0; di < DN; di++) { const u = di / q; if (u >= 1) continue; EDG[di] = (u < 0.08 ? u / 0.08 : 1) * Math.pow(1 - u, 0.8) * K; HRT[di] = 0.35 * Math.pow(1 - u, 1.5); CAN[di] = Math.min(1, 0.5 + 1.3 * 0.75 + HRT[di]) * EDG[di] >= 0.22 ? 1 : 0; }
          const BODY = [C[4], C[5], C[6]], LIT = [C[5], C[6], C[7]], AL = [0.38, 0.55, 0.75], LIM = [0.22, 0.4, 0.62];
          let vis = 0; for (let di = DN - 1; di >= 0; di--) if (CAN[di]) { vis = di + 1; break; }
          if (!vis) return;   /* nothing can show: skip the whole loop (and only visit the box it can show in) */
          p.each(-vis, -vis, vis, vis, (x, y, sx, sy) => {
            /* the library's gust formula with its cone's length laid along the radius: a whole disc (he liked it better than
               separate wisps), dense and bright near the totem, thinning to faint cyan out to the front */
            if ((sx | sy) & 1) return;   /* Dec 21, speed: worked out once per 2x2 block (the cloud is big flat shapes; a quarter of the work) */
            const d = Math.sqrt(x * x + y * y), di = d | 0; if (di >= DN || !CAN[di]) return;
            const dd = clamp(0.5 + noiseAt(d, Math.atan2(y, x)) * 1.3 + HRT[di]) * EDG[di];
            /* Dec 21, in the game's style: 3 flat steps with hard borders (no smooth fade), a white rim pixel where a step begins */
            if (dd < 0.22) return;
            const st = dd > 0.62 ? 2 : dd > 0.4 ? 1 : 0;
            const c = dd - LIM[st] < 0.05 ? LIT[st] : BODY[st], al = AL[st];
            p.blendPx(sx, sy, c, al); p.blendPx(sx + 1, sy, c, al); p.blendPx(sx, sy + 1, c, al); p.blendPx(sx + 1, sy + 1, c, al);
          });
        }
        if (t > POP) {   /* Dec 21, the edge, drawn as the lightning surge's: rows of dots, white outside, snapping out to the reach, held a moment */
          const age = t - POP, q = r * (1 - Math.pow(1 - clamp(age / 0.26), 3)), e = 1 - smooth(0.4, 0.69, age), m = Math.round(q * TAU / 1.2);
          if (e > 0 && q > 2) { for (let i = 0; i < m; i++) { const a = i / m * TAU, c = Math.cos(a), s2 = Math.sin(a); for (let k = 0; k < 4 * Z; k++) p.dot(c * (q - k * 1.2), s2 * (q - k * 1.2), k === 0 ? WHITE : k < 2 ? C[6] : C[5], (1 - k / (5 * Z)) * e); } softRing(p, 0, 0, q, 16 * Z, C[4], 0.6 * e); }
        }
        if (o.crit && t > POP) {   /* the frost shockwave, ahead of the disc */
          const q0 = t - POP, k = clamp(q0 / 0.4), rr = r * 1.08 * (1 - Math.pow(1 - k, 2.6)), f = 1 - smooth(0.2, 0.55, q0);
          if (f > 0) { p.glowRing(0, 0, rr, 7, C[5], 0.45 * f); p.ring(0, 0, rr, 1.6 + 2 * (1 - k), C[6], 0.85 * f); p.ring(0, 0, rr - 2, 1, WHITE, 0.5 * f * (1 - k)); }
        }
        each(back, (q, age, k) => { const [x, y] = at(q, k), rad = (2 + r * 0.075 * Math.pow(k, 0.75)) * Z; puff(p, C, x, y, rad, 0.55 * Math.pow(1 - k, 1.2) * Math.min(1, age / 0.08), k, false); });
      },
      draw(p) {
        if (t < POP) { const k = t / POP; p.ellipse(0, HEAD, 1.5 + 3 * k, 1 + 2 * k, C[6]); p.glow(0, HEAD, 6 + 14 * k, C[5], 0.4 + 0.4 * k); if (o.crit) snowflake(p, 0, HEAD, 1 + 6 * k * k, t * 30, design, C, { hot: k }); return; }   /* it draws a breath */
        const q0 = t - POP;
        {   /* the mouth, as the frost breath's, kept lit while it blows (fading at the end): light down each lobe, a white-hot
               core, short flickering jets of cold along the lobes */
          const f = 1 - smooth(0.3, 0.62, q0), ex = 1 - Math.pow(1 - clamp(q0 / 0.45), 2.4), fl = 0.85 + 0.15 * Math.sin(q0 * TAU * 6);
          for (let l = 0; l < LOBES; l++) {
            const ux = Math.cos(lobes[l]), uy = Math.sin(lobes[l]), L = 9 + 6 * Math.sin(q0 * 40 + l * 2.1);
            p.line(ux * 2, HEAD + uy * 1.4, ux * (2 + L * f), HEAD + uy * (1.4 + L * f) * 0.7, u => (u < 0.5 ? WHITE : C[6]), u => (u < 0.6 ? 1 : 1 - (u - 0.6) / 0.4) * f);
          }
          if (f > 0.02) { p.ellipse(0, HEAD, 4.6 * f + 0.5, 3 * f + 0.5, C[6]); p.ellipse(0, HEAD, 3 * f, 1.8 * f, WHITE); }
          p.glow(0, HEAD, 24, C[5], 0.7 * f * fl); p.glow(0, HEAD, 9, WHITE, 0.5 * f * fl);
        }
        if (o.crit) {
          const q1 = t - POP;
          if (q1 < 0.26) { if (q1 < 0.06) p.circle(0, HEAD, 8 * (1 - q1 / 0.06) + 1, WHITE); flare(p, 0, HEAD, 40 * Math.pow(Math.max(0, 1 - q1 / 0.24), 1.5), 1 - q1 / 0.24, C); }   /* the star flare */
          if (q1 < 0.62) {   /* the flake: overshoots as it grows (squash and settle), spins down, fades */
            const k = q1 / 0.62, g = k < 0.3 ? 1.15 * (1 - Math.pow(1 - k / 0.3, 3)) : 1.15 - 0.15 * smooth(0.3, 0.6, k);
            snowflake(p, 0, HEAD, Math.max(1.5, r * 0.34 * g), 0.6 + 3 * (1 - Math.pow(1 - k, 3)), design, C, { hot: clamp(1 - k / 0.25), a: 1 - smooth(0.55, 1, k) });
          }
          for (const sh of shards) {   /* ice shards: out on an arc, stand, wink out */
            const age = q1 - sh.born; if (age < 0 || age > 0.6) continue;
            const k = clamp(age / 0.3), e = 1 - Math.pow(1 - k, 2.6), ux = Math.cos(sh.a), uy = Math.sin(sh.a), d = r * sh.d * e, lift = -10 * Math.sin(Math.PI * k);
            if (age > 0.45 && (age * 30) % 2 < 1) continue;
            const L = sh.L * (0.6 + 0.4 * e), x = ux * d, y = uy * d + lift;
            blade(p, x - ux * L * 0.4, y - uy * L * 0.4, x + ux * L * 0.6, y + uy * L * 0.6, sh.w, C, { glint: k < 1 ? 0.5 : -1, a: 1 - smooth(0.45, 0.6, age) });
            if (k < 1) p.glow(x, y, 5, C[5], 0.35);
          }
        }
        for (const b of bits) {
          const age = q0 - 0.26 * (1 - Math.cbrt(1 - Math.min(0.999, b.d / r))); if (age < 0 || age > b.life) continue;
          const k = age / b.life; if (k > 0.8 && (age * 30) % 2 < 1) continue;
          const x = b.x, y = b.y - b.up * Math.sin(Math.PI * Math.min(1, k * 1.6)) * 0.6, s2 = b.s, c = age < 0.05 ? WHITE : C[7];   /* a little hop up and back (an arc) */
          p.px(x, y + 1, C[2]); p.px(x, y - s2, c); p.px(x - s2, y, C[6]); p.px(x + s2, y, C[6]); p.px(x, y + s2 - 1 + (s2 > 1 ? 1 : 0), C[5]); p.px(x, y, c);
          if (Math.sin((age * 3 + b.ph) * TAU) > 0.85) { p.px(x, y - s2 - 1, WHITE); p.px(x - s2 - 1, y, WHITE); p.px(x + s2 + 1, y, WHITE); p.glow(x, y, 4, C[6], 0.4); }
        }
        each(front, (q, age, k) => { const [x, y] = at(q, k), rad = (1.5 + r * 0.05 * Math.pow(k, 0.7)) * Z; puff(p, C, x, y, rad, 0.75 * Math.pow(1 - k, 1.3) * Math.min(1, age / 0.06), k, true); });
        each(snow, (q, age, k) => { const [x, y] = at(q, k), sw = Math.sin(age * 9 + q.ph) * 1.5; if (k < 0.85 || (age * 30) % 2 < 1) p.px(x + sw, y, q.c ? WHITE : C[6]); });
        each(streaks, (q, age, k) => {   /* wind streaks: a white head, a pale body, a cool tail */
          const [x, y] = at(q, k, 0.4), L = 4 + 10 * (1 - k), ux = Math.cos(q.a), uy = Math.sin(q.a);
          p.line(x - ux * L, y - uy * L, x, y, u => (u > 0.8 ? WHITE : u > 0.4 ? C[6] : C[4]), u => (u > 0.35 ? 1 : u / 0.35) * (k < 0.75 ? 1 : (1 - k) / 0.25));
          p.glow(x, y, 3, C[5], 0.3 * (1 - k));
        });
        each(ice, (q, age, k) => {   /* ice crystals tumbling out, glinting as they turn */
          if (k > 0.85 && (age * 30) % 2 < 1) return;
          const [x, y] = at(q, k), a = q.a0 + age * q.spin, ca = Math.cos(a), sa = Math.sin(a), L = q.L;
          p.line(x - ca * L, y - sa * L, x + ca * L, y + sa * L, C[6]); p.px(x + ca * L, y + sa * L, WHITE); p.px(x - ca * L, y - sa * L, WHITE);
          if (Math.cos(a * 2) > 0.92) { for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) p.px(x + dx, y + dy, C[6]); p.px(x, y, WHITE); p.glow(x, y, 6, C[5], 0.5); } else p.glow(x, y, 3, C[5], 0.2);
        });
      },
    };
  },
};

export const FROST_RING = {
  meta: { name: 'Frost breath', size: [340, 340], origin: [170, 170], duration: 0.55, loop: false, fps: 24, options: { R: 140, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), r = o.R || 140, ps = new Particles({ rng: R, haze: ICE[4] }), tufts = Array.from({ length: 30 }, (_, i) => ({ a: i / 30 * TAU + R.range(-0.08, 0.08), h: R.range(4, 9), q: R.range(0.8, 0.98) }));
    for (let i = 0; i < 18; i++) { const a = R.range(0, TAU), v = r * R.range(2, 3.4); ps.spawn(P.FLAKE, 0, -8, Math.cos(a) * v, Math.sin(a) * v, R.range(0.3, 0.48), R.pick([WHITE, ICE[6], ICE[5]]), R.range(0.8, 1.8)); }
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); },
      draw(p) {
        const u = ease.outCubic(clamp(t / 0.3)), f = 1 - smooth(0.25, 0.5, t), q = 10 + (r - 10) * u, th = (5 + 9 * (1 - u)) * f;
        if (th > 0.6) eachBand(p, 0, 0, q - th, q, (x, y, d) => { const k = (q - d) / th; p.blendPx(x, y, k < 0.25 ? WHITE : k < 0.6 ? ICE[6] : ICE[4], 1); });   /* a solid ring of cold, thinning away (Dec 20) */
        softRing(p, 0, 0, q, 9, ICE[4], 0.22 * f);
        for (const z of tufts) if (q > r * z.q) { const h = z.h * ease.outBack(clamp((t - 0.12) / 0.12)) * f, x = Math.cos(z.a) * r * z.q, y = Math.sin(z.a) * r * z.q; if (h >= 1.5) blade(p, x, y, x + 1.5, y - h, 3, ICE); }
        ps.draw(p, 'back'); ps.draw(p, 'front');
      },
    };
  },
};

/* the cold totem's jet (Dec 21): FIRE_JET's twin; x2, y2: its target */
export const FROST_JET = {
  meta: { name: 'Frost jet', size: [64, 64], origin: [32, 32], duration: 0.65, loop: false, fps: 30, options: { x2: 60, y2: 0, crit: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed), ps = new Particles({ rng: R, haze: ICE[4] }), L = Math.hypot(o.x2, o.y2) || 1, ux = o.x2 / L, uy = o.y2 / L, Z = o.crit ? 1.4 * CRIT_BIG : 1.4, s0 = o.seed % 50, sag = Math.min(14, L * 0.12);
    const at = u => [o.x2 * u, o.y2 * u - Math.sin(u * Math.PI) * sag];
    const ns = Math.max(3, Math.round(L / 16)), shards = Array.from({ length: ns }, (_, i) => ({ u: (i + R.range(0.25, 0.75)) / ns, s: i % 2 ? 1 : -1, h: R.range(4, 7), b: R.range(-0.5, 0.5) }));
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (t < 0.28) for (let i = 0; i < 2 * Z; i++) { const [x, y] = at(R.range(clamp((t - 0.12) / 0.2), clamp(t / 0.07))); ps.spawn(P.FLAKE, x, y, ux * 40 + R.range(-25, 25), uy * 40 + R.range(-30, 20), R.range(0.25, 0.5), R.pick([WHITE, ICE[6], ICE[5]]), R.range(0.8, 1.6)); }
        if (!hit && t >= 0.07) {   /* it lands: a puff of frost, flakes burst out */
          hit = true; const [x, y] = at(1);
          for (let i = 0; i < 10 * Z; i++) { const a = R.range(0, TAU), v = R.range(30, 90); ps.spawn(P.FLAKE, x, y, Math.cos(a) * v, Math.sin(a) * v - 20, R.range(0.25, 0.5), R.pick([WHITE, ICE[6]]), R.range(1, 2)); }
          for (let i = 0; i < 3; i++) ps.spawn(P.VAPOUR, x + R.range(-4, 4), y + R.range(-3, 3), R.range(-12, 12), -R.range(4, 14), R.range(0.4, 0.6), ICE[6], R.range(4, 7) * Z);
        }
        ps.update(dt);
      },
      draw(p) {   /* the fire jet's shape in cold colours, ice glinting in it */
        const n = noiseAt(t), head = ease.outQuad(clamp(t / 0.07)), tail = ease.inQuad(clamp((t - 0.14) / 0.2));
        if (t < 0.12) { p.glow(0, 0, 18 * Z, ICE[5], 0.8); p.circle(0, 0, 4 * Z * (1 - t / 0.14), WHITE); }   /* the cold gathers in the totem's mouth */
        jet(p, at, L, head, tail, t, Z, COLD, ICE[4], s0, n);
        for (const q of shards) { const g = (t - 0.05 - q.u * 0.1) / 0.16; if (g > 0 && g < 1 && q.u > tail && q.u < head) { const [x, y] = at(q.u); sparkle(p, x, y, 4 * Math.sin(Math.PI * g) + 1, WHITE, ICE[6], 1); } }
        if (t < 0.1) { const [hx, hy] = at(head); p.circle(hx, hy, 5 * Z, WHITE); }
        if (t >= 0.07 && t < 0.3) { const [x, y] = at(1), k = 1 - (t - 0.07) / 0.23; p.glow(x, y, 16 * Z, ICE[5], 0.6 * k); sparkle(p, x, y, 10 * Z * k + 2, WHITE, ICE[6], 1); }
        ps.draw(p, 'back'); ps.draw(p, 'front');
      },
    };
  },
};

/* what the fire and frost totems leave on an enemy (Dec 21), like the lightning totem's crackle: origin at its body's
   middle, o.floor its feet below (effect px) */
const markMeta = name => ({ name, size: [120, 160], origin: [60, 96], duration: 0.6, loop: false, fps: 30, options: { floor: 30, crit: false, seed: 1 } });
export const TOTEM_SCORCH = {
  meta: markMeta('Scorched'),
  create(o) {
    const R = new Rng(o.seed), Z = o.crit ? CRIT_BIG : 1, fl = Math.max(12, o.floor || 30), ps = new Particles({ rng: R, sparks: [FIRE[7], FIRE[5], FIRE[4]] }), lights = new Lights();
    const tongues = Array.from({ length: Math.round(3 * Z) }, (_, i) => ({ x: R.range(-8, 8) * Z, y: fl * R.range(-0.3, 0.9), h: R.range(8, 13) * Z, w: R.range(3, 5) * Z, lean: R.range(-2, 2), n: R.int(0, 90), t0: 0.02 + i * 0.03 })).sort((a, b) => a.y - b.y);
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit) { hit = true; lights.add(0, 0, 40 * Z, FIRE[4], 0.8, 0.28); for (let i = 0; i < 12 * Z; i++) { const a = R.range(0, TAU), v = R.range(50, 140); ps.spawn(P.SPARK, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 40, R.range(0.2, 0.4), FIRE[6]); } }
        if (t < 0.35 && R.chance(0.35 * Z)) ps.spawn(P.SPARK, R.range(-8, 8) * Z, fl * R.range(0.3, 0.9), R.range(-10, 10), -R.range(30, 70), R.range(0.35, 0.6), R.pick([FIRE[6], FIRE[5]]));   /* embers rising */
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { if (t < 0.45) { const k = 1 - t / 0.45; p.ellipse(0, fl, 10 * Z, 4 * Z, FIRE[1], 0.4 * k); p.ellipse(0, fl, 5 * Z, 2 * Z, FIRE[4], 0.6 * k); } },   /* the floor scorched at its feet */
      draw(p) {
        const n = noiseAt(t);
        if (t < 0.07) { const q = t / 0.07; p.ellipse(0, 0, (12 - 6 * q) * Z, (6 + 3 * q) * Z, FIRE[6]); p.ellipse(0, 0, (7 - 4 * q) * Z, (4 + q) * Z, WHITE); }   /* squashed, then stretched up */
        if (t < 0.14) sparkle(p, 0, 0, 12 * Z * (1 - t / 0.14) + 3, WHITE, FIRE[6], 1);
        for (const q of tongues) {   /* flames lick up its legs, shoot past their height and settle, then die down */
          const age = t - q.t0; if (age < 0) continue;
          const k = ease.outBack(clamp(age / 0.08)) * (1 - smooth(0.24, 0.42, t));   /* as quick as the lightning's crackle */
          if (k > 0.05) flameTongue(p, q.x, q.y, q.h * k * (0.85 + 0.3 * n(7, q.n, 0)), q.w * (0.6 + 0.4 * k), q.lean, n, q.n, HOT, undefined, 0.8, 2);
        }
        p.glow(0, 0, 20 * Z, FIRE[4], 0.45 * Math.max(0, 1 - t / 0.4));
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
export const TOTEM_RIME = {
  meta: markMeta('Rimed'),
  create(o) {
    const R = new Rng(o.seed), Z = o.crit ? CRIT_BIG : 1, fl = Math.max(12, o.floor || 30), ps = new Particles({ rng: R, haze: ICE[4] }), lights = new Lights();
    const shards = Array.from({ length: Math.round(5 * Z) }, (_, i) => { const a = (i + R.range(-0.3, 0.3)) / Math.round(5 * Z) * TAU; return { x: Math.cos(a) * R.range(6, 11) * Z, y: fl + Math.sin(a) * R.range(2, 4) * Z, h: R.range(4, 8) * Z, lean: Math.cos(a) * R.range(1, 3), t0: 0.03 + R.range(0, 0.06) }; }).sort((a, b) => a.y - b.y);
    const glints = Array.from({ length: Math.round(3 * Z) }, () => ({ x: R.range(-8, 8) * Z, y: R.range(-fl * 0.6, fl * 0.8), t0: R.range(0.06, 0.25) }));
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit) {
          hit = true; lights.add(0, 0, 38 * Z, ICE[5], 0.8, 0.28);
          for (let i = 0; i < 10 * Z; i++) { const a = R.range(0, TAU), v = R.range(40, 110); ps.spawn(P.FLAKE, 0, 0, Math.cos(a) * v, Math.sin(a) * v - 30, R.range(0.25, 0.45), R.pick([WHITE, ICE[6]]), R.range(1, 2)); }
        }
        if (t < 0.35 && R.chance(0.3)) ps.spawn(P.FLAKE, R.range(-10, 10) * Z, -fl * 0.5, R.range(-6, 6), R.range(15, 30), R.range(0.4, 0.7), R.pick([WHITE, ICE[6]]), R.range(0.8, 1.4));   /* flakes falling on it */
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) { if (t < 0.5) { const k = 1 - smooth(0.25, 0.5, t); p.ellipse(0, fl, 13 * Z, 5 * Z, ICE[4], 0.35 * k); p.ellipse(0, fl, 8 * Z, 3 * Z, ICE[6], 0.5 * k); } ps.draw(p, 'back'); },   /* frost on the floor at its feet */
      draw(p) {
        if (t < 0.07) { const q = t / 0.07; p.ellipse(0, 0, (12 - 6 * q) * Z, (6 + 3 * q) * Z, ICE[6]); p.ellipse(0, 0, (7 - 4 * q) * Z, (4 + q) * Z, WHITE); }
        if (t < 0.14) sparkle(p, 0, 0, 12 * Z * (1 - t / 0.14) + 3, WHITE, ICE[6], 1);
        for (const q of shards) {   /* shards of frost snap up round its feet, past their height, then melt */
          const age = t - q.t0; if (age < 0) continue;
          const melt = smooth(0.26, 0.45, t), k = ease.outBack(clamp(age / 0.08), 2.4) * (1 - melt);
          if (k > 0.05) blade(p, q.x, q.y, q.x + q.lean * k, q.y - q.h * k, 2.2 * Z, ICE, { white: age < 0.03, jag: 0.4, a: 1 - melt * 0.4 });
        }
        for (const g of glints) { const u = (t - g.t0) / 0.18; if (u > 0 && u < 1) sparkle(p, g.x, g.y, 5 * Math.sin(Math.PI * u) + 1, WHITE, ICE[6], 1); }   /* ice glinting on it */
        p.glow(0, 0, 20 * Z, ICE[5], 0.4 * Math.max(0, 1 - t / 0.4));
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

const OUT = 0.26, WIND = 0.06;
export const SURGE = {
  meta: { name: 'Totem surge', size: [380, 450], origin: [190, 260], duration: 0.95, loop: false, fps: 30, options: { kind: 'flame', R: 160, n: 0, part: 'all', crit: false, seed: 1, top: -24 } },
  create(o) {
    const TOP = o.top ?? -24, back = o.part !== 'front', front = o.part !== 'back', K = o.kind, r = o.R || 160, Z = (1 + 0.14 * (o.n || 0)) * (o.crit ? CRIT_BIG : 1), L = LOOK[K] || LOOK.flame, S = o.seed || 1;
    const R = new Rng(S), ps = new Particles({ rng: R, sparks: [WHITE, L[1], L[0]], haze: L[0] }), lights = new Lights(), design = flakeDesign(R);
    /* Dec 21, the fire runs out like fire ("at every degree it comes at a different time and speed, but in the end it forms a
       perfect circle"): each direction has its own pace (a smooth wave round the circle) and its own ease, all reaching r by
       WIND + OUT * 1.3 */
    const ph = [R.range(0, TAU), R.range(0, TAU), R.range(0, TAU)], wav = a => 0.5 + 0.2 * Math.sin(a * 9 + ph[0]) + 0.17 * Math.sin(a * 14 + ph[1]) + 0.13 * Math.sin(a * 23 + ph[2]);   /* small scale: many little tongues of the front, not big lobes */
    const reachAt = (a, tt) => { const w = wav(a), u = clamp((tt - WIND) / (OUT * (0.9 + 0.2 * w))); return r * (1 - DENT * Math.max(0, w - 0.35) / 0.65) * (1 - Math.pow(1 - u, 2.6 + 0.8 * (1 - w))); };   /* it never quite closes: little dents stay, filled with fire (below) */
    const DENT = 0.07;
    const FIRE_DONE = WIND + OUT * 1.1;
    const reach = tt => r * ease.outCubic(clamp((tt - WIND) / OUT)), when = d => WIND + OUT * (1 - Math.cbrt(1 - Math.min(0.999, d / r)));
    /* what stands up as the front passes: tongues of fire, blades of ice; sorted back to front */
    const things = K === 'storm' ? [] : [0.97].flatMap((q, i) => { i = 2;   /* Dec 21: one ring, at the edge (like the lightning's); a few stand up from it (below: every third) */
      const n = Math.round(r * q * TAU / (K === 'flame' ? [15, 15, 13] : [19, 18, 15])[i]);
      return Array.from({ length: n }, (_, j) => { const a = (j + R.range(-0.25, 0.25)) / n * TAU + i, d = K === 'flame' ? r : r * q * R.range(0.95, 1.02); return {   /* the fires stand exactly on the rim */ x: Math.cos(a) * d, y: Math.sin(a) * d, t0: when(d), n: R.int(0, 90), h: R.range(15, 24) * (0.75 + 0.35 * i) * Z, w: R.range(4, 6) * Math.sqrt(Z), lean: Math.cos(a) * R.range(3, 8), last: i === 2 }; });
    }).filter((_, j) => j % 3 === 0).sort((a, b) => a.y - b.y);
    /* Dec 21, the fire as the library's Fire ring (pixel-effects fx/fire/fire-ring.js): rings of tongues on the floor, each
       lit as the front reaches it, flaring then burning down (quick near the middle, longer at the rim); a soot stain with
       cooling embers behind the front; a hot band for the front itself */
    const sites = [];
    if (false) for (let rr0 = 20; rr0 <= r; rr0 += 24) {   /* sparser than the library's: our front crosses in 0.26 s, so they all burn at once */
      const n = Math.max(4, Math.round(rr0 * TAU / 26));
      for (let k = 0; k < n; k++) { const a = (k + R.range(0.15, 0.85)) / n * TAU, d = rr0 + R.range(-3, 3), q = Math.min(1, d / r); sites.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, t0: when(Math.min(d, r * 0.999)) + R.range(0, 0.03), life: (0.12 + 0.36 * q * q) * R.range(0.85, 1.2), h: R.range(12, 19) * (0.6 + 0.55 * q) * Z, w: R.range(2.2, 3.2) * (0.75 + 0.3 * q), n: R.int(0, 1e5) }); }
    }
    sites.sort((a, b) => a.y - b.y);
    const forks = Array.from({ length: 7 }, (_, i) => i / 7 * TAU + (o.n || 0) * 0.4 + R.range(-0.15, 0.15));
    /* Dec 21: fire and frost run out along jagged cracks (the lightning's own shape, made once: cracks hold still) */
    const cracks = K === 'storm' ? [] : forks.map(a => { const pts = bolt(R, 0, -6, Math.cos(a) * r, Math.sin(a) * r, { jag: 0.2, depth: 4 }), d = [0]; for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const L = d[d.length - 1] || 1;
      return { L, at: u => { const k = u * L; let i = 1; while (i < d.length - 1 && d[i] < k) i++; const f = clamp((k - d[i - 1]) / (d[i] - d[i - 1] || 1)); return [pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f]; } }; });
    let t = 0, went = false;
    return {
      update(dt) {
        t += dt;
        if (front && !went && t >= WIND) {
          went = true; lights.add(0, TOP, 100 * Z, L[0], 1, 0.35); lights.add(0, TOP, 40 * Z, WHITE, 1, 0.1);
          for (let i = 0; i < (K === 'flame' ? 16 : 26) * Z; i++) { const a = R.range(0, TAU), v = R.range(0.8, 2.4) * r;   /* the fire: a few only (the dots inside looked busy) */ ps.spawn(K === 'frost' ? P.FLAKE : P.SPARK, 0, -10, Math.cos(a) * v, Math.sin(a) * v - 30, R.range(0.3, 0.65), K === 'frost' ? R.pick([WHITE, ICE[6]]) : L[1], R.range(1, 2.2)); }
        }
        if (front && K === 'flame' && t > WIND && t < 0.4) {   /* (all gone before the effect ends) */   /* Dec 21, life inside: puffs of flame and embers rising off the hot ground, as heat */
          const q = reach(t);
          for (let i = 0; i < 2; i++) {
            if (!R.chance(0.7 * dt * 60)) continue;
            const a = R.range(0, TAU), d = q * Math.sqrt(R.range(0.05, 0.9)), x = Math.cos(a) * d, y = Math.sin(a) * d;
            ps.spawn(P.FIRE, x, y, R.range(-5, 5), -R.range(20, 40), R.range(0.25, 0.4), 0, R.range(2.2, 3.6) * Z);
            if (R.chance(0.35)) ps.spawn(P.EMBER, x, y - 2, R.range(-12, 12), -R.range(30, 60), R.range(0.3, 0.45), FLAME[3], 1);
          }
        }
        if (front && t > WIND && t < WIND + OUT) {
          const d = reach(t);
          for (let i = 0; i < 4; i++) {
            const a = R.range(0, TAU), x = Math.cos(a) * d, y = Math.sin(a) * d;
            if (K === 'flame') ps.spawn(R.chance(0.3) ? P.SMOKE : P.SPARK, x, y - 8, Math.cos(a) * 30, -R.range(30, 90), R.range(0.3, 0.6), 0, R.range(2, 4));
            else if (K === 'frost') ps.spawn(P.VAPOUR, x, y - 3, Math.cos(a) * 30, Math.sin(a) * 20 - 8, R.range(0.35, 0.6), ICE[6], R.range(3, 6));
            else ps.spawn(P.SPARK, x, y, R.range(-90, 90), -R.range(30, 130), R.range(0.2, 0.4), WHITE);
          }
        }
        ps.update(dt); lights.update(dt);
      },
      drawBack(p) {
        if (!back) return;
        const q = reach(t), last = (o.n ?? 2) > 1, f = last ? 1 - smooth(0.5, 0.92, t) : 1 - smooth(0.34, 0.5, t), hot = 1 - smooth(WIND, WIND + OUT + 0.1, t);
        if (f <= 0) return;   /* the next pulse's ground has taken over */
        if (t < WIND) { softRing(p, 0, 0, 46 * (1 - t / WIND) + 6, 8, L[0], 0.8); return; }
        if (K === 'flame') {   /* the ground scorched and glowing behind the front */
          /* (Dec 21: the Fire ring's soot stain dropped for speed: it hardly showed under the warm tint, and cost ~3 ms a frame) */
          {   /* a warm tint over it, as the lightning's yellow, filling the ragged front exactly (each direction to its reach) */
            const NA = 180, RA = new Float32Array(NA); let qx = 0;
            for (let i = 0; i < NA; i++) qx = Math.max(qx, RA[i] = reachAt(i / NA * TAU, t));
            const ta = (0.12 + 0.2 * hot) * f, c0 = FIRE[3];
            if (qx >= 1 && ta > 0.004) p.each(-qx, -qx, qx, qx, (x, y, sx, sy) => { const d2 = x * x + y * y; if (d2 > qx * qx) return; const ai = ((Math.atan2(y, x) / TAU * NA) % NA + NA) % NA | 0; if (d2 <= RA[ai] * RA[ai]) p.blendPx(sx, sy, c0, ta); });
          }   /* a warm tint over it, as the lightning's yellow one */
        } else if (K === 'frost') {   /* a crust of frost */
          wideDisc(p, 0, 0, q, ICE[4], (0.1 + 0.18 * hot) * f);
          for (let i = 0; i < 80; i++) { const a = rand(i, S) * TAU, d = Math.sqrt(rand(i, S + 5)) * r; if (d < q) { const x = Math.cos(a) * d, y = Math.sin(a) * d; p.dot(x, y, i % 3 ? ICE[6] : WHITE, f); p.dot(x + 1, y, ICE[5], f); } }
          snowflake(p, 0, 0, Math.min(q, r * 0.55), 0.3 * (o.n || 0), design, ICE, { a: 0.4 * f });
        } else {   /* the ground charged: arcs crawling over it */
          const g = rng(S, 60, Math.floor(t * 15)); wideDisc(p, 0, 0, q, VOLT[0], (0.12 + 0.2 * hot) * f);
          if (f > 0.15) for (let i = 0; i < 7; i++) { const a = g.range(0, TAU), d = q * Math.sqrt(g.next()) * 0.85, b = g.range(0, TAU), l = g.range(16, 34); drawBolt(p, bolt(g, Math.cos(a) * d, Math.sin(a) * d, Math.cos(a) * d + Math.cos(b) * l, Math.sin(a) * d + Math.sin(b) * l, { jag: 0.35, depth: 3 }), VOLT, 1, f, false); }
        }
        const m = Math.round(q * TAU / 1.2), e = t < WIND + OUT + 0.14 ? 1 : 1 - smooth(WIND + OUT + 0.14, 0.75, t);   /* the edge: exactly how far it reaches, held a moment */
        if (K === 'flame') {   /* the Fire ring's hot band and a crisp line, each direction at its own reach (a ragged, living front
             that closes into a perfect circle) */
          const k = clamp((t - WIND) / (OUT * 1.3 + 0.2)), ee = t < FIRE_DONE + 0.14 ? 1 : 1 - smooth(FIRE_DONE + 0.14, 0.75, t), th = Math.max(1.5, 6 * Z * (1 - k)), ka = k < 0.75 ? 1 : (1 - k) / 0.25;
          const mm = Math.round(r * TAU / 1.1), RAMP = [FLAME[6], FLAME[4], FLAME[2], FLAME[1]];
          for (let i = 0; i < mm; i++) {
            const a = i / mm * TAU, c = Math.cos(a), s2 = Math.sin(a), rr = reachAt(a, t); if (rr < 2) continue;
            if (k < 1) for (let o2 = th; o2 >= 0; o2 -= 0.5) { const u = o2 / th; p.dot(c * (rr + 1.5 - o2), s2 * (rr + 1.5 - o2), u < 0.15 ? (k < 0.12 ? WHITE : RAMP[3]) : u < 0.4 ? RAMP[2] : u < 0.7 ? RAMP[1] : RAMP[0], ka * (u < 0.4 ? 1.2 : 1.15 - u)); }
            p.dot(c * rr, s2 * rr, WHITE, ee); p.dot(c * (rr - 1.2), s2 * (rr - 1.2), FLAME[1], ee); p.dot(c * (rr - 2.4), s2 * (rr - 2.4), FLAME[3], 0.7 * ee);
          }
          if (t >= FIRE_DONE) softRing(p, 0, 0, r, 12 * Z, L[0], 0.45 * ee * clamp((t - FIRE_DONE) / 0.08));   /* the glow once it has closed */
        } else {
          for (let i = 0; i < m; i++) { const a = i / m * TAU, c = Math.cos(a), s = Math.sin(a); for (let k = 0; k < 4 * Z; k++) p.dot(c * (q - k * 1.2), s * (q - k * 1.2), k === 0 ? WHITE : k < 2 ? L[1] : L[0], (1 - k / (5 * Z)) * e); }
          softRing(p, 0, 0, q, 16 * Z, L[0], 0.6 * e);
        }
      },
      draw(p) {
        if (!front) return;
        const n = noiseAt(t);
        if (t < WIND) { const u = t / WIND; p.glow(0, TOP, 40 * (1 - u) + 14, L[0], 0.9); sparkle(p, 0, TOP, 6 + 12 * u, WHITE, L[1], 1); return; }
        if (t < WIND + 0.1) sparkle(p, 0, TOP, 30 * Z * (1 - (t - WIND) / 0.1) + 4, WHITE, L[1], 1);
        if (K === 'flame') simDraw(p, ps, FLAME, 'back'); else ps.draw(p, 'back');
        if (K === 'flame' && t > WIND) {   /* Dec 21, the fire rides the ring ("make the fire spread with the ring itself"): a
             wall of tongues standing on the front as it runs out, white-hot and tall while it's fast, lower as it slows, then
             handing over to the fires left on the rim */
          const q = r * 0.6, k = clamp((t - WIND) / (OUT * 1.3 + 0.12)), f = k < 0.7 ? 1 : 1 - (k - 0.7) / 0.3;
          if (f > 0.02) {
            const m = Math.max(6, Math.round(q * TAU / 9));
            for (let i = 0; i < m; i++) {
              const a = (i + 0.5 * rand(i, S + 9)) / m * TAU, qa = reachAt(a, t), x = Math.cos(a) * qa, y = Math.sin(a) * qa, nn = S * 31 + i * 17;   /* on the front where it is in that direction */
              const h = (10 + 9 * (1 - k)) * Z * f * (0.8 + 0.35 * n(3.3, nn, 0));
              flameBlade(p, x, y, Math.cos(a), Math.sin(a), h, (2.2 + 0.8 * rand(i, S + 3)) * Z, n(2.2, nn + 40, 0) * 1.5, n, nn, FLAME, k < 0.35 ? F_LAYERS : k < 0.7 ? F_BACK : [[1, 1, 7], [0.7, 0.8, 6], [0.4, 0.55, 5]]);   /* lying flat, out along the ground (as the circle) */
            }
          }
        }
        if (K === 'flame' && t > WIND) {   /* Dec 21 ("the circle doesn't go to a full perfect circle and the imperfections are
             filled with fire"): in each dent of the front, flat flames reach out to the full circle, growing with the run-out
             and burning on as long as the edge */
          const ee = Math.min(t < FIRE_DONE + 0.14 ? 1 : 1 - smooth(FIRE_DONE + 0.14, 0.75, t), (o.n ?? 2) > 1 ? 1 - smooth(0.5, 0.92, t) : 1 - smooth(0.34, 0.5, t)), gk = clamp((t - WIND) / (FIRE_DONE - WIND));   /* gone with the circle */
          const mf = Math.round(r * TAU / 7);
          if (ee > 0.03) for (let i = 0; i < mf; i++) {
            const a = (i + 0.4 * rand(i, S + 21)) / mf * TAU, end = reachAt(a, 9), gap = r - end; if (gap < 2.5) continue;
            const rr = reachAt(a, t), nn = S * 41 + i * 13, c = Math.cos(a), sn = Math.sin(a);
            const h = (gap * 2.2 + 9) * Z * (0.85 + 0.25 * n(3.1, nn, 0));   /* bigger fires, well over the gap (he asked) */
            flatFire(p, c * (rr - 2), sn * (rr - 2), c, sn, h, t, nn, Math.min(1, gk * 1.4) * ee, FLAME, 1 + gap * 0.12);
          }
        }
        if (K === 'flame') {   /* the Fire ring's flames on the floor: flare as the front passes (white-hot), cool as they burn down */
          const EMB = [[1, 1, 7], [0.7, 0.8, 6], [0.4, 0.55, 5]];
          for (const s2 of sites) {
            const age = t - s2.t0; if (age < 0 || age > s2.life) continue;
            const u = age / s2.life, rise = ease.outBack(clamp(age / 0.06), 2), fade = 1 - Math.pow(Math.max(0, (u - 0.1) / 0.9), 1.3);
            const h = s2.h * rise * fade * (0.85 + 0.15 * n(3.3, s2.n, 0)); if (h < 1) continue;
            flameTongue(p, s2.x, s2.y, h, s2.w * (0.6 + 0.4 * fade), n(2.2, s2.n + 40, 0) * 1.5 - s2.x * 0.01, n, s2.n, FLAME, u < 0.3 ? F_LAYERS : u < 0.65 ? F_BACK : EMB);
          }
        }
        if (K === 'frost' && t > WIND) {   /* Dec 21: one band of its element rolling out at the edge, like the lightning's ring: ragged flame (or cold) blades running round it */
          const q = reach(t), f = t < 0.42 ? 1 : 1 - smooth(0.42, 0.75, t), L = q * TAU, H = K === 'flame' ? HOT : COLD;
          if (f > 0.02) for (let u = 0; u < 1; u += 7 / L) { const a = u * TAU, x = Math.cos(a) * q, y = Math.sin(a) * q, w = (3.2 + 1.6 * Math.sin(u * 40 - t * 30)) * Z * f; flameBlade(p, x, y, -Math.sin(a), Math.cos(a), 14 * Z, w, 2 * Math.sin(u * 60 + t * 25), n, S + Math.floor(u * 90), H, undefined, 0.7, 1.6); }
        }
        for (const q of things) {
          const age = t - q.t0;
          if (K === 'flame') {
            if (t < WIND) continue;
            const gf = (o.n ?? 2) > 1 ? 1 - smooth(0.5, 0.92, t) : 1 - smooth(0.34, 0.5, t), ef = t < FIRE_DONE + 0.14 ? 1 : 1 - smooth(FIRE_DONE + 0.14, 0.75, t);
            if (Math.min(gf, ef) <= 0.03) continue;   /* gone with the circle: the same fade as its ground and its edge, whichever ends first */
            /* Dec 21: a small fire made the library's way (torch / campfire), flaring up past its height and dying down */
            /* they ride the rim from the start: tiny at the totem, growing with the circle to full size at its reach */
            const g = reachAt(Math.atan2(q.y, q.x), t) / r, k = g * Math.min(gf, ef);   /* each at its own direction's pace */
            const L0 = Math.hypot(q.x, q.y) || 1; flatFire(p, q.x * g, q.y * g, q.x / L0, q.y / L0, q.h * 0.9, t, q.n * 31 + S, k);   /* flat on the ground, pointing out */
          } else {
            if (age < 0) continue;
            const melt = smooth(q.last ? 0.36 : 0.22, q.last ? 0.62 : 0.5, age), k = ease.outBack(clamp(age / 0.09), 2.4) * (1 - melt);
            if (k > 0.05) blade(p, q.x, q.y, q.x + q.lean * k, q.y - q.h * 1.25 * k, q.w * 1.6, ICE, { white: age < 0.035, jag: 0.5, glint: age < 0.3 ? age / 0.3 : -1, a: 1 - melt * 0.4 });
          }
        }
        if (K === 'frost' && t > WIND) {   /* Dec 21: jets of its element thrown out from the totem on arcs to the edge, like the lightning's forks (not for the fire: he asked them away) */
          const head = ease.outCubic(clamp((t - WIND) / OUT)), tail = ease.inQuad(clamp((t - WIND - 0.1) / 0.3));
          cracks.forEach((c, i) => jet(p, c.at, c.L, head, tail, t, 0.9 * Z, K === 'flame' ? HOT : COLD, K === 'flame' ? FIRE[4] : ICE[4], S + i * 13, n));
        }
        if (K === 'storm') {   /* a ring of lightning, struck again every other frame; forks thrown out to it from the totem */
          const q = reach(t), f = t < 0.42 ? 1 : 1 - smooth(0.42, 0.62, t), g = rng(S, 30, Math.floor(t * 15));
          if (f > 0.02 && Math.floor(t * 30) % 5 !== 4) {
            for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, b = (i + 1) / 12 * TAU; drawBolt(p, bolt(g, Math.cos(a) * q, Math.sin(a) * q, Math.cos(b) * q, Math.sin(b) * q, { jag: 0.22, depth: 4 }), VOLT, 2.2 * Z, f); }
            if (t < 0.36) for (const a of forks) { const x = Math.cos(a) * q, y = Math.sin(a) * q; drawBolt(p, bolt(g, 0, -24, x, y, { jag: 0.2, depth: 5 }), VOLT, 1.6 * Z, f); p.glow(x, y, 14, VOLT[2], 0.7); p.circle(x, y, 2, WHITE); }
          }
        }
        if (K === 'flame') simDraw(p, ps, FLAME, 'front'); else ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
