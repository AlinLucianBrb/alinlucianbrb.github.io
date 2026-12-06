/* Records the game-feel effects (js/game/juice.js) in a match, for reviewing them: node tools/capture-juice.mjs <out-folder>
   [styles] [lineup] [stage]. For each death style (default shatter,spirit,impact) it loads the match, places the lineup
   (evolved) by the road, starts the waves, fills the ultimate bars every two seconds and saves screenshots at x1 then x3
   into <out-folder>/<style>/ (file names: index_speed_ms.png), to turn into GIFs. Serve the folder on :8765 first. */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = process.argv[2], styles = (process.argv[3] || 'shatter,spirit,impact').split(','), lineup = (process.argv[4] || 'warrior,ranger').split(','), stage = +(process.argv[5] || 12);
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const errs = [];
for (const style of styles) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', e => errs.push(style + ': ' + e.message));
  await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: 'text/javascript', body: 'export function createClient(){ return { rpc: async () => ({ data: null, error: { message: "offline" } }), auth: { getSession: async () => ({ data: {} }) }, from: () => ({}) }; }' }));
  await page.goto(process.env.GAME_URL || 'http://localhost:8765/index.html'); await page.waitForTimeout(400);
  await page.evaluate(async ({ lineup, stage }) => {
    const { state } = await import('./js/core/state.js');
    state.profile = { username: 't', level: 3, talents: [], levels_cleared: 0, lineup, equipment: {} };
    (await import('./js/core/bus.js')).bus.emit('nav', { to: 'play', params: { stage } });
  }, { lineup, stage });
  await page.waitForTimeout(5000);
  const clip = await page.evaluate(async ({ lineup, style }) => {
    const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { JUICE } = await import('./js/game/juice.js'), { toScreen, zoomAt } = await import('./js/game/camera.js');
    JUICE.death = style;
    const d = _debug(), w = d.world; w.gold = 99999; const mid = w.path[Math.floor(w.path.length * 0.4)], near = w.path[Math.floor(w.path.length * 0.4) - 3];   /* the camera looks between the heroes and the road just before them */
    lineup.forEach((id, k) => { for (const [a, b] of [[k * 2 - 2, 1], [k * 2 - 2, -1], [k * 2 - 1, 1], [k * 2 - 1, -1], [k * 2 - 2, 2]]) if (apply(w, { type: 'place', hero: id, cx: mid[0] + a, cy: mid[1] + b }).ok) break; });
    for (const h of w.heroes) { h.level = 15; h.xp = 0; apply(w, { type: 'evolve', id: h.id, choice: 0 }); }
    apply(w, { type: 'auto', on: true }); apply(w, { type: 'playOnPick', on: true });   /* waves keep coming, relic picks do not pause */
    window.__ult = setInterval(() => { const g = _debug().world; for (const h of g.heroes) h.energy = h.s.energyMax; apply(g, { type: 'wave' }); }, 2000);
    const c = w.heroes.reduce((a, h) => [a[0] + h.x / w.heroes.length, a[1] + h.y / w.heroes.length], [0, 0]);
    let [x, y] = toScreen(d.view.cam, c[0], c[1]);
    zoomAt(d.view.cam, x, y, 1.5); d.view.cam.touched = true;   /* closer, so the effects read */
    /* the picture: the heroes and the road where the enemies come at them (6 tiles back along the path) */
    const back = w.path[Math.max(0, Math.floor(w.path.length * 0.4) - 6)], pts = [toScreen(d.view.cam, c[0], c[1]), toScreen(d.view.cam, (back[0] + 0.5) * 40, (back[1] + 0.5) * 40)];
    const cx = (pts[0][0] + pts[1][0]) / 2, cy = (pts[0][1] + pts[1][1]) / 2 - 110;
    return { x: Math.max(0, Math.min(1600 - 900, Math.round(cx - 450))), y: Math.max(0, Math.min(900 - 520, Math.round(cy - 260))), width: 900, height: 520 };
  }, { lineup, style });
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter'); await page.waitForTimeout(2500);
  /* from here the page's clock is stepped by hand, 1/30 s a picture, so the GIF is smooth however slow the screenshots are */
  await page.clock.install();
  const shots = []; let t = 0;
  for (const sp of [1, 3]) {
    await page.evaluate(async sp => { (await import('./js/game/game.js'))._debug().view.speed = sp; }, sp);
    for (let i = 0; i < 150; i++) { await page.clock.runFor(33); t += 33; shots.push({ sp, t, b: await page.screenshot({ clip }) }); }
  }
  mkdirSync(`${out}/${style}`, { recursive: true });
  shots.forEach((s, i) => writeFileSync(`${out}/${style}/${String(i).padStart(3, '0')}_${s.sp}_${s.t}.png`, s.b));
  console.log(style, shots.length, 'shots');
  await page.close();
}
console.log('errors', errs);
await browser.close();
