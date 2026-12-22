/* Measures effects as they play, so "it feels alive" becomes numbers that can be compared (Dec 22: learning from Alin's
   picks and the pixelfx library before making more). Plays an effect at 30 pictures a second without a browser and reports
   its timing, its shapes, its colours and how much it moves; it can also write a strip of its pictures as a PNG.

     node tools/fx-measure.mjs picks                  his top picks (PICKS below, played the way a match plays them)
     node tools/fx-measure.mjs library                every library effect (needs the pixel-effects clone, gitignored)
     node tools/fx-measure.mjs fire/campfire          one library effect, or a kind ("fire/")
     node tools/fx-measure.mjs game:stream            one of the game's effects, by its USES key (or its module's name), with its own defaults
     node tools/fx-measure.mjs game                   every one of them (those that need live values show little)
     ... --json <file>     every number to a file        --strip <dir>    a strip of 12 pictures each
     ... --part 2/4        only the second quarter (to run four at once)

   The numbers (px are the effect's own pixels):
     dur          s it lasts (a loop: the s measured)
     rise         s from nothing to its biggest; `gather` s before it passes a quarter of its biggest (the anticipation)
     hold         s it stays at 75% or more of its biggest; `tail` s from there until almost nothing is left
     white        the largest share of its pixels that are near white; `whiteAt` when, as a share of its life
     shades       how many colours make up 85% of it at its biggest
     flat         share of pixels whose neighbour to the right is exactly the same colour (1: flat areas, 0: a gradient)
     churn        share of its pixels that change from one picture to the next (how alive its surface is)
     reshape      share of its outline's area that is new or gone from one picture to the next (how much its shape moves)
     swell        how much its size goes up and down while it is held, (biggest - smallest) / average; `beat` s per swell
     main         share of its pixels in its single largest shape; `specks` how many bits of 4 px or fewer
     glow         glowing pixels round it, as a share of its solid ones
     wash         faint see-through pixels (a floor's tint, thin smoke), as a share of its solid ones; not counted above
     aspect       width / height at its biggest
     ink          how much of the oval it spans is solid (0.05: an almost empty circle, 1: filled) */
import { deflateSync } from 'node:zlib';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createFrame, clearFrame, createFx, TAU } from '../js/vendor/pixelfx/core/index.js';
import { toPicture } from '../js/game/picture.js';

const FPS = 30, SOLID = 95, FAINT = 12, args = process.argv.slice(2), opt = n => { const i = args.indexOf('--' + n); return i < 0 ? null : args.splice(i, 2)[1]; };
const json = opt('json'), strip = opt('strip'), part = opt('part');

/* ---- his picks, with the live values a match gives them (kit-art.js, game.js, shaman-fx.js, render.js) ---- */
const foes = t => [[-150, -60], [-90, 70], [40, 110], [140, 20], [90, -90]].map(([x, y], i) => ({ id: i + 1, x: x + 6 * Math.sin(t + i), y: y + 3 * Math.cos(t * 0.8 + i) }));
const pulse = (t, every = 1, run = 0.35) => { const u = t % every; return u < run ? u / run : 0; };
export const PICKS = {
  'Soul drain': { s: 4, uses: [['soulDrain', {}]], aim: (a, t) => { a.R = 170; a.left = 4 - t; a.list = foes(t); } },
  'Incantation circle': { s: 4, uses: [['holyAura', {}]], aim: (a, t) => { a.R = 120; a.boost = 0; a.pulse = pulse(t); } },
  'Holy nova': { uses: [['holyNova', { R: 130 }]] },
  'Occult aura': { s: 4, uses: [['darkAura', {}]], aim: (a, t) => { a.R = 120; a.pulse = pulse(t); } },
  'Doom bomb': { s: 4, uses: [['doomBomb', {}]], aim: (a, t) => { a.h = 60; a.k = Math.min(0.97, t / 4); a.R = 100; } },
  'Doom blast': { uses: [['doomBlast', {}]] },
  'Demon gate': { uses: [['summonGround', { part: 'back' }], ['summonBurst', { part: 'front' }]] },
  'Totem breath': { uses: [['totemBreath', { R: 160 }]], box: 520 },
  'Lightning circle': { uses: [['surgeGround', { kind: 'storm', part: 'back', R: 160, n: 2 }], ['surgeBurst', { kind: 'storm', part: 'front', R: 160, n: 2 }]], box: 480 },
  'Storm': { s: 4, uses: [['stormZone', {}]], aim: (a, t) => { a.R = 150; a.left = 4 - t; } },
};

