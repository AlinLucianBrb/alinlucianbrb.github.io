/* The relic book: every relic a player can get in a match (and the boons), so players can see what they can build toward and
   hunt for. The whole window: kinds as tabs along the top, then filters (a hero: what helps it; a damage type: what is about
   it) and the order, then the cards, a page at a time (as many as fit: no scroll bar). The entries and their tags come from
   js/game/relic-book.js; the colours and labels of each kind from js/content/sources.js. */
import { bus } from '../core/bus.js';
import { bindTip } from '../core/tooltip.js';
import { HEROES, RARITIES } from '../content/data.js';
import { SOURCES } from '../content/sources.js';
import { DAMAGE_TYPES, DAMAGE_LABEL } from '../content/combat.js';
import { LEGENDARIES } from '../content/legendaries.js';
import { spriteImg, relicIcon, ultRelicIcon, heroPortrait } from '../game/sprites.js';
import { bookEntries, filterBook, KINDS } from '../game/relic-book.js';
import { el } from './loadout.js';

const $ = id => document.getElementById(id);
const KIND = {
  relic: { ...SOURCES.relic, color: '#e8d9b0', tab: 'Relics', about: 'Bought with gold in a match, as Common, Uncommon, Rare or Epic. Copies add up.' },
  legendary: { ...SOURCES.legendary, tab: 'Legendary', about: 'A rare relic offer (about 1 in 100, more with relic luck). Never twice in a match.' },
  ultimate: { ...SOURCES.ultimate, tab: 'Ultimate', about: 'Free after the middle boss: one card for each of your evolved heroes. It pushes that form in its role.' },
  boon: { ...SOURCES.boon, tab: 'Boons', about: 'Voted for after waves 15, 30 and 45 (from act 4). The whole match, a good and a bad side.' }
};
const SORTS = [['kind', 'Book order'], ['group', 'By group'], ['name', 'By name']];
let bound = false, entries = null, view = { kind: 'all', hero: null, type: null, sort: 'kind' }, page = 0;

const heroName = id => HEROES.find(h => h.id === id).name;
function iconOf(e) {
  if (e.icon.relic) return relicIcon(e.icon.relic);
  if (e.icon.ultimate) return ultRelicIcon(LEGENDARIES[e.icon.ultimate]);
  return e.icon.sprite;
}

/* One card: icon, name, its kind (coloured), what it does, then who it helps and the damage types it is about. */
function card(e) {
  const k = KIND[e.kind], c = el('div', 'rbcard'); c.style.setProperty('--rc', k.color);
  const head = el('div', 'rbhead'), names = el('div', 'rbnames');
  names.append(el('b', '', e.name), el('small', 'rbkind', k.label + (e.kind === 'ultimate' ? ' · ' + e.group : e.group && e.group !== 'Stats' ? ' · ' + e.group : '')));
  head.append(spriteImg(iconOf(e), 'pix rbico'), names);
  c.append(head, el('small', 'rbdesc', e.desc));
  if (e.bad) c.append(el('small', 'rbbad', e.bad));
  const foot = el('div', 'rbfoot');
  if (e.kind === 'ultimate') foot.append(el('small', 'rbwho', e.form + ' (' + heroName(e.heroes[0]) + ') · ' + (e.slot === 'attack' ? 'basic attack' : 'ultimate')));
  else if (e.all) foot.append(el('small', 'rbwho', e.kind === 'boon' ? 'Everyone in the match' : 'Your whole team'));
  else if (e.heroes.length === HEROES.length) foot.append(el('small', 'rbwho', 'Every hero'));
  else for (const id of e.heroes) { const f = spriteImg(heroPortrait(id), 'pix rbhero'); bindTip(f, () => ({ title: heroName(id), lines: ['Helps the ' + heroName(id) + ' and its forms'] })); foot.append(f); }
  for (const t of e.types) { const i = spriteImg('icon_dmg_' + t, 'pix rbtype'); bindTip(i, () => ({ title: DAMAGE_LABEL[t] + ' damage', lines: [e.kind === 'legendary' ? 'Offered when a hero deals ' + DAMAGE_LABEL[t] + ' damage' : 'About ' + DAMAGE_LABEL[t] + ' damage'] })); foot.append(i); }
  c.append(foot);
  bindTip(c, () => ({ title: e.name, color: k.color, lines: [{ text: k.label, color: k.color }, e.desc, ...(e.bad ? [{ text: e.bad, color: '#ff9d8a' }] : []),
    ...(e.kind === 'relic' ? [{ text: 'Shown at Common. ' + RARITIES.slice(1).map(r => r.name + ' ×' + r.mult).join(', ') + '.', color: '#ab9f8a' }] : []),
    { text: k.about, color: '#ab9f8a' }] }));
  return c;
}

