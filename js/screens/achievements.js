/* Achievements (js/content/achievements.js): the whole window. Tabs along the top (GROUPS: Acts, Heroes), the group's
   categories down the left (CATEGORIES: each act and Endless, each hero) with how many are done and a mark when one waits
   to be claimed, and the chosen category's goals as cards filling the rest, in pages when there are more than fit (no
   scroll bars). Every goal shows how far the player is, its reward (gold, materials, maybe a title) and a Claim button once
   it is done. New goals or categories go in the content file only. The server counts and pays (sql/57-achievements.sql);
   the title picker (top right) wears an unlocked title by the player's name. */
import { bus } from '../core/bus.js';
import { state } from '../core/state.js';
import { bindTip } from '../core/tooltip.js';
import { getAchievements, claimAchievement, setTitle } from '../services/api.js';
import { MATERIALS } from '../content/crafting.js';
import { ACHIEVEMENTS, GROUPS, CATEGORIES, inCategory, progressOf } from '../content/achievements.js';
import { zoneColor } from '../content/world-map.js';
import { spriteImg, heroPortrait } from '../game/sprites.js';
import { el, sqlHint } from './loadout.js';
import { burst, fountain, spot, pulse, q, later, after } from '../game/ui-fx.js';
import { playMenu } from '../game/pixelfx.js';

const $ = id => document.getElementById(id);
let bound = false, group = 'act', cat = 'act1', page = 0, data = { counters: {}, claimed: [] }, busy = false, picking = false;

const claimed = a => data.claimed.includes(a.id);
const done = a => progressOf(a, data.counters, state.profile) >= a.target;
/* How many finished goals are waiting to be claimed (the menu button shows it). */
export const claimable = (counters, claimedIds, profile) => ACHIEVEMENTS.filter(a => !claimedIds.includes(a.id) && progressOf(a, counters, profile) >= a.target).length;
/* The titles the player can wear: those of claimed achievements. */
export const unlockedTitles = claimedIds => ACHIEVEMENTS.filter(a => a.title && claimedIds.includes(a.id)).map(a => a.title);

function say(text) { $('acMsg').textContent = text || ''; }

/* The reward line: gold, each material it gives, and its title. */
function rewards(a) {
  const r = el('div', 'acrew');
  const gold = el('span', 'acgold'); gold.append(spriteImg('icon_gold', 'ico pix'), el('b', '', a.gold.toLocaleString())); r.append(gold);
  a.materials.forEach((n, i) => {
    if (!n) return;
    const m = el('span', 'acmat'); m.append(spriteImg(MATERIALS[i].icon, 'ico pix'), el('b', '', String(n)));
    bindTip(m, () => ({ title: MATERIALS[i].name, tag: 'Crafting material', lines: ['+' + n] }));
    r.append(m);
  });
  if (a.title) r.append(el('span', 'actitle', '“' + a.title + '”'));
  return r;
}

/* One goal: its name and what to do, a progress bar, the reward, and Claim (or Claimed). */
function card(a) {
  const have = Math.min(a.target, progressOf(a, data.counters, state.profile)), got = claimed(a), ready = !got && have >= a.target;
  const c = el('div', 'accard' + (got ? ' got' : ready ? ' ready' : ''));
  const head = el('div', 'achead'); head.append(el('b', '', a.name));
  if (got) head.append(el('span', 'acdone', '✓ Claimed'));
  const btn = ready && el('button', 'go acclaim', 'Claim');
  if (btn) { btn.disabled = busy; btn.onclick = () => claim(a); }   /* confetti (pixelfx.js) */
  if (btn) head.append(btn);
  c.append(head, el('small', 'acdesc', a.desc));
  const bar = el('div', 'acbar'), fill = el('i'); fill.style.width = (have / a.target * 100) + '%';
  bar.append(fill, el('span', '', have + ' / ' + a.target)); c.append(bar);
  const foot = el('div', 'acfoot'); foot.append(rewards(a)); c.append(foot);
  return c;
}

