/* Game feel drawn by code, on top of the sprite effects (render.js): enemies flash when hit, burst when they die, ultimates
   ring out and big moments shake the screen a little. Screen-only (never in the engine). Pooled and capped, gentler when
   sped up, and off with "Fewer effects" (prefs calm).

   The look follows the game's effect art (assets/fx_*.png): every piece is a tiny pixel sprite baked here once, shaded in
   three or four tones (a light top, the colour, a shadow) with a coloured outline (a dark shade of its own colour, never
   black); glints are the four-pointed stars of fx_hit and fx_crit; nothing fades with see-through: pieces shrink a pixel at
   a time and change in steps, about 12 pictures a second, like the 4-frame attacks. Drawn at the same size as the sprite
   effects (ART world px per art pixel), so a chunk's pixels are the effect art's pixels.

   Particles hang from a point on the ground (wx, wy) and move in world px around it: ox sideways, oz up, od in depth. */
import { project, scaleAt, TILT } from './camera.js';
import { get as sprite, ENEMY_ANIM, unsquash } from './sprites.js';

/* Which death burst is used: 'shatter' (shaded chunks of the enemy that fall and bounce), 'spirit' (a golden silhouette
   that breaks up into rising glints, Alin's pick, Dec 6) or 'impact' (shatter with a big glint and a little shake). */
export const JUICE = { death: 'spirit' };

const ART = 0.75, STEP = 1 / 12;   /* world px per art pixel (like the fx sprites); the effects change pictures every STEP s */
const MAX = 700, parts = [], pool = [];
const st = { shake: 0, sx: 0, sy: 0, clock: 0 };
const flashes = new WeakMap();   /* enemy -> seconds of flash left; it can flash again AGAIN s after the last one began */
const FLASH = 0.06, AGAIN = 0.3;

/* ---- colours ---- */
const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const css = ([r, g, b]) => `rgb(${r | 0},${g | 0},${b | 0})`;
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
/* a colour's ramp: light, base, shadow and its outline (darker, a little warmer: the art's coloured outlines) */
function ramp(c) {
  const b = typeof c === 'string' ? hex(c) : c;
  return { hi: css(mix(b, [255, 250, 225], 0.45)), base: css(b), lo: css(mix(b, [30, 18, 24], 0.4)), line: css(mix(b, [34, 14, 18], 0.72)) };
}

/* A few colours from the enemy's own art (its walk sheet's first frame, outline left out), so the chunks look like it. */
const PAL = new Map();
function palette(type) {
  const A = ENEMY_ANIM[type], key = A ? A.name : type;
  if (PAL.has(key)) return PAL.get(key);
  const img = A && sprite(A.name);
  let cols = [[106, 138, 58], [62, 90, 38], [160, 128, 96]];
  if (img && typeof document !== 'undefined') {
    try {
      const c = document.createElement('canvas'); c.width = A.frame; c.height = A.frame;
      const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, A.frame, A.frame, 0, 0, A.frame, A.frame);
      const d = x.getImageData(0, 0, A.frame, A.frame).data, count = new Map();
      for (let i = 0; i < d.length; i += 12) if (d[i + 3] > 200 && d[i] + d[i + 1] + d[i + 2] > 150) {
        const k = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4);   /* 4 bits a channel: near colours together */
        count.set(k, (count.get(k) || 0) + 1);
      }
      const top = [...count].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k]) => [(k >> 8) * 17, ((k >> 4) & 15) * 17, (k & 15) * 17]);
      if (top.length >= 3) cols = top;
    } catch { /* a tainted canvas (file://): keep the default colours */ }
  }
  PAL.set(key, cols);
  return cols;
}

