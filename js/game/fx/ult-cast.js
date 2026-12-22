/* The ultimate's own moment on the hero (Dec 12: "the ultimates dont actually look like ultimates"; "more umf, more
   particles, pleasant to the eye"; then "not all of them should be the same"). Played on the hero with the wings
   (ult-wings.js), in the form's colour, before the ultimate's own picture; each ultimate has a LOOK that fits what it does
   (LOOK below). In the pixelfx library's style: a white-hot heart, real light, lots of particles that live on after the
   burst. No rings on the ground. Every look keeps Disney's rules:
   1. Anticipation: sparks drawn in on spirals, a light swelling in the chest, squashing flat just before (WIND).
   2. Squash & stretch: what bursts out stretches (the column shooting up, streaks flung out, bolts) and settles.
   3. Follow-through: sparks fall and bounce, stars hang and twinkle, embers, smoke, leaves or dust drift on after.
   4. Timing: a fast gather (0.22 s), a hold on the flash, then a long slow fade (about 1.8 s).
   5. Arcs: spirals in, fountains and rocks falling on curves, leaves and embers swaying.
   The look fits how the ultimate works (Dec 12: "if archangel shoots down a sword, why it needs the beam from its body?"):
   the hero's moment shows where the power comes from, and the big moment is where it lands (its own picture).
     call    power sent up into the sky: light streaks rise off the hero, stars over him; what falls is the show
             (Judgement's blade, the moon, the Infernal's meteor). moon: a crescent shines over his head too
     swell   it spreads out from him over his range (Heresy: over every hero): light rolled out low over the ground, motes pushed out, stars rising
     roar    a war cry: streaks flung out sideways, flames of rage licking up the body, dust blown out
     nova    fire bursting out round the hero, smoke and embers rising (every enemy on the map catches fire)
     frost   a burst of frost: snowflakes and cold mist blown out, ice glints (then the gusts sweep the map)
     storm   lightning bolts strike down round the hero (the storm is round him)
     shadow  dark smoke boiling up, violet wisps and motes rising (his curse aura, a demon called up)
     grow    leaves and green light swirling up (the thorn patches answer)
     quake   he strikes the ground: rocks thrown up, dust blown out low (the ground heaves)
     vanish  he melts into shadow smoke and streaks dash out (his clones appear behind the enemies)
     quick   a short sharp flash and a few streaks: what he throws, lays or wakes is the show (spear, traps, flask,
             puddles, swarm, totems, barricade, blade, ring)
     column  a column of light from above round the hero (holy ground; none of the current forms)
   Origin at the hero's feet; options: palette (8, dark to white, from the form's colour), look, part ('back' under the
   hero, 'front' over him, 'all'), seed. */
