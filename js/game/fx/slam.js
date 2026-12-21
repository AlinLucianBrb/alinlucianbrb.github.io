/* The Warrior's Ground slam. Dec 20: a giant magic sword with copies raining on the enemies looked rich but "the ultimate lost
   its character": he is a man with a sword who hits the ground so hard that it breaks. So the swing and the ground are the
   show, and nothing in it is magic but the light off his steel:
   - SLAM_GATHER: his blade is up in both hands (his overhead cut, render.js slamFrame), the light runs up it to a glint at its point, pebbles lift off the floor round him.
   - GROUND_SLAM: the cut of his own blade, a great crescent from over his head down to the floor; where it lands the ground
     caves in as far as he reaches, its rim broken up all round; wide cracks tear out to each enemy in reach, a crown of
     great slabs stands up where the blade went in, and the floor bursts open under each enemy; two aftershocks run out, each
     weaker, and the slabs jump again; then they drop, the outermost first, and the cracks shut.
   The look keeps what makes Soul drain (fx/umbra.js) good: one middle, dark shapes with a bright edge, every enemy taken hold
   of, few small things. Disney's rules: the blade held up, the pebbles (anticipation); the crescent stretched, slabs thrown past
   their height (squash and stretch); slabs rocking, aftershocks, dust as they drop (follow-through); a hold, an instant blow,
   heavy slow settling (timing); the swing's curve, rocks flying and bouncing (arcs).
   One dot is one world px. (0, 0): the middle of his tile, his feet at y 12.
   Options: r (reach), foes (() => [{ id, x, y, h }]: the enemies it struck, from him), face (-1 left, 1 right), crit, part. */
import { Particles, Lights, P, PF, Rng, sparkle, clamp, ease, hex, TAU, WHITE } from '../../vendor/pixelfx/core/index.js';
import { CRIT_BIG } from './crit-look.js';
import { stoneShape, drawRock } from '../../vendor/pixelfx/fx/nature/_lib.js';
import { eachBand } from './wide.js';

const L = ['#14203c', '#2c5a94', '#6fb0e8', '#c4e4ff', '#ffffff'].map(hex), E = ['#120d0a', '#2c2018', '#4e3a2a', '#7a5e42', '#a88a62', '#e6cf9e'].map(hex), STONE = ['#4a3f38', '#75675a', '#968672', '#b8a88c'].map(hex), DUST = hex('#8e7d66');
const ROCK = [E[0], E[1], E[2], E[2], E[3], E[4], E[4], E[5]];
export const SLAM_TIME = { run: 0.22, shocks: [0.5, 0.95], drop: 1.3, end: 2.1 };
const T = SLAM_TIME, FEET = 12;
export const slamBox = r => { const R = Math.ceil(r + 26), up = Math.max(R, 110); return [2 * R, up + R, R, up]; };
const shade = a => ((Math.round(a * 255) << 24) | (E[0] & 0xffffff)) >>> 0;   /* see-through earth */
const spot = o => [(o.face || -1) * 36, FEET];   /* where his blade lands */
/* a solid disc, straight into the picture: the library's works out an angle for every pixel, and the cracks are thousands of them */
export function disc(p, x, y, r, c) { const cx = p.toX(x, y), cy = p.toY(x, y); if (r < 0.5) return p.put(Math.floor(cx), Math.floor(cy), c); for (let sy = Math.floor(cy - r); sy <= cy + r; sy++) { const d = r * r - (sy + 0.5 - cy) ** 2; if (d <= 0) continue; const o = Math.sqrt(d); for (let sx = Math.ceil(cx - o - 0.5); sx + 0.5 <= cx + o; sx++) p.put(sx, sy, c); } }

