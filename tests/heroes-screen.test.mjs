/* The Heroes, Inventory and level screens against a fake page and a fake server: hero pages with Information and
   Evolutions tabs, equipping items, the inventory grid, and choosing heroes after picking a level. */
import { HEROES, STAGES, evolvedDef } from '../js/content/data.js';
import { ULTIMATES } from '../js/engine/ultimates.js';
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { installFakeDom, textOf } from './fake-dom.mjs';

const dom = installFakeDom();
const saves = [], navs = [], sold = [], pathSaves = [];
let failNext = false;
const gemRows = [{ id: 'g1', gem_type: 'fire', stat: 'fireDamage', rarity: 1, ilvl: 30, item: null, socket: null }];
mock.module(new URL('../js/services/api.js', import.meta.url).href, { namedExports: {
  getGems: async () => ({ gems: gemRows }), craftGem: async () => ({}), combineGems: async () => ({}), socketGem: async (g, item, socket) => ({ gems: [{ ...gemRows.find(x => x.id === g), item, socket }] }),
  getItems: async () => ({ items: [
    { id: 'i1', item_type: 'power_charm', rarity: 0, bonuses: [] },
    { id: 'i2', item_type: 'helm', rarity: 2, bonuses: ['Sharpened rounds', 'Whetstone', 'Prospector'] },
    { id: 'i3', item_type: 'helm', rarity: 0, bonuses: ['Long barrels'] }] }),
  savePaths: async paths => { pathSaves.push(paths); return { profile: { paths } }; },
  disenchantItems: async () => ({}), convertMaterial: async () => ({}), craftItem: async () => ({}),
  rerollDrop: async () => ({}),
  sellItem: async id => { sold.push(id); return { profile: { gold: 500 + sold.length } }; },
  saveLoadout: async (lineup, equipment) => { saves.push({ lineup, equipment }); if (failNext) { failNext = false; return { error: 'boom' }; } return { profile: { lineup, equipment } }; }
} });
const { state } = await import('../js/core/state.js');
const { bus } = await import('../js/core/bus.js');
bus.on('nav', n => navs.push(n));
const heroes = (await import('../js/screens/heroes.js')).default;
const inventory = (await import('../js/screens/inventory.js')).default;
const levels = (await import('../js/screens/levels.js')).default;
const { byId } = dom;
/* The fake page has no markup, so give the two tab buttons the screen expects. */
const tabBtn = id => Object.assign(document.createElement('button'), { dataset: { tab: id } });
document.getElementById('hrTabs').children.push(tabBtn('info'), tabBtn('evo'));
const find = (root, pred) => (pred(root) ? root : root.children.map(c => find(c, pred)).find(Boolean));
const findAll = (root, pred, out = []) => { if (pred(root)) out.push(root); root.children.forEach(c => findAll(c, pred, out)); return out; };
const btn = (root, re) => find(root, e => e.tag === 'button' && re.test(e._text));
const texts = root => findAll(root, e => !!e._text).map(e => e._text);
const wait = ms => new Promise(r => setTimeout(r, ms));

test('Heroes: one card per playable hero; clicking opens its page on the Information tab', async () => {
  state.profile = { level: 2, lineup: ['warrior', 'ranger', 'mage'], equipment: {} };
  state.items = null;
  await heroes.mount(null, {});
  assert.equal(byId.hrGrid.children.length, HEROES.length, 'one card per playable hero');
  assert.equal(byId.hrPage.hidden, true);
  assert.ok(texts(byId.hrGrid.children[0]).includes('Melee · Strength'));
  /* the attack and ultimate icons have their own tooltips; the card's own is about the hero */
  const card = byId.hrGrid.children[0], [atk, ult] = card.children.find(c => c.className === 'habil').children;
  assert.equal(atk._tipGet().title, 'Basic attack');
  assert.equal(ult._tipGet().tag, 'Ultimate'); assert.equal(ult._tipGet().title, ULTIMATES[HEROES[0].ultimate].name);
  assert.equal(card._tipGet().title, HEROES[0].name);
  byId.hrGrid.children[0].onclick();
  assert.equal(byId.hrPage.hidden, false); assert.equal(byId.hrList.hidden, true); assert.equal(byId.hrTitle._text, 'Warrior');
  assert.equal(byId.hrTabs.children[0]._cls.has('on'), true);
  const [gear, pic, stats] = byId.hrBody.children;
  assert.equal(gear.children[0]._text, 'Gear'); assert.ok(pic.children[0].children.some(c => c.tag === 'img' && /assets\/(hero|portrait)_\w+\.png$/.test(c.src)), 'the hero\'s sprite (its portrait when it has one)'); assert.equal(stats.children[0]._text, 'Stats');
  const st = texts(stats);
  assert.ok(st.includes('Strength (main)') && st.includes('Dexterity') && st.includes('Intellect'), 'the three attributes');
  assert.ok(st.includes('23.1–38.5'), 'damage 28 +10% from 10 strength, as min–max (±25%)');
  assert.ok(!st.includes('+10% from Strength'), 'what a number is made of is not on the page...');
  const rangeRow = stats.children.find(r => texts(r).includes('Range'));
  assert.match(texts(rangeRow).pop(), /^\d+$/, 'the range as a whole number');
  const dmgRow = stats.children.find(r => texts(r).includes('Damage (Physical)'));
  dmgRow.fire('pointerenter', { clientX: 0, clientY: 0 });
  const tip = dom.made.filter(e => e.className === 'tip').pop();
  assert.ok(tip.children.map(textOf).includes('+10% from Strength'), '...but on hover');
});

