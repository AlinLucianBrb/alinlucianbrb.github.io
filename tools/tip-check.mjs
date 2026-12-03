/* Browser check for the tooltips: node tools/tip-check.mjs <out>. Run python3 -m http.server 8765 from the project folder
   first. Stubs the Supabase CDN, starts a match with three heroes (one evolved), buys two relics, opens the match shop and
   writes <out>-<name>.png: each tooltip cut out with a little of the screen around it (relic button, hero card, basic
   attack, ultimate, an owned relic, gamble, a ground effect, the boss button, auto-start, then a talent, an act, a level
   and a Relic book card). Prints page errors and the
   number of lines each tooltip takes on screen. */
import { chromium } from 'playwright';
const out = process.argv[2] || 'tip';
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: 'text/javascript', body: 'export function createClient(){ return { rpc: async () => ({ data: null, error: { message: "offline" } }), auth: { getSession: async () => ({ data: {} }) }, from: () => ({}) }; }' }));
await page.goto(process.env.GAME_URL || 'http://localhost:8765/index.html'); await page.waitForTimeout(400);
await page.evaluate(async () => {
  const { state } = await import('./js/core/state.js');
  state.profile = { username: 't', level: 30, talents: [], levels_cleared: 20, lineup: ['warrior', 'mage', 'ranger'], equipment: {} };
  (await import('./js/core/bus.js')).bus.emit('nav', { to: 'play', params: { stage: 1 } });
});
await page.waitForTimeout(4000);
const dbg = fn => page.evaluate(async src => { const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js');
  return new Function('d', 'apply', src)(_debug(), apply); }, fn).catch(e => errs.push(String(e)));
await dbg(`const w = d.world; w.gold = 2000; if (w.me) w.me.shop = true;
  ['warrior', 'mage', 'ranger'].forEach((id, k) => { const mid = w.path[Math.floor(w.path.length * (0.32 + 0.08 * k))];
    for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1], [0, 2], [2, 0]]) if (apply(w, { type: 'place', hero: id, cx: mid[0] + a, cy: mid[1] + b }).ok) break; });
  w.heroes.forEach((h, i) => { h.level = 12; h.xp = 0; if (i === 1) apply(w, { type: 'evolve', id: h.id, choice: 0 }); });`);
await page.waitForTimeout(300);
for (let i = 0; i < 2; i++) { await page.click('#relic'); await page.waitForTimeout(400); await page.keyboard.press('1'); await page.waitForTimeout(400); }
await page.mouse.move(800, 300); await page.waitForTimeout(300);

async function shot(name, sel, nth = 0) {
  const loc = page.locator(sel).nth(nth);
  if (!(await loc.count())) { console.log(name, 'missing', sel); return; }
  await loc.hover({ force: true }); await page.waitForTimeout(250);
  const box = await page.evaluate(() => { const t = document.querySelector('.tip'); if (!t || t.hidden) return null;
    const r = t.getBoundingClientRect(), lh = parseFloat(getComputedStyle(t).lineHeight) || 16;
    return { x: r.left, y: r.top, w: r.width, h: r.height, lines: Math.round((r.height - 16) / lh) }; });
  if (!box) { console.log(name, 'no tooltip'); return; }
  const pad = 24, x = Math.max(0, box.x - pad), y = Math.max(0, box.y - pad);
  await page.screenshot({ path: out + '-' + name + '.png', clip: { x, y, width: Math.min(1600 - x, box.w + pad * 2), height: Math.min(900 - y, box.h + pad * 2) } });
  console.log(name, Math.round(box.w) + 'x' + Math.round(box.h), '~' + box.lines + ' lines');
  await page.mouse.move(800, 300); await page.waitForTimeout(100);
}
await shot('relicbtn', '#relic');
await page.locator('.herocard').nth(1).hover({ position: { x: 30, y: 12 }, force: true }); await page.waitForTimeout(100); await shot('hero', '.herocard .nm', 1);
await shot('attack', '.herocard .abil > *', 2);
await shot('ultimate', '.herocard .abil > *', 3);
await shot('ownedrelic', '#relics .relicchip', 0);
await page.hover('#shopPanel', { force: true }).catch(() => {}); await page.waitForTimeout(200);
await shot('gamble', '#shopPanel .shopico', 2);
await shot('ground', '#shopPanel .shopico', 0);
await dbg('d.world.phase = "wave";'); await page.waitForTimeout(300);
await shot('boss', '#bossBtn');
await shot('auto', '#auto');
await page.screenshot({ path: out + '-screen.png' });
/* menu screens: the talents and the level map (no items needed) */
const go = (to, params = {}) => page.evaluate(async ([to, params]) => (await import('./js/core/bus.js')).bus.emit('nav', { to, params }), [to, params]);
await go('talents'); await page.waitForTimeout(800);
await shot('talent', '#screen-talents button[data-tip]', 3);
await go('levels'); await page.waitForTimeout(1200);
await shot('act', '.zonenode', 0);
await page.locator('.zonenode').first().click({ force: true }).catch(() => {}); await page.waitForTimeout(1500);
await shot('level', '.mapnode:not(.zonenode)', 1);
await go('relics'); await page.waitForTimeout(800);
await shot('relicbook', '.rbcard', 0);
console.log('errors', errs);
await browser.close();
