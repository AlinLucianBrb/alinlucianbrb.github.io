/* What lives round each evolved form (Dec 19: "Evolutions sprites shouldnt be busy with effects. We should make them as
   vfx", then "you need to add the effects from the sprites as vgfx"): the ice shards, rocks, embers, notes, flames and
   sparks that were painted into the sprites, as live effects that stay with the hero. New sprites can be clean: the effect
   comes from here. Drawn every frame by render.js (presence), at the hero's own pixel size, in two pictures: 'back' behind
   the figure and 'front' over it, so what circles him really goes round him.
   PRESENCE is the table: form -> its pieces, each { do: <a piece below>, at: [x, y] in the 160 px idle frame, ... }.
   When a form gets a new sprite, only those numbers change. moves: where the piece called 'tip' goes on an attack's frames
   (null: hidden there); frames not listed keep its idle place.
   Every piece is a closed form of the time (no simulation), so it costs little and both pictures agree.
   Pieces are the library's own: fire tongues and embers (fire/_lib.js), rocks and leaves (nature/_lib.js), bolts, ice
   crystals, runes, notes and feathers from the heroes' other effects here; the smoke curls are Toxic puddle's ribbon.
   Disney's rules: everything gathers small before it lets go, a drop swells at the blade's tip before it falls and the
   staff's light draws in before it beats (anticipation); drops and sparks are long when fast, flat when they land (squash and
   stretch); on an attack the fire and light flare up, then sink back (follow-through: aim.hit); sparks are quick, rocks and
   the halo slow (timing); all of it sways, circles or falls on curves (arcs). */
import { sparkle, bolt, hex, Rng, clamp, smooth, rand, TAU, WHITE, FIRE_RAMP } from '../../vendor/pixelfx/core/index.js';
import { cycle } from '../../vendor/pixelfx/core/particles.js';
import { flameTongue, ember, solid, noiseFor } from '../../vendor/pixelfx/fx/fire/_lib.js';
import { drawRock, stoneShape, drawLeaf } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { LEAF, ICE } from './shots.js';
import { iceCrystal } from './elements.js';
import { HOLY, plus, note, feather } from './holy.js';
import { VOID, CRIMSON, rune } from './umbra.js';
import { ramp as voltsOf, drawBolt } from './lightning.js';
import { EARTH } from './pillar.js';
import { WRAP } from './floor.js';

const num = c => (typeof c === 'string' ? hex(c) : c), H = s => s.split(' ').map(hex);
const V = VOID.map(num), R_ = CRIMSON.map(num), G = HOLY.map(num), I = ICE.map(num), L = LEAF.map(num), E = EARTH.map(num);
/* hot first, as the library's tongues want them */
const HOT = {
  fire: FIRE_RAMP,
  hell: H('#ffffff #ffe9a0 #ffc060 #ff8a3a #ff4a2a #d0282a #8a141a #4a0a10 #1a0408'),
  void: H('#ffffff #f6eaff #cfa6ff #b47af5 #9d5cec #6f2cc0 #461a84 #2a1150 #150c26'),
  ghost: H('#ffffff #f0ffd8 #d0ff9a #a8f060 #6ad03a #3f9a2a #256a22 #123a14 #0a2410'),
};
const PETAL = H('#4a1e2e #8a3a52 #c86a86 #e894a8 #f8bcc8 #ffdce2 #fff0f2 #ffffff');
const MOON = H('#1a2450 #3a5090 #6a8cd0 #a0c4f4 #d4eaff #ffffff'), POISON = H('#123a14 #3f7a2a #7ad04b #c8f08a #f4ffd8');
const N = noiseFor(0), noiseAt = t => (rate, seed, off) => N(t, rate, seed, off);

/* a ring's points, for the halo and the sigil */
function oval(p, x, y, rx, ry, c, a, keep) {
  const n = Math.ceil(rx * TAU / 1.1);
  for (let i = 0; i < n; i++) { const g = i / n * TAU; if (!keep || keep(g)) p.dot(x + Math.cos(g) * rx, y + Math.sin(g) * ry, c, a); }
}
/* how a heart of light breathes: drawn in a little, then a beat, then easing off */
const breath = (t, T = 2.2, ph = 0) => { const u = (t / T + ph) % 1; return u < 0.2 ? 1 - 0.18 * Math.sin(u / 0.2 * Math.PI / 2) : 0.82 + 0.18 * Math.exp(-(u - 0.2) * 3) * 2; };
const inOut = (u, a = 0.2, b = 0.7) => smooth(0, a, u) * (1 - smooth(b, 1, u));