/* The gear column: one compact line per slot, in SLOTS order; clicking one opens its item chooser over the page. */
const slotBox = slot => byId.hrBody.children[0].children[1 + ['helm', 'body', 'legs', 'boots', 'trinket'].indexOf(slot)];
const chooser = () => byId.hrBody.children.find(c => c.className === 'slotpop');
const iconBtns = box => findAll(box, e => e.className === 'iconbtn');
const open = slot => { slotBox(slot).onclick(); return chooser(); };
const tipOf = node => { node.fire('pointerenter', { clientX: 5, clientY: 5 }); return dom.made.filter(e => e.className === 'tip').at(-1).children.map(textOf); };

test('Information: five gear slots, one line each; clicking a slot lists the items that fit (best first); hover for stats', async () => {
  assert.deepEqual(byId.hrBody.children[0].children.slice(1).map(b => b.children[1].children[0]._text), ['Helm', 'Body armour', 'Legs', 'Boots', 'Trinket']);
  assert.equal(chooser(), undefined, 'no chooser until a slot is clicked');
  assert.ok(texts(slotBox('helm')).includes('2 free'));
  assert.ok(texts(slotBox('body')).includes('Empty') && !texts(slotBox('body')).includes('none'), 'an empty slot says Empty once');
  assert.equal(iconBtns(open('helm')).length, 2, 'two helms to choose from');
  iconBtns(chooser())[0].onclick();                       /* the Rare helm comes first */
  assert.deepEqual(state.profile.equipment, { warrior: { helm: 'i2' } });
  assert.equal(chooser(), undefined, 'equipping closes the chooser');
  const helm = slotBox('helm');
  assert.ok(texts(helm).includes('Rare Helm'));
  assert.ok(!texts(helm).includes('+11.25% damage (rank 3)'), 'its bonuses are not listed on the page...');
  const tip = tipOf(helm);
  assert.ok(tip.includes('+11.25%damage') && tip.includes('+13.5%damage to melee heroes'), '...but on hover (an item from before ranks counts them at its rarity: Rare, rank 3)');
  assert.ok(texts(byId.hrBody).includes('Stats (with gear)'));
  const avg = 28 * (1 + 0.1 + 0.1125 + 0.135), mm = +(avg * 0.75).toFixed(2) + '–' + +(avg * 1.25).toFixed(2);
  assert.ok(texts(byId.hrBody).includes(mm), 'strength, Sharpened rounds and Whetstone add up');
  iconBtns(open('trinket'))[0].onclick();
  assert.deepEqual(state.profile.equipment, { warrior: { helm: 'i2', trinket: 'i1' } });
  await wait(700);
  assert.deepEqual(saves.at(-1), { lineup: ['warrior', 'ranger', 'mage'], equipment: { warrior: { helm: 'i2', trinket: 'i1' } } });
  byId.hrBack.onclick();                                  /* back to the list */
  assert.equal(byId.hrPage.hidden, true);
  assert.ok(texts(byId.hrGrid.children[0]).includes('Gear 2 / 5'));
  byId.hrGrid.children[1].onclick();
  assert.equal(iconBtns(open('helm')).length, 1, 'one helm left for the Ranger');
  chooser().children[0].children[1].onclick();            /* Close */
  assert.equal(chooser(), undefined);
  assert.equal(iconBtns(open('trinket')).length, 0); chooser().children[0].children[1].onclick();
});

