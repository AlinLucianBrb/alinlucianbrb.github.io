/* Copies the pixelfx library (Patch's "Pixel effects" block, patch/pixel-effects, MIT) into js/vendor/pixelfx: its core
   and only the effects the game uses (EFFECTS in js/game/pixelfx.js), with their kind's _lib.js, the LICENSE and NOTICE.

   Run:  git clone https://git.patch.gg/patch/pixel-effects.git <dir>
         node tools/vendor-pixelfx.mjs <dir>
   Don't edit js/vendor/pixelfx by hand: change the list in js/game/pixelfx.js and run this again. */
import { cpSync, mkdirSync, rmSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..'), OUT = join(ROOT, 'js/vendor/pixelfx');
const src = process.argv[2] && join(process.argv[2], 'pixelfx');
if (!src || !existsSync(join(src, 'core/index.js'))) { console.error('usage: node tools/vendor-pixelfx.mjs <clone of patch/pixel-effects>'); process.exit(1); }
/* The effect ids the game uses, read from js/game/pixelfx.js (its import lines). */
const ids = [...readFileSync(join(ROOT, 'js/game/pixelfx.js'), 'utf8').matchAll(/from '\.\.\/vendor\/pixelfx\/fx\/([a-z-]+\/[a-z-]+)\.js'/g)].map(m => m[1]);
rmSync(OUT, { recursive: true, force: true }); mkdirSync(OUT, { recursive: true });
cpSync(join(src, 'core'), join(OUT, 'core'), { recursive: true });
for (const f of ['LICENSE', 'NOTICE.md']) cpSync(join(src, f), join(OUT, f));
for (const id of ids) {
  const kind = id.split('/')[0];
  mkdirSync(join(OUT, 'fx', kind), { recursive: true });
  cpSync(join(src, 'fx', id + '.js'), join(OUT, 'fx', id + '.js'));
  if (existsSync(join(src, 'fx', kind, '_lib.js'))) cpSync(join(src, 'fx', kind, '_lib.js'), join(OUT, 'fx', kind, '_lib.js'));
}
console.log('pixelfx: core and ' + ids.length + ' effects -> js/vendor/pixelfx');
