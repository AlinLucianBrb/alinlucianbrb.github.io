/* The result screen's moments: the loot comes out of a chest, and an account level up gets its own banner.
   The chest (assets/chest_closed.png, chest_open.png; art/pixellab/build_chest.py): it wobbles and squashes, stretches up,
   slams down and opens, a column of light rises out of it and a ring runs over the ground in the colour of the best thing
   inside, glints fly out, then the items pop out one by one into the row under it. A click skips to the end. With
   "Fewer effects" the chest is simply open and the items are there. */
import { RARITIES } from '../content/data.js';
import { asItem } from '../content/items.js';
import { calm } from '../core/prefs.js';
import { burst, shockwave, light, puffs, pulse, centre } from './ui-fx.js';
import { playMenu } from './pixelfx.js';
import { LAND, STYLE } from './fx/legend-pop.js';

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

/* A new act's screen (ui.js showMilestone): the zone's picture flashes in, a ring runs out under it and glints fly out in the
   zone's colour, the title springs up, then each thing the act unlocks pops in after the other. */
export function milestoneFx(box, c = '#ffd84a') {
  if (!box || !box.classList || !box.querySelectorAll) return;
  box.classList.remove('msplay');
  [...box.querySelectorAll('.msu')].forEach((n, i) => n.style.setProperty('--i', i));
  box.style.setProperty('--msc', c);
  if (calm()) return;
  void box.offsetWidth; box.classList.add('msplay');
  setTimeout(() => {
    if (box.hidden) return;
    const art = box.querySelector('.msart'), r = art && !art.hidden ? art.getBoundingClientRect() : null;
    const mid = r ? [r.left + r.width / 2, r.top + r.height / 2] : centre(box), foot = r ? [mid[0], r.bottom] : mid;
    shockwave(foot, c, 330, 30, 7 / 12);
    burst(mid, c, { n: 28, a: 3, sparks: 10, spread: r ? r.width * 0.3 : 40, speed: [140, 300] });
  }, 360);
  setTimeout(() => { const t = box.querySelector('h2'); if (!box.hidden && t) burst(t, '#ffe7a8', { n: 16, a: 2, spread: 70 }); }, 780);
}

const iconOf = card => card.querySelector('.relicico') || card;
const colourOf = (card, c) => { const b = card.querySelector('.relicard'); return (b && b.style.getPropertyValue('--rc')) || c; };
/* A Legendary relic's card (class legend, ui.js) in the relic choice (Dec 12: "as it shows up you should know it's better"):
   the light of its moment (fx/legend-pop.js, bare, the game's look: gold motes swirling in to its icon); as they meet, the
   icon bursts (squash and spring back, index.html legslam) and gold glints fly out. Then it keeps a slow golden shine. The
   light follows the icon each frame: measured once, a card still flying out of the chest (late on a busy page) left it
   beside the card (Dec 12 notes: "for pos 3 out of 4, the effect is not on the relic"). */
function legendMoment(card, c, wait) {
  const b = card.querySelector('.relicard.legend');
  if (!b) return;
  setTimeout(() => {
    if (!card.isConnected) return;
    const [x, y] = centre(iconOf(card)), col = colourOf(card, c);
    const p = playMenu('legendPick', x, y, { color: col, bare: true, top: 8 });
    if (p) p.follow = () => (card.isConnected ? centre(iconOf(card)) : null);   /* on its icon all the way, even while the card still flies in (Dec 12) */
    setTimeout(() => { if (!card.isConnected) return; b.classList.remove('legslam'); void b.offsetWidth; b.classList.add('legslam'); burst(iconOf(card), col, { n: 22, a: 3, sparks: 8, pure: true, speed: [120, 260] }); }, LAND[STYLE] * 1000);   /* when it lands or bursts */
  }, wait);
}
/* The relic choice (ui.js showPick). When it opens, a chest in the middle of the cards shakes, bursts open in the colour of
   the best offer, and the cards fly out of it to their places; a reroll pops the new cards in where they are. The cards can
   be picked at once (keys or clicks) while it plays. */
export function relicChest(box, c, first) {
  if (!box || !box.querySelectorAll) return;
  box.querySelectorAll('.pickchest').forEach(n => n.remove());
  const cards = [...box.children];
  if (calm() || !cards.length) return;
  const b = box.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
  cards.forEach((card, i) => {
    const r = card.getBoundingClientRect();
    card.style.setProperty('--dx', Math.round(cx - (r.left + r.width / 2)) + 'px'); card.style.setProperty('--dy', Math.round(cy - (r.top + r.height / 2)) + 'px');
    card.style.setProperty('--i', i); card.classList.remove('fromchest', 'out', 'repop');
  });
  if (!first) { void box.offsetWidth; cards.forEach(card => card.classList.add('repop')); setTimeout(() => cards.forEach(card => burst(iconOf(card), colourOf(card, c), { n: 8, a: 2, pure: true })), 60); cards.forEach((card, i) => legendMoment(card, c, 200 + i * 80)); return; }
  const chest = el('div', 'chest pickchest'), img = el('img', 'pix'); img.src = 'assets/chest_closed.png'; img.alt = '';
  chest.append(img); box.append(chest);
  cards.forEach(card => card.classList.add('fromchest'));
  chest.classList.add('shake');
  setTimeout(() => {
    if (!chest.isConnected) return;
    chest.classList.remove('shake'); chest.classList.add('slam'); img.src = 'assets/chest_open.png';
    const r = img.getBoundingClientRect(), mouth = [r.left + r.width / 2, r.top + r.height * 0.45], base = [r.left + r.width / 2, r.bottom - 4];
    shockwave(base, c, 170, 14); puffs(base, DUST, 6, r.width * 0.4);
    burst(mouth, c, { n: 20, a: 3, sparks: 6, up: 140, speed: [120, 260] });
    cards.forEach(card => card.classList.add('out'));
  }, 420);
  /* each card lands with glints in its own rarity's colour (Dec 12), a Legendary one with a beam of light from the sky */
  cards.forEach((card, i) => setTimeout(() => { if (card.isConnected) burst(iconOf(card), colourOf(card, c), { n: 10, a: 2, pure: true, speed: [70, 170] }); }, 820 + i * 90));
  cards.forEach((card, i) => legendMoment(card, c, 760 + i * 90));
  setTimeout(() => chest.classList.add('gone'), 640);   /* out of the way of the middle card soon after the cards are out */
  setTimeout(() => chest.remove(), 1100);
}
