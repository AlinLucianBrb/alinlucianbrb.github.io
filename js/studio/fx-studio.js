/* The effects studio (studio.html, Dec 21): one effect at a time, apart from the game, so a small change to an effect is
   seen in seconds instead of through a match ("we don't need to interact with the whole game if we want to make just some
   small changes, especially for the effects").
   - Any effect the game uses (pixelfx.js USES) or any effect module (MODS), looping, at the size it has on the board
     (its drawScale, in board pixels: 80 a tile), zoomed by a whole number.
   - Its options (meta.options) as sliders, boxes and text, changed live; a Copy button puts the key and the changed values
     on the clipboard, to paste to Claude.
   - Up to 3 panes side by side to compare (an effect he likes next to a new one, or two versions of one).
   - Reload code: re-reads the effect files from disk, keeping everything set here (it lives in the address, #...).
   It only reads js/game/pixelfx.js and the effect modules: no match, no engine, no account. */
import { MODS, USES, drawScale } from '../game/pixelfx.js';
import { createFrame, clearFrame, createFx } from '../vendor/pixelfx/core/index.js';
import { toPicture } from '../game/picture.js';
import { ART_PX } from '../game/pixels.js';

const TILE = 80;                                   /* board px a tile */
const DUMMY = { src: 'assets/anim_orc_walk.png', frame: 160, foot: [72, 155], height: 130, tiles: 1.4 };   /* sprites.js grunt */
const $ = id => document.getElementById(id);

/* ---- what can be shown: game uses first (they carry the size the game draws them at), then bare modules ---- */
const KEYS = [...Object.keys(USES).sort(), ...Object.keys(MODS).filter(k => !Object.values(USES).some(u => u.effect === k)).sort()];
$('keys').innerHTML = KEYS.map(k => `<option value="${k}">${USES[k] ? USES[k].effect : 'module'}</option>`).join('');
/* the whole pixelfx library, when its clone is in pixel-effects/ (ignored by git): keys 'lib/<kind>/<name>', loaded on
   demand, to compare a library effect with ours (Dec 21: "put the frost breath next to it") */
const LIB = {};
const loadLib = async key => { if (!key.startsWith('lib/') || LIB[key]) return; try { LIB[key] = await import('/pixel-effects/pixelfx/fx/' + key.slice(4) + '.js'); } catch (e) { console.error(e); } };
const modOf = key => key.startsWith('lib/') ? LIB[key] : USES[key] ? MODS[USES[key].effect] : MODS[key];
const boardK = key => USES[key] ? drawScale(key) * ART_PX : 1;   /* board px per effect px */

/* ---- state, kept in the address so "Reload code" keeps it ---- */
const saved = (() => { try { return JSON.parse(decodeURIComponent(location.hash.slice(1)) || '{}'); } catch (e) { return {}; } })();
const S = { speed: 1, zoom: 2, ground: '#2c4a2e', dummy: true, grid: false, playing: true, panes: [{ key: 'fireJet', opts: {} }], ...saved };
const save = () => history.replaceState(null, '', '#' + encodeURIComponent(JSON.stringify({ ...S, panes: panes.map(p => ({ key: p.key, opts: p.opts, pan: p.pan })) })));

const enemy = new Image(); enemy.src = DUMMY.src;
let panes = [], T = 0;   /* T: the shared clock, so compared panes run in step */

