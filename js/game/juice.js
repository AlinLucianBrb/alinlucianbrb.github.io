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
import { WIND } from './fx/ult-wings.js';
import { get as sprite, ENEMY_ANIM, unsquash } from './sprites.js';
import { PX, snapK } from './pixels.js';
import { imageCells, playOn, USES as PFX, CAPS, drawScale } from './pixelfx.js';
import { STOMP } from './fx/boss-arrive.js';
import { TEAR } from './fx/split.js';
import { POP } from './fx/summon.js';
import { slamBox, SLAM_TIME } from './fx/slam.js';
import { BURST } from './fx/pinata.js';
const HERO_FEET = 12;   /* a hero's feet below its tile's middle (game.js: T * 0.3) */
import { TYPE_HIT, SPIRIT, AIL_LOOK, FROZEN, STUN_STARS, MOMENT, TRAIL, BLOCKED, REWARD, BOSS_LOOK } from './juice-looks.js';
import { isShielded } from '../engine/enemy-abilities.js';

/* Which death burst is used: 'shatter' (shaded chunks of the enemy that fall and bounce), 'spirit' (a golden silhouette
   that breaks up into rising glints, Alin's pick, Dec 6) or 'impact' (shatter with a big glint and a little shake). */
export const JUICE = { death: 'spirit' };

const ART = PX, STEP = 1 / 12, COIN_FLY = 0.45;   /* world px per art pixel (like the fx sprites); the effects change pictures every STEP s */
const MAX = 700, parts = [], pool = [];
const st = { shake: 0, sx: 0, sy: 0, clock: 0, coinsIn: 0, hurt: 0, gold: null };
const flashes = new WeakMap();   /* enemy -> seconds of flash left; it can flash again AGAIN s after the last one began */
const FLASH = 0.06, AGAIN = 0.3;
const lastType = new WeakMap();   /* enemy -> the damage type of the last hit on it (its death takes that colour) */
const seen = new WeakSet();       /* bosses whose arrival was shown */
const shielded = new WeakMap();   /* summoner -> whether its minions guarded it last frame (the shield breaking shows) */
const standing = new WeakMap();   /* hero -> the tile it stood on last frame (placing and moving show a landing) */
const stunnedHeroes = [];         /* heroes stunned this frame: stars go round their heads */
const HERO_TOP = 66;              /* how high above its tile a hero's head is, world px */
const trailT = new WeakMap();     /* projectile -> game seconds since its last trail piece */
const TRAIL_EVERY = 1 / 45; let trailN = 0;   /* a fusion bolt's next trail colour */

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
/* Any small piece drawn as rows ('#' = filled), shaded by tone(x, y, w, h) ('hi', 'base' or 'lo'), with the coloured
   outline round it. */
