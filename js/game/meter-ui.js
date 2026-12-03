/* The damage meter in a match (bottom right), laid out like a raid meter (WoW's Details!): a row per hero with its face,
   a bar in its colour as long as its share of the top row, and the numbers; the rows slide when the order changes.
   The header picks what is counted (damage, damage per second, kills) and over what (this wave or the whole match). Hovering
   a row (or tapping it) opens that hero's breakdown at the mouse, like a raid meter's tooltip: by source and by damage
   type as bars, then hits, crits, biggest hit and kills; it follows the fight while it is open. The numbers come from js/engine/meter.js, turned into rows by js/game/meter-rows.js. */
import { HEROES } from '../content/data.js';
import { METER_MODES, meterRows, meterBreakdown, short } from './meter-rows.js';
import { bindTip } from '../core/tooltip.js';
import { spriteUrl, cardPicture } from './sprites.js';

/* ---- the DOM ---- */
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
const setText = (e, v) => { v = String(v); if (e._v !== v) { e._v = v; e.textContent = v; } };
const VIEW_KEY = 'tbd.meterView';
const store = () => { try { return globalThis.localStorage || null; } catch (e) { return null; } };
const view = { mode: 'damage', seg: 'match', open: -1 };   /* open: the hero whose breakdown is shown (-1: none) */
let rows = [], parts = [], ui = null, last = null, coopInfo = null, playerColors = [];

/* A bar row: [face] [bar: name ... value (small numbers)]; no rank number, the order says it. The breakdown's title row has the
   face too; its other rows have none. */
function makeRow(cls) {
  const root = el('div', 'mrow ' + cls), ico = el('span', 'mico'), img = el('img'), bar = el('span', 'mbx'), fill = el('i', 'mfill');
  const rank = el('b', 'mrk'), name = el('span', 'mnm'), val = el('span', 'mv'), main = el('span', '', ''), sub = el('small', '', '');
  img.alt = ''; img.draggable = false; ico.append(img); val.append(main, sub); bar.append(fill, rank, name, val); root.append(ico, bar);
  root.hidden = true;
  return { root, ico, img, fill, rank, name, main, sub, key: null };
}
function setBar(r, frac) { const v = +Math.max(0, Math.min(1, frac)).toFixed(4); if (r._bar !== v) { r._bar = v; r.fill.style.width = (v * 100).toFixed(2) + '%'; } }
function setSlot(r, k) { if (r._k !== k) { r._k = k; r.root.style.setProperty('--k', String(k)); } }

