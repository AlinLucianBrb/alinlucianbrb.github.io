/* A Legendary relic taken (Dec 12: "as it shows up you should know it's better than the others"): its own moment, bigger and
   grander than a relic's pop (relic-pop.js), with the word LEGENDARY landing over it. Drawn at the small size (half a world
   px a pixel), origin at the hero's feet. Two looks to choose from (option style):
   'beam'   a beam of light falls from the sky onto the hero and the icon rides down it:
            1. anticipation: a thin flickering thread of light and a glint high up, 2. the beam widens and the icon drops,
            stretched, 3. the slam: squashed, a white flash, a star of light, sparks thrown out on arcs, light pushed out over
            the ground (no rings), 4. follow-through: the beam thins away, gold motes drift down swaying, the letters land one
            after another and bounce, 5. it hangs bobbing, then floats off.
   'spiral' gold motes swirl in on arcs to a point over the head, then the icon bursts out of it:
            1. anticipation: the motes spiral in and the light gathers, 2. the icon pops out squashed, stretches up and
            settles, 3. a star of light and a fountain of sparks falling on arcs, 4. the letters pop up one by one, 5. three
            motes circle it while it hangs, then it floats off.
   Options: icon ({ w, h, c } from pixelfx.js imageCells), style, top (the top of the hero's head, local px), bare (only the
   light: no icon, no word, no light on the ground; the relic choice plays it onto a Legendary card, whose icon is the page's). */
