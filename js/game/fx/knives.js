/* Thrown knives (Dec 15), point first like the Commander's blade (weapons.js SWORD), in the style of the darts and
   daggers there (shots.js shape, Wake):
   - the Rogue's Fan of knives: "their look should be metallic so not blue aura": a steel blade with a bright edge, a
     brass guard and a leather grip, a thin silver streak behind it and a glint running down it; they fade out at the end
     of their flight (aim.fade, 0..1).
   - the Toxicologist's knives (o.toxic): "flying fast coated in poison, leaving a poison trail": the blade wet green
     with poison, drops falling off it and green vapour left behind (the Poacher's tar, venom.js TAR).
   A critical knife (aim.crit, known when thrown) is a third bigger, with a white glint and twice the trail.
   Disney's rules: a glint at the hand first (anticipation); it leaves long, its streak stretched, and settles (squash and
   stretch); drops and vapour hang and fall behind it (follow-through); fast and light (timing); drops fall on arcs. */
import { Particles, Lights, P, Rng, TAU, WHITE, sparkle, clamp, ease, hex } from '../../vendor/pixelfx/core/index.js';
import { shape, snapAng, stretchOf, along, aimOf, bigOf, dirOf, contact, Wake, SHOT_META, HIT_META, GATHER } from './shots.js';
import { STEEL } from './weapons.js';
import { TAR } from './venom.js';

const BRASS = ['#6a4a1a', '#b8862e', '#f0c860'].map(hex), LEATHER = ['#3a2416', '#6a4428'].map(hex), OUT = hex('#141820');

export function knife(p, x, y, a, B, toxic, al = 1) {   /* (x, y): its point; it lies back along a */
  const L = 13 * B, G = 2 * B, H = 5 * B, mid = (L + G + H) / 2, [cx, cy] = along(a, -mid, 0);
  shape(p, x + cx, y + cy, a, [-mid, mid, -3.5 * B, 3.5 * B], (u, v) => {
    const back = mid - u, av = Math.abs(v);   /* px back from the point */
    if (back < L) {   /* the blade: a white edge on top, steel below; wet green when poisoned */
      const w = back < 5 * B ? 1.9 * B * back / (5 * B) + 0.3 : 1.9 * B;
      if (av > w) return 0;
      if (toxic) return v < -w * 0.4 ? TAR[7] : av < w * 0.4 ? TAR[6] : TAR[4];
      return v < -w * 0.4 ? STEEL[3] : av < w * 0.4 ? STEEL[2] : STEEL[1];
    }
    if (back < L + G) return av <= 3.2 * B ? (av < 1.5 * B ? BRASS[2] : BRASS[1]) : 0;   /* the guard */
    return av <= 1.1 * B ? (v < 0 ? LEATHER[1] : LEATHER[0]) : 0;   /* the grip */
  }, OUT, al);
}

export const KNIFE = {
  meta: { ...SHOT_META('Thrown knife', STEEL, 200), options: { aim: null, toxic: false, seed: 1 } },
  create(o) {
    const crit = !!(o.aim && o.aim.crit), more = crit ? 2 : 1, toxic = !!(o.toxic || (o.aim && o.aim.toxic));
    const R = new Rng(o.seed), B = bigOf(o) * 1.6 * (crit ? 1.35 : 1) * (toxic ? 1.1 : 1), w = new Wake(o, R, toxic ? [TAR[7], TAR[6], TAR[4], TAR[2]] : [WHITE, STEEL[3], STEEL[2], STEEL[1]]);
    w.far = 60;
    let t = 0;
    const al = () => 1 - clamp(((o.aim && o.aim.fade) || 0) - 0.6) / 0.4;   /* fades over the last 40% of its flight */
    return {
      update(dt) {
        t += dt; w.step(dt);
        if (t < GATHER * 0.5) return;
        const a = aimOf(o), k = al() * more;
        if (toxic) {
          for (let i = w.count(dt, 0.25 * k, 12 * k); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(2, 12 * B), R.range(-1.5, 1.5))); w.bit({ k: 'drip', x, y, vx: R.range(-6, 6), vy: R.range(0, 10), life: R.range(0.3, 0.5), big: crit && R.chance(0.5), move: (b, d) => { b.vy += 220 * d; b.x += b.vx * d; b.y += b.vy * d; } }); }
          for (let i = w.count(dt, 0.2 * k, 10 * k); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(0, 14 * B), R.range(-2, 2))); w.ps.spawn(P.VAPOUR, x, y, R.range(-6, 6), -R.range(4, 12), R.range(0.4, 0.7), R.pick([TAR[4], TAR[5], TAR[3]]), R.range(1.5, 3) * (crit ? 1.6 : 1)); }
        } else {
          for (let i = w.count(dt, 0.08 * k, 4 * k); i > 0; i--) { const [x, y] = w.on(...along(a, -R.range(0, 12 * B), R.range(-1.5, 1.5))); w.ps.spawn(P.STAR, x, y, 0, -R.range(2, 6), R.range(0.15, 0.25), STEEL[3], R.chance(0.4) ? 1.2 : 0.7); }   /* glints of light off the steel */
        }
      },
      drawBack(p) { w.ps.draw(p, 'back'); },
      draw(p) {
        if (t < GATHER * 0.5) { sparkle(p, 0, 0, 1 + t / GATHER * 3, WHITE, toxic ? TAR[6] : STEEL[3], 0.5); return; }
        const a = snapAng(aimOf(o)), st = stretchOf(t), A = al(), Ls = (toxic ? 26 : 22) * B * st;
        for (let i = 0; i < 3; i++) { const [x0, y0] = along(a, -12 * B - i * Ls / 3, (i - 1) * 0.6), [x1, y1] = along(a, -12 * B - (i + 1) * Ls / 3, (i - 1) * 0.6); p.line(x0, y0, x1, y1, toxic ? TAR[5 - i] : STEEL[3 - i], A * (1 - i / 3)); }   /* the streak it leaves, thinning */
        if (toxic) p.glowLine(...along(a, -10 * B, 0), ...along(a, -10 * B - Ls, 0), 6 * B, TAR[4], 0.3 * A);
        w.ps.draw(p, 'front');
        for (const b of w.bits) if (b.k === 'drip') { const u = b.age / b.life; p.dot(b.x, b.y, u < 0.5 ? TAR[6] : TAR[4], A); if (b.big) p.dot(b.x + 1, b.y, TAR[5], A); }
        knife(p, 0, 0, a, B, toxic, A);
        const g = (t * 4) % 1;   /* a glint running down the edge */
        if (A > 0.3 && g < 0.5) p.dot(...along(a, -13 * B * g * 2, -1.2 * B), WHITE, A);
        if (crit) { p.glow(0, 0, 8 * B, toxic ? TAR[6] : WHITE, 0.35 * A); sparkle(p, 0, 0, 3 + 2 * Math.sin(t * 30), WHITE, toxic ? TAR[7] : STEEL[3], 0.7 * A); }
      },
    };
  },
};

