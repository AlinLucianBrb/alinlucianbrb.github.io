/* Levels screen, in two steps: choose a level on the world map, then choose the heroes to bring (up to LINEUP_SIZE; none are picked to begin
   with, and Start waits until at least one is). The hero cards are the Heroes page's (picture, gear, path); "Gear & path"
   opens that hero's page there, and its Back comes straight back here with the picks kept. Start saves the lineup
   (the server records it with the run) and opens the match. "Next level" after a win comes straight to the second step. */
import { bus } from '../core/bus.js';
import { state } from '../core/state.js';
import { STAGES, ENDLESS, stageDef, stageOpen, HEROES, LINEUP_SIZE, STAT_LABELS, ZONES, zoneOf } from '../content/data.js';
import { SLOTS } from '../content/items.js';
import { UNLOCKS, unlocksOf } from '../content/unlocks.js';
import { MAP_EFFECTS, MAP_EFFECT_OF } from '../content/map-effects.js';
import { el, cap, gearCount, ensureItems, saveNow, sqlHint, activePaths, pathsUnlocked } from './loadout.js';
import { heroFrame } from '../game/sprites.js';
import { abilityIcons, heroTip } from '../game/ability-tips.js';
import { pathChoice } from '../engine/preview.js';
import { zoneItemLevels, levelDropText, endlessDropText, ENDLESS_ITEMS } from '../content/level-drops.js';
import { WORLD, ZONE_PATH, ENDLESS_SPOT, ZONE_ART, WORLD_ART, bandPolygon, zoneColor, roadPath } from '../content/world-map.js';
import { isBossWave } from '../content/rules.js';
import { bindTip } from '../core/tooltip.js';
import { calm } from '../core/prefs.js';
import { firstTime } from '../core/seen.js';
import { burst, puffs, shockwave, later } from '../game/ui-fx.js';

const $ = id => document.getElementById(id);
let bound = false, stage = null, lineup = [], zone = null;

const say = (t, bad) => { $('lvMsg').textContent = t || ''; $('lvMsg').classList.toggle('warn', !!bad); };

/* The world map (prototype: shapes, no art yet). First the world: the five zones one after another along a road, the one
   you are working on marked "You are here". Clicking an open zone zooms into it: its levels from left to right along the
   zone's road, then Endless. Hovering a level shows what it is; clicking it shows the same in the card under the map with
   "Choose heroes". The positions are in js/content/world-map.js. */
const NS = 'http://www.w3.org/2000/svg';
let picked = null, pickedAt = null, spots = [];   /* the level shown in the card, where it is, and where every flag on the map is (%) */
/* A point in % of the map's open area: the map fills the window, minus room for the title (top), the card and Back
   (bottom) and the sides (--mt, --mb, --ml, --mr in index.html). */
