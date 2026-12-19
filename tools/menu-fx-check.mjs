/* Records the effects on the screens outside the match (js/game/ui-fx.js, result-fx.js), with the server stubbed: node
   tools/menu-fx-check.mjs <out-folder> [scenes]. Serve the folder on :8765 first. Scenes (default all): chest (the result
   screen's loot chest and a level up), craft (making an item, turning 5 materials into 1), gems (making and combining
   gems), talents (taking talents to the end of a track), claim (an achievement), sell (selling and disenchanting), path
   (choosing an evolution path), milestone (a new act), relic (the relic choice's chest), equip, reroll (Hoard), respec, title,
   lobby (a player joining), open (a newly opened level on the map), tile (a shop tile bought and upgraded), boon (a boon
   chosen). The page clock is stepped 33 ms a picture; JPEGs go to <out>/<scene>/. Prints page errors. */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = process.argv[2] || 'menu-fx', scenes = (process.argv[3] || 'chest,craft,gems,talents,claim,sell,path,milestone,relic,equip,reroll,respec,title,lobby,open,tile,boon').split(',');
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const errs = [];
/* The server: rpc answers come from window.__rpc (set per scene), tables from window.__tables. */
const STUB = `export function createClient(){
  const table = name => { const c = { select: () => c, order: () => c, eq: () => c, in: () => c, limit: () => c,
    then: (ok, bad) => Promise.resolve({ data: (window.__tables || {})[name] || [], error: null }).then(ok, bad) }; return c; };
  return { rpc: async (n, a) => (window.__rpc ? window.__rpc(n, a) : { data: null, error: { message: 'offline' } }),
    auth: { getSession: async () => ({ data: {} }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) }, from: table, channel: () => { const ch = { on: () => ch, subscribe: cb => { if (cb) cb("SUBSCRIBED"); return ch; }, presenceState: () => ({}), track: async () => {}, untrack: async () => {}, send: async () => {}, unsubscribe: async () => {} }; return ch; }, removeChannel: async () => {} }; }`;
const ITEM = (id, type, rarity) => ({ id, item_type: type, rarity, bonuses: [], bonus_ranks: [], ilvl: 10, created_at: '2026-12-0' + (id.length % 9) });

async function scene(name, setup, act, frames = 70, skip = 0, real = false) {   /* real: on the real clock (the map zoom runs on it) */
  const [vw, vh] = (process.env.VIEW || '1280x720').split('x').map(Number);   /* VIEW=1920x1080: another window size */
  const page = await browser.newPage({ viewport: { width: vw, height: vh } });
  page.on('pageerror', e => errs.push(name + ': ' + e.message));
  page.on('console', m => { if (m.text().startsWith('CHECK ')) console.log('  ' + name + ': ' + m.text().slice(6)); });
  page.on('console', m => { if (m.type() === 'error' && !/offline|Failed to load resource/i.test(m.text())) errs.push(name + ' console: ' + m.text()); });
  await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: 'text/javascript', body: STUB }));
  await page.goto(process.env.GAME_URL || 'http://localhost:8765/index.html'); await page.waitForTimeout(400);
  await page.evaluate(setup); await page.waitForTimeout(2500);
  if (!real) { await page.clock.install({ time: 1e12 }); await page.clock.pauseAt(1e12 + 200); }
  const shots = [];
  await page.evaluate(act).catch(e => errs.push(name + ' act: ' + e.message));
  if (skip) await page.clock.runFor(skip);   /* wait on the page clock first (the lobby asks the server every 4 s) */
  for (let i = 0; i < frames; i++) { if (real) await page.waitForTimeout(20); else await page.clock.runFor(33); shots.push(await page.screenshot(process.env.PNG ? { type: 'png' } : { type: 'jpeg', quality: 82 })); }
  mkdirSync(`${out}/${name}`, { recursive: true });
  shots.forEach((b, i) => writeFileSync(`${out}/${name}/${String(i).padStart(3, '0')}.${process.env.PNG ? 'png' : 'jpg'}`, b));   /* PNG=1: lossless (tools/pixel_audit.py --shot) */
  console.log(name, shots.length);
  await page.close();
}
const profile = `{ id: 'u', username: 't', level: 12, xp: 0, gold: 50000, talents: [], levels_cleared: 40, lineup: ['warrior'], equipment: {}, paths: {},
  materials: [40, 12, 7, 2], stones: 30, talent_points: 30 }`;
const go = (to, params = {}) => `(async () => { const { state } = await import('./js/core/state.js'); state.profile = ${profile};
  window.__tables = { player_items: [${['helm', 'boots', 'power_charm', 'leggings'].map((t, i) => `(${ITEM.toString()})('i${i}', '${t}', ${i % 4})`).join(',')}].map((it, i) => Object.assign(it, [{}, { bonuses: ['Sharpened rounds', 'Quick hands', 'Battle focus'], bonus_ranks: [3, 2, 1] }, {}, { bonuses: ['Sharpened rounds', 'Long barrels', 'Quick hands', 'Battle focus'], bonus_ranks: [4, 3, 2, 1], gems: [{ id: 'g9', gem_type: 'fire', stat: 'fireDamage', rarity: 2, ilvl: 10 }, null] }][i])) };
  (await import('./js/core/bus.js')).bus.emit('nav', { to: '${to}', params: ${JSON.stringify(params)} }); })()`;

if (scenes.includes('chest')) await scene('chest', go('play', { stage: 1 }), `(async () => {
  const ui = await import('./js/game/ui.js'), { chestReveal } = await import('./js/game/result-fx.js'), { lootRow } = await import('./js/screens/loadout.js');
  const drops = [${['helm', 'boots', 'power_charm', 'leggings', 'great_helm'].map((t, i) => `(${ITEM.toString()})('d${i}', '${t}', ${[0, 1, 2, 0, 3][i]})`).join(',')}];
  ui.showOver('Level cleared!', '', { text: '+140 XP, +90 gold, +3 Rough Stone. You found 5 items:', node: chestReveal(lootRow(drops, 3), drops), levelUp: 13 }, true);
  document.getElementById('over').classList.remove('late');
})()`, 110);

if (scenes.includes('craft')) await scene('craft', go('inventory', { tab: 'craft' }), `(async () => {
  window.__rpc = async n => n === 'craft_item' ? { data: { profile: { gold: 49000, materials: [30, 12, 7, 2] }, item: (${ITEM.toString()})('new', 'helm', 2) }, error: null }
    : n === 'convert_material' ? { data: { gold: 49000, materials: [35, 13, 7, 2] }, error: null } : { data: null, error: { message: 'offline' } };

  setTimeout(() => { const conv = document.querySelector('.refine .convert'); if (conv) conv.click(); }, 60);
  setTimeout(() => { const go = document.querySelector('.craftgo'); if (go) go.click(); }, 900);
})()`, 90);

if (scenes.includes('talents')) await scene('talents', go('talents'), `(async () => {
  window.__rpc = async () => ({ data: { talents: [] }, error: null });
  const tracks = document.querySelectorAll('.tltrack'), last = tracks[0] && tracks[0].querySelectorAll('.tlnode'); if (last && last.length) last[last.length - 1].click();
})()`, 45);

if (scenes.includes('claim')) await scene('claim', go('achievements').replace("window.__tables = {", 'window.__tables = { player_progress: Array.from({ length: 12 }, (_, i) => ({ key: "win:" + (i + 1), value: 3 })),'), `(async () => {
  window.__rpc = async () => ({ data: { gold: 51000 }, error: null });
  const b = [...document.querySelectorAll('button')].find(x => x.textContent.trim() === 'Claim' && !x.disabled); if (b) { b.focus(); b.click(); } else console.log('nothing to claim');
})()`, 40);
/* The Achievements screen's Heroes tab (a hero's goals, one ready to claim). */
if (scenes.includes('achheroes')) await scene('achheroes', go('achievements').replace("window.__tables = {", 'window.__tables = { player_progress: [{ key: "hero:mage:1", value: 6 }, { key: "hero:warrior:2", value: 2 }],'), `(async () => {
  const t = [...document.querySelectorAll('#acTabs button')].find(x => x.textContent.startsWith('Heroes')); if (t) t.click();
  const ov = [...document.querySelectorAll('body *')].filter(e => e.scrollHeight > e.clientHeight + 2 && /auto|scroll/.test(getComputedStyle(e).overflowY)); console.log('CHECK scrollable boxes: ' + ov.length);
})()`, 3);
const GEM = (id, type, rarity) => ({ id, gem_type: type, stat: type + 'Damage', rarity, ilvl: 10, item: null, socket: 0, created_at: '2026-12-01' });
if (scenes.includes('gems')) await scene('gems', go('inventory', { tab: 'gems' }).replace("window.__tables = {", `window.__tables = { player_gems: [${['g1', 'g2', 'g3'].map(i => `(${GEM.toString()})('${i}', 'fire', 0)`).join(',')}],`), `(async () => {
  window.__rpc = async n => n === 'craft_gem' ? { data: { profile: { gold: 49900, stones: 20 }, gem: (${GEM.toString()})('new', 'cold', 1) }, error: null }
    : n === 'combine_gems' ? { data: { gem: (${GEM.toString()})('big', 'fire', 1) }, error: null } : { data: null, error: { message: 'offline' } };
  const go = () => [...document.querySelectorAll('#invGems .craftgo')];
  go()[0] && go()[0].click();
  setTimeout(() => { for (let k = 0; k < 3; k++) { const c = [...document.querySelectorAll('#invGems .invcell.full:not(.picked)')].find(c => /Ruby/.test(c.getAttribute('aria-label'))); if (c) c.click(); }
    setTimeout(() => { const b = go().find(x => /Combine/.test(x.textContent)); if (b) b.click(); else console.log('no combine'); }, 300); }, 1100);
})()`, 100);