/* Where a poisoned knife lands (Dec 15: "hit impact should be related to poison"): a green splat on the body, the
   Poacher's tar colours: a flash, drops of poison thrown out with the blow on arcs and falling, a puff of green vapour
   rising, bubbles swelling and popping on it. o.crit: bigger, twice the drops and a star. */
export const POISON_HIT = {
  meta: HIT_META('Poison splat', TAR, 0.7),
  create(o) {
    const R = new Rng(o.seed), d = dirOf(o), Z = o.crit ? 1.6 : 1, N = o.crit ? 2 : 1, ps = new Particles({ rng: R }), lights = new Lights();
    lights.add(0, 0, 26 * Z, TAR[5], 0.6, 0.3);
    const drops = Array.from({ length: 12 * N }, () => { const a = d + R.range(-1.3, 1.3), v = R.range(50, 130) * Z; return { x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, life: R.range(0.35, 0.6), big: R.chance(0.4) }; });
    for (let i = 0; i < 5 * N; i++) ps.spawn(P.VAPOUR, R.range(-4, 4), R.range(-4, 2), R.range(-10, 10), -R.range(10, 25), R.range(0.45, 0.65), R.pick([TAR[4], TAR[5], TAR[3]]), R.range(3, 5) * Z, 0.03);
    const bubbles = Array.from({ length: 5 * N }, () => ({ x: R.range(-7, 7) * Z, y: R.range(-8, 6) * Z, t0: R.range(0.05, 0.3), r: R.range(1.5, 3) * Z }));
    let t = 0;
    return {
      update(dt) { t += dt; ps.update(dt); lights.update(dt); if (t > 0.03) for (const b of drops) { b.vy += 300 * dt; b.vx -= b.vx * 1.5 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } },
      drawBack(p) { ps.draw(p, 'back'); },
      draw(p, tt) {
        contact(p, tt, d, TAR[6]);
        if (tt < 0.12) { const k = tt / 0.12; p.ellipse(0, 0, (4 + 8 * ease.outCubic(k)) * Z, (3 + 3 * k) * Z, k < 0.4 ? TAR[7] : TAR[5], 1 - k); }   /* the splat, squashed flat on it */
        for (const b of drops) if (tt > 0.03 && tt - 0.03 < b.life) { const u = (tt - 0.03) / b.life; p.dot(b.x, b.y, u < 0.5 ? TAR[6] : TAR[4]); if (b.big) { p.dot(b.x + 1, b.y, TAR[5]); p.dot(b.x, b.y - 1, TAR[7], 1 - u); } }
        for (const b of bubbles) { const u = (tt - b.t0) / 0.25; if (u < 0 || u > 1) continue; if (u > 0.8) { for (const [dx, dy] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) p.dot(b.x + dx * Z, b.y + dy * Z, TAR[7]); continue; } p.ring(b.x, b.y, Math.max(1, b.r * ease.outBack(u)), 1, TAR[6], 0.9); p.dot(b.x - 1, b.y - 1, TAR[7]); }
        if (o.crit && tt < 0.2) { const k = 1 - tt / 0.2; sparkle(p, 0, 0, 16 * k + 4, WHITE, TAR[7], k); }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
