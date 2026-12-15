/* The Poacher's poison (Dec 15: "a poisonous shot that should leave a trail of poison as it flies and on impact it should
   have a visual clue regarding the aoe damage from the burst of the poison"; the ultimate's traps "a pool of boiling poison
   that when stepping on it explodes").
   Built from the library's Toxic puddle (the black tar lit from inside by chartreuse veins, the glowing rim, the oily
   sheen, the glossy bubbles that dome, stretch and pop in a ripple ring, the vapour ribbons that curl up and fray) and its
   Acid splash (the crown, the spikes shedding beads, the drops, the steam wisps), seen from above for our board.
   - POISON_POOL: the trap. aim: W, its radius, R, how far its blast reaches (effect px); left: its seconds left. It drops
     in as a gob that splats into a pool (anticipation, squash), then boils; a faint ring of bubbles marks how far it will
     reach. It thins away in its last second.
   - POISON_BLAST: the trap going off. o.R: how far it reaches. The pool heaves up (anticipation), bursts in a crown, a
     ring of poison races out to exactly its reach and holds there a moment (the area it hurt), gas rolls out to it, beads
     fly on arcs and splat, steam curls up after (follow-through).
   - RING: the ring of a burst's reach, also used by the arrow's burst (cues.js TOXIC_BURST). */