function shape(key, rows, c, tone) {
  const w = rows[0].length, h = rows.length;
  return bake(key + c, w + 2, h + 2, put => {
    const r = ramp(c), on = (x, y) => rows[y] && rows[y][x] === '#';
    for (let y = -1; y <= h; y++) for (let x = -1; x <= w; x++) {
      if (on(x, y)) put(x + 1, y + 1, r[tone(x, y, w, h)]);
      else if (on(x - 1, y) || on(x + 1, y) || on(x, y - 1) || on(x, y + 1)) put(x + 1, y + 1, r.line);
    }
  });
}
/* A flame (n 1 to 3): a light heart low in the middle, the colour round it. */
const FLAMES = { 1: ['#', '#'], 2: ['.#.', '###', '.#.'], 3: ['..#..', '.###.', '#####', '.###.'] };
const flame = (c, n) => shape('flame' + n, FLAMES[n], c, (x, y, w, h) => (Math.abs(x - (w - 1) / 2) < 1 && y >= h / 2 - 0.5) ? 'hi' : 'base');
/* An ice shard (n 1 or 2): a sliver lit from the top left. */
const SHARDS = { 1: ['#', '#'], 2: ['.#.', '###', '.#.', '.#.'] };
const shard = (c, n) => shape('shard' + n, SHARDS[n], c, (x, y) => x + y <= 1 ? 'hi' : y >= 2 ? 'lo' : 'base');
/* A bubble (n 1 or 2): a hollow ring with a shine. */
const BUBBLES = { 1: ['.#.', '#.#', '.#.'], 2: ['.###.', '#...#', '#...#', '#...#', '.###.'] };
const bubble = (c, n) => shape('bubble' + n, BUBBLES[n], c, (x, y) => x + y <= 1 ? 'hi' : 'base');
/* A spark: a little zigzag. */
const spark = c => shape('spark', ['#...', '.##.', '..#.', '...#'], c, () => 'hi');
/* A drop: two pixels, lit on top. */
const drop = c => shape('drop', ['#', '#'], c, (x, y) => y ? 'base' : 'hi');
/* A coin seen turning (frame 0 face on, 1 half, 2 edge). */
const COINS = [['.###.', '#####', '#####', '#####', '.###.'], ['.#.', '###', '###', '###', '.#.'], ['#', '#', '#', '#', '#']];
const coin = f => shape('coin' + f, COINS[f], '#ffc94a', (x, y, w) => w === 1 ? 'hi' : x + y <= 1 ? 'hi' : x + y >= w + 2 ? 'lo' : 'base');
/* the coin squashed (popping out, and crouching before it flies) and stretched (shooting up) */
const COIN_POP = {
  get 0() { return shape('coinsq', ['.#####.', '#######', '.#####.'], '#ffc94a', (x, y) => (y === 0 ? 'hi' : y === 2 ? 'lo' : 'base')); },
  get 1() { return shape('coinst', ['.#.', '###', '###', '###', '###', '###', '.#.'], '#ffc94a', (x, y) => (x === 0 ? 'hi' : x === 2 ? 'lo' : 'base')); }
};
/* A column of light w art px wide and h tall, brightest in the middle, fading into dashes at the top. */
function pillar(c, w, h) {
  return bake('pillar' + c + w + 'x' + h, w + 2, h, put => {
    const r = ramp(c), m = (w - 1) / 2;
    for (let y = 0; y < h; y++) for (let x = -1; x <= w; x++) {
      if (y < h * 0.3 && (y + x) % 2) continue;   /* the top breaks up */
      const d = Math.abs(x - m);
      put(x + 1, y, x < 0 || x >= w ? r.line : d < 0.6 ? '#ffffff' : d < 1.6 ? r.hi : r.base);
    }
  });
}
/* A finishing slash: a blade-shaped streak from top right to bottom left, len art px long, white along its edge. */
function slash(c, len) {
  return bake('slash' + c + len, len + 6, len + 6, put => {
    const r = ramp(c), band = ['#ffffff', r.hi, r.base, r.lo];   /* across the blade: a white edge, then the colour darkening */
    for (let i = 0; i < len; i++) {
      const x = len + 2 - i, y = i + 2, w = i < 2 || i > len - 3 ? 2 : 4;   /* thin at both ends */
      for (let k = 0; k < w; k++) put(x + k, y, band[k]);   /* a solid band, white on the cutting side */
      put(x - 1, y, r.line); put(x + w, y, r.line);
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
export function tinted(name, col) {
  const key = 'tint' + name + col;
  if (BAKED.has(key)) return BAKED.get(key);
  const img = sprite(name);
  if (!img || typeof document === 'undefined') return null;
  const c = canvas(img.width, img.height), x = c.getContext('2d');
  x.drawImage(img, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = col; x.fillRect(0, 0, c.width, c.height);
  BAKED.set(key, c);
  return c;
}
/* A sheet's shape in one colour moved by every [dx, dy] of offs and merged: a ring round each figure, baked once, so a rim
   costs one draw a frame (render.js Frenzy's rim; Dec 14: it was 24 draws a frame). */
export function ringed(name, col, offs) {
  const key = 'ring' + name + col + offs.join(';');
  if (BAKED.has(key)) return BAKED.get(key);
  const src = tinted(name, col);
  if (!src) return null;
  const c = canvas(src.width, src.height), x = c.getContext('2d');
  for (const [dx, dy] of offs) x.drawImage(src, dx, dy);
  BAKED.set(key, c);
  return c;
}

/* ---- particles ---- */
const rnd = (a, b) => a + Math.random() * (b - a);
function add(p) {
  if (CAPS.on && parts.length >= MAX) return null;
  const q = pool.pop() || {};
  for (const k in q) q[k] = undefined;   /* nothing left over from its last life: a reused coin kept its flight (fly) and its glint
     flew as a coin again, which made another glint, and so on: the lab froze when its dummies could die (Dec 13) */
  q.ox = 0; q.oz = 0; q.od = 0; q.vx = 0; q.vz = 0; q.vd = 0; q.g = 0; q.t = 0; q.bounce = 0; q.drag = 0;
  Object.assign(q, p); parts.push(q);
  return q;
}
const room = k => !CAPS.on || parts.length < MAX * k;   /* busy (with the caps on): fewer particles */
/* fewer when sped up or busy, so x3 and big waves stay readable */
const budget = (n, speed) => !CAPS.on ? n : Math.max(1, Math.round(n * (speed > 1 ? 0.6 / Math.sqrt(speed) + 0.25 : 1) * (parts.length > MAX * 0.6 ? 0.4 : 1)));
const shakeBy = (amount, speed) => { st.shake = Math.min(1, st.shake + amount / Math.sqrt(Math.max(1, speed))); };
const GOLD = '#ffc94a', DUST = '#bfae8c';

/* ---- events ---- */
/* A hit lands (not damage over time): the enemy flashes, and a little spray of the hit's damage type flies off it; both at
   most every AGAIN seconds an enemy, so a volley does not strobe. body() gives { lift, h } only when it is needed. */
/* from: where the blow came from (the hero's x, y), or none: the spray flies away from it and the enemy is pushed back a
   few px for a moment (drawn only: the enemy does not really move). */
/* spray(kind, colour, n, dir): plays the spray as a pixelfx effect (game.js, js/game/fx/hit.js); without it, or when it
   could not play, the old pieces. */
export function onHit(e, type, body, speed = 1, blocked = false, from = null, spray = null) {
  if (type) lastType.set(e, type);
  const left = flashes.get(e);
  if (CAPS.on && left !== undefined && left >= FLASH - AGAIN) return;   /* caps off: every hit flashes and sprays */
  flashes.set(e, FLASH);
  let dir = null;
  if (from) { const dx = e.x - from[0], dy = e.y - from[1], l = Math.hypot(dx, dy); if (l > 1) { dir = [dx / l, dy / l]; pushes.set(e, { ux: dir[0], uy: dir[1], t: PUSH, big: !!(e.def && e.def.boss) }); } }
  if (blocked && spray && spray('clink', BLOCKED.c, 2, dir)) return;
  if (blocked && body && room(0.6)) {   /* armour or a resistance stopped most of it: a dull grey clink, no spray */
    const b = body();
    add({ kind: 'glint', wx: e.x, wy: e.y, oz: b.lift + b.h * 0.15, ox: rnd(-6, 6), ttl: 2 * STEP, a: 2, shrink: true, c: BLOCKED.c });
    for (let i = 0; i < 2; i++) add({ kind: 'spark', wx: e.x, wy: e.y, oz: b.lift + b.h * 0.15, vx: rnd(-70, 70), vz: rnd(10, 60), drag: 6, ttl: 2 * STEP, c: BLOCKED.c });
    return;
  }
  const look = TYPE_HIT[type];
  if (look && spray && spray(look.kind, look.c, budget(look.count, speed), dir)) return;
  if (look && body && room(0.6)) { const b = body(); burst(look, e.x, e.y, b.lift, b.h, budget(look.count, speed), dir); }
}
/* The push of a hit (onHit): how far the enemy is drawn from its place now, [x, depth] in world px; null if not pushed. Out
   fast, back slower, over PUSH game seconds; a boss half as far. */
const PUSH = 0.14, pushes = new Map();
/* The squash of a hit (Disney's rules): while the enemy flashes white it is drawn a little shorter (render.js scales it
   down from its feet, so whole rows drop out and its pixels stay one size). 1: not squashed. */
export const squashOf = e => { const q = squeezes.get(e); return q ? keyAt(q.t, q.ks) : flashes.get(e) > 0 ? 0.88 : 1; };
/* A drawn squeeze of an enemy over game time: keys [[t, height share], ...] (0: not drawn at all, up to 1). A summoned
   minion kept unseen and then popping up, a boss landing squashed after a blink or a split, a thief gulping. */
const squeezes = new Map();
const keyAt = (t, ks) => { if (t <= ks[0][0]) return ks[0][1]; for (let i = 1; i < ks.length; i++) if (t <= ks[i][0]) { const [t0, v0] = ks[i - 1], [t1, v1] = ks[i]; return v0 + (v1 - v0) * (t - t0) / (t1 - t0 || 1); } return ks[ks.length - 1][1]; };
export function squeeze(e, ks) { if (e) squeezes.set(e, { t: 0, ks, end: ks[ks.length - 1][0] }); }
/* What a hero does for a moment, drawn only: fn(game seconds) gives { sx, sy, fill, rim, wait }, for end s. sx, sy: stretched from the
   feet; fill { level 0..1.1, k, white, t }: light standing in the figure up to that height (render.js fillGlass);
   rim 1..0: a line of light round him;
   wait: its buff's sparks hold off until it has happened (buffMarks). */
const acts = new Map();
export function act(h, fn, end) { acts.set(h, { t: 0, fn, end }); }
export const actOf = h => { const q = acts.get(h); return q ? q.fn(q.t) : null; };
/* A shudder (a boss about to split): drawn a pixel this way and that, s game seconds. */
const shudders = new Map();
export function shudder(e, s) { shudders.set(e, s); }
/* Lifted off the ground (Purge's light): drawn world px up over game time, keys [[t, up], ...] (its shadow stays), and what
   else happens to it on the way: cues [[t, fn], ...]. */
const lifts = new Map();
export function raise(e, ks, cues = []) { lifts.set(e, { t: 0, ks, cues: [...cues], end: ks[ks.length - 1][0] }); }
export const raiseOf = e => { const q = lifts.get(e); return q ? keyAt(q.t, q.ks) : 0; };
/* White for a moment, with no hit */
export const flash = e => { flashes.set(e, FLASH); };
/* A hit-stop (a critical hit's anticipation): the enemy drawn still where it was for s real seconds. holdOf: { x, y, d }
   to draw it at, or null. */
const holds = new Map();
export function hold(e, s) { if (!holds.has(e)) holds.set(e, { x: e.x, y: e.y, d: e.d, t: s }); }
export const holdOf = e => holds.get(e) || slideOf(e);
/* Shoved back for real (the Crusader's great spear): the rules move it at once; it is drawn sliding there from (x, y), dur
   game seconds: at full speed into a wall, or slowing to a stop. */
const slides = new Map();
export function slide(e, x, y, d, dur, wall, wait = 0) { slides.set(e, { x, y, d, t: -wait, dur, wall }); }   /* wait: game seconds before it goes (Tectonic shift's wave has to reach it) */
export function slideOf(e) {
  const s = slides.get(e); if (!s) return null;
  const u = Math.max(0, Math.min(1, s.t / s.dur)), k = s.wall ? u : 1 - (1 - u) ** 3;
  return { x: s.x + (e.x - s.x) * k, y: s.y + (e.y - s.y) * k, d: s.d + (e.d - s.d) * k };
}
/* Thrown back from (x, y) by something heavy landing (Moonfall, the Infernal's meteor): drawn m times as far as a hit's push
   (drawn only, like every push). */
export function shove(e, x, y, m = 3) {
  const dx = e.x - x, dy = e.y - y, l = Math.hypot(dx, dy) || 1;
  pushes.set(e, { ux: l > 1 ? dx / l : 0, uy: l > 1 ? dy / l : -1, t: PUSH * 2, dur: PUSH * 2, big: !!(e.def && e.def.boss), m });   /* out fast, back slow: twice as long */
}
/* Where the last blow on an enemy came from: its direction [x, depth] (unit), or null. */
export const blowOf = e => { const p = pushes.get(e); return p ? [p.ux, p.uy] : null; };
/* An enemy's picture this moment, for its spirit (js/game/fx/spirit.js): its frame's pixels, where its feet are, how many
   board px a pixel of it is, which way it faces, the blow's colour and a frame that fits it. null without its art. */
const frames = new Map();
export function spiritOf(e, face) {
  const A = ENEMY_ANIM[e.type], img = A && sprite(A.name), all = img && imageCells(img);
  if (!all) return null;
  const f = Math.floor(Math.max(0, e.d) / (40 * A.tiles * 0.9 / A.frames)) % A.frames, key = A.name + ':' + f;
  let body = frames.get(key);
  if (!body) {
    const c = new Uint32Array(A.frame * A.frame);
    for (let y = 0; y < A.frame; y++) for (let x = 0; x < A.frame; x++) c[y * A.frame + x] = all.c[y * all.w + f * A.frame + x] || 0;
    body = { w: A.frame, h: A.frame, c }; frames.set(key, body);
  }
  const K = Math.max(1, Math.round(snapK((40 * A.tiles) / A.height) / PX)), w = A.frame * K + 16, h = A.frame * K + 64;
  const type = lastType.get(e), tint = SPIRIT[type] || SPIRIT.physical;
  return { body, foot: A.foot, K, flip: face > 0, color: tint.ring, big: !!(e.def && e.def.boss), box: [w, h, w / 2, h - 8] };
}
export function pushOf(e) {
  const sh = shudders.get(e), p = pushes.get(e);
  if (sh) { const j = Math.floor(st.clock * 30) % 2 ? 1 : -1; return [j + (p ? p.ux : 0), 0]; }
  if (!p) return null;
  const k = 1 - p.t / (p.dur || PUSH), a = (k < 0.3 ? k / 0.3 : 1 - (k - 0.3) / 0.7) * (p.big ? 1.5 : 3) * (p.m || 1);
  return [p.ux * a, p.uy * a];
}
const pick = r => r ? rnd(r[0], r[1]) : 0;
/* n pieces of a recipe (juice-looks.js) from an enemy's body: lift its middle, h its height */
/* dir: the hit's direction ([x, depth], unit): the pieces fly along it, as fast as the recipe's fastest sideways speed, a
   little spread; without it, to either side as the recipe says. */
function burst(look, x, y, lift, h, n, dir = null) {
  for (let i = 0; i < n; i++) {
    let vx = pick(look.vx), vd = 0;
    if (dir) { const sp = Math.max(30, look.vx ? look.vx[1] : 30) * rnd(0.6, 1), side = rnd(-0.35, 0.35); vx = (dir[0] - dir[1] * side) * sp; vd = (dir[1] + dir[0] * side) * sp; }
    add({ kind: look.kind, wx: x, wy: y, ox: rnd(-h * 0.2, h * 0.2), oz: lift + rnd(-h * 0.25, h * 0.25), vx, vd, vz: pick(look.vz),
      g: look.g || 0, drag: look.drag || 0, ttl: Math.round(pick(look.life)) * STEP, n: look.n || 1, a: look.a || 1, c: look.c });
  }
}
/* An enemy dies: lift = the middle of its body, h = its height (world px), face = which way it faced */
/* drawn: its spirit already plays as a pixelfx effect (game.js): only a big one's shake here. */
export function onKill(e, lift, h, face, speed, drawn = false) {
  const big = e.def && (e.def.boss || h > 60), style = JUICE.death;
  if (drawn) { if (big) shakeBy(0.4, speed); return; }
  const cols = palette(e.type);
  if (style === 'spirit') {
    /* in the colour of the blow that killed it (gold for physical), with that type's spray */
    const type = lastType.get(e), tint = SPIRIT[type] || SPIRIT.physical, A = ENEMY_ANIM[e.type], body = A && tinted(A.name, tint.body);
    if (body) add({ kind: 'ghost', wx: e.x, wy: e.y, ttl: 3 * STEP, img: body, A, face, f: Math.floor(Math.max(0, e.d) / (40 * A.tiles * 0.9 / A.frames)) % A.frames });
    add({ kind: 'ring', wx: e.x, wy: e.y, ttl: 4 * STEP, r0: h * 0.25, r1: h * (big ? 0.8 : 0.55), c: tint.ring });
    const n = budget(big ? 12 : 7, speed);
    for (let i = 0; i < n; i++) add({ kind: 'glint', wx: e.x, wy: e.y, ox: rnd(-h * 0.25, h * 0.25), oz: rnd(h * 0.15, h * 0.85), vx: rnd(-10, 10), vz: rnd(45, 95), drag: 1.5, ttl: rnd(6, 10) * STEP, a: i % 3 ? 1 : 2, c: i % 2 ? tint.ring : GOLD });
    if (TYPE_HIT[type] && type !== 'physical') burst(TYPE_HIT[type], e.x, e.y, lift, h, budget(TYPE_HIT[type].count * 2, speed));
    if (big) { shakeBy(0.4, speed); add({ kind: 'ring', wx: e.x, wy: e.y, ttl: 5 * STEP, t: -STEP, r0: h * 0.4, r1: h * 1.3, c: GOLD }); }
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
/* An ultimate: the picture is the wings of light (js/game/fx/ult-wings.js, played by game.js); here the shake when they
   open, ULT_WIND after it starts. drawn false (the effect could not play): glints thrown up on arcs instead. No rings
   on the ground (Dec 11). */
export const ULT_WIND = WIND;
export function onUltimate(h, color, speed, drawn = false) {
  shake(0.3, speed, ULT_WIND / Math.max(1, speed));
  if (drawn) return;
  const n = budget(6, speed);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; add({ kind: 'glint', wx: h.x, wy: h.y, t: -ULT_WIND, ox: Math.cos(a) * 22, od: Math.sin(a) * 14, oz: 6, vz: rnd(90, 130), vx: Math.cos(a) * 30, vd: Math.sin(a) * 18, g: 260, drag: 1, ttl: 8 * STEP, a: 2, c: color }); }
}
/* The Mage's Fusion orb bursting: rings in fire, cold and lightning colours, one after another, and the explosion's chunks. */
export function onOrb(x, y, r, speed) {
  if (playOn('orb', x, y, 0, null, { r: Math.round(r / ART) })) { shake(0.22, speed, 0.08 / Math.max(1, speed)); return; }   /* fx/abilities.js */
  onExplode(x, y, speed);
}
export function onExplode(x, y, speed) {
  shakeBy(0.22, speed);
  const n = budget(8, speed);
  for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), sp = rnd(60, 150); add({ kind: 'chunk', wx: x, wy: y, oz: 4, vx: Math.cos(a) * sp, vd: Math.sin(a) * sp * 0.6, vz: rnd(90, 200), g: 520, bounce: 1, ttl: rnd(0.45, 0.7), n: 2 + (i % 2), c: i % 2 ? '#6a5236' : '#9a8058' }); }
}
/* A hero levels up: a thin column of gold light on it, a ring and glints rising. */
export function onLevelUp(h, speed) {
  add({ kind: 'pillar', wx: h.x, wy: h.y, ttl: 5 * STEP, w: 5, hgt: 70, c: GOLD });
  add({ kind: 'ring', wx: h.x, wy: h.y, ttl: 4 * STEP, r0: 10, r1: 40, c: GOLD });
  const n = budget(6, speed);
  for (let i = 0; i < n; i++) add({ kind: 'glint', wx: h.x, wy: h.y, ox: rnd(-14, 14), oz: rnd(0, 30), vz: rnd(50, 90), drag: 1.5, ttl: rnd(6, 9) * STEP, a: 1 + (i % 2), c: GOLD });
}
/* A hero evolves: a wide column in the new form's colour, two rings, a fountain of glints and a short shake. */
export function onEvolve(h, color, speed) {
  add({ kind: 'pillar', wx: h.x, wy: h.y, ttl: 7 * STEP, w: 9, hgt: 110, c: color });
  add({ kind: 'ring', wx: h.x, wy: h.y, ttl: 5 * STEP, r0: 12, r1: 90, c: color });
  add({ kind: 'ring', wx: h.x, wy: h.y, ttl: 5 * STEP, t: -2 * STEP, r0: 8, r1: 60, c: GOLD });
  const n = budget(14, speed);
  for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), sp = rnd(30, 80); add({ kind: 'glint', wx: h.x, wy: h.y, oz: rnd(20, 60), vx: Math.cos(a) * sp, vd: Math.sin(a) * sp * 0.6, vz: rnd(60, 140), g: 160, ttl: rnd(7, 11) * STEP, a: 1 + (i % 3), c: i % 2 ? color : GOLD }); }
  shakeBy(0.35, speed);
}
/* A boss walks in: the ground cracks in a dark red ring, dust thrown up, the screen shakes. */
function onBossArrive(e, h, speed) {   /* js/game/fx/boss-arrive.js: the ground darkens, the shake builds, a stomp */
  const k = 1 / Math.max(1, speed);
  if (playOn('bossArrive', e.x, e.y)) { shake(0.08, speed, STOMP * 0.35 * k); shake(0.12, speed, STOMP * 0.7 * k); shake(0.6, speed, STOMP * k); return; }
  shakeBy(0.55, speed);
}
/* A kill pays: a coin pops off the enemy, then flies to the gold counter (drawJuice moves it there). Every paying kill
   gets one, at every speed (Dec 9: skipping some at x2/x3 read as gold missing). */
export function onCoin(e, lift) {
  add({ kind: 'coin', wx: e.x, wy: e.y, oz: lift, vx: rnd(-25, 25), vz: rnd(90, 130), g: 420, ttl: 99 });
}
/* An enemy got through: the screen's edge flashes red for a moment (game.js shakes the lives). */
export function onEscape() { st.hurt = HURT.length * STEP; }
/* a life lost: the edge pulses red twice, the second weaker (follow-through), a strength per picture */
const HURT = [1, 0.7, 0.3, 0.6, 0.35, 0.12];
/* Where the gold counter is, in canvas px (game.js, each frame while coins fly). */
export function setGoldAt(x, y) { st.gold = [x, y]; }
/* Where an enemy's body is on the screen, in canvas px (game.js): a stolen coin flies there. aim(e, lift) -> [x, y]. */
let aim = null;
export function setAim(f) { aim = f; }
export const coinsFlying = () => parts.some(p => p.kind === 'coin' && (!p.stolen || p.steal));
/* How many coins arrived since the last call (game.js bumps the gold counter). */
export function takeCoins() { const n = st.coinsIn; st.coinsIn = 0; return n; }

/* Every frame, over the living enemies: the pieces their ailments give off, and a boss's arrival. body(e) = { lift, h }. */
export function watch(enemies, dt, speed, body) {
  const free = room(0.5), slow = 1 / Math.sqrt(Math.max(1, speed));
  for (const e of enemies) {
    if (e.dead) continue;
    if (e.def && e.def.boss && !seen.has(e)) { seen.add(e); onBossArrive(e, body(e).h, speed); }
    if (e.brood) { const now = isShielded(e); if (shielded.get(e) && !now) { const b = body(e); onShieldBreak(e, b.lift, b.h, speed); } shielded.set(e, now); }
    if (!known.has(e)) { known.add(e); if (cursedNow) cursed.add(e); }
    if (free && cursed.has(e) && Math.random() < 1.5 * dt * slow) { const b = body(e); add({ kind: 'puff', wx: e.x, wy: e.y, ox: rnd(-b.h * 0.25, b.h * 0.25), oz: b.lift + rnd(-b.h * 0.2, b.h * 0.3), vz: rnd(15, 30), drag: 1, ttl: rnd(5, 7) * STEP, n: 2, c: REWARD.curse, sway: 3, ph: rnd(0, 6) }); }
    const jump = blinks.get(e);
    if (jump && Math.hypot(e.x - jump[0], e.y - jump[1]) > 8) { blinks.delete(e); onBlinkLand(e, speed, jump); }   /* landed after a blink */
    const ab = e.def && e.def.ability && e.def.ability.id;
    if (free && ab === 'enrage') { const rage = 1 - Math.max(0, e.hp) / e.max; if (rage > 0.15 && Math.random() < 6 * rage * dt * slow) { const b = body(e); add({ kind: 'puff', wx: e.x, wy: e.y, ox: rnd(-b.h * 0.25, b.h * 0.25), oz: b.lift + rnd(0, b.h * 0.4), vz: rnd(25, 45), drag: 1, ttl: rnd(4, 6) * STEP, n: 2, c: BOSS_LOOK.enrage , sway: 3, ph: rnd(0, 6) }); } }
    if (free && ab === 'regen' && e.hp < e.max && Math.random() < 2.5 * dt * slow) { const b = body(e); add({ kind: 'glint', wx: e.x, wy: e.y, ox: rnd(-b.h * 0.3, b.h * 0.3), oz: b.lift + rnd(-b.h * 0.2, b.h * 0.3), vz: rnd(20, 35), drag: 1, ttl: rnd(5, 7) * STEP, a: 2, c: BOSS_LOOK.heal, sway: 3, ph: rnd(0, 6) }); }
    if (frozen.has(e) && !(e.fx && e.fx.freeze)) { frozen.delete(e); playOn('thaw', e.x, e.y, 0, e, { mode: 'thaw', h: Math.round(body(e).h / ART) }); }   /* the ice falls away */
    if (!e.fx) continue;
    if (e.fx.freeze) frozen.add(e);
    let b = null;
    for (const id in e.fx) {
      if (PFX[id] && PFX[id].effect.startsWith('game/')) { if (PFX[id].once) continue; b = b || body(e); playOn(id, e.x, e.y, 0, e, { h: Math.round(b.h / ART) }); continue; }   /* fx/ailments.js, again while it lasts (its use's every) */
      if (!room) continue;
      const look = AIL_LOOK[id];
      if (!look || Math.random() >= look.rate * dt * slow) continue;
      b = b || body(e);
      burst(look, e.x, e.y, b.lift, b.h, 1);
    }
  }
}
/* ---- A cursed wave (the gamble): its enemies wear a violet glow and give off violet wisps ---- */
let cursedNow = false;
const known = new WeakSet(), cursed = new WeakSet(), frozen = new WeakSet();
/* game.js, every frame: is the wave going on a cursed one? Enemies first seen while it is are its enemies. */
export function setCursed(on) { cursedNow = !!on; }
/* ---- Summoned bosses' abilities ---- */
const blinks = new WeakMap();   /* an enemy that blinked: where it left from, until it is seen somewhere else */
/* It splits in two: a violet ring, shards thrown out and a puff on each half; a small shake. */
export function onSplit(e, twin, lift, speed, h = 60) {   /* js/game/fx/split.js: it shudders, tears along a crack; both halves land squashed */
  const to = twin && twin.x !== undefined ? [Math.round((twin.x - e.x) / ART), Math.round((twin.y - e.y) / ART)] : [-24, 8];
  if (!playOn('split', e.x, e.y, 0, null, { color: BOSS_LOOK.split, to, h: Math.round(h / ART) })) return;
  shudder(e, TEAR);
  for (const o of [e, twin]) squeeze(o, [[0, 1], [TEAR, 1], [TEAR + 0.01, 0.7], [TEAR + 0.12, 1]]);
  shake(0.2, speed, TEAR / Math.max(1, speed));
}
/* It starts resisting a damage type: a ring and glints in that type's colour (drawEnemyFx then keeps a ring at its feet). */
export function onWard(e, type, lift, speed, h = 60) {   /* js/game/fx/ward.js: specks sucked in; then the outline (drawWard) */
  playOn('ward', e.x, e.y, 0, null, { color: TRAIL[type] || TRAIL.physical, h: Math.round(h / ART) });
  wardFrom.set(e, st.clock + 0.34);
}
/* It steals gold: coins drop into it out of the air, a gold glint. (game.js flashes the gold counter red.) */
export function onSteal(e, lift, speed) {   /* coins pulled out of the gold counter on an arc into the thief; it gulps each one */
  const n = budget(6, speed);
  for (let i = 0; i < n; i++) onScreen({ kind: 'coin', fly: -i * 0.07, steal: true, stolen: true, who: e, lift, sx: 0, sy: 0, u: 3, ttl: 99 });
}
/* It jumps forward: a puff and a ring where it left, more where it lands (watch sees it land). */
export function onBlink(e, x, y, speed, h = 60) {   /* js/game/fx/blink.js: it crouches, pulled in where it leaves */
  playOn('blink', x, y, 0, null, { mode: 'out', color: BOSS_LOOK.blink, h: Math.round(h / ART) });
  squeeze(e, [[0, 1], [0.06, 0.7], [0.3, 0.7]]);
  blinks.set(e, [x, y, h]);
}
function onBlinkLand(e, speed, from) {   /* the streak from where it left; it lands squashed in a flat puff */
  const [x, y, h] = from;
  playOn('blink', e.x, e.y, 0, null, { mode: 'in', color: BOSS_LOOK.blink, h: Math.round(h / ART), from: [Math.round((x - e.x) / ART), Math.round((y - e.y) / ART)] });
  squeeze(e, [[0, 0], [0.14, 0], [0.15, 0.65], [0.3, 1]]);
}
/* A relic taken: a ring and glints on each of the player's heroes, in the relic's rarity colour. */
export function onRelic(heroes, c, speed) {
  for (const h of heroes) {
    add({ kind: 'ring', wx: h.x, wy: h.y, ttl: 4 * STEP, r0: 8, r1: 36, c });
    for (let i = 0; i < budget(4, speed); i++) add({ kind: 'glint', wx: h.x, wy: h.y, ox: rnd(-12, 12), oz: rnd(20, 50), vz: rnd(40, 80), drag: 2, ttl: rnd(5, 7) * STEP, a: 1 + (i % 2), c });
  }
}
/* A finishing blow: a red slash across the body and a glint where it ends. */
export function onExecute(e, lift, h, speed) {
  if (playOn('execute', e.x, e.y, 0, null, { h: Math.round(h / ART) })) { hold(e, 0.06); shake(0.1, speed, 0.06); }   /* fx/abilities.js */
}
/* An enemy summoner calls its minions: a violet ring at its feet and a puff where each one appears. */
export function onSummon(e, brood, speed) {   /* js/game/fx/summon.js on each minion: specks pulled in, a dark hole, it pops up */
  for (const m of (brood || []).slice(0, budget(6, speed))) if (playOn('summon', m.x, m.y, 0, null, { color: MOMENT.summon })) squeeze(m, [[0, 0], [POP, 0], [POP + 0.01, 0.45], [POP + 0.08, 0.8], [POP + 0.16, 1]]);
}
/* Its last minion falls: the violet bubble round the summoner bursts into shards. */
function onShieldBreak(e, lift, h, speed) {   /* js/game/fx/shield-break.js: cracks spread across the bubble, then it shatters */
  if (!playOn('shieldBreak', e.x, e.y, 0, null, { color: MOMENT.shield, r: Math.round(h * 0.62 / ART), lift: Math.round(h / 2 / ART) })) return;
  shake(0.15, speed, 0.14 / Math.max(1, speed));
}
/* The Crusader's great spear slams an enemy into a wall (fx/oath.js WALL_SLAM), wait game seconds from now (it slides there
   first); dir: the way it was going; hard 0..1: how much of the push was left. It is squashed on the wall, springs back; a shake. */
export function onSlam(e, lift, speed, { dir = null, wait = 0, hard = 1 } = {}) {
  if (!playOn('wallSlam', e.x, e.y, 0, null, { h: Math.round(lift * 2 / ART), dir, wait, hard, seed: (e.id || 1) % 31 + 1 })) return;
  shake(0.3 + 0.3 * hard, speed, wait / Math.max(1, speed));
  squeeze(e, [[0, 1], [wait, 1.06], [wait + 0.02, 0.72], [wait + 0.1, 0.8], [wait + 0.2, 1.08], [wait + 0.32, 1]]);
}
/* Sanctuary sends an enemy back to the start: a column of holy light where it was, a ring where it lands. */
export function onSanctuary(x, y, sx, sy, speed) {
  playOn('sanctuary', x, y, 0, null, { mode: 'up', h: 60 });
  playOn('sanctuary', sx, sy, 0, null, { mode: 'down', h: 60 });
}
/* Heresy takes hold of every hero: black fire bursts up round each (fx/oath.js CREED), taller when a life was paid. */
export function onHeresy(heroes, paid, speed, delay = () => 0) {   /* delay(hero): s until the wave of black fire reaches him */
  for (const h of heroes) playOn('heresy', h.x, h.y + HERO_FEET, 0, null, { h: 100, paid, delay: delay(h), seed: (h.id || 1) % 31 + 1 });
  shake(paid ? 0.3 : 0.15, speed, 0.16 / Math.max(1, speed));
}
/* Tectonic: the ground round the Earthcaller heaves: a brown ring, rocks thrown up, a shake. */
export function onTectonic(h, range, speed) {
  if (playOn('quake', h.x, h.y, 0, null, { r: Math.round(range / ART) })) { shake(0.1, speed, 0); shake(0.3, speed, 0.1 / Math.max(1, speed)); return; }   /* fx/abilities.js */
  const n = budget(10, speed);
  for (let i = 0; i < n; i++) { const a = rnd(0, Math.PI * 2), d = rnd(range * 0.3, range * 0.9); add({ kind: 'chunk', wx: h.x + Math.cos(a) * d, wy: h.y + Math.sin(a) * d, oz: 2, vx: rnd(-20, 20), vz: rnd(90, 160), g: 520, bounce: 1, ttl: rnd(0.45, 0.65), n: 2 + (i % 2), c: i % 2 ? '#6a5236' : '#9a8058' }); }
  shakeBy(0.25, speed);
}
/* The Warrior's Ground slam (fx/slam.js): his blade goes up, then the blow breaks the ground. r: the reach
   (world px); foes: () => the enemies struck, where they are now, from him. */
const slamOpts = (r, crit, face) => { const R = Math.round(r / drawScale('slamBack')); return { r: R, crit, face, box: slamBox(R) }; };
const falling = new WeakMap();   /* hero -> his raised blade's { down } */
export function onSlamGather(h, r, crit, face) { const live = { down: false }; falling.set(h, live); playOn('slamGather', h.x, h.y, 0, null, { ...slamOpts(r, crit, face), live }); }
export function onGroundSlam(h, r, speed, foes = () => [], crit = false, face = -1) {
  const s = Math.max(1, speed || 1), o = { ...slamOpts(r, crit, face), foes }, fall = falling.get(h); if (fall) fall.down = true;
  if (!playOn('slamFront', h.x, h.y, 0, null, { ...o, part: 'front' })) { onTectonic(h, r, speed); return false; }
  playOn('slamBack', h.x, h.y, 0, null, { ...o, part: 'back' });
  shake(crit ? 0.7 : 0.45, speed); SLAM_TIME.shocks.forEach((at, i) => shake((crit ? 0.4 : 0.25) / (i + 1), speed, at / s));   /* the aftershocks, each weaker */
  return true;
}
/* A shop tile laid down (a ring, dust and glints in its colour) or upgraded (a column of light and a ring, bigger at each
   level). x, y: the tile's middle (world px). */
export function onTile(x, y, c, level, up, speed) {
  if (up) add({ kind: 'pillar', wx: x, wy: y, ttl: 5 * STEP, w: 3 + level * 2, hgt: 40 + level * 20, c });
  else { const n = budget(5, speed); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; add({ kind: 'puff', wx: x, wy: y, ox: Math.cos(a) * 14, od: Math.sin(a) * 9, oz: 2, vx: Math.cos(a) * 30, vd: Math.sin(a) * 20, vz: 8, drag: 3, ttl: 5 * STEP, n: 2, c: MOMENT.land }); } }
  const g = budget(up ? 8 : 5, speed);
  for (let i = 0; i < g; i++) add({ kind: 'glint', wx: x, wy: y, ox: rnd(-12, 12), oz: rnd(4, 24), vz: rnd(40, 90), drag: 2, ttl: rnd(5, 8) * STEP, a: 1 + (i % 2), c });
}
/* A trap snaps shut: steel glints spring out of it. */
export function onTrap(x, y, speed) {
  if (playOn('trap', x, y)) return;   /* fx/abilities.js */
  const n = budget(4, speed);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.4; add({ kind: 'glint', wx: x, wy: y, oz: 6, vx: Math.cos(a) * 60, vd: Math.sin(a) * 40, vz: rnd(30, 60), drag: 4, ttl: 3 * STEP, a: 2, c: MOMENT.trap }); }
}
/* A hero put down on a tile (placed or moved): dust kicked up round its feet and a ring. */
function onLand(h, speed) {
  const n = budget(5, speed);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; add({ kind: 'puff', wx: h.x, wy: h.y, ox: Math.cos(a) * 12, od: Math.sin(a) * 8, oz: 2, vx: Math.cos(a) * 30, vd: Math.sin(a) * 20, vz: 8, drag: 3, ttl: 5 * STEP, n: 2, c: MOMENT.land }); }
}
/* Every frame, over the heroes: a landing when one stands on a new tile; stars while stunned (drawJuice). */
export function watchHeroes(heroes, speed) {
  stunnedHeroes.length = 0;
  for (const h of heroes) {
    const at = h.cx + ',' + h.cy, was = standing.get(h);
    if (was !== at) { standing.set(h, at); onLand(h, speed); }
    if (h.stun > 0) stunnedHeroes.push(h);
  }
}
/* A projectile in flight leaves pixels behind it in its damage type's colour, fading in three pictures (render.js calls
   this for every shot it draws; x, y its point on the ground, lift how high it flies). */