/* a slab of earth standing out of the floor: its foot's middle (x, y), w wide, h high, leaning lean px; glow: lit from below */
function slab(p, x, y, w, h, lean, q, glow) {
  if (h < 1.2) return;
  const a = w / 2, top = [[x - a * 0.8 + lean * 0.6, y - h * (0.5 + 0.16 * q)], [x + lean * 1.1 - a * 0.1, y - h], [x + a * 0.72 + lean * 0.7, y - h * (0.66 - 0.2 * q)]];
  p.poly([[x - a - 1.2, y + 1.2], [top[0][0] - 1.2, top[0][1] - 1], [top[1][0], top[1][1] - 1.6], [top[2][0] + 1.2, top[2][1] - 1], [x + a + 1.2, y + 1.2]], E[0]);
  p.poly([[x - a, y], ...top, [x + a, y]], (px, py) => ((py - y) % 9 > -2 ? STONE[1] : STONE[2]));   /* layers of stone */
  p.poly([[x + a * 0.15, y], top[1], top[2], [x + a, y]], (px, py) => ((py - y) % 9 > -2 ? E[2] : STONE[0]));   /* its dark side */
  for (const [m, n] of [[top[0], top[1]], [top[1], top[2]]]) { p.line(m[0], m[1], n[0], n[1], E[5]); p.line(m[0], m[1] + 1, n[0], n[1] + 1, E[4]); }   /* the broken edge, catching the light */
  p.line(x - a * 0.5, y - 1, x - a * 0.35 + lean * 0.6, y - h * 0.5, STONE[3]);
  if (glow > 0.05) p.glow(x, y - h * 0.2, w * 1.1, L[3], 0.6 * glow);
}

