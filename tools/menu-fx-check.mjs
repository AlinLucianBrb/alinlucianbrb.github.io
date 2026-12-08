/* Records the effects on the screens outside the match (js/game/ui-fx.js, result-fx.js), with the server stubbed: node
   tools/menu-fx-check.mjs <out-folder> [scenes]. Serve the folder on :8765 first. Scenes (default all): chest (the result
   screen's loot chest and a level up), craft (making an item, turning 5 materials into 1), gems (making and combining
   gems), talents (taking talents to the end of a track), claim (an achievement), sell (selling and disenchanting), path
   (choosing an evolution path). The page clock is stepped 33 ms a picture; JPEGs go to <out>/<scene>/. Prints page errors. */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = process.argv[2] || 'menu-fx', scenes = (process.argv[3] || 'chest,craft,gems,talents,claim,sell,path').split(',');
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const errs = [];
/* The server: rpc answers come from window.__rpc (set per scene), tables from window.__tables. */
const STUB = `export function createClient(){
  const table = name => { const c = { select: () => c, order: () => c, eq: () => c, in: () => c, limit: () => c,
    then: (ok, bad) => Promise.resolve({ data: (window.__tables || {})[name] || [], error: null }).then(ok, bad) }; return c; };
  return { rpc: async (n, a) => (window.__rpc ? window.__rpc(n, a) : { data: null, error: { message: 'offline' } }),
    auth: { getSession: async () => ({ data: {} }), onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) }, from: table, channel: () => ({ on() { return this; }, subscribe() { return this; } }) }; }`;
const ITEM = (id, type, rarity) => ({ id, item_type: type, rarity, bonuses: [], bonus_ranks: [], ilvl: 10, created_at: '2026-12-0' + (id.length % 9) });

async function scene(name, setup, act, frames = 70) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => errs.push(name + ': ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/offline|Failed to load resource/i.test(m.text())) errs.push(name + ' console: ' + m.text()); });
  await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: 'text/javascript', body: STUB }));
  await page.goto(process.env.GAME_URL || 'http://localhost:8765/index.html'); await page.waitForTimeout(400);
  await page.evaluate(setup); await page.waitForTimeout(2500);
  await page.clock.install({ time: 1e12 }); await page.clock.pauseAt(1e12 + 200);
  const shots = [];
  await page.evaluate(act).catch(e => errs.push(name + ' act: ' + e.message));
  for (let i = 0; i < frames; i++) { await page.clock.runFor(33); shots.push(await page.screenshot({ type: 'jpeg', quality: 82 })); }
  mkdirSync(`${out}/${name}`, { recursive: true });
  shots.forEach((b, i) => writeFileSync(`${out}/${name}/${String(i).padStart(3, '0')}.jpg`, b));
  console.log(name, shots.length);
  await page.close();
}
const profile = `{ id: 'u', username: 't', level: 12, xp: 0, gold: 50000, talents: [], levels_cleared: 40, lineup: ['warrior'], equipment: {}, paths: {},
  materials: [40, 12, 7, 2], stones: 30, talent_points: 30 }`;
const go = (to, params = {}) => `(async () => { const { state } = await import('./js/core/state.js'); state.profile = ${profile};
  window.__tables = { player_items: [${['helm', 'boots', 'power_charm', 'leggings'].map((t, i) => `(${ITEM.toString()})('i${i}', '${t}', ${i % 4})`).join(',')}] };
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
  const b = [...document.querySelectorAll('button')].find(x => /claim/i.test(x.textContent) && !x.disabled); if (b) { b.focus(); b.click(); } else console.log('nothing to claim');
})()`, 40);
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

console.log('errors', errs);
await browser.close();
