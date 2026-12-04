/* Browser check for the text on the screens outside a match: node tools/text-check.mjs <out> [minChars]. Run
   python3 -m http.server 8765 from the project folder first (GAME_URL for another server). Stubs the Supabase CDN (every
   query answers with nothing), opens each screen (and each tab of the ones with tabs) and writes <out>-<screen>.png. Prints
   every visible piece of text of at least minChars characters (default 40), longest first, Relic book cards whose
   text runs into their foot line or is cut off, and page errors. */
import { chromium } from 'playwright';
const out = process.argv[2] || 'text', min = +(process.argv[3] || 40);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
const stub = 'const q = () => new Proxy({}, { get: (t, k) => k === "then" ? (ok => ok({ data: null, error: null })) : () => q() });'
  + 'export function createClient(){ return { rpc: async () => ({ data: null, error: { message: "offline" } }), auth: { getSession: async () => ({ data: {} }), signOut: async () => ({}) }, from: () => q() }; }';
await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: 'text/javascript', body: stub }));
await page.goto(process.env.GAME_URL || 'http://localhost:8765/index.html'); await page.waitForTimeout(600);
const found = [], overlaps = new Set();
async function grab(name) {
  await page.mouse.move(1, 1); await page.waitForTimeout(150);
  await page.screenshot({ path: out + '-' + name + '.png' });
  const texts = await page.evaluate(min => {
    const seen = new Set(), res = [];
    for (const e of document.querySelectorAll('body *')) {
      if (e.closest('.tip') || !e.checkVisibility || !e.checkVisibility()) continue;
      const own = [...e.childNodes].filter(n => n.nodeType === 3).map(n => n.textContent).join('').trim();
      const t = (own.length >= min ? own : '').replace(/\s+/g, ' ');
      if (t && !seen.has(t)) { seen.add(t); res.push(t); }
    }
    return res;
  }, min);
  for (const t of texts) found.push([t.length, name, t]);
  /* Relic book cards: text that runs into the card's foot line or is cut off (the description shows at most 3 lines) */
  for (const o of await page.evaluate(() => [...document.querySelectorAll('.rbcard')].filter(c => c.checkVisibility()).flatMap(c => {
    const f = c.querySelector('.rbfoot'), parts = [...c.querySelectorAll('.rbdesc,.rbbad')];
    return f && parts.some(p => p.getBoundingClientRect().bottom > f.getBoundingClientRect().top + 1 || p.scrollHeight > p.clientHeight + 1) ? [c.querySelector('b').textContent] : [];
  }))) overlaps.add(name + ': ' + o);
}
const go = (to, params = {}) => page.evaluate(async ([to, params]) => (await import('./js/core/bus.js')).bus.emit('nav', { to, params }), [to, params]);
await grab('login');
await page.evaluate(async () => {
  const { state } = await import('./js/core/state.js');
  state.profile = { id: 'x', username: 't', level: 30, xp: 0, gold: 500, talents: [], levels_cleared: 20, lineup: ['warrior', 'mage', 'ranger'], equipment: {}, materials: [3, 2, 1, 0], stones: 7 };
});
for (const s of ['menu', 'heroes', 'inventory', 'talents', 'levels', 'relics', 'achievements', 'leaderboard', 'settings']) {
  await go(s); await page.waitForTimeout(900); await grab(s);
  /* the tabs of the screen, if any */
  const tabs = await page.locator('section:not([hidden]) .tabs button, .screen:not([hidden]) .tabs button').count().catch(() => 0);
  for (let i = 1; i < Math.min(tabs, 6); i++) {
    await page.locator('section:not([hidden]) .tabs button, .screen:not([hidden]) .tabs button').nth(i).click({ force: true }).catch(() => {});
    await page.waitForTimeout(500); await grab(s + '-tab' + i);
  }
}
await go('heroes', { hero: 'warrior' }); await page.waitForTimeout(900); await grab('heropage');
await go('levels', { stage: 2 }); await page.waitForTimeout(900); await grab('levelpick');
await go('lobby', { mode: 'create' }); await page.waitForTimeout(900); await grab('lobby');
found.sort((a, b) => b[0] - a[0]);
for (const [n, s, t] of found) console.log(n, s, '|', t);
console.log('overlapping cards', [...overlaps]);
console.log('errors', errs);
await browser.close();
