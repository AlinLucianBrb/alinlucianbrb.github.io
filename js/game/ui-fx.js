/* Game feel on the screens outside the match (crafting, gems, talents, achievements, the result screen's chest...). The
   same pixel pieces as the match's effects (juice.js PIX: glints, puffs, sparks, coins, rings, columns of light, shards),
   drawn on one canvas over the whole window that runs only while something is on it. Positions are in window px (CSS);
   a piece is U px a pixel. Off with "Fewer effects" (prefs calm): every call then does nothing. */
import { PIX } from './juice.js';
import { playMenu, menuK } from './pixelfx.js';
import { calm } from '../core/prefs.js';

const STEP = 1 / 12, U = 3, FLY = 0.5;
const parts = [];
let cv = null, ctx = null, raf = 0, last = 0;
const now = () => (globalThis.performance ? performance.now() : Date.now()) / 1000;
const rnd = (a, b) => a + Math.random() * (b - a);

function layer() {
  if (cv || typeof document === 'undefined' || !document.createElement) return !!cv;
  cv = document.createElement('canvas'); cv.id = 'uiFx'; cv.setAttribute('aria-hidden', 'true');
  document.body.append(cv); ctx = cv.getContext && cv.getContext('2d');
  return !!ctx;
}
function add(p) {
  if (calm() || !layer()) return null;
  parts.push({ t: 0, vx: 0, vy: 0, g: 0, drag: 0, ...p });
  if (!raf && globalThis.requestAnimationFrame) { last = now(); raf = requestAnimationFrame(loop); }
  return p;
}
/* The middle of an element (or a point [x, y]), in window px. */
export function centre(at) {
  if (Array.isArray(at)) return at;
  const r = at && at.getBoundingClientRect ? at.getBoundingClientRect() : null;
  return r ? [r.left + r.width / 2, r.top + r.height / 2] : [(globalThis.innerWidth || 0) / 2, (globalThis.innerHeight || 0) / 2];
}
function loop() {
  const t = now(), dt = Math.min(0.05, t - last); last = t;
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1), W = Math.round((globalThis.innerWidth || 0) * dpr), H = Math.round((globalThis.innerHeight || 0) * dpr);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.imageSmoothingEnabled = false;
  let j = 0;
  for (const p of parts) {
    p.t += dt;
    if (p.t >= p.ttl) { if (p.done) p.done(); continue; }
    parts[j++] = p;
    if (p.t < 0) continue;
    if (p.drag) { const k = Math.exp(-p.drag * dt); p.vx *= k; p.vy *= k; }
    p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
    draw(p);
  }
  parts.length = j;
  raf = parts.length ? requestAnimationFrame(loop) : 0;
  if (!raf) ctx.clearRect(0, 0, globalThis.innerWidth || 0, globalThis.innerHeight || 0);
}
function blit(img, x, y, u = U) {
  if (!img) return;
  const w = img.width * u, h = img.height * u;
  ctx.drawImage(img, Math.round((x - w / 2) / u) * u, Math.round((y - h / 2) / u) * u, w, h);
}
function draw(p) {
  const step = Math.floor(p.t / STEP), steps = Math.max(1, Math.round(p.ttl / STEP)), left = steps - step, u = p.u || U;
  switch (p.kind) {
    case 'glint': blit(PIX.glint(p.c, Math.max(1, Math.min(p.a, step + 1, left))), p.x, p.y, u); break;
    case 'puff': blit(PIX.puff(p.c, Math.max(1, Math.min(p.n, step < 2 ? p.n - 1 + step : left))), p.x, p.y, u); break;
    case 'spark': if (step % 2 === 0 || left <= 1) blit(PIX.spark(p.c), p.x, p.y, u); break;
    case 'shard': blit(PIX.shard(p.c, Math.max(1, Math.min(p.n, left))), p.x, p.y, u); break;
    case 'flame': blit(PIX.flame(p.c, Math.max(1, Math.min(p.n, left))), p.x, p.y, u); break;
    case 'chunk': blit(PIX.chunk(p.c, Math.max(1, Math.min(p.n, left - 1)), 1), p.x, p.y, u); break;
    case 'ring': {   /* runs out in steps from r0 to r1 (window px), broken into dashes in its last picture */
      const f = Math.min(1, (step + 1) / steps), e = 1 - Math.pow(1 - f, 2), R = Math.max(4, Math.round((p.r0 + (p.r1 - p.r0) * e) / u / 2) * 2);
      blit(PIX.ring(p.c, R, left <= 1), p.x, p.y, u); break;
    }
    case 'pillar': {   /* a column of light standing on (x, y): grows to full width, then thins away */
      const w = Math.max(1, Math.min(p.w, (step + 1) * 2 - 1, left * 2 - 1)), img = PIX.pillar(p.c, w, Math.round(p.h / u));
      if (img) ctx.drawImage(img, Math.round(p.x - img.width * u / 2), Math.round(p.y - img.height * u), img.width * u, img.height * u);
      break;
    }
    case 'streak': {   /* a glint flying from where it started to a target, in an arc */
      const k = Math.min(1, p.t / p.ttl), e = k * k * (3 - 2 * k), [tx, ty] = centre(p.to);
      blit(PIX.glint(p.c, k > 0.85 ? 3 : 2), p.sx + (tx - p.sx) * e, p.sy + (ty - p.sy) * e - Math.sin(k * Math.PI) * p.arc, u);
      break;
    }
    case 'coin': {   /* flies from where it is to a target in an arc that speeds up */
      if (!p.to) { blit(PIX.coin(step % 3), p.x, p.y, u); break; }
      const k = Math.min(1, p.t / p.ttl), e = k * k, [tx, ty] = centre(p.to);
      blit(PIX.coin(Math.floor(p.t / 0.06) % 3), p.sx + (tx - p.sx) * e, p.sy + (ty - p.sy) * e - Math.sin(k * Math.PI) * 50, u);
      break;
    }
  }
}