test('Evolutions tab: paths are locked until act 2; a path saved before is kept but not used', () => {
  state.profile.levels_cleared = 4; state.profile.paths = { ranger: 'hunter' };
  byId.hrTabs.children[1].onclick();
  const tree = byId.hrBody.children[0], b = find(tree.children[2].children[2], n => n.className === 'pathbtn');
  assert.equal(b._text, 'Paths in Act 2'); assert.equal(b.disabled, true); assert.equal(b.title, 'Paths unlock in Act 2');
  assert.deepEqual(state.profile.paths, { ranger: 'hunter' });
  state.profile.levels_cleared = 5; state.profile.paths = {};
});

test('Evolutions tab: a tree, the base hero, the level and price, then a row per form with its three upgrades', () => {
  byId.hrTabs.children[1].onclick();
  const tree = byId.hrBody.children[0], [base, fork, forms] = tree.children;
  assert.equal(tree.className, 'evo2');
  assert.equal(base.children[0].className, 'evoart2 big', 'the hero, big'); assert.equal(base.children[1]._text, 'Hunter');
  assert.equal(fork.children[0].children[0]._text, 'Level 15'); assert.equal(textOf(fork.children[0].children[1]), '500', 'the price, with a coin');
  const rows = forms.children, name = r => r.children[1].children[0].children[0]._text;
  assert.deepEqual(rows.map(name), ['Ranger', 'Boomerang', 'Poacher']);
  assert.ok(rows.every(r => r.children[1].children[0].children[1].className === 'evoabil' && r.children[1].children[0].children[1].children.length === 2), 'with the attack and ultimate icons');
  assert.ok(rows.every(r => r.children[2].children[0].children[0]._text === 'Level 30' && textOf(r.children[2].children[0].children[1]) === '500'), 'an arrow to level 30, with its price');
  assert.ok(rows.every(r => r.children[3].children.length === 3 && r.children[3].children.every(u => /^evo2up/.test(u.className))), 'three upgrades each');
  assert.ok(rows.every(r => r.children[3].children.map(u => u.children[2]._text).join() === 'Basic attack,Passive,Ultimate'));
  const pb = find(rows[0], n => n.className === 'pathbtn');
  assert.equal(pb._text, 'Choose path'); assert.match(pb.title, /before level 15: Every 5th arrow flies through/, 'the preview is in the button’s tooltip');
});

test('choosing a path on the Evolutions tab saves it; clicking it again clears it', async () => {
  const tree = () => byId.hrBody.children[0], btn = i => find(tree().children[2].children[i], n => n.className === 'pathbtn');
  btn(2).onclick(); await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(pathSaves.at(-1), { ranger: 'hunter' }); assert.deepEqual(state.profile.paths, { ranger: 'hunter' });
  assert.match(btn(2)._text, /Your path/); assert.ok(tree().children[2].children[2]._cls.has('chosen'));
  btn(2).onclick(); await new Promise(r => setTimeout(r, 0));
  assert.deepEqual(pathSaves.at(-1), {}); assert.deepEqual(state.profile.paths, {});
});

test('a failed save puts back the last saved equipment and says why', async () => {
  byId.hrTabs.children[0].onclick();
  failNext = true;
  iconBtns(open('helm'))[0].onclick();
  await wait(700);
  assert.deepEqual(state.profile.equipment, { warrior: { helm: 'i2', trinket: 'i1' } });
  assert.match(byId.hrMsg._text, /^Could not save: boom/);
  heroes.unmount();
});

