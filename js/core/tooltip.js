/* One shared tooltip, one template for every kind (relic, item, talent, hero, skill, shop, button, stat):
     title   the name, in its colour (rarity, hero, effect)
     tag     optional: one short line saying what kind of thing it is ("Uncommon relic", "Strength · Melee")
     lines   a few short effect lines; numbers are highlighted the same way everywhere (gold), numbers raised by the
             player's bonuses in green. A line is a string, { text, color } or { parts: [{ text, color, changed }] }.
             { row: { value, label, rank, of, gem }, color }: a line of a stat table (items): the number in its own
             column, the stat, then the rank as dots (rank of `of`) or the gem's name, in the line's colour.
     cost    optional: a price in gold, under the lines
     foot    optional: small grey lines for keys and hints ("Key G", "Click to equip"): a string or a list
     warn    optional: why it cannot be used now, in red
   bindTip(el, () => content) shows it on hover, focus or touch. */
let tip = null;
const ensure = () => {
  if (!tip) { tip = document.createElement('div'); tip.className = 'tip'; tip.hidden = true; document.body.append(tip); }
  return tip;
};
/* Numbers, with their sign, range, unit or multiplier: +15%, ×2.5, 13.2–22, 3s, 2/s, 1x. */
const NUM = /[+\-−×]?\d+(?:[.,]\d+)*(?:\s?[–-]\s?\d+(?:\.\d+)?)?(?:%|\/s\b|s\b|x\b)?/g;
function addText(d, text, color, changed) {
  if (color || changed) { const sp = document.createElement('span'); sp.textContent = text; if (changed) sp.className = 'up'; else sp.style.color = color; d.append(sp); return; }
  let last = 0, m; NUM.lastIndex = 0;
  while ((m = NUM.exec(text))) {
    if (m.index > last) d.append(text.slice(last, m.index));
    const n = document.createElement('span'); n.className = 'n'; n.textContent = m[0]; d.append(n); last = NUM.lastIndex;
  }
  if (last < text.length) d.append(text.slice(last));
}
const line = (cls, text) => { const d = document.createElement('div'); d.className = cls; if (text !== undefined) addText(d, text); return d; };
function statRow(d, r, color) {
  d.className = 'tl trow';
  const v = document.createElement('span'); v.className = 'tv'; v.textContent = r.value;
  const k = document.createElement('span'); k.className = 'tk'; k.textContent = r.label;
  const m = document.createElement('span'); m.className = 'tm'; if (color) m.style.color = color;
  if (r.gem) m.textContent = '◆ ' + r.gem;
  else for (let i = 0; i < (r.of || 0); i++) { const p = document.createElement('i'); p.className = i < r.rank ? 'pip on' : 'pip'; m.append(p); }   /* the rank: filled squares of `of` */
  d.append(v, k, m);
}
function render(c) {
  const t = ensure(); t.textContent = '';
  if (c.title) { const h = document.createElement('b'); h.className = 'tt'; h.textContent = c.title; if (c.color) h.style.color = c.color; t.append(h); }
  if (c.tag) { const g = document.createElement('div'); g.className = 'tg'; g.textContent = c.tag; t.append(g); }
  for (const ln of c.lines || []) {
    if (ln === '' || ln == null) continue;
    const o = typeof ln === 'string' ? { text: ln } : ln, d = line('tl');
    if (o.row) { statRow(d, o.row, o.color); t.append(d); continue; }
    if (o.parts) for (const p of o.parts) addText(d, p.text, o.color ? null : p.color, p.changed);
    else if (o.color) d.textContent = o.text;   /* a line in its own colour (a rank, a source) keeps it, numbers included */
    else addText(d, o.text);
    if (o.color) d.style.color = o.color;
    t.append(d);
  }
  if (c.cost !== undefined && c.cost !== null) { const d = line('tc'); d.textContent = c.cost + ' gold'; t.append(d); }
  for (const f of [].concat(c.foot || [])) if (f) { const d = line('tf'); d.textContent = f; t.append(d); }
  if (c.warn) { const d = line('tw'); d.textContent = c.warn; t.append(d); }
}
function place(x, y) {
  const t = ensure(); t.hidden = false;
  const r = t.getBoundingClientRect(), vw = window.innerWidth, vh = window.innerHeight;
  t.style.left = Math.max(4, Math.min(x + 14, vw - r.width - 4)) + 'px';
  t.style.top = Math.max(4, y + 16 + r.height > vh ? y - r.height - 10 : y + 16) + 'px';
}
export const hideTip = () => { if (tip) tip.hidden = true; };
/* A tooltip inside another one's element (an ability icon on a hero card): the inner one wins while the pointer is on it,
   and moving off it back onto the card shows the card's again. */
const owner = e => (e.target && e.target.closest ? e.target.closest('[data-tip]') : null);
export function bindTip(el, getContent) {
  if (el.setAttribute) el.setAttribute('data-tip', '');
  el._tipGet = getContent;
  const mine = e => { const o = owner(e); return !o || o === el; };
  const show = e => { render(getContent()); place(e.clientX || 0, e.clientY || 0); };
  el.addEventListener('pointerenter', show);
  el.addEventListener('pointerdown', e => { if (mine(e)) show(e); });
  el.addEventListener('pointermove', e => { if (tip && !tip.hidden) place(e.clientX, e.clientY); });
  el.addEventListener('click', e => setTimeout(() => { if (tip && !tip.hidden && mine(e)) render(getContent()); }, 0));
  el.addEventListener('pointerleave', e => {
    const to = e.relatedTarget && e.relatedTarget.closest ? e.relatedTarget.closest('[data-tip]') : null;
    if (to && to !== el && to._tipGet && to.contains(el)) { render(to._tipGet()); place(e.clientX || 0, e.clientY || 0); } else hideTip();
  });
  el.addEventListener('focus', () => { const r = el.getBoundingClientRect(); render(getContent()); place(r.left, r.bottom); });
  el.addEventListener('blur', hideTip);
}
/* Tapping anywhere else hides it (touch screens). */
document.addEventListener('pointerdown', e => { if (!(e.target && e.target.closest && e.target.closest('[data-tip]'))) hideTip(); });
