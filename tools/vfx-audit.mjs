/* Checks that the effects show in real matches: node tools/vfx-audit.mjs <out-folder>. Serve the folder on :8765 first.
   For the base heroes and each evolution choice (0, 1, 2) it plays three heroes at a time (level 15, evolved) at x3, fills
   their ultimate bars (enemies get 20x life, so every hero hits) every two seconds and calls waves, and writes <out>/report.json: per match the game events that fired,
   the effect pieces seen (juice.js kinds, FX sheets, beams, slashes, projectile looks, zones), images that failed to load and
   page or drawing errors, plus two pictures (JPEG). Light: a 1280x720 window, one match at a time. */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = process.argv[2] || 'vfx-audit';
mkdirSync(out, { recursive: true });
const GROUPS = [['warrior', 'ranger', 'mage'], ['rogue', 'druid', 'priest'], ['warlock', 'paladin', 'shaman']];
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const report = [];
for (const choice of ['-', 0, 1, 2]) for (const lineup of GROUPS) {
  const name = lineup.join('-') + '_' + (choice === '-' ? 'base' : choice);
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [], badImg = new Set();
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error' && !/supabase|offline/i.test(m.text())) errs.push(m.text()); });
  page.on('response', r => { if (r.status() >= 400 && /\.png/.test(r.url())) badImg.add(r.url().split('/').pop()); });
  page.on('requestfailed', r => { if (/\.png/.test(r.url())) badImg.add(r.url().split('/').pop()); });
  await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: 'text/javascript', body: 'export function createClient(){ return { rpc: async () => ({ data: null, error: { message: "offline" } }), auth: { getSession: async () => ({ data: {} }) }, from: () => ({}) }; }' }));
  await page.goto(process.env.GAME_URL || 'http://localhost:8765/index.html'); await page.waitForTimeout(400);
  await page.evaluate(async lineup => {
    const { state } = await import('./js/core/state.js');
    state.profile = { username: 't', level: 3, talents: [], levels_cleared: 0, lineup, equipment: {} };
    (await import('./js/core/bus.js')).bus.emit('nav', { to: 'play', params: { stage: 12 } });
  }, lineup);
  await page.waitForTimeout(4000);
  await page.evaluate(async ({ lineup, choice }) => {
    const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { _juice } = await import('./js/game/juice.js');
    const d = _debug(), w = d.world; w.gold = 99999;
    const mid = Math.floor(w.path.length * 0.4);
    lineup.forEach((id, k) => { const c = w.path[mid]; for (let r = 1; r <= 3; r++) for (let a = -r; a <= r; a++) for (const b of [-r, r]) for (const [x, y] of [[a, b], [b, a]]) if (!w.heroes.some(h => h.def.id === id) && apply(w, { type: 'place', hero: id, cx: c[0] + x, cy: c[1] + y }).ok) return; });
    if (choice !== '-') w.heroes.forEach(h => { h.level = 15; h.xp = 0; apply(w, { type: 'evolve', id: h.id, choice }); });
    apply(w, { type: 'auto', on: true }); apply(w, { type: 'playOnPick', on: true });
    const seen = window.__seen = { events: {}, juice: {}, fx: {}, beams: 0, slashes: 0, projs: {}, zones: {}, damage: {}, heroes: w.heroes.map(h => h.path.join('>') || h.def.id) };
    const emit = w.ev.emit.bind(w.ev); w.ev.emit = (n, e) => { seen.events[n] = (seen.events[n] || 0) + 1; if (n === 'damage' && e.hero) { const k = (e.hero.path.at(-1) || e.hero.def.id) + ' ' + e.type + ' ' + e.kind; seen.damage[k] = (seen.damage[k] || 0) + 1; } return emit(n, e); };
    const add = (o, k) => { o[k] = (o[k] || 0) + 1; };
    let lastB = 0, lastS = 0;
    setInterval(() => {
      const g = _debug().world, v = _debug().view;
      for (const e of g.enemies) if (!e.tough) { e.tough = 1; e.hp = e.max = e.max * 20; }   /* tough enough that every hero gets to hit */
      for (const p of _juice().parts) add(seen.juice, p.kind);
      for (const a of v.vfx.anims || []) add(seen.fx, a.name);
      if ((v.vfx.beams || []).length > lastB) seen.beams += v.vfx.beams.length - lastB; lastB = (v.vfx.beams || []).length;
      if ((v.vfx.slashes || []).length > lastS) seen.slashes += v.vfx.slashes.length - lastS; lastS = (v.vfx.slashes || []).length;
      for (const p of g.projs) add(seen.projs, p.look || p.kind || (p.owner && p.owner.def.id) || '?');
      for (const z of g.zones) add(seen.zones, z.type);
    }, 30);
    setInterval(() => { const g = _debug().world; for (const h of g.heroes) h.energy = h.s.energyMax; apply(g, { type: 'wave' }); }, 2000);
    const cs = w.heroes.reduce((a, h) => [a[0] + h.x / w.heroes.length, a[1] + h.y / w.heroes.length], [0, 0]);
    const { toScreen, zoomAt } = await import('./js/game/camera.js'), [sx, sy] = toScreen(d.view.cam, cs[0], cs[1]);
    zoomAt(d.view.cam, sx, sy, 1.3); d.view.cam.touched = true;
  }, { lineup, choice });
  await page.keyboard.press('Enter');
  await page.evaluate(async () => { (await import('./js/game/game.js'))._debug().view.speed = 3; });
  await page.waitForTimeout(6000); await page.screenshot({ path: `${out}/${name}_a.jpg`, type: 'jpeg', quality: 80 });
  await page.waitForTimeout(6000); await page.screenshot({ path: `${out}/${name}_b.jpg`, type: 'jpeg', quality: 80 });
  const seen = await page.evaluate(() => window.__seen);
  report.push({ name, ...seen, badImages: [...badImg], errors: errs });
  console.log(name, seen.heroes.join(','), 'errors', errs.length, 'bad images', badImg.size);
  await page.close();
}
writeFileSync(`${out}/report.json`, JSON.stringify(report, null, 1));
await browser.close();