if (scenes.includes('sell')) await scene('sell', go('inventory', { tab: 'items' }), `(async () => {
  window.__rpc = async n => n === 'sell_item' ? { data: { gold: 50100 }, error: null } : n === 'disenchant_items' ? { data: { materials: [42, 12, 7, 2] }, error: null } : { data: null, error: { message: 'offline' } };
  const twice = re => { const b = [...document.querySelectorAll('.sellbtn')].find(x => re.test(x.textContent)); if (b) { b.click(); [...document.querySelectorAll('.sellbtn')].find(x => /again/i.test(x.textContent))?.click(); } else console.log('no button', re); };
  document.querySelectorAll('.invcell')[0]?.click(); twice(/^Sell/);
  setTimeout(() => { document.querySelectorAll('.invcell')[1]?.click(); twice(/^Disenchant/); }, 1000);
})()`, 70);

if (scenes.includes('path')) await scene('path', go('heroes', { hero: 'warrior' }), `(async () => {
  window.__rpc = async (n, a) => n === 'save_paths' ? { data: { paths: a.p_paths }, error: null } : { data: null, error: { message: 'offline' } };
  document.querySelector('#hrTabs [data-tab="evo"]').click();
  setTimeout(() => { const b = document.querySelector('.evo2row button'); if (b) b.click(); else console.log('no path button'); }, 100);
})()`, 50);

/* Round two (v0.111): the new act's screen, the relic chest, putting an item on, the Hoard reroll, Respec, wearing a title,
   a player joining the lobby, a newly opened level. */
if (scenes.includes('milestone')) await scene('milestone', go('play', { stage: 1 }), `(async () => {
  const ui = await import('./js/game/ui.js'), { actMilestone } = await import('./js/content/unlocks.js');
  const m = actMilestone(10, 11) || actMilestone(9, 10) || actMilestone(19, 20);
  ui.showOver('Level cleared!', '', { text: '+140 XP', node: null }, true); ui.showMilestone(m);
})()`, 70);

if (scenes.includes('relic')) await scene('relic', go('play', { stage: 1 }), `(async () => {
  const { _debug } = await import('./js/game/game.js'); _debug().world.gold = 9999;
  document.getElementById('relic').click();
})()`, 60);

if (scenes.includes('equip')) await scene('equip', go('heroes', { hero: 'warrior' }), `(async () => {
  window.__rpc = async () => ({ data: { lineup: ['warrior'], equipment: {} }, error: null });
  document.querySelector('.hslot').click();
  setTimeout(() => { const b = document.querySelector('.slotpop .iconbtn'); if (b) b.click(); else console.log('no item to equip'); }, 60);
})()`, 40);

if (scenes.includes('reroll')) await scene('reroll', go('play', { stage: 1 }), `(async () => {
  const ui = await import('./js/game/ui.js'), { lootRow } = await import('./js/screens/loadout.js');
  window.__rpc = async n => n === 'reroll_drop' ? (await new Promise(r => setTimeout(r, 500)), { data: (${ITEM.toString()})('rr', 'great_helm', 3), error: null }) : { data: null, error: { message: 'offline' } };
  const drops = [${['helm', 'boots', 'leggings'].map((t, i) => `(${ITEM.toString()})('d${i}', '${t}', ${i})`).join(',')}];
  ui.showOver('Level cleared!', '', { text: 'You found 3 items:', node: lootRow(drops, 0, { run: 'r1', rerolls: 1 }) }, true);
  document.getElementById('over').classList.remove('late');
  setTimeout(() => { document.querySelector('.reroll').click(); document.querySelectorAll('.loot .invcell.full')[0].click(); }, 100);
})()`, 60);

if (scenes.includes('respec')) await scene('respec', go('talents'), `(async () => {
  window.confirm = () => true;
  const tracks = document.querySelectorAll('.tltrack');
  for (const k of [0, 1, 2]) { const n = tracks[k] && tracks[k].querySelectorAll('.tlnode'); if (n && n.length) n[n.length - 1].click(); }
  setTimeout(() => document.getElementById('tlReset').click(), 900);
})()`, 70);

if (scenes.includes('title')) await scene('title', go('achievements').replace("window.__tables = {", 'window.__tables = { player_achievements: [{ id: "act1_clear" }], player_progress: Array.from({ length: 10 }, (_, i) => ({ key: "win:" + (i + 1), value: 3 })),'), `(async () => {
  window.__rpc = async (n, a) => n === 'set_title' ? { data: { title: a.p_title }, error: null } : { data: null, error: { message: 'offline' } };
  document.querySelector('.actitlebtn').click();
  setTimeout(() => { const b = [...document.querySelectorAll('.actitlelist button')].find(x => /Meadow/.test(x.textContent)); if (b) b.click(); else console.log('no title'); }, 60);
})()`, 40);

const LOBBY = members => `{ id: 'L1', name: 'ABCD', host: 'u', is_private: false, stage: 1, max_players: 4, status: 'open', members: [${members}] }`;
if (scenes.includes('lobby')) await scene('lobby', `(async () => { const { state } = await import('./js/core/state.js'); state.profile = ${profile};
  const { coop } = await import('./js/net/session.js'); coop.lobby = ${LOBBY("{ user_id: 'u', slot: 0, username: 't', level: 12 }")};
  (await import('./js/core/bus.js')).bus.emit('nav', { to: 'lobby', params: {} }); })()`, `(async () => {
  window.__rpc = async n => /ping/.test(n) ? { data: ${LOBBY("{ user_id: 'u', slot: 0, username: 't', level: 12 }, { user_id: 'f', slot: 1, username: 'Friend', level: 9 }")}, error: null } : { data: null, error: { message: 'offline' } };
})()`, 140);   /* the lobby asks the server every 4 s on the real clock: the pictures take that long */

if (scenes.includes('open')) await scene('open', go('levels').replace('levels_cleared: 40', 'levels_cleared: 12'), `(async () => {
  const z = document.querySelector('.zonenode.here') || [...document.querySelectorAll('.zonenode')].filter(b => !b.disabled).pop(); if (z) z.click(); else console.log('no zone');
})()`, 70, 0, true);

/* In a match (act 3, where the shop opens): a tile bought then upgraded, and a boon chosen (the real vote command). */
if (scenes.includes('tile')) await scene('tile', go('play', { stage: 12 }), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { toScreen, zoomAt } = await import('./js/game/camera.js');
  const d = _debug(), w = d.world; w.gold = 9999; for (const p of w.players) p.gold = 9999;
  const c = w.path[Math.floor(w.path.length * 0.4)]; let at = null;
  for (let r = 1; r <= 3 && !at; r++) for (let a = -r; a <= r && !at; a++) for (const [x, y] of [[c[0] + a, c[1] - r], [c[0] + a, c[1] + r]]) if (!at && apply(w, { type: 'buyTile', effect: 'greed', cx: x, cy: y }).ok) at = [x, y];
  if (!at) { console.log('no tile'); return; }
  const [sx, sy] = toScreen(d.view.cam, (at[0] + 0.5) * 40, (at[1] + 0.5) * 40); zoomAt(d.view.cam, sx, sy, 1.6); d.view.cam.touched = true;
  setTimeout(() => apply(w, { type: 'upgradeTile', cx: at[0], cy: at[1] }), 900);
  setTimeout(() => apply(w, { type: 'upgradeTile', cx: at[0], cy: at[1] }), 1800);
})()`, 85);

if (scenes.includes('boon')) await scene('boon', go('play', { stage: 12 }), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { MATCH_EFFECTS } = await import('./js/content/match-effects.js');
  const w = _debug().world, ids = Object.keys(MATCH_EFFECTS).slice(0, 3);
  for (const id of ['warrior', 'ranger']) { const c = w.path[6]; for (let r = 1; r <= 3; r++) for (let a = -r; a <= r; a++) if (!w.heroes.some(h => h.def.id === id) && apply(w, { type: 'place', hero: id, cx: c[0] + a, cy: c[1] + r }).ok) break; }
  w.vote = { wave: 1, offers: ids, votes: {}, t: 10 };
  setTimeout(() => { const r = apply(w, { type: 'vote', index: 0 }); if (!r.ok) console.log('vote', r.reason); }, 700);
})()`, 70);

/* The ones not seen before (Dec 9): a gem put into a socket, the hero's hop when an item goes on, the glints on the heroes
   when a boon is chosen, and the "Map: …" banner. Lines the page logs starting with CHECK are printed. */