import { Lights, P, PF, Rng, fit, flare, sparkle, bolt, forks, clamp, ease, noise, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { FloorParticles } from './floor.js';

export const WIND = 0.22;   /* the same wind-up as the wings (juice.js shakes the view, the hero flashes) */
const CHEST = -40, TOP = -190;   /* drawn at 2 board px a dot (size medium, as the wings): the chest of a 128 px hero */
export const meta = {
  name: 'Ultimate cast', size: [300, 300], origin: [150, 250], duration: 2.1, loop: false, fps: 30,
  options: { palette: ['#1a1030', '#3a2060', '#6a38a8', '#9a5ad8', '#c890ff', '#e0c0ff', '#f4e8ff', '#ffffff'], seed: 3, part: 'all', look: 'column' }
};
/* which look each ultimate has (js/engine/ultimates.js ids) */
export const LOOK = {
  judgement: 'quick', infernal: 'quick', conversion: 'quick',   /* Dec 21: the Archangel's staff, the Gospel's book, the Infernalist's staff are the show (game.js streamTo) */
  moonfall: 'moon',
  crescendo: 'swell', mark: 'swell',
  purge: 'quick', heresy: 'quick', consecration: 'quick',   /* Dec 21: the Paladin's hammer and her forms' flails are the show (fx/paladins-ult.js) */
  frenzy: 'quick', rally: 'quick',   /* the Berserker's roar and the Commander's banner are their own show (fx/forms-ult.js, fx/rally-banner.js) */
  slam: 'quick',   /* the Warrior's Ground slam: his swing and the ground are the show (fx/slam.js); Dec 13: the beam "doesnt fit the idea of warrior" */
  inferno: 'quick', blizzard: 'quick', fusionorb: 'quick',   /* Dec 21: the Mage's staff is the show, the power gathering into its head (fx/mages-ult.js) */
  storm: 'storm', tornado: 'quick',   /* Dec 21: the Shaman's staff sends the wind (game.js ultCue) */
  doom: 'shadow', demongate: 'shadow',
  spikes: 'quick', roots: 'quick', enrage: 'quick',   /* Dec 21: the Druid's staff is the show (fx/druids-ult.js) */ tectonic: 'quick', clones: 'vanish',   /* Dec 21: the Earthcaller's hammer is the show */
  spear: 'quick', traps: 'quick', poisonflask: 'quick', oil: 'quick', flies: 'quick', surge: 'quick', barricade: 'quick',
  fan: 'quick',   /* Dec 21: the Rogue's throws are the show (render.js POSES) */
  orbit: 'quick', ricochet: 'quick', piercing: 'quick'   /* Dec 21: the Hunter draws her bow; the wind gathers round her arrow (fx/gale.js), no column from the sky */
};
/* the light an ultimate is cast in when the hero's own colour isn't its colour: the Hunter is gold, her gale is blue */
export const castColor = def => (def.ultimate === 'slam' ? '#5a9cff' : def.ultimate === 'piercing' ? '#4aacf6' : def.color || '#ffd84a');
export const lookOf = ult => LOOK[ult] || 'column';

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed || 3), part = o.part || 'all', look = o.look || 'column';
  const B = part !== 'front', F = part !== 'back';   /* played twice in the game: 'back' under the hero, 'front' over him */
  const ps = new FloorParticles({ rng: R, sparks: [C[7], C[6], C[5], C[4], C[3]], ground: () => 4 }), lights = new Lights();
  const quick = look === 'quick' || look === 'vanish';
  /* the sparks drawn in: each on its own spiral from far out to the chest */
  const pull = Array.from({ length: quick ? 16 : 46 }, () => ({ a: R.range(0, TAU), r: R.range(60, 120), d: R.range(0, 0.08), spin: R.range(1.6, 2.6) * (R.chance(0.5) ? 1 : -1), c: R.pick([C[5], C[6], WHITE]) }));
  const strikes = Array.from({ length: 5 }, (_, i) => ({ at: [0, 0.07, 0.16, 0.3, 0.45][i], x: R.range(40, 100) * (i % 2 ? 1 : -1), y: R.range(-14, 14), seed: Math.floor(R.range(1, 9999)) }));
  let t = 0, burst = false;
  const spawnStars = (n, h) => { for (let i = 0; i < n; i++) { const y = R.range(h, -10), x = R.range(-1, 1) * (26 + 40 * (1 - y / TOP)); ps.spawn(P.STAR, x, y, R.range(-12, 12), R.range(-26, -6), R.range(0.9, 1.45), R.pick([WHITE, C[6], C[5], C[5]]), R.range(0.8, 2), R.range(0, 0.35)); } };
  const ring = (n, kind, v0, v1, life, cols, size, dy = 0, flag = 0) => { for (let i = 0; i < n; i++) { const a = R.range(0, TAU), v = R.range(v0, v1); ps.spawn(kind, Math.cos(a) * 6, CHEST + dy + Math.sin(a) * 4, Math.cos(a) * v, Math.sin(a) * v * 0.85, R.range(life[0], life[1]), R.pick(cols), R.range(size[0], size[1]), 0, flag); } };
  const release = () => {
    burst = true;
    lights.add(0, CHEST, quick ? 70 : 120, C[3], quick ? 0.6 : 0.8, quick ? 0.4 : 0.9);
    lights.add(0, CHEST, 40, WHITE, 0.6, 0.12);
    if (look === 'column') {
      lights.add(0, -110, 70, C[4], 0.4, 0.7);
      for (let i = 0; i < 70; i++) { const a = -Math.PI / 2 + R.range(-1.15, 1.15), v = R.range(160, 360); ps.spawn(P.SPARK, R.range(-6, 6), CHEST + R.range(-8, 8), Math.cos(a) * v, Math.sin(a) * v, R.range(0.7, 1.3), WHITE, R.range(0.8, 1.6)); }
      ring(40, P.MOTE, 150, 320, [0.2, 0.4], [WHITE, C[6], C[5]], [0.8, 1.2]);
      spawnStars(34, TOP * 0.9);
      for (let i = 0; i < 26; i++) ps.spawn(P.EMBER, R.range(-30, 30), R.range(-80, -6), R.range(-20, 20), R.range(-60, -20), R.range(0.9, 1.35), R.pick([C[6], C[5], C[4]]), R.range(0.8, 1.4), R.range(0, 0.5));
    } else if (look === 'roar') {
      for (let i = 0; i < 36; i++) { const side = i % 2 ? 1 : -1, a = R.range(-0.35, 0.35), v = R.range(260, 460); ps.spawn(P.STREAK, side * 8, CHEST + R.range(-24, 16), side * Math.cos(a) * v, Math.sin(a) * v * 0.5, R.range(0.12, 0.24), R.pick([WHITE, C[6], C[5]]), 1, R.range(0, 0.06)); }
      for (let i = 0; i < 40; i++) ps.spawn(P.FIRE, R.range(-18, 18), R.range(-60, -4), R.range(-20, 20), R.range(-90, -40), R.range(0.3, 0.6), R.pick([C[6], C[5], C[4]]), R.range(1.5, 2.6), R.range(0, 0.6));
      for (let i = 0; i < 40; i++) { const a = R.range(0, TAU), v = R.range(90, 180); ps.spawn(P.DUST, Math.cos(a) * 8, 2 + Math.sin(a) * 3, Math.cos(a) * v, Math.sin(a) * v * 0.85, R.range(0.5, 0.9), R.pick([C[2], C[3]]), R.range(3, 5)); }
      for (let i = 0; i < 30; i++) { const a = -Math.PI / 2 + R.range(-1.4, 1.4), v = R.range(120, 260); ps.spawn(P.SPARK, 0, CHEST, Math.cos(a) * v, Math.sin(a) * v, R.range(0.5, 1), WHITE, 1.2); }
      spawnStars(12, -120);
    } else if (look === 'nova') {
      ring(90, P.FIRE, 140, 300, [0.3, 0.45], [0], [3, 5], 20, PF.SMOKES);
      ring(30, P.SPARK, 160, 320, [0.5, 1], [WHITE], [1, 1.5], 0);
      for (let i = 0; i < 34; i++) ps.spawn(P.EMBER, R.range(-60, 60), R.range(-40, 0), R.range(-30, 30), R.range(-80, -30), R.range(0.9, 1.4), R.pick([WHITE, '#ffe27a', '#ffae35', C[5]]), R.range(0.8, 1.4), R.range(0, 0.5));
      spawnStars(10, -120);
    } else if (look === 'frost') {
      ring(60, P.FLAKE, 120, 260, [0.9, 1.4], [WHITE, C[6], C[5]], [1, 2]);
      ring(22, P.VAPOUR, 60, 140, [0.6, 1.1], [C[5], C[6]], [4, 7], 20);
      ring(30, P.STREAK, 260, 420, [0.12, 0.22], [WHITE, C[6]], [1, 1]);
      spawnStars(24, -140);
    } else if (look === 'storm') {
      for (const s of strikes) for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + R.range(-1.3, 1.3), v = R.range(80, 200); ps.spawn(P.SPARK, s.x, s.y, Math.cos(a) * v, Math.sin(a) * v, R.range(0.3, 0.7), WHITE, 1, s.at + 0.05); }
      ring(30, P.MOTE, 150, 300, [0.2, 0.4], [WHITE, C[6]], [0.8, 1.2]);
      spawnStars(16, -150);
    } else if (look === 'shadow') {
      for (let i = 0; i < 26; i++) ps.spawn(P.SMOKE, R.range(-30, 30), R.range(-30, 0), R.range(-30, 30), R.range(-70, -30), R.range(0.8, 1.3), C[2], R.range(3, 5), R.range(0, 0.3), PF.BIG);
      for (let i = 0; i < 40; i++) ps.spawn(P.MOTE, R.range(-40, 40), R.range(-60, 0), R.range(-20, 20), R.range(-110, -50), R.range(0.6, 1.1), R.pick([C[6], C[5], C[4]]), R.range(0.8, 1.4), R.range(0, 0.5));
      ring(30, P.STREAK, 200, 380, [0.14, 0.26], [C[6], C[5]], [1, 1]);
      for (let i = 0; i < 20; i++) ps.spawn(P.EMBER, R.range(-40, 40), R.range(-80, -10), R.range(-25, 25), R.range(-60, -20), R.range(0.9, 1.35), R.pick([C[5], C[4]]), R.range(0.8, 1.3), R.range(0, 0.5));
    } else if (look === 'swell') {
      for (let i = 0; i < 90; i++) { const a = R.range(0, TAU), v = R.range(140, 260); ps.spawn(P.MOTE, Math.cos(a) * 10, Math.sin(a) * 4, Math.cos(a) * v, Math.sin(a) * v * 0.85, R.range(0.35, 0.6), R.pick([WHITE, C[6], C[5]]), R.range(0.8, 1.3), R.range(0, 0.12)); }
      for (let i = 0; i < 40; i++) { const a = R.range(0, TAU), v = R.range(100, 200); ps.spawn(P.DUST, Math.cos(a) * 10, 2 + Math.sin(a) * 3, Math.cos(a) * v, Math.sin(a) * v * 0.85, R.range(0.5, 0.8), R.pick([C[4], C[5]]), R.range(3, 5)); }
      for (let i = 0; i < 30; i++) { const a = R.range(0, TAU), d = R.range(30, 120); ps.spawn(P.STAR, Math.cos(a) * d, Math.sin(a) * d * 0.85 - R.range(0, 30), R.range(-6, 6), R.range(-40, -15), R.range(0.8, 1.3), R.pick([WHITE, C[6], C[5]]), R.range(0.8, 1.6), R.range(0.1, 0.45)); }
    } else if (look === 'vanish') {
      for (let i = 0; i < 24; i++) ps.spawn(P.SMOKE, R.range(-20, 20), CHEST + R.range(-30, 30), R.range(-60, 60), R.range(-40, 10), R.range(0.6, 1.1), C[1], R.range(3, 5), 0, PF.BIG);
      for (let i = 0; i < 24; i++) { const side = i % 2 ? 1 : -1; ps.spawn(P.STREAK, side * 6, CHEST + R.range(-30, 20), side * R.range(300, 480), R.range(-30, 30), R.range(0.12, 0.22), R.pick([C[6], C[5]]), 1, R.range(0, 0.1)); }
      ring(30, P.MOTE, 100, 200, [0.4, 0.8], [C[6], C[5], C[4]], [0.8, 1.2]);
    } else if (look === 'moon' || look === 'call') {
      for (let i = 0; i < 46; i++) ps.spawn(P.STREAK, R.range(-16, 16), CHEST + R.range(-10, 10), R.range(-20, 20), R.range(-260, -160), R.range(0.25, 0.5), R.pick([WHITE, C[6], C[5]]), 1, R.range(0, 0.35));
      spawnStars(30, -170);
      ring(24, P.MOTE, 100, 200, [0.3, 0.5], [WHITE, C[6]], [0.8, 1.2]);
    } else if (look === 'grow') {
      for (let i = 0; i < 50; i++) { const a = R.range(0, TAU), d = R.range(20, 70); ps.spawn(P.FLAKE, Math.cos(a) * d, Math.sin(a) * d * 0.85, -Math.sin(a) * 60, R.range(-120, -60), R.range(0.9, 1.4), R.pick(['#b4e070', '#7cc048', '#4f9a3a', C[5]]), R.range(2, 3), R.range(0, 0.4)); }
      for (let i = 0; i < 30; i++) ps.spawn(P.MOTE, R.range(-50, 50), R.range(-10, 0), R.range(-10, 10), R.range(-120, -60), R.range(0.6, 1.1), R.pick([WHITE, '#e4ffb0', C[5]]), 1, R.range(0, 0.4));
      spawnStars(14, -130);
    } else if (look === 'quake') {
      for (let i = 0; i < 40; i++) { const a = -Math.PI / 2 + R.range(-1.3, 1.3), v = R.range(140, 300); ps.spawn(P.GRIT, R.range(-30, 30), 0, Math.cos(a) * v, Math.sin(a) * v, R.range(0.8, 1.3), R.pick(['#69492a', '#8e6638', '#b88a52', '#47321e']), R.range(2, 3.5)); }
      for (let i = 0; i < 46; i++) { const a = R.range(0, TAU), v = R.range(90, 200); ps.spawn(P.DUST, Math.cos(a) * 10, 2 + Math.sin(a) * 3, Math.cos(a) * v, Math.sin(a) * v * 0.85, R.range(0.6, 1.1), R.pick(['#927a58', '#b89f78', C[3]]), R.range(3, 5.5)); }
      ring(20, P.SPARK, 140, 260, [0.4, 0.8], [WHITE], [1, 1.4], 30);
    } else {   /* quick */
      ring(14, P.STREAK, 280, 420, [0.1, 0.18], [WHITE, C[6]], [1, 1]);
      ring(16, P.SPARK, 120, 240, [0.3, 0.6], [WHITE], [1, 1.3]);
      spawnStars(8, -100);
    }
  };
  return {
    update(dt) {
      t += dt;
      if (!burst && t >= WIND) release();
      if (look === 'column' && burst && t < 1.1 && R.chance(26 * dt)) ps.spawn(P.STAR, R.range(-6, 6), R.range(TOP, -20), R.range(-30, 30), R.range(-20, 10), R.range(0.4, 0.8), R.pick([WHITE, C[6]]), R.range(0.6, 1.4));
      ps.update(dt); lights.update(dt);
    },
    drawBack(p) {
      if (F) ps.draw(p, 'back');
      if (B && t > WIND) {   /* the light pooled round his feet, soft and fading (light, not a ring) */
        const u = clamp((t - WIND) / 1.2);
        p.glow(0, 0, (quick ? 40 : 70) * (0.6 + 0.4 * ease.outCubic(u)), C[4], 0.55 * (1 - u));
      }
    },
    draw(p) {
      if (t < WIND) { if (!F) return;   /* 1. the gather */
        const u = t / WIND;
        for (const b of pull) {
          const k = clamp((u - b.d) / (1 - b.d)), e = ease.inCubic(k), r = b.r * (1 - e), an = b.a + b.spin * e;
          if (k <= 0) continue;
          const x = Math.cos(an) * r, y = CHEST + Math.sin(an) * r * 0.75;
          p.glow(x, y, 4, b.c, 0.5 * k);
          p.dot(x, y, b.c); if (k > 0.5) p.dot(x - Math.cos(an) * 2, y - Math.sin(an) * 1.5, C[5], 0.6);
        }
        p.glow(0, CHEST, 10 + 26 * u * u, C[5], 0.3 + 0.6 * u);
        p.ellipse(0, CHEST, 2 + 5 * u, 2 + 5 * u * (1 - 0.4 * u), u > 0.7 ? WHITE : C[6]);   /* it squashes flat just before */
        return;
      }
      const s = t - WIND;
      if (look === 'column') column(p, s, C, B, F);
      if (look === 'storm' && F) for (const st of strikes) {   /* bolts from the sky, each held 2 frames bright, then flickering out */
        const q = s - st.at; if (q < 0 || q > 0.2) continue;
        const r = new Rng(st.seed + Math.floor(q * 30)), path = bolt(r, st.x * 0.6 + r.range(-20, 20), TOP, st.x, st.y, { jag: 0.25, depth: 5 }), k = q < 0.06 ? 1 : 1 - (q - 0.06) / 0.14;
        for (const f of [path, ...forks(r, path, { count: 2, len: 22 })]) arc(p, f, C, k * (f === path ? 1 : 0.6));
        if (q < 0.06) { p.glow(st.x, st.y, 30, C[5], 0.8); p.circle(st.x, st.y, 4, WHITE); }
      }
      if (look === 'swell' && B && s < 0.7) {   /* the light rolled out over the ground, soft, not a ring */
        const u = s / 0.7; p.glow(0, 0, 30 + 110 * ease.outCubic(u), C[4], 0.45 * (1 - u));
      }
      if (look === 'moon' && F && s < 1.4) {   /* a crescent over his head, shining as the moon is called (squash: it swells, then settles) */
        const k = s < 0.15 ? ease.outBack(s / 0.15) : 1, a = s < 1 ? 1 : 1 - (s - 1) / 0.4, r = 14 * k, cy = CHEST - 62;
        p.glow(0, cy, 40, C[5], 0.5 * a);
        p.shade(-r - 1, cy - r - 1, r + 1, cy + r + 1, (x, y, out) => { out.a = a; const d = Math.hypot(x, y - cy), d2 = Math.hypot(x - r * 0.45, y - cy + r * 0.3); if (d > r || d2 < r * 0.82) return; return d > r * 0.85 ? C[6] : WHITE; });
      }
      if (look === 'roar' && F && s < 0.3) {   /* the shout: a flash pushed out sideways (stretch) */
        const u = s / 0.3; p.glowLine(-90 * ease.outCubic(u), CHEST, 90 * ease.outCubic(u), CHEST, 18 * (1 - u), C[5], 0.6 * (1 - u));
      }
      if (look === 'nova' && B && s < 0.5) {   /* the fire's light rolling out over the ground */
        const u = s / 0.5; p.glow(0, 0, 40 + 80 * ease.outCubic(u), '#ff8a2a', 0.5 * (1 - u));
      }
      if (!F) return;
      /* the flash: held 3 frames, then a star that shrinks away */
      if (s < 0.1) { p.circle(0, CHEST, (quick ? 9 : 14) - s * 80, WHITE); p.glow(0, CHEST, quick ? 30 : 50, C[5], 0.7); }
      if (s < 0.35) flare(p, 0, CHEST, (quick ? 40 : 70) * Math.pow(1 - s / 0.35, 1.2), 1 - s / 0.35, C.slice(3));
      if (!quick) for (let i = 0; i < 6; i++) {   /* a few twinkles that flash big (the eye catches them) */
        const k = (s * 2.2 + i * 0.37) % 1, x = Math.sin(i * 7.3) * (30 + i * 9), y = CHEST - 20 - i * 22;
        if (s < 1.4 && k < 0.3) sparkle(p, x, y, 2 + 4 * Math.sin(k / 0.3 * Math.PI), WHITE, C[5]);
      }
      ps.draw(p, 'front');
      lights.draw(p);
    },
  };
}

