/* Browser check for the Inventory's Crafting and Gems tabs: node tools/craft-check.mjs <out> [WxH] (window size, default 1600x900). Run python3 -m http.server 8765
   from the project folder first (GAME_URL for another server). Stubs the Supabase CDN, gives a test profile materials, Rough
   Stone, gold, some items and a bag of gems, and writes <out>-craft.png, <out>-made.png (a Rare Melee item crafted), <out>-gems.png (three gems picked) and
   <out>-items.png. Prints page errors. */
import { chromium } from 'playwright';
const out = process.argv[2] || 'craft', [W, H] = (process.argv[3] || '1600x900').split('x').map(Number);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
const stub = 'const q = () => new Proxy({}, { get: (t, k) => k === "then" ? (ok => ok({ data: null, error: null })) : () => q() });'
  + 'const made = { profile: { gold: 2250, materials: [37, 12, 0, 2] }, item: { id: "new", item_type: "great_helm", rarity: 2, bonuses: ["Keen edge", "Whetstone"], bonus_ranks: [1, 2], ilvl: 42 } };'
  + 'export function createClient(){ return { rpc: async n => n === "craft_item" ? { data: made, error: null } : ({ data: null, error: { message: "offline" } }), auth: { getSession: async () => ({ data: {} }), signOut: async () => ({}) }, from: () => q() }; }';
await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: 'text/javascript', body: stub }));
await page.goto(process.env.GAME_URL || 'http://localhost:8765/index.html'); await page.waitForTimeout(600);
const go = tab => page.evaluate(async tab => {
  const { state } = await import('./js/core/state.js'), { GEM_TYPES } = await import('./js/content/gems.js'), { ITEMS } = await import('./js/content/items.js');
  if (!state.profile) {
    state.profile = { id: 'x', username: 't', level: 12, talents: [], levels_cleared: 14, lineup: [], equipment: {}, gold: 2450, materials: [37, 12, 9, 2], stones: 34 };
    const types = Object.keys(GEM_TYPES), its = Object.keys(ITEMS);
    state.gems = Array.from({ length: 23 }, (_, i) => { const t = types[i % 3 === 0 ? 1 : i % types.length]; return { id: 'g' + i, gem_type: t, stat: GEM_TYPES[t].stats[i % GEM_TYPES[t].stats.length].stat, rarity: i % 7 === 0 ? 1 : i % 11 === 0 ? 2 : 0, ilvl: 40 + i, item: i === 4 ? 'i1' : null }; });
    state.items = its.slice(0, 14).map((t, i) => ({ id: 'i' + i, item_type: t, rarity: i % 4, bonuses: [], bonus_ranks: [], ilvl: 30 + i }));
  }
  (await import('./js/core/bus.js')).bus.emit('nav', { to: 'inventory', params: { tab } });
}, tab);
await go('craft'); await page.waitForTimeout(800); await page.mouse.move(1, 1); await page.screenshot({ path: out + '-craft.png' });
await go('gems'); await page.waitForTimeout(800);
const cells = await page.$$('#invGems .invcell.full');
for (const c of cells.slice(0, 1)) await c.click();
const same = await page.$$('#invGems .invcell.full:not(.dim):not(.picked)');
for (const c of same.slice(0, 2)) await c.click();
await page.mouse.move(1, 1); await page.waitForTimeout(200); await page.screenshot({ path: out + '-gems.png' });
await go('craft'); await page.waitForTimeout(500);
/* pick Rare, Melee and Legs, craft (the stub answers with a Rare Great Helm), and hover a slot */
await page.click('#invCraft .matpick >> nth=2'); await page.click('#invCraft .kindpick >> nth=1'); await page.click('#invCraft .slotpick >> nth=2');
await page.click('#invCraft .craftgo'); await page.waitForTimeout(500); await page.hover('#invCraft .slotpick >> nth=3'); await page.waitForTimeout(250);
await page.screenshot({ path: out + '-made.png' });
await go('items'); await page.waitForTimeout(800); await page.mouse.move(1, 1); await page.screenshot({ path: out + '-items.png' });
console.log('scroll bars', await page.evaluate(() => [...document.querySelectorAll('.screen:not([hidden])')].filter(e => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map(e => e.id)));
console.log('errors', errs);
await browser.close();