/* ---- the baked pixel sprites ---- */
const BAKED = new Map();
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function bake(key, w, h, paint) {
  let c = BAKED.get(key);
  if (!c && typeof document !== 'undefined') { c = canvas(w, h); const x = c.getContext('2d'); paint((px, py, col) => { x.fillStyle = col; x.fillRect(px, py, 1, 1); }); BAKED.set(key, c); }
  return c;
}
/* A chunk n art pixels across (1 to 5), a rough lump: light top-left, shadow bottom-right, coloured outline round it. */
const LUMPS = { 1: ['#'], 2: ['##', '##'], 3: ['.##', '###', '##.'], 4: ['.##.', '####', '####', '.##.'], 5: ['.###.', '#####', '#####', '#####', '.##..'] };
function chunk(c, n, ci) {
  return bake('chunk' + ci + c + n, n + 2, n + 2, put => {
    const r = ramp(c), L = LUMPS[n], on = (x, y) => L[y] && L[y][x] === '#';
    for (let y = -1; y <= n; y++) for (let x = -1; x <= n; x++) {
      if (on(x, y)) put(x + 1, y + 1, n === 1 ? r.base : x + y <= 1 ? r.hi : x + y >= n + (n > 3 ? 1 : 0) ? r.lo : r.base);
      else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) put(x + 1, y + 1, r.line);
    }
  });
}
/* A four-pointed glint like fx_hit's: arm length a (1 to 4), white heart, the colour along the arms, outline tips. */
function glint(c, a) {
  const S = 2 * a + 3;
  return bake('glint' + c + a, S, S, put => {
    const r = ramp(c), m = a + 1;
    for (let i = -a; i <= a; i++) {
      const col = i === 0 ? '#ffffff' : Math.abs(i) === 1 ? r.hi : r.base;
      put(m + i, m, col); put(m, m + i, col);
    }
    put(m - a - 1, m, r.line); put(m + a + 1, m, r.line); put(m, m - a - 1, r.line); put(m, m + a + 1, r.line);
    if (a >= 3) { put(m - 1, m - 1, r.hi); put(m + 1, m - 1, r.hi); put(m - 1, m + 1, r.hi); put(m + 1, m + 1, r.hi); }
  });
}
/* A dust puff of radius n (1 to 4): a stepped disc in three tones of the dust colour, lit from above. */
function puff(c, n) {
  const S = 2 * n + 1;
  return bake('puff' + c + n, S, S, put => {
    const r = ramp(c);
    for (let y = -n; y <= n; y++) for (let x = -n; x <= n; x++) {
      const d = x * x + y * y; if (d > n * n + n * 0.6) continue;
      put(x + n, y + n, d > (n - 1) * (n - 1) + 0.5 ? (y > 0 ? r.lo : r.base) : (y < 0 && x < 1 ? r.hi : r.base));
    }
  });
}
/* A ring on the ground (an ellipse squashed like the board) of radius R art px: a light inner line inside a coloured one,
   with an outline outside, broken into dashes in its last pictures like fx_moonburst's ring. */
function ring(c, R, broken) {
  const W = 2 * R + 5, H = Math.round(R * TILT * 0.55) * 2 + 5;
  return bake('ring' + c + R + broken, W, H, put => {
    const r = ramp(c), cx = R + 2, cy = (H - 1) / 2, ry = (H - 5) / 2;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x - cx) / R, dy = (y - cy) / Math.max(1, ry), d = Math.sqrt(dx * dx + dy * dy) * R;   /* in art px from the centre */
      if (broken && (Math.floor((Math.atan2(dy, dx) + 4) * R / 5) % 2)) continue;
      if (d > R - 1 && d <= R) put(x, y, r.base);
      else if (d > R - 2 && d <= R - 1) put(x, y, r.hi);
      else if (d > R && d <= R + 1) put(x, y, r.line);
    }
  });
}
/* A copy of an enemy sheet in one colour, for the hit flash (warm white) and the spirit (pale gold). */
function tinted(name, col) {
  const key = 'tint' + name + col;
  if (BAKED.has(key)) return BAKED.get(key);
  const img = sprite(name);
  if (!img || typeof document === 'undefined') return null;
  const c = canvas(img.width, img.height), x = c.getContext('2d');
  x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  BAKED.set(key, c);
  return c;
}

/* ---- particles ---- */
const rnd = (a, b) => a + Math.random() * (b - a);
function add(p) {
  if (parts.length >= MAX) return null;
  const q = pool.pop() || {};
  q.ox = 0; q.oz = 0; q.od = 0; q.vx = 0; q.vz = 0; q.vd = 0; q.g = 0; q.t = 0; q.bounce = 0; q.drag = 0;
  Object.assign(q, p); parts.push(q);
  return q;
}
/* fewer when sped up or busy, so x3 and big waves stay readable */
const budget = (n, speed) => Math.max(1, Math.round(n * (speed > 1 ? 0.6 / Math.sqrt(speed) + 0.25 : 1) * (parts.length > MAX * 0.6 ? 0.4 : 1)));
const shakeBy = (amount, speed) => { st.shake = Math.min(1, st.shake + amount / Math.sqrt(Math.max(1, speed))); };
const GOLD = '#ffc94a', DUST = '#bfae8c';

