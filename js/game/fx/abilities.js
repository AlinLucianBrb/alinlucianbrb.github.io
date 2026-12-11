/* Hero abilities (the game's own pixelfx effects, EFFECTS-SPEC.md batch 3; the hero look: light pushed out, no rings on
   the ground). Each has its own move after Disney's rules (CLAUDE.md):
   - execute: a hair-thin line flicks across first (anticipation), then the slash sweeps along a curve (arc), fat in the
     middle and thin at the ends (stretch); its two edges drift apart as it fades and a glint winks at the end;
   - pin (the Crusader pins an enemy): the light pulls tight to a point (anticipation), bursts as a star squashed flat on
     the wall, and dust rolls out sideways on curves and settles (follow-through);
   - sanctuary: mode 'up' where the enemy was: a thin line, then a column of light widens (stretch) and lifts off, motes
     spiralling up; mode 'down' where it lands: a drop of light falls, splashes flat (squash) and its motes arc out;
   - heresy (on each hero): a red core swells at the chest, flames lick up both sides on S-curves, embers arc out;
   - quake (Tectonic, the Warrior's Ground slam): the centre trembles (anticipation), cracks race out, rocks pop up along
     them and bounce (follow-through), dust rolls low; option r: how far (effect px);
   - trap: the jaws open a little wider first, snap shut, bounce once, and steel glints spring out on arcs;
   - orb (the Fusion orb bursting): it shrinks and brightens (anticipation), bursts as a flat then tall blob (squash &
     stretch), fire, cold and lightning sparks spin out on curves, embers fall and bounce.
   Origin at the feet (the ground); the board's own pixel (size 'small'); options h (the body's height, effect px). */