if (scenes.includes('socket')) await scene('socket', go('heroes', { hero: 'warrior' }).replace("equipment: {}", "equipment: { warrior: { helm: 'i0' } }").replace("window.__tables = {", `window.__tables = { player_gems: [(${GEM.toString()})('g1', 'fire', 2)],`), `(async () => {
  window.__rpc = async (n, a) => n === 'socket_gem' ? { data: { gems: [{ ...(${GEM.toString()})('g1', 'fire', 2), item: a.p_item, socket: a.p_socket }] }, error: null } : { data: { lineup: ['warrior'], equipment: { warrior: { helm: 'i0' } } }, error: null };
  document.querySelector('.hslot[data-slot="helm"]').click();
  setTimeout(() => { const s = document.querySelector('.socket'); if (s) s.click(); else console.log('CHECK no socket'); }, 60);
  setTimeout(() => { const b = document.querySelector('.sockets .slotgrid .iconbtn'); if (b) b.click(); else console.log('CHECK no gem to socket'); }, 200);
})()`, 45);

if (scenes.includes('hop')) await scene('hop', go('heroes', { hero: 'warrior' }), `(async () => {
  window.__rpc = async () => ({ data: { lineup: ['warrior'], equipment: {} }, error: null });
  new MutationObserver(() => { const a = document.querySelector('.hpic .hart'); if (a && a.classList.contains('hop') && !window.__hopEl) { window.__hopEl = a; console.log('CHECK hop on the hero picture'); setTimeout(() => console.log('CHECK after 200 ms: still on screen ' + a.isConnected + ', moved ' + getComputedStyle(a).transform), 200); } }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  document.querySelector('.hslot').click();
  setTimeout(() => { const b = document.querySelector('.slotpop .iconbtn'); if (b) b.click(); else console.log('CHECK no item to equip'); }, 60);
})()`, 30);

const MATCH = `const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js');
  const w = _debug().world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  for (const id of ['warrior', 'ranger', 'mage']) { const c = w.path[6]; let ok = false; for (let r = 1; r <= 3 && !ok; r++) for (let a = -r; a <= r && !ok; a++) for (const b of [-r, r]) if (!ok && apply(w, { type: 'place', hero: id, cx: c[0] + a, cy: c[1] + b }).ok) ok = true; }
  console.log('CHECK heroes placed: ' + w.heroes.length);`;
if (scenes.includes('boonheroes')) await scene('boonheroes', go('play', { stage: 12 }).replace("lineup: ['warrior']", "lineup: ['warrior', 'ranger', 'mage']"), `(async () => {
  ${MATCH}
  const { MATCH_EFFECTS } = await import('./js/content/match-effects.js');
  w.vote = { wave: 1, offers: Object.keys(MATCH_EFFECTS).slice(3, 6), votes: {}, t: 10 };
  setTimeout(() => apply(w, { type: 'vote', index: 0 }), 600);
})()`, 50);

if (scenes.includes('mapvote')) await scene('mapvote', go('play', { stage: 12 }).replace("lineup: ['warrior']", "lineup: ['warrior', 'ranger', 'mage']"), `(async () => {
  ${MATCH}
  w.vote = { kind: 'map', wave: 0, offers: ['storm', 'ley', 'fog'], votes: {}, t: 10 };
  setTimeout(() => { const r = apply(w, { type: 'vote', index: 0 }); console.log('CHECK map vote ' + (r.ok ? 'ok, map ' + w.mapEffect : r.reason)); }, 600);
})()`, 50);

/* Still screens to look at (2 frames each). */
for (const [name, to, params] of [['look_relics', 'relics', {}], ['look_inventory', 'inventory', {}], ['look_heroes', 'heroes', { hero: 'warrior' }]])
  if (scenes.includes(name)) await scene(name, go(to, params), `(async () => {})()`, 2);
for (const [name, to, params, sel] of [['tip_item', 'inventory', {}, '.invcell'], ['tip_heroitem', 'heroes', { hero: 'warrior' }, '.hslot']])
  if (scenes.includes(name)) await scene(name, go(to, params).replace("equipment: {}", "equipment: { warrior: { helm: 'i3', trinket: 'i1' } }"), `(async () => {
  const c = document.querySelectorAll('${sel}')[0]; const r = c.getBoundingClientRect();
  c.dispatchEvent(new PointerEvent('pointerenter', { clientX: r.right, clientY: r.top + 10, bubbles: true }));
})()`, 3);

/* The match HUD (Dec 9): the gap to the screen's edge, the gold lines, a selected hero's range, coins from kills at x3. */
if (scenes.includes('hud')) await scene('hud', go('play', { stage: 12 }).replace("lineup: ['warrior']", "lineup: ['warrior', 'ranger', 'mage']"), `(async () => {
  ${MATCH}
  const d = _debug(); d.view.selected = w.heroes.find(h => h.def.id === 'ranger') || w.heroes[0]; d.view.speed = 3;
  apply(w, { type: 'wave' });
})()`, 120);
/* Combat feel (Dec 9): a summoned boss arrives (the match holds still a moment), its big life bar, hits that spray away
   from the hero and push the enemy back. */
/* Wind (Dec 9): the trees beside the map leaning in the breeze and the gusts, leaves drifting; 8 s, zoomed in. */
if (scenes.includes('wind')) await scene('wind', go('play', { stage: 12 }), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { toScreen, zoomAt } = await import('./js/game/camera.js'), { gustAt } = await import('./js/game/wind.js');
  const d = _debug(); const [sx, sy] = toScreen(d.view.cam, -150, 170); zoomAt(d.view.cam, sx, sy, 1.5); d.view.cam.touched = true;
  const t0 = performance.now() / 1000; let most = 0; for (let t = 0; t < 8; t += 0.1) most = Math.max(most, gustAt(t0 + t));
  console.log('CHECK strongest gust in the next 8 s: ' + most.toFixed(2));
})()`, 240);
/* Every moment that plays on a hero, one after another every 1.5 s (zoomed on the Warrior), to compare them: ultimate,
   level up, relic, legendary relic, evolution, shop tile upgrade. The page logs each one's name when it starts. */
if (scenes.includes('herofx')) await scene('herofx', go('play', { stage: 2 }), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { toScreen, zoomAt } = await import('./js/game/camera.js');
  const juice = await import('./js/game/juice.js'), pfx = await import('./js/game/pixelfx.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  const c = w.path[4]; let h; for (let r = 1; r <= 3 && !h; r++) for (let a = -r; a <= r && !h; a++) for (const b of [-r, r]) if (!h && apply(w, { type: 'place', hero: 'warrior', cx: c[0] + a, cy: c[1] + b }).ok) h = w.heroes[0];
  const [sx, sy] = toScreen(d.view.cam, h.x, h.y - 30); zoomAt(d.view.cam, sx, sy, 2.2); d.view.cam.touched = true; { const { panBy } = await import('./js/game/camera.js'), [hx, hy] = toScreen(d.view.cam, h.x, h.y - 30); panBy(d.view.cam, innerWidth / 2 - hx, innerHeight / 2 - hy); }
  const { MATCH_RELICS } = await import('./js/content/match-relics.js'), { LEGENDARIES } = await import('./js/content/legendaries.js'), { TILE_EFFECTS } = await import('./js/content/shop.js');
  const E = (n, d) => w.ev.emit(n, d);
  const steps = [   /* through the game's own events, as in a match */
    ['ultimate', () => E('ultimate', { hero: h })],
    ['level up', () => E('levelUp', { hero: h })],
    ['relic', () => E('relic', { player: 0, relic: MATCH_RELICS[0], ri: 2 })],
    ['legendary relic', () => E('legendary', { player: 0, id: Object.keys(LEGENDARIES)[0] })],
    ['evolution', () => { h.def = { ...h.def, name: 'Berserker', color: '#d0443a' }; E('evolve', { hero: h }); }],
    ['shop tile upgrade', () => E('tile', { tile: { cx: h.cx, cy: h.cy, effect: Object.keys(TILE_EFFECTS)[0], level: 2 }, up: true })]];
  steps.forEach(([n, f], i) => setTimeout(() => { console.log('CHECK fx ' + n); f(); }, 600 + i * 1500));
})()`, 300);
/* Batch 1 of EFFECTS-SPEC.md (Dec 11): hits by damage type, crits (hit-stop, star), deaths (the spirit), kill coins, then
   the gate: an enemy gets through, the torches flare and the edge pulses red twice. */
