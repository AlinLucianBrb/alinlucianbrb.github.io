/* The Inventory's Gems tab (js/content/gems.js), laid out like a jeweller's bench. Left: the gem bag, every gem the player
   owns, on pages. Right: the Rough Stone and gold the player has, the two gem families to craft (each with the four types it
   can make, its price and a Craft button), and the combine bench: three sockets, an arrow and the gem they make. Clicking a
   gem in the bag puts it on the bench together with up to two more of the same type and rarity (same stat first); clicking a
   gem on the bench or a picked one in the bag takes it off. Gems go into items' sockets on the hero pages (Heroes screen); a
   socketed gem is marked here. */
import { state } from '../core/state.js';
import { bindTip } from '../core/tooltip.js';
import { craftGem, combineGems } from '../services/api.js';
import { RARITIES, HEROES } from '../content/data.js';
import { GEM_FAMILIES, FAMILY_IDS, GEM_TYPES, GEM_TYPE_IDS, GEM_CRAFT, SOCKETS, asGem, gemName, gemLine, gemColor, gemIcon, gemRarityColor, gemCraftProblem } from '../content/gems.js';
import { DAMAGE_LABEL } from '../content/combat.js';
import { itemName } from '../content/items.js';
import { UNLOCKS } from '../content/unlocks.js';
import { spriteImg } from '../game/sprites.js';
import { el, gems, itemById, wornBy, sqlHint } from './loadout.js';
import { burst, streak, light, spot, pulse } from '../game/ui-fx.js';
const q = s => (typeof document !== 'undefined' && document.querySelector ? document.querySelector(s) : null), later = f => (globalThis.requestAnimationFrame ? requestAnimationFrame(() => f()) : f());   /* the effect plays on the redrawn screen */

const COLS = 10, ROWS = 6, PAGE = COLS * ROWS;
let picked = [], made = null, busy = false, page = 0;
export function resetGems() { picked = []; made = null; busy = false; page = 0; }

/* A gem's icon: its picture (assets/icon_gem_<type>.png) in a frame of its rarity colour, or a diamond in its type's colour. */
export function gemBadge(g, cls = '') {
  const i = asGem(g), b = el('span', 'gemicon' + (cls ? ' ' + cls : ''));
  b.style.setProperty('--gc', gemColor(i.type)); b.style.setProperty('--rc', gemRarityColor(g));
  b.setAttribute('data-rar', 'CURE'[i.rarity] || '');
  const img = spriteImg(gemIcon(i.type), 'pix'); img.onerror = () => { img.remove(); b.classList.remove('art'); };
  b.classList.add('art'); b.append(img);
  return b;
}
/* Where a socketed gem sits: "in the Rare Helm (Warrior)". */
export function gemPlace(g) {
  const it = g.item && itemById(g.item);
  if (!it) return '';
  const who = wornBy(it.id), h = who && HEROES.find(x => x.id === who.hero);
  return 'In the ' + itemName(it) + (h ? ' (' + h.name + ')' : '');
}
export function gemTip(g) {
  const i = asGem(g), at = gemPlace(g);
  return { title: gemName(g), color: gemRarityColor(g), tag: DAMAGE_LABEL[i.type] + ' gem · Item level ' + i.ilvl, lines: [gemLine(g)], foot: at || 'Not in an item' };
}
const sortKey = g => { const i = asGem(g); return GEM_TYPE_IDS.indexOf(i.type) * 100 + (3 - i.rarity) * 10; };

/* The gems to put on the bench when g is clicked: g, then up to two more of its type and rarity, the same stat first, then
   the ones not in an item, then the highest item level. */
export function autoPick(g, bag, n = GEM_CRAFT.combine) {
  const i = asGem(g), alike = bag.filter(x => x.id !== g.id && asGem(x).type === i.type && asGem(x).rarity === i.rarity);
  const score = x => (asGem(x).stat === i.stat ? 1e6 : 0) + (x.item ? 0 : 1e4) + asGem(x).ilvl;
  return [g.id, ...alike.sort((a, b) => score(b) - score(a)).slice(0, n - 1).map(x => x.id)];
}

