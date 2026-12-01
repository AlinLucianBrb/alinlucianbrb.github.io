/* The match effects on screen: the vote (three cards and "None"; in co-op with everyone's votes and the time left) and the bar
   of what is active on this match (the map's effect first). The rules are js/content/match-effects.js and map-effects.js. */
import { MATCH_EFFECTS } from '../content/match-effects.js';
import { MAP_EFFECTS } from '../content/map-effects.js';
import { bindTip } from '../core/tooltip.js';
import { SOURCES } from '../content/sources.js';
import { boonLive, meltText } from './live-relics.js';
import { spriteImg, relicIcon } from './sprites.js';

const $ = id => document.getElementById(id);
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
let onVote = () => {}, key = '', barKey = null, melted = null, meltUntil = 0;
export const MELT_SECONDS = 5;   /* how long the Melting pot's message stays */
export const initVote = cb => { onVote = cb; };
export function resetVote() { key = ''; barKey = null; melted = null; meltUntil = 0; $('voteBox').hidden = true; $('fxToast').hidden = true; }

/* Called every frame. w: the local player's view; names: the players' names in co-op. */
export function updateVote(w, names = null) {
  const bar = [w.mapEffect || '', ...w.effects].join();
  if (bar !== barKey) { barKey = bar; drawBar(w); }
  for (const c of $('fxBar').children) if (c._badge) { const l = boonLive(w, c._id); const t = l ? l.badge : ''; if (c._badge.textContent !== t) c._badge.textContent = t; c._badge.hidden = !l; }
  meltToast(w);
  const v = w.vote, now = v && w.phase !== 'over' ? 'w' + v.wave + JSON.stringify(v.votes) + (w.coop ? Math.ceil(v.t) : '') : '';
  if (now === key) return;
  key = now;
  $('voteBox').hidden = !now;
  if (!now) return;
  const mine = v.votes[w.me.i], box = $('voteCards'); box.textContent = '';
  const map = v.kind === 'map';
  $('voteTitle').textContent = map ? 'Choose this map\'s effect' : 'Wave ' + v.wave + ' cleared: choose a boon';
  const voters = i => (w.coop ? w.players.filter(p => v.votes[p.i] === i).map(p => (names && names[p.i]) || 'Player ' + (p.i + 1)) : []);
  const card = (i, id) => {
    const e = id && (map ? MAP_EFFECTS : MATCH_EFFECTS)[id], b = el('button', 'choose votecard' + (mine === i ? ' mine' : ''));
    b.append(el('small', 'pickkey', e ? 'Key ' + (i + 1) : 'Key 0'), el('b', '', e ? e.name : 'None'));
    if (map) b.append(el('small', '', e.text));
    else if (e) {   /* boons: their own label and colour (js/content/sources.js) */
      b.classList.add('boon'); b.style.setProperty?.('--bc', SOURCES.boon.color);
      b.append(el('small', 'srctag', SOURCES.boon.label), el('small', 'good', '+ ' + e.good), el('small', 'bad', '− ' + e.bad));
    }
    const who = voters(i); if (who.length) b.append(el('small', 'who2', '✓ ' + who.join(', ')));
    b.onclick = () => onVote(i);
    box.append(b);
  };
  v.offers.forEach((id, i) => card(i, id)); if (!map) card(-1, null);
  $('voteHint').textContent = w.coop ? Math.ceil(v.t) + ' s' : '';
}

function drawBar(w) {
  const box = $('fxBar'); box.textContent = '';
  const chip = (name, lines, color, map, id) => {
    const c = el('span', 'fxchip' + (map ? ' map' : ''), name); c.style.setProperty?.('--ec', color);
    if (id) { c._id = id; c._badge = el('b', 'fxbadge'); c._badge.hidden = true; c.append(c._badge); }   /* what it is doing now (live-relics.js) */
    bindTip(c, () => { const l = id && boonLive(w, id); return { title: name, color, lines: [...lines, ...(l ? l.lines.map(text => ({ text, color: '#f2b84b' })) : [])] }; });
    box.append(c);
  };
  const m = MAP_EFFECTS[w.mapEffect];
  if (m) chip(m.name, [m.text, { text: 'This map\'s effect', color: '#ab9f8a' }], m.color, true);
  for (const id of w.effects) { const e = MATCH_EFFECTS[id]; chip(e.name, [{ text: SOURCES.boon.label + ' for the whole match', color: '#ab9f8a' }, { text: '+ ' + e.good, color: '#8be28b' }, { text: '− ' + e.bad, color: '#e5645a' }], SOURCES.boon.color, false, id); }
  box.hidden = !box.children.length;
}

/* The Melting pot's message: which relic it took, under the top bar for MELT_SECONDS (the screen's own clock). */
function meltToast(w) {
  const t = $('fxToast'), m = w.me && w.me.melted;
  if (m && m !== melted) {
    melted = m; meltUntil = Date.now() + MELT_SECONDS * 1000; t.textContent = '';
    const words = el('div', 'gt'); words.append(el('b', '', 'Melting pot'), el('span', '', meltText(m)));
    t.append(spriteImg(relicIcon(m.name), 'pix'), words); t.setAttribute('aria-label', meltText(m));
  }
  const show = Date.now() < meltUntil;
  if (t.hidden === show) t.hidden = !show;
}