/* ---- the pieces: (p, its line of the table, c). c: { t, g (0..1, just attacked), back, P(x, y) -> its place from the
   foot, mirrored with the hero, m (-1 mirrored), seed } ---- */
const PIECES = {
  /* a fire standing on something: three tongues, the middle one tallest, and light on it */
  flame(p, s, c) {
    if (c.back !== !!s.back) return;
    const [x, y] = c.P(...s.at), n = noiseAt(c.t), R = HOT[s.pal], h = s.h * (0.88 + 0.12 * N(c.t, 3, 5)) * (1 + 0.45 * c.g), w = s.w || s.h * 0.3, lean = -c.m * (s.lean ?? 3);
    p.glow(x, y - h * 0.35, h * 1.1, R[4], 0.22 + 0.2 * c.g);
    solid(p, x, y - w * 0.4, w * 1.05, R[6]); solid(p, x, y - w * 0.5, w * 0.8, R[4]);   /* its round foot */
    for (const [dx, k, i] of [[-0.75, 0.55, 1], [0.8, 0.64, 2], [0, 1, 3]]) flameTongue(p, x + dx * w, y - Math.abs(dx) * w * 0.7, h * k * (0.9 + 0.15 * N(c.t, 4, 20 + i)), w * (0.45 + 0.45 * k), lean * k + dx * 2, n, i * 11, R);
  },
  /* licks of flame along a burning hem: from a line of points, each rising and dying in turn */
  hem(p, s, c) {
    if (c.back) return;
    const n = noiseAt(c.t), R = HOT[s.pal];
    s.pts.forEach((q, i) => {
      const u = (c.t / (0.9 + 0.35 * rand(i, 3)) + rand(i, 7)) % 1, k = Math.sin(Math.PI * Math.pow(u, 0.7)), h = s.h * k * (0.75 + 0.5 * rand(i, 9)) * (1 + 0.3 * c.g);
      const [x, y] = c.P(...q);
      if (h > 2) { flameTongue(p, x, y, h, 1.2 + h * 0.2, -c.m * -2.5, n, i * 7, R); p.glow(x, y - h / 2, h, R[5], 0.14 * k); }
    });
  },
  /* embers: up off him on a swaying path, cooling */
  embers(p, s, c) {
    const R = HOT[s.pal], cols = [R[1], R[3], R[4], R[6]], [w0, w1] = s.x;
    cycle(c.t, 3.2, s.n, 31, r => r.range(1.1, 2), (age, life, r, i) => {
      if ((i % 3 === 0) !== c.back) return;
      const u = age / life, x0 = r.range(w0, w1), y0 = r.range(s.y[0], s.y[1]), v = r.range(16, 30), ph = r.range(0, TAU), sw = r.range(2, 5), sz = r.next() < 0.45 ? 2 : 1;
      const [x, y] = c.P(x0 + Math.sin(age * 3 + ph) * sw * (0.4 + u), y0 - v * age - 4 * age * age);
      ember(p, x, y, 1 - u, sz, cols, age * 30 + ph);
    });
  },
  /* curls of smoke torn off a cloak: Toxic puddle's vapour ribbon, in the form's colours, two dots thick */
  smoke(p, s, c) {
    const C = s.pal === 'void' ? V : R_;
    cycle(c.t, 3.4, s.pts.length * 3, 47, r => r.range(1.7, 2.5), (age, life, r, i) => {
      if ((i % 3 === 1) !== c.back) return;
      const q = s.pts[i % s.pts.length], u = age / life, rise = r.range(13, 20), len = r.range(26, 42), amp = r.range(2.5, 4.5), w = r.range(0.14, 0.22), ph = r.range(0, TAU);
      const head = rise * age, tail = Math.max(0, head - len), k = inOut(u, 0.12, 0.55);
      for (let h = tail; h <= head; h += 0.5) {
        const f = (h - tail) / Math.max(1, head - tail), a = k * Math.sin(Math.PI * f), [x, y] = c.P(q[0] + amp * Math.sin(h * w + ph + age * 1.5) * (0.3 + f) + h * 0.22, q[1] - h);
        if (a < 0.05) continue;
        const th = 2.4 * Math.sin(Math.PI * Math.min(1, f * 1.1)) * (1 - 0.4 * u);   /* fat in the middle, thin at both ends */
        for (let j = -th; j <= th; j += 1) p.dot(x + j, y, j < -th * 0.3 ? C[5] : j < th * 0.5 ? C[4] : C[2], a * (1 - 0.35 * Math.abs(j) / (th + 1)));
      }
    });
  },
  /* things that circle him: a flat ring round the body, behind him on the far side, each bobbing on its own beat */
  orbit(p, s, c) {
    for (let i = 0; i < s.n; i++) {
      const a = i / s.n * TAU + c.t * s.spin + rand(i, 1) * 0.5, z = Math.sin(a);
      if ((z < 0) !== c.back) continue;
      const R = s.r * (0.88 + 0.24 * rand(i, 2)) * (1 + 0.12 * c.g), hgt = s.at[1] + (rand(i, 4) - 0.5) * s.tall + Math.sin(c.t * (1.1 + rand(i, 5)) + i * 2) * 3;
      const [x, y] = c.P(s.at[0] + Math.cos(a) * R, hgt + z * R * WRAP * 0.5), B = (0.75 + 0.5 * rand(i, 6)) * (0.88 + 0.12 * z);
      ITEMS[s.item](p, x, y, B, i, c, z);
    }
  },
  /* a heart of light at a staff's head or a book: glow that breathes, a glint with growing arms, dust drawn in to it */
  light(p, s, c) {
    if (c.back) return;
    const [x, y] = c.P(...s.at), C = PALS[s.pal], b = breath(c.t), r = s.r * b * (1 + 0.5 * c.g);
    p.glow(x, y, r * 1.9, C[1], 0.3 + 0.25 * c.g);
    if (s.core) { const q = s.core * b * (1 + 0.35 * c.g); solid(p, x, y, q + 1, C[0]); solid(p, x, y, q, C[1]); solid(p, x, y, q * 0.6, WHITE); }   /* a ball of light */
    if (s.arm) sparkle(p, x, y, s.arm * b * (1 + 0.5 * c.g), C[2], C[1], 0.3);
    cycle(c.t, 2, s.dust ?? 5, 61, 0.8, (age, life, rr) => {
      const u = age / life, a = rr.range(0, TAU) + u * 1.2, d = r * 1.5 * (1 - u) + 1;
      p.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, u > 0.6 ? C[2] : C[1], inOut(u, 0.25, 0.85));
    });
  },
  /* a crescent of moonlight over the Lunar Druid's staff: it rocks slowly like a cradle, its horns glinting in turn */
  crescent(p, s, c) {
    if (c.back) return;
    const [x, y] = c.P(...s.at), r = s.r * (1 + 0.15 * c.g), a = c.m * (0.5 + 0.28 * Math.sin(c.t * 1.3)), ca = Math.cos(a), sa = Math.sin(a), R = Math.ceil(r) + 1;
    for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) {
      const u = (i * ca + j * sa) * c.m, v = -i * sa * c.m + j * ca, d = Math.hypot(u, v), e = Math.hypot(u + r * 0.42, v) - r * 0.86;
      if (d > r || e < 0) continue;
      p.dot(x + i, y + j, d > r - 1.2 ? WHITE : e < 1.2 ? MOON[2] : MOON[4], 1);
    }
    p.glow(x, y, r * 2, MOON[3], 0.3 + 0.25 * c.g);
  },
  /* the priest's staff: rays that turn a little and take turns to reach out */
  rays(p, s, c) {
    if (c.back) return;
    const [x, y] = c.P(...s.at), C = PALS[s.pal];
    for (let i = 0; i < 12; i++) {
      if (s.fan && Math.sin(i / 12 * TAU + 0.26) > -0.2) continue;   /* a book: only up out of its pages */
      const a = i / 12 * TAU + (s.fan ? 0.26 + 0.12 * Math.sin(c.t * 1.4) : c.t * 0.25), r1 = s.r * (i % 3 ? 0.62 : 1) * (0.85 + 0.2 * Math.sin(c.t * 2.6 + i * 2.1)) * (1 + 0.35 * c.g);
      for (let d = s.r * 0.42; d < r1; d += 0.7) p.dot(x + Math.cos(a) * d, y + Math.sin(a) * d, d < r1 * 0.6 ? C[2] : C[1], 1 - 0.6 * d / r1);
    }
  },
  /* a halo over the head: a flat ring, its far half behind the hair, a glint running round it */
  halo(p, s, c) {
    const [x, y] = c.P(s.at[0], s.at[1] + Math.sin(c.t * 1.7) * 1.2), run = c.t * 1.6;
    const half = g => (Math.sin(g) < 0) === c.back;
    oval(p, x, y + 1, s.r, s.r * 0.34, G[3], 1, half); oval(p, x, y, s.r, s.r * 0.34, G[5], 1, half);
    oval(p, x, y, s.r, s.r * 0.34, WHITE, 1, g => half(g) && ((g - run) % TAU + TAU) % TAU < 0.9);
    if (!c.back) p.glow(x, y, s.r * 1.3, G[4], 0.22 + 0.2 * c.g);
  },
  /* little lit things that drift up and fade: crosses, stars and motes of holy light */
  motes(p, s, c) {
    const C = PALS[s.pal];
    cycle(c.t, 4, s.n, 83, r => r.range(1.6, 2.6), (age, life, r, i) => {
      if ((i % 3 === 0) !== c.back) return;
      const u = age / life, k = inOut(u), dir = s.fall ? -1 : 1, v = r.range(8, 15), ph = r.range(0, TAU);
      const [x, y] = c.P(r.range(...s.x) + Math.sin(age * 2 + ph) * 4, r.range(...s.y) - dir * v * age), big = i % 2 === 0;
      if (k < 0.15) return;
      if (s.cross && big) plus(p, x, y, 2 + Math.round(k * 2), 1, k);
      else if (big) sparkle(p, x, y, 1 + 2.4 * k, C[2], C[1], 0.25 * k);
      else { p.dot(x, y, C[2], k); p.dot(x, y + 1, C[1], k); p.glow(x, y, 3, C[1], 0.3 * k); }
    });
  },
  /* the Gospel's music: notes leave the book in a curve round behind her, swaying, growing as they go */
  notes(p, s, c) {
    cycle(c.t, 4.4, s.n, 97, r => r.range(2.6, 3.4), (age, life, r, i) => {
      const u = age / life, far = r.range(62, 84), up = r.range(8, 34), under = i % 2, y1 = under ? 26 + r.range(0, 22) : -up;
      if ((u < 0.45 && i % 2 === 0) !== c.back) return;
      const [x, y] = c.P(s.at[0] + far * (1 - (1 - u) ** 2), s.at[1] - 12 * Math.sin(Math.PI * Math.min(1, u * 1.6)) + y1 * u + Math.sin(age * 4 + i) * 3), k = inOut(u, 0.15, 0.75);
      if (k > 0.15) note(p, x, y, 1, i % 3 ? G[4] : G[3], k, c.m);
    });
  },
  feathers(p, s, c) {
    cycle(c.t, 6, s.n, 113, r => r.range(3, 4), (age, life, r, i) => {
      if ((i % 2 === 0) !== c.back) return;
      const u = age / life, sw = Math.sin(age * 2.4 + i * 2), [x, y] = c.P(r.range(...s.x) + sw * 8, r.range(...s.y) + 13 * age - 3 * Math.abs(sw));
      feather(p, x, y, c.m * sw * 0.7 + 0.4, 8, 2.4, inOut(u, 0.12, 0.7), 1);
    });
  },
  /* lightning crawling round something: short bolts between points of a ring, a new one every tenth of a second, resting
     now and then; after an attack every one fires */
  arcs(p, s, c) {
    if (c.back) return;
    const [x, y] = c.P(...s.at), C = voltsOf('#ffe45c');
    for (let i = 0; i < s.n; i++) {
      const step = Math.floor(c.t * 10 + i * 0.37), u = (c.t * 10 + i * 0.37) % 1, r = new Rng(step * 13 + i * 71 + (s.seed || 0));
      if (r.next() > 0.72 + 0.28 * c.g) continue;
      const a = r.range(0, TAU), b = a + r.range(1.1, 2.2), q = r.next() < 0.3 ? 1.45 : 1;
      drawBolt(p, bolt(r, x + Math.cos(a) * s.r, y + Math.sin(a) * s.r, x + Math.cos(b) * s.r * q, y + Math.sin(b) * s.r * q, { jag: 0.35, depth: 3 }), C, 1.5, 1 - 0.45 * u);
    }
    cycle(c.t, 1.1, s.n + 1, 19, 0.32, (age, life, r) => {   /* sparks thrown off, quick, falling on a curve */
      const a = r.range(0, TAU), v = r.range(40, 70), k = 1 - age / life, X = x + Math.cos(a) * (s.r + v * age), Y = y + Math.sin(a) * (s.r + v * age) + 90 * age * age;
      p.line(X, Y, X - Math.cos(a) * 3 * k, Y - Math.sin(a) * 3 * k, k > 0.5 ? C[3] : C[2], k);
    });
    p.glow(x, y, s.r * 1.6, C[1], 0.26 + 0.3 * c.g + 0.06 * N(c.t, 12, 3));
  },
  /* poison off a blade: a drop swells at its tip, lets go, stretches as it falls, lands flat: a ring and two beads */
  drip(p, s, c) {
    if (c.back) return;
    const T = s.every || 1.7, u = (c.t / T + (s.ph || 0)) % 1, [x, y] = c.P(...s.at), fall = -y, tf = 0.42, hang = 0.45;
    const X = Math.round(x), drop = (yy, k, st) => {   /* a teardrop, a dark rim, a glint */
      const w = j => (j < 0 ? (1 + j / (5 + st)) * 2.7 * k / (1 + st * 0.06) : 2.7 * k * Math.sqrt(Math.max(0, 1 - (j / 3.2) ** 2)));
      for (const [g, q] of [[1, 0], [0, 1]]) for (let j = -Math.round(5 + st) - g; j <= 3 + g; j++) for (let i = -4; i <= 4; i++) if (Math.abs(i) <= w(j) + g * 0.9 && (g ? w(j) > 0 || Math.abs(i) < 1 : w(j) > 0)) p.dot(X + i, yy + j, q ? (i < 0 ? POISON[3] : POISON[2]) : POISON[0], 1);
      p.dot(X - 1, yy, POISON[4], 1); p.glow(X, yy, 6, POISON[2], 0.3);
    };
    if (u < hang) { const k = u / hang; if (k > 0.25) drop(y + k * 2, 0.5 + 0.6 * k, 0); }
    else if (u < hang + tf) { const k = (u - hang) / tf; drop(y + 2 + (fall - 3) * k * k, 1, 4 * k); }
    else {
      const k = (u - hang - tf) / (1 - hang - tf), r = 3 + 8 * Math.sqrt(k);
      oval(p, x, 0, r, r * 0.6, POISON[3], 1 - k); oval(p, x, 0, r * 0.6, r * 0.36, POISON[2], 1 - k);
      for (const d of [-1, 0.4, 1.2]) { const X1 = x + d * 9 * k, Y1 = -(9 - Math.abs(d) * 2) * Math.sin(Math.PI * k); p.dot(X1, Y1, POISON[3], 1 - k * 0.6); p.dot(X1, Y1 + 1, POISON[2], 1 - k * 0.6); }
    }
    p.glow(x, y, 6, POISON[2], 0.25);
  },
  /* a sigil: its runes riding a turning ring */
  sigil(p, s, c) {
    if (c.back !== !!s.back) return;
    const [x, y] = c.P(...s.at), C = PALS[s.pal], r = s.r * (1 + 0.15 * c.g), n = s.n || 6;
    if (s.ring !== false) oval(p, x, y, r, r, C[0], 0.9, g => Math.sin(g * 3 + c.t * 2) > -0.6);
    for (let i = 0; i < n; i++) {
      const a = i / n * TAU + c.t * 0.7, lit = 0.6 + 0.4 * Math.sin(c.t * 3 - i * TAU / n), rr = r + 4;
      rune(p, i, x + Math.cos(a) * rr, y + Math.sin(a) * rr, a, 2.2, lit > 0.8 ? C[2] : C[1], 0.45 + 0.55 * lit);
    }
    p.glow(x, y, r * 1.4, C[1], 0.16 + 0.25 * c.g);
  },
  /* a hero's own weather: leaves and petals on the wind round him, tumbling */
  leaves(p, s, c) {
    cycle(c.t, 4.6, s.n, 131, r => r.range(2.6, 3.6), (age, life, r, i) => {
      if ((i % 2 === 0) !== c.back) return;
      const u = age / life, a0 = r.range(0, TAU), a = a0 + age * r.range(0.9, 1.5), R = r.range(34, 52), y0 = r.range(20, 78), petal = i % 4 === 1;
      const [x, y] = c.P(s.at[0] + Math.cos(a) * R, y0 + 14 * age + Math.sin(age * 3 + a0) * 4), k = inOut(u, 0.12, 0.8);
      if (k > 0.1) drawLeaf(p, x, y, petal ? 7 : 10, petal ? 2.6 : 3, a + age * 2, age * 4 + a0, petal ? PETAL : GREEN, k);
    });
  },
};
const GREEN = [L[1], L[3], L[4], L[5], L[5], L[6], L[7], L[7]];   /* sunlit leaves: the dark half of the ramp is lost on the grass */
const PALS = { volt: H('#e0a020 #ffe45c #fff6c0'), holy: [G[3], G[4], G[5]], moon: [MOON[2], MOON[3], MOON[4]], leaf: [L[3], L[5], L[7]], ice: [I[2], I[4], I[6]], void: [V[4], V[5], V[6]], blood: [R_[3], R_[4], R_[5]], ghost: [POISON[1], POISON[2], POISON[3]], fire: [FIRE_RAMP[5], FIRE_RAMP[3], FIRE_RAMP[1]] };
const STONES = Array.from({ length: 10 }, (_, i) => stoneShape(new Rng(i + 5)));
/* what circles him: (p, x, y, size, which, c, depth) */
const ITEMS = {
  ice(p, x, y, B, i, c) { iceCrystal(p, x, y, -Math.PI / 2 + c.m * (0.35 + Math.sin(c.t * 0.9 + i) * 0.25), B * 1.15); p.glow(x, y, 7, I[4], 0.16); if (rand(Math.floor(c.t * 1.5 + i * 0.3), i) < 0.15) sparkle(p, x + 1, y - 2, 3 * Math.sin(Math.PI * ((c.t * 1.5 + i * 0.3) % 1)), I[6], I[4], 0.3); },
  rock(p, x, y, B, i, c) { drawRock(p, x, y, B * 6.2, c.t * (i % 2 ? 0.7 : -0.5) + i, STONES[i % 10], E); if (rand(i, Math.floor(c.t * 1.2 + i)) < 0.4) { const u = (c.t * 1.2 + i) % 1; p.dot(x + 1, y + 5 + 12 * u * u, E[5], 1 - u); } },   /* a crumb drops off it now and then */
  wisp(p, x, y, B, i, c) { const n = noiseAt(c.t), h = 13 * B * (1 + 0.3 * c.g); flameTongue(p, x, y, h, h * 0.27, Math.sin(c.t * 2 + i) * 3, n, i * 9, HOT.ghost); p.glow(x, y - h / 3, h, POISON[2], 0.25); },
  star(p, x, y, B, i, c) { sparkle(p, x, y, 1.5 + 1.8 * B * (0.6 + 0.4 * Math.sin(c.t * 3 + i * 2)), MOON[4], MOON[3], 0.25); },
};