/* ctx: { open (unlocked), say(text), changed() } */
export function renderGems(box, ctx) {
  box.textContent = '';
  if (!ctx.open) { box.append(el('p', 'muted craftlock', 'Gems unlock in Act ' + UNLOCKS.crafting.act + '. Craft them from Rough Stone and put them in your items’ sockets.')); return; }
  const p = state.profile, bag = gems(), stones = p.stones | 0, bench = el('div', 'jewel');
  picked = picked.filter(id => bag.some(g => g.id === id));
  const first = picked.length ? asGem(bag.find(g => g.id === picked[0])) : null;
  const toggle = g => {
    if (picked.includes(g.id)) picked = picked.filter(x => x !== g.id);
    else if (first && asGem(g).type === first.type && asGem(g).rarity === first.rarity) { if (picked.length < GEM_CRAFT.combine) picked.push(g.id); }
    else picked = autoPick(g, bag);
    ctx.changed();
  };

  /* Left: the bag */
  const left = el('div', 'jewelbag');
  const list = [...bag].sort((a, b) => sortKey(a) - sortKey(b) || (asGem(b).ilvl - asGem(a).ilvl));
  const pages = Math.max(1, Math.ceil(list.length / PAGE)); page = Math.min(page, pages - 1);
  const head = el('div', 'invhead gemhead'), pager = el('div', 'invpager');
  const title = el('b', 'gembagname'); title.append(spriteImg('icon_gem_bag', 'pix maticon'), el('span', '', bag.length + ' / ' + GEM_CRAFT.max)); title.title = 'Gems in your bag';
  head.append(title);
  if (pages > 1) {
    const prev = el('button', '', '‹'), next = el('button', '', '›');
    prev.disabled = page === 0; next.disabled = page >= pages - 1;
    prev.onclick = () => { page--; ctx.changed(); }; next.onclick = () => { page++; ctx.changed(); };
    pager.append(prev, el('b', '', (page + 1) + ' / ' + pages), next);
  }
  head.append(pager); left.append(head);
  const grid = el('div', 'invgrid gemgrid');
  for (let i = 0; i < PAGE; i++) {
    const g = list[page * PAGE + i], cell = el('div', 'invcell' + (g ? ' full' : ''));
    if (g) {
      const gi = asGem(g), fits = !first || (gi.type === first.type && gi.rarity === first.rarity);
      cell.append(gemBadge(g)); cell.tabIndex = 0; cell.setAttribute('aria-label', gemName(g));
      if (g.item) { cell.classList.add('worn'); cell.append(el('span', 'wornmark', '◆')); }
      if (made && made.id === g.id) cell.classList.add('justmade');
      if (picked.includes(g.id)) cell.classList.add('picked');
      else if (!fits) cell.classList.add('dim');
      bindTip(cell, () => gemTip(g));
      cell.onclick = () => toggle(g);
      cell.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault?.(); cell.onclick(); } };
    }
    grid.append(cell);
  }
  left.append(grid);
  left.append(el('small', 'gemhint', bag.length ? 'Click a gem to put it on the bench with two alike' : 'No gems yet: craft one'));
  bench.append(left);

  /* Right: what the player has, the two families, and the combine bench */
  const right = el('div', 'jewelside'), purse = el('div', 'jewelpurse');
  const stone = el('span', 'purseitem'), gold = el('span', 'purseitem');
  stone.append(spriteImg('icon_stone', 'pix maticon'), el('b', '', String(stones)));
  gold.append(spriteImg('icon_gold', 'pix maticon'), el('b', '', (p.gold || 0).toLocaleString())); gold.title = 'Your gold';
  bindTip(stone, () => ({ title: 'Rough Stone', color: '#c9b9a0', tag: 'Gem material', lines: [GEM_CRAFT.stones + ' make 1 gem'], foot: 'Dropped by bosses and wins' }));
  purse.append(stone, gold); right.append(purse);

  for (const f of FAMILY_IDS) {
    const fam = GEM_FAMILIES[f], card = el('div', 'gemfam'), kinds = el('div', 'gemkinds'), body = el('div', 'gemfambody');
    for (const t of fam.types) {
      const k = el('span', 'gemkind'); k.append(gemBadge({ type: t, stat: GEM_TYPES[t].stats[0].stat, rarity: 0 }, 'small'));
      bindTip(k, () => ({ title: GEM_TYPES[t].name, color: gemColor(t), tag: DAMAGE_LABEL[t] + ' gem · rolls one of', lines: GEM_TYPES[t].stats.map(s => s.label) }));
      kinds.append(k);
    }
    const cost = el('div', 'craftcost'), problem = gemCraftProblem(p, bag.length), go = el('button', 'craftgo', 'Craft');
    cost.append(spriteImg('icon_stone', 'pix maticon'), el('span', '', String(GEM_CRAFT.stones)), spriteImg('icon_gold', 'pix maticon'), el('span', '', String(GEM_CRAFT.gold)));
    go.disabled = busy || !!problem; go.onclick = () => craft(f, ctx); go.title = 'Make one ' + fam.name.toLowerCase() + ' at random' + (problem ? ': ' + problem : '');
    const act = el('div', 'forgeact'); act.append(cost, go);
    const pic = spriteImg(fam.icon, 'pix famicon');
    body.append(el('b', 'gemfamname', fam.name), kinds, act);
    card.append(pic, body);
    right.append(card);
  }

  const fuse = el('div', 'fuse'), row = el('div', 'fuserow');
  for (let i = 0; i < GEM_CRAFT.combine; i++) {
    const g = bag.find(x => x.id === picked[i]), sock = el('button', 'fusesock');
    if (g) { sock.append(gemBadge(g)); sock.title = gemName(g) + ': click to take it off'; sock.onclick = () => toggle(g); bindTip(sock, () => gemTip(g)); }
    else { const e = el('span', 'gemicon empty'); sock.append(e); sock.disabled = true; sock.title = 'Empty'; }
    row.append(sock);
  }
  const epic = first && first.rarity >= RARITIES.length - 1, n = picked.length;
  const next = first && !epic ? { type: first.type, rarity: first.rarity + 1 } : null;
  row.append(el('span', 'fusearrow', '→'));
  const out = el('span', 'fuseout' + (next && n >= GEM_CRAFT.combine ? ' ready' : ''));
  out.append(next ? gemBadge(next) : el('span', 'gemicon empty')); if (next) out.title = gemName(next);
  row.append(out);
  const go = el('button', 'craftgo', 'Combine');
  go.disabled = busy || !next || n < GEM_CRAFT.combine; go.onclick = () => combine(ctx);
  const why = !n ? GEM_CRAFT.combine + ' alike make 1 of the next rarity' : epic ? 'Epic is the highest' : n < GEM_CRAFT.combine ? 'Needs ' + (GEM_CRAFT.combine - n) + ' more ' + RARITIES[first.rarity].name + ' ' + GEM_TYPES[first.type].name : '';
  const inSockets = picked.filter(id => (bag.find(g => g.id === id) || {}).item).length;
  fuse.append(row, go, el('small', 'craftwhy', why || (inSockets ? inSockets + ' of them ' + (inSockets > 1 ? 'are' : 'is') + ' in an item: combining takes ' + (inSockets > 1 ? 'them' : 'it') + ' out' : '')));
  right.append(fuse);
  bench.append(right);
  box.append(bench);
}