export const GROUND_SLAM = {
  meta: { name: 'Ground slam', size: [300, 300], origin: [150, 150], duration: T.end, loop: false, fps: 30, options: { r: 95, foes: null, face: -1, crit: false, part: 'all', seed: 12 } },
  create(o) {
    const back = o.part !== 'front', front = o.part !== 'back', R = new Rng(o.seed || 12), r = o.r || 95, Z = o.crit ? CRIT_BIG : 1, [cx, cy] = spot(o), face = o.face || -1;
    const ps = new Particles({ rng: new Rng(5), sparks: [WHITE, L[3], L[2]] }), lights = new Lights(), slabs = [], rocks = [];
    const hit = (typeof o.foes === 'function' ? o.foes() : []).slice(0, 10).map(e => [e.x, e.y + 11, true]);
    /* a crack to each enemy, and into the widest gaps, so it breaks all round him */
    for (let i = 0; i < 8; i++) { const as = hit.map(q => Math.atan2(q[1] - cy, q[0] - cx)).sort((a, b) => a - b); let a = R.range(0, TAU), gap = as.length ? -1 : TAU; as.forEach((b, j) => { const g = j + 1 < as.length ? as[j + 1] - b : as[0] + TAU - b; if (g > gap) { gap = g; a = b + g / 2; } }); if (gap < 1.15) break; let d = r; while (d > 20 && Math.hypot(cx + Math.cos(a) * d, cy + Math.sin(a) * d) > r * 0.9) d -= 3; hit.push([cx + Math.cos(a) * d, cy + Math.sin(a) * d, false]); }
    const cracks = hit.map(([x, y, foe]) => ({ x, y, foe, d: Math.hypot(x - cx, y - cy), b: [0, R.range(-1, 1), R.range(-1, 1), R.range(-1, 1), R.range(-0.5, 0.5), 0], ph: R.next(), open: false }));
    const at = (c, u) => { const j = u * 5, i = Math.min(4, Math.floor(j)), f = j - i, b = (c.b[i] * (1 - f) + c.b[i + 1] * f) * Math.min(10, c.d * 0.15), n = c.d || 1; return [cx + (c.x - cx) * u - (c.y - cy) / n * b, cy + (c.y - cy) * u + (c.x - cx) / n * b]; };
    const add = (x, y, w, h, lean, d, over) => slabs.push({ x, y, w: w * Z, h: h * Z, lean, t0: d / r * T.run, off: T.drop + (1 - Math.min(1, d / r)) * 0.4 + R.range(0, 0.08), q: R.next(), ph: R.range(0, TAU), over, up: false, down: false });
    for (const c of cracks) {
      if (c.foe) for (const [x, y, w, h, over] of [[-13, -3, 13, 25, false], [13, -3, 13, 22, false], [1, 5, 15, 9, true]]) add(c.x + x * (o.crit ? 1.2 : 1), c.y + y, w, h, x * 0.6, c.d, over);   /* the floor opens like a mouth under it */
    }
    /* where the blade went in: a crown of great slabs thrown up round the hole, the tallest at its back */
    for (const [a, w, h] of [[-1.57, 19, 46], [-2.15, 17, 37], [-0.98, 17, 39], [-2.75, 15, 25], [-0.35, 15, 24], [2.55, 14, 13], [0.6, 14, 12], [1.57, 13, 8]]) add(cx + Math.cos(a) * 17 * Z, cy + Math.sin(a) * 8 * Z, w, h, Math.cos(a) * h * 0.55, 0, a > 0);
    const lip = Array.from({ length: 46 }, (_, i) => { const a = i / 46 * TAU, d = r + (i % 2 ? 1 : -1) * R.range(0.5, 3); return [Math.cos(a) * d, Math.sin(a) * d]; });   /* the broken rim of the hole: his reach */
    slabs.sort((a, b) => a.y - b.y);
    const mine = s => (s.over ? front : back), shut = c => 1 - clamp((t - T.drop - 0.1 - (1 - c.d / r) * 0.3) / 0.4);
    let t = 0, landed = false, shock = 0;
    const kick = s => { let h = 0; T.shocks.forEach((b, i) => { const u = t - b - s.t0 * 1.1; if (u > 0 && u < 0.26) h = Math.max(h, Math.sin(u / 0.26 * Math.PI) * (i ? 0.28 : 0.5)); }); return h; };
    const throwRocks = (x, y, n, v0, v1) => { for (let i = 0; i < n; i++) { const a = R.range(0, TAU), g = R.range(12, 46); rocks.push({ x, y, h: 3, vx: Math.cos(a) * g, vy: Math.sin(a) * g * 0.8, vh: R.range(v0, v1), a: R.range(0, TAU), va: R.range(-12, 12), s: R.range(1.8, 3.4) * Z, pts: stoneShape(R), life: R.range(0.8, 1.15) }); } };
    return {
      update(dt) {
        t += dt;
        if (!landed) {
          landed = true; if (front) {
            lights.add(cx, cy, 70 * Z, L[3], 1, 0.22); throwRocks(cx, cy, 9 * Z, 110, 210);
            for (let i = 0; i < 26 * Z; i++) { const a = -Math.PI / 2 + R.range(-1.4, 1.4), v = R.range(90, 240); ps.spawn(P.SPARK, cx, cy, Math.cos(a) * v, Math.sin(a) * v, R.range(0.2, 0.45), WHITE, 1); }
            for (let i = 0; i < 12; i++) { const s = i % 2 ? 1 : -1; ps.spawn(P.SMOKE, cx + s * 8, cy + 3, s * R.range(30, 80), -R.range(2, 16), R.range(0.35, 0.6), DUST, R.range(3, 5), 0, PF.BIG); }   /* dust blown out low, never over him */
          }
        }
        for (const c of cracks) if (!c.open && t > c.d / r * T.run) { c.open = true; if (front && c.foe) { lights.add(c.x, c.y - 4, 26 * Z, L[3], 0.9, 0.2); throwRocks(c.x, c.y, 3, 90, 170); for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + R.range(-0.9, 0.9), v = R.range(80, 180); ps.spawn(P.SPARK, c.x, c.y, Math.cos(a) * v, Math.sin(a) * v, R.range(0.18, 0.35), WHITE, 1); } } }
        while (shock < T.shocks.length && t > T.shocks[shock]) { shock++; if (front) lights.add(cx, cy, 44 * Z / shock, L[2], 0.8, 0.18); }
        for (const s of slabs) if (!s.down && t > s.off + 0.12) { s.down = true; if (mine(s) && s.w > 11) ps.spawn(P.SMOKE, s.x, s.y, R.range(-12, 12), -R.range(3, 12), R.range(0.3, 0.5), DUST, R.range(2, 3.4), 0, PF.BIG); }
        for (const k of rocks) { k.life -= dt; if (k.rest) continue; k.x += k.vx * dt; k.y += k.vy * dt; k.vh -= 620 * dt; k.h += k.vh * dt; k.a += k.va * dt; if (k.h <= 0) { k.h = 0; if (k.vh < -80) { k.vh *= -0.35; k.vx *= 0.5; k.vy *= 0.5; } else k.rest = true; } }
        ps.update(dt); lights.update(dt);
      },
      hole(p) {
        const run = ease.outCubic(clamp(t / (T.run + 0.03))), k = 1 - clamp((t - T.drop - 0.25) / 0.45), R1 = r * run;
        if (k > 0) eachBand(p, 0, 0, 0, R1, (x, y, d) => p.put(x, y, shade(0.3 * k + (R1 - d < 9 ? 0.3 * k * (y < p.toY(0, 0) ? 1 : 0.35) * (1 - (R1 - d) / 9) : 0))));   /* the floor has sunk: darker, its far wall in shadow (first on an empty picture, so written straight in) */
        if (k > 0 && run > 0.97) for (let i = 0; i < lip.length; i++) { if ((i * 7 % 11) / 11 > k * 1.3 || i % 9 === 4) continue; const [a, b] = lip[i], [c, d] = lip[(i + 1) % lip.length]; for (const [y, q] of [[2, E[0]], [1, E[0]], [0, E[0]], [-1, E[4]], [-2, E[5]]]) if (y > -1 || k > 0.5) p.line(a, b + y, c, d + y, q); }
        if (t < 0.3) { const th = 15 * (1 - t / 0.3) + 1; eachBand(p, 0, 0, Math.max(0, R1 - th), R1, (x, y, d) => { const q = (R1 - d) / th; p.blendPx(x, y, q < 0.2 ? WHITE : q < 0.5 ? L[3] : L[2], (1 - q) * (1 - t / 0.34)); }); }
        T.shocks.forEach((b, i) => { const u = (t - b) / 0.26; if (u > 0 && u < 1) { const q = r * ease.outQuad(u), th = 7 - 3 * i; eachBand(p, 0, 0, Math.max(0, q - th), q, (x, y, d) => p.blendPx(x, y, L[2], (1 - (q - d) / th) * (0.6 - 0.25 * i) * (1 - u * 0.6))); } });
      },
      cracks(p) {
        for (const pass of [0, 1, 2, 3]) for (const c of cracks) {
          const to = clamp(t / (c.d / r * T.run + 0.03)), k = shut(c), n = Math.ceil(c.d / 1.5); if (k <= 0) continue;
          let beat = t < 0.3 ? 1 : 0.35; T.shocks.forEach((b, i) => { const u = t - b; if (u > 0) beat = Math.max(beat, (1 - i * 0.25) * (1 - u / 0.35)); }); beat *= k;
          for (let i = 0; i <= n; i++) {
            const u = i / n; if (u > to) break; const [x, y] = at(c, u), w = (7 - 5.6 * u ** 1.3) * k * (o.crit ? 1.3 : 1);
            if (pass === 0) disc(p, x, y, w + 1.2, E[4]); else if (pass === 1) disc(p, x, y + 0.6, w, u < 0.6 ? E[0] : L[0]);
            else { const q = w * (0.2 + 0.4 * beat); if (q > 0.35) disc(p, x, y + 0.6, q + (pass === 2 ? 0.9 : 0), pass === 2 ? L[2] : beat > 0.3 ? WHITE : L[3]); if (i % 6 === 0) p.glow(x, y, 9, L[2], 0.45 * beat); }   /* light deep in it: it flares with every shock */
          }
        }
        const k = 1 - clamp((t - T.drop - 0.35) / 0.35); if (k > 0) { p.ellipse(cx, cy, 15 * Z * k, 8 * Z * k, E[4]); p.ellipse(cx, cy + 0.8, 13.5 * Z * k, 6.8 * Z * k, E[0]); p.ellipse(cx, cy + 1, 8 * Z * k, 3.4 * Z * k, t < 0.3 ? WHITE : L[2]); p.glow(cx, cy, 24 * Z, L[2], 0.5 * k); }
      },
      slabs(p) {
        for (const s of slabs) {
          if (t < s.t0 || !mine(s)) continue;
          const u = t - s.t0, f = clamp((t - s.off) / 0.14), g = (ease.outBack(clamp(u / 0.13), 3) + kick(s)) * (1 - f * f), rock = Math.sin(u * 30 + s.ph) * 2.2 * Math.exp(-5 * u);
          slab(p, s.x, s.y - 3 * kick(s), s.w, s.h * g, (s.lean + rock) * Math.min(1, g), s.q, clamp(1 - u / 0.3) + kick(s));
        }
      },
      cut(p) {   /* the crescent of his blade: from over his back, over his head, down to the floor before him */
        const u = t / 0.2; if (u >= 1) return;
        const a0 = -Math.PI * 0.62, a1 = 0.95, from = a0 + (a1 - a0) * ease.inQuad(u), Q = 54 * (o.crit ? 1.15 : 1), oy = FEET - 40;
        p.shade(-Q - 2, oy - Q - 2, Q + 2, oy + Q + 2, (x, y) => {
          const dx = x * face, dy = y - oy, d = Math.hypot(dx, dy), a = Math.atan2(dy, dx); if (a < from || a > a1 || d > Q) return;
          const q = (a - from) / (a1 - from || 1), w = 17 * Z * (1 - u * 0.5) * Math.pow(q, 0.8) * Math.min(1, (1 - q) * 5 + 0.25), e = Q - d; if (e > w) return;
          return e < w * 0.4 ? WHITE : e < w * 0.62 ? L[3] : e < w * 0.82 ? L[2] : L[1];
        });
      },
      drawBack(p) { if (!back) return; this.hole(p); this.cracks(p); this.slabs(p); ps.draw(p, 'back'); if (!front) { ps.draw(p, 'front'); lights.draw(p); } },
      draw(p) {
        if (!front) return;
        if (!back) { this.slabs(p); ps.draw(p, 'back'); }
        for (const k of rocks) if (k.life > 0) { if (k.h > 2) p.dot(k.x, k.y, E[0], 0.5); drawRock(p, k.x, k.y - k.h - k.s, k.s, k.a, k.pts, ROCK, Math.min(1, k.life / 0.25)); }
        this.cut(p);
        if (t < 0.09) { p.ellipse(cx, cy, 34 * Z, 5 * Z, WHITE); sparkle(p, cx, cy, 26 * Z, WHITE, L[2], 1); }
        ps.draw(p, 'front'); lights.draw(p);
      },
    };
  },
};