import { Particles, Lights, P, Rng, fit, rand, smooth, ease, clamp, mix, hex, tileNoise, sparkle, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';

/* the library Toxic puddle's colours */
export const TAR = fit(['#06070a', '#0c100c', '#141a10', '#1e2814', '#2e3c18', '#5a7a1c', '#a6d42a', '#ecff86'], 8);
const SHEEN = fit(['#2a1648', '#5a2e8e', '#1e7a86', '#6adccc'], 4);
const GREY = hex('#b4b8ae');

/* a vapour ribbon (Toxic puddle): curls up, lit green low down, greying and fraying into wisps as it climbs */
export function ribbon(p, x0, y0, age, life, R, k) {
  const u = age / life, len = R.len, rise = R.rise, amp = R.amp, w = R.w, ph = R.ph;
  const head = rise * age, tail = Math.max(0, head - len), fray = smooth(0.35, 0.85, u), fade = smooth(0, 0.12, u) * (1 - smooth(0.5, 1, u)) * k;
  if (fade < 0.02) return;
  const n = fray > 0.05 ? 3 : 1;
  for (let h = tail; h <= head; h += 0.5) {
    const s = (h - tail) / Math.max(1, head - tail), cx = x0 + amp * Math.sin(h * w + ph + age * 1.6) * (0.3 + s), y = y0 - h, a = fade * Math.sin(Math.PI * s) * 0.45;
    const lit = Math.max(0, 1 - h / 22) * (1 - 0.6 * fray), VAP = mix(GREY, TAR[6], 0.75 * lit);
    for (let q = 0; q < n; q++) {
      const off = n === 1 ? 0 : fray * s * (q - 1) * 3 + fray * 2.5 * Math.sin(h * (0.35 + q * 0.17) + ph * (q + 1) + age * 2);
      p.blend(cx + off, y, VAP, a * (n === 1 ? 1 : 0.65 - 0.25 * fray) * (0.8 + 0.4 * lit));
    }
  }
}
const newRibbon = (R, x, y, t0) => ({ x, y, t0, life: R.range(1.4, 2.2), len: R.range(12, 20), rise: R.range(10, 15), amp: R.range(1.5, 3.5), w: R.range(0.18, 0.3), ph: R.range(0, TAU) });

/* the ring of a burst's reach: a ripple of poison racing flat over the ground out to r (the pop ring of the puddle's
   bubbles, big), white at its front, holding at r for a moment, then breaking into beads and sinking in. u: 0..1 its time */
export function reachRing(p, r, u, k = 1) {
  const go = 0.4, hold = 0.65, rr = r * (u < go ? ease.outCubic(u / go) : 1), al = u < hold ? 1 : 1 - (u - hold) / (1 - hold);
  if (al <= 0) return;
  const n = Math.max(24, Math.round(rr * 1.6));
  for (let i = 0; i < n; i++) {
    const a = i / n * TAU, x = Math.cos(a) * rr, y = Math.sin(a) * rr;
    if (u > hold && rand(i, 3, 7) < (u - hold) / (1 - hold)) continue;   /* breaking into beads */
    const c = u < go * 0.5 ? WHITE : u < hold ? TAR[7] : TAR[6];
    p.dot(x, y, c, al * k); p.dot(x * 0.97, y * 0.97, TAR[6], al * 0.6 * k);
  }
  p.glowRing(0, 0, rr, 4, TAR[6], 0.35 * al * k);
}

/* the pool seen from above: an oily skin with a violet and teal sheen sliding over it, black depths threaded with veins of
   light, a chartreuse rim glowing where the tar meets the ground (Toxic puddle's pool) */
function pool(p, W, t, seed, al) {
  const ph = t / 4;
  for (let y = -Math.ceil(W) - 1; y <= Math.ceil(W) + 1; y++) for (let x = -Math.ceil(W) - 1; x <= Math.ceil(W) + 1; x++) {
    const rag = 0.08 * tileNoise(Math.atan2(y, x) * 1.5, 0, 0, 0, seed), d = Math.hypot(x, y) / W - rag;
    if (d > 1.02) continue;
    let c;
    if (d > 0.9) c = d > 0.97 ? TAR[7] : TAR[6];
    else {
      const oil = 0.6 * tileNoise(x * 0.16, y * 0.16 + ph * 4, 0, 4, seed) + 0.6 * tileNoise(x * 0.2 - ph * 4, y * 0.2, 4, 0, seed + 1), hue = tileNoise(x * 0.05, y * 0.05 + ph * 2 + 7, 0, 2, seed + 3);
      const pulse = 0.5 + 0.5 * Math.sin(TAU * t / 2 + x * 0.05), v = Math.abs(tileNoise(x * 0.09, y * 0.09 + ph * 4, 0, 4, seed + 7) + 0.2 * Math.sin(TAU * t + x * 0.15)), w = 0.6 + 0.6 * pulse;
      if (v < 0.035 * w) c = TAR[7]; else if (v < 0.08 * w) c = TAR[6];
      else if (oil > 0.75) c = hue > 0 ? SHEEN[3] : SHEEN[2];
      else if (oil > 0.45) c = hue > 0 ? SHEEN[1] : TAR[4];
      else c = d < 0.5 ? TAR[1] : TAR[2];
      if (v < 0.08 * w) p.light(x, y, TAR[6], (0.25 + 0.3 * pulse) * al);
    }
    p.dot(x, y, c, al);
  }
  p.glowRing(0, 0, W, 5, TAR[6], 0.4 * al);
  p.glow(0, 0, W * 1.4, TAR[5], 0.18 * al);
}

/* a fat bubble (Toxic puddle): domes up dark and glossy, light glowing up through it, stretches as it swells, pops in a
   ripple ring and a spatter, and lets a ribbon of vapour go */
function bubble(p, b, t) {
  const age = t - b.t0;
  if (age < 0) return;
  if (age < b.swell) {
    const k = age / b.swell, st = smooth(0.65, 1, k), gr = ease.outCubic(Math.min(1, k * 1.3)), rx = b.r * gr * (1 - 0.18 * st), ry = b.r * gr * (1 + 0.25 * st), X = Math.round(b.x), Y = Math.round(b.y), inner = 0.35 + 0.65 * k;
    for (let j = -Math.ceil(ry) - 1; j <= Math.ceil(ry * 0.4); j++) for (let i = -Math.ceil(rx) - 1; i <= Math.ceil(rx) + 1; i++) {
      const dd = Math.hypot(i / Math.max(0.6, rx), j / Math.max(0.6, ry));
      if (dd > 1.1) continue;
      p.px(X + i, Y + j, dd > 0.9 ? TAR[0] : dd < 0.55 * inner && j > -ry * 0.75 ? (dd < 0.3 * inner ? TAR[6] : TAR[5]) : dd < 0.8 * inner ? TAR[4] : j < -ry * 0.5 ? TAR[2] : TAR[3]);
    }
    if (rx > 1.8) for (let a = 3.5; a < 4.7; a += 0.16) p.px(X + Math.cos(a) * rx * 0.68, Y + Math.sin(a) * ry * 0.68, a < 3.9 ? SHEEN[3] : a < 4.3 ? TAR[7] : SHEEN[1]);
    if (rx > 1.2) p.px(X - Math.round(rx * 0.35), Y - Math.round(ry * 0.62), WHITE);
    p.glow(b.x, b.y - ry * 0.5, 7 + rx * 1.4, TAR[6], (0.2 + 0.35 * st) * gr);
    return;
  }
  const e = age - b.swell;
  if (e < 0.3) {
    const k = e / 0.3, rr = 2 + 9 * ease.outCubic(k);
    for (let a = 0; a < TAU; a += 0.5 / rr) p.dot(b.x + Math.cos(a) * rr, b.y + Math.sin(a) * rr * 0.8, k < 0.4 ? WHITE : k < 0.7 ? TAR[7] : TAR[6], (1 - k) * 1.2);
    if (e < 0.1) p.glow(b.x, b.y - 2, 14, TAR[6], 0.6 * (1 - e / 0.1));
  }
  for (let j = 0; j < 5; j++) {   /* spatter flung up and falling back */
    const vx = (rand(j, b.seed, 1) - 0.5) * 50, vy = -40 - rand(j, b.seed, 2) * 50, x = b.x + vx * e, y = b.y + vy * e + 210 * e * e;
    if (y < b.y && e < 0.5) { p.px(x, y, TAR[1]); p.px(x, y - 1, j & 1 ? SHEEN[3] : TAR[6]); }
  }
}

export const POISON_POOL = {
  meta: { name: 'Poison pool', size: [200, 200], origin: [100, 120], duration: 600, loop: false, fps: 0, options: { aim: null, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), aim = o.aim || {}, bubbles = [], ribbons = [], DROP = 0.18;
    let t = 0, nextB = 0, nextR = 0;
    const W = () => aim.W || 24;
    return {
      update(dt) {
        t += dt;
        const w = W();
        if (t > DROP + 0.2 && (nextB -= dt) <= 0) {   /* boiling: a bubble every so often, more as it heats up */
          nextB = R.range(0.12, 0.3);
          const a = R.range(0, TAU), d = Math.sqrt(R.next()) * w * 0.65;
          bubbles.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, t0: t, swell: R.range(0.35, 0.7), r: R.range(2.5, 4.5), seed: R.int(0, 999) });
        }
        if (t > DROP && (nextR -= dt) <= 0) { nextR = R.range(0.25, 0.45); ribbons.push(newRibbon(R, R.range(-0.7, 0.7) * w, R.range(-0.5, 0.5) * w, t)); }
        for (let i = bubbles.length - 1; i >= 0; i--) if (t - bubbles[i].t0 > bubbles[i].swell + 0.5) bubbles.splice(i, 1);
        for (let i = ribbons.length - 1; i >= 0; i--) if (t - ribbons[i].t0 > ribbons[i].life) ribbons.splice(i, 1);
      },
      drawBack(p) {
        const w = W(), al = clamp((aim.left === undefined ? 9 : aim.left) / 0.8);
        if (t < DROP) return;
        const u = (t - DROP) / 0.3, sz = u < 1 ? ease.outBack(u, 2.2) : 1, sq = u < 0.25 ? 1.25 - u : 1;   /* splats out past its size, settles */
        pool(p, w * sz * sq, t, o.seed || 1, al);
        if (aim.R && u > 0.6) {   /* how far it will reach: a faint ring of beads slowly turning */
          const r = aim.R, n = Math.round(r * 0.7);
          for (let i = 0; i < n; i++) { const a = i / n * TAU + t * 0.3, k = 0.5 + 0.5 * Math.sin(t * 3 + i * 0.9); if (i % 2) continue; p.dot(Math.cos(a) * r, Math.sin(a) * r, k > 0.7 ? TAR[7] : TAR[6], (0.35 + 0.35 * k) * al * clamp((u - 0.6) / 0.6)); }
        }
      },
      draw(p) {
        const al = clamp((aim.left === undefined ? 9 : aim.left) / 0.8);
        if (t < DROP) {   /* the gob falling into place, stretched by its fall (anticipation, stretch) */
          const k = t / DROP, y = -50 * (1 - k * k);
          p.ellipse(0, y, 3, 4 + 3 * k, TAR[6]); p.dot(-1, y - 2, TAR[7]); p.glow(0, y, 12, TAR[6], 0.5);
          return;
        }
        if (t < DROP + 0.12) { const k = (t - DROP) / 0.12; p.glow(0, 0, 30, TAR[6], 0.7 * (1 - k)); reachRing(p, W() * 1.6, k * 0.5, 0.6); }   /* the splat */
        for (const b of bubbles) bubble(p, b, t);
        for (const r of ribbons) ribbon(p, r.x, r.y, t - r.t0, r.life, r, 0.8 * al);
      },
    };
  },
};

