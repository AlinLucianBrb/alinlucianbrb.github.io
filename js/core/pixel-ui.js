/* Whole pixels on the screens outside a match (Dec 11; the board's rule is js/game/pixels.js). A picture drawn at 1.6x
   its size comes out with pixels of different sizes, so every picture is drawn at a whole number of the screen's (device)
   pixels per art pixel: the whole step nearest the size the screen's layout asks for ("whole steps": pictures may differ
   from each other, never inside one). Pictures asked for much smaller than their art use a smaller copy built by
   art/pixellab/build_small.py (assets/small/<name>_<2|4|8>.png).
   - Frames and textures: index.html sizes them with --px (CSS px per art pixel) and --pxn (the whole number), set here
     from the window size: 1 up to twice a 1280x720 window, 2 from 2560x1440 (or a 2x screen), and so on.
   - Window-filling paintings (the menu valley, the camp scene, the world and act maps): --cw-<name> x --ch-<name>, a
     whole step that covers the window, or nearly (BACKDROPS).
   - Pictures (img tags, and backgrounds drawn with `cover`): snapped where they are put on the page (watchPixels).
   tools/menu-fx-check.mjs uipx measures every picture on the screens. */
export const BASE = [1280, 720];
export const uiPixel = (w, h, dpr = 1) => Math.max(1, Math.floor(Math.min(w / BASE[0], h / BASE[1]) * dpr + 1e-6));

/* The window-filling paintings: their art size (the menu valley is stored with 4x4 blocks, so its art is 458x256). */
export const BACKDROPS = { menu: [458, 256], scene: [1600, 900], world: [688, 384], zone: [458, 256] };
/* The whole step that fills a W x H window with a w x h painting: the step that covers it, unless that crops more
   than COVER_OVER; then the nearest step, with a thin margin. */
export const COVER_OVER = 1.2;
export function coverStep(w, h, W, H, dpr = 1) {
  const r = Math.max(W / w, H / h) * dpr, up = Math.max(1, Math.ceil(r - 1e-6));
  return up / r <= COVER_OVER ? up : Math.max(1, Math.round(r));
}

/* The smaller copies the build makes: which pictures have them, and how much smaller. */
export const SMALL = [[/^assets\/(portrait_[a-z0-9_]+)\.png$/, [2, 4, 8]], [/^assets\/((?:item|level|zone)_[a-z0-9_]+)\.png$/, [2, 4]]];
export const smallOf = src => { for (const [re, ds] of SMALL) { const m = re.exec(src); if (m) return { name: m[1], ds }; } return null; };
export const smallSrc = (name, d) => 'assets/small/' + name + '_' + d + '.png';

/* How to draw a natW x natH picture that the layout wants wantW x wantH (fit: 'width', 'cover' or 'contain'): which copy
   (d: 1 = the picture itself) and how many device pixels per art pixel (n). The picture itself unless it would come out
   much bigger than wanted (SHRINK); then the least-shrunk copy that does not, so a copy is never blown up. */
export const SHRINK = 0.75;
export function pickStep(natW, natH, wantW, wantH, fit = 'width', dpr = 1, ds = []) {
  let best = null;
  for (const d of [1, ...ds.slice().sort((a, b) => a - b)]) {
    const w = natW / d, h = natH / d;
    if (d > 1 && (w < 8 || h < 8 || w !== Math.round(w))) break;
    const r = (fit === 'cover' ? Math.max(wantW / w, wantH / h) : fit === 'contain' ? Math.min(wantW / w, wantH / h) : wantW / w) * dpr;
    const n = Math.max(1, Math.round(r));
    best = { d, n, w: w * n / dpr, h: h * n / dpr };
    if (r >= SHRINK) break;
  }
  return best;
}

export function applyUiPixel(win = globalThis) {
  const doc = win.document, root = doc && doc.documentElement;
  if (!root || !root.style) return 1;
  const dpr = win.devicePixelRatio || 1, W = win.innerWidth || BASE[0], H = win.innerHeight || BASE[1], p = uiPixel(W, H, dpr);
  root.style.setProperty('--px', p / dpr + 'px'); root.style.setProperty('--pxn', String(p));
  for (const [k, [w, h]] of Object.entries(BACKDROPS)) {
    const n = coverStep(w, h, W, H, dpr);
    root.style.setProperty('--cw-' + k, w * n / dpr + 'px'); root.style.setProperty('--ch-' + k, h * n / dpr + 'px');
  }
  return p;
}

