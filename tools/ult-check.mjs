/* The match check for an ultimate, the last step before showing it (EFFECTS-WORKFLOW.md): node tools/ult-check.mjs <out> <Form>
   [seconds]. Run python tools/serve.py from the project folder first (GAME_URL for another address). In the effects lab it casts
   the form's ultimate and writes <out>-<Form>.png, 8 moments over [seconds] (2.6): top half, enemies standing; bottom half,
   enemies walking. Then, on its own, it prints the frame rate before and during the ultimate with 6 enemies, with 16, and with
   16 at x3. The browser here draws without a graphics card, so compare the numbers with each other and with another
   form's, not with a real PC. Prints page errors, and exits with 1 if there are any. About a minute. */
import { chromium } from 'playwright';
const [out, form, secs = '2.6'] = process.argv.slice(2), FRAMES = 8, SLOW = 0.25;
if (!out || !form) { console.error('node tools/ult-check.mjs <out> <Form> [seconds]'); process.exit(2); }
const url = process.env.GAME_URL || 'http://localhost:8765/index.html', errs = new Set();
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const wait = ms => new Promise(r => setTimeout(r, Math.max(0, ms)));

async function lab({ count = 6, walk = false, speed = 1 } = {}) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', e => errs.add(e.message));
  await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: 'text/javascript', body: 'export function createClient(){ return { rpc: async () => ({ data: null, error: { message: "offline" } }), auth: { getSession: async () => ({ data: {} }) }, from: () => ({}) }; }' }));
  await page.goto(url + '?lab', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('#fxlab .forms button', { state: 'attached' });
  await wait(1200);
  const all = await page.$$eval('#fxlab .forms button', bs => bs.map(b => b.textContent.trim())), i = all.indexOf(form);
  if (i < 0) { console.error('No form "' + form + '". There are: ' + all.join(', ')); await browser.close(); process.exit(2); }
  await page.click(`#fxlab .forms button[data-i="${i}"]`);
  await page.selectOption('#labCount', String(count));
  if (walk) await page.click('#labWalk');
  await page.click(`[data-speed="${speed}"]`);
  await wait(1200);
  return page;
}
const clock = page => page.evaluate(async () => (await import('./js/game/game.js'))._debug().world.tick / 60);
const cast = page => page.keyboard.press('u');

/* The pictures: at a quarter speed, each one stamped with the match's own time since the cast. */
async function shots(walk) {
  const page = await lab({ walk, speed: SLOW }), pics = [];
  const t0 = await clock(page), at = Date.now(); await cast(page);
  for (let k = 0; k < FRAMES; k++) {
    await wait(at + 1000 * (k + 0.6) * secs / FRAMES / SLOW - Date.now());
    const t = await clock(page) - t0;
    pics.push([(walk ? 'walking ' : 'standing ') + t.toFixed(2) + ' s', (await page.screenshot({ clip: { x: 340, y: 10, width: 600, height: 600 } })).toString('base64')]);
  }
  await page.close();
  return pics;
}
const pics = (await Promise.all([shots(false), shots(true)])).flat();
const sheet = await browser.newPage({ viewport: { width: 1840, height: 1840 } });
await sheet.setContent('<body style="margin:0;background:#111;color:#fff;font:16px monospace;display:grid;grid-template-columns:repeat(4,460px)">'
  + pics.map(([l, p]) => `<div style="position:relative"><img style="width:460px;display:block" src="data:image/png;base64,${p}"><b style="position:absolute;left:6px;top:6px;background:#000a">${l}</b></div>`).join(''));
await sheet.screenshot({ path: `${out}-${form}.png` }); await sheet.close();
console.log(`${out}-${form}.png`);

/* The frame rate: one page at a time, or they slow each other down. */
const rate = (page, ms) => page.evaluate(ms => new Promise(done => {
  const d = [], t0 = performance.now(); let last = t0;
  requestAnimationFrame(function f(n) { d.push(n - last); last = n; if (n - t0 < ms) return requestAnimationFrame(f); d.sort((a, b) => a - b); done([Math.round(1000 * d.length / (n - t0)), Math.round(d[d.length - 3])]); });
}), ms);
for (const [label, o] of [['6 enemies', {}], ['16 enemies', { count: 16, walk: true }], ['16 at x3', { count: 16, walk: true, speed: 3 }]]) {
  const page = await lab(o), ms = 1000 * secs / (o.speed || 1), idle = await rate(page, 1200), casts = [];
  for (let k = 0; k < 3; k++) { await cast(page); casts.push(await rate(page, ms)); await wait(700); }
  console.log(`${label.padEnd(11)} without ${idle[0]} fps | casts ${casts.map(c => c[0]).join(', ')} fps | slowest frames ${casts.map(c => c[1]).join(', ')} ms`);
  await page.close();
}
console.log(errs.size ? 'PAGE ERRORS: ' + [...errs].join(' | ') : 'no page errors');
await browser.close();
process.exit(errs.size ? 1 : 0);