export function setupMeter({ onLayoutChange, maxRows, playerColors: pc }) {
  playerColors = pc || [];
  const s = store(); try { Object.assign(view, JSON.parse(s && s.getItem(VIEW_KEY) || '{}'), { open: -1 }); } catch (e) { /* keep the default */ }
  if (!METER_MODES.some(m => m.id === view.mode)) view.mode = 'damage';
  if (view.seg !== 'wave') view.seg = 'match';
  const panel = document.getElementById('meterPanel'), list = document.getElementById('meter');
  const save = () => { const st = store(); if (st) try { st.setItem(VIEW_KEY, JSON.stringify({ mode: view.mode, seg: view.seg })); } catch (e) { /* full */ } };
  const head = el('div', 'mhead'), modes = el('span', 'mtabs'), segs = el('span', 'mtabs mseg'), fold = el('button', 'mfold');
  fold.id = 'meterToggle'; fold.setAttribute('aria-expanded', 'true'); fold.type = 'button';
  const tab = (box, label, on, tip) => { const b = el('button', 'mtab', label); b.type = 'button'; b.onclick = e => { e.stopPropagation(); on(); render(); }; if (tip) bindTip(b, tip); box.append(b); return b; };
  const modeBtns = METER_MODES.map(m => tab(modes, m.label, () => { view.mode = m.id; save(); }, () => ({ title: m.label, lines: [m.tip] })));
  /* one button for the segment, like a raid meter's "current / overall": shows the one in use, a click switches */
  const segBtn = tab(segs, 'Match', () => { view.seg = view.seg === 'wave' ? 'match' : 'wave'; save(); }, () => ({ title: view.seg === 'wave' ? 'This wave' : 'Whole match',
    lines: [view.seg === 'wave' ? 'Only the wave being played (between waves: the one just played).' : 'Everything since the first wave.', { text: 'Click to switch to ' + (view.seg === 'wave' ? 'the whole match.' : 'this wave only.'), color: '#ab9f8a' }] }));
  fold.onclick = () => {
    const open = fold.getAttribute('aria-expanded') !== 'false';
    fold.setAttribute('aria-expanded', String(!open)); list.hidden = open; panel.classList.toggle('folded', open);
    onLayoutChange && onLayoutChange();
  };
  bindTip(fold, () => ({ title: 'Damage meter', lines: ['Fold or unfold the meter.'] }));
  head.append(modes, segs, fold);
  panel.textContent = ''; panel.append(head, list);
  list.textContent = '';
  const empty = el('p', 'mempty', 'No damage yet'), stage = el('div', 'mstage'), info = el('div', 'minfo');
  info.hidden = true;
  list.append(empty, stage); panel.append(info);   /* the breakdown follows the mouse (place) */
  rows = [];
  for (let k = 0; k < maxRows; k++) {
    const r = makeRow('hero'); stage.append(r.root); rows.push(r);
    const show = e => { if (r.i !== undefined && view.open !== r.i) { view.open = r.i; render(); } place(e.clientX, e.clientY); };
    r.root.addEventListener('pointerenter', show);
    r.root.addEventListener('pointerdown', show);   /* touch */
    r.root.addEventListener('pointermove', show);
    r.root.addEventListener('pointerleave', e => { if (e.pointerType !== 'touch') { view.open = -1; render(); } });
  }
  /* the breakdown: a title row, up to 5 sources and 8 damage types, a line of counts */
  const back = makeRow('mhero');
  /* touch: tapping anywhere but a row closes it */
  document.addEventListener('pointerdown', e => { if (view.open >= 0 && !(e.target && e.target.closest && e.target.closest('#meterPanel .hero'))) { view.open = -1; render(); } });
  const srcHead = el('div', 'msub', 'By source'), typeHead = el('div', 'msub', 'By damage type'), stats = el('div', 'mstats');
  parts = Array.from({ length: 13 }, () => makeRow('part'));
  info.append(back.root, srcHead, ...parts.slice(0, 5).map(p => p.root), typeHead, ...parts.slice(5).map(p => p.root), stats);
  ui = { panel, list, empty, stage, info, back, srcHead, typeHead, stats, modeBtns, segBtn };
}

const segOf = g => (view.seg === 'wave' ? g.meter.wave : g.meter);
function who(g, i) {
  const d = HEROES[i % HEROES.length], owner = (i / HEROES.length) | 0;
  const unit = g.heroes.find(h => !h.echoOf && h.type === i % HEROES.length && (h.owner || 0) === owner), def = unit ? unit.def : d;
  return { def, name: def.name + (coopInfo ? ' · ' + coopInfo.names[owner] : ''), color: coopInfo ? playerColors[owner] : def.color, nameColor: def.color };
}
/* The hero's face: the top of its portrait (or form still), centred on the figure. */
function setFace(r, def) {
  const cp = cardPicture(def);
  if (r._face === cp.name) return;
  r._face = cp.name; r.img.src = spriteUrl(cp.name);
  r.ico.classList.toggle('flip', !!cp.flip);
  r.ico.style.setProperty('--z', String(cp.size)); r.ico.style.setProperty('--f', String(cp.flip ? cp.size - cp.focus : cp.focus));
}

/* Like the tooltips (js/core/tooltip.js): below and right of the mouse, or above it when there is no room (the meter sits at the
   bottom), kept inside the window. */