/* The category's picture: an act's zone art, a hero's portrait or a sprite. */
function picture(c, cls) {
  const p = el('div', cls);
  if (c.art) p.style.setProperty('--zart', 'url(' + c.art + ')');
  if (c.portrait) p.append(spriteImg(heroPortrait(c.portrait), 'pix'));
  if (c.icon) p.append(spriteImg(c.icon, 'pix'));
  return p;
}
const colorOf = c => c.color || (c.act ? zoneColor(c.act) : '#d9a94e');
/* How a category stands: goals done (claimed or ready) out of all, and how many wait to be claimed. */
function standing(c) {
  const list = inCategory(c.id);
  return { all: list.length, done: list.filter(a => claimed(a) || done(a)).length, ready: list.filter(a => !claimed(a) && done(a)).length };
}

/* Down the left: the group's categories, each with its picture, name, how many are done and a mark when one can be claimed. */
function rail() {
  const box = $('acList'); box.textContent = '';
  for (const c of CATEGORIES.filter(c => c.group === group)) {
    const st = standing(c), b = el('button', 'acitem' + (c.id === cat ? ' on' : '') + (st.ready ? ' ready' : '') + (st.done === st.all ? ' full' : ''));
    b.style.setProperty('--zc', colorOf(c));
    const names = el('span', 'acnames'); names.append(el('small', '', c.sub || ''), el('b', '', c.name));
    const bar = el('span', 'acmini'), fill = el('i'); fill.style.width = (st.all ? st.done / st.all * 100 : 0) + '%'; bar.append(fill);
    const count = el('span', 'acn', st.done + ' / ' + st.all);
    b.append(picture(c, 'acpic'), names, count, bar);
    if (st.ready) b.append(el('span', 'acdot', String(st.ready)));
    b.onclick = () => { cat = c.id; page = 0; render(); };
    box.append(b);
  }
}

/* How many cards fit: whole rows and columns of the card size (all of them where nothing is laid out, as in the tests). */
function perPage() {
  const b = $('acBody');
  if (!b.clientWidth) return 1e6;
  const cols = Math.max(1, Math.floor((b.clientWidth + 12) / 312)), rows = Math.max(1, Math.floor((b.clientHeight + 12) / 162));
  b.style.setProperty('--cols', cols); b.style.setProperty('--rows', rows);
  return cols * rows;
}

/* The chosen category: a banner (picture, name, progress), then its goals, ready ones first and claimed ones last. */
function body() {
  const c = CATEGORIES.find(x => x.id === cat), st = standing(c), ban = $('acBanner'); ban.textContent = '';
  ban.style.setProperty('--zc', colorOf(c));
  const names = el('div', 'acbnames'); names.append(el('small', '', c.sub || ''), el('b', '', c.name));
  const bar = el('div', 'acbar acbbar'), fill = el('i'); fill.style.width = (st.all ? st.done / st.all * 100 : 0) + '%';
  bar.append(fill, el('span', '', st.done + ' / ' + st.all + ' done'));
  ban.append(picture(c, 'acbpic'), names, bar);
  const rank = a => (claimed(a) ? 2 : done(a) ? 0 : 1);
  const list = inCategory(c.id).map((a, i) => [a, i]).sort((x, y) => rank(x[0]) - rank(y[0]) || x[1] - y[1]).map(x => x[0]);
  const box = $('acBody'); box.textContent = ''; box.style.setProperty('--zc', colorOf(c));
  const n = perPage(), pages = Math.max(1, Math.ceil(list.length / n)); page = Math.min(page, pages - 1);
  box.append(...list.slice(page * n, page * n + n).map(card));
  const pager = $('acPager'); pager.hidden = pages < 2;
  $('acPage').textContent = 'Page ' + (page + 1) + ' / ' + pages;
  $('acPrev').disabled = page === 0; $('acNext').disabled = page >= pages - 1;
}

/* Top right: the title worn now; clicking lists the unlocked ones to pick from. */
function titleBox() {
  const box = $('acTitles'); box.textContent = '';
  const now = state.profile.title, open = el('button', 'actitlebtn');
  open.append(el('small', '', 'Title'), el('b', '', now || 'None'));
  open.onclick = () => { picking = !picking; titleBox(); };
  box.append(open);
  if (!picking) return;
  const list = el('div', 'actitlelist'), have = unlockedTitles(data.claimed);
  const pick = (t, label) => { const b = el('button', t === now ? 'on' : '', label); b.disabled = busy; b.onclick = () => wear(t); list.append(b); };
  pick(null, 'None');
  for (const t of have) pick(t, t);
  if (!have.length) list.append(el('small', 'muted', 'Claim an achievement with a title to wear it.'));
  box.append(list);
}