/* the column of light behind the hero (look 'column'): shoots up in 0.1 s (stretch), thickens and thins away (squash);
   ribbons of light spiral up it, the near half in front of the hero, the far half behind; a burst swells at the chest */
function column(p, s, C, B, F) {
  const up = ease.outCubic(clamp(s / 0.1)), fade = 1 - clamp((s - 0.15) / 0.75), top = TOP * up;
  if (B && fade > 0) {
    const w = 4 + 10 * ease.outCubic(clamp(s / 0.45));
    p.glowLine(0, 0, 0, top, 26 + w * 2, C[3], 0.35 * fade);
    p.glowLine(0, 0, 0, top, 10 + w, C[4], 0.3 * fade);
    for (let y = 0; y > top; y--) {   /* bands across: a white core, then the form's colours out to a dark rim; a point at the top */
      const v = y / top, wob = noise(y * 0.12 - s * 26, 3) * 2, hw = (w * (1 - v * 0.55) * (v > 0.85 ? (1 - v) / 0.15 : 1) + wob) * Math.sqrt(fade);
      if (hw < 0.7) continue;   /* it thins away (whole pixels, no see-through dither) */
      for (let x = Math.round(-hw); x < Math.round(hw); x++) {
        const d = Math.abs(x + 0.5) / hw, n = noise(x * 0.4 + y * 0.18 - s * 40, 2) * 0.18;
        p.dot(x, y, d + n < 0.18 ? WHITE : d + n < 0.4 ? C[6] : d + n < 0.7 ? C[5] : C[4]);
      }
      p.dot(Math.round(-hw) - 1, y, C[3]); p.dot(Math.round(hw), y, C[3]);
    }
  }
  if (s < 1.1) for (let r = 0; r < 3; r++) {
    const head = clamp(s / 0.7) * TOP * 1.05, al = 1 - clamp((s - 0.6) / 0.5);
    for (let i = 0; i < 46; i++) {
      const y = head + i * 3.2; if (y > 0 || y < TOP) continue;
      const ph = r * TAU / 3 + y * 0.09 + s * 6, rad = 10 + 26 * (1 - y / TOP) * 0.6 + 6, x = Math.cos(ph) * rad, front = Math.sin(ph) > 0;
      const k = (1 - i / 46) * al * (front ? 1 : 0.45);
      if (k < 0.15 || (front ? !F : !B)) continue;
      p.glow(x, y, 5, C[5], 0.3 * k); p.rect(Math.round(x), Math.round(y), 2, 2, i < 4 ? WHITE : i < 18 ? C[6] : C[5], front ? 1 : 0.6); if (front && i < 10) p.dot(Math.round(x), Math.round(y), WHITE);
    }
  }
  if (B && s < 0.45) {
    const u = s / 0.45, r = 6 + 34 * ease.outCubic(u), hol = u * 0.9;
    p.shade(-r - 2, CHEST - r - 2, r + 2, CHEST + r + 2, (x, y, out) => {
      const dy = (y - CHEST) / 0.85, d = Math.hypot(x, dy), e = r * (1 + 0.12 * noise(Math.atan2(dy, x) * 3 + s * 20, 3));
      if (d > e || d < e * hol) return;
      const v = (d - e * hol) / (e * (1 - hol)); out.k = 0.12 * (1 - u);
      return v > 0.8 ? C[6] : v > 0.55 ? C[5] : v > 0.25 ? C[4] : C[3];
    });
  }
}
/* one bolt: a soft glow along it, a coloured halo line, a white core */
function arc(p, path, C, k) {
  if (k <= 0.05) return;
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1], [bx, by] = path[i];
    p.glowLine(ax, ay, bx, by, 6, C[4], 0.25 * k);
    p.line(ax + 1, ay, bx + 1, by, C[5], k * 0.8);
    p.line(ax, ay, bx, by, WHITE, Math.min(1, k * 1.4));
  }
}