export function trail(p, x, y, lift, type, dt, speed) {
  const t = (trailT.get(p) || 0) + dt;
  if (t < TRAIL_EVERY * Math.max(1, speed) || !room(0.7)) { trailT.set(p, t); return; }
  trailT.set(p, 0);
  const c = TRAIL[type] || TRAIL.physical;
  add({ kind: 'trail', wx: x, wy: y, oz: lift, ttl: (type === 'physical' ? 3 : 5) * STEP, c: Array.isArray(c) ? c[trailN++ % c.length] : c });
}
/* A legendary relic taken: a column of light on every hero of the player, rings and a fountain of glints, a shake. */
export function onLegendary(heroes, speed) {
  for (const h of heroes) {
    add({ kind: 'pillar', wx: h.x, wy: h.y, ttl: 7 * STEP, w: 11, hgt: 120, c: REWARD.legendary });
    add({ kind: 'ring', wx: h.x, wy: h.y, ttl: 5 * STEP, r0: 10, r1: 70, c: REWARD.legendary });
    for (let i = 0; i < budget(8, speed); i++) { const a = rnd(0, Math.PI * 2), sp = rnd(30, 70); add({ kind: 'glint', wx: h.x, wy: h.y, oz: rnd(30, 70), vx: Math.cos(a) * sp, vd: Math.sin(a) * sp * 0.6, vz: rnd(50, 120), g: 140, ttl: rnd(7, 11) * STEP, a: 1 + (i % 3), c: i % 2 ? REWARD.legendary : GOLD }); }
  }
  shakeBy(0.3, speed);
}
/* Pieces drawn on the screen itself (canvas px), over the panels (drawScreen): the gamble's results. */
function onScreen(p) { const q = add({ ...p, wx: 0, wy: 0, screen: true }); return q; }
/* The gamble, out of its result box (box: [centre x, centre y, half width, half height] in canvas px; u: a pixel's size).
   Each result looks different (EFFECTS-SPEC.md batch 4; the box itself pops or sags, game.js and index.html):
   - jackpot: the box stretches, glints rain down out of its bottom and a shower of coins flies to the gold counter;
   - relic, two relics: a short sparkle, glints winking on its edges (more, and white, for two);
   - nothing: the box sags and one grey puff drops off it; a curse: violet puffs rise off it.
   id: js/content/shop.js OUTCOMES. */
