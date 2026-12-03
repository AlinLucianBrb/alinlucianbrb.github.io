/* Browser check for the damage meter: node tools/meter-check.mjs <out> [hero,hero,...] [seconds] [frames]. Run
   python3 -m http.server 8765 from the project folder first. Stubs the Supabase CDN, places the heroes (level 15, evolved:
   choice 0), gives the enemies 8x health (?hp= on GAME_URL changes it), plays at x3 for the given seconds and writes
   <out>.png (the whole window), <out>-meter.png (the meter close up) and <out>-open.png (the first row's breakdown). With
   [frames], also <out>-f000.png... : the meter every 120 ms while the match goes on, the tabs switched and a breakdown opened
   on the way (for a GIF). Prints page errors. */
import { chromium } from 'playwright';
const out = process.argv[2], lineup = (process.argv[3] || 'mage,ranger,druid').split(','), secs = +(process.argv[4] || 20), frames = +(process.argv[5] || 0);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
const errs = []; page.on('pageerror', e => errs.push(e.message));
await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: 'text/javascript', body: 'export function createClient(){ return { rpc: async () => ({ data: null, error: { message: "offline" } }), auth: { getSession: async () => ({ data: {} }) }, from: () => ({}) }; }' }));
await page.goto(process.env.GAME_URL || 'http://localhost:8765/index.html'); await page.waitForTimeout(400);
await page.evaluate(async (lineup) => {
  localStorage.removeItem('tbd.meterView');
  const { state } = await import('./js/core/state.js');
  state.profile = { username: 't', level: 3, talents: [], levels_cleared: 0, lineup, equipment: {} };
  (await import('./js/core/bus.js')).bus.emit('nav', { to: 'play', params: { stage: 1 } });
}, lineup);
await page.waitForTimeout(5000);
await page.evaluate(async ({ lineup }) => {
  const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js');
  const w = _debug().world; w.gold = 99999; w.hpMult = +(new URLSearchParams(location.search).get('hp') || 8);   /* tougher enemies, so every hero gets to hit */
  lineup.forEach((id, k) => { const mid = w.path[Math.floor(w.path.length * (0.32 + 0.05 * k))];
    for (const [a, b] of [[0, 1], [0, -1], [1, 0], [-1, 0], [1, 1], [-1, -1], [1, -1], [-1, 1], [0, 2], [2, 0]]) if (apply(w, { type: 'place', hero: id, cx: mid[0] + a, cy: mid[1] + b }).ok) break; });
  for (const h of w.heroes) { h.level = 15; h.xp = 0; apply(w, { type: 'evolve', id: h.id, choice: 0 }); }
  for (const p of w.players) p.auto = true;
}, { lineup }).catch(e => errs.push(String(e)));
await page.keyboard.press('Enter'); await page.waitForTimeout(300);
await page.evaluate(async () => { const { _debug } = await import('./js/game/game.js'); _debug().view.speed = 3; });
await page.waitForTimeout(secs * 1000);
await page.mouse.move(800, 100);
await page.screenshot({ path: out + '.png' });
const shot = async name => { const b = await page.locator('#meterPanel').boundingBox(); if (b) await page.screenshot({ path: name, clip: { x: b.x - 6, y: b.y - 6, width: b.width + 12, height: b.height + 12 } }); };
await shot(out + '-meter.png');
await page.locator('#meterPanel .mstage .mrow:not([hidden])').first().click(); await page.waitForTimeout(500); await page.mouse.move(800, 100);
await shot(out + '-open.png');
await page.locator('#meterPanel .back').click(); await page.waitForTimeout(300);
/* a filmstrip: the list, DPS, Kills, the wave, a breakdown, back */
const steps = { [Math.round(frames * .3)]: '.mtabs .mtab:nth-child(2)', [Math.round(frames * .45)]: '.mtabs .mtab:nth-child(3)', [Math.round(frames * .55)]: '.mtabs .mtab:nth-child(1)',
  [Math.round(frames * .65)]: '.mseg .mtab', [Math.round(frames * .75)]: '.mseg .mtab', [Math.round(frames * .82)]: '.mstage .mrow:not([hidden])', [Math.round(frames * .95)]: '.back' };
for (let f = 0; f < frames; f++) {
  if (steps[f]) { await page.locator('#meterPanel ' + steps[f]).first().click(); await page.mouse.move(800, 100); }
  await shot(out + '-f' + String(f).padStart(3, '0') + '.png'); await page.waitForTimeout(120);
}
console.log('errors', errs);
await browser.close();
