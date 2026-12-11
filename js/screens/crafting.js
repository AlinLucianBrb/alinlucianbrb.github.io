/* The Inventory's Crafting tab, laid out like a forge. Left: the materials, one per rarity; clicking one picks the rarity of the
   item to make, and the small gold "5 → 1" and "All" between two of them turn the one above into the one below. Middle: the
   item to make as a big picture in its rarity colour, its name, then its kind (five icons) and slot (the five item
   pictures, of that kind), the price and the Craft button. Right: the last item made, with its bonuses. The rules are js/content/crafting.js. */
import { state } from '../core/state.js';
import { bindTip } from '../core/tooltip.js';
import { convertMaterial, craftItem } from '../services/api.js';
import { RARITIES } from '../content/data.js';
import { SLOT_LABEL, itemName, itemColor, ROLL } from '../content/items.js';
import { MATERIALS, CRAFT, KINDS, SLOTS, kindName, craftType, craftLevel, cleanMaterials, craftProblem } from '../content/crafting.js';
import { UNLOCKS } from '../content/unlocks.js';
import { spriteImg } from '../game/sprites.js';
import { el, items, itemIcon, itemTip, sqlHint } from './loadout.js';
import { burst, streak, light, spot, pulse, q, later, fx, after } from '../game/ui-fx.js';
import { STRIKE, FUSE } from '../game/fx/screen.js';

/* The icon of each kind (null: a general item, for everyone). */
const KIND_ICON = { null: 'icon_ultimate', melee: 'icon_talent_martial', projectile: 'icon_range', spell: 'icon_talent_sorcery', minion: 'icon_minion' };
let want = { rarity: 0, slot: SLOTS[0], kind: null }, made = null, busy = false;
export function resetCrafting() { made = null; busy = false; }

/* ctx: { open (unlocked), max (items a player can hold), say(text), changed() (draw again) } */
export function renderCrafting(box, ctx) {
  box.textContent = '';
  if (!ctx.open) { box.append(el('p', 'muted craftlock', 'Crafting unlocks in Act ' + UNLOCKS.crafting.act + '. Break items down into materials, and make new ones from them.')); return; }
  const p = state.profile, have = cleanMaterials(p.materials), forge = el('div', 'forge');
  const pickWant = (key, v) => () => { want = { ...want, [key]: v }; ctx.changed(); };

  /* Left: the materials, and turning 5 of one into 1 of the next */
  const mats = el('div', 'forgemats');
  MATERIALS.forEach((m, i) => {
    const b = el('button', 'matpick' + (want.rarity === i ? ' on' : ''));
    b.style.setProperty?.('--rc', RARITIES[i].color);
    b.append(spriteImg(m.icon, 'pix maticon'), el('b', '', String(have[i])), el('span', '', m.name));
    b.onclick = pickWant('rarity', i);
    bindTip(b, () => ({ title: m.name, color: RARITIES[i].color, tag: 'Material', lines: [CRAFT.cost + ' make 1 ' + RARITIES[i].name + ' item'], foot: CRAFT.yields + ' from each ' + RARITIES[i].name + ' item you disenchant' }));
    mats.append(b);
    if (i < MATERIALS.length - 1) {
      const next = MATERIALS[i + 1].name, times = Math.floor(have[i] / CRAFT.convert), row = el('div', 'refine');
      const one = el('button', 'convert', CRAFT.convert + ' → 1'), all = el('button', 'convert', 'All');
      one.title = 'Turn ' + CRAFT.convert + ' ' + m.name + ' into 1 ' + next; all.title = 'Turn all your ' + m.name + ' into ' + next + ' (' + times + ')';
      one.disabled = busy || times < 1; one.onclick = () => convert(i, 1, ctx);
      all.disabled = busy || times < 2; all.onclick = () => convert(i, times, ctx);
      row.append(one, all); mats.append(row);
    }
  });
  const purse = el('div', 'forgegold'); purse.title = 'Your gold';
  purse.append(spriteImg('icon_gold', 'pix maticon'), el('b', '', (p.gold || 0).toLocaleString()));
  mats.append(purse);
  forge.append(mats);

  /* Middle: the item to make */
  const mid = el('div', 'forgemid'), preview = { item_type: craftType(want.slot, want.kind), rarity: want.rarity, bonuses: [], bonus_ranks: [] };
  const big = el('div', 'forgeitem'); big.style.setProperty?.('--rc', itemColor(preview)); big.append(itemIcon(preview));
  const name = el('b', 'forgename', itemName(preview)); name.style.color = itemColor(preview);
  const g = ROLL.guaranteed(want.rarity);
  mid.append(big, name, el('small', 'forgeline', 'Item level ' + craftLevel(p.levels_cleared) + ' · ' + (g >= ROLL.maxBonuses ? g : g + '+') + ' bonuses'));

  const slots = el('div', 'forgechoice slots');
  for (const s of SLOTS) {
    const b = el('button', 'slotpick' + (want.slot === s ? ' on' : ''));
    b.title = SLOT_LABEL[s]; b.setAttribute('aria-label', SLOT_LABEL[s]);
    b.append(itemIcon({ item_type: craftType(s, want.kind), rarity: want.rarity, bonuses: [], bonus_ranks: [] }));
    b.onclick = pickWant('slot', s); slots.append(b);
  }
  const kinds = el('div', 'forgechoice kinds');
  for (const k of KINDS) {
    const b = el('button', 'kindpick' + (want.kind === k ? ' on' : ''));
    b.title = kindName(k) + (k ? ' heroes' : ': for every hero');
    b.append(spriteImg(KIND_ICON[k], 'pix'), el('small', '', kindName(k)));
    b.onclick = pickWant('kind', k); kinds.append(b);
  }
  const cost = el('div', 'craftcost'), problem = craftProblem(p, want.rarity, items().length, ctx.max);
  cost.append(spriteImg(MATERIALS[want.rarity].icon, 'pix maticon'), el('span', '', String(CRAFT.cost)), spriteImg('icon_gold', 'pix maticon'), el('span', '', String(CRAFT.gold[want.rarity])));
  cost.title = CRAFT.cost + ' ' + MATERIALS[want.rarity].name + ' and ' + CRAFT.gold[want.rarity] + ' gold';
  const go = el('button', 'craftgo', 'Craft');
  go.disabled = busy || !!problem; go.onclick = () => craft(ctx);
  const act = el('div', 'forgeact'); act.append(cost, go);
  mid.append(kinds, slots, act, el('small', 'craftwhy', problem));
  forge.append(mid);

  /* Right: the last item made */
  const last = el('div', 'forgelast');
  if (made) {
    const t = itemTip(made), nm = el('b', 'forgename', itemName(made)), pic = el('div', 'forgeitem small'); nm.style.color = itemColor(made);
    pic.style.setProperty?.('--rc', itemColor(made)); pic.append(itemIcon(made));
    last.append(el('small', 'forgeline', 'You made'), pic, nm);
    for (const l of t.lines) { const s = el('small', 'forgebonus', typeof l === 'string' ? l : l.text); if (l.color) s.style.color = l.color; last.append(s); }
  }
  forge.append(last);
  box.append(forge);
}