const mapX = x => 'calc(var(--ml,0px) + ' + x + ' * (100% - var(--ml,0px) - var(--mr,0px)) / 100)';
const mapY = y => 'calc(var(--mt,0px) + ' + y + ' * (100% - var(--mt,0px) - var(--mb,0px)) / 100)';
const place = (node, pt) => { node.style.left = mapX(pt.x); node.style.top = mapY(pt.y); };
/* On a painted map: a point in % of the picture, which covers the window (--aw x --ah, centred; see index.html). */
const artX = x => 'calc(50% + ' + (x - 50) + ' * var(--aw) / 100)';
const artY = y => 'calc(50% + ' + (y - 50) + ' * var(--ah) / 100)';
const placeOnArt = (node, pt) => { node.style.left = artX(pt.x); node.style.top = artY(pt.y); };
function road(box, points) {
  const svg = document.createElementNS(NS, 'svg'), path = document.createElementNS(NS, 'path');
  svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('preserveAspectRatio', 'none'); svg.setAttribute('class', 'maproad');
  path.setAttribute('d', roadPath(points)); svg.append(path); box.append(svg);
}
/* A level's status, for its node and its card. */
function status(n) {
  const p = state.profile, cleared = p.levels_cleared || 0, e = stageDef(n);
  if (e && e.endless) return stageOpen(n, cleared) ? (p.endless_wave ? 'Best wave: ' + p.endless_wave : 'Open') : 'Locked';
  return n <= cleared ? 'Cleared ✓' : n === cleared + 1 ? (p.frontier_wave ? 'Furthest: wave ' + p.frontier_wave : 'Ready') : stageOpen(n, cleared) ? 'Open (testing)' : 'Locked';
}
/* What a level is, for its hover tip: { tag, lines, foot }. */
function levelLines(n) {
  const s = stageDef(n);
  if (s.endless) return { tag: 'Endless · a boss every ' + ENDLESS_ITEMS.bossEvery + ' waves', lines: [endlessDropText(), 'You pick the map effect. Quitting saves.'],
    foot: stageOpen(n, state.profile.levels_cleared || 0) ? status(n) : 'Opens when the zone is beaten' };
  const fx = MAP_EFFECTS[MAP_EFFECT_OF[n]], bosses = [...new Set([Math.round(s.waves / 2), s.waves])].filter(w => isBossWave(w, s));
  return { tag: s.waves + ' waves · ' + (bosses.length > 1 ? 'bosses on ' + bosses.join(' and ') : 'boss on ' + bosses[0]),
    lines: [levelDropText(n), ...(fx ? [{ text: fx.name + ': ' + fx.text, color: fx.color }] : [])], foot: status(n) };
}
const levelTitle = n => { const s = stageDef(n); return s.endless ? 'Endless · ' + zoneOf(s.zone || 1).name : 'Level ' + s.code; };