/* ---- events ---- */
export function onHit(e) { const left = flashes.get(e); if (left === undefined || left < FLASH - AGAIN) flashes.set(e, FLASH); }   /* not every arrow of a volley: that would strobe */
/* An enemy dies: lift = the middle of its body, h = its height (world px), face = which way it faced */
export function onKill(e, lift, h, face, speed) {
  const big = e.def && (e.def.boss || h > 60), style = JUICE.death, cols = palette(e.type);
  if (style === 'spirit') {
    const A = ENEMY_ANIM[e.type], gold = A && tinted(A.name, '#ffe7a0');
    if (gold) add({ kind: 'ghost', wx: e.x, wy: e.y, ttl: 3 * STEP, img: gold, A, face, f: Math.floor(Math.max(0, e.d) / (40 * A.tiles * 0.9 / A.frames)) % A.frames });
    add({ kind: 'ring', wx: e.x, wy: e.y, ttl: 4 * STEP, r0: h * 0.25, r1: h * (big ? 0.8 : 0.55), c: GOLD });
    const n = budget(big ? 12 : 7, speed);
    for (let i = 0; i < n; i++) add({ kind: 'glint', wx: e.x, wy: e.y, ox: rnd(-h * 0.25, h * 0.25), oz: rnd(h * 0.15, h * 0.85), vx: rnd(-10, 10), vz: rnd(45, 95), drag: 1.5, ttl: rnd(6, 10) * STEP, a: i % 3 ? 1 : 2, c: GOLD });
    if (big) shakeBy(0.3, speed);
    return;
  }
  /* shatter (and impact): chunks in the enemy's colours fly out of its body, fall, bounce once and shrink away on the ground */
  const n = budget(big ? 20 : 10, speed);
  for (let i = 0; i < n; i++) {
    const a = rnd(-Math.PI, 0), sp = rnd(50, big ? 180 : 130);
    add({ kind: 'chunk', wx: e.x, wy: e.y, ox: rnd(-h * 0.15, h * 0.15), oz: lift + rnd(-h * 0.2, h * 0.2), vx: Math.cos(a) * sp, vz: -Math.sin(a) * sp * 1.1, vd: rnd(-30, 30),
      g: 520, bounce: 1, ttl: rnd(0.6, 0.9), n: big ? 4 + (i % 2) : 3 + (i % 3), c: cols[i % cols.length] });
  }
  const d = budget(big ? 5 : 3, speed);
  for (let i = 0; i < d; i++) add({ kind: 'puff', wx: e.x, wy: e.y, ox: rnd(-h * 0.25, h * 0.25), od: rnd(-5, 5), oz: 3, vx: rnd(-25, 25), vz: rnd(6, 16), drag: 3, ttl: 5 * STEP, n: big ? 4 : 3, c: DUST });
  if (style === 'impact') {
    add({ kind: 'glint', wx: e.x, wy: e.y, oz: lift, ttl: 3 * STEP, a: big ? 4 : 3, shrink: true, c: '#ffe08a' });
    shakeBy(big ? 0.45 : 0.12, speed);
  } else if (big) shakeBy(0.3, speed);
}
/* An ultimate: two rings in the hero's colour run out over the ground, glints spring up round it, a short shake. */
export function onUltimate(h, color, speed) {
  add({ kind: 'ring', wx: h.x, wy: h.y, ttl: 5 * STEP, r0: 14, r1: 80, c: color });
  add({ kind: 'ring', wx: h.x, wy: h.y, ttl: 4 * STEP, t: -STEP, r0: 8, r1: 48, c: '#fff4d0' });
  const n = budget(6, speed);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; add({ kind: 'glint', wx: h.x, wy: h.y, ox: Math.cos(a) * 22, od: Math.sin(a) * 14, oz: 6, vz: rnd(70, 110), drag: 2, ttl: 6 * STEP, a: 2, c: color }); }
  shakeBy(0.3, speed);
}
export function onExplode(x, y, speed) {
  shakeBy(0.22, speed);
  const n = budget(8, speed);
  for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), sp = rnd(60, 150); add({ kind: 'chunk', wx: x, wy: y, oz: 4, vx: Math.cos(a) * sp, vd: Math.sin(a) * sp * 0.6, vz: rnd(90, 200), g: 520, bounce: 1, ttl: rnd(0.45, 0.7), n: 2 + (i % 2), c: i % 2 ? '#6a5236' : '#9a8058' }); }
}
export function clear() { for (const p of parts) pool.push(p); parts.length = 0; st.shake = 0; }