if (scenes.includes('hits')) await scene('hits', go('play', { stage: 7 }).replace("lineup: ['warrior']", "lineup: ['warrior', 'mage', 'ranger']"), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { toScreen, zoomAt, panBy } = await import('./js/game/camera.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  for (const id of ['warrior', 'mage', 'ranger']) { const c = w.path[5]; let ok = false; for (let r = 1; r <= 3 && !ok; r++) for (let a = -r; a <= r && !ok; a++) for (const b of [-r, r]) if (!ok && apply(w, { type: 'place', hero: id, cx: c[0] + a, cy: c[1] + b }).ok) ok = true; }
  for (const h of w.heroes) h.s.critChance = 0.5;
  const c = w.path[5], [sx, sy] = toScreen(d.view.cam, (c[0] + 0.5) * 40, (c[1] + 0.5) * 40); zoomAt(d.view.cam, sx, sy, 2.2); d.view.cam.touched = true;
  { const [hx, hy] = toScreen(d.view.cam, (c[0] + 0.5) * 40, (c[1] + 0.5) * 40); panBy(d.view.cam, innerWidth / 2 - hx, innerHeight / 2 - hy); }
  apply(w, { type: 'wave' });
  setTimeout(() => { const g = w.path[w.path.length - 1], [gx, gy] = toScreen(d.view.cam, (g[0] + 0.5) * 40, (g[1] + 0.5) * 40 - 20); panBy(d.view.cam, innerWidth / 2 - gx, innerHeight / 2 - gy); setTimeout(() => { console.log('CHECK escape'); w.ev.emit('escape', { enemy: w.enemies[0] || { def: {}, x: 0, y: 0 } }); }, 300); }, 7000);
})()`, 280);
/* Batch 2 of EFFECTS-SPEC.md (Dec 11): summoned bosses arriving and using their abilities (steal, ward, blink, split), then a
   summoner calling minions and losing them (its shield breaks). */
if (scenes.includes('bossfx')) await scene('bossfx', go('play', { stage: 2 }), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { toScreen, zoomAt, panBy } = await import('./js/game/camera.js');
  const { spawnEnemy } = await import('./js/engine/enemies.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  apply(w, { type: 'wave' }); w.enemies.length = 0;
  const at = 4, c = w.path[at], look = () => { const [x, y] = toScreen(d.view.cam, (c[0] + 0.5) * 40, (c[1] + 0.5) * 40 - 20); panBy(d.view.cam, innerWidth / 2 - x, innerHeight / 2 - y); };
  { const [sx, sy] = toScreen(d.view.cam, (c[0] + 0.5) * 40, (c[1] + 0.5) * 40); zoomAt(d.view.cam, sx, sy, 2.2); d.view.cam.touched = true; look(); }
  const E = (n, x) => w.ev.emit(n, x), spawn = (t, off = 0) => { const e = spawnEnemy(w, t, (at - 1 + off) * 40); e.speed *= 0.3; return e; };
  const step = (ms, f) => setTimeout(f, ms);
  let b;
  step(300, () => { console.log('CHECK arrive + steal'); b = spawn('bossThief'); });
  step(1500, () => E('steal', { enemy: b, gold: w.players.map(() => 10) }));
  step(2800, () => { console.log('CHECK ward'); b.dead = true; w.enemies.length = 0; b = spawn('bossWarded'); });
  step(3800, () => { b.ward = { type: 'fire', mult: 0.25 }; E('ward', { enemy: b, type: 'fire' }); });
  step(5200, () => { console.log('CHECK blink'); b.dead = true; w.enemies.length = 0; b = spawn('bossBlinker', -0.5); });
  step(6200, () => { const x = b.x, y = b.y; b.d += 80; E('blink', { enemy: b, x, y }); });
  step(7600, () => { console.log('CHECK split'); b.dead = true; w.enemies.length = 0; b = spawn('bossSplitter'); });
  step(8600, () => { b.hp = b.max * 0.4; });
  step(10000, () => { console.log('CHECK summon'); for (const e of w.enemies) e.dead = true; w.enemies.length = 0; b = spawn('summoner'); b.speed *= 0.2; });
  step(12600, () => { console.log('CHECK shield breaks'); for (const m of (b.brood || [])) { m.hp = 0; m.dead = true; } });
})()`, 420);
/* Batch 3 of EFFECTS-SPEC.md (Dec 11): hero abilities (execute, pin, sanctuary, heresy, quake, trap, orb) and ailments. */
if (scenes.includes('abilityfx')) await scene('abilityfx', go('play', { stage: 2 }), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { toScreen, zoomAt, panBy } = await import('./js/game/camera.js');
  const { spawnEnemy } = await import('./js/engine/enemies.js'), { applyEffect } = await import('./js/engine/effects.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  apply(w, { type: 'wave' }); w.enemies.length = 0; w.spawnLeft = 1e9; w.spawnT = 1e9;
  const at = 4, first = spawnEnemy(w, 'grunt', at * 40), cx = first.x, cy = first.y; w.enemies.length = 0;
  { const [sx, sy] = toScreen(d.view.cam, cx, cy); zoomAt(d.view.cam, sx, sy, 2.2); d.view.cam.touched = true; const [x, y] = toScreen(d.view.cam, cx, cy - 20); panBy(d.view.cam, innerWidth / 2 - x, innerHeight / 2 - y); }
  const E = (n, x) => w.ev.emit(n, x), step = (ms, f) => setTimeout(f, ms);
  const grunt = (off = 0) => { const e = spawnEnemy(w, 'grunt', (at + off) * 40); e.speed = 0.01; e.hp = e.max = 1e9; return e; };
  const hero = { x: cx, y: cy + 20, s: { range: 90 }, def: {} };
  let e;
  step(300, () => { console.log('CHECK execute'); e = grunt(); });
  step(800, () => E('execute', { enemy: e }));
  step(1800, () => { console.log('CHECK wall slam'); E('shoved', { enemy: e, x: e.x + 60, y: e.y, wall: true }); });
  step(2800, () => { console.log('CHECK sanctuary'); E('sanctuary', { enemy: e }); });
  step(4000, async () => { console.log('CHECK heresy'); (await import('./js/game/juice.js')).onHeresy([{ x: cx + 30, y: cy - 12 }], false, 1); });
  step(5000, () => { console.log('CHECK quake'); E('tectonic', { hero }); });
  step(6200, () => { console.log('CHECK trap'); E('trap', { zone: { x: cx + 30, y: cy } }); });
  step(7000, () => { console.log('CHECK orb'); E('orbBurst', { x: cx, y: cy, r: 50 }); });
  step(8200, () => { console.log('CHECK ailments'); w.enemies.length = 0; const es = [-2, -1, 0, 1, 2].map(grunt);
    const ids = ['burn', 'shock', 'chill', 'freeze', 'poison']; es.forEach((x, i) => { applyEffect(x, ids[i], ids[i] === 'chill' ? 3 : { t: 3, dps: 0 }); E('ailment', { enemy: x, id: ids[i] }); });
    step(2500, () => { delete es[3].fx.freeze; console.log('CHECK thaw'); }); });
})()`, 400);
/* Batch 4 of EFFECTS-SPEC.md (Dec 11): rewards in a match: a boss prize (a pinata), the gamble's results (jackpot, a
   relic, nothing) and the win (the heroes jump, fireworks). */
if (scenes.includes('rewardfx')) await scene('rewardfx', go('play', { stage: 2 }), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { toScreen, zoomAt, panBy } = await import('./js/game/camera.js');
  const { spawnEnemy } = await import('./js/engine/enemies.js'), juice = await import('./js/game/juice.js'), pfx = await import('./js/game/pixelfx.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  const c = w.path[4], hs = [];
  w.me.shop = true; console.log('CHECK lineup ' + JSON.stringify(w.me.lineup));
  for (const hero of (w.me.lineup || ['warrior']).slice(0, 3)) { let done = false; for (let r = 1; r <= 3 && !done; r++) for (let a = -r; a <= r && !done; a++) for (const b of [-r, r]) if (!done && apply(w, { type: 'place', hero, cx: c[0] + a, cy: c[1] + b }).ok) { done = true; hs.push(w.heroes[w.heroes.length - 1]); } }
  apply(w, { type: 'wave' }); w.enemies.length = 0; w.spawnLeft = 1e9; w.spawnT = 1e9;
  const cx = (c[0] + 0.5) * 40, cy = (c[1] + 0.5) * 40;
  { const [sx, sy] = toScreen(d.view.cam, cx, cy); zoomAt(d.view.cam, sx, sy, 1.6); d.view.cam.touched = true; const [x, y] = toScreen(d.view.cam, cx, cy + 40); panBy(d.view.cam, innerWidth / 2 - x, innerHeight / 2 - y); }
  const step = (ms, f) => setTimeout(f, ms), me = w.players[0];
  const gamble = (id, n) => { me.lastGamble = { id, got: [], paid: 50, n }; w.ev.emit('gamble', { player: 0, result: me.lastGamble }); };
  step(300, () => { console.log('CHECK prize'); const b = spawnEnemy(w, 'bossThief', 3 * 40); b.speed = 0.01; step(400, () => { w.ev.emit('prize', { enemy: b, gold: 120 }); b.dead = true; w.enemies.length = 0; }); });
  step(2600, () => { console.log('CHECK jackpot'); gamble('jackpot', 1); });
  step(4400, () => { console.log('CHECK relic'); gamble('relic', 2); });
  step(6000, () => { console.log('CHECK nothing'); gamble('nothing', 3); });
  step(7600, () => { console.log('CHECK win'); juice.onWin(w.heroes); [[0.3, 0.35], [0.7, 0.3], [0.5, 0.2]].forEach(([fx, fy], i) => setTimeout(() => pfx.playMenuAt('victory', fx, fy), i * 350)); });
})()`, 300);
/* PROJECTILES-SPEC.md batch 1 (Dec 11): the Mage, Priest, Warlock and Druid shooting (pixelfx shots and landings), close
   up; 'shots3' at x3. */