/* while his blade comes down (0.35 s): held high, the light runs up it to a glint at its point; pebbles lift off the floor */
export const SLAM_GATHER = {
  meta: { name: 'Ground slam: the blade goes up', size: [300, 300], origin: [150, 150], duration: 0.31, loop: false, fps: 30, options: { r: 95, face: -1, crit: false, seed: 1 } },
  create(o) {
    const R = new Rng(o.seed || 1), Z = o.crit ? CRIT_BIG : 1, face = o.face || -1, r = (o.r || 95) * 0.7;
    const stones = Array.from({ length: 16 }, () => { const a = R.range(0, TAU), d = R.range(16, r); return { x: Math.cos(a) * d, y: FEET + Math.sin(a) * d * 0.8, h: R.range(4, 11), s: R.range(1, 2.1) }; });
    let t = 0;
    return {
      update(dt) { t += dt; },
      draw(p) {
        if (o.live && o.live.down) return;
        const k = clamp(t / 0.26), [ax, ay, bx, by] = [-face * 1, -58, -face * 23, -86], q1 = ease.outCubic(k), x = ax + (bx - ax) * q1, y1 = ay + (by - ay) * q1;   /* along his raised blade (anim_warrior_attack, its first picture) */
        for (const q of stones) { const h = q.h * ease.outQuad(k), X = q.x + Math.sin(t * 80 + q.h) * 0.7; p.dot(q.x, q.y, E[0], 0.6); disc(p, X, q.y - h, q.s + 0.8, E[0]); disc(p, X, q.y - h, q.s, E[4]); }
        p.glowLine(ax, ay, x, y1, 10, L[2], 0.8 * k); p.line(ax, ay, x, y1, WHITE); p.line(ax, ay + 1, x, y1 + 1, L[3]);
        sparkle(p, x, y1, (4 + 13 * k * k) * Z, WHITE, L[2], 1);
      },
    };
  },
};