/* ---- time ---- */
/* dt: game seconds this frame (already times the speed); real: seconds of real time (the shake fades in real time) */
export function tick(dt, real) {
  st.clock += real;
  let j = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i];
    p.t += dt;
    if (p.t >= p.ttl) { pool.push(p); continue; }
    if (p.t < 0) { parts[j++] = p; continue; }   /* waiting to start */
    if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vz *= k; p.vd *= k; }
    p.vz -= p.g * dt;
    p.ox += p.vx * dt; p.oz += p.vz * dt; p.od += p.vd * dt;
    if (p.g && p.oz < 0) {   /* hits the ground: one bounce, then it lies there */
      p.oz = 0;
      if (p.bounce > 0) { p.vz = -p.vz * 0.35; p.vx *= 0.5; p.vd *= 0.5; p.bounce--; } else { p.vz = 0; p.vx *= 0.6; p.vd *= 0.6; }
    }
    parts[j++] = p;
  }
  parts.length = j;
  st.shake = Math.max(0, st.shake - real * 2.2);
  const s = st.shake * st.shake * 7;   /* trauma squared: small shakes stay small */
  st.sx = s ? (Math.random() * 2 - 1) * s : 0; st.sy = s ? (Math.random() * 2 - 1) * s : 0;
}
/* How far the camera is pushed this frame (screen px), for game.js to add around the draw. */
export const shakeOffset = () => [st.sx, st.sy];

/* ---- drawing ---- */
/* The hit flash, in render.js's enemy drawing (upright, at the enemy): its sprite again in warm white for a moment. */
export function drawHitFlash(ctx, e, face, T, dt) {
  const left = flashes.get(e);
  if (left === undefined || left < FLASH - AGAIN) return;
  flashes.set(e, left - dt);
  if (left <= 0) return;
  const A = ENEMY_ANIM[e.type], img = A && tinted(A.name, '#fff6e0');
  if (!img) return;
  const k = (T * A.tiles) / A.height, stride = T * A.tiles * 0.9, f = Math.floor(Math.max(0, e.d) / (stride / A.frames)) % A.frames;
  ctx.save(); ctx.globalAlpha = 0.75;
  ctx.translate(e.x, e.y); ctx.scale(face > 0 ? -k : k, k * unsquash());
  ctx.drawImage(img, f * A.frame, 0, A.frame, A.frame, -A.foot[0], -A.foot[1], A.frame, A.frame);
  ctx.restore();
}

/* a baked sprite centred on picture point (px, py), u picture units per art pixel, snapped to that pixel grid */
function blit(ctx, img, px, py, u) {
  if (!img) return;
  const w = img.width * u, h = img.height * u;
  ctx.drawImage(img, Math.round((px - w / 2) / u) * u, Math.round((py - h / 2) / u) * u, w, h);
}
/* The particles, after the units. m = the picture's transform. */
export function drawJuice(ctx, m) {
  if (!parts.length) return;
  ctx.save(); ctx.setTransform(...m); ctx.imageSmoothingEnabled = false;
  for (const p of parts) {
    if (p.t < 0) continue;
    const [X, Y] = project(p.wx, p.wy), s = scaleAt(p.wy), u = ART * s;
    const step = Math.floor(p.t / STEP), steps = Math.max(1, Math.round(p.ttl / STEP)), left = steps - step;   /* pictures shown, pictures left */
    const px = X + p.ox * s, py = Y + (p.od * TILT - p.oz) * s;
    switch (p.kind) {
      case 'chunk': {   /* full size, then a pixel smaller each picture over its last three */
        const n = Math.min(p.n, Math.max(1, left - 1));
        blit(ctx, chunk(p.c, n, p.c.join ? 0 : 1), px, py, u);
        break;
      }
      case 'puff': {   /* grows a pixel, then shrinks away */
        const n = Math.max(1, Math.min(p.n, step < 2 ? p.n - 1 + step : left));
        blit(ctx, puff(p.c, n), px, py, u);
        break;
      }
      case 'glint': {   /* springs to full size, holds, shrinks over its last pictures (shrink: from the start) */
        const a = p.shrink ? Math.max(1, p.a - step) : Math.max(1, Math.min(p.a, step + 1, left));
        blit(ctx, glint(p.c, a), px, py, u);
        break;
      }
      case 'ring': {   /* runs out in steps, its last picture broken into dashes */
        const f = Math.min(1, (step + 1) / steps), e = 1 - Math.pow(1 - f, 2), R = Math.round((p.r0 + (p.r1 - p.r0) * e) / ART / 2) * 2;
        blit(ctx, ring(p.c, Math.max(4, R), left <= 1), X, Y, u);
        break;
      }
      case 'ghost': {   /* the enemy's last frame in pale gold, rising and thinning out in three pictures */
        const A = p.A, k = (40 * A.tiles) / A.height * s;
        ctx.globalAlpha = [0.85, 0.55, 0.25][Math.min(2, step)];
        ctx.save(); ctx.translate(X, Y - step * 4 * s); ctx.scale(p.face > 0 ? -k : k, k);
        ctx.drawImage(p.img, p.f * A.frame, 0, A.frame, A.frame, -A.foot[0], -A.foot[1], A.frame, A.frame);
        ctx.restore(); ctx.globalAlpha = 1;
        break;
      }
    }
  }
  ctx.restore();
}
export const _juice = () => ({ parts, st });
