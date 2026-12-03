/* Browser check for the match screen's look: node tools/match-check.mjs <out> [hero,hero,...]. Run
   python3 -m http.server 8765 from the project folder first. Stubs the Supabase CDN, places the heroes (level 15, evolved),
   plays a few seconds at x3 and writes <out>-hud.png (the whole window, a hero selected), <out>-hover.png (hovering the
   Start word and a camera button), <out>-quit.png (Menu pressed), <out>-pick.png (choosing a relic), <out>-evo.png
   (choosing an evolution), <out>-keys.png (the Keys list), <out>-over.png (the result screen) and <out>-milestone.png (a
   new act's screen). Prints page errors. */
import { chromium } from 'playwright';
const out = process.argv[2], lineup = (process.argv[3] || 'mage,ranger,druid').split(',');
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: 'text/javascript', body: 'export function createClient(){ return { rpc: async () => ({ data: null, error: { message: "offline" } }), auth: { getSession: async () => ({ data: {} }) }, from: () => ({}) }; }' }));
await page.goto(process.env.GAME_URL || 'http://localhost:8765/index.html'); await page.waitForTimeout(400);
await page.evaluate(async (lineup) => {
  const { state } = await import('./js/core/state.js');
  state.profile = { username: 't', level: 3, talents: [], levels_cleared: 0, lineup, equipment: {} };
  (await import('./js/core/bus.js')).bus.emit('nav', { to: 'play', params: { stage: 1 } });
}, lineup);
await page.waitForTimeout(5000);
const dbg = fn => page.evaluate(async src => { const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js');
  return new Function('d', 'apply', src)(_debug(), apply); }, fn).catch(e => errs.push(String(e)));
await dbg(`const w = d.world; w.gold = 640;
  ${JSON.stringify(lineup)}.forEach((id, k) => { const mid = w.path[Math.floor(w.path.length * (0.32 + 0.05 * k))];
    for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1], [0, 2], [2, 0]]) if (apply(w, { type: 'place', hero: id, cx: mid[0] + a, cy: mid[1] + b }).ok) break; });
  w.heroes.forEach((h, i) => { h.level = i ? 15 : 10; h.xp = 0; if (i) apply(w, { type: 'evolve', id: h.id, choice: 0 }); });`);
await page.keyboard.press('Enter'); await page.waitForTimeout(300);
await dbg('d.view.speed = 3;');
await page.waitForTimeout(6000);
await page.keyboard.press('2'); await page.waitForTimeout(300);   /* select a hero: its details show under Menu */
await page.mouse.move(800, 100); await page.waitForTimeout(200);
await page.screenshot({ path: out + '-hud.png' });
await page.hover('#go'); await page.waitForTimeout(250); await page.screenshot({ path: out + '-hover.png', clip: { x: 0, y: 600, width: 1600, height: 300 } });
await page.mouse.move(800, 100);
await page.click('#menuBtn'); await page.waitForTimeout(250); await page.screenshot({ path: out + '-quit.png', clip: { x: 900, y: 0, width: 700, height: 300 } });
await page.click('#resumeBtn'); await page.waitForTimeout(200);
await page.click('#relic'); await page.waitForTimeout(500); await page.screenshot({ path: out + '-pick.png' });
await page.keyboard.press('1'); await page.waitForTimeout(400);
await dbg('const h = d.world.heroes[0]; h.level = 15; d.view.selected = h;'); await page.waitForTimeout(200);
await page.keyboard.press('e'); await page.waitForTimeout(500); await page.screenshot({ path: out + '-evo.png' });
await page.keyboard.press('Escape'); await page.waitForTimeout(200);
await page.click('#keysBtn'); await page.waitForTimeout(300); await page.screenshot({ path: out + '-keys.png' }); await page.click('#keysClose'); await page.waitForTimeout(200);
await page.mouse.move(800, 100);
await page.evaluate(async () => { const { _debug } = await import('./js/game/game.js'), { endRun, step } = await import('./js/engine/world.js'); endRun(_debug().raw, true); step(_debug().raw); });
await page.waitForTimeout(1500); await page.screenshot({ path: out + '-over.png' });
/* a new act's screen, over the result */
await page.evaluate(async () => { const ui = await import('./js/game/ui.js'); ui.showMilestone({ kind: 'act', art: 'assets/level_2.png', title: 'Act 2 begins', sub: 'The Ashen Wastes', text: 'A new land, new enemies.', unlocks: [] }); });
await page.waitForTimeout(400); await page.screenshot({ path: out + '-milestone.png' });
console.log('errors', errs);
await browser.close();
