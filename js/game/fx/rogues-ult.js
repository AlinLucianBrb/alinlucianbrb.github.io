/* The Rogue's family acting out their ultimates (Dec 21, after the Mage's): what each does with her own hands first (her
   attack drawings, render.js POSES), then what she started answers her. What he asked for on Dec 15 stays (the Rogue's
   waves of knives, the Assassin's shadow clones, the Toxicologist's pools, the Alchemist's puddles); this adds the cause:
   - FLICK: the glint at her hand as a wave of knives or a flask leaves it.
   - RETURN: the Assassin's clones, done, stream back into her as shadow (Soul drain's way: everything runs into one place),
     nearest first, each landing with a dark flash at her chest.
   - The Alchemist lobs a bottle for each puddle (fx/hunters-ult.js LOOSE, bottle: true); each opens where it lands.
   Disney's rules: her wind-up drawing before each throw, the shadows gathering before they fly (anticipation); the
   streams long in flight, the flashes squashed (squash and stretch); sparks and smoke after (follow-through); quick throws,
   slower returns (timing); the streams and bottles on curves (arcs).
   One dot is one world px ('medium'); (0, 0) is the hero's feet. */
import { Particles, Lights, P, Rng, sparkle, clamp, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { WINDS } from './gust.js';
import { disc } from './slam.js';
import { tape } from './hunters-ult.js';

/* her throwing hand from her feet (her attack drawing 0: the arm out), facing face */
export const handOf = face => [face * 24, -48];
export const RETURN_TIME = { wait: 0.3, speed: 360 };   /* when the shadows leave the clones, how fast they come back (effect px/s) */
export const returnLands = d => RETURN_TIME.wait + 0.05 + d / RETURN_TIME.speed;

/* o.at: [x, y]; o.tint: WINDS key; o.big */
export const FLICK = {
  meta: { name: 'Flick', size: [120, 120], origin: [60, 60], duration: 0.45, loop: false, fps: 30, options: { at: [0, 0], tint: 'steel', big: false, seed: 9 } },
  create(o) {
    const W = WINDS[o.tint] || WINDS.steel, Rg = new Rng(o.seed || 9), [x, y] = o.at || [0, 0], n = o.big ? 12 : 7;
    const ps = new Particles({ rng: Rg, sparks: [WHITE, W[4], W[3]] }); let t = 0;
    for (let i = 0; i < n; i++) { const a = Rg.range(0, TAU), v = Rg.range(40, 110); ps.spawn(P.SPARK, x, y, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.12, 0.3), Rg.pick([WHITE, W[4], W[3]]), 1); }
    return {
      update(dt) { t += dt; ps.update(dt); },
      draw(p) { const k = t / 0.2; if (k < 1) { const s = 1 - k; p.ellipse(x, y, 6 * s + 1, 2.5 * s + 1, k < 0.4 ? WHITE : W[3]); sparkle(p, x, y, 12 * s + 3, WHITE, W[3], 1); } ps.draw(p, 'back'); ps.draw(p, 'front'); },
    };
  },
};

/* o.from: [[x, y]] the clones (effect px from her feet); o.chest: where they land in her */
export const RETURN = {
  meta: { name: 'Shadows return', size: [700, 500], origin: [350, 300], duration: 1.6, loop: false, fps: 30, options: { from: [], chest: [0, -40], seed: 10 } },
  create(o) {
    const W = WINDS.shade, Rg = new Rng(o.seed || 10), [cx, cy] = o.chest || [0, -40];
    const ps = new Particles({ rng: Rg, sparks: [WHITE, W[4], W[3], W[2]] }), lights = new Lights();
    const ss = (o.from || []).map(([x, y]) => { const L = Math.hypot(x - cx, y - cy) || 1; return { x, y, L, land: returnLands(L), hit: false, bend: Rg.range(0.15, 0.3) * (Rg.next() < 0.5 ? -1 : 1) }; });
    const pos = (s, u) => { const nx = -(cy - s.y) / s.L, ny = (cx - s.x) / s.L, b = Math.sin(u * Math.PI) * s.L * s.bend; return [s.x + (cx - s.x) * u + nx * b, s.y + (cy - s.y) * u + ny * b]; };
    let t = 0;
    return {
      update(dt) {
        t += dt;
        for (const s of ss) {
          if (t < RETURN_TIME.wait && Rg.next() < 0.3) ps.spawn(P.SMOKE, s.x + Rg.range(-5, 5), s.y + Rg.range(-8, 4), 0, Rg.range(-20, -6), Rg.range(0.3, 0.5), W[1], Rg.range(2, 3.5));   /* the clone's shadow gathering */
          if (!s.hit && t >= s.land) { s.hit = true; lights.add(cx, cy, 26, W[3], 0.8, 0.2); for (let i = 0; i < 6; i++) { const a = Rg.range(0, TAU), v = Rg.range(30, 80); ps.spawn(P.SPARK, cx, cy, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.15, 0.3), Rg.pick([W[4], W[3]]), 1); } }
        }
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        ps.draw(p, 'back');
        let last = -1;
        for (const s of ss) {
          const fly = s.land - RETURN_TIME.wait, h = clamp((t - RETURN_TIME.wait) / fly), tail = clamp((t - RETURN_TIME.wait - 0.15) / fly);
          if (h <= 0 || tail >= 1) continue;
          tape(p, v => pos(s, tail + (h - tail) * v), Math.max(8, Math.ceil(s.L * (h - tail) / 2)), v => (2.8 * v + 0.6) * (1 - tail * 0.4), W[3], W[0], v => (v > 0.65 ? WHITE : W[4]));
          if (h < 1) { const [x, y] = pos(s, h); disc(p, x, y, 1.6, WHITE); }
          last = Math.max(last, s.land);
        }
        const k = (t - (ss.length ? ss[0].land : 0)) / 0.25; if (ss.length && k > 0 && k < 1) { const s = 1 - k; p.ellipse(cx, cy, 10 * s + 2, 5 * s + 1, k < 0.3 ? WHITE : W[3]); }   /* the first one home */
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
