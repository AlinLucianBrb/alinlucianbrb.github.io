/* The result screen's moments: the loot comes out of a chest, and an account level up gets its own banner.
   The chest (assets/chest_closed.png, chest_open.png; art/pixellab/build_chest.py): it wobbles and squashes, stretches up,
   slams down and opens, a column of light rises out of it and a ring runs over the ground in the colour of the best thing
   inside, glints fly out, then the items pop out one by one into the row under it. A click skips to the end. With
   "Fewer effects" the chest is simply open and the items are there. */
import { RARITIES } from '../content/data.js';
import { asItem } from '../content/items.js';
import { calm } from '../core/prefs.js';
import { burst, shockwave, light, puffs, pulse } from './ui-fx.js';

const STONE = '#c9b9a0', DUST = '#bfae8c';
const el = (tag, cls) => { const e = document.createElement(tag); if (cls) e.className = cls; return e; };
/* The colour of the best thing in the chest: the best item's rarity, or the Rough Stone's. */
export function bestColour(drops) {
  const r = Math.max(-1, ...drops.map(d => asItem(d).rarity | 0));
  return r >= 0 ? (RARITIES[r] || RARITIES[0]).color : STONE;
}
/* The rarity of the best item (-1: none), to make the moment bigger for better loot. */
const bestRarity = drops => Math.max(-1, ...drops.map(d => asItem(d).rarity | 0));

/* Wraps the loot row (loadout.js lootRow) in the chest; it plays once the result screen shows (and no act screen covers it). */
export function chestReveal(row, drops) {
  const box = el('div', 'chestbox'), chest = el('div', 'chest'), img = el('img', 'pix');
  img.src = 'assets/chest_closed.png'; img.alt = 'Chest'; chest.append(img);
  const glow = el('div', 'chestglow'); chest.prepend(glow);
  const c = bestColour(drops), r = bestRarity(drops), top = r >= RARITIES.length - 1;
  box.style.setProperty('--loot', c);
  row.classList.add('inchest');
  box.append(chest, row);
  let state = 'wait', timers = [];
  const open = () => { img.src = 'assets/chest_open.png'; chest.classList.add('open'); };
  const reveal = () => { row.classList.add('out'); [...row.querySelectorAll('.invcell, .bigdrop')].forEach((n, i) => n.style.setProperty('--i', i)); };
  const finish = () => { if (state === 'done') return; state = 'done'; timers.forEach(clearTimeout); chest.classList.remove('wobble', 'stretch', 'slam'); open(); reveal(); };
  if (calm()) { finish(); return box; }
  chest.onclick = finish;
  const at = (ms, f) => timers.push(setTimeout(() => { if (state !== 'done') f(); }, ms));
  const play = () => {
    state = 'play';
    chest.classList.add('wobble');                                   /* 1. wobble and squash */
    at(760, () => { chest.classList.remove('wobble'); chest.classList.add('stretch'); });   /* 2. stretch up */
    at(940, () => {                                                  /* 3. slam down, the lid flies open */
      chest.classList.remove('stretch'); chest.classList.add('slam'); open();
      const r0 = img.getBoundingClientRect(), base = [r0.left + r0.width / 2, r0.bottom - 4], mouth = [r0.left + r0.width / 2, r0.top + r0.height * 0.45];
      pulse(document.getElementById('over'), 'jolt');
      puffs(base, DUST, 8, r0.width * 0.45);
      light(mouth, c, top ? 190 : 140, top ? 11 : 7, (top ? 11 : 8) / 12);   /* 4. light, out of the open chest */
      shockwave(base, c, top ? 200 : 140, 16);                            /* 5. shockwave */
      burst(mouth, c, { n: top ? 26 : 16, a: 3, sparks: top ? 10 : 4, up: 160, speed: [120, 260] });   /* 6. particles */
      glow.classList.add('on');
    });
    at(1200, reveal);                                                /* the items pop out, one after another */
    at(2600, () => { state = 'done'; });
  };
  const ready = () => box.isConnected && box.offsetParent !== null && (document.getElementById('milestone') || { hidden: true }).hidden;
  const waitShown = () => { if (state !== 'wait') return; if (ready()) play(); else requestAnimationFrame(waitShown); };
  requestAnimationFrame(waitShown);
  return box;
}

/* An account level up on the result screen: a gold "Level N!" that springs up with a burst of glints. */
export function levelUpBanner(parent, level) {
  const b = el('div', 'lvlupban'); b.textContent = 'Level ' + level + '!';
  parent.append(b);
  if (calm()) return b;
  const go = () => { if (!b.isConnected) return; if (b.offsetParent === null || !(document.getElementById('milestone') || { hidden: true }).hidden) { requestAnimationFrame(go); return; }
    b.classList.add('show'); setTimeout(() => burst(b, '#ffd84a', { n: 18, a: 3, sparks: 6, spread: 30 }), 120); };
  setTimeout(() => requestAnimationFrame(go), 1500);   /* after the chest */
  return b;
}