const GAME = await import('../js/game/pixelfx.js');
const CLONE = new URL('../pixel-effects/pixelfx/', import.meta.url);
const libCore = existsSync(CLONE) ? await import(new URL('core/index.js', CLONE).href) : null;
const library = libCore ? (await import(new URL('fx/index.js', CLONE).href)).effects : {};

/* Every picture of one effect: { w, h, frames: [{ color, light }], loop } */
export function play(name) {
  const pick = PICKS[name], key = name.startsWith('game:') && name.slice(5);
  if (pick || key) {
    const uses = pick ? pick.uses : [[key, {}]], M = uses.map(([k]) => GAME.MODS[GAME.USES[k] ? GAME.USES[k].effect : 'game/' + k]), meta = M[0].meta;
    const w = pick && pick.box || meta.size[0], h = pick && pick.box || meta.size[1], ox = pick && pick.box ? w / 2 : meta.origin[0], oy = pick && pick.box ? h / 2 : meta.origin[1];
    const aim = { a: 0, vx: 0, vy: 0 }; if (pick && pick.aim) pick.aim(aim, 0);
    const fx = uses.map(([k, o], i) => createFx(M[i], { x: ox, y: oy, seed: 1, ...(pick && pick.aim ? { aim } : {}), ...o }));
    return shoot({ createFrame, clearFrame }, fx, w, h, pick && pick.s || Math.min(4, meta.duration), !!(pick && pick.s) || !!meta.loop, t => pick && pick.aim && pick.aim(aim, t));
  }
  const m = library[name]; if (!m) throw new Error('no effect called ' + name);
  const [w, h] = m.meta.size, fx = libCore.createFx(m, { x: m.meta.origin[0], y: m.meta.origin[1], seed: 1 });
  return shoot(libCore, [fx], w, h, m.meta.loop ? Math.max(2, Math.min(4, m.meta.duration || 2)) : Math.min(5, m.meta.duration || 1), !!m.meta.loop);
}
function shoot(core, fx, w, h, dur, loop, live) {
  const f = core.createFrame(w, h), frames = [];
  for (let i = 1; i <= Math.round(dur * FPS); i++) {
    if (live) live(i / FPS);
    for (const q of fx) q.update(1 / FPS);
    core.clearFrame(f); for (const q of fx) q.draw(f, 'back'); for (const q of fx) q.draw(f, 'front');
    frames.push({ color: f.color.slice(), light: f.light.slice() });
  }
  return { w, h, frames, loop, dur };
}

const lum = c => 0.3 * (c & 255) + 0.59 * ((c >>> 8) & 255) + 0.11 * ((c >>> 16) & 255);
const med = a => { const b = [...a].sort((x, y) => x - y); return b.length ? b[b.length >> 1] : 0; };
const r2 = v => Math.round(v * 100) / 100;

/* The shapes of a picture: sizes of its groups of touching solid pixels. */
function blobs(on, w, h) {
  const seen = new Uint8Array(w * h), st = [], sizes = [];
  for (let i = 0; i < on.length; i++) {
    if (!on[i] || seen[i]) continue;
    let n = 0; st.push(i); seen[i] = 1;
    while (st.length) {
      const j = st.pop(), x = j % w, y = (j / w) | 0; n++;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const a = x + dx, b = y + dy, k = b * w + a;
        if (a >= 0 && b >= 0 && a < w && b < h && on[k] && !seen[k]) { seen[k] = 1; st.push(k); }
      }
    }
    sizes.push(n);
  }
  return sizes;
}