/* ---- Snapping the pictures on the page (browser only). An img gets its size (and maybe a smaller copy) once, from the
   size its CSS gives it; a resize measures again. Backgrounds drawn with `cover` get a whole-step background-size. */
const ASSET = /(?:^|\/)(assets\/[^")]+\.png)/;
const sizes = new Map();
const natural = src => sizes.get(src) || (sizes.set(src, new Promise(ok => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok(null); i.src = src; })), sizes.get(src));

/* Pictures of one row (the same class, the same box, the same parent): one step for all, from their average size, so a
   row of icons does not come out at 2x and 3x side by side. items: [{key, r}] (r: wanted size / art size); returns the r
   each should use. */
export function shareSteps(items) {
  const sum = new Map();
  for (const it of items) { const g = sum.get(it.key) || [0, 0]; g[0] += it.r; g[1]++; sum.set(it.key, g); }
  return items.map(it => { const g = sum.get(it.key); return g[0] / g[1]; });
}

function measureImg(img) {
  const own = img.dataset.pxSrc, src = img.getAttribute('src') || '';
  if (own && src === img.dataset.pxSet) return null;   /* done, and still showing what we put there */
  const m = ASSET.exec(src); if (!m) return null;
  const orig = m[1];
  if (!img.complete || !img.naturalWidth) { img.addEventListener('load', () => schedule(), { once: true }); return null; }
  const w = img.offsetWidth, h = img.offsetHeight; if (!w || !h) return null;   /* hidden for now: next time */
  const cs = getComputedStyle(img), fit = cs.objectFit === 'cover' || cs.objectFit === 'contain' ? cs.objectFit : 'width';
  const natW = own === orig ? +img.dataset.pxW : img.naturalWidth, natH = own === orig ? +img.dataset.pxH : img.naturalHeight;
  /* A picture that fills its box (an ability icon under its cooldown sweep, a slot): the box takes the new size too, so
     what sits over the picture still covers exactly the picture. */
  const abs = cs.position === 'absolute', box = img.parentElement;
  const fills = !!box && !abs && !box.dataset.pxBox && Math.abs(box.clientWidth - w) <= 1 && Math.abs(box.clientHeight - h) <= 1;
  const key = fit + '|' + img.className + '|' + (box ? box.className : '') + '|' + h;   /* a row: the same height */
  const mg = ['Top', 'Right', 'Bottom', 'Left'].map(k => parseFloat(cs['margin' + k]) || 0);
  const bs = fills ? getComputedStyle(box) : null, bmg = bs ? ['Top', 'Right', 'Bottom', 'Left'].map(k => parseFloat(bs['margin' + k]) || 0) : null;
  return { img, src, orig, w, h, fit, natW, natH, abs, box, fills, key, mg, bmg, bw: box ? box.offsetWidth : 0, bh: box ? box.offsetHeight : 0, f: parseFloat(cs.getPropertyValue('--f')) || natW / 2, r: w / natW };
}

function applyImg(j, s) {
  const { img, src, orig, w, h, natW, natH, abs, box, fills } = j, sm = smallOf(orig);
  const next = s.d > 1 ? src.replace(orig, smallSrc(sm.name, s.d)) : src;
  Object.assign(img.dataset, { pxSrc: orig, pxW: natW, pxH: natH, pxSet: next });
  if (next !== src) img.setAttribute('src', next);
  for (const [k, v] of [['width', s.w + 'px'], ['height', s.h + 'px'], ['max-width', 'none'], ['max-height', 'none'], ['min-width', s.w + 'px'], ['min-height', s.h + 'px'], ['flex-shrink', '0'], ['image-rendering', 'pixelated']]) img.style.setProperty(k, v, 'important');
  /* A picture placed inside a frame by its own numbers (a portrait cropped to the face): it stays on the same point of
     the art (--f across, its top), so the face does not slide. */
  if (abs) img.style.setProperty('translate', j.f * (w - s.w) / natW + 'px 0px');
  /* Any other picture keeps the space the layout gave it, centred in it, so labels, rows and grids stay put. */
  else if (!fills) {
    const dx = (w - s.w) / 2, dy = (h - s.h) / 2;
    ['top', 'right', 'bottom', 'left'].forEach((k, i) => img.style.setProperty('margin-' + k, j.mg[i] + (i % 2 ? dx : dy) + 'px', 'important'));
  }
  if (fills) {
    box.dataset.pxBox = '1';
    box.style.setProperty('width', j.bw + s.w - w + 'px', 'important'); box.style.setProperty('height', j.bh + s.h - h + 'px', 'important');
    box.style.setProperty('box-sizing', 'border-box', 'important');
    const dx = (w - s.w) / 2, dy = (h - s.h) / 2;   /* and keeps its place in the layout */
    ['top', 'right', 'bottom', 'left'].forEach((k, i) => box.style.setProperty('margin-' + k, j.bmg[i] + (i % 2 ? dx : dy) + 'px', 'important'));
  }
}

function snapImgs(imgs, dpr) {
  const jobs = [...imgs].map(measureImg).filter(Boolean);   /* every size read first, then every change */
  const rs = shareSteps(jobs.filter(j => j.fit === 'width'));
  let k = 0;
  const steps = jobs.map(j => {
    const sm = smallOf(j.orig), r = j.fit === 'width' ? rs[k++] : 0;
    return j.fit === 'width' ? pickStep(j.natW, j.natH, j.natW * r, j.natH * r, 'width', dpr, sm ? sm.ds : []) : pickStep(j.natW, j.natH, j.w, j.h, j.fit, dpr, sm ? sm.ds : []);
  });
  jobs.forEach((j, i) => { if (steps[i]) applyImg(j, steps[i]); });
}

async function snapBg(el, dpr) {
  const cs = getComputedStyle(el), imgs = cs.backgroundImage.split(/,(?![^(]*\))/), bs = cs.backgroundSize.split(/,(?![^(]*\))/).map(x => x.trim());
  const i = imgs.findIndex(x => ASSET.test(x)); if (i < 0) return;
  const want = (el.dataset.pxBgFit || bs[i] || '').trim(); if (want !== 'cover') return;
  const src = el.dataset.pxBgSrc || ASSET.exec(imgs[i])[1], nat = await natural(src); if (!nat) return;
  const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
  const key = Math.round(r.width) + 'x' + Math.round(r.height); if (el.dataset.pxBgBox === key) return; el.dataset.pxBgBox = key;
  const sm = smallOf(src), s = pickStep(nat[0], nat[1], r.width, r.height, 'cover', dpr, sm ? sm.ds : []);
  el.dataset.pxBgFit = 'cover'; el.dataset.pxBgSrc = src;
  if (el.dataset.pxBgOwn === undefined) el.dataset.pxBgOwn = el.style.backgroundImage;   /* the screen's own, put back on a resize */
  if (s.d > 1) { const parts = imgs.slice(); parts[i] = 'url("' + smallSrc(sm.name, s.d) + '")'; el.style.backgroundImage = parts.join(','); }
  el.style.setProperty('image-rendering', 'pixelated');
  const out = bs.slice(); while (out.length < imgs.length) out.push(out[out.length - 1] || 'auto'); out[i] = s.w + 'px ' + s.h + 'px';
  el.style.backgroundSize = out.join(', ');
}

let queued = false, all = false;
const BG = 'h1, .acpic, .acbpic, [data-px-bg]';
function scan() {
  queued = false;
  const dpr = globalThis.devicePixelRatio || 1, doc = globalThis.document;
  if (all) {   /* the window changed size: measure again from the CSS sizes */
    all = false;
    for (const box of doc.querySelectorAll('[data-px-box]')) { delete box.dataset.pxBox; for (const k of ['width', 'height', 'box-sizing', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left']) box.style.removeProperty(k); }
    for (const img of doc.querySelectorAll('img[data-px-src]')) { delete img.dataset.pxSet; for (const k of ['width', 'height', 'max-width', 'max-height', 'min-width', 'min-height', 'flex-shrink', 'translate', 'margin-top', 'margin-right', 'margin-bottom', 'margin-left']) img.style.removeProperty(k); }
    for (const el of doc.querySelectorAll('[data-px-bg-fit]')) { el.style.backgroundSize = ''; el.style.backgroundImage = el.dataset.pxBgOwn || ''; delete el.dataset.pxBgBox; delete el.dataset.pxBgOwn; }
  }
  snapImgs(doc.querySelectorAll('img'), dpr);
  for (const el of doc.querySelectorAll(BG)) snapBg(el, dpr);
}
export function schedule(resized = false) {
  all = all || resized;
  if (!queued && globalThis.requestAnimationFrame) { queued = true; requestAnimationFrame(scan); }
}
/* Start watching: every change to the page (new screens, tabs shown) and every resize snaps what is new. */
export function watchPixels(win = globalThis) {
  if (!win.MutationObserver || !win.document) return;
  new win.MutationObserver(() => schedule()).observe(win.document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'src'] });
  win.addEventListener('resize', () => { applyUiPixel(win); schedule(true); });
  schedule();
}