for (const [nm, sp, team] of [['shots', 1, ['mage', 'priest', 'warlock']], ['shots3', 3, ['mage', 'priest', 'warlock']], ['shotsd', 1, ['druid', 'mage', 'priest']], ['shotsr', 1, ['ranger', 'rogue', 'mage']], ['shotsr3', 3, ['ranger', 'rogue', 'mage']]]) if (scenes.includes(nm)) await scene(nm, go('play', { stage: 7 }).replace("lineup: ['warrior']", 'lineup: ' + JSON.stringify(team)), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { toScreen, zoomAt, panBy } = await import('./js/game/camera.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  const c = w.path[6];
  for (const id of ${JSON.stringify(team)}) { let ok = false; for (let r = 1; r <= 3 && !ok; r++) for (let a = -r; a <= r && !ok; a++) for (const b of [-r, r]) if (!ok && apply(w, { type: 'place', hero: id, cx: c[0] + a, cy: c[1] + b }).ok) ok = true; }
  const [sx, sy] = toScreen(d.view.cam, (c[0] + 0.5) * 40, (c[1] + 0.5) * 40); zoomAt(d.view.cam, sx, sy, 3); d.view.cam.touched = true;
  { const [hx, hy] = toScreen(d.view.cam, (c[0] + 0.5) * 40, (c[1] + 0.5) * 40); panBy(d.view.cam, innerWidth / 2 - hx, innerHeight / 2 - hy); }
  d.view.speed = ${sp};
  apply(w, { type: 'wave' }); w.spawnLeft = 1e9;
})()`, 90, 0, true);
/* The casters' shots side by side, big (x4), each flying across then landing, on the board's ground colour: a review bench. */
/* Batch 6 in a match: the last ability moments, pushed straight into the world on a wave: the Infernal's meteor (and its
   explosion), Moonfall (the moon and its burst), Bramble spikes from thorn patches, Judgement's sword, the Crusader's spear
   and its landing. 'moments3' at x3. */
for (const [nm, sp] of [['moments', 1], ['moments3', 3]]) if (scenes.includes(nm)) await scene(nm, go('play', { stage: 7 }).replace("lineup: ['warrior']", "lineup: ['warlock', 'druid', 'paladin']"), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { toScreen, zoomAt, panBy } = await import('./js/game/camera.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  const c = w.path[6];
  for (const id of ['warlock', 'druid', 'paladin']) { let ok = false; for (let r = 1; r <= 3 && !ok; r++) for (let a = -r; a <= r && !ok; a++) for (const b of [-r, r]) if (!ok && apply(w, { type: 'place', hero: id, cx: c[0] + a, cy: c[1] + b }).ok) ok = true; }
  const [sx, sy] = toScreen(d.view.cam, (c[0] + 0.5) * 40, (c[1] + 0.5) * 40); zoomAt(d.view.cam, sx, sy, 2.4); d.view.cam.touched = true;
  setTimeout(() => { const es = w.enemies.filter(q => !q.dead); if (!es.length) return; const mx = es.reduce((a, q) => a + q.x, 0) / es.length, my = es.reduce((a, q) => a + q.y, 0) / es.length, [hx, hy] = toScreen(d.view.cam, mx, my); panBy(d.view.cam, innerWidth / 2 - hx, innerHeight / 2 - hy + 40); }, 1500 / ${sp});   /* on the enemies */
  d.view.speed = ${sp};
  apply(w, { type: 'wave' }); w.spawnLeft = 1e9;
  setInterval(() => w.enemies.forEach((e, i) => { e.hp = e.max = 1e7; if (e.d > 270) e.d = 190 + (i * 23) % 50; }), 50);
  let n = 0;
  setInterval(() => {
    const es = w.enemies.filter(q => !q.dead), [wl, dr, pa] = w.heroes; n++;
    if (!es.length || !wl) return;
    const e = es[n % es.length], k = n % 5;
    if (k === 0) w.zones.push({ type: 'meteor', owner: wl, x: e.x, y: e.y, r: 60, t: 0.6, life: 0.6 });
    else if (k === 1) w.zones.push({ type: 'moonfall', owner: dr, x: e.x, y: e.y, r: 70, t: 0.6, fall: 0.6, scale: 0.01 });
    else if (k === 2) w.zones.push({ type: 'thorns', owner: dr, x: e.x, y: e.y, r: 22, t: 0.8, life: 1.5, every: 9, scale: 0, next: 9, spikeT: 0.45 });
    else if (k === 3) w.zones.push({ type: 'judgement', owner: pa, x: e.x, y: e.y, r: 26, t: 0.5, life: 0.5 });
    else { const dd = Math.hypot(e.x - pa.x, e.y - pa.y) || 1; w.projs.push({ type: 'spear', owner: pa, x: pa.x, y: pa.y, tx: e.x, ty: e.y, dx: (e.x - pa.x) / dd, dy: (e.y - pa.y) / dd, left: dd }); }
  }, 450 / ${sp});
})()`, 120, 0, true);

/* Batch 5 in a match: lightning. Strikes from the sky, chain lightning from the Mage jumping between the enemies (with a
   crackle on each), the Paladin's chain, the Warlock's drain line. 'bolts3' at x3. */
for (const [nm, sp] of [['bolts', 1], ['bolts3', 3]]) if (scenes.includes(nm)) await scene(nm, go('play', { stage: 7 }).replace("lineup: ['warrior']", "lineup: ['mage', 'warlock', 'paladin']"), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { toScreen, zoomAt, panBy } = await import('./js/game/camera.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  const c = w.path[6];
  for (const id of ['mage', 'warlock', 'paladin']) { let ok = false; for (let r = 1; r <= 3 && !ok; r++) for (let a = -r; a <= r && !ok; a++) for (const b of [-r, r]) if (!ok && apply(w, { type: 'place', hero: id, cx: c[0] + a, cy: c[1] + b }).ok) ok = true; }
  const [sx, sy] = toScreen(d.view.cam, (c[0] + 0.5) * 40, (c[1] + 0.5) * 40); zoomAt(d.view.cam, sx, sy, 2.4); d.view.cam.touched = true;
  { const [hx, hy] = toScreen(d.view.cam, (c[0] + 0.5) * 40, (c[1] + 0.5) * 40); panBy(d.view.cam, innerWidth / 2 - hx, innerHeight / 2 - hy); }
  d.view.speed = ${sp};
  apply(w, { type: 'wave' }); w.spawnLeft = 1e9;
  setInterval(() => w.enemies.forEach((e, i) => { e.hp = e.max = 1e7; if (e.d > 270) e.d = 190 + (i * 23) % 50; }), 50);
  let n = 0;
  setInterval(() => {
    const es = w.enemies.filter(q => !q.dead), [m, wl, pa] = w.heroes; n++;
    if (!es.length || !m) return;
    const k = n % 4;
    if (k === 0) { const e = es[n % es.length]; w.fx.strike(e.x, e.y); }
    else if (k === 1) { let from = m, px = m.x, py = m.y; for (const e of es.slice(0, 4)) { w.fx.beam(px, py, e.x, e.y, 0.12, '#ffe45c', undefined, from, e); px = e.x; py = e.y; from = e; } }
    else if (k === 2 && pa) { const e = es[0]; w.fx.beam(pa.x, pa.y - 6, e.x, e.y, 0.12, 'rgba(200,200,190,.85)', 2); }
    else if (wl) { const e = es[es.length - 1]; w.fx.beam(wl.x, wl.y - 8, e.x, e.y, 0.15, 'rgba(154,92,214,.8)', 3); }
  }, 300 / ${sp});
})()`, 110, 0, true);

/* Batch 4 in a match: the melee slash, the Warrior's, Rogue's and Paladin's first evolved forms (hand-timed attacks) on a
   wave. 'slashes3' at x3. */
for (const [nm, sp] of [['slashes', 1], ['slashes3', 3]]) if (scenes.includes(nm)) await scene(nm, go('play', { stage: 7 }).replace("lineup: ['warrior']", "lineup: ['warrior', 'rogue', 'paladin']"), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { toScreen, zoomAt, panBy } = await import('./js/game/camera.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  const c = w.path[6];
  for (const id of ['warrior', 'rogue', 'paladin']) { let ok = false; for (let r = 1; r <= 2 && !ok; r++) for (let a = -r; a <= r && !ok; a++) for (const b of [-r, r]) if (!ok && apply(w, { type: 'place', hero: id, cx: c[0] + a, cy: c[1] + b }).ok) ok = true; }
  for (const h of w.heroes) { h.level = 15; h.xp = 0; apply(w, { type: 'evolve', id: h.id, choice: 0 }); }
  const [sx, sy] = toScreen(d.view.cam, (c[0] + 0.5) * 40, (c[1] + 0.5) * 40); zoomAt(d.view.cam, sx, sy, 2.4); d.view.cam.touched = true;
  { const [hx, hy] = toScreen(d.view.cam, (c[0] + 0.5) * 40, (c[1] + 0.5) * 40); panBy(d.view.cam, innerWidth / 2 - hx, innerHeight / 2 - hy); }
  d.view.speed = ${sp};
  apply(w, { type: 'wave' }); w.spawnLeft = 1e9;
  setInterval(() => w.enemies.forEach((e, i) => { e.hp = e.max = 1e7; if (e.d > 270) e.d = 190 + (i * 23) % 50; }), 50);   /* they stay in reach and live */
})()`, 110, 0, true);