export const GAMBLE_BOX = { jackpot: 'pop', relic: 'pop', two: 'pop', nothing: 'sag', curse: 'sag' };
export function onGamble(id, box, u = 3) {
  const [x, y, hw, hh] = box || [...(st.gold || [80, 40]), 40, 20], edge = () => { const a = rnd(0, Math.PI * 2); return [a, x + Math.cos(a) * hw, y + Math.sin(a) * hh]; };
  if (id === 'jackpot') {
    for (let i = 0; i < 12; i++) onScreen({ kind: 'glint', sx: x + rnd(-hw, hw), sy: y + hh, vx: rnd(-20, 20) * u / 3, vy: rnd(90, 200) * u / 3, drag: 1.5, ttl: rnd(5, 8) * STEP, a: 1 + (i % 2), u, c: i % 2 ? REWARD.gambleWin : GOLD });
    for (let i = 0; i < 14; i++) onScreen({ kind: 'coin', fly: -0.15 - i * 0.05, sx: x + rnd(-hw, hw), sy: y + hh + rnd(4, 30) * u / 3, u: u + 1, ttl: 99 });
  } else if (id === 'relic' || id === 'two') {
    for (let i = 0; i < (id === 'two' ? 10 : 6); i++) { const [, sx, sy] = edge(); onScreen({ kind: 'glint', sx, sy, vx: 0, vy: -12 * u / 3, ttl: rnd(3, 6) * STEP, a: 1 + (i % 3), u, c: id === 'two' && i % 2 ? '#ffffff' : REWARD.gambleWin }); }
  } else if (id === 'curse') {
    for (let i = 0; i < 9; i++) { const [, sx, sy] = edge(); onScreen({ kind: 'puff', sx, sy, vx: rnd(-20, 20) * u / 3, vy: rnd(-50, -20) * u / 3, ttl: rnd(6, 9) * STEP, n: 3, u, c: REWARD.curse }); }
  } else for (let i = 0; i < 3; i++) onScreen({ kind: 'puff', sx: x + (i - 1) * 6 * u / 3, sy: y + hh, vx: 0, vy: rnd(40, 60) * u / 3, drag: 1.2, ttl: 9 * STEP, n: 3 - (i % 2), u, c: REWARD.gambleLoss });   /* one puff drops */
}
/* A boss's prize paid: it pops like a pinata (fx/pinata.js), and at the burst a fountain of coins that bounce and fly
   to the gold counter. */