/* One Back button: inside a zone it leads out to the world map, so it says so. */
const backLabel = () => { const b = $('lvBack'); if (b) b.textContent = stage === null && zone !== null ? '◀ World map' : 'Back'; };
function renderLevels() {
  backLabel();
  const p = state.profile, cleared = p.levels_cleared || 0, next = Math.min(STAGES.length, cleared + 1), map = $('lvMap');
  map.textContent = ''; picked = null; spots = []; renderCard();
  if (zone === null) {
    if (document.body?.dataset) document.body.dataset.zone = String(zoneOf(next).n);
    $('lvMapTitle').textContent = 'World map';
    const art = WORLD_ART;
    map.className = 'worldmap world' + (art ? ' hasart' : '');
    map.style.setProperty?.('--zc', zoneColor(zoneOf(next).n));
    if (art) {
      map.style.setProperty?.('--zart', 'url(' + art.src + ')'); map.style.setProperty?.('--ar', String(art.ratio));
      /* fog over the locked acts: they are always the last ones, so one cloud bank from the first locked act on */
      const firstLocked = WORLD.find(w => !stageOpen(STAGES.find(s => s.zone === w.zone).n, cleared));
      if (firstLocked) { const fog = el('div', 'worldfog'); fog.style.backgroundImage = 'url(' + art.fog(firstLocked.zone) + ')'; map.append(fog); }
    } else road(map, WORLD);
    for (const w of WORLD) {
      const z = ZONES[w.zone - 1], lv = STAGES.filter(s => s.zone === z.n), done = lv.filter(s => s.n <= cleared).length, open = stageOpen(lv[0].n, cleared);
      const here = zoneOf(next).n === z.n && done < lv.length, [lo, hi] = zoneItemLevels(lv.map(s => s.n));
      const b = el('button', 'mapnode zonenode' + (open ? '' : ' locked') + (done === lv.length ? ' done' : '') + (here ? ' here' : ''));
      b.style.setProperty?.('--nc', w.color);
      if (art) placeOnArt(b, art.at[w.zone]); else place(b, w);
      const label = el('span', 'maplabel');
      label.append(el('b', '', z.name), el('small', '', open ? done + ' / ' + lv.length + ' cleared' : 'Locked'), el('small', 'zdrop', 'Items ' + lo + '–' + hi));
      b.append(el('span', 'mapdot', String(z.n)), label, ...(here ? [el('span', 'heretag', 'You are here')] : []));
      b.disabled = !open; b.setAttribute?.('aria-label', 'Act ' + z.n + ', ' + z.name);
      const gives = unlocksOf(z.n);
      bindTip(b, () => ({ title: z.name, color: w.color, tag: 'Act ' + z.n, lines: [open ? done + ' / ' + lv.length + ' levels cleared' : 'Locked', 'Items level ' + lo + '–' + hi],
        foot: [gives.length ? 'Opens ' + gives.join(', ') : '', open ? '' : 'Beat the act before it to open it'] }));
      b.onclick = () => enterZone(z.n);
      if (art) {
        /* the act's whole part of the picture: hovering it lights it up (and its button), clicking it goes in */
        const band = el('div', 'zoneband' + (open ? '' : ' locked'));
        band.style.clipPath = bandPolygon(z.n);
        const hot = on => { if (!open) return; band.classList?.toggle('hot', on); b.classList?.toggle('hot', on); };
        band.onpointerenter = () => hot(true); band.onpointerleave = () => hot(false);
        b.onpointerenter = () => hot(true); b.onpointerleave = () => hot(false);
        if (open) band.onclick = () => enterZone(z.n);
        if (map.prepend) map.prepend(band); else map.append(band);   /* under the fog and the buttons */
      }
      map.append(b);
    }
    return;
  }
  /* inside a zone */
  const z = ZONES[zone - 1], lv = STAGES.filter(s => s.zone === zone), e0 = ENDLESS.find(x => x.zone === zone);
  const e = e0 && stageOpen(e0.n, cleared) ? e0 : null;   /* Endless shows up only once the campaign is finished */
  if (document.body?.dataset) document.body.dataset.zone = String(zone);
  $('lvMapTitle').textContent = 'Act ' + z.n + ' · ' + z.name;
  const art = ZONE_ART[zone];
  map.className = 'worldmap zoneview' + (art ? ' hasart' : '');
  map.style.setProperty?.('--zc', zoneColor(zone)); map.style.setProperty?.('--zart', 'url(' + (art ? art.src : 'assets/level_' + zone + '.png') + ')');
  if (art) map.style.setProperty?.('--ar', String(art.ratio));
  else road(map, ZONE_PATH.slice(0, lv.length));   /* a painted map has its road painted in */
  [...lv.map(s => s.n), ...(e ? [e.n] : [])].forEach((n, i) => {
    const s = stageDef(n), open = stageOpen(n, cleared), here = !s.endless && n === next && n > cleared;
    const b = el('button', 'mapnode lvnode' + (s.endless ? ' endless' : '') + (open ? '' : ' locked') + (!s.endless && n <= cleared ? ' done' : '') + (here ? ' here' : ''));
    b.style.setProperty?.('--nc', zoneColor(zone));
    const pt = art ? (s.endless ? art.endless : art.stops[i]) : (s.endless ? ENDLESS_SPOT : ZONE_PATH[i]);
    spots.push(pt);
    if (art) placeOnArt(b, pt); else place(b, pt);
    const label = el('span', 'maplabel');
    label.append(el('b', '', s.endless ? 'Endless' : 'Level ' + s.code), el('small', '', status(n)));
    const mark = art ? el('span', s.endless ? 'mappin portal' : 'mappin flag') : el('span', 'mapdot', s.endless ? '∞' : String(i + 1));
    b.append(mark, label, ...(here ? [el('span', 'heretag', 'Next')] : []));
    if (here && firstTime('open:' + (p.id || '') + ':' + n)) openFx(b, mark);   /* the first look at a newly opened level */
    b.disabled = !open; b.dataset && (b.dataset.n = String(n));
    bindTip(b, () => ({ title: levelTitle(n), color: zoneColor(zone), ...levelLines(n) }));
    b.onclick = () => { if (picked === n) { choose(n); return; } picked = n; pickedAt = pt; renderCard(); for (const c of map.children) c.classList?.toggle('sel', c === b); };
    map.append(b);
  });
}
/* The card under the map: the clicked level, what it is, and "Choose heroes" (clicking the level again does the same). */
/* A newly opened level: once the map has finished zooming in, its flag drops in (CSS .justopen) and as it lands a ring,
   dust and glints in the zone's colour. The flag waits hidden (.waitopen) until then. */