/* Batch 3 in a match: the Mage's shots and ultimate things fired straight into the world from the heroes (they only come
   with evolved forms and ultimates): fire, cold and lightning bolts, both bottles, Hellfire, the Fusion orb, the lance,
   the locusts. 'lobs3' at x3. */
for (const [nm, sp, only] of [['lobs', 1], ['lobs3', 3], ['flasks', 1, 3]]) if (scenes.includes(nm)) await scene(nm, go('play', { stage: 7 }).replace("lineup: ['warrior']", "lineup: ['mage', 'warlock', 'priest']"), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { toScreen, zoomAt, panBy } = await import('./js/game/camera.js');
  const { lob, pulseZone } = await import('./js/engine/kits/common.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  const c = w.path[6];
  for (const id of ['mage', 'warlock', 'priest']) { let ok = false; for (let r = 1; r <= 3 && !ok; r++) for (let a = -r; a <= r && !ok; a++) for (const b of [-r, r]) if (!ok && apply(w, { type: 'place', hero: id, cx: c[0] + a, cy: c[1] + b }).ok) ok = true; }
  const [sx, sy] = toScreen(d.view.cam, (c[0] + 0.5) * 40, (c[1] + 0.5) * 40); zoomAt(d.view.cam, sx, sy, 2.4); d.view.cam.touched = true;
  { const [hx, hy] = toScreen(d.view.cam, (c[0] + 0.5) * 40, (c[1] + 0.5) * 40); panBy(d.view.cam, innerWidth / 2 - hx, innerHeight / 2 - hy); }
  d.view.speed = ${sp};
  apply(w, { type: 'wave' }); w.spawnLeft = 1e9;
  let n = 0;
  setInterval(() => {
    const h = w.heroes[n % w.heroes.length], e = w.enemies.find(q => !q.dead); n++;
    if (!h || !e) return;
    const len = Math.hypot(e.x - h.x, e.y - h.y) || 1, dx = (e.x - h.x) / len, dy = (e.y - h.y) / len;
    const k = ${only === undefined ? 'n % 9' : only};   /* flasks: the Alchemist's bottle only */
    if (k < 3) w.projs.push({ type: 'bolt', owner: h, target: e, x: h.x, y: h.y, dx, dy, size: 4, as: ['fire', 'cold', 'lightning'][k], look: 'orb', speed: 0, color: '#fff' });
    else if (k === 3) w.projs.push({ type: 'bolt', owner: h, target: e, x: h.x, y: h.y, dx, dy, size: 4, as: 'fire', look: 'flask', speed: 0, color: '#fff' });
    else if (k === 4) w.projs.push({ type: 'flask', owner: h, x: h.x, y: h.y, sx: h.x, sy: h.y, tx: e.x, ty: e.y, t: 0, dur: Math.max(0.2, len / 320), land: 'poisonpool' });
    else if (k === 5) w.projs.push(lob(h, e.x, e.y, 200, pulseZone(h, 0, 0, { r: 30, t: 2, every: 0.5, scale: 0.1, look: 'hellfire' }), 'hellfire'));
    else if (k === 6) w.projs.push({ type: 'orb', owner: h, target: e, x: h.x, y: h.y, tx: e.x, ty: e.y, dx: 1, dy: 0, scale: 0.1 });
    else if (k === 7) w.projs.push({ type: 'lance', owner: h, x: h.x, y: h.y - 8, dx, dy, dist: 0, max: 200, hit: new Set(), scale: 1, color: '#fff' });
    else w.projs.push({ type: 'swarm', owner: h, d: (w.path.length - 1.001) * 40, x: 0, y: 0, next: 0 });
  }, 260 / ${sp});
})()`, 110, 0, true);

/* Shots side by side, big (x4), each flying across then landing, on the board's ground colour: review benches.
   rows: [shot, hit, label, { live: more on its aim, hit: the hit's options, tilt: px it climbs, charge: s of wind-up, spin }] */
const BENCHES = {
  shotbench: [['fusionShot', 'fusionHit', 'Mage'], ['lightShot', 'lightHit', 'Priest'], ['skullShot', 'skullHit', 'Warlock'], ['leafShot', 'leafHit', 'Druid', { tilt: 25 }], ['shardShot', 'shardHit', 'other spells']],
  weaponbench: [['arrowShot', 'physHit', 'arrow', { live: { kind: 'plain' }, hit: { stick: 'plain' } }], ['arrowShot', 'physHit', 'Marksman', { live: { kind: 'gold' }, hit: { stick: 'gold' } }],
    ['arrowShot', 'physHit', 'Hunter', { live: { kind: 'toxic' }, hit: { stick: 'toxic' } }], ['dartShot', 'physHit', 'dart'], ['daggerShot', 'physHit', 'Toxicologist'],
    ['swordShot', 'physHit', 'Commander', { hit: { big: true } }], ['holySpear', 'holyFlash', 'Crusader', { hit: { big: true } }], ['pierceShot', 'physHit', 'piercing shot', { charge: 0.35, live: { charge: 0 } }],
    ['boomerangShot', 'physHit', 'boomerang', { spin: true, tilt: 18 }]],
  elementbench: [['fireShot', 'fireHit', 'fire'], ['iceShot', 'iceHit', 'cold'], ['zapShot', 'physHit', 'lightning'], ['flaskShot', 'splashHit', 'Alchemist', { live: { kind: 'fire' }, hit: { kind: 'fire' }, lob: 30 }],
    ['flaskShot', 'splashHit', 'poison flask', { live: { kind: 'toxic' }, hit: { kind: 'toxic', big: true }, lob: 36 }], ['meteorShot', 'splashHit', 'Hellfire', { hit: { kind: 'fire', big: true, glass: false }, lob: 40 }],
    ['orbShot', 'fusionHit', 'Fusion orb', { live: { scale: 1.8 } }], ['lanceShot', 'lightHit', 'Archangel', { live: { charge: 0, len: 56 } }], ['swarmShot', 'leafHit', 'locusts']]
};
for (const [bench, rows] of Object.entries(BENCHES)) if (scenes.includes(bench)) await scene(bench, go('menu'), `(async () => {
  const { MODS, USES } = await import('./js/game/pixelfx.js'), core = await import('./js/vendor/pixelfx/core/index.js');
  const rows = ${JSON.stringify(rows)}, RH = rows.length > 6 ? (rows.some(r => r[3] && r[3].lob) ? 38 : 32) : 40;
  const K = 4, W = 320, cv = document.createElement('canvas'); cv.width = W * K; cv.height = rows.length * RH * K;
  Object.assign(cv.style, { position: 'fixed', left: '20px', top: '20px', zIndex: 99, imageRendering: 'pixelated', background: '#3d5a2c', width: W * K / 2 + 'px', height: rows.length * RH * K / 2 + 'px' });
  document.body.append(cv); const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = false;
  const make = (key, o) => { const m = MODS[USES[key].effect], [w, h] = m.meta.size, [ox, oy] = m.meta.origin; return { fx: core.createFx(m, { x: ox, y: oy, ...o }), f: core.createFrame(w, h), w, h, ox, oy, img: new ImageData(w, h) }; };
  const paint = (e, x, y) => { core.clearFrame(e.f); e.fx.draw(e.f, 'back'); e.fx.draw(e.f, 'front'); core.composite(e.f, e.img.data, null); const c2 = new OffscreenCanvas(e.w, e.h); c2.getContext('2d').putImageData(e.img, 0, 0); ctx.drawImage(c2, (x - e.ox) * K, (y - e.oy) * K, e.w * K, e.h * K); };
  const state = rows.map((r, i) => { const o = r[3] || {}; return { r, o, i, t: 0, shot: null, hit: null, aim: null }; });
  let last = performance.now();
  const tick = now => { const dt = Math.min(0.05, (now - last) / 1000); last = now; ctx.clearRect(0, 0, cv.width, cv.height);
    for (const s of state) { s.t += dt; const o = s.o, y = RH / 2 + s.i * RH, ch = o.charge || 0, T = s.t % (1.5 + ch), tilt = o.tilt || 0;
      if (T < dt || !s.shot) { s.aim = { a: tilt ? -Math.atan2(tilt, 230) : 0, vx: 230 / 0.8, vy: -tilt / 0.8, ...(o.live || {}) }; if (ch) s.aim.charge = ch; s.shot = make(s.r[0], { aim: s.aim }); s.hit = null; }
      if (T < ch) { s.aim.charge = ch - T; s.aim.vx = s.aim.vy = 0; s.shot.fx.update(dt); paint(s.shot, 30, y); }
      else if (T < ch + 0.8) { const u = (T - ch) / 0.8; if (ch) { s.aim.charge = 0; s.aim.vx = 230 / 0.8; } if (o.spin) s.aim.a += dt * 25; if (o.lob) { s.aim.h = Math.sin(u * Math.PI) * o.lob * 2 * 0.5; s.aim.hmax = o.lob; } s.shot.fx.update(dt); paint(s.shot, 30 + u * 230, y - u * tilt); }
      else { if (!s.hit) s.hit = make(s.r[1], { dir: [1, 0], ...(o.hit || {}) }); s.hit.fx.update(dt); paint(s.hit, 262, y - tilt); }
      ctx.fillStyle = '#fff'; ctx.font = (6 * K) + 'px monospace'; ctx.fillText(s.r[2], 4 * K, (y - RH / 2 + 7) * K); }
    requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
})()`, 90);
/* The Pixel Lab effect sheets that used to pop in whole (render.js FX grow, FLICKER): each plays once, side by side. */
if (scenes.includes('sheets')) await scene('sheets', go('play', { stage: 2 }), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { addFx, addAnim } = await import('./js/game/render.js'), { toScreen, zoomAt, panBy } = await import('./js/game/camera.js');
  const d = _debug(), w = d.world, c = w.path[4], cx = (c[0] + 0.5) * 40, cy = (c[1] + 0.5) * 40;
  { const [sx, sy] = toScreen(d.view.cam, cx, cy); zoomAt(d.view.cam, sx, sy, 2.2); d.view.cam.touched = true; const [x, y] = toScreen(d.view.cam, cx, cy); panBy(d.view.cam, innerWidth / 2 - x, innerHeight / 2 - y); }
  const names = ['fx_impact_arcane', 'fx_impact_holy', 'fx_impact_nature', 'fx_impact_shadow', 'fx_impact_lightning'];
  const play = () => { names.forEach((n, i) => addFx(d.view.vfx, n, cx + (i - 2) * 50, cy, 0.9, 0.4, 20)); addAnim(d.view.vfx, 'fx_strike', cx, cy + 40, 72, 0.28, 3); };
  setTimeout(play, 100); setTimeout(play, 1100);
})()`, 60);
/* The menus' pixel sizes (Dec 11): on each screen, every picture (img, background, border image) and how many device px
   each of its art pixels is drawn at. UIPX=1 prints every one; otherwise a summary per screen. */