/* the trap going off: the pool heaves up and bursts into a crown (Acid splash), the poison races out to its reach and
   holds there, gas rolls out, beads fly and splat, steam curls after */
export const POISON_BLAST = {
  meta: { name: 'Poison blast', size: [260, 240], origin: [130, 150], duration: 1.4, loop: false, fps: 30, options: { R: 57, big: false, seed: 1 } },
  create(o) {
    const Rg = new Rng(o.seed || 1), R0 = o.R || 57, Z = o.big ? 1.3 : 1, HEAVE = 0.08;
    const ps = new Particles({ rng: Rg, ground: () => 0, sparks: [TAR[7], TAR[6], TAR[5], TAR[4]] }), lights = new Lights();
    const spikes = Array.from({ length: 14 }, (_, i) => ({ a: i / 14 * TAU + Rg.range(-0.18, 0.18), h: Rg.range(8, 18) * Z, r: Rg.range(0.85, 1.12) }));
    const beads = Array.from({ length: Math.round(16 * Z) }, () => { const a = Rg.range(0, TAU), d = Rg.range(0.5, 1) * R0, T = Rg.range(0.35, 0.55); return { a, d, T, h: Rg.range(30, 60) * Z, splat: false }; });
    const ribbons = [];
    let t = 0, blown = false;
    return {
      update(dt) {
        t += dt; ps.update(dt); lights.update(dt);
        if (!blown && t >= HEAVE) {
          blown = true;
          lights.add(0, -6, 30 * Z, WHITE, 0.7, 0.08); lights.add(0, -8, R0 * 1.2, TAR[6], 0.6, 0.5);
          for (let i = 0; i < 18 * Z; i++) { const a = Rg.range(0, TAU), v = Rg.range(0.5, 1) * R0 * 1.6; ps.spawn(P.SMOKE, Math.cos(a) * 4, Math.sin(a) * 4 - 4, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.5, 0.8), Rg.pick([TAR[5], TAR[6], TAR[6]]), Rg.range(5, 9) * Z, 0.02); }   /* gas rolling out to its reach */
          for (let i = 0; i < 10 * Z; i++) { const a = -Math.PI / 2 + Rg.range(-1.3, 1.3), v = Rg.range(120, 240); ps.spawn(P.SPARK, 0, -4, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.15, 0.3)); }
          for (let i = 0; i < 6; i++) ribbons.push(newRibbon(Rg, Rg.range(-0.5, 0.5) * R0, Rg.range(-0.4, 0.4) * R0, t + Rg.range(0.1, 0.4)));
        }
      },
      drawBack(p) {
        if (t < HEAVE) return;
        const b = t - HEAVE;
        p.glow(0, 0, R0 * (0.6 + 0.5 * ease.outCubic(clamp(b / 0.3))), TAR[5], 0.35 * (1 - clamp(b / 1.1)));   /* the light of the poison on the ground */
        reachRing(p, R0, clamp(b / 0.75), 1);   /* the area it hurt */
        ps.draw(p, 'back');   /* the gas rolling out */
        for (const s of beads) if (s.splat && b < s.T + 0.5) { const k = (b - s.T) / 0.5; p.ellipse(Math.cos(s.a) * s.d, Math.sin(s.a) * s.d, 2 + k, 1.5 + k * 0.5, k < 0.3 ? TAR[7] : TAR[5], 1 - k); }
      },
      draw(p) {
        if (t < HEAVE) {   /* the pool heaves up: a bright dome swelling, squashed wide (anticipation) */
          const k = t / HEAVE, rx = (14 + 6 * k) * Z, ry = (5 + 8 * k) * Z;
          p.ellipse(0, -ry * 0.5, rx, ry, TAR[5]); p.ellipse(0, -ry * 0.7, rx * 0.6, ry * 0.6, TAR[6]); p.dot(-rx * 0.3, -ry, WHITE);
          p.glow(0, -6, 30 * Z, TAR[6], 0.6 * k);
          return;
        }
        const b = t - HEAVE;
        if (b < 0.28) {   /* the crown: a cup wall rising round the burst, spikes off its rim with beads on their tips */
          const r = (8 + 16 * ease.outCubic(clamp(b / 0.16))) * Z, h = 10 * Z * Math.sin(Math.PI * clamp(b / 0.26)), sk = Math.sin(Math.PI * Math.pow(clamp((b - 0.015) / 0.26), 0.6));
          for (const back of [true, false]) {
            for (let x = Math.floor(-r); x <= Math.ceil(r); x++) {
              const c = (x + 0.5) / r; if (Math.abs(c) > 1) continue;
              const e = Math.sqrt(1 - c * c), yb = (back ? -r : r) * 0.35 * e, hh = h * (0.75 + 0.25 * e);
              for (let y = Math.floor(yb - hh); y <= Math.round(yb); y++) { if (y === Math.floor(yb - hh)) p.px(x, y, back ? TAR[5] : c < 0.1 ? TAR[7] : TAR[6]); else p.blend(x, y, TAR[(c < -0.25 ? 5 : c > 0.45 ? 3 : 4) - (back ? 1 : 0)], back ? 0.55 : 0.7); }
            }
            for (const s of spikes) {
              if ((Math.sin(s.a) < 0) !== back) continue;
              const rr = r * s.r, bx = Math.cos(s.a) * rr, by = Math.sin(s.a) * rr * 0.35 - h, tx = bx + Math.cos(s.a) * s.h * sk * 0.55, ty = by - s.h * sk;
              p.line(bx, by, tx, ty, back ? TAR[4] : TAR[6]); p.px(tx, ty - 1, back ? TAR[5] : TAR[7]);
            }
          }
          if (b < 0.06) p.glow(0, -6, 40 * Z, TAR[7], 0.8 * (1 - b / 0.06));
        }
        for (const s of beads) {   /* beads flung out on arcs, splatting where they land */
          if (b >= s.T) { s.splat = true; continue; }
          const k = b / s.T, x = Math.cos(s.a) * s.d * k, y = Math.sin(s.a) * s.d * k - s.h * 4 * k * (1 - k);
          p.px(x, y, TAR[6]); p.px(x, y - 1, TAR[7]); p.px(x, y + 1, TAR[3]);
        }
        ps.draw(p, 'front'); lights.draw(p);
        for (const r of ribbons) if (t > r.t0) ribbon(p, r.x, r.y, t - r.t0, Math.min(r.life, 1.3 - (r.t0 - HEAVE)), r, 0.9);
      },
    };
  },
};