function makePane(cfg) {
  const el = document.createElement('div'); el.className = 'pane';
  el.innerHTML = `<div class="top"><input list="keys" placeholder="effect: type to search" value="${cfg.key}"><button class="copy">Copy</button><button class="reset">Reset</button><button class="close">✕</button></div>
    <div class="view"><canvas></canvas></div><div class="opts"></div><div class="info"><span class="what"></span><span class="len"></span></div>`;
  $('panes').append(el);
  const p = { el, key: cfg.key, opts: { ...cfg.opts }, pan: cfg.pan || [0, 0], fx: null, frame: null, pic: null, off: document.createElement('canvas'), born: 0 };
  const pick = el.querySelector('input[list]');
  pick.addEventListener('change', async () => { await loadLib(pick.value); if (modOf(pick.value)) { p.key = pick.value; p.opts = {}; build(p); save(); } });
  el.querySelector('.copy').onclick = () => {
    const text = `${p.key} ${JSON.stringify(p.opts)}  (studio: speed x${S.speed})`;
    navigator.clipboard?.writeText(text); el.querySelector('.copy').textContent = 'Copied'; setTimeout(() => el.querySelector('.copy').textContent = 'Copy', 900);
  };
  el.querySelector('.reset').onclick = () => { p.opts = {}; build(p); save(); };
  el.querySelector('.close').onclick = () => { if (panes.length > 1) { el.remove(); panes = panes.filter(q => q !== p); save(); } };
  /* drag the picture to move it in its pane (Dec 21: "when I click on the animation, I can drag it"); double-click puts it back */
  const cv = el.querySelector('canvas');
  cv.style.cursor = 'grab';
  cv.addEventListener('pointerdown', e => {
    cv.setPointerCapture(e.pointerId); cv.style.cursor = 'grabbing';
    const x0 = e.clientX, y0 = e.clientY, [px, py] = p.pan, k = cv.width / cv.getBoundingClientRect().width;
    const move = m => { p.pan = [Math.round(px + (m.clientX - x0) * k), Math.round(py + (m.clientY - y0) * k)]; };
    const up = () => { cv.removeEventListener('pointermove', move); cv.style.cursor = 'grab'; save(); };
    cv.addEventListener('pointermove', move); cv.addEventListener('pointerup', up, { once: true });
  });
  cv.addEventListener('dblclick', () => { p.pan = [0, 0]; save(); });
  panes.push(p); build(p); return p;
}

/* the options, from the module's own defaults: a number gets a slider, true/false a box, anything else a text field */
function build(p) {
  const mod = modOf(p.key), box = p.el.querySelector('.opts'); box.innerHTML = '';
  if (!mod) { p.el.querySelector('.what').textContent = 'no such effect: ' + p.key; p.fx = null; return; }
  const defs = mod.meta.options || {};
  for (const [name, def] of Object.entries(defs)) {
    if (name === 'box') continue;
    const val = name in p.opts ? p.opts[name] : def, row = [];
    const lab = document.createElement('label'); lab.textContent = name; row.push(lab);
    const set = v => { if (JSON.stringify(v) === JSON.stringify(def)) delete p.opts[name]; else p.opts[name] = v; restart(p); save(); };
    if (typeof def === 'number') {
      const top = Math.max(1, Math.abs(def) * 3), step = Number.isInteger(def) && Math.abs(def) >= 3 ? 1 : top / 300;
      const r = Object.assign(document.createElement('input'), { type: 'range', min: Math.min(0, def * 3), max: top, step, value: val });
      const n = Object.assign(document.createElement('input'), { type: 'number', step, value: val });
      r.oninput = () => { n.value = r.value; set(+r.value); }; n.onchange = () => { r.value = n.value; set(+n.value); };
      row.push(r, n);
    } else if (typeof def === 'boolean') {
      const c = Object.assign(document.createElement('input'), { type: 'checkbox', checked: !!val }); c.onchange = () => set(c.checked);
      row.push(c, document.createElement('span'));
    } else {
      const t = Object.assign(document.createElement('input'), { type: 'text', value: JSON.stringify(val) });
      t.onchange = () => { try { set(JSON.parse(t.value)); t.style.borderColor = ''; } catch (e) { t.style.borderColor = '#c44'; } };
      row.push(t);
    }
    box.append(...row);
  }
  p.el.querySelector('.what').textContent = (USES[p.key] ? USES[p.key].effect + ' · ' : '') + mod.meta.name + ' · ' + boardK(p.key) + ' board px a pixel';
  p.el.querySelector('.len').textContent = (mod.meta.duration || 1).toFixed(2) + ' s' + (mod.meta.loop ? ' · loops' : '');
  restart(p);
}
function restart(p) {
  const mod = modOf(p.key); if (!mod) return;
  /* room all round (Dec 21: the fire jet and the chain bolt were cut off): in a match the game hands long effects a bigger
     box; here every effect gets at least ROOM px each way from its origin */
  const [w0, h0] = mod.meta.size, [ox0, oy0] = mod.meta.origin, ROOM = 260;
  const ox = Math.max(ox0, ROOM), oy = Math.max(oy0, ROOM), w = ox + Math.max(w0 - ox0, ROOM), h = oy + Math.max(h0 - oy0, ROOM);
  p.origin = [ox, oy]; p.frame = createFrame(w, h); p.off.width = w; p.off.height = h; p.pic = p.off.getContext('2d').createImageData(w, h);
  try { p.fx = createFx(mod, { x: ox, y: oy, ...p.opts }); p.err = null; } catch (e) { p.fx = null; p.err = e; console.error(e); }
  p.born = T; p.age = 0;
}

