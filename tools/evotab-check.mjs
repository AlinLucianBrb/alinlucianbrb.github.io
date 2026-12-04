/* Browser check for the hero page's Evolutions tab: node tools/evotab-check.mjs <out> [hero,hero,...] [WxH]. Run
   python3 -m http.server 8765 from the project folder first (GAME_URL for another server). Stubs the Supabase CDN, opens
   each hero's page on the Evolutions tab and writes <out>-<hero>.png, then <out>-<hero>-hover.png hovering the first form and
   <out>-<hero>-chosen.png with the second form's path chosen.
   Prints scroll bars and page errors. */
import { chromium } from 'playwright';
const out = process.argv[2] || 'evotab', list = (process.argv[3] || 'warrior').split(','), [W, H] = (process.argv[4] || '1600x900').split('x').map(Number);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: W, height: H } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
const stub = 'const q = () => new Proxy({}, { get: (t, k) => k === "then" ? (ok => ok({ data: null, error: null })) : () => q() });'
  + 'export function createClient(){ return { rpc: async () => ({ data: null, error: { message: "offline" } }), auth: { getSession: async () => ({ data: {} }), signOut: async () => ({}) }, from: () => q() }; }';
await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: 'text/javascript', body: stub }));
await page.goto(process.env.GAME_URL || 'http://localhost:8765/index.html'); await page.waitForTimeout(600);
for (const hero of list) {
  await page.evaluate(async hero => {
    const { state } = await import('./js/core/state.js');
    state.profile = { id: 'x', username: 't', level: 12, talents: [], levels_cleared: 14, lineup: [], equipment: {}, gold: 2450, materials: [0, 0, 0, 0], stones: 0, paths: {} };
    state.items = []; state.gems = [];
    (await import('./js/core/bus.js')).bus.emit('nav', { to: 'heroes', params: { hero } });
  }, hero);
  await page.waitForTimeout(600);
  const tabs = await page.$$('#hrTabs button'); await tabs[tabs.length - 1].click();
  await page.waitForTimeout(500); await page.mouse.move(1, 1); await page.waitForTimeout(150);
  await page.screenshot({ path: out + '-' + hero + '.png' });
  const form = await page.$('.evo2row .evoart2');
  if (form) { await form.hover(); await page.waitForTimeout(300); await page.screenshot({ path: out + '-' + hero + '-hover.png' }); }
  /* choose the second form's path: its row lights up */
  await page.evaluate(async hero => {
    const { state } = await import('./js/core/state.js'), { HEROES } = await import('./js/content/data.js');
    state.profile.paths = { [hero]: HEROES.find(h => h.id === hero).evolutions[0].choices[1].id };
    (await import('./js/core/bus.js')).bus.emit('nav', { to: 'heroes', params: { hero } });
  }, hero);
  await page.waitForTimeout(500); { const t = await page.$$('#hrTabs button'); await t[t.length - 1].click(); }
  await page.waitForTimeout(400); await page.mouse.move(1, 1); await page.waitForTimeout(150);
  await page.screenshot({ path: out + '-' + hero + '-chosen.png' });
  console.log(hero, 'scroll bars', await page.evaluate(() => [...document.querySelectorAll('.screen:not([hidden]), .hbody')].filter(e => e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1).map(e => e.id || e.className)));
}
console.log('errors', errs);
await browser.close();