function openFx(b, mark) {
  if (calm()) return;
  b.classList.add('waitopen');
  const go = () => {
    if (!mark.isConnected) return;
    b.classList.remove('waitopen'); b.classList.add('justopen');
    setTimeout(() => {
      if (!mark.isConnected) return;
      const r = mark.getBoundingClientRect(), foot = [r.left + r.width / 2, r.bottom - 2], c = zoneColor(zone);
      shockwave(foot, c, 70, 8); puffs(foot, '#d8cfc0', 4, 14); burst([foot[0], r.top + r.height * 0.4], c, { n: 12, a: 2, up: 80 });
    }, 300);
  };
  const map = $('lvMap');
  later(() => {   /* the zoom-in starts just after this drawing */
    const running = map.getAnimations ? map.getAnimations() : [];
    if (running.length) Promise.all(running.map(a => a.finished)).then(go, go); else go();
  });
}
/* The card sits in a bottom corner: the one with fewer flags under it (about the bottom quarter, 40% of the width),
   and when both are clear, the one away from the picked flag. */
function cardLeft() {
  const under = left => spots.filter(p => p.y > 70 && (left ? p.x < 42 : p.x > 58)).length;
  const l = under(true), r = under(false);
  return l === r ? (pickedAt ? pickedAt.x > 50 : false) : l < r;
}
function renderCard() {
  const card = $('lvInfo'); if (!card) return;
  card.textContent = '';
  if (picked === null) { card.hidden = true; return; }
  const words = el('div', 'lvinfotext'), go = el('button', 'go', 'Choose heroes');
  words.append(el('b', '', levelTitle(picked)));
  const info = levelLines(picked), line = (text, color) => { const t = el('small', '', text); if (color) t.style.color = color; words.append(t); };
  line(info.tag, '#e8dcc0');
  for (const l of info.lines) typeof l === 'string' ? line(l, '#d9b25a') : line(l.text, l.color);
  line(info.foot, '#cfe0d2');
  go.onclick = () => choose(picked);
  card.append(words, go); card.hidden = false;
  card.classList?.toggle('onleft', cardLeft());
}
const choose = n => { stage = n; lineup = []; say(''); render(); };
/* Zooming: into a zone from its place on the world, and back out to it. Without animations (or with fewer effects) it
   simply switches. */
