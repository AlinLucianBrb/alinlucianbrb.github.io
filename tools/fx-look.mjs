/* Big stills of an effect from the studio (its stage and heroes included), side by side in one picture: to compare a rough with its
   finish, or an effect with a favourite, piece by piece (Dec 23: at normal size the Rally's rough and "finish" looked the same).
     node tools/fx-look.mjs <out.png> <key> <zoom> <columns> <w> <h> <x> <y> <t1,t2,...> ['{"R":300}']
     node tools/fx-look.mjs rally.png game/rally-banner 3 6 175 215 -50 -155 0.4,0.6,2.5,5.2
   (x, y): the crop's top left corner from the effect's middle, w, h its size, all in effect px; t in seconds.
   Needs `python tools/serve.py` running (STUDIO_URL to change where) and Playwright. */
import { chromium } from 'playwright';
import { writeFileSync } from 'node:fs';
const [,, out, key, zoom, cols, w, h, x, y, ts, opts] = process.argv, Z = +zoom, T = ts.split(',').map(Number), errs = new Set();
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1700, height: 1500 } }); p.on('pageerror', e => errs.add(e.message));
const st = { speed: 1, zoom: Z, ground: '#2c4a2e', dummy: true, grid: false, playing: false, panes: [{ key, opts: opts ? JSON.parse(opts) : {} }] };
await p.goto((process.env.STUDIO_URL || 'http://localhost:8767/studio.html') + '#' + encodeURIComponent(JSON.stringify(st))); await p.waitForSelector('.pane canvas'); await p.waitForTimeout(1500);
const url = await p.evaluate(async ({ T, cols, w, h, x, y, Z, key }) => {
  const m = Object.values(await import('./js/game/pixelfx.js')).find(v => v && v[key]) || {}, D = (m[key] && m[key].meta.duration) || 1, org = m[key] ? [m[key].meta.size, m[key].meta.origin] : null;
  const o = document.createElement('canvas'), W = w * Z, H = h * Z; o.width = W * cols; o.height = H * Math.ceil(T.length / cols); const g = o.getContext('2d'), tm = document.getElementById('time'); g.imageSmoothingEnabled = false;
  for (let i = 0; i < T.length; i++) { tm.oninput({ target: { value: T[i] / D * 1000 } }); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    const cv = document.querySelector('.pane canvas'), X = Math.round(cv.width / 2 + x * Z), Y = Math.round(cv.height * 0.55 + y * Z), ox = (i % cols) * W, oy = Math.floor(i / cols) * H; g.drawImage(cv, X, Y, W, H, ox, oy, W, H); g.fillStyle = '#fff'; g.font = '14px monospace'; g.fillText(T[i] + ' s', ox + 4, oy + 14); g.strokeStyle = '#0006'; g.strokeRect(ox + 0.5, oy + 0.5, W, H); }
  return [o.toDataURL(), D, JSON.stringify(org), document.querySelector('.pane canvas').width + 'x' + document.querySelector('.pane canvas').height]; }, { T, cols: +cols, w: +w, h: +h, x: +x, y: +y, Z, key });
writeFileSync(out, Buffer.from(url[0].split(',')[1], 'base64')); console.log(url.slice(1).join(' '), errs.size ? [...errs].join('|') : 'ok'); await b.close();