/* ---- drawing ---- */
function drawPane(p) {
  const cv = p.el.querySelector('canvas'), r = cv.getBoundingClientRect(), W = Math.round(r.width), H = Math.round(r.height);
  if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
  const g = cv.getContext('2d'); g.imageSmoothingEnabled = false;
  g.fillStyle = S.ground; g.fillRect(0, 0, W, H);
  const z = +S.zoom, cx = Math.round(W / 2) + p.pan[0], cy = Math.round(H * 0.55) + p.pan[1];
  if (S.grid) { g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; const s = TILE * z; for (let x = cx % s; x < W; x += s) { g.beginPath(); g.moveTo(x + 0.5, 0); g.lineTo(x + 0.5, H); g.stroke(); } for (let y = cy % s; y < H; y += s) { g.beginPath(); g.moveTo(0, y + 0.5); g.lineTo(W, y + 0.5); g.stroke(); } }
  const mod = modOf(p.key), body = USES[p.key] && USES[p.key].lift === 'body';
  const feetY = cy + (body ? Math.round(DUMMY.tiles * TILE * 0.5) * z : 0);   /* an effect on a body sits at its middle */
  if (S.dummy && enemy.complete && enemy.naturalWidth) {
    const k = DUMMY.tiles * TILE / DUMMY.height * z;
    g.globalAlpha = 0.9; g.drawImage(enemy, 0, 0, DUMMY.frame, DUMMY.frame, Math.round(cx - DUMMY.foot[0] * k), Math.round(feetY - DUMMY.foot[1] * k), Math.round(DUMMY.frame * k), Math.round(DUMMY.frame * k)); g.globalAlpha = 1;
  }
  if (p.err) { g.fillStyle = '#f88'; g.font = '13px monospace'; g.fillText(String(p.err.message || p.err).slice(0, 120), 8, 20); return; }
  if (!p.fx || !mod) return;
  clearFrame(p.frame); try { p.fx.draw(p.frame, 'back'); p.fx.draw(p.frame, 'front'); } catch (e) { p.err = e; console.error(e); return; }
  p.pic.data.fill(0); toPicture(p.frame, p.pic.data); p.off.getContext('2d').putImageData(p.pic, 0, 0);
  const k = boardK(p.key) * z, [ox, oy] = p.origin;
  g.drawImage(p.off, Math.round(cx - ox * k), Math.round(cy - oy * k), p.frame.w * k, p.frame.h * k);
}

/* ---- the clock: every pane advances in fixed 1/60 s steps, and starts over a moment after it ends ---- */
const DT = 1 / 60, REST = 0.35;
function advance(dt) {
  for (const p of panes) {
    if (!p.fx) continue;
    const mod = modOf(p.key), len = mod.meta.loop ? Infinity : (mod.meta.duration || 1);
    for (let left = dt; left > 1e-9; left -= DT) { const s = Math.min(DT, left); try { p.fx.update(s); } catch (e) { p.err = e; p.fx = null; console.error(e); break; } p.age += s; }
    if (p.fx && (p.age >= len + REST || (p.fx.done && p.fx.done() && p.age >= len))) restart(p);
  }
  T += dt;
}
const longest = () => Math.max(...panes.map(p => (modOf(p.key) || { meta: {} }).meta.duration || 1));
function scrub(sec) { for (const p of panes) { restart(p); } T = 0; advance(Math.max(0, sec)); }