/* The filter row: a button per hero and per damage type (click again to clear), and the order. */
function filters() {
  const box = $('rbFilters'); box.textContent = '';
  const heroes = el('div', 'rbgroup'); heroes.append(el('small', 'rblabel', 'Helps'));
  for (const h of HEROES) {
    const b = el('button', 'rbchip' + (view.hero === h.id ? ' on' : '')); b.append(spriteImg(heroPortrait(h.id), 'pix'));
    b.style.setProperty('--hc', h.color); b.setAttribute('aria-label', h.name);
    bindTip(b, () => ({ title: h.name, lines: [view.hero === h.id ? 'Click to show every hero again' : 'Show what helps the ' + h.name + ' and its forms'] }));
    b.onclick = () => { view.hero = view.hero === h.id ? null : h.id; page = 0; render(); };
    heroes.append(b);
  }
  const types = el('div', 'rbgroup'); types.append(el('small', 'rblabel', 'Damage'));
  for (const t of DAMAGE_TYPES) {
    if (!entries.some(e => e.types.includes(t))) continue;   /* a type no relic is about */
    const b = el('button', 'rbchip type' + (view.type === t ? ' on' : '')); b.append(spriteImg('icon_dmg_' + t, 'pix')); b.setAttribute('aria-label', DAMAGE_LABEL[t]);
    bindTip(b, () => ({ title: DAMAGE_LABEL[t], lines: [view.type === t ? 'Click to show every damage type again' : 'Show what is about ' + DAMAGE_LABEL[t] + ' damage'] }));
    b.onclick = () => { view.type = view.type === t ? null : t; page = 0; render(); };
    types.append(b);
  }
  const sorts = el('div', 'rbgroup');
  for (const [id, label] of SORTS) { const b = el('button', 'rbsort' + (view.sort === id ? ' on' : ''), label); b.onclick = () => { view.sort = id; page = 0; render(); }; sorts.append(b); }
  box.append(heroes, types);
  const order = $('rbSorts'); order.textContent = ''; order.append(sorts);   /* by the pager, so the filter row fits narrow windows */
}

/* How many cards fit in the body: whole rows and columns of the card size. */
function perPage() {
  const b = $('rbBody'), cols = Math.max(1, Math.floor((b.clientWidth + 10) / 290)), rows = Math.max(1, Math.floor((b.clientHeight + 10) / 146));
  b.style.setProperty('--cols', cols); b.style.setProperty('--rows', rows);
  return cols * rows;
}

function render() {
  const tabs = $('rbTabs'); tabs.textContent = '';
  for (const k of ['all', ...KINDS]) {
    const n = k === 'all' ? entries.length : entries.filter(e => e.kind === k).length;
    const b = el('button', view.kind === k ? 'on' : '', (k === 'all' ? 'All' : KIND[k].tab) + ' ' + n);
    if (k !== 'all') b.style.setProperty('--kc', KIND[k].color);
    b.onclick = () => { view.kind = k; page = 0; render(); };
    tabs.append(b);
  }
  filters();
  const list = filterBook(entries, view), body = $('rbBody'); body.textContent = '';
  const n = perPage(), pages = Math.max(1, Math.ceil(list.length / n)); page = Math.min(page, pages - 1);
  body.append(...list.slice(page * n, page * n + n).map(card));
  if (!list.length) body.append(el('p', 'rbnone', 'Nothing matches these filters.'));
  $('rbCount').textContent = list.length + (list.length === 1 ? ' entry' : ' entries');
  $('rbPage').textContent = 'Page ' + (page + 1) + ' / ' + pages;
  $('rbPrev').disabled = page === 0; $('rbNext').disabled = page >= pages - 1;
}

export default {
  mount() {
    if (!bound) {
      $('rbBack').onclick = () => bus.emit('nav', { to: 'menu' });
      $('rbPrev').onclick = () => { page--; render(); };
      $('rbNext').onclick = () => { page++; render(); };
      addEventListener('resize', () => { if (!$('screen-relics').hidden) render(); });
      bound = true;
    }
    entries ||= bookEntries();
    render();
  }
};