/* The tabs along the top: one per group, with how many goals wait to be claimed in it. */
function tabs() {
  const box = $('acTabs'); box.textContent = '';
  for (const g of GROUPS) {
    const n = CATEGORIES.filter(c => c.group === g.id).reduce((k, c) => k + standing(c).ready, 0);
    const b = el('button', g.id === group ? 'on' : '', g.name);
    if (n) b.append(el('span', 'actabn', String(n)));
    b.onclick = () => { group = g.id; cat = firstIn(g.id); page = 0; render(); };
    box.append(b);
  }
}
/* The category to open in a group: the first with something to claim, else the first. */
const firstIn = g => { const l = CATEGORIES.filter(c => c.group === g); return (l.find(c => standing(c).ready) || l[0]).id; };

function render() {
  tabs(); rail(); body();
  const n = claimable(data.counters, data.claimed, state.profile), count = $('acCount');
  count.textContent = n ? n + ' to claim' : '';
  count.onclick = () => { const c = CATEGORIES.find(x => standing(x).ready); if (c) { group = c.group; cat = c.id; page = 0; render(); } };   /* jumps to the next one */
  titleBox();
}

async function claim(a) {
  if (busy) return;
  const btn = typeof document !== 'undefined' && document.activeElement && document.activeElement.tagName === 'BUTTON' ? document.activeElement : null, at = btn ? spot(btn) : null;
  busy = true; render();
  const { profile, error } = await claimAchievement(a.id);
  busy = false;
  if (error || !profile) { say('Could not claim it: ' + (error || 'no answer') + sqlHint(error)); render(); return; }
  Object.assign(state.profile, profile); data.claimed = [...data.claimed, a.id];
  say('Claimed ' + a.name + ': +' + a.gold.toLocaleString() + ' gold' + (a.title ? ', and the title “' + a.title + '”' : '') + '.');
  render();
  if (at) later(() => {   /* the loot reveal on its card (wobble and squash, stretch, slam), then a burst, coins and confetti */
    const card = [...(document.querySelectorAll ? document.querySelectorAll('.accard') : [])].find(e => { const r = e.getBoundingClientRect(); return at[0] >= r.left && at[0] <= r.right && at[1] >= r.top && at[1] <= r.bottom; });
    if (card) pulse(card, 'reveal');
    after(card ? 0.42 : 0, () => { burst(at, '#ffd84a', { n: 16, a: 3, sparks: 6, spread: 20 }); fountain(at, 12); playMenu('claim', at[0], at[1]); if (a.title) burst(at, '#c89aff', { n: 8, a: 2, speed: [60, 140] }); });
  });
}
async function wear(t) {
  if (busy) return;
  busy = true; render();
  const { profile, error } = await setTitle(t);
  busy = false; picking = false;
  if (error || !profile) say('Could not change the title: ' + (error || 'no answer') + sqlHint(error));
  else { state.profile.title = profile.title || null; say(t ? 'You are now ' + state.profile.username + ', ' + t + '.' : 'No title.'); }
  render();
  if (t && !error && profile) later(() => { const b = q('.actitlebtn'); if (b) { burst(b, '#c89aff', { n: 14, a: 3, sparks: 4, spread: 20 }); pulse(b, 'made'); } });   /* the new title glints */
}

export default {
  async mount() {
    if (!bound) {
      $('acBack').onclick = () => bus.emit('nav', { to: 'menu' });
      $('acPrev').onclick = () => { page--; render(); };
      $('acNext').onclick = () => { page++; render(); };
      addEventListener('resize', () => { if (!$('screen-achievements').hidden) render(); });
      bound = true;
    }
    picking = false; say('Loading…');
    const res = await getAchievements();
    data = { counters: res.counters || {}, claimed: res.claimed || [] };
    say(res.error ? 'Could not load the achievements' + sqlHint(res.error) + '.' : '');
    if (!CATEGORIES.some(c => c.id === cat)) cat = firstIn(group);
    render();
  }
};