test('Inventory: every item as an icon on a grid, with a tooltip saying what it does and who wears it', async () => {
  await inventory.mount();
  assert.equal(byId.invCount._text, '3 / 200');
  assert.equal(byId.invGrid.children.length, 40, 'an 8 x 5 grid, empty cells included');
  const full = byId.invGrid.children.filter(c => c.className.includes('full'));
  assert.equal(full.length, 3);
  assert.equal(full[0].children[0].className, 'itemicon'); assert.equal(full[0].children[0]._text, 'H', 'placeholder icon: initials');
  assert.equal(full[0].children[0].style['--rc'], '#5aa9ff', 'framed in the rarity colour (Rare)');
  assert.ok(full[0]._cls.has('worn') && full[1]._cls.has('worn') && !full[2]._cls.has('worn'), 'worn items first, marked');
  full[0].fire('pointerenter', { clientX: 5, clientY: 5 });
  let tip = dom.made.filter(e => e.className === 'tip').at(-1);
  assert.deepEqual(tip.children.map(textOf), ['Rare Helm', 'Helm · Item level 10', '+11.25%damage', '+13.5%damage to melee heroes',
    'Prospector: no longer works on gear', '◇ 2 empty sockets', 'Worn by the Warrior', 'Sells for 85 gold · disenchants into 3 Essence', 'Click to select'], 'each bonus as a table row (number, stat, rank as squares); gold bonuses no longer work on gear; the sell price');
  assert.equal(tip.children[2].children[2].style.color, '#5aa9ff', 'a rank 3 bonus: its dots in the rank colour (blue)');
  full[2].fire('pointerenter', { clientX: 5, clientY: 5 });
  tip = dom.made.filter(e => e.className === 'tip').at(-1);
  assert.equal(textOf(tip.children.at(-3)), 'Not worn');
  /* selling: click to select, then Sell, then again to confirm; worn items cannot be sold */
  full[0].onclick();
  let sellBtn = byId.invSell.children.find(c => c.tag === 'button');
  assert.equal(sellBtn._text, 'Worn: take it off first'); assert.equal(sellBtn.disabled, true);
  full[2].onclick();
  sellBtn = byId.invSell.children.find(c => c.tag === 'button');
  assert.match(sellBtn._text, /^Sell for \d+ gold$/);
  const count = state.items.length;
  sellBtn.onclick();
  sellBtn = byId.invSell.children.find(c => c.tag === 'button');
  assert.match(sellBtn._text, /^Click again to sell/, 'asks to confirm');
  sellBtn.onclick(); await new Promise(r => setTimeout(r, 0));
  assert.equal(sold.length, 1); assert.equal(state.items.length, count - 1, 'the item is gone');
  assert.equal(state.profile.gold, 501, 'gold from the server');
  assert.match(byId.invMsg._text, /^Sold .* for \d+ gold\. Gold: 501$/);
  assert.equal(byId.invEmpty.hidden, true);
});

test('Levels: picking a level asks for the heroes (none picked to start, 1 to 3 to play), then Start saves the lineup and opens the match', async () => {
  state.profile = { ...state.profile, levels_cleared: 1, frontier_wave: 0, lineup: ['warrior', 'ranger', 'mage'] };
  await levels.mount(null, {});
  assert.equal(byId.lvChoose.hidden, false); assert.equal(byId.lvPick.hidden, true);
  const nodes = kind => byId.lvMap.children.filter(c => (c.className || '').includes(kind));
  assert.equal(byId.lvMapTitle._text, 'World map', 'opens on the world map');
  assert.equal(nodes('zonenode').length, 5, 'the five acts one after another');
  assert.equal(nodes('zonenode')[0].disabled, false); assert.equal(nodes('zonenode')[1].disabled, true, 'act 2 is locked');
  nodes('zonenode')[0].onclick();                           /* zoom into act 1 (no animations here, so it switches at once) */
  assert.match(byId.lvMapTitle._text, /^Act 1 · /);
  assert.equal(nodes('lvnode').length, 5, 'its 5 levels from left to right; no Endless before the campaign is finished');
  assert.equal(nodes('lvnode')[2].disabled, true, 'level 3 is locked');
  assert.ok(nodes('lvnode')[1].className.includes('here'), 'level 2 is the next one');
  nodes('lvnode')[1].onclick();                             /* the first click shows the level's card */
  assert.equal(byId.lvInfo.hidden, false); assert.equal(byId.lvPick.hidden, true);
  assert.ok(texts(byId.lvInfo).includes('Level 1-2'));
  assert.equal(byId.lvBack._text, '◀ World map', 'one Back button: inside a zone it leads to the world map');
  byId.lvBack.onclick();                                    /* back out to the world and in again */
  assert.equal(byId.lvBack._text, 'Back');
  assert.equal(byId.lvMapTitle._text, 'World map'); assert.equal(byId.lvInfo.hidden, true);
  state.profile = { ...state.profile, levels_cleared: STAGES.length };   /* campaign finished: Endless appears */
  await levels.mount(null, {}); nodes('zonenode')[0].onclick();
  assert.ok(nodes('lvnode').at(-1).className.includes('endless')); assert.equal(nodes('lvnode').length, 6);
  state.profile = { ...state.profile, levels_cleared: 1 };
  await levels.mount(null, {}); nodes('zonenode')[0].onclick(); nodes('lvnode')[1].onclick();
  nodes('lvnode')[1].onclick();                             /* clicking it again goes on to the heroes */
  assert.equal(byId.lvPick.hidden, false); assert.equal(byId.lvPickTitle._text, 'Pick your 3 heroes');
  assert.equal(byId.lvCount._text, '0 / 3', 'none picked to start with'); assert.equal(byId.lvStart.disabled, true, 'Start waits for a hero');
  const cards = () => byId.lvHeroes.children;
  cards()[0].onclick(); cards()[2].onclick();
  assert.equal(byId.lvCount._text, '2 / 3'); assert.equal(byId.lvStart.disabled, false);
  cards()[0].onclick(); cards()[2].onclick();             /* deselect both: allowed */
  assert.equal(byId.lvCount._text, '0 / 3'); assert.equal(byId.lvStart.disabled, true);
  cards()[0].onclick(); cards()[2].onclick();
  assert.equal(find(cards()[2], e => e.className === 'pickmark')._text, '✓ 2', 'shows the order they were picked in');
  navs.length = 0;
  await byId.lvStart.onclick();
  assert.deepEqual(saves.at(-1).lineup, ['warrior', 'mage']);
  assert.deepEqual(navs, [{ to: 'play', params: { stage: 2 } }]);
  assert.deepEqual(state.profile.lineup, ['warrior', 'mage']);
});