export function onPrize(e, lift, speed) {
  const k = 1 / Math.max(1, speed), drawn = playOn('prize', e.x, e.y, 0, null, { lift: Math.round(lift / ART) }), wait = drawn ? BURST : 0;
  if (drawn) shake(0.2, speed, BURST * k);
  for (let i = 0; i < 16; i++) add({ kind: 'coin', wx: e.x, wy: e.y, oz: lift, vx: rnd(-90, 90), vd: rnd(-40, 40), vz: rnd(120, 220), g: 420, ttl: 99, t: -wait - i * STEP * 0.35 });
}
/* The level won: a column of gold light and a fountain of glints on every hero. (Lost: game.js greys the board.) */
/* Each hero jumps for joy, one after another (hopOf: a crouch, up stretched on an arc, down squashed, a bounce, twice),
   and dust puffs where it lands; the fireworks are game.js's (pixelfx 'victory'). No column. */
export const HOP = [[0, 0, 1], [0.1, 0, 0.82], [0.16, -4, 1.14], [0.3, -16, 1.04], [0.42, -4, 1.1], [0.46, 0, 0.8], [0.56, 0, 1.06], [0.64, 0, 1],
  [0.7, 0, 0.88], [0.76, -2, 1.08], [0.86, -8, 1], [0.96, 0, 0.88], [1.04, 0, 1]];   /* [s, y (world px), height] */