export const PRESENCE = {
  assassin: [{ do: 'smoke', pal: 'void', pts: [[92, 56], [102, 78], [108, 100], [46, 92], [78, 34]] }],
  coldmage: [{ do: 'orbit', item: 'ice', n: 6, at: [66, 74], r: 47, tall: 64, spin: 0.45 }, { do: 'light', tip: true, at: [31, 28], r: 9, arm: 5, pal: 'ice' }, { do: 'motes', fall: true, n: 8, x: [36, 118], y: [30, 92], pal: 'ice' }],
  earthcaller: [{ do: 'orbit', item: 'rock', n: 8, at: [62, 84], r: 50, tall: 78, spin: 0.35 }],
  firemage: [{ do: 'flame', tip: true, at: [31, 33], h: 24, w: 6, pal: 'fire' }, { do: 'hem', pal: 'fire', h: 11, pts: [[94, 117], [108, 124], [120, 106], [132, 96], [60, 112], [44, 104]] }, { do: 'embers', pal: 'fire', n: 14, x: [30, 126], y: [60, 124] }],
  gospel: [{ do: 'light', tip: true, at: [43, 36], r: 14, pal: 'holy', dust: 10 }, { do: 'rays', fan: true, tip: true, at: [43, 38], r: 24, pal: 'holy' }, { do: 'notes', n: 11, at: [44, 36] }, { do: 'motes', cross: true, n: 6, x: [38, 112], y: [40, 116], pal: 'holy' }],
  heretic: [{ do: 'flame', tip: true, back: true, at: [46, 137], h: 42, w: 11, pal: 'void', lean: 2 }, { do: 'hem', pal: 'void', h: 13, pts: [[37, 134], [42, 139], [50, 139], [56, 133]] }, { do: 'embers', pal: 'void', n: 7, x: [38, 56], y: [106, 128] }],
  incantation: [{ do: 'light', tip: true, at: [51, 30], r: 13, core: 4, pal: 'holy', dust: 8 }, { do: 'rays', tip: true, at: [51, 30], r: 20, pal: 'holy' }, { do: 'halo', at: [80, 19], r: 14 }, { do: 'motes', n: 10, x: [40, 118], y: [44, 128], pal: 'holy' }],
  infernalist: [{ do: 'flame', tip: true, at: [33, 34], h: 27, w: 7, pal: 'hell' }, { do: 'flame', hand: true, at: [106, 62], h: 16, w: 3.6, pal: 'hell' }, { do: 'hem', pal: 'hell', h: 14, pts: [[42, 124], [50, 136], [66, 122], [84, 134], [100, 120], [112, 108], [120, 98]] }, { do: 'embers', pal: 'hell', n: 12, x: [34, 120], y: [70, 130] }],
  lightningmage: [{ do: 'light', tip: true, at: [30, 29], r: 8, core: 4, pal: 'volt', dust: 4 }, { do: 'arcs', tip: true, at: [30, 29], r: 13, n: 4 }, { do: 'arcs', hand: true, at: [84, 74], r: 9, n: 3, seed: 40 }],
  lunar: [{ do: 'crescent', tip: true, at: [34, 26], r: 10 }, { do: 'light', tip: true, at: [34, 26], r: 15, pal: 'moon', dust: 8 }, { do: 'orbit', tip: true, item: 'star', n: 4, at: [34, 26], r: 21, tall: 12, spin: 0.9 }, { do: 'motes', fall: true, n: 9, x: [22, 112], y: [34, 96], pal: 'moon' }],
  naturist: [{ do: 'light', tip: true, at: [34, 30], r: 12, arm: 5, pal: 'leaf', dust: 10 }, { do: 'leaves', at: [74, 70], n: 15 }, { do: 'motes', n: 9, x: [28, 120], y: [50, 120], pal: 'leaf' }],
  occult: [{ do: 'light', tip: true, at: [29, 26], r: 14, pal: 'void', dust: 14 }, { do: 'sigil', hand: true, at: [107, 42], r: 17, pal: 'void', ring: false }, { do: 'smoke', pal: 'void', pts: [[107, 58], [96, 60], [30, 44], [54, 124], [112, 108]] }],
  summoner: [{ do: 'sigil', tip: true, at: [34, 29], r: 13, pal: 'blood' }, { do: 'embers', pal: 'hell', n: 8, x: [22, 46], y: [24, 50] }, { do: 'embers', pal: 'hell', n: 5, x: [96, 106], y: [58, 64] }],
  witchdoctor: [{ do: 'flame', tip: true, back: true, at: [34, 42], h: 36, w: 11, pal: 'ghost', lean: 1 }, { do: 'orbit', item: 'wisp', n: 4, at: [66, 78], r: 46, tall: 62, spin: 0.5 }, { do: 'embers', pal: 'ghost', n: 6, x: [26, 42], y: [12, 34] }],
  toxicologist: [{ do: 'drip', tip: true, at: [38, 98], ph: 0 }, { do: 'drip', hand: true, at: [105, 99], ph: 0.45, every: 1.9 }, { do: 'drip', tip: true, off: [4, -10], at: [38, 98], ph: 0.5, every: 2.3 }, { do: 'drip', hand: true, off: [-6, -12], at: [105, 99], ph: 0.1, every: 2.6 }, { do: 'motes', n: 7, x: [34, 110], y: [78, 112], pal: 'ghost' }],
  totemist: [{ do: 'flame', tip: true, at: [36, 18], h: 18, w: 5, pal: 'fire' }, { do: 'light', tip: true, off: [-17, 10], at: [36, 18], r: 7, arm: 5, pal: 'ice' }, { do: 'arcs', tip: true, off: [17, 10], at: [36, 18], r: 8, n: 3 }, { do: 'embers', pal: 'fire', n: 5, x: [26, 46], y: [10, 30] }],
  archangel: [{ do: 'light', tip: true, at: [48, 21], r: 14, core: 3, arm: 11, dust: 9, pal: 'holy' }, { do: 'feathers', n: 6, x: [44, 116], y: [44, 84] }, { do: 'motes', n: 10, x: [40, 120], y: [40, 120], pal: 'holy' }],
};
/* the attack frames that carry a piece away from its idle place: [frame] -> [x, y], or null while it can't be seen */
const MOVES = {
  heretic: { tip: { 2: [38, 124] } },
  infernalist: { tip: { 2: null }, hand: { 2: null } },
  lightningmage: { hand: { 1: null, 2: null } },
  lunar: { tip: { 2: [88, 58], 3: [124, 106] } },
  toxicologist: { tip: { 2: [32, 100], 3: [28, 96] }, hand: { 1: [112, 100], 2: [118, 92], 3: [122, 90] } },
  totemist: { tip: { 3: null } },
  archangel: { tip: { 3: [40, 46] } },
};
/* where a piece stands on this attack frame (-1: idle); null: hidden */
export function placeOf(form, s, frame) {
  const m = MOVES[form] && frame >= 0 && MOVES[form][s.tip ? 'tip' : s.hand ? 'hand' : ''], at = m && frame in m ? m[frame] : s.at;
  return at && s.off ? [at[0] + s.off[0], at[1] + s.off[1]] : at;
}