let last = performance.now(), acc = 0;
function loop(now) {
  const real = Math.min(0.1, (now - last) / 1000); last = now;
  if (S.playing) { acc += real * S.speed; const n = Math.floor(acc / DT); if (n) { advance(n * DT); acc -= n * DT; } }
  for (const p of panes) drawPane(p);
  const age = panes[0] ? panes[0].age || 0 : 0; $('clock').textContent = age.toFixed(2) + ' s';
  if (S.playing) $('time').value = Math.round(Math.min(1, age / longest()) * 1000);
  requestAnimationFrame(loop);
}

/* ---- controls ---- */
const setPlaying = on => { S.playing = on; $('play').textContent = on ? 'Pause' : 'Play'; $('play').classList.toggle('on', on); save(); };
$('play').onclick = () => setPlaying(!S.playing);
$('step').onclick = () => { setPlaying(false); advance(DT); };
$('speed').value = String(S.speed); $('speed').onchange = e => { S.speed = +e.target.value; save(); };
$('zoom').value = String(S.zoom); $('zoom').onchange = e => { S.zoom = +e.target.value; save(); };
$('ground').value = S.ground; $('ground').onchange = e => { S.ground = e.target.value; save(); };
$('dummy').checked = S.dummy; $('dummy').onchange = e => { S.dummy = e.target.checked; save(); };
$('grid').checked = S.grid; $('grid').onchange = e => { S.grid = e.target.checked; save(); };
$('time').oninput = e => { setPlaying(false); scrub(+e.target.value / 1000 * longest()); };
$('add').onclick = () => { if (panes.length < 3) { makePane({ key: panes.at(-1).key, opts: { ...panes.at(-1).opts } }); save(); } };
$('reload').onclick = () => { save(); location.reload(); };
addEventListener('keydown', e => {
  if (e.target.tagName === 'INPUT' && e.target.type !== 'range' && e.target.type !== 'checkbox') return;
  if (e.code === 'Space') { e.preventDefault(); setPlaying(!S.playing); }
  else if (e.code === 'ArrowRight') { setPlaying(false); advance(DT); }
  else if (e.key === 'r' || e.key === 'R') { save(); location.reload(); }
});

/* ---- live: when Claude saves an effect file, the studio reloads by itself (Dec 21: "I'm looking at the effects and I
   say: this might need bigger sparks, and you modify them as I look"). Only from a local server (its folder listing). ---- */
const WATCH = ['js/game/fx/', 'js/game/', 'js/studio/'], stamps = new Map();
async function files() {
  const out = [];
  for (const dir of WATCH) {
    try { const html = await (await fetch(dir, { cache: 'no-store' })).text(); for (const m of html.matchAll(/href="([\w.-]+\.js)"/g)) out.push(dir + m[1]); } catch (e) { /* not a local server */ }
  }
  return out;
}
async function watch() {
  const list = await files(); if (!list.length) return;
  $('reload').title += ' · live: reloads by itself when an effect file changes';
  setInterval(async () => {
    for (const f of list) {
      let t; try { t = (await fetch(f, { method: 'HEAD', cache: 'no-store' })).headers.get('last-modified'); } catch (e) { continue; }
      if (stamps.has(f) && stamps.get(f) !== t) { save(); location.reload(); return; }
      stamps.set(f, t);
    }
  }, 1000);
}
if (/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) watch();

for (const c of S.panes) await loadLib(c.key);
(async () => {   /* the library's effects in the search list, from the clone's folders */
  try {
    const kinds = [...(await (await fetch('/pixel-effects/pixelfx/fx/', { cache: 'no-store' })).text()).matchAll(/href="([\w-]+)\/"/g)].map(m => m[1]);
    const names = [];
    for (const k of kinds) for (const m of (await (await fetch('/pixel-effects/pixelfx/fx/' + k + '/', { cache: 'no-store' })).text()).matchAll(/href="([\w-]+)\.js"/g)) if (!m[1].startsWith('_')) names.push('lib/' + k + '/' + m[1]);
    $('keys').insertAdjacentHTML('beforeend', names.map(k => `<option value="${k}">library</option>`).join(''));
  } catch (e) { /* no clone */ }
})();
for (const c of S.panes) makePane(c);
setPlaying(S.playing);
requestAnimationFrame(loop);
export const _studio = { panes, KEYS };   /* for checks (tools/) */
