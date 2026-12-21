/* The Rogue's family acting out their ultimates (Dec 21, after the Mage's): what each does with her own hands first (her
   attack drawings, render.js POSES), then what she started answers her. What he asked for on Dec 15 stays (the Rogue's
   waves of knives, the Assassin's shadow clones, the Toxicologist's pools, the Alchemist's puddles); this adds the cause:
   - FLICK: the glint at her hand as a wave of knives or a flask leaves it.
   - RETURN: the Assassin's clones, done, flow back into her as living shadow (Soul drain's way: everything runs into one
     place), nearest first; she swells with each that lands.
   - The Alchemist lobs a bottle for each puddle (fx/hunters-ult.js LOOSE, bottle: true); each opens where it lands.
   Disney's rules: her wind-up drawing before each throw, the shadows gathering before they fly (anticipation); the
   streams long in flight, the flashes squashed (squash and stretch); sparks and smoke after (follow-through); quick throws,
   slower returns (timing); the streams and bottles on curves (arcs).
   One dot is one world px ('medium'); (0, 0) is the hero's feet. */
import { Particles, Lights, P, Rng, sparkle, clamp, ease, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { WINDS } from './gust.js';
import { disc } from './slam.js';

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

/* o.from: [[x, y]] the clones (effect px from her feet); o.chest: where they land in her.
   Dec 21 night (CLOUD-TASKS 4, "fluid like Soul drain"): each clone's shadow is torn off it and flows back to her as living
   darkness: wide and dark where it leaves the clone, thinning as it runs, swaying, waves running down it, bright dashes and
   a torn-off wisp riding it faster and faster; she swells with each that lands (a gulp of shadow round her, bigger each
   time), then breathes out. */
export const RETURN = {
  meta: { name: 'Shadows return', size: [700, 500], origin: [350, 300], duration: 1.6, loop: false, fps: 30, options: { from: [], chest: [0, -40], seed: 10 } },
  create(o) {
    const W = WINDS.shade, Rg = new Rng(o.seed || 10), [cx, cy] = o.chest || [0, -40];
    const ps = new Particles({ rng: Rg, sparks: [WHITE, W[4], W[3], W[2]] }), lights = new Lights();
    const ss = (o.from || []).map(([x, y]) => { const L = Math.hypot(x - cx, y - cy) || 1; return { x, y, L, land: returnLands(L), hit: false, bend: Rg.range(0.15, 0.3) * (Rg.next() < 0.5 ? -1 : 1), ph: Rg.range(0, TAU) }; });
    let t = 0, gulp = 0, got = 0;
    const pos = (s, u) => { const nx = -(cy - s.y) / s.L, ny = (cx - s.x) / s.L, b = Math.sin(u * Math.PI) * s.L * s.bend * (1 + 0.3 * Math.sin(t * 5 + s.ph + u * 3)); return [s.x + (cx - s.x) * u + nx * b, s.y + (cy - s.y) * u + ny * b]; };   /* bent, swaying */
    return {
      update(dt) {
        t += dt; gulp = Math.max(0, gulp - dt * 4);
        for (const s of ss) {
          if (t < RETURN_TIME.wait && Rg.next() < 0.3) ps.spawn(P.SMOKE, s.x + Rg.range(-5, 5), s.y + Rg.range(-8, 4), 0, Rg.range(-20, -6), Rg.range(0.3, 0.5), W[1], Rg.range(2, 3.5));   /* the clone's shadow gathering */
          if (!s.hit && t >= s.land) { s.hit = true; got++; gulp = 1; lights.add(cx, cy, 26, W[3], 0.8, 0.2); for (let i = 0; i < 6; i++) { const a = Rg.range(0, TAU), v = Rg.range(30, 80); ps.spawn(P.SPARK, cx, cy, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.15, 0.3), Rg.pick([W[4], W[3]]), 1); } }
          if (t > RETURN_TIME.wait && t < s.land && Rg.chance(0.5)) { const [x, y] = pos(s, Rg.next() * clamp((t - RETURN_TIME.wait) / (s.land - RETURN_TIME.wait))); ps.spawn(P.SMOKE, x, y, Rg.range(-8, 8), -Rg.range(6, 16), Rg.range(0.25, 0.4), W[1], Rg.range(1.5, 2.5)); }   /* shadow smoking off it */
        }
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        ps.draw(p, 'back');
        const all = ss.length ? ss[ss.length - 1].land : 0, breath = clamp((t - all - 0.1) / 0.5), swell = ss.length ? got / ss.length : 0;
        for (const s of ss) {
          const fly = s.land - RETURN_TIME.wait, h = clamp((t - RETURN_TIME.wait) / fly), tail = ease.inQuad(clamp((t - s.land + 0.08) / 0.32));   /* it stays joined to the clone until it lands, then its tail runs in */
          if (h <= 0 || tail >= 1) continue;
          const n = Math.max(8, Math.ceil(s.L * (h - tail) / 1.6));
          for (const pass of [0, 1]) for (let i = 0; i <= n; i++) {   /* the stream: wide where it is torn off, swelling as waves run down it */
            const u = tail + (h - tail) * i / n, [x, y] = pos(s, u), rr = (3.6 * (1 - u) + 1.4 + 0.8 * Math.sin(u * 20 - t * 22 + s.ph)) * (1 - tail * 0.5);
            if (pass) p.disc(x, y, rr * 0.72, u < 0.6 ? W[0] : W[1], 0.95); else p.disc(x, y, rr + 0.8, u > 0.6 ? W[3] : W[2], 0.9);
          }
          for (let i = 0; i < 5; i++) {   /* bright dashes riding it, quicker near her */
            const u = tail + (h - tail) * Math.pow((t * 1.8 + i / 5 + s.ph) % 1, 1.6), [x, y] = pos(s, u), [x2, y2] = pos(s, Math.max(tail, u - 0.05));
            p.line(x2, y2, x, y, u > 0.6 ? W[4] : W[3]); p.glow(x, y, 4, W[2], 0.4);
          }
          if (h < 1) {   /* the clone's last wisp, dragged faster and faster, its trail behind */
            const q = Math.pow(h, 1.5); for (let j = 3; j > 0; j--) { const [x, y] = pos(s, Math.max(0, q - j * 0.04)); p.disc(x, y, 2.6 - j * 0.5, j < 2 ? W[3] : W[2], 0.8); }
            const [x, y] = pos(s, q); p.disc(x, y, 2.4, W[4]); disc(p, x, y, 1.2, WHITE); p.glow(x, y, 7, W[3], 0.5);
          }
        }
        if (got) {   /* she swells with each shadow she takes back: a gulp round her, bigger each time, then she breathes it out */
          const r = (8 + 9 * swell + 6 * gulp) * (1 - ease.inQuad(breath));
          if (r > 0.5) { p.glow(cx, cy + 6, r * 2.4, W[2], (0.35 + 0.3 * gulp) * (1 - breath)); if (gulp > 0.6) p.ellipse(cx, cy, 10 * gulp + 2, 5 * gulp + 1, gulp > 0.85 ? WHITE : W[3]); }
        }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