function zoom(origin, out, then) {
  const map = $('lvMap');
  if (!map.animate || calm()) { then(); return; }
  map.style.transformOrigin = origin;
  const a = map.animate(out ? [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(.45)', opacity: 0 }] : [{ transform: 'scale(1)', opacity: 1 }, { transform: 'scale(2.8)', opacity: 0 }], { duration: 360, easing: 'ease-in' });
  a.onfinish = () => {
    then();
    map.animate(out ? [{ transform: 'scale(2.8)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }] : [{ transform: 'scale(.45)', opacity: 0 }, { transform: 'scale(1)', opacity: 1 }], { duration: 320, easing: 'ease-out' });
  };
}
/* Where an act sits on the world map, as a CSS point: the zoom grows out of it and shrinks back into it. */
function zoneOrigin(n) {
  if (WORLD_ART) { const p = WORLD_ART.at[n]; return artX(p.x) + ' ' + artY(p.y); }
  const w = WORLD.find(x => x.zone === n) || WORLD[0]; return mapX(w.x) + ' ' + mapY(w.y);
}
function enterZone(n) { zoom(zoneOrigin(n), false, () => { zone = n; renderLevels(); }); }
function leaveZone() { zoom(zoneOrigin(zone), true, () => { zone = null; renderLevels(); }); }

function toggle(id) {
  if (lineup.includes(id)) lineup = lineup.filter(x => x !== id);
  else { if (lineup.length >= LINEUP_SIZE) return say('You can bring up to ' + LINEUP_SIZE + ' heroes. Remove one first.', true); lineup = [...lineup, id]; }
  say(''); render();
}

function renderPick() {
  const fx = MAP_EFFECTS[MAP_EFFECT_OF[stage]], end = stageDef(stage) && stageDef(stage).endless;
  $('lvPickTitle').textContent = 'Pick your 3 heroes';
  if ($('lvDrops')) $('lvDrops').textContent = end ? endlessDropText() : levelDropText(stage);   /* what this level is worth farming for */
  if ($('lvMapFx')) { $('lvMapFx').textContent = end ? 'Endless: you choose the map\'s effect when the match begins. Quitting saves the run.' : fx ? fx.name + ': ' + fx.text : ''; $('lvMapFx').hidden = !fx && !end; }
  $('lvCount').textContent = lineup.length + ' / ' + LINEUP_SIZE;
  $('lvStart').disabled = !lineup.length;
  const grid = $('lvHeroes'); grid.textContent = '';
  const paths = activePaths(stage);   /* a path counts only on levels of Act 2 or later */
  for (const h of HEROES) {
    const on = lineup.includes(h.id), card = el('div', 'hcard herolike pick' + (on ? ' picked' : '')), head = el('div', 'hhead');
    card.style.setProperty('--hc', h.color); card.tabIndex = 0; card.setAttribute?.('role', 'button');
    head.append(el('b', '', h.name), el('small', 'muted', cap(h.archetype) + ' · ' + STAT_LABELS[h.attribute]));
    const c = paths[h.id] && pathChoice(h.id, paths[h.id]);
    const gear = el('button', 'linkbtn gearpath', pathsUnlocked(stage) ? 'Gear & path' : 'Gear');   /* the hero's page (Heroes), then back here */
    bindTip(gear, () => ({ title: pathsUnlocked(stage) ? 'Gear & path' : 'Gear', lines: ['Change its ' + (pathsUnlocked(stage) ? 'gear and path' : 'gear') + '.'] }));
    gear.onclick = e => { e.stopPropagation?.(); bus.emit('nav', { to: 'heroes', params: { hero: h.id, back: { to: 'levels', params: { stage, lineup: [...lineup] } } } }); };
    const foot = el('div', 'pickfoot'); foot.append(gear, el('span', 'pickmark', on ? '✓ ' + (lineup.indexOf(h.id) + 1) : 'Add'));
    const info = el('small', 'muted', 'Gear ' + gearCount(h.id) + ' / ' + SLOTS.length + (c ? ' · ' : ''));
    if (c) info.append(el('span', 'pathline', 'Path: ' + c.name));
    card.append(heroFrame(h), head, info, foot, abilityIcons(h));   /* like the hero cards in a match */
    bindTip(card, () => heroTip(h, cap(h.archetype) + ' · ' + STAT_LABELS[h.attribute], on ? 'Click to remove' : 'Click to add'));
    card.onclick = () => toggle(h.id);
    card.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault?.(); toggle(h.id); } };
    grid.append(card);
  }
}

async function start() {
  if (!lineup.length) { say('Choose at least one hero.', true); return; }
  $('lvStart').disabled = true; say('Saving your lineup…');
  state.profile.lineup = [...lineup];
  const { error } = await saveNow(lineup);
  $('lvStart').disabled = false;
  /* Without a server (not configured yet) the match still starts with the chosen lineup; a real refusal stops here. */
  if (error && !/not connected/i.test(error)) { say('Could not save your lineup: ' + error + sqlHint(error), true); return; }
  bus.emit('nav', { to: 'play', params: { stage } });
}

function render() {
  $('lvChoose').hidden = stage !== null; $('lvPick').hidden = stage === null;
  backLabel();
  $('screen-levels')?.classList?.toggle('onmap', stage === null);   /* the map fills the whole window */
  if (stage === null) renderLevels(); else renderPick();
}

export default {
  async mount(_el, params = {}) {
    if (!bound) {
      $('lvBack').onclick = () => { if (stage !== null) { stage = null; say(''); render(); } else if (zone !== null) leaveZone(); else bus.emit('nav', { to: 'menu' }); };
      $('lvStart').onclick = start;
      bound = true;
    }
    stage = params.stage || null; lineup = Array.isArray(params.lineup) ? params.lineup.filter(id => HEROES.some(h => h.id === id)).slice(0, LINEUP_SIZE) : []; zone = stage ? (stageDef(stage).zone || zoneOf(Math.min(stage, STAGES.length)).n) : null; say('');   /* back from a hero's page: the picks are kept; Back then shows that level's zone */
    render();
    if (!state.items) { await ensureItems(); if (stage !== null) render(); }
  }
};