export function measure({ w, h, frames, loop, dur }) {
  const N = w * h, on = frames.map(f => { const m = new Uint8Array(N); for (let i = 0; i < N; i++) m[i] = f.color[i] >>> 24 >= SOLID ? 1 : 0; return m; });
  const area = on.map(m => { let n = 0; for (let i = 0; i < N; i++) n += m[i]; return n; });
  /* what only glows counts too: some effects are light alone */
  const lit = frames.map((f, k) => { let n = 0; for (let i = 0; i < N; i++) if (!on[k][i] && lum(f.light[i]) >= 24) n++; return n; });
  const size = area.map((a, i) => a + 0.25 * lit[i]), top = Math.max(...size, 1), peak = size.indexOf(top), at = q => size.findIndex(v => v >= q * top);
  const last = q => size.length - 1 - [...size].reverse().findIndex(v => v >= q * top);
  const white = frames.map((f, k) => { let n = 0; for (let i = 0; i < N; i++) if (on[k][i]) { const c = f.color[i]; if (Math.min(c & 255, (c >>> 8) & 255, (c >>> 16) & 255) > 205) n++; } return n / Math.max(30, area[k]); });
  const wTop = Math.max(...white), P = frames[peak], pm = on[peak];
  const hist = new Map(); let same = 0, pairs = 0, x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (let i = 0; i < N; i++) if (pm[i]) {
    const c = P.color[i], q = ((c & 255) >> 4) | (((c >>> 8) & 255) >> 4) << 4 | (((c >>> 16) & 255) >> 4) << 8; hist.set(q, (hist.get(q) || 0) + 1);
    const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    if (x + 1 < w && pm[i + 1]) { pairs++; if (P.color[i + 1] === c) same++; }
  }
  let wash = 0; for (let i = 0; i < N; i++) { const a = P.color[i] >>> 24; if (a >= FAINT && a < SOLID) wash++; }
  let sum = 0, shades = 0; for (const n of [...hist.values()].sort((a, b) => b - a)) { if (sum >= 0.85 * area[peak]) break; sum += n; shades++; }
  const churn = [], reshape = [];
  for (let k = 1; k < frames.length; k++) {
    if (size[k] < 0.25 * top) continue;
    let uni = 0, ch = 0, xo = 0; const a = frames[k - 1].color, b = frames[k].color, ma = on[k - 1], mb = on[k];
    for (let i = 0; i < N; i++) if (ma[i] || mb[i]) { uni++; if (ma[i] !== mb[i]) xo++; if (a[i] !== b[i] && Math.abs(lum(a[i]) - lum(b[i])) + (ma[i] !== mb[i] ? 99 : 0) > 8) ch++; }
    if (uni) { churn.push(ch / uni); reshape.push(xo / uni); }
  }
  const s = blobs(pm, w, h), big = Math.max(...s, 0);
  /* its size while held: a loop after its first half second, a one-shot between its 75% marks */
  const held = loop ? size.slice(15, -8) : size.slice(at(0.75), last(0.75) + 1), mean = held.reduce((a, b) => a + b, 0) / (held.length || 1);
  let beat = 0; if (held.length > 24) {   /* the time shift at which its size best repeats itself */
    const d = held.map(v => v - mean); let best = 0, dip = false, prev = 1;
    for (let lag = 3; lag < held.length * 0.6; lag++) { let c = 0, n = 0; for (let i = 0; i + lag < d.length; i++) { c += d[i] * d[i + lag]; n += (d[i] ** 2 + d[i + lag] ** 2) / 2; } c /= n || 1; if (c < 0.2) dip = true; if (dip && c > best && c > 0.3 && c >= prev) { best = c; beat = lag / FPS; } prev = c; }
  }
  return {
    dur: r2(dur), loop, rise: r2((peak + 1) / FPS), gather: r2(at(0.25) / FPS), hold: r2((last(0.75) - at(0.75) + 1) / FPS), tail: r2((last(0.03) - last(0.75)) / FPS),
    white: r2(wTop), whiteAt: r2((white.indexOf(wTop) + 1) / frames.length), shades, flat: r2(same / (pairs || 1)), churn: r2(med(churn)), reshape: r2(med(reshape)),
    swell: r2((Math.max(...held) - Math.min(...held)) / (mean || 1)), beat: r2(beat), main: r2(big / (area[peak] || 1)), specks: s.filter(n => n <= 4).length, shapes: s.filter(n => n > 4).length,
    glow: r2(lit[peak] / Math.max(1, area[peak])), wash: r2(wash / Math.max(1, area[peak])), aspect: r2((x1 - x0 + 1) / Math.max(1, y1 - y0 + 1)), ink: r2(area[peak] / Math.max(1, Math.PI / 4 * (x1 - x0 + 1) * (y1 - y0 + 1))), area: area[peak],
  };
}