async function craft(family, ctx) {
  busy = true; ctx.changed();
  const { profile, gem, error } = await craftGem(family);
  busy = false;
  if (error || !profile || !gem) ctx.say('Could not craft: ' + (error || 'no connection') + sqlHint(error));
  else { state.profile = { ...state.profile, ...profile }; state.gems = [gem, ...gems()]; made = gem; ctx.say('Made: ' + gemName(gem) + ' (' + gemLine(gem) + ').');
    later(() => { const c = q('.justmade'); if (c) { burst(c, gemRarityColor(gem), { n: 12, a: 3, sparks: 4 }); pulse(c, 'made'); } });   /* the new gem sparkles in its rarity's colour */
  }
  ctx.changed();
}
async function combine(ctx) {
  const ids = [...picked], socks = typeof document !== 'undefined' && document.querySelectorAll ? [...document.querySelectorAll('.fusesock')].map(spot) : [];
  busy = true; ctx.changed();
  const { gem, error } = await combineGems(ids);
  busy = false;
  if (error || !gem) ctx.say('Could not combine: ' + (error || 'no connection') + sqlHint(error));
  else { state.gems = [gem, ...gems().filter(g => !ids.includes(g.id))]; picked = []; made = gem; ctx.say('Combined into ' + gemName(gem) + ' (' + gemLine(gem) + ').');
    later(() => {   /* the gems on the bench fly together into the new one, which flashes */
      const c = q('.justmade'), col = gemRarityColor(gem); if (!c) return;
      socks.forEach((s, k) => streak(s, c, col, 2, k === socks.length - 1 ? () => { burst(c, col, { n: 16, a: 3, sparks: 6 }); light((r => [r.left + r.width / 2, r.bottom])(c.getBoundingClientRect()), col, 90, 5); pulse(c, 'made'); } : null));
      if (!socks.length) burst(c, col, { n: 16, a: 3 });
    });
  }
  ctx.changed();
}
export { SOCKETS };