import { Particles, P, Rng, fit, ease, seg, clamp, flare, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { settle, icon, text, spark } from './_moves.js';
import { softOval } from './elements.js';

/* the look in the game (his pick, Dec 12: spiral); 'beam' is kept as the other option */
export const STYLE = 'spiral';
export const meta = {
  name: 'Legendary relic', size: [240, 440], origin: [120, 420], duration: 2.6, loop: false,
  options: { palette: ['#3a1a06', '#6e3a0c', '#b4641a', '#e8921e', '#ffb43c', '#ffd27a', '#fff0c8', '#ffffff'], icon: null, style: STYLE, top: -132, bare: false, seed: 5 }
};
const K = 2;   /* the icon's pixels: 2 of the effect's (a whole number, so every pixel stays the same size) */
const SKY = -420, WORD = 'LEGENDARY';
const B = { glint: 0.22, drop: 0.4, out: 2.05, end: 2.55 };   /* 'beam' beats, s */
const S = { gather: 0.42, pop: 0.5, out: 2.05, end: 2.55 };   /* 'spiral' beats, s */
export const LAND = { beam: B.drop, spiral: S.gather };   /* when the icon lands or bursts out (the view shakes then: game.js) */

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), beam = o.style !== 'spiral', T = beam ? B : S;
  const ic = o.bare ? { w: 4, h: 4, c: new Uint32Array(16).fill(0xffffffff) } : o.icon || { w: 16, h: 16, c: new Uint32Array(256) },   /* bare: a falling spark */
    H = ic.h * K, rest = o.top - 4;   /* the icon's foot when it hangs */
  const at = beam ? B.drop : S.gather;   /* the moment it lands / bursts */
  const ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5]] });
  const sparks = Array.from({ length: 18 }, (_, i) => {
    const an = beam ? R.range(Math.PI * 1.05, Math.PI * 1.95) : -Math.PI / 2 + R.range(-0.9, 0.9), v = R.range(beam ? 70 : 90, beam ? 130 : 160);
    return { x: 0, y: 0, vx: Math.cos(an) * v, vy: Math.sin(an) * v, g: 240, w: R.range(0, 1), life: R.range(0.55, 0.9) };
  });
  const swirl = Array.from({ length: 14 }, (_, i) => ({ a0: i * TAU / 14, r0: R.range(46, 70), lag: R.range(0, 0.12) }));
  let t = 0, burst = false;
  /* the icon: its foot (y), side shift, squash and fade at time u */
  const pose = u => {
    if (beam) {
      if (u < B.glint) return null;
      if (u < B.drop) { const k = ease.inQuad(seg(u, B.glint, B.drop)); return { y: SKY + (rest - SKY) * k, sx: 0.75, sy: 1.45, a: 1, fast: true }; }
    } else {
      if (u < S.gather) return null;
      if (u < S.pop) { const k = seg(u, S.gather, S.pop); return { y: rest, sx: 1.4 - 0.6 * k, sy: 0.6 + 0.7 * k, a: 1 }; }   /* out squashed, stretching up */
    }
    const s = settle(u - (beam ? B.drop : S.pop), 0.35), out = seg(u, T.out, T.end), bob = Math.round(Math.sin((u - at) * 3.2) * 2 * (1 - out));
    return { y: rest - bob - ease.inQuad(out) * 18, sx: 2 - s, sy: s, a: 1 - out };
  };
  return {
    update(dt) {
      t += dt; ps.update(dt);
      if (!burst && t >= at) {
        burst = true;
        for (let i = 0; i < 10; i++) ps.spawn(P.STAR, R.range(-30, 30), rest - H / 2 + R.range(-26, 26), R.range(-10, 10), R.range(-14, 4), R.range(0.5, 0.9), R.pick([C[6], C[5], WHITE]), R.range(1, 2), R.range(0, 0.3));
      }
      if (beam && t > B.drop && t < 1.6) for (let i = 0; i < 2; i++) if (R.chance(dt * 14))   /* gold motes drifting down, swaying */
        ps.spawn(P.MOTE, R.range(-40, 40), rest - R.range(0, 120), R.range(-12, 12), R.range(10, 26), R.range(0.8, 1.3), R.pick([C[5], C[6], C[4]]), R.range(0.6, 1));
    },
    drawBack(p) { ps.draw(p, 'back'); },
    draw(p, u) {
      const P0 = pose(u), cy = rest - H / 2, out = seg(u, T.out, T.end);
      if (beam) {
        if (u < B.drop + 0.6) {   /* the beam: a flickering thread, widening as the icon drops, thinning away after */
          const w = u < B.glint ? 0.5 : u < B.drop ? 0.5 + 8 * ease.outCubic(seg(u, B.glint, B.drop)) : 8.5 * (1 - ease.inQuad(seg(u, B.drop, B.drop + 0.6)));
          const a = u < B.glint ? (Math.sin(u * 90) > -0.2 ? 0.75 : 0.3) * seg(u, 0, 0.08) : 1 - seg(u, B.drop + 0.3, B.drop + 0.6) * 0.6;
          const end = Math.round(P0 && !P0.fast ? P0.y - H / 2 : P0 ? P0.y - H : rest);   /* it stops at the icon, not through the hero */
          p.glowLine(0, SKY, 0, end, 6 + w * 2.2, C[4], 0.35 * a);
          if (w >= 1) p.rect(-Math.round(w), SKY, Math.round(w) * 2, end - SKY, C[5], 0.55 * a);
          p.rect(-Math.max(0, Math.round(w * 0.4)), SKY, Math.max(1, Math.round(w * 0.8)), end - SKY, w > 3 ? WHITE : C[6], 0.85 * a);
          if (u < B.glint + 0.05) flare(p, 0, rest - 90, 6 + 4 * Math.sin(u * 40), 1, [C[7], C[6], C[5]]);   /* the glint high up */
        }
        if (!o.bare && u >= B.drop && u < B.drop + 0.5) { const k = ease.outCubic(seg(u, B.drop, B.drop + 0.5)); softOval(p, 0, 0, 20 + 60 * k, (20 + 60 * k) * 0.5, C[5], 0.35 * (1 - k)); }   /* the landing's light pushed out over the ground round him */
      } else if (u < S.pop + 0.1) {   /* the motes spiralling in, the light gathering where they meet */
        const g = seg(u, 0, S.gather);
        for (const m of swirl) {
          const k = ease.inQuad(clamp((g - m.lag) / (1 - m.lag))), r = m.r0 * (1 - k), an = m.a0 + k * 4.2;
          if (k <= 0 || k >= 1) continue;
          const at2 = q => { const kk = Math.max(0, k - q), rr = m.r0 * (1 - kk), aa = m.a0 + kk * 4.2; return [Math.round(Math.cos(aa) * rr), Math.round(cy + Math.sin(aa) * rr * 0.8)]; };
          const [x, y] = at2(0);
          for (let j = 4; j >= 1; j--) { const [tx, ty] = at2(j * 0.025); p.rect(tx, ty, 2, 2, j > 2 ? C[4] : C[5], 0.8 - j * 0.15); }   /* its trail, along the arc */
          p.glow(x, y, 5, C[5], 0.7); p.rect(x, y, 2, 2, WHITE);
        }
        p.glow(0, cy, 4 + 20 * g, C[5], 0.25 + 0.5 * g);
        if (u > S.gather) p.glow(0, cy, 30, WHITE, 0.6 * (1 - seg(u, S.gather, S.pop + 0.1)));
      }
      if (!P0) return;
      const since = u - at, lit = since >= 0 && since < 0.08;
      /* behind it: a big star of light, overshooting out and settling, turning slowly */
      if (since > 0) {
        const L = 46 * Math.min(1.2, ease.outBack(seg(since, 0, 0.35), 2.2)) * (1 - 0.5 * out), turn = since * 0.5;
        for (let i = 0; i < 12; i++) { const an = turn + i * TAU / 12, l = L * (i % 2 ? 0.55 : 1); p.line(0, cy, Math.cos(an) * l, cy + Math.sin(an) * l, q => (q < 0.3 ? C[6] : C[4]), q => (1 - q) * P0.a * 0.9); }
        p.glow(0, cy, 34, C[4], 0.45 * P0.a);
        if (since < 0.25) flare(p, 0, cy, 30 * (1 - since / 0.25) + 6, 1, [C[7], C[6], C[5], C[4]]);
      }
      if (P0.fast) for (let i = 1; i <= 3; i++) icon(p, ic, 0, P0.y - i * 10, K, P0.sx, P0.sy, 0.4 / i, o.bare ? C[6] : C[5]);   /* the drop's smear (bare: a falling spark of light) */
      if (!o.bare) icon(p, ic, 0, P0.y, K, P0.sx, P0.sy, P0.a, 0, lit ? 0.7 : 0);
      if (lit) p.glow(0, cy, 40, WHITE, 0.5);
      /* sparks thrown out on arcs (the beam: out to the sides; the spiral: a fountain falling past him) */
      if (since > 0 && since < 1) for (const s of sparks) if (since < s.life) spark(p, { ...s, y: cy }, since, since < 0.06 ? WHITE : s.w > 0.5 ? C[6] : C[5], 1 - since / s.life);
      /* the spiral's three motes circling it while it hangs */
      if (!beam && since > 0.1) for (let i = 0; i < 3; i++) { const an = since * 3 + i * TAU / 3, x = Math.cos(an) * 30, y = cy + Math.sin(an) * 10; p.glow(x, y, 3, C[5], 0.6 * P0.a); p.dot(Math.round(x), Math.round(y), C[6], P0.a); }
      /* LEGENDARY over it, the letters landing one after another and bouncing */
      const w0 = since - 0.05;
      if (w0 > 0 && !o.bare) text(p, WORD, 0, Math.round(P0.y - H - 8), (gx, gy) => (gy < 2 ? C[7] : gy < 4 ? C[6] : C[5]), {
        sx: 2, sy: 2, outline: C[0], a: P0.a,
        /* each letter only moves, never scales (a 5x7 letter squashed by a part of a pixel turns into another one) */
        each: i => { const lt = w0 - i * 0.035; if (lt <= 0) return { a: 0 }; return beam ? { dy: Math.round(-14 * (1 - ease.outCubic(clamp(lt / 0.12))) + (lt > 0.12 ? 3 * Math.exp(-(lt - 0.12) * 14) * Math.sin((lt - 0.12) * 30) : 0)), a: clamp(lt / 0.06) } : { dy: Math.round(8 * (1 - ease.outBack(clamp(lt / 0.16), 3))), a: clamp(lt / 0.05) }; }
      });
    }
  };
}