/* ---- a strip of 12 pictures, evenly over its life, cut to what it covers, on a middle grey-green (the board's brightness) ---- */
const CRC = Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
function png(w, h, rgba) {
  const chunk = (t, d) => { const b = Buffer.alloc(d.length + 12); b.writeUInt32BE(d.length, 0); b.write(t, 4, 'latin1'); d.copy(b, 8); let c = ~0; for (let i = 4; i < d.length + 8; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); b.writeUInt32BE(~c >>> 0, d.length + 8); return b; };
  const head = Buffer.alloc(13); head.writeUInt32BE(w, 0); head.writeUInt32BE(h, 4); head[8] = 8; head[9] = 6;
  const raw = Buffer.alloc((w * 4 + 1) * h); for (let y = 0; y < h; y++) Buffer.from(rgba.buffer, y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
/* the picture as the game makes it (js/game/picture.js), laid on the ground: glow over something see-through is weaker there than in the library's own composite */
function onGrass(f, bg) { const o = new Uint8ClampedArray(f.w * f.h * 4); toPicture(f, o); for (let i = 0; i < o.length; i += 4) { const a = o[i + 3] / 255; for (let c = 0; c < 3; c++) o[i + c] = o[i + c] * a + ((bg >>> (8 * c)) & 255) * (1 - a); } return o; }
export function stripOf({ w, h, frames }, n = 12, cols = 6) {
  let x0 = w, x1 = 0, y0 = h, y1 = 0;
  for (const f of frames) for (let i = 0; i < w * h; i++) if (f.color[i] >>> 24 >= FAINT) { const x = i % w, y = (i / w) | 0; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < x0) { x0 = y0 = 0; x1 = w - 1; y1 = h - 1; }
  const cw = x1 - x0 + 5, ch = y1 - y0 + 5, W = cw * cols, H = ch * Math.ceil(n / cols), out = new Uint8ClampedArray(W * H * 4), bg = 0xff2e4a2c;
  for (let k = 0; k < n; k++) {
    const f = frames[Math.min(frames.length - 1, Math.floor((k + 0.5) / n * frames.length))], pic = onGrass({ w, h, ...f }, bg);
    const gx = (k % cols) * cw, gy = Math.floor(k / cols) * ch;
    for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
      const sx = x + x0 - 2, sy = y + y0 - 2, d = ((gy + y) * W + gx + x) * 4, inn = sx >= 0 && sy >= 0 && sx < w && sy < h && x < cw - 1 && y < ch - 1, q = (sy * w + sx) * 4;
      for (let c = 0; c < 3; c++) out[d + c] = inn ? pic[q + c] : 20; out[d + 3] = 255;
    }
  }
  return { png: png(W, H, out), W, H };
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].replace(/\\/g, '/').split('/').pop())) {
  const what = args[0] || 'picks';
  let names = what === 'picks' ? Object.keys(PICKS) : what === 'library' ? Object.keys(library) : what === 'game' ? Object.keys(GAME.USES).map(k => 'game:' + k) : what.endsWith('/') ? Object.keys(library).filter(k => k.startsWith(what)) : args;
  if (part) { const [i, n] = part.split('/').map(Number); names = names.filter((_, k) => k % n === i - 1); }
  const all = {};
  for (const name of names) {
    try {
      const shots = play(name); all[name] = measure(shots);
      if (strip) { mkdirSync(strip, { recursive: true }); writeFileSync(strip + '/' + name.replace(/[^a-z0-9]+/gi, '-') + '.png', stripOf(shots).png); }
      if (!json) console.log(name.padEnd(22) + Object.entries(all[name]).map(([k, v]) => k + ' ' + v).join('  '));
    } catch (e) { all[name] = { error: e.message }; console.log(name + ': ' + e.message); }
  }
  if (json) writeFileSync(json, JSON.stringify(all));
}
