/* Ailments on an enemy (the game's own pixelfx effects, EFFECTS-SPEC.md batch 3): they run for seconds, so they are slow
   and quiet, each with its own move after Disney's rules (CLAUDE.md):
   - burn: flames lick up the body on S-curves (arcs) from a few hot spots, an ember now and then drops and bounces;
   - shock: a spark point brightens (anticipation), then zigzags jump between two points on the body, fast, twice;
   - chill: frost creeps up from the feet in steps (slow timing), glints, then melts from the top;
   - freeze: ice grows over it in three snaps, each overshooting a pixel and settling (squash & stretch); 'thaw' mode:
     cracks run over the ice first (anticipation), then it falls away in chunks that bounce (follow-through);
   - poison: bubbles wobble up (wide, tall, wide) and pop into four dots; a drip falls.
   One module per kind, chosen by the module's kind. Options: h (its height, px), palette, seed (and mode for freeze).
   Origin at its feet; the board's own pixel (size 'small'). */
import { fit, ease, seg, Rng, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { spark } from './_moves.js';

const base = (name, dur, pal) => ({ name, size: [140, 200], origin: [70, 180], duration: dur, loop: false, options: { palette: pal, h: 120, mode: 'in', seed: 1 } });
const FIRE = ['#2a0a04', '#5a1408', '#a02a0c', '#d8501a', '#ff8a2c', '#ffb84a', '#ffe08a', '#ffffff'];
const ICE = ['#0a1a2a', '#14304a', '#2a5a80', '#4a8ab8', '#8fd3ff', '#bfe6ff', '#e6f6ff', '#ffffff'];
const VOLT = ['#1a1406', '#3a300a', '#6a5a14', '#a8902a', '#e6d26a', '#f4e8a0', '#fff8d8', '#ffffff'];
const TOX = ['#0a1a06', '#14300a', '#2a5a14', '#4a8a2a', '#8fdc4a', '#b8ec80', '#e0f8c8', '#ffffff'];

function burn(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), H = o.h;
  const spots = Array.from({ length: 5 }, () => ({ x: R.range(-0.22, 0.22) * H, y: -R.range(0.15, 0.7) * H, d: R.range(0, 0.25), ph: R.range(0, TAU) }));
  spots[0].d = 0;   /* one starts at once */
  const embers = Array.from({ length: 2 }, () => ({ x: R.range(-0.15, 0.15) * H, y: -R.range(0.3, 0.6) * H, vx: R.range(-20, 20), vy: -R.range(10, 30), g: 260, d: R.range(0.3, 0.6) }));
  return { draw(p, t) {
    for (const s of spots) for (let k = 0; k < 3; k++) {   /* three tongues off each spot, one after another */
      const u = seg(t, s.d + k * 0.22, s.d + k * 0.22 + 0.4); if (u <= 0 || u >= 1) continue;
      const len = Math.round(H * (0.08 + 0.14 * Math.sin(u * Math.PI))), y0 = s.y - u * 10;
      for (let i = 0; i <= len; i++) { const q = i / len, x = Math.round(s.x + Math.sin(s.ph + u * 6 + q * 3) * 4 * q), y = Math.round(y0 - i), w = q < 0.5 ? 1 : 0, c = q < 0.3 ? C[6] : q < 0.7 ? C[4] : C[3];
        for (let k = -w; k <= w; k++) p.dot(x + k, y, k ? C[4] : c, 1 - u * 0.5); }
    }
    for (const e of embers) { const u = t - e.d; if (u > 0 && u < 0.5) spark(p, e, u, C[5], 1, 0); }
  } };
}
function shock(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), H = o.h;
  const pairs = Array.from({ length: 2 }, () => [[R.range(-0.25, 0.25) * H, -R.range(0.2, 0.8) * H], [R.range(-0.25, 0.25) * H, -R.range(0.2, 0.8) * H]]);
  return { draw(p, t) {
    if (t < 0.06) { const [a] = pairs[0]; p.dot(Math.round(a[0]), Math.round(a[1]), t < 0.03 ? C[5] : WHITE); p.glow(a[0], a[1], 4 + t * 60, C[4], 0.5); return; }
    const i = t < 0.2 ? 0 : 1, u = seg(t, i ? 0.2 : 0.06, i ? 0.34 : 0.2); if (u >= 1) return;
    const [a, b] = pairs[i], n = 6, pic = Math.floor(t * 30);
    let px = a[0], py = a[1];
    for (let k = 1; k <= n; k++) {   /* a zigzag, new jags every picture */
      const q = k / n, j = k < n ? ((pic * 7 + k * 13) % 7 - 3) : 0, x = a[0] + (b[0] - a[0]) * q + j, y = a[1] + (b[1] - a[1]) * q + j * 0.5;
      p.line(Math.round(px), Math.round(py), Math.round(x), Math.round(y), u < 0.5 ? WHITE : C[5]); px = x; py = y;
    }
    for (const pt of [a, b]) p.dot(Math.round(pt[0]) + (pic % 2 ? 2 : -2), Math.round(pt[1]) - 1, C[6]);
  } };
}
function chill(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), H = o.h, W = H * 0.32;
  const frost = Array.from({ length: 22 }, () => ({ x: R.range(-1, 1) * W, y: -R.range(0, 0.45) * H, s: R.range(0, 1) < 0.3 }));
  return { draw(p, t) {
    const up = Math.min(4, Math.floor(seg(t, 0, 0.45) * 4) + 1) / 4 * 0.45 * H, melt = seg(t, 0.55, 0.85) * 0.45 * H;   /* climbs in steps, melts from the top */
    for (const f of frost) {
      if (-f.y > up || -f.y > 0.45 * H - melt) continue;
      const x = Math.round(f.x * (1 + f.y / H)), y = Math.round(f.y);
      p.dot(x, y, f.s ? WHITE : C[5]); p.dot(x + 1, y, C[4]);
      if (f.s) for (let k = 1; k <= 2; k++) { p.dot(x - k, y, C[5]); p.dot(x + k, y, C[5]); p.dot(x, y - k, C[5]); p.dot(x, y + k, C[5]); }
    }
    const g = Math.floor(t * 12) % frost.length, f = frost[g]; if (-f.y <= up && t < 0.55) p.dot(Math.round(f.x), Math.round(f.y), WHITE);   /* a glint */
  } };
}
function freeze(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), H = o.h, W = H * 0.32;
  const spikes = Array.from({ length: 11 }, (_, i) => ({ x: (i / 10 * 2 - 1) * W + R.range(-3, 3), h: H * R.range(0.25, 0.6) * (1 - Math.abs(i / 10 * 2 - 1) * 0.5), w: R.range(3, 6), lean: R.range(-0.25, 0.25), step: i % 3 }));
  const chunks = spikes.map(s => ({ x: s.x, y: -s.h * 0.5, vx: Math.sign(s.x || 1) * R.range(20, 60), vy: -R.range(30, 90), g: 520 }));
  const spike = (p, s, k, a, crack) => {   /* a faceted shard: a lit side, a shaded side, a bright edge */
    const top = s.h * k;
    for (let y = 0; y <= top; y++) { const q = y / Math.max(1, top), hw = s.w * (1 - q), cx = s.x + s.lean * y;
      for (let x = -hw; x <= hw; x++) p.dot(Math.round(cx + x), -y, x < 0 ? C[5] : x < hw * 0.5 ? C[4] : C[3], a);
      p.dot(Math.round(cx - hw), -y, C[7], a); }
    if (crack) for (let y = 0; y < top * crack; y += 2) p.dot(Math.round(s.x + s.lean * y + ((y >> 1) % 3 - 1)), -y, WHITE, a);
  };
  return { draw(p, t) {
    if (o.mode === 'thaw') {
      if (t < 0.15) { for (const s of spikes) spike(p, s, 1, 1, seg(t, 0, 0.15)); return; }   /* cracks run up first */
      for (const c of chunks) { const [x, y] = spark(p, c, t - 0.15, C[5], 1 - seg(t, 0.45, 0.75), 2); p.dot(Math.round(x) + 1, Math.round(y), C[6], 1 - seg(t, 0.45, 0.75)); }
      return;
    }
    const a = 1, down = 1 - ease.inQuad(seg(t, 0.55, 0.78));   /* they sink back, not fade to dots (Dec 20) */
    for (const s of spikes) { const t0 = s.step * 0.08, u = seg(t, t0, t0 + 0.06); if (u <= 0) continue;
      if (down > 0.04) spike(p, s, (u < 1 ? ease.outQuad(u) * 1.12 : 1 + 0.12 * Math.max(0, 1 - (t - t0 - 0.06) / 0.05)) * down, a, 0); }   /* each snaps up a little past, then settles */
    if (t > 0.3 && t < 0.45) { const g = seg(t, 0.3, 0.45), x = Math.round(-W + g * W * 2); p.line(x, -Math.round(H * 0.45), x - 5, -Math.round(H * 0.2), WHITE); }   /* a glint runs over it */
  } };
}
function poison(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed), H = o.h;
  const bubbles = Array.from({ length: 5 }, () => ({ x: R.range(-0.22, 0.22) * H, y: -R.range(0.2, 0.7) * H, d: R.range(0, 0.4), ph: R.range(0, TAU) }));
  bubbles[0].d = 0;
  const drip = { x: R.range(-0.15, 0.15) * H, y: -R.range(0.2, 0.4) * H, vx: 0, vy: 0, g: 300 };
  return { draw(p, t) {
    for (const b of bubbles) {
      const u = seg(t, b.d, b.d + 0.45); if (u <= 0 || u >= 1) continue;
      const x = Math.round(b.x + Math.sin(b.ph + u * 8) * 2), y = Math.round(b.y - u * 18);
      if (u > 0.85) { for (const [a, c] of [[-4, 0], [4, 0], [0, -4], [0, 4], [-3, -3], [3, -3]]) p.dot(x + a, y + c, C[5]); continue; }   /* pops */
      const w = Math.floor(u * 9) % 2 ? 4 : 3, h = 7 - w;   /* wobbling: wide, then tall */
      p.ellipse(x, y, w, h, C[3], 0.6);
      for (let a = 0; a < 16; a++) { const an = a / 16 * TAU; p.dot(Math.round(x + Math.cos(an) * w), Math.round(y + Math.sin(an) * h), C[5]); }
      p.dot(x - 1, y - 2, C[7]); p.dot(x - 2, y - 1, C[6]);
    }
    const u = t - 0.3; if (u > 0 && u < 0.5) { const [x, y] = [drip.x, drip.y + 0.5 * drip.g * u * u]; p.dot(Math.round(x), Math.round(y), C[5]); p.dot(Math.round(x), Math.round(y) - 1, C[4], 0.6); }
  } };
}
const make = (fn, name, dur, pal) => ({ meta: base(name, dur, pal), create: fn });
export const BURN = make(burn, 'Burn', 1.2, FIRE), SHOCK = make(shock, 'Shock', 0.4, VOLT), CHILL = make(chill, 'Chill', 0.9, ICE),
  FREEZE = make(freeze, 'Freeze', 0.8, ICE), POISON = make(poison, 'Poison', 0.95, TOX);