const hops = new WeakMap();
export function onWin(heroes) {
  heroes.forEach((h, i) => {
    const at = st.clock + i * 0.09; hops.set(h, at);
    for (const [s, n] of [[0.46, 6], [0.96, 4]]) for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2;
      add({ kind: 'puff', wx: h.x, wy: h.y + 12, ox: Math.cos(a) * 10, od: Math.sin(a) * 5, oz: 2, vx: Math.cos(a) * 30, vd: Math.sin(a) * 14, vz: 6, drag: 3, ttl: 5 * STEP, t: -(s + i * 0.09), real: true, n: 2, c: MOMENT.land }); }
  });
}
/* A hero's jump now: [y offset (world px), height scale], or null (render.js, at its feet). Real time: the game is over. */
export function hopOf(h) {
  const at = hops.get(h); if (at === undefined) return null;
  const s = st.clock - at; if (s < 0) return null; if (s > HOP[HOP.length - 1][0]) { hops.delete(h); return null; }
  let i = 0; while (HOP[i + 1][0] < s) i++;
  const [s0, y0, k0] = HOP[i], [s1, y1, k1] = HOP[i + 1], u = (s - s0) / (s1 - s0), arc = y1 < y0 ? 1 - (1 - u) * (1 - u) : y1 > y0 ? u * u : u;   /* up fast then slow, down slow then fast */
  return [Math.round(y0 + (y1 - y0) * arc), k0 + (k1 - k0) * u];
}
export const isCursed = e => cursed.has(e);
/* A hero lit up for a moment (an ultimate, an evolution): render.js draws its figure again, added on top, by heroFlash. */
const heroFlashes = new WeakMap();
/* delay: real seconds before it lights (after an effect's anticipation) */
export function flashHero(h, dur = 0.2, delay = 0) { heroFlashes.set(h, { start: st.clock + delay, end: st.clock + delay + dur, dur }); }
export function heroFlash(h) { const f = heroFlashes.get(h); return f && st.clock >= f.start ? Math.max(0, (f.end - st.clock) / f.dur) : 0; }
/* a shake on its own (the pixel effects bring the rest), after delay real seconds */
const cues = [];
export function shake(amount, speed, delay = 0) { if (delay > 0) cues.push({ at: st.clock + delay, amount, speed }); else shakeBy(amount, speed); }
export function clear() {
  cues.length = 0; for (const p of parts) pool.push(p); parts.length = 0; pushes.clear(); holds.clear(); slides.clear(); squeezes.clear(); acts.clear(); lifts.clear(); shudders.clear(); st.shake = 0; st.hurt = 0; st.coinsIn = 0; stunnedHeroes.length = 0; }