test('Levels: "Next level" after a win comes straight to choosing heroes; Back returns to the map', async () => {
  await levels.mount(null, { stage: 2 });
  assert.equal(byId.lvPick.hidden, false); assert.equal(byId.lvPickTitle._text, 'Pick your 3 heroes');
  byId.lvBack.onclick();
  assert.equal(byId.lvChoose.hidden, false);
  failNext = true; navs.length = 0;
  assert.match(byId.lvMapTitle._text, /^Act 1 · /, 'back to the zone the level is in');
  byId.lvMap.children.find(c => (c.className || '').includes('lvnode')).onclick();
  byId.lvInfo.children.find(c => c.className === 'go').onclick();   /* or "Choose heroes" on the card */
  byId.lvHeroes.children[0].onclick(); await byId.lvStart.onclick();
  assert.match(byId.lvMsg._text, /^Could not save your lineup: boom/, 'a refused save does not start the match');
  assert.deepEqual(navs, []);
});

test('an older profile ({ hero: itemId }) still works: the item becomes that hero\'s trinket', async () => {
  const { equipment, wornItems } = await import('../js/screens/loadout.js');
  state.profile.equipment = { mage: 'i1' };
  assert.deepEqual(equipment(), { mage: { trinket: 'i1' } });
  assert.deepEqual(wornItems(), { mage: [{ type: 'power_charm', rarity: 0, bonuses: [], ranks: [] }] });
});

test('the items on the result screen: Epic ones first and big, with the name and bonuses written out; the others as icons', async () => {
  const { lootRow } = await import('../js/screens/loadout.js');
  const row = lootRow([{ id: 'a', item_type: 'helm', rarity: 0, bonuses: [] }, { id: 'b', item_type: 'helm', rarity: 3, bonuses: ['Whetstone'], ilvl: 30 }]);
  const [big, small] = row.children;
  assert.equal(big.className, 'bigdrop'); assert.ok(texts(big).includes('Epic item!'));
  assert.ok(texts(big).some(t => /Item level 30/.test(t)), 'its bonuses written out');
  assert.equal(small.className, 'invcell full'); assert.equal(row.children.length, 2);
});

test('ability tooltips: every hero and form has a basic attack and an ultimate tooltip with its numbers', async () => {
  const { attackTip, ultimateTip } = await import('../js/game/ability-tips.js');
  for (const h of HEROES) for (const def of [h, ...(h.evolutions || []).flatMap(st => st.choices.map(c => evolvedDef(h, c)))]) {
    const a = attackTip(def), u = ultimateTip(def);
    assert.equal(a.title, 'Basic attack'); assert.ok(a.lines.length >= 2 && /Damage \d/.test(a.lines.at(-1)), def.id + ': ' + a.lines.at(-1));
    assert.equal(u.tag, 'Ultimate', def.id); assert.ok(u.lines[0] && !/undefined|NaN/.test(u.lines[0] + a.lines.join('')), def.id);
  }
});