let mouse = [0, 0];
function place(x, y) {
  mouse = [x, y];
  if (!ui || ui.info.hidden) return;
  const t = ui.info, r = t.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
  t.style.left = Math.max(4, Math.min(x + 14, vw - r.width - 4)) + 'px';
  t.style.top = Math.max(4, y + 16 + r.height > vh ? y - r.height - 10 : y + 16) + 'px';
}
function render() { if (last) renderMeterUI(last, coopInfo); }

export function renderMeterUI(g, coop) {
  last = g; coopInfo = coop || null;
  if (!ui) return;
  const s = segOf(g), list = meterRows(s, view.mode);
  ui.modeBtns.forEach((b, k) => b.classList.toggle('on', METER_MODES[k].id === view.mode));
  setText(ui.segBtn, view.seg === 'wave' ? 'Wave ' + (g.meter.wave.n || '') : 'Match');
  if (view.open >= 0 && !(s.totals[view.open] > 0)) view.open = -1;   /* nothing for that hero in this segment */
  if (view.open >= 0 && !list.some(x => x.i === view.open)) view.open = -1;   /* its row is gone (another mode) */
  const detail = view.open >= 0 && !ui.list.hidden;
  ui.info.hidden = !detail;
  ui.empty.hidden = list.length > 0;
  setText(ui.empty, view.mode === 'kills' ? 'No kills yet' : 'No damage yet');
  ui.stage.style.setProperty('--n', String(list.length));
  rows.forEach(r => { r.slot = -1; });
  /* a hero keeps its row element, so its bar grows and slides to its new place instead of jumping */
  const byIdx = new Map(rows.filter(r => r.i !== undefined).map(r => [r.i, r]));
  const free = rows.filter(r => r.i === undefined || !list.some(x => x.i === r.i));
  list.forEach((x, k) => {
    let r = byIdx.get(x.i);
    if (!r) {   /* a new row: appears in its place with an empty bar, which then grows */
      r = free.shift(); r.i = x.i; r._bar = null;
      r.root.style.transition = r.fill.style.transition = 'none'; r.root.hidden = false;
      setSlot(r, k); r.fill.style.width = '0'; void r.root.offsetWidth;
      r.root.style.transition = r.fill.style.transition = '';
    }
    r.slot = k;
    const w = who(g, x.i);
    if (r.root.hidden) r.root.hidden = false;
    if (r._c !== w.color) { r._c = w.color; r.root.style.setProperty('--c', w.color); }
    setFace(r, w.def);
    setText(r.name, w.name); setText(r.main, x.main); setText(r.sub, '(' + x.sub + ')');
    setSlot(r, k); setBar(r, x.bar);
  });
  for (const r of rows) { if (r.slot < 0) { r.i = undefined; if (!r.root.hidden) r.root.hidden = true; } r.root.classList.toggle('on', detail && r.i === view.open); }
  if (!detail) return;
  const i = view.open, w = who(g, i), b = meterBreakdown(s, i), back = ui.back;
  back.root.hidden = false; back.root.style.setProperty('--c', w.color); setFace(back, w.def);
  setText(back.name, w.name); setText(back.main, short(b.total)); setText(back.sub, '(' + short(b.dps) + '/s)'); setBar(back, 1);
  const fill = (list2, from, n) => { for (let k = 0; k < n; k++) {
    const p = parts[from + k], x = list2[k];
    if (!x) { p.root.hidden = true; continue; }
    p.root.hidden = false; if (p._c !== x.color) { p._c = x.color; p.root.style.setProperty('--c', x.color); }
    setText(p.rank, ''); setText(p.name, x.label); setText(p.main, x.main); setText(p.sub, '(' + x.sub + ')'); setBar(p, x.bar);
  } };
  fill(b.sources, 0, 5); fill(b.types, 5, 8);
  ui.typeHead.hidden = !b.types.length;
  setText(ui.stats, b.stats);
  place(...mouse);   /* its height may have changed */
}