/* ---- time ---- */
/* dt: game seconds this frame (already times the speed); real: seconds of real time (the shake fades in real time) */
export function tick(dt, real) {
  st.clock += real;
  for (const [e, h] of holds) if ((h.t -= real) <= 0 || e.dead) holds.delete(e);
  for (const [e, s] of slides) if (!holds.has(e) && ((s.t += dt) >= s.dur || e.dead)) slides.delete(e);
  for (const [h, q] of acts) if ((q.t += dt) > q.end) acts.delete(h);
  for (const [e, q] of squeezes) if ((q.t += dt) > q.end || e.dead) squeezes.delete(e);
  for (const [e, q] of lifts) { q.t += dt; while (!e.dead && q.cues.length && q.t >= q.cues[0][0]) q.cues.shift()[1](e); if (q.t > q.end || e.dead) lifts.delete(e); }
  for (const [e, s] of shudders) if (s - dt <= 0 || e.dead) shudders.delete(e); else shudders.set(e, s - dt);
  for (const [e, p] of pushes) if ((p.t -= dt) <= 0 || e.dead) pushes.delete(e);
  let j = 0;
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i], pd = p.real ? real : dt;   /* real: it plays when the game has stopped (the win) */
    p.t += pd;
    if (p.screen && p.fly === undefined) {   /* on the screen itself: moves in canvas px, in real time */
      p.t += real - dt;
      if (p.t >= p.ttl) { pool.push(p); continue; }
      if (p.drag) { const k = Math.exp(-p.drag * real); p.vx *= k; p.vy = (p.vy || 0) * k; }
      p.sx += (p.vx || 0) * real; p.sy += (p.vy || 0) * real;
      parts[j++] = p; continue;
    }
    if (p.fly !== undefined) {   /* a coin on its way to the counter, in real time */
      p.fly += real;
      if (p.fly < 0) { parts[j++] = p; continue; }   /* waiting its turn */
      if (p.fly >= COIN_FLY && p.steal) { if (p.who) squeeze(p.who, [[0, 0.82], [0.1, 1]]); pool.push(p); continue; }   /* the thief gulps it */
      if (p.fly >= COIN_FLY) { st.coinsIn++; if (st.gold && !p.quiet) onScreen({ kind: 'glint', sx: st.gold[0], sy: st.gold[1], ttl: 2 * STEP, a: 2, u: p.u, c: GOLD }); pool.push(p); continue; }   /* a glint where it lands */
      parts[j++] = p; continue;
    }
    if (p.t >= p.ttl) { pool.push(p); continue; }
    if (p.t < 0) { parts[j++] = p; continue; }   /* waiting to start */
    if (p.drag) { const k = Math.exp(-p.drag * pd); p.vx *= k; p.vz *= k; p.vd *= k; }
    p.vz -= p.g * pd;
    p.ox += p.vx * pd; p.oz += p.vz * pd; p.od += p.vd * pd;
    if (p.sway) p.ox += Math.cos(p.t * 7 + p.ph) * p.sway * 7 * pd;   /* swaying as it rises (arcs) */
    if (p.g && p.oz < 0) {   /* hits the ground: one bounce, then it lies there */
      p.oz = 0;
      if (p.bounce > 0) { p.vz = -p.vz * 0.35; p.vx *= 0.5; p.vd *= 0.5; p.bounce--; } else { p.vz = 0; p.vx *= 0.6; p.vd *= 0.6; }
    }
    parts[j++] = p;
  }
  parts.length = j;
  st.shake = Math.max(0, st.shake - real * 2.2);
  for (let i = cues.length - 1; i >= 0; i--) if (cues[i].at <= st.clock) { shakeBy(cues[i].amount, cues[i].speed); cues.splice(i, 1); }   /* shakes waiting for their moment */
  st.hurt = Math.max(0, st.hurt - real);
  const s = st.shake * st.shake * 7;   /* trauma squared: small shakes stay small */
  st.sx = s ? (Math.random() * 2 - 1) * s : 0; st.sy = s ? (Math.random() * 2 - 1) * s : 0;
}
/* How far the camera is pushed this frame (screen px), for game.js to add around the draw. */
export const shakeOffset = () => [st.sx, st.sy];

/* ---- drawing ---- */
/* On the enemy itself, in render.js's enemy drawing (upright, at the enemy): an icy tint while frozen, stars round its head
   while stunned, and the hit flash (its sprite again in warm white for a moment). */
/* A warded boss: a shimmering outline in the colour of the type it resists, a pixel round its body, drawn under its
   picture (render.js, before the art). The shimmer: a bright band runs down it. */
const wardFrom = new WeakMap();
export function drawWard(ctx, e, face, T) {
  const A = ENEMY_ANIM[e.type];
  if (!A || !e.ward || (wardFrom.get(e) || 0) > st.clock) return;
  const img = tinted(A.name, TRAIL[e.ward.type] || TRAIL.physical), hi = tinted(A.name, '#ffffff'); if (!img) return;
  const k = snapK((T * A.tiles) / A.height), f = Math.floor(Math.max(0, e.d) / (T * A.tiles * 0.9 / A.frames)) % A.frames, px = 1 / k * PX;
  ctx.save(); ctx.translate(e.x, e.y); ctx.scale(face > 0 ? -k : k, k * unsquash());
  for (const [dx, dy] of [[-px, 0], [px, 0], [0, -px], [0, px]]) ctx.drawImage(img, f * A.frame, 0, A.frame, A.frame, -A.foot[0] + dx, -A.foot[1] + dy, A.frame, A.frame);
  const band = (st.clock * 1.5) % 1.6 - 0.3, y0 = -A.foot[1] + Math.round(band * A.frame);   /* the shimmer, a few rows of white edge */
  if (hi && band > 0 && band < 1) { ctx.globalAlpha = 0.8; for (const [dx, dy] of [[-px, 0], [px, 0], [0, -px]]) ctx.drawImage(hi, f * A.frame, Math.round(band * A.frame), A.frame, 4, -A.foot[0] + dx, y0 + dy, A.frame, 4); }
  ctx.restore();
}
export function drawEnemyFx(ctx, e, face, T, dt) {
  const A = ENEMY_ANIM[e.type];
  if (!A) return;
  const k = snapK((T * A.tiles) / A.height), stride = T * A.tiles * 0.9, f = Math.floor(Math.max(0, e.d) / (stride / A.frames)) % A.frames;
  const over = (col, alpha) => {
    const img = tinted(A.name, col); if (!img) return;
    ctx.save(); ctx.globalAlpha = alpha;
    ctx.translate(e.x, e.y); ctx.scale(face > 0 ? -k : k, k * unsquash());
    ctx.drawImage(img, f * A.frame, 0, A.frame, A.frame, -A.foot[0], -A.foot[1], A.frame, A.frame);
    ctx.restore();
  };
  if (e.fx && e.fx.freeze) over(FROZEN, 0.45);
  if (e.def && e.def.ability && e.def.ability.id === 'enrage') { const rage = 1 - Math.max(0, e.hp) / e.max; if (rage > 0.05) over(BOSS_LOOK.enrage, 0.5 * rage * (0.8 + 0.2 * (Math.floor(st.clock / STEP) % 2))); }   /* redder as it loses life, a slow flicker */
  if (cursed.has(e)) over(REWARD.curse, 0.22 + 0.08 * (Math.floor(st.clock / (STEP * 3)) % 2));   /* a cursed wave's enemy: a violet glow, slowly breathing */
  if (e.fx && e.fx.stun) {   /* three glints going round above the head, a step at a time */
    const top = e.y - T * A.tiles * unsquash() - 2, turn = Math.floor(st.clock / STEP) * 0.5;
    for (let i = 0; i < 3; i++) { const a = turn + i * 2.094; blit(ctx, glint(STUN_STARS, 1), e.x + Math.cos(a) * 9, top + Math.sin(a) * 3, ART); }
  }
  const left = flashes.get(e);
  if (left === undefined || left < FLASH - AGAIN) return;
  flashes.set(e, left - dt);
  if (left > 0) over('#fff6e0', 0.75);
}

