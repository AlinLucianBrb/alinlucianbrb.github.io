/* The Paladin's family acting out their ultimates (Dec 21, after the Druid's): her own weapon first (her attack drawings,
   render.js POSES), then what it starts. What he asked for on Dec 19 stays (the holy burning ground, the Heresy's buff on
   every hero, the Purge's mist and execution, the Crusader's great spear); this adds the cause:
   - SEAMS: the Paladin swings her hammer overhead and slams it down; seams of holy fire run out from where it lands, and the
     ground catches fire as they reach its edge (game.js hides the burning ground until then, js/game/hide.js).
   - The Heretic lifts her flail and a stream of red shadow runs from her to every hero she empowers; the Inquisitor lifts
     hers and gold streams run to every enemy she judges (fx/druids-ult.js LINK, one each, nearest first).
   - The Crusader throws her spear with her own throwing drawing, a glint at her hand (fx/rogues-ult.js FLICK).
   Disney's rules: the hammer raised behind her and brought overhead (anticipation); the flash at the slam squashed flat, the
   seams long and thin (squash and stretch); sparks and embers after, the seams cooling from the middle out (follow-through);
   a slow lift, a fast slam, a hold on the impact (timing); the hammer's swing and the streams on curves (arcs).
   One dot is one world px ('medium'); (0, 0) is the hero's feet. */
import { Particles, Lights, P, Rng, sparkle, clamp, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { WINDS } from './gust.js';
import { tape } from './hunters-ult.js';

export const SLAM_AT = 0.36, SEAM_RUN = 0.2;   /* when the hammer lands (render.js POSES consecration), how long the seams take */
export const hammerOf = face => [face * 28, -4];

/* o.face; o.R: how far the seams run (the burning ground's edge, effect px) */
export const SEAMS = {
  meta: { name: 'Holy seams', size: [320, 240], origin: [160, 120], duration: 1.2, loop: false, fps: 30, options: { face: -1, R: 70, seed: 12 } },
  create(o) {
    const W = WINDS.sand, Rg = new Rng(o.seed || 12), [hx, hy] = hammerOf(o.face || -1), R = o.R || 70;
    const ps = new Particles({ rng: Rg, sparks: [WHITE, W[4], W[3], W[2]] }), lights = new Lights();
    /* the seams start at the hammer and run out over the ground (flattened: the floor seen from above), each wiggling */
    const seams = Array.from({ length: 9 }, (_, i) => ({ a: i / 9 * TAU + Rg.range(-0.2, 0.2), L: R * Rg.range(0.75, 1.05), wig: Rg.range(3, 6), ph: Rg.range(0, TAU) }));
    const at = (s, u) => { const d = s.L * u, w = Math.sin(u * 7 + s.ph) * s.wig * u, ca = Math.cos(s.a), sa = Math.sin(s.a); return [ca * d - sa * w, (sa * d + ca * w) * 0.55]; };
    let t = 0, hit = false;
    return {
      update(dt) {
        t += dt;
        if (!hit && t >= SLAM_AT) { hit = true; lights.add(hx, hy, 50, W[2], 1, 0.3); for (let i = 0; i < 22; i++) { const a = -Math.PI / 2 + Rg.range(-1.5, 1.5), v = Rg.range(60, 180); ps.spawn(P.SPARK, hx, hy, Math.cos(a) * v, Math.sin(a) * v, Rg.range(0.2, 0.5), Rg.pick([WHITE, W[4], W[3]]), 1); } for (let i = 0; i < 8; i++) { const a = Rg.range(0, TAU), v = Rg.range(20, 50); ps.spawn(P.DUST, hx, hy, Math.cos(a) * v, Math.sin(a) * v * 0.4, Rg.range(0.35, 0.6), W[1], Rg.range(2.5, 4)); } }
        if (hit && t < SLAM_AT + SEAM_RUN + 0.3 && Rg.next() < 0.6) { const s = Rg.pick(seams), [x, y] = at(s, Rg.next() * clamp((t - SLAM_AT) / SEAM_RUN)); ps.spawn(P.SPARK, x, y, Rg.range(-10, 10), Rg.range(-60, -25), Rg.range(0.25, 0.5), Rg.pick([W[4], W[3]]), 1); }   /* embers rising off them */
        ps.update(dt); lights.update(dt);
      },
      draw(p) {
        if (t < SLAM_AT) { const g = clamp((t - SLAM_AT + 0.15) / 0.15); if (g > 0) sparkle(p, hx, hy - 30 * (1 - g), 4 + 8 * g, WHITE, W[3], 1); }   /* light on the hammer coming down */
        const run = clamp((t - SLAM_AT) / SEAM_RUN), cool = clamp((t - SLAM_AT - SEAM_RUN) / 0.5);
        if (run > 0 && cool < 1) for (const s of seams) {
          const from = cool * run;   /* they cool from the middle out */
          tape(p, v => { const [x, y] = at(s, from + (run - from) * v); return [hx + x, hy + y]; }, Math.ceil(s.L * (run - from) / 2) + 2, v => (1.4 + 1.2 * v) * (1 - cool * 0.6), W[3], W[1], v => (v > 0.5 ? WHITE : W[4]));
        }
        const k = (t - SLAM_AT) / 0.3; if (k > 0 && k < 1) { const s = 1 - k; p.ellipse(hx, hy, 20 * s + 3, 6 * s + 1, k < 0.3 ? WHITE : W[3]); sparkle(p, hx, hy - 2, 22 * s + 4, WHITE, W[3], 1); }
        ps.draw(p, 'back'); ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};