/* ---- What the screens call ---- */
/* A burst of glints (and sparks) flying out of a point or an element. */
export function burst(at, c, { n = 12, speed = [90, 220], a = 2, sparks = 0, up = 0, spread = 0, pure = false } = {}) {   /* pure: every glint in c (no white ones) */
  const [x, y] = centre(at);
  for (let i = 0; i < n; i++) {
    const ang = rnd(0, Math.PI * 2), sp = rnd(speed[0], speed[1]);
    add({ kind: 'glint', x: x + Math.cos(ang) * spread, y: y + Math.sin(ang) * spread * 0.6, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - up, g: up ? 260 : 0, drag: 3, ttl: rnd(5, 9) * STEP, a: 1 + (i % a), c: pure || i % 3 ? c : '#ffffff' });
  }
  for (let i = 0; i < sparks; i++) { const ang = rnd(0, Math.PI * 2), sp = rnd(150, 320); add({ kind: 'spark', x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, drag: 5, ttl: rnd(3, 5) * STEP, c }); }
}
/* One of the screens' pixel effects (js/game/fx/screen.js) at a point or element, in colour c. o: from / to (points or
   elements), socks (a list of them), w / h / r (window px), n; turned into the effect's own pixels round the point. */
export function fx(key, at, c, o = {}) {
  const [x, y] = centre(at), k = menuK(key), rel = v => { const [a, b] = centre(v); return [Math.round((a - x) / k), Math.round((b - y) / k)]; }, opts = { color: c };
  for (const n of ['from', 'to']) if (o[n]) opts[n] = rel(o[n]);
  if (o.socks) opts.socks = o.socks.map(rel);
  for (const n of ['w', 'h', 'r']) if (o[n] !== undefined) opts[n] = Math.max(1, Math.round(o[n] / k));
  if (o.n !== undefined) opts.n = o.n;
  return playMenu(key, x, y, opts);
}
/* f after s seconds (an effect's key moment). */
export const after = (s, f) => setTimeout(f, s * 1000);
/* A ring running out over the ground from a point (window px radii). */
export function shockwave(at, c, r1 = 90, r0 = 10, ttl = 5 * STEP) { const [x, y] = centre(at); add({ kind: 'ring', x, y, r0, r1, c, ttl }); }
/* A column of light standing on a point, h px tall. */
export function light(at, c, h = 160, w = 7, ttl = 8 * STEP) { const [x, y] = centre(at); add({ kind: 'pillar', x, y, h, w, c, ttl }); }
/* Puffs of dust or smoke round a point. */
export function puffs(at, c, n = 6, r = 20) {
  const [x, y] = centre(at);
  for (let i = 0; i < n; i++) add({ kind: 'puff', x: x + rnd(-r, r), y: y + rnd(-r * 0.4, r * 0.4), vx: rnd(-30, 30), vy: rnd(-40, -10), drag: 2, ttl: rnd(5, 8) * STEP, n: 3, c });
}
/* Shards of something breaking, thrown out and falling. */
export function shards(at, c, n = 10) {
  const [x, y] = centre(at);
  for (let i = 0; i < n; i++) { const ang = rnd(Math.PI * 1.1, Math.PI * 1.9), sp = rnd(120, 260); add({ kind: 'shard', x, y, vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp, g: 700, ttl: rnd(7, 10) * STEP, n: 2, c }); }
}
/* n coins from a point (or element) to an element, one after another; arrive(i) is called as each one gets there. */
export function coinsTo(from, to, n = 8, arrive = null) {
  const [x, y] = centre(from);
  for (let i = 0; i < n; i++) add({ kind: 'coin', sx: x + rnd(-20, 20), sy: y + rnd(-10, 10), x, y, to, t: -i * 0.06, ttl: FLY, u: U + 1, done: arrive ? () => arrive(i) : null });
}
/* Coins thrown up out of a point that fall back down (gold paid out where there is no counter to fly to). */
export function fountain(at, n = 10) {
  const [x, y] = centre(at);
  for (let i = 0; i < n; i++) add({ kind: 'coin', x, y, vx: rnd(-110, 110), vy: rnd(-420, -260), g: 1300, t: -i * 0.03, ttl: rnd(0.55, 0.75), u: U + 1 });
}
/* n glints flying from one point (or element) to another, one after another; arrive() once the last one is there. */
export function streak(from, to, c, n = 5, arrive = null) {
  const [x, y] = centre(from), dest = centre(to);
  for (let i = 0; i < n; i++) add({ kind: 'streak', sx: x + rnd(-14, 14), sy: y + rnd(-14, 14), x, y, to: dest, c, arc: rnd(20, 60), t: -i * 0.05, ttl: 0.42, done: arrive && i === n - 1 ? arrive : null });
  if (calm() && arrive) arrive();
}
/* The first element matching a selector (null without a page), and f run on the next frame (once a screen has redrawn). */
export const q = s => (typeof document !== 'undefined' && document.querySelector ? document.querySelector(s) : null);
export const later = f => (globalThis.requestAnimationFrame ? requestAnimationFrame(() => f()) : f());
/* The box of an element as a point, taken now (the element may be redrawn before the effect plays). */
export const spot = elm => centre(elm);
/* Restarts a CSS animation class on an element (a bump, a flash). */
export function pulse(el, cls) { if (!el || !el.classList) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
export const _uiFx = () => parts;