/* a baked sprite centred on picture point (px, py), u picture units per art pixel, snapped to that pixel grid */
function blit(ctx, img, px, py, u) {
  if (!img) return;
  const w = img.width * u, h = img.height * u;
  ctx.drawImage(img, Math.round((px - w / 2) / u) * u, Math.round((py - h / 2) / u) * u, w, h);
}
/* The particles, after the units. m = the picture's transform. */
export function drawJuice(ctx, m) {
  if (!parts.length && !st.hurt && !stunnedHeroes.length) return;
  ctx.save(); ctx.setTransform(...m); ctx.imageSmoothingEnabled = false;
  for (const p of parts) {
    if (p.t < 0) continue;
    if (p.screen || p.fly !== undefined) continue;   /* on the screen itself: drawScreen, over the panels */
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
      case 'slash': {   /* drawn in, then thinning away: its length grows over two pictures */
        const len = Math.max(4, Math.round(p.len * Math.min(1, (step + 1) / 2) / 2) * 2);
        if (left > 1 || step % 2 === 0) blit(ctx, slash(p.c, len), px, py, u);
        break;
      }
      case 'trail': {   /* two pixels, then one, then gone */
        const img = chunk(p.c, left > 3 ? 3 : left > 1 ? 2 : 1, 1);
        if (img) blit(ctx, img, px, py, u);
        break;
      }
      case 'flame': blit(ctx, flame(p.c, Math.max(1, Math.min(p.n, left))), px, py, u); break;   /* shrinks over its last pictures */
      case 'shard': blit(ctx, shard(p.c, Math.max(1, Math.min(p.n, left))), px, py, u); break;
      case 'bubble': blit(ctx, left <= 1 ? glint(p.c, 1) : bubble(p.c, p.n), px, py, u); break;   /* pops in its last picture */
      case 'spark': if (step % 2 === 0 || left <= 1) blit(ctx, spark(p.c), px, py, u); break;   /* flickers */
      case 'drop': blit(ctx, drop(p.c), px, py, u); break;
      case 'coin': {   /* pops out squashed, stretches as it rises, turns, crouches for a picture, then leaves for the counter */
        if (step === 0 && !p.stolen) { blit(ctx, COIN_POP[0], px, py, u); break; }
        if (step === 1 && !p.stolen) { blit(ctx, COIN_POP[1], px, py, u); break; }
        if (step === 4 && !p.stolen) { blit(ctx, COIN_POP[0], px, py, u); break; }
        if (step >= 5 && !p.stolen) { p.fly = 0; p.sx = m[0] * px + m[4]; p.sy = m[3] * py + m[5]; p.u = Math.max(2, u * m[0]); break; }
        blit(ctx, coin(step % 3), px, py, u);
        break;
      }
      case 'pillar': {   /* grows to full width, then thins away a pixel at a time */
        const w = Math.max(1, Math.min(p.w, (step + 1) * 2 - 1, left * 2 - 1)), img = pillar(p.c, w, Math.round(p.hgt / ART));
        if (img) ctx.drawImage(img, Math.round((X - img.width * u / 2) / u) * u, Math.round((Y - img.height * u) / u) * u, img.width * u, img.height * u);
        break;
      }
      case 'ghost': {   /* the enemy's last frame in pale gold, rising and thinning out in three pictures */
        const A = p.A, k = snapK((40 * A.tiles) / A.height) * s;
        ctx.globalAlpha = [0.85, 0.55, 0.25][Math.min(2, step)];
        ctx.save(); ctx.translate(X, Y - step * 4 * s); ctx.scale(p.face > 0 ? -k : k, k);
        ctx.drawImage(p.img, p.f * A.frame, 0, A.frame, A.frame, -A.foot[0], -A.foot[1], A.frame, A.frame);
        ctx.restore(); ctx.globalAlpha = 1;
        break;
      }
    }
  }
  for (const h of stunnedHeroes) {   /* a stunned hero: three glints going round above its head, a step at a time */
    const [X, Y] = project(h.x, h.y), s = scaleAt(h.y), turn = Math.floor(st.clock / STEP) * 0.5;
    for (let i = 0; i < 3; i++) { const a = turn + i * 2.094; blit(ctx, glint(MOMENT.heroStun, 1), X + Math.cos(a) * 11 * s, Y - HERO_TOP * s + Math.sin(a) * 4 * s, ART * s); }
  }
  if (st.hurt > 0) {   /* a life lost: the screen's edge in stepped red bands, three pictures */
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const W = ctx.canvas.width, H = ctx.canvas.height, b = Math.max(3, Math.round(W / 320)), strength = HURT[Math.max(0, HURT.length - Math.ceil(st.hurt / STEP))] || 0;
    [0.5, 0.3, 0.15].forEach((a, i) => {
      ctx.fillStyle = 'rgba(200,40,30,' + (a * strength) + ')';
      const o = i * b; ctx.fillRect(o, o, W - 2 * o, b); ctx.fillRect(o, H - o - b, W - 2 * o, b); ctx.fillRect(o, o + b, b, H - 2 * o - 2 * b); ctx.fillRect(W - o - b, o + b, b, H - 2 * o - 2 * b);
    });
  }
  ctx.restore();
}
/* The pieces on the screen itself, on the layer over the panels (game.js #fxTop, already cleared): the gamble's bursts
   and coins on their way to the gold counter (so they reach it instead of going under the shop). Says if it drew any. */
export function drawScreen(ctx) {
  let any = false;
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false;
  for (const p of parts) {
    if (p.screen && p.fly === undefined) {
      if (p.t < 0) continue;
      const step = Math.floor(p.t / STEP), left = Math.max(1, Math.round(p.ttl / STEP)) - step, u = p.u || 3;
      if (p.kind === 'glint') blit(ctx, glint(p.c, Math.max(1, Math.min(p.a, step + 1, left))), p.sx, p.sy, u);
      else if (p.kind === 'puff') blit(ctx, puff(p.c, Math.max(1, Math.min(p.n, step < 2 ? p.n - 1 + step : left))), p.sx, p.sy, u);
      any = true;
    } else if (p.kind === 'coin' && p.fly !== undefined) {   /* flying to the counter: an arc that speeds up */
      if (p.fly < 0) continue;
      if (p.steal && !(aim && p.who && st.gold)) continue;
      const k = p.fly / COIN_FLY, e = k * k, to = p.steal ? aim(p.who, p.lift) : st.gold || [p.sx, -40], from = p.steal ? st.gold : [p.sx, p.sy];
      const x = from[0] + (to[0] - from[0]) * e, y = from[1] + (to[1] - from[1]) * e - Math.sin(k * Math.PI) * 40;
      blit(ctx, coin(Math.floor(p.fly / 0.06) % 3), x, y, p.u);
      any = true;
    }
  }
  ctx.restore();
  return any;
}
/* The baked pixel pieces, for the screens outside the match (ui-fx.js): the same look everywhere. */
export const PIX = { glint, puff, spark, coin, ring, pillar, shard, flame, chunk };
export const _juice = () => ({ parts, st });