const AUDIT = `(async () => {
  const dpr = devicePixelRatio || 1, size = {}, out = [];
  const nat = src => size[src] || (size[src] = new Promise(ok => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok(null); i.src = src; }));
  const vis = e => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && getComputedStyle(e).visibility !== 'hidden'; };
  for (const e of document.querySelectorAll('img')) { if (!vis(e) || !e.naturalWidth) continue; const r = e.getBoundingClientRect(); out.push(['img', e.getAttribute('src'), r.width * dpr / e.naturalWidth, r.height * dpr / e.naturalHeight, e.className + ' ' + e.offsetWidth + 'px', getComputedStyle(e).imageRendering, e]); }
  for (const e of document.querySelectorAll('body *')) {
    if (!vis(e)) continue; const cs = getComputedStyle(e);
    const bi = cs.backgroundImage.match(/url\\("?([^")]+)"?\\)/);
    if (bi && /\\.png/.test(bi[1])) { const n = await nat(bi[1]); if (n) { const bs = cs.backgroundSize, r = e.getBoundingClientRect(), ir = cs.imageRendering; let w = null;
      if (/px/.test(bs)) w = parseFloat(bs); else if (bs === 'auto' || bs === 'auto auto') w = n[0]; else if (bs === 'contain' || bs === 'cover') w = (bs === 'contain' ? Math.min : Math.max)(r.width / n[0], r.height / n[1]) * n[0]; else if (/%/.test(bs)) w = r.width * parseFloat(bs) / 100;
      if (w && !/repeat/.test(cs.backgroundRepeat) || cs.backgroundRepeat === 'no-repeat') out.push(['bg', bi[1].replace(/.*assets\\//, ''), w * dpr / n[0], 0, e.className || e.id, ir]);
      else if (w) out.push(['tile', bi[1].replace(/.*assets\\//, ''), w * dpr / n[0], 0, e.className || e.id, ir]); } }
    const bo = cs.borderImageSource.match(/url\\("?([^")]+)"?\\)/);
    if (bo) { const sl = /%/.test(cs.borderImageSlice) ? 0 : parseFloat(cs.borderImageSlice), iw = cs.borderImageWidth.split(' ')[0], bw = /px/.test(iw) ? parseFloat(iw) : parseFloat(iw) * parseFloat(cs.borderTopWidth); if (sl && bw) out.push(['border', bo[1].replace(/.*assets\\//, ''), bw * dpr / sl, 0, e.className || e.id, cs.imageRendering]); }
  }
  const whole = k => Math.abs(k - Math.round(k)) < 0.02 && k >= 0.98;
  const bad = out.filter(o => !whole(o[2]) || (o[3] && !whole(o[3])));
  const blurry = out.filter(o => o[5] && o[5] !== 'pixelated' && o[5] !== 'crisp-edges' && Math.abs(o[2] - 1) > 0.02 || o[1].includes('/small/') && o[2] > 1.5);   /* smooth, or a small copy blown up (blocky) */
  /* a picture with something laid over it (a cooldown sweep) that is bigger than the picture */
  const over = out.filter(o => o[6] && [...o[6].parentElement.children].some(c => c !== o[6] && getComputedStyle(c).position === 'absolute' && c.offsetWidth > o[6].offsetWidth + 1 && getComputedStyle(c).inset === '0px'));
  const ks = {}; for (const o of out) { const k = Math.round(o[2] * 100) / 100; ks[k] = (ks[k] || 0) + 1; }
  console.log('CHECK ' + location.hash + ' pictures ' + out.length + ', not whole ' + bad.length + ', blurry ' + blurry.length + ', overlay bigger ' + over.length + ', sizes ' + JSON.stringify(ks));
  for (const o of [...blurry, ...over]) console.log('CHECK   ' + (blurry.includes(o) ? 'blurry ' : 'overlay ') + o[0] + ' ' + o[1] + ' x' + o[2].toFixed(2) + ' .' + o[4]);
  if (window.__all) for (const o of window.__all === 'all' ? out : bad) console.log('CHECK   ' + o[0] + ' ' + o[1] + ' x' + o[2].toFixed(2) + (o[3] ? '/' + o[3].toFixed(2) : '') + ' .' + o[4]);
})()`;
for (const [name, to, params] of [['uipx-login', 'login', {}], ['uipx-settings', 'settings', {}], ['uipx-board', 'leaderboard', {}], ['uipx-herolist', 'heroes', {}], ['uipx-evo', 'heroes', { hero: 'warrior', tab: 'evo' }], ['uipx-menu', 'menu', {}], ['uipx-levels', 'levels', {}], ['uipx-heroes', 'heroes', { hero: 'warrior' }], ['uipx-items', 'inventory', { tab: 'items' }],
  ['uipx-craft', 'inventory', { tab: 'craft' }], ['uipx-gems', 'inventory', { tab: 'gems' }], ['uipx-talents', 'talents', {}], ['uipx-ach', 'achievements', {}], ['uipx-relics', 'relics', {}], ['uipx-play', 'play', { stage: 2 }]])
  if (scenes.includes(name) || scenes.includes('uipx')) await scene(name, go(to, params), (process.env.UIPX ? 'window.__all = ' + JSON.stringify(process.env.UIPX) + ';' : '') + AUDIT, 1);