import { fit, ease, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { spark } from './_moves.js';
import { star } from './hit.js';

const meta = (name, size, origin, duration, palette, extra = {}) => ({ name, size, origin, duration, loop: false, options: { palette, seed: 1, h: 100, ...extra } });
const RED = ['#1a0404', '#4a0a0a', '#8a1414', '#c82a20', '#ff5a48', '#ff9a80', '#ffd0c0', '#ffffff'];
const HOLY = ['#2a1e06', '#5a4410', '#9a7a24', '#d0a840', '#ffe08a', '#fff0b8', '#fff8e0', '#ffffff'];
const EARTH = ['#1a1208', '#3a2a16', '#5a4428', '#7a5c38', '#9a7a50', '#c0a478', '#e0cca8', '#fff4e0'];
const STEEL = ['#14161a', '#2a2e36', '#4a505c', '#707886', '#a0a8b4', '#c8ccd4', '#e8ecf0', '#ffffff'];

/* A curved slash from a to b bowing out by bow; width w at its middle; split: how far the two edges have drifted. */
function slash(p, a, b, bow, w, C, al, split = 0, upTo = 1) {
  const mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L, ny = dx / L;
  const n = Math.ceil(L);
  for (let i = 0; i <= n * upTo; i++) {
    const q = i / n, cx = a[0] + dx * q + nx * bow * 4 * q * (1 - q), cy = a[1] + dy * q + ny * bow * 4 * q * (1 - q), ww = w * Math.sin(q * Math.PI);
    for (let s = -ww; s <= ww; s += 1) {
      const edge = Math.abs(s) > ww - 1.2, off = split * Math.sign(s || 1);
      p.dot(Math.round(cx + nx * (s + off)), Math.round(cy + ny * (s + off)), edge ? C[4] : s > 0 ? C[6] : WHITE, al);
    }
  }
}
export const EXECUTE = { meta: meta('Execute', [150, 200], [75, 185], 0.42, RED), create(o) {
  const C = fit(o.palette, 8), H = o.h, a = [-H * 0.35, -H * 0.85], b = [H * 0.35, -H * 0.15];
  return { draw(p, t) {
    if (t < 0.06) { p.line(Math.round(a[0]), Math.round(a[1]), Math.round(b[0]), Math.round(b[1]), C[6], 0.35); return; }   /* the flick */
    const u = seg(t, 0.06, 0.14), f = seg(t, 0.16, 0.4);
    slash(p, a, b, H * 0.12, 3 * (1 - f * 0.6), C, 1 - f, f * 4, ease.outQuad(u));
    if (u >= 1 && f < 0.6) star(p, Math.round(b[0]), Math.round(b[1]), Math.round(4 * (1 - f / 0.6)), C, 1);
  } };
} };
export const PIN = { meta: meta('Pin', [140, 140], [70, 120], 0.55, HOLY), create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), H = o.h, y0 = -H * 0.45;
  const dust = Array.from({ length: 8 }, (_, i) => ({ s: i % 2 ? 1 : -1, v: R.range(60, 140), up: R.range(8, 24), y: y0 + R.range(-8, 8) }));
  const chips = Array.from({ length: 5 }, () => ({ x: 0, y: y0, vx: R.range(-70, 70), vy: -R.range(40, 100), g: 420 }));
  return { draw(p, t) {
    if (t < 0.08) { const r = Math.round(6 * (1 - t / 0.08)); for (let k = 0; k < 4; k++) { const an = k / 4 * TAU + t * 20; p.dot(Math.round(Math.cos(an) * r), Math.round(y0 + Math.sin(an) * r), C[6]); } p.dot(0, Math.round(y0), WHITE); return; }
    const b = t - 0.08, f = seg(b, 0, 0.12);
    if (f < 1) star(p, 0, Math.round(y0), Math.round(22 * (1 - f * 0.7)), C, 1, 1.6, 0.6);   /* squashed flat on the wall */
    for (const d of dust) { const u = seg(b, 0, 0.45); if (u >= 1) continue; const x = d.s * d.v * (1 - Math.exp(-4 * u)) / 3, y = d.y - d.up * Math.sin(u * Math.PI) * 0.6;
      p.circle(Math.round(x), Math.round(y), Math.round(2 + 4 * u), u < 0.5 ? C[5] : C[3], 0.7 * (1 - u)); }
    for (const c of chips) spark(p, c, b, C[6], 1 - seg(b, 0.3, 0.45), 2);
  } };
} };
export const SANCTUARY = { meta: meta('Sanctuary', [120, 260], [60, 240], 0.8, HOLY, { mode: 'up' }), create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), H = o.h;
  const motes = Array.from({ length: 10 }, (_, i) => ({ an: i / 10 * TAU, r: R.range(4, 12), v: R.range(80, 140), d: R.range(0, 0.15) }));
  return { draw(p, t) {
    if (o.mode === 'down') {   /* a drop falls, splashes flat, its motes arc out */
      const fall = seg(t, 0, 0.18);
      if (fall < 1) { const y = -H * 1.6 * (1 - ease.inQuad(fall)); for (let k = 0; k < 8; k++) p.dot(0, Math.round(y - k * (1 + fall * 2)), k < 2 ? WHITE : C[5], 1 - k / 8); return; }
      const u = seg(t, 0.18, 0.6); if (u >= 1) return;
      const w = Math.round(3 + 14 * ease.outQuad(u)); for (let x = -w; x <= w; x++) p.dot(x, 0, Math.abs(x) < w * 0.4 ? WHITE : C[5], 1 - u);   /* flat */
      for (const m of motes) { const x = Math.cos(m.an) * m.v * 0.3 * u, y = -Math.abs(Math.sin(m.an)) * 30 * u + 60 * u * u; p.dot(Math.round(x), Math.round(Math.min(0, y)), C[6], 1 - u); }
      return;
    }
    const thin = seg(t, 0, 0.08), wide = ease.outBack(seg(t, 0.08, 0.2)), lift = ease.inQuad(seg(t, 0.35, 0.75));
    const w = t < 0.08 ? 0.5 : 1 + 6 * wide * (1 - lift), top = -H * 1.8 - lift * H, bot = -lift * H * 1.4;
    if (t < 0.08 && thin > 0) { p.line(0, 0, 0, Math.round(-H * 1.8 * thin), C[6], 0.8); return; }
    if (lift < 1) for (let x = -Math.round(w); x <= Math.round(w); x++) { const k = Math.abs(x) / (w + 0.5); p.line(x, Math.round(bot), x, Math.round(top), k < 0.35 ? WHITE : k < 0.7 ? C[6] : C[4], (1 - lift) * (1 - k * 0.5)); }
    for (const m of motes) { const u = seg(t, 0.12 + m.d, 0.8); if (u <= 0 || u >= 1) continue;   /* spiralling up */
      p.dot(Math.round(Math.cos(m.an + u * 6) * (m.r + u * 6)), Math.round(-u * m.v - 6), u < 0.5 ? WHITE : C[5], 1 - u); }
  } };
} };
export const HERESY = { meta: meta('Heresy', [140, 260], [70, 240], 0.7, RED), create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), H = o.h, cy = -H * 0.55;
  const tongues = Array.from({ length: 8 }, (_, i) => ({ s: i % 2 ? 1 : -1, x: (0.25 + R.range(0, 0.12)) * H, d: R.range(0, 0.15), ph: R.range(0, TAU) }));
  const embers = Array.from({ length: 12 }, () => ({ x: 0, y: cy, vx: R.range(-120, 120), vy: -R.range(80, 170), g: 220 }));
  return { draw(p, t) {
    const sw = t < 0.12 ? 0.4 + 0.6 * ease.inQuad(t / 0.12) : 1 - seg(t, 0.12, 0.3);   /* the core swells, then lets go */
    if (sw > 0) { p.glow(0, Math.round(cy), 6 + 22 * sw, C[4], 0.8 * sw); p.circle(0, Math.round(cy), Math.round(2 + 6 * sw), C[5], sw); p.circle(0, Math.round(cy), Math.round(1 + 3 * sw), t < 0.12 ? C[6] : WHITE, sw); }
    if (t < 0.12) return;
    for (const g of tongues) { const u = seg(t, 0.12 + g.d, 0.55 + g.d); if (u <= 0 || u >= 1) continue;
      const len = Math.round(H * 0.5 * Math.sin(u * Math.PI)), y0 = -u * H * 0.9;
      for (let i = 0; i <= len; i++) { const q = i / Math.max(1, len), x = Math.round(g.s * (g.x + Math.sin(g.ph + q * 4 + u * 8) * 5 * q)), y = Math.round(y0 - i * 0.8), w = q < 0.3 ? 2 : q < 0.7 ? 1 : 0;
        for (let k = -w; k <= w; k++) p.dot(x + k, y, k ? C[4] : q < 0.4 ? C[6] : C[5], 1 - u * 0.6); } }
    for (const e of embers) spark(p, e, t - 0.12, C[5], 1 - seg(t, 0.4, 0.7));
  } };
} };
export const QUAKE = { meta: meta('Quake', [440, 440], [220, 230], 0.75, EARTH, { r: 160 }), create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), r = Math.min(200, o.r), n = 7;
  const cracks = Array.from({ length: n }, (_, i) => { const an = i / n * TAU + R.range(-0.3, 0.3), pts = [[0, 0]]; let x = 0, y = 0;
    for (let k = 1; k <= 8; k++) { const d = r * k / 8, j = R.range(-0.25, 0.25); x = Math.cos(an + j) * d; y = Math.sin(an + j) * d; pts.push([x, y]); } return pts; });
  const rocks = cracks.flatMap((c, i) => [2, 4, 6].map(k => ({ x: c[k][0], y: c[k][1], vx: c[k][0] / r * 30, vy: -R.range(60, 130), g: 520, d: k / 8 * 0.18, f: c[k][1], big: (i + k) % 3 === 0 })));
  return { draw(p, t) {
    if (t < 0.1) { for (let k = 0; k < 6; k++) p.dot(Math.round(R.range(-4, 4)), Math.round(R.range(-2, 2)), C[k % 2 ? 3 : 5]); return; }   /* it trembles */
    const b = t - 0.1, run = ease.outQuad(seg(b, 0, 0.18)), fade = 1 - seg(b, 0.35, 0.65);
    for (const c of cracks) { const m = Math.floor(run * 8);
      for (let k = 0; k < m; k++) p.line(Math.round(c[k][0]), Math.round(c[k][1]), Math.round(c[k + 1][0]), Math.round(c[k + 1][1]), k < 2 ? C[6] : C[1], fade); }
    for (const s of rocks) { const u = b - s.d; if (u <= 0) continue;
      const [x, y] = spark(p, s, u, C[5], fade, s.f); p.circle(Math.round(x), Math.round(y), s.big ? 3 : 2, C[3], fade); p.dot(Math.round(x) - 1, Math.round(y) - 1, C[6], fade); }
    for (const c of cracks) { const u = seg(b, 0.12, 0.6), tip = c[Math.max(1, Math.floor(run * 8))]; if (u > 0 && u < 1) p.circle(Math.round(tip[0]), Math.round(tip[1] - u * 8), Math.round(3 + 5 * u), C[5], 0.4 * (1 - u)); }   /* dust puffs up where each crack ends */
  } };
} };
export const TRAP = { meta: meta('Trap', [120, 100], [60, 70], 0.45, STEEL), create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const glints = Array.from({ length: 5 }, (_, i) => ({ x: 0, y: -4, vx: Math.cos(i / 5 * TAU + 0.4) * 70, vy: -R.range(50, 100), g: 360 }));
  return { draw(p, t) {
    const open = t < 0.08 ? 0.75 + 0.25 * ease.outQuad(t / 0.08) : t < 0.13 ? 1 - seg(t, 0.08, 0.13) : -0.15 * Math.sin(seg(t, 0.13, 0.25) * Math.PI);   /* wider, shut, a bounce */
    for (const s of [-1, 1]) for (let i = -18; i <= 18; i++) {   /* two toothed jaws */
      const an = open * 1.2, x = i, y = -Math.abs(Math.sin(an)) * (18 - Math.abs(i)) * 0.8 * s - 3;
      const ja = 1 - seg(t, 0.3, 0.44); p.dot(x, Math.round(y), i % 3 === 0 ? C[6] : C[4], ja); if (i % 3 === 0) p.dot(x, Math.round(y) - s, C[5], ja);
    }
    if (t > 0.13) { const b = t - 0.13; if (b < 0.08) star(p, 0, -3, 10, C, 1, 1.4, 0.7); for (const g of glints) spark(p, g, b, WHITE, 1 - seg(b, 0.15, 0.3), 2); }
  } };
} };
export const ORB = { meta: meta('Orb', [240, 240], [120, 150], 0.7, ['#1a0a04', '#5a1a08', '#c84a14', '#ff9a3c', '#a8dcff', '#ffe45c', '#fff4c0', '#ffffff'], { r: 60 }), create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), r = Math.min(100, o.r), cy = -10;
  const cols = [C[3], C[4], C[5]], sparks = Array.from({ length: 15 }, (_, i) => ({ an: i / 15 * TAU, v: R.range(0.7, 1.1), c: cols[i % 3], spin: i % 2 ? 1 : -1 }));
  const embers = Array.from({ length: 6 }, () => ({ x: 0, y: cy, vx: R.range(-80, 80), vy: -R.range(40, 110), g: 360 }));
  return { draw(p, t) {
    if (t < 0.08) { const k = 1 - t / 0.08; p.circle(0, cy, Math.round(3 + 4 * k), C[3]); p.circle(0, cy, Math.round(1 + 2 * k), WHITE); return; }   /* it shrinks, brighter */
    const b = t - 0.08, blob = seg(b, 0, 0.16);
    if (blob < 1) { const sx = b < 0.05 ? 1.5 : 0.8, sy = b < 0.05 ? 0.6 : 1.3, rr = r * 0.22 * Math.sin(blob * Math.PI) + 2;   /* swells, then burns out */
      p.ellipse(0, cy, Math.round(rr * sx), Math.round(rr * sy), C[3]); p.ellipse(0, cy, Math.round(rr * sx * 0.6), Math.round(rr * sy * 0.6), C[5]); p.ellipse(0, cy, Math.round(rr * sx * 0.3), Math.round(rr * sy * 0.3), WHITE); }
    for (const s of sparks) { const u = seg(b, 0.02, 0.5); if (u <= 0 || u >= 1) continue;   /* curling out */
      const d = r * s.v * ease.outQuad(u), an = s.an + s.spin * u * 1.4;
      for (let k = 0; k < 6; k++) { const dd = d * (1 - k * 0.05), aa = an - s.spin * k * 0.04, x = Math.round(Math.cos(aa) * dd), y = Math.round(cy + Math.sin(aa) * dd * 0.8);
        p.dot(x, y, k ? s.c : WHITE, (1 - u) * (1 - k * 0.15)); if (k < 2) p.dot(x + 1, y, s.c, 1 - u); } }
    for (const e of embers) spark(p, e, b - 0.05, C[5], 1 - seg(b, 0.35, 0.6), 4);
  } };
} };