async function convert(i, times, ctx) {
  const mats = () => (typeof document !== 'undefined' && document.querySelectorAll ? document.querySelectorAll('.forgemats .matpick') : []), from = mats()[i] ? spot(mats()[i]) : null, to = mats()[i + 1] ? spot(mats()[i + 1]) : null;
  busy = true; ctx.changed();
  const { profile, error } = await convertMaterial(i, times);
  busy = false;
  if (error || !profile) ctx.say('Could not convert: ' + (error || 'no connection') + sqlHint(error));
  else {
    state.profile = { ...state.profile, ...profile }; ctx.say('Turned ' + times * CRAFT.convert + ' ' + MATERIALS[i].name + ' into ' + times + ' ' + MATERIALS[i + 1].name + '.');
    if (from && to) later(() => { fx('spiral', to, RARITIES[i].color, { from, n: CRAFT.convert }); after(FUSE, () => pulse(mats()[i + 1], 'made')); });   /* the pieces orbit inward on a spiral into one of the next (fx/screen.js) */
  }
  ctx.changed();
}
async function craft(ctx) {
  const anvil = q('.forgemid .forgeitem') || q('.forgeitem'), from = anvil ? spot(anvil) : null;
  busy = true; ctx.changed();
  const { profile, item, error } = await craftItem(want.rarity, want.slot, want.kind);
  busy = false;
  if (error || !profile || !item) ctx.say('Could not craft: ' + (error || 'no connection') + sqlHint(error));
  else { state.profile = { ...state.profile, ...profile }; state.items = [item, ...items()]; made = item; ctx.say('Made: ' + itemName(item) + '. Gold: ' + profile.gold);
    later(() => {   /* the forge flares, the new item flies to the right and lights up in its rarity's colour */
      const out = q('.forgelast .forgeitem'), c = itemColor(item);
      const anv = q('.forgemid .forgeitem') || anvil;   /* tap, tap, strike (fx/screen.js); the anvil shakes at each tap */
      if (from) { fx('forge', from); pulse(anv, 'tap'); after(0.22, () => pulse(anv, 'tap')); }
      after(from ? STRIKE : 0, () => { if (out) streak(from || spot(out), out, c, 4, () => { pulse(out, 'reveal'); after(0.42, () => { const r = out.getBoundingClientRect(); light([r.left + r.width / 2, r.bottom], c, 130, 7); burst(out, c, { n: 14, a: 3, sparks: 4 }); }); }); });   /* the item comes out with the loot reveal */
    });
  }
  ctx.changed();
}
