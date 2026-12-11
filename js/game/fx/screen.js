/* Moments on the screens outside a match (the game's own pixelfx effects, EFFECTS-SPEC.md batch 5), on the window's
   effect layer (pixelfx.js playMenu; ui-fx.js fx). Each has its own move after Disney's rules (CLAUDE.md):
   - forge (crafting): a hammer-strike rhythm: two small taps (each a spark pair; the anvil shakes, CSS), a held beat,
     then one strike: a white star squashed flat, sparks thrown up on arcs that fall and bounce on the anvil, embers;
   - spiral (materials into one): the pieces circle slowly (anticipation), then orbit inward on a spiral from one counter
     to the next, faster as they close, and fuse in a flash with motes thrown out (arcs);
   - clink (gems): the gems fly in from their sockets, meet and squash against each other with a clink, then fuse: a
     diamond of light swells in the new gem's colour and pops into sparkles (squash, timing);
   - crumble (selling, disenchanting): the item's shape cracks into grains that drop a little, then drift away on a curve
     (to: where they go) and fade (arcs, follow-through);
   - fill (a talent taken): the node fills like a liquid from the bottom, its surface sloshing, then it pops: a flash and
     sparks out (timing, follow-through).
   Options in effect px (3 window px each): palette ('auto': the colour given), from / to / socks / w / h / n, seed. */
