/* Records the game-feel effects (js/game/juice.js) in a match, for reviewing them: node tools/capture-juice.mjs <out-folder>
   [styles] [lineup] [stage] [choices]. choices: each hero's evolution (default 0 for all; '-' leaves one unevolved,
   and with DEMO=1 that one levels up and evolves (choice 1) during the clip). DEMO=1 also records the whole screen (coins fly
   to the gold, the wave banner) and plays a lost life and a cleared wave. For each death style (default shatter,spirit,impact) it loads the match, places the lineup
   (evolved) by the road, starts the waves, fills the ultimate bars every two seconds and saves screenshots at x1 then x3
   into <out-folder>/<style>/ (file names: index_speed_ms.png), to turn into GIFs. Serve the folder on :8765 first.
   LIGHT=1: a smaller window (1280x720), 90 pictures a speed and JPEG files, so it can run while the game is being played. */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const out = process.argv[2], styles = (process.argv[3] || 'shatter,spirit,impact').split(','), lineup = (process.argv[4] || 'warrior,ranger').split(','), stage = +(process.argv[5] || 12), choices = (process.argv[6] || '').split(','), DEMO = !!process.env.DEMO, LIGHT = !!process.env.LIGHT;
const VW = LIGHT ? 1280 : 1600, VH = LIGHT ? 720 : 900, FRAMES = LIGHT ? 90 : 150, shotOpts = LIGHT ? { type: 'jpeg', quality: 85 } : {};
const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
const errs = [];
for (const style of styles) {
  const page = await browser.newPage({ viewport: { width: VW, height: VH } });
  page.on('pageerror', e => errs.push(style + ': ' + e.message)); page.on('console', m => { if (m.type() === 'error' && !/supabase|offline|Failed to load resource/i.test(m.text())) errs.push(style + ' console: ' + m.text()); });
  await page.route(/cdn\.jsdelivr\.net\/npm\/@supabase/, r => r.fulfill({ contentType: 'text/javascript', body: 'export function createClient(){ return { rpc: async () => ({ data: null, error: { message: "offline" } }), auth: { getSession: async () => ({ data: {} }) }, from: () => ({}) }; }' }));
  await page.goto(process.env.GAME_URL || 'http://localhost:8765/index.html'); await page.waitForTimeout(400);
  await page.evaluate(async ({ lineup, stage }) => {
    const { state } = await import('./js/core/state.js');
    state.profile = { username: 't', level: 3, talents: [], levels_cleared: 0, lineup, equipment: {} };
    (await import('./js/core/bus.js')).bus.emit('nav', { to: 'play', params: { stage } });
  }, { lineup, stage });
  await page.waitForTimeout(5000);
  let clip = await page.evaluate(async ({ lineup, style, choices }) => {
    const { _debug } = await import('./js/game/game.js'), { apply } = await import('./js/engine/commands.js'), { JUICE } = await import('./js/game/juice.js'), { toScreen, zoomAt } = await import('./js/game/camera.js');
    JUICE.death = style;
    const d = _debug(), w = d.world; w.gold = 99999; const mid = w.path[Math.floor(w.path.length * 0.4)], near = w.path[Math.floor(w.path.length * 0.4) - 3];   /* the camera looks between the heroes and the road just before them */
    lineup.forEach((id, k) => { const spots = [[k * 2 - 2, 1], [k * 2 - 2, -1], [k * 2 - 1, 1], [k * 2 - 1, -1], [k * 2 - 2, 2]]; for (let r = 1; r <= 3; r++) for (let a = -r; a <= r; a++) for (const b of [-r, r]) spots.push([a, b], [b, a]); for (const [a, b] of spots) if (apply(w, { type: 'place', hero: id, cx: mid[0] + a, cy: mid[1] + b }).ok) break; });   /* the first free tile near the road */
    w.heroes.forEach((h, i) => { const c = choices[i] === '-' ? null : +(choices[i] || 0); if (c === null) { window.__late = h; return; } h.level = 15; h.xp = 0; apply(w, { type: 'evolve', id: h.id, choice: c }); });
    apply(w, { type: 'auto', on: true }); apply(w, { type: 'playOnPick', on: true });   /* waves keep coming, relic picks do not pause */
    window.__ult = setInterval(() => { const g = _debug().world; for (const h of g.heroes) h.energy = h.s.energyMax; apply(g, { type: 'wave' }); }, 2000);
    const c = w.heroes.reduce((a, h) => [a[0] + h.x / w.heroes.length, a[1] + h.y / w.heroes.length], [0, 0]);
    let [x, y] = toScreen(d.view.cam, c[0], c[1]);
    zoomAt(d.view.cam, x, y, 1.5); d.view.cam.touched = true;   /* closer, so the effects read */
    /* the picture: the heroes and the road where the enemies come at them (6 tiles back along the path) */
    const back = w.path[Math.max(0, Math.floor(w.path.length * 0.4) - 6)], pts = [toScreen(d.view.cam, c[0], c[1]), toScreen(d.view.cam, (back[0] + 0.5) * 40, (back[1] + 0.5) * 40)];
    const cx = (pts[0][0] + pts[1][0]) / 2, cy = (pts[0][1] + pts[1][1]) / 2 - 110;
    return { x: Math.max(0, Math.min(innerWidth - 900, Math.round(cx - 450))), y: Math.max(0, Math.min(innerHeight - 520, Math.round(cy - 260))), width: 900, height: 520 };
  }, { lineup, style, choices });
  if (DEMO) clip = { x: 0, y: 0, width: VW, height: VH };
  await page.waitForTimeout(500);
  await page.keyboard.press('Enter'); await page.waitForTimeout(2500);
  /* from here the page's clock is stepped by hand, 1/30 s a picture, so the GIF is smooth however slow the screenshots are */
  await page.clock.install();
  const shots = []; let t = 0;
  for (const sp of [1, 3]) {
    await page.evaluate(async sp => { (await import('./js/game/game.js'))._debug().view.speed = sp; }, sp);
    for (let i = 0; i < FRAMES; i++) {
      if (DEMO && sp === 1) await page.evaluate(async ([i, process_demo]) => {   /* the moments, at set pictures */
        const d = (await import('./js/game/game.js'))._debug(), w = d.world, { apply } = await import('./js/engine/commands.js'), h = window.__late;
        if (i === 15 && h) w.ev.emit('levelUp', { hero: h, level: h.level + 1 });
        if (i === 45 && h) { h.level = 15; apply(w, { type: 'evolve', id: h.id, choice: 1 }); }
        if (i === 62 && !['3', '4', '5', '6'].includes(process_demo)) { const e = w.enemies.find(e => !e.dead); if (e) e.d = 1e9; }   /* one walks off the end of the road */
        if (i === 72 && !['3', '4', '5', '6'].includes(process_demo)) w.ev.emit('waveClear', { wave: w.wave });
        if (process_demo === '3') {   /* DEMO=3: rewards, few lives, the win (trails and blocked hits come by themselves) */
          const h0 = w.heroes[0], e = w.enemies.filter(e => !e.dead).sort((a, b) => Math.hypot(a.x - h0.x, a.y - h0.y) - Math.hypot(b.x - h0.x, b.y - h0.y))[0];
          if (i === 4) w.ev.emit('legendary', { player: 0, id: 'x' });
          if (i === 20) w.ev.emit('gamble', { player: 0, result: { id: 'jackpot' } });
          if (i === 34) w.ev.emit('gamble', { player: 0, result: { id: 'relic' } });
          if (i === 44) w.ev.emit('gamble', { player: 0, result: { id: 'nothing' } });
          if (e && i === 52) w.ev.emit('prize', { enemy: e, gold: 300 });
          if (i === 62) { w.lives = 3; w.ev.emit('lifeRefund', {}); }
          if (i === 76) w.ev.emit('end', { won: true });
        }
        if (process_demo === '4') {   /* DEMO=4: the real shop commands; DEMO=5: summoned bosses' abilities, healing, a relic, the wave's pay; DEMO=6: a cursed wave (gambles with a set outcome, a summoned boss paid) */
          const p = w.players[0], roll = x => { const r = w.rng.shop, n = r.next; r.next = () => { r.next = n; return x; }; p.gambles = 0; p.gambleN = 0; apply(w, { type: 'gamble' }); };
          if (i === 4) roll(0.1); if (i === 26) roll(0.8); if (i === 48) roll(0.5);
          if (i === 60) { w.bossNext = 0; apply(w, { type: 'summonBoss' }); }
          if (i === 61) { const h0 = w.heroes[0], b = w.enemies.find(e => e.prize), o = w.enemies.filter(e => !e.dead && !e.prize).sort((a, c) => Math.hypot(a.x - h0.x, a.y - h0.y) - Math.hypot(c.x - h0.x, c.y - h0.y))[0]; if (b) { b.hp = 1; if (o) { b.d = o.d; b.x = o.x; b.y = o.y; } } }
        }
        if (process_demo === '5') {   /* DEMO=5: summoned bosses' abilities, an enemy healing, a relic taken, the wave's pay */
          const { T } = await import('./js/content/data.js'), { spawnEnemy } = await import('./js/engine/enemies.js');
          const h0 = w.heroes[0], k = Math.floor(w.path.length * 0.4) - 4;
          const bring = e => { e.d = k * T; e.x = (w.path[k][0] + 0.5) * T; e.y = (w.path[k][1] + 0.5) * T; e.speed = 0.0001; return e; };
          const boss = kind => { w.bossNext = 0; w.bossKind = kind; apply(w, { type: 'summonBoss' }); return bring(w.enemies.at(-1)); };
          const last = () => w.enemies.filter(e => e.def.summoned && !e.dead).at(-1);
          if (i === 1) for (const e of w.enemies) if (!e.dead) w.hit(null, e, 1e9);   /* a clear road */
          if (i === 2) boss('bossSplitter');
          if (i === 8) { const e = last(); if (e) w.hit(null, e, e.hp - e.max * 0.45); }
          if (i === 22) { for (const e of w.enemies) if (!e.dead) w.hit(null, e, 1e9); boss('bossWarded'); }
          if (i === 24) { const e = last(); if (e) { w.hit(null, e, 5, 'fire'); e.ab.t = 0.01; } }
          if (i === 38) { for (const e of w.enemies) if (!e.dead) w.hit(null, e, 1e9); boss('bossThief'); }
          if (i === 40) { const e = last(); if (e) e.ab.t = 0.01; }
          if (i === 52) { for (const e of w.enemies) if (!e.dead) w.hit(null, e, 1e9); boss('bossBlinker'); }
          if (i === 54) { const e = last(); if (e) e.hp = e.max * 0.6; }
          if (i === 64) { for (const e of w.enemies) if (!e.dead) w.hit(null, e, 1e9); const e = boss('bossCharger'); e.hp = e.max * 0.15; const r = bring(spawnEnemy(w, 'regener')); r.hp = r.max * 0.3; r.x += 30; }
          if (i === 76) { apply(w, { type: 'buyRelic' }); apply(w, { type: 'choose', index: 0 }); }
          if (i === 80) w.ev.emit('wavePay', { player: 0, gold: 57, interest: 12 });
        }
        if (process_demo === '6' && i === 2) {   /* DEMO=6: a gamble that curses the next wave, then that wave */
          const p = w.players[0], r = w.rng.shop, n = r.next; r.next = () => { r.next = n; return 0.97; }; p.gambles = 0; p.gambleN = 0; apply(w, { type: 'gamble' });
          for (const e of w.enemies) if (!e.dead) w.hit(null, e, 1e9); w.spawnLeft = 0;
        }
        if (process_demo === '6' && i === 20) apply(w, { type: 'wave' });
        if (process_demo === '2') {   /* DEMO=2: the single moments, one after another, on the nearest enemy */
          const h0 = w.heroes[0], h1 = w.heroes[1], e = w.enemies.filter(e => !e.dead).sort((a, b) => Math.hypot(a.x - h0.x, a.y - h0.y) - Math.hypot(b.x - h0.x, b.y - h0.y))[0];
          if (e && i === 4) w.ev.emit('execute', { hero: h0, enemy: e });
          if (e && i === 12) w.ev.emit('slam', { hero: h0, enemy: e });
          if (e && i === 20) { e.brood = w.enemies.filter(o => o !== e && !o.dead).slice(0, 2); w.ev.emit('summon', { enemy: e }); }
          if (i === 28) w.ev.emit('heresy', { hero: h0, paid: false });
          if (i === 36) w.ev.emit('tectonic', { hero: h1 });
          if (e && i === 44) w.ev.emit('trap', { zone: { x: e.x, y: e.y } });
          if (e && i === 52) w.ev.emit('sanctuary', { hero: h0, enemy: e });
          if (i === 58) h0.stun = 1.5;
          if (i === 66) { const free = [[1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [0, 2]].map(([a, b]) => [h1.cx + a, h1.cy + b]).find(([x, y]) => apply(w, { type: 'move', id: h1.id, cx: x, cy: y }).ok); }
          if (i === 76) w.ev.emit('waveStart', { wave: w.maxWave });
        }
      }, [i, process.env.DEMO]);
      await page.clock.runFor(33); t += 33; shots.push({ sp, t, b: await page.screenshot({ clip, ...shotOpts }) });
    }
  }
  mkdirSync(`${out}/${style}`, { recursive: true });
  shots.forEach((s, i) => writeFileSync(`${out}/${style}/${String(i).padStart(3, '0')}_${s.sp}_${s.t}.${LIGHT ? 'jpg' : 'png'}`, s.b));
  console.log(style, shots.length, 'shots');
  await page.close();
}
console.log('errors', errs);
await browser.close();