/* aim { form, part: 'back' | 'front', foot [x, y] in the frame, flip (he faces right), hit (s since his last attack), frame
   (of his attack, -1 idle), id } */
export const AURA_OF_FORM = {
  meta: { name: 'Presence', size: [208, 184], origin: [104, 166], duration: 1, loop: true, fps: 20, options: { form: 'firemage', part: 'front' } },
  create(o) {
    const aim = () => o.aim || o; let t = (aim().id || 0) * 1.37 % 20, up = 0;
    return {
      update(dt) { t += dt; up = Math.min(1, up + dt * 2.5); },
      draw(p) {
        const a = aim(), list = PRESENCE[a.form]; if (!list) return;
        const [fx, fy] = a.foot || [64, 139], m = a.flip ? -1 : 1, frame = a.frame ?? -1;
        const hit = a.hit ?? 9, g = hit < 0.08 ? clamp(hit / 0.08) : Math.exp(-(hit - 0.08) * 5);   /* just attacked: up fast, sinking back */
        const c = { t, g: g * up, back: a.part === 'back', m, P: (x, y) => [(x - fx) * m, y - fy] };
        for (const s of list) {
          const at = s.at ? placeOf(a.form, s, frame) : undefined;
          if (at === null) continue;
          PIECES[s.do](p, at && at !== s.at ? { ...s, at } : s, c);
        }
      },
    };
  },
};
/* does anything of this form go behind it? (else one picture is enough) */
const FRONT_ONLY = new Set(['light', 'rays', 'arcs', 'drip', 'hem', 'crescent']);
export const hasBack = form => (PRESENCE[form] || []).some(s => !FRONT_ONLY.has(s.do) && !((s.do === 'flame' || s.do === 'sigil') && !s.back));