import { fit, ease, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { spark } from './_moves.js';
import { star } from './hit.js';

const meta = (name, size, origin, duration, extra = {}) => ({ name, size, origin, duration, loop: false, options: { palette: ['#1a0e04', '#4a2808', '#8a4a10', '#d07a1c', '#ff9a3c', '#ffc46a', '#ffe8b0', '#ffffff'], seed: 1, ...extra } });
export const STRIKE = 0.5, FUSE = 0.5, MEET = 0.3;

export const FORGE = { meta: meta('Forge', [120, 100], [60, 60], 1.15), create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const sparks = Array.from({ length: 16 }, (_, i) => ({ x: 0, y: 0, vx: R.range(-110, 110), vy: -R.range(60, 170), g: 420 }));
  const tap = (p, b) => { if (b < 0 || b > 0.08) return; for (const s of [-1, 1]) p.dot(s * Math.round(2 + b * 60), -Math.round(1 + b * 30), b < 0.04 ? WHITE : C[5]); };
  return { draw(p, t) {
    tap(p, t); tap(p, t - 0.22);   /* the taps: tick, tick */
    const b = t - STRIKE; if (b < 0) return;
    if (b < 0.1) star(p, 0, 0, Math.round(14 * (1 - b / 0.1) + 3), C, 1, 1.6, 0.6);
    const a = 1 - seg(b, 0.35, 0.6);
    for (const s of sparks) spark(p, s, b, C[5], a, 14);
  } };
} };
export const SPIRAL = { meta: meta('Spiral', [260, 160], [130, 80], 0.85, { from: [-40, 0], n: 5 }), create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), n = Math.min(8, o.n), f = o.from;
  const motes = Array.from({ length: 10 }, (_, i) => ({ x: 0, y: 0, vx: Math.cos(i / 10 * TAU) * R.range(40, 90), vy: Math.sin(i / 10 * TAU) * R.range(40, 90) - 30, g: 160 }));
  return { draw(p, t) {
    if (t < FUSE) {
      const circ = seg(t, 0, 0.15), go = ease.inQuad(seg(t, 0.15, FUSE)), cx = f[0] * (1 - go), cy = f[1] * (1 - go), r = 9 * (1 - go) + 1, spin = circ * 0.8 + go * 9;
      for (let i = 0; i < n; i++) { const an = i / n * TAU + spin, x = Math.round(cx + Math.cos(an) * r), y = Math.round(cy + Math.sin(an) * r * 0.8);
        p.dot(x, y, C[6]); p.dot(x + 1, y, C[4]); p.dot(x, y + 1, C[4]); p.dot(x - 1, y, C[3], 0.6); }
      return;
    }
    const b = t - FUSE;
    if (b < 0.1) star(p, 0, 0, Math.round(10 * (1 - b / 0.1) + 2), C, 1);
    for (const m of motes) spark(p, m, b, C[5], 1 - seg(b, 0.15, 0.35));
  } };
} };
export const CLINK = { meta: meta('Clink', [240, 200], [120, 100], 0.95, { socks: [[-30, 0], [30, 0]] }), create(o) {
  const C = fit(o.palette, 8), socks = o.socks.slice(0, 4);
  const gem = (p, x, y, sx, sy) => { for (let k = 0; k <= 4; k++) { const w = Math.round((4 - k) * sx), yy = Math.round(k * sy);
    for (let dx = -w; dx <= w; dx++) { p.dot(Math.round(x) + dx, Math.round(y) - yy, dx < 0 ? C[6] : C[4]); p.dot(Math.round(x) + dx, Math.round(y) + yy, dx < 0 ? C[4] : C[3]); } } };
  return { draw(p, t) {
    if (t < MEET + 0.12) {
      const u = ease.inQuad(seg(t, 0, MEET)), sq = t >= MEET ? 1 - seg(t, MEET, MEET + 0.12) : 0;   /* squashed against each other */
      for (const s of socks) { const d = Math.hypot(s[0], s[1]) || 1, x = s[0] * (1 - u) + s[0] / d * 3 * u, y = s[1] * (1 - u) + s[1] / d * 3 * u; gem(p, x, y, 1 - 0.4 * sq, 1 + 0.25 * sq); }
      if (t >= MEET) for (let k = 0; k < 4; k++) { const an = k / 4 * TAU + 0.4, r = 3 + (t - MEET) * 60; p.dot(Math.round(Math.cos(an) * r), Math.round(-6 + Math.sin(an) * r), WHITE); }   /* the clink */
      return;
    }
    const b = t - MEET - 0.12, sw = ease.outBack(seg(b, 0, 0.18)), pop = seg(b, 0.18, 0.5);
    if (pop <= 0) { const r = Math.round(4 + 10 * sw); for (let y = -r; y <= r; y++) { const w = r - Math.abs(y); for (let x = -w; x <= w; x++) p.dot(x, y, Math.abs(x) + Math.abs(y) < r * 0.5 ? WHITE : C[5]); } return; }
    if (pop < 1) for (let k = 0; k < 8; k++) { const an = k / 8 * TAU, r = 6 + ease.outQuad(pop) * 30, x = Math.round(Math.cos(an) * r), y = Math.round(Math.sin(an) * r), s = pop < 0.5 ? 2 : 1;
      for (let i = -s; i <= s; i++) { p.dot(x + i, y, C[6], 1 - pop); p.dot(x, y + i, C[6], 1 - pop); } }
  } };
} };
export const CRUMBLE = { meta: meta('Crumble', [240, 240], [120, 120], 1.0, { w: 16, h: 16, to: [40, -60] }), create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), hw = o.w / 2, hh = o.h / 2;
  const grains = Array.from({ length: 40 }, () => ({ x: R.range(-hw, hw), y: R.range(-hh, hh), d: R.range(0, 0.15), drop: R.range(4, 10), c: R.int(3, 6), bend: R.range(-30, 30) }));
  return { draw(p, t) {
    if (t < 0.1) { for (let k = 0; k < 4; k++) p.line(Math.round(-hw + k * hw / 2), Math.round(-hh), Math.round(-hw / 2 + k * hw / 2), Math.round(hh), WHITE, 0.8); return; }   /* it cracks */
    for (const g of grains) {
      const u = seg(t, 0.1 + g.d, 0.3 + g.d), v = ease.inQuad(seg(t, 0.3 + g.d, 0.9 + g.d * 0.5)); if (v >= 1) continue;
      const x = g.x + o.to[0] * v + Math.sin(v * Math.PI) * g.bend, y = g.y + g.drop * ease.outQuad(u) + o.to[1] * v;
      p.dot(Math.round(x), Math.round(y), C[g.c], 1 - v * 0.7);
    }
  } };
} };
export const FILL = { meta: meta('Fill', [120, 120], [60, 60], 0.75, { r: 5 }), create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), r = o.r;
  const sparks = Array.from({ length: 8 }, (_, i) => ({ x: 0, y: 0, vx: Math.cos(i / 8 * TAU) * R.range(50, 90), vy: Math.sin(i / 8 * TAU) * R.range(50, 90), g: 60 }));
  return { draw(p, t) {
    if (t < 0.32) {   /* it fills from the bottom, the surface sloshing */
      const lvl = r - 1.5 - (2 * r - 1.5) * ease.inOutQuad(seg(t, 0, 0.3));
      for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) { if (x * x + y * y > r * r) continue; const s = lvl + Math.sin(x * 1.3 + t * 30) * 0.8; if (y >= s) p.dot(x, y, y - s < 1 ? C[6] : C[4]); }
      return;
    }
    const b = t - 0.32;
    if (b < 0.08) p.circle(0, 0, r + 1, WHITE);
    for (const s of sparks) spark(p, s, b, C[5], 1 - seg(b, 0.15, 0.4));
  } };
} };