/* The match with three heroes fighting (their cards, ability icons and cooldown sweeps), and the result chest. */
if (scenes.includes('uipx') || scenes.includes('uipx-match')) await scene('uipx-match', go('play', { stage: 7 }).replace("lineup: ['warrior']", "lineup: ['warrior', 'mage', 'ranger']"), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  for (const id of ['warrior', 'mage', 'ranger']) { const c = w.path[5]; let ok = false; for (let r = 1; r <= 3 && !ok; r++) for (let a = -r; a <= r && !ok; a++) for (const b of [-r, r]) if (!ok && apply(w, { type: 'place', hero: id, cx: c[0] + a, cy: c[1] + b }).ok) ok = true; }
  for (const h of w.heroes) h.cd = 2;
  apply(w, { type: 'wave' });
  setTimeout(() => { ${AUDIT} }, 1500);
})()`, 50, 0, true);
if (scenes.includes('uipx') || scenes.includes('uipx-chest')) await scene('uipx-chest', go('play', { stage: 1 }), `(async () => {
  const ui = await import('./js/game/ui.js'), { chestReveal } = await import('./js/game/result-fx.js'), { lootRow } = await import('./js/screens/loadout.js');
  const drops = [${['helm', 'boots', 'power_charm'].map((t, i) => `(${ITEM.toString()})('d${i}', '${t}', ${i})`).join(',')}];
  ui.showOver('Level cleared!', '', { text: 'You found 3 items:', node: chestReveal(lootRow(drops, 3), drops), levelUp: 13 }, true);
  document.getElementById('over').classList.remove('late');
  setTimeout(() => { ${AUDIT} }, 3500);
})()`, 90, 0, true);
/* What many small pixelfx effects cost at once (real clock): the average ms of one tickBoard with 120 hits and 30 spirits. */
if (scenes.includes('fxperf')) await scene('fxperf', go('play', { stage: 2 }), `(async () => {
  const pfx = await import('./js/game/pixelfx.js');
  const body = { w: 48, h: 48, c: new Uint32Array(48 * 48).map((_, i) => ((i % 48) > 12 && (i % 48) < 36 && i > 48 * 6 ? 0xff3a8a2a : 0)) };
  const kinds = ['glint', 'flame', 'shard', 'bubble', 'spark', 'puff'], time = n => { const t0 = performance.now(); for (let i = 0; i < n; i++) pfx.tickBoard(1 / 60); return (performance.now() - t0) / n; };
  time(30); const base = time(60);
  for (let r = 0; r < 4; r++) { for (let i = 0; i < 30; i++) pfx.playOn('hit', 100 + i * 9, 200, 20, null, { kind: kinds[i % 6], n: 3, dir: [1, 0], color: '#ff9a3c' }); for (let i = 0; i < 8; i++) pfx.playOn('spirit', 100 + i * 30, 300, 0, null, { body, foot: [24, 47], K: 2, color: '#ffc94a', box: [112, 160, 56, 152] }); pfx.tickBoard(0.08); }
  time(10); const live = pfx.board.length, busy = time(60);
  console.log('CHECK perf live ' + live + ' effects, ' + busy.toFixed(2) + ' ms a frame (' + base.toFixed(2) + ' ms with none)');
})()`, 2, 0, true);
/* One pixel size (Dec 9, js/game/pixels.js): a match zoomed in one step (the board's picture x2), heroes and enemies
   walking; with PNG=1 the shots can be checked by tools/pixel_audit.py --shot. */
if (scenes.includes('pixels')) await scene('pixels', go('play', { stage: 7 }).replace("lineup: ['warrior']", "lineup: ['warrior', 'mage']"), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { zoomAt } = await import('./js/game/camera.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  for (const id of ['warrior', 'mage']) { const c = w.path[3]; let ok = false; for (let r = 1; r <= 3 && !ok; r++) for (let a = -r; a <= r && !ok; a++) for (const b of [-r, r]) if (!ok && apply(w, { type: 'place', hero: id, cx: c[0] + a, cy: c[1] + b }).ok) ok = true; }
  apply(w, { type: 'start' });
  const h = w.heroes[0], [sx, sy] = (await import('./js/game/camera.js')).toScreen(d.view.cam, h.x, h.y);
  zoomAt(d.view.cam, sx, sy, 1.25); d.view.cam.touched = true;
  console.log('CHECK scale ' + Math.round(d.view.cam.z * d.view.dpr / 2));
})()`, 4, 3000);
/* Pixel effects (Dec 9, js/game/pixelfx.js): a match in Deep Forest (fireflies) and the Ashlands (ash), the portal and the
   torches, the Warrior's slam and the Mage's orb, burning, zaps and frost on the enemies. */
for (const [name, stage] of [['pfxforest', 7], ['pfxash', 23]]) if (scenes.includes(name)) await scene(name, go('play', { stage }).replace("lineup: ['warrior']", "lineup: ['warrior', 'mage']"), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  for (const id of ['warrior', 'mage']) { const c = w.path[5]; let ok = false; for (let r = 1; r <= 3 && !ok; r++) for (let a = -r; a <= r && !ok; a++) for (const b of [-r, r]) if (!ok && apply(w, { type: 'place', hero: id, cx: c[0] + a, cy: c[1] + b }).ok) ok = true; }
  const [wa, ma] = w.heroes;
  apply(w, { type: 'wave' });
  setTimeout(() => { for (const e of w.enemies) e.hp = e.max = 5000; wa.energy = wa.s.energyMax; }, 1800);
  setTimeout(() => { ma.energy = ma.s.energyMax; }, 3000);
})()`, 110);
/* Empower (Dec 9): the Warrior's Ground slam, then the Mage's Fusion orb, zoomed in on a wave. */
if (scenes.includes('empower')) await scene('empower', go('play', { stage: 12 }).replace("lineup: ['warrior']", "lineup: ['warrior', 'mage']"), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { toScreen, zoomAt } = await import('./js/game/camera.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  for (const id of ['warrior', 'mage']) { const c = w.path[5]; let ok = false; for (let r = 1; r <= 3 && !ok; r++) for (let a = -r; a <= r && !ok; a++) for (const b of [-r, r]) if (!ok && apply(w, { type: 'place', hero: id, cx: c[0] + a, cy: c[1] + b }).ok) ok = true; }
  const [wa, ma] = w.heroes; const [sx, sy] = toScreen(d.view.cam, wa.x - 30, wa.y - 20); zoomAt(d.view.cam, sx, sy, 2); d.view.cam.touched = true;
  apply(w, { type: 'wave' });
  for (const e of w.enemies) e.hp = e.max = 5000;
  let n = 0; w.ev.on('ultimate', ({ hero }) => { n++; console.log('CHECK ultimate ' + hero.def.ultimate); });
  setTimeout(() => { for (const e of w.enemies) e.hp = e.max = 5000; wa.energy = wa.s.energyMax; }, 2200);
  setTimeout(() => { ma.energy = ma.s.energyMax; }, 3600);
})()`, 150);
/* The Mage's fusion bolt (Dec 9): only the Mage, zoomed in on it, at a wave; counts the damage by type. */
if (scenes.includes('fusion')) await scene('fusion', go('play', { stage: 12 }).replace("lineup: ['warrior']", "lineup: ['mage']"), `(async () => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { toScreen, zoomAt } = await import('./js/game/camera.js');
  const d = _debug(), w = d.world; w.gold = 99999; for (const p of w.players) p.gold = 99999;
  const c = w.path[5]; let ok = false; for (let r = 1; r <= 3 && !ok; r++) for (let a = -r; a <= r && !ok; a++) for (const b of [-r, r]) if (!ok && apply(w, { type: 'place', hero: 'mage', cx: c[0] + a, cy: c[1] + b }).ok) ok = true;
  const h = w.heroes[0]; const [sx, sy] = toScreen(d.view.cam, h.x - 40, h.y); zoomAt(d.view.cam, sx, sy, 2); d.view.cam.touched = true;
  const types = {}; w.ev.on('damage', x => { if (x.hero === h || x.source === h) types[x.type] = Math.round((types[x.type] || 0) + x.amount); });
  apply(w, { type: 'wave' });
  setTimeout(() => console.log('CHECK mage ' + (h.def.form || h.def.id) + ' tags ' + h.def.tags.join(',') + ' damage by type ' + JSON.stringify(types)), 2800);
})()`, 90);
if (scenes.includes('boss')) await scene('boss', go('play', { stage: 12 }).replace("lineup: ['warrior']", "lineup: ['warrior', 'ranger', 'mage']"), `(async () => {
  ${MATCH}
  const d = _debug(); apply(w, { type: 'wave' });
  setTimeout(() => { const r = apply(w, { type: 'summonBoss' }); console.log('CHECK summon ' + (r.ok ? 'ok' : r.reason)); const e = w.enemies.find(x => x.def.summoned); if (e) { e.hp = e.max = 900; } w.spawnLeft = 0; for (const x of w.enemies) if (x !== e) x.dead = true; }, 400);
  setTimeout(() => { const e = w.enemies.find(x => x.def.summoned); console.log('CHECK after 0.5 s the boss has moved ' + (e ? Math.round(e.d) : '-') + ' px (held: ~0)'); }, 900);
  setTimeout(() => { const e = w.enemies.find(x => x.def.summoned); console.log('CHECK after 1.5 s: ' + (e ? Math.round(e.d) : '-') + ' px; bar shown ' + !document.getElementById('bossBar').hidden); }, 1900);
  for (const [t, f] of [[2600, 0.45], [3800, 0.2]]) setTimeout(() => { const e = w.enemies.find(x => x.def.summoned); if (e) w.hit(w.heroes[0], e, e.hp - e.max * f); }, t);   /* two big blows: amber, then red */
  setTimeout(() => { const e = w.enemies.find(x => x.def.summoned); { const t = document.querySelector('#bossBar .bbtrack'), f = document.getElementById('bossFill'), cs = getComputedStyle(t); console.log('CHECK track ' + t.getBoundingClientRect().height + ' h=' + cs.height + ' border=' + cs.borderTopWidth + ' fill ' + f.getBoundingClientRect().height + ' ' + getComputedStyle(f).display + ' ' + getComputedStyle(f).position); } console.log('CHECK after 5 s: boss life ' + (e ? Math.round(e.hp) + ' / ' + e.max : 'dead') + ', bar ' + document.getElementById('bossFill').style.width); }, 5400);
})()`, 180);
console.log('errors', errs);
await browser.close();
