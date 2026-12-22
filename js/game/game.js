/* The browser shell around the engine: it turns input into commands, runs the loop, moves the camera, draws and updates the HUD.
   All game rules live in js/engine; nothing in here decides what happens in a game. */
import { HEROES, COLS, ROWS, T, STAGES, stageDef, heroIndex, nextStep, evolutionStep, evolvedDef } from '../content/data.js';
import { firstTime } from '../core/seen.js';
import { createWorld, step, STEP, playerView } from '../engine/world.js';
import { apply } from '../engine/commands.js';
import { exportLog, resume } from '../engine/replay.js';
import { replayFile } from './replay-file.js';
import { heroStats } from '../engine/stats.js';
import * as juice from './juice.js';
import * as pfx from './pixelfx.js';
import { groundBox } from './fx/moments.js';
import { areaBox } from './fx/impact.js';
import { lookOf, castColor } from './fx/ult-cast.js';
import { mitigate } from '../engine/combat.js';
import { DOUBLE_SWING_GAP } from '../engine/behaviors.js';
import { NOVA_SPEED, NOVA_WAIT } from '../engine/ultimates.js';
import { RALLY, rallyReach, FAN } from '../engine/ultimates.js';
import { HOLY_NOVA } from '../engine/kits/priest.js';
import { DEMON } from '../engine/kits/warlock.js';
import { SPEAR } from '../engine/kits/paladin.js';
import { FALL } from './fx/oath.js';
import { hitAt, rallied, gustBox, bannerBox, crackBox, bannerEnd, GUST_END, RALLIED, SNAP, LAND } from './fx/rally-banner.js';
import { judge, turnOf, foeBox, liftKeys, squashKeys, STRIKE } from './fx/purge.js';
import { shamanCues } from './shaman-fx.js';
import { downward } from './fx/warrior.js';
import { BLOCKED } from './juice-looks.js';
import { RARITIES } from '../content/data.js';
import { LEGENDARY_RELIC } from '../content/match-relics.js';
import { burst as uiBurst, pulse as uiPulse } from './ui-fx.js';
import { draw, vinesOn, markOn, onSwordCrit, onSpearLands, onPillarLands, bodyOf, posing, hideUntil, orbBorn, rootsRun, shotFrom, addBeam, tickBeams, addSlash, tickSlashes, addAnim, tickAnims, boltImpacts, heroFace, wingsReady, spotOn, tintScreen, addShade } from './render.js';
import { getPrefs, setPref, calm } from '../core/prefs.js';
import { hideTip } from '../core/tooltip.js';
import { renderKeys } from './keys.js';
import { preload as preloadArt, get as sprite, heroAnim, strikeDelay, attackPeriod, relicIcon, ultRelicIcon } from './sprites.js';
import { LEGENDARIES } from '../content/legendaries.js';
import { relicHelps } from './relic-book.js';
import { LAND as LEGEND_LAND, STYLE as LEGEND_LOOK } from './fx/legend-pop.js';
import { BURST as EVOLVE_BURST } from './fx/evolve-burst.js';
import { HOLD as CRIT_HOLD } from './fx/crit.js';
import { cutBox } from './fx/warrior.js';
import { reachBox } from './fx/warriors.js';
import { bowOf, LOOSE_FLY } from './fx/hunters-ult.js';
import { staffOf, PYRE_TIME, pyreLands, RIME_TIME } from './fx/mages-ult.js';
import { handOf } from './fx/rogues-ult.js';
import { LINK_TIME, ROOTS_AT } from './fx/druids-ult.js';
import { SLAM_AT, SEAM_RUN } from './fx/paladins-ult.js';
import { hidden } from './hide.js';
import { ORBIT_SPIN, ORBIT_MORE } from '../engine/projectiles.js';
import { FRENZY_TIME, frenzyBox, spanBox, plantSpot } from './fx/forms-ult.js';
import { PX } from './pixels.js';
import { createCamera, fitCamera, clampCamera, zoomAt, panBy, toWorld, toScreen, scaleAt } from './camera.js';
import * as ui from './ui.js';
import { createHost, createGuest } from '../net/lockstep.js';
import { pathChoice } from '../engine/preview.js';
import { TILE_EFFECTS } from '../content/shop.js';
import { tileCost } from '../engine/shop.js';
import { initShop, resetShop, updateShop } from './shop-ui.js';
import { initVote, updateVote, resetVote } from './vote-ui.js';
import { updateBossBar, resetBossBar } from './boss-bar.js';
import { MATCH_EFFECTS } from '../content/match-effects.js';
import { MAP_EFFECTS } from '../content/map-effects.js';
import { SOURCES } from '../content/sources.js';
import { worldOptions } from '../net/session.js';
/* A relic popping over a hero (fx/relic-pop.js), drawn at the small size (Dec 12: half as big as before): its icon lands
   just over the hero's head, 66 world px up, and its frame has room for the rays and sparks round it. */
const RELIC_OVER = { top: -132, box: [200, 300, 100, 285] };
/* A Legendary relic (a match one or an ultimate one) over the heroes it is for: its own moment (fx/legend-pop.js), the view
   shaking as the icon lands or bursts out. LEGEND_STYLE: the look ('spiral', his pick, or 'beam'). */
export const LEGEND_STYLE = { style: LEGEND_LOOK };
function legendaryPop(hs, icon) {
  const o = { color: LEGENDARY_RELIC.color, icon, top: -132, style: LEGEND_STYLE.style };
  if (!hs.length || !hs.every(h => pfx.playOn('legendary', h.x, h.y + HERO_FEET, 0, null, o))) juice.onLegendary(hs, v.speed);
  else juice.shake(0.3, v.speed, LEGEND_LAND[o.style] / Math.max(1, v.speed));
}

const $ = id => document.getElementById(id);
const cv = $('c'), ctx = cv.getContext('2d');
const top = $('fxTop'), tctx = top && top.getContext ? top.getContext('2d') : null;   /* the effects layer over the panels (juice.drawScreen) */
let topDirty = false, gambleFx = null;
const MAP_W = COLS * T, MAP_H = ROWS * T;
const MAX_CATCHUP = 1800;       /* never simulate more than 30 minutes of missed time */

let world;                      /* the current world (the engine steps and commands use it) */
let w;                          /* the same world as the local player sees it (their gold, relics, picks: playerView) */
/* Who acts: in solo, commands go straight into the world; in co-op, through the lockstep host or guest (js/net/lockstep.js). */
let net = null, coopInfo = null, netDead = false;
let last = -1, acc = 0, active = false, raf = 0, hooks = {}, uiT = 0, stageN = 1, bgWorker = null, bgTimer = 0, drawErr = false;
/* Something heavy lands (Moonfall, the Infernal's meteor; Dec 13 notes: "no weight on impact, not clear how big their range
   is"): its crater and cracks on the ground under the figures, the burst, the dust wall that stops at the edge of the reach
   and the rocks over them (fx/impact.js); a freeze-frame, a hard shake and every enemy in reach thrown back (drawn only).
   False if it could not play. */
const HIT_STOP = 0.075;   /* real seconds the picture holds as it lands */
const SHOVE_SPEED = 420;   /* world px a second: an enemy thrown back by the Crusader's great spear, as it is drawn */
function heavyLands(z, kind, crit) {
  const r = z.r * 2;   /* effect px */
  if (!pfx.playOn(kind === 'moon' ? 'moonCrater' : 'fireCrater', z.x, z.y, 0, null, { r, crit, box: areaBox(r, 170) })) return false;
  pfx.playOn('craterGround', z.x, z.y, 0, null, { r, kind, part: 'back', box: areaBox(r, 20) });
  if (kind === 'moon') { const R = z.r / pfx.drawScale('ultReach'); pfx.playOn('ultReach', z.x, z.y, 0, null, { R, box: reachBox(R), tint: 'moon', marks: false }); }   /* Dec 19: a wave of moonlight to its edge */
  else { const R = z.r / pfx.drawScale('fireRing'); pfx.playOn('fireRing', z.x, z.y, 0, null, { R, box: reachBox(R), crit, hell: true }); }   /* Dec 20: a wall of hellfire out to its edge */
  juice.shake(crit ? 0.9 : 0.65, v.speed);
  if (!hooks.coop) v.hitStop = HIT_STOP * (crit ? 1.4 : 1) / Math.sqrt(Math.max(1, v.speed));
  for (const e of w.enemies) if (!e.dead && (e.x - z.x) ** 2 + (e.y - z.y) ** 2 <= (z.r + 10) ** 2) juice.shove(e, z.x, z.y, 3);
  return true;
}
/* Screen-only state: chosen hero button, hover, selection, speed, pause, camera, canvas size and visual effects. */
const v = { sel: 0, hover: null, selected: null, moving: null, speed: 1, paused: false, needFit: true,
  cam: createCamera(), dpr: 1, cw: MAP_W, ch: MAP_H, vfx: { beams: [], slashes: [], anims: [] }, fx: null,
  swings: new Map() };   /* hero id -> its last swing { ang, start } (render.js plays the attack animation and faces it) */
/* a hand-timed attack (sprites.js strikeDelay): its wind-up is drawn ahead of the hit (render.js drawAnimated), so the blade
   lands on the hit and everything shows at once, like the Rogue's (Dec 13: "make warrior work just like rogue") */
const swingLead = t => { const A = t && !t.echoOf && t.def ? heroAnim(t.def) : null; return A ? strikeDelay(A.attack, attackPeriod(t)) : 0; };
/* the enemies a swing just hit (their damage comes just before its slash) give its sparks and cuts; a crit makes it bigger */
const swingHits = new Map();
/* a critical swing lands: a short freeze and a small shake as its blade comes down (crits only, Dec 13) */
/* the one rule for every critical hit (Dec 19: "not all the crits follow the rules"): the star and the hit-stop on the enemy
   ('crit' below), a bigger picture, and this: a short freeze and a shake. At most every CRIT_GAP real seconds, so many
   critical hits at once are one beat, and the game does not stutter. */
const CRIT_GAP = 0.25, TICK_GAP = 0.6;
let critAt = -1;
const critLands = (gap = CRIT_GAP) => { if (calm()) return; const now = performance.now() / 1000; if (now >= critAt && now - critAt < gap) return; critAt = now; if (!hooks.coop) v.hitStop = Math.max(v.hitStop || 0, HIT_STOP * 0.7 / Math.sqrt(Math.max(1, v.speed))); juice.shake(0.12, v.speed); };
onSwordCrit(() => critLands());   /* the Commander's critical throw too, as it reaches its first enemy (Dec 15: "the same rules as a swing") */
onPillarLands(() => { const s = Math.max(1, v.speed); juice.shake(0.45, s, 0.1 / s); juice.shake(0.2, s, 0.22 / s); });   /* the Sentinel's pillar breaks through (0.1 s after its cracks) */
onSpearLands(crit => { juice.shake(crit ? 0.6 : 0.45, v.speed); if (!calm() && !hooks.coop) v.hitStop = HIT_STOP * (crit ? 1.3 : 0.8) / Math.sqrt(Math.max(1, v.speed)); });   /* the Crusader's great spear lands */
/* the heroes who attack with a blade (Dec 13: "All swing attacks in the game should work, behave and feel the same"): each swing
   is a band over what it hits, a cut on each enemy hit, a crit bigger with a freeze and a shake, in the hero's own colour
   (the Warrior steel) */
const SWINGERS = new Set(['warrior', 'berserker', 'sentinel', 'rogue', 'assassin', 'paladin', 'heretic', 'inquisitor']);
/* a hero that hits twice in quick succession (Berserker, Rogue: doubleswing): each quick swing comes from the other side
   (Dec 13: "the second attack should be from the other side") */
const lastSwing = new WeakMap();
const sideOf = t => {
  if (t.def.kind !== 'doubleswing' || !world) return false;
  const last = lastSwing.get(t), quick = last && world.tick - last.tick <= (DOUBLE_SWING_GAP + 0.05) * 60, rev = quick ? !last.rev : false;
  lastSwing.set(t, { tick: world.tick, rev });
  return rev;
};
const isSwinger = t => !!(t && t.def && !t.echoOf && SWINGERS.has(t.def.form || t.def.id));
const swordOf = t => (isSwinger(t) ? (t.def.form || t.def.id) === 'warrior' ? 'own' : 'tint' : null);
v.fx = { beam: (...a) => addBeam(v.vfx, ...a), slash: (...a) => { const hits = swingHits.get(a[7]) || null; swingHits.delete(a[7]); const crit = !!(hits && hits.some(q => q[2]));
  const sw = swordOf(a[7]); addSlash(v.vfx, a[0], a[1], a[2], a[3], a[4], a[5], sw ? a[7].def.color : a[6], 0, sw, hits, sw ? a[7].def.color : null, sw ? downward(a[2], a[3]) !== sideOf(a[7]) : false, sw ? a[7].def.form || a[7].def.id : null);   /* top to bottom; a quick second swing back up */ if (crit) critLands(); if (a[7] && !a[7].echoOf && !posing(v.swings.get(a[7].id))) v.swings.set(a[7].id, { ang: a[2], start: -1, lead: swingLead(a[7]) }); },
  shot: (t, ang) => { if (!t.echoOf && !posing(v.swings.get(t.id))) v.swings.set(t.id, { ang, start: -1 }); },
  /* The Lightning Mage's storm: a bolt from the sky onto the enemy (a plain beam while the art is not loaded). */
  strike: (x, y, crit = false) => { if (pfx.playOn('strike', x, y, 0, null, { crit })) return; /* pixelfx (fx/lightning.js); the sheet if it can't play */ if (sprite('fx_strike')) addAnim(v.vfx, 'fx_strike', x, y - 34, 72, 0.28, 3); else addBeam(v.vfx, x + 6, y - 70, x, y, 0.12, '#ffe45c', 3); } };

/* Player setting: keep the game running while the relic choice is open (off by default, remembered on this browser). */
const playOnPickSaved = () => getPrefs().playOnPick;   /* js/core/prefs.js (also on the Settings screen) */
function setPlayOnPick(on) {
  setPref('playOnPick', !!on);
  act({ type: 'playOnPick', on: !!on });
}

const newSeed = () => (globalThis.crypto && crypto.getRandomValues) ? crypto.getRandomValues(new Uint32Array(1))[0] : Math.floor(Math.random() * 4294967296);

/* Every run starts fresh: Auto-start off, not paused, camera fitted to the free part of the screen. */
/* A new run, or (resumeLog) the run that was going on before the page was refreshed, played back to where it was. */
function newRun(resumeLog = null) {
  const c = hooks.coop;
  const seed = c ? c.config.seed : resumeLog ? resumeLog.seed : newSeed();
  world = c ? createWorld(worldOptions(c.config)) : resumeLog ? resume(resumeLog)
    : createWorld({ seed, stage: stageN, talents: hooks.talents || [], lineup: hooks.lineup, items: hooks.items || {}, paths: hooks.paths || {}, shop: !!hooks.shop, matchEffects: !!hooks.matchEffects });
  const me = c ? c.me : 0, current = world;
  w = playerView(world, me);
  net = !c ? null : c.isHost ? createHost({ world, transport: c.transport, me })
    : createGuest({ world, transport: c.transport, me, onDesync: () => netBanner('Out of step with the host: what you see may differ a little.') });
  coopInfo = c ? { names: c.config.players.map(p => p.name), me, host: !!c.isHost, direct: c.transport.direct || null } : null; netDead = false; netBanner('');
  /* the end: a moment on the board first (a win's columns of light, a loss greys the board), then the result */
  w.ev.on('end', ({ won }) => {
    if (w.fx && !calm()) {   /* the result screen waits for it (CSS: #over.late) */
      if (won) { juice.onWin(w.heroes); [[0.3, 0.35], [0.7, 0.3], [0.5, 0.2]].forEach(([fx, fy], i) => setTimeout(() => pfx.playMenuAt('victory', fx, fy), i * 350)); } else { const c = $('c'); if (c && c.classList) c.classList.add('fallen'); }
      const o = $('over'); if (o && o.classList) o.classList.add('late');
    }
    finish(current, won);
  });
  w.ev.on('crit', ({ hero, enemy }) => {   /* a hit-stop, then a star cracks open along the blow (js/game/fx/crit.js) */
    if (!w.fx || calm()) return;
    const l = hero ? Math.hypot(enemy.x - hero.x, enemy.y - hero.y) : 0, dir = l > 1 ? [(enemy.x - hero.x) / l, (enemy.y - hero.y) / l] : null;
    if (pfx.playOn('crit', enemy.x, enemy.y, bodyOf(enemy).lift, enemy, { color: '#ffc94a', dir })) juice.hold(enemy, CRIT_HOLD / Math.max(1, Math.sqrt(v.speed)));   /* at most every 0.3 s on one enemy */
  });   /* a burst of hot streaks on critical hits */
  const condemned = new WeakSet();   /* about to be executed by Purge (below) */
  const dies = (enemy, b, sp) => { const drawn = !!(sp && pfx.playOn('spirit', enemy.x, enemy.y, 0, null, sp));
    if (!drawn) pfx.playOn('physHit', enemy.x, enemy.y, b.lift, null, { big: true });   /* pixelfx (fx/weapons.js) */
    juice.onKill(enemy, b.lift, b.h, b.face, v.speed, drawn); if (!enemy.def.minion && !enemy.def.summoned) juice.onCoin(enemy, b.lift); }   /* minions pay nothing; a summoned boss has its prize */
  w.ev.on('kill', ({ enemy }) => {
    if (!w.fx || enemy.escaped || calm()) return;
    const b = bodyOf(enemy), sp = juice.spiritOf(enemy, b.face);
    /* Purge's execution (fx/oath.js SENTENCE): chains bind it, the flail falls; only then its spirit leaves and its gold drops */
    if (condemned.has(enemy) && pfx.playOn('sentence', enemy.x, enemy.y, 0, null, { h: Math.round(b.h / PX), seed: (enemy.id || 1) % 31 + 1, ...(sp ? { body: sp.body, foot: sp.foot, K: sp.K, flip: sp.flip } : {}) })) {
      juice.shake(0.35, v.speed, FALL / Math.max(1, v.speed));
      setTimeout(() => dies(enemy, b, sp), FALL * 1000 / Math.max(1, v.speed));
    } else dies(enemy, b, sp);
  });
  w.ev.on('condemn', ({ hero, enemy }) => { if (hero.def.ultimate === 'purge') condemned.add(enemy); });
  w.ev.on('explode', ({ zone }) => {   /* Doom's living bomb (fx/umbra.js): out to its reach, and darkness bursting on whoever it catches */
    if (zone.type !== 'doom' || !w.fx) return;
    const k = pfx.drawScale('doomBlast');
    pfx.playOn('doomBlast', zone.x, zone.y, 0, null, { R: zone.r / k, up: bodyOf(zone.enemy).lift / k });
    juice.shake(0.45, v.speed, 0.06);
    if (!calm()) for (const e of w.enemies) if (!e.dead && e !== zone.enemy && (e.x - zone.x) ** 2 + (e.y - zone.y) ** 2 <= zone.r * zone.r) pfx.playOn('darkHit', e.x, e.y, bodyOf(e).lift, null, { big: true, dir: [e.x - zone.x, e.y - zone.y] });
  });
  w.ev.on('explode', ({ zone, crit }) => { if (zone.type === 'doom' || zone.type === 'totem') return; if (zone.type === 'meteor' && !zone.small && w.fx && heavyLands(zone, 'fire', !!crit)) return; if (w.fx && !zone.type && zone.r && !calm()) pfx.playOn('fireRing', zone.x, zone.y, 0, null, { R: zone.r / pfx.drawScale('fireRing'), crit: !!crit });   /* the Fire Mage's, out to its reach */ if (w.fx) { if (!pfx.playOn(zone.type === 'meteor' && !zone.small ? 'meteorBlast' : zone.type === 'oil' ? 'oilBlast' : 'explosion', zone.x, zone.y, 0, null, { r: (zone.r ? Math.min(72, zone.r * 1.2) : 40) * (crit ? 1.5 : 1), crit: !!crit })) addAnim(v.vfx, 'fx_explosion', zone.x, zone.y, 96, 0.45, 5); if (!calm()) juice.onExplode(zone.x, zone.y, v.speed); } });
  /* game feel (juice.js): enemies flash when a hit lands (not from damage over time); ultimates spread wings of light and shake */
  /* blocked: armour or the resistance would stop half or more of a hit of this type from this hero (a grey clink instead) */
  w.ev.on('damage', ({ hero, enemy, kind, type, crit }) => {
    if (!w.fx || kind === 'ailment' || calm()) return;
    if (crit && !(isSwinger(hero) && (kind === 'basic' || kind === 'ultimate'))) critLands(kind === 'basic' || kind === 'ultimate' ? CRIT_GAP : TICK_GAP);   /* a swing's: as its blade comes down (v.fx.slash) */
    if (kind === 'other' && hero && hero.def.ultimate === 'souldrain') return;   /* Soul drain hits every step: it would keep them solid white (its streams show it, fx/umbra.js) */
    const blocked = mitigate(enemy, type, 1, true, hero && hero.s) <= 1 - BLOCKED.share, from = hero ? [hero.x, hero.y] : null;
    const react = () => juice.onHit(enemy, type, () => bodyOf(enemy), v.speed, blocked, from,
      (kind, color, n, dir) => { const lift = bodyOf(enemy).lift; return pfx.playOn('hit', enemy.x, enemy.y, lift, null, { kind, color, n, dir, floor: Math.round(lift / PX) }); });
    react();
  });   /* the spray: js/game/fx/hit.js */
  w.ev.on('legendary', ({ player, id }) => {   /* its icon, twice as big, on a column of light (only a legendary has one) over each hero */
    if (!w.fx || calm() || player !== (coopInfo ? coopInfo.me : 0)) return;
    const hs = w.heroes.filter(h => (h.owner || 0) === player && !h.echoOf && h.def.form === id), l = LEGENDARIES[id], icon = l ? pfx.imageCells(sprite(ultRelicIcon(l))) : null;   /* only over the form it is for */
    legendaryPop(hs, icon);
  });
  w.ev.on('gamble', ({ player, result }) => { if (!calm() && player === (coopInfo ? coopInfo.me : 0)) { gambleFx = result.id; } });   /* shown out of the result box once it is up (render) */
  w.ev.on('lifeRefund', () => { if (w.fx && !calm()) { bump('lives', 'saved'); banner('Second Chance', 'start'); } });
  w.ev.on('tile', ({ tile: t, up }) => {   /* laid down: a ring and dust; upgraded: the tile's square lights up, flat on the ground */
    if (!fxOn()) return;
    const x = (t.cx + 0.5) * T, y = (t.cy + 0.5) * T, color = (TILE_EFFECTS[t.effect] || { color: '#ffd84a' }).color;
    if (!up || !pfx.playOn('tile', x, y, 0, null, { color, level: t.level, half: T / 2 / pfx.drawScale('tile') })) juice.onTile(x, y, color, t.level, up, v.speed);
  });
  w.ev.on('effect', ({ id }) => {   /* a boon or the map's effect chosen (the vote closed): a banner, glints on every hero, its chip flashes */
    const m = MAP_EFFECTS[id], e = MATCH_EFFECTS[id]; if (!fxOn() || !(m || e)) return;
    const c = m ? m.color : SOURCES.boon.color;
    juice.onRelic(w.heroes, c, v.speed);
    banner((m ? 'Map: ' : 'Boon: ') + (m || e).name, 'boon');
    $('waveBanner').style.setProperty?.('--bnc', c);
    setTimeout(() => { const bar = $('fxBar'); const chip = bar && bar.children && [...bar.children].find(x => x.firstChild && x.firstChild.textContent === (m || e).name); if (chip) { uiPulse(chip, 'made'); uiBurst(chip, c, { n: 10, a: 2 }); } }, 60);
  });
  w.ev.on('prize', ({ enemy, gold }) => { if (w.fx && !calm() && gold > 0) { pfx.playOn('prize', enemy.x, enemy.y); juice.onPrize(enemy, bodyOf(enemy).lift, v.speed); banner('Boss prize +' + gold + ' gold', 'start'); } });
  w.ev.on('levelUp', ({ hero }) => { if (w.fx && !calm() && !hero.echoOf && !pfx.playOn('levelUp', hero.x, hero.y + HERO_FEET)) juice.onLevelUp(hero, v.speed); });   /* gold arrows and LEVEL UP (pixelfx.js)
  /* Pixel effects (pixelfx.js) on ailments: burning, a zap, ice closing in, an acid splash; and a snowflake burst on cold hits */
  w.ev.on('ailment', ({ enemy, id }) => { if (w.fx && pfx.USES[id] && !enemy.dead) pfx.playOn(id, enemy.x, enemy.y, 0, enemy, { h: Math.round(bodyOf(enemy).h / PX) }); });
  w.ev.on('damage', ({ enemy, type, kind }) => { if (w.fx && type === 'cold' && kind !== 'ailment' && !enemy.dead) pfx.playOn('chill', enemy.x, enemy.y, 0, enemy, { h: Math.round(bodyOf(enemy).h / PX) }); });
  w.ev.on('evolve', ({ hero }) => {   /* the hero lights up, a burst in the form's colour and its name (pixelfx.js) */
    if (calm() || hero.echoOf) return;
    const color = hero.def.color || '#ffd84a';
    const wait = EVOLVE_BURST / Math.max(1, v.speed);   /* the burst comes after its gathering light: the flash and shake with it */
    if (pfx.playOn('evolve', hero.x, hero.y + HERO_FEET, 0, null, { color, name: hero.def.name })) { juice.flashHero(hero, 0.45, wait); juice.shake(0.35, v.speed, wait); }
    else juice.onEvolve(hero, color, v.speed);
  });
  w.ev.on('escape', () => { if (w.fx && !calm()) { juice.onEscape(); bump('lives', 'hurt'); for (const [x, y] of gateTorches) pfx.playOn('gateFlare', x, y); } });   /* the gate's torches flare */
  w.ev.on('waveClear', ({ wave }) => { if (w.fx) banner('Wave ' + wave + ' cleared'); });
  w.ev.on('waveStart', ({ wave }) => {
    v.killGold = 0;   /* the HUD's "Kills +N": this wave's */
    if (!w.fx) return;
    const curses = w.curse && w.curse.wave === wave ? w.curse.n : 0;   /* the gamble cursed it: tougher, pays double */
    if (wave === w.maxWave) banner('Final wave', 'final');
    else if (curses) banner('Cursed wave' + (curses > 1 ? ' x' + curses : ''), 'cursed');
    else banner('Wave ' + wave, 'start');
  });
  /* single moments (juice.js): a finishing blow, a summoner calling, kit moments */
  const fxOn = () => w.fx && !calm();
  w.ev.on('execute', ({ enemy }) => { if (fxOn() && !condemned.has(enemy)) { const b = bodyOf(enemy); juice.onExecute(enemy, b.lift, b.h, v.speed); } });
  w.ev.on('summon', ({ enemy }) => { if (fxOn()) juice.onSummon(enemy, enemy.brood, v.speed); });
  /* the Crusader's great spear shoves an enemy back (kits/paladin.js shove): it slides there over scorched ground, and if
     that is a wall it slams into it: the wall cracks, a shake and, once a throw, a freeze */
  let slammed = -1;
  w.ev.on('shoved', ({ enemy, x, y, wall }) => {
    if (!fxOn()) return;
    const dx = enemy.x - x, dy = enemy.y - y, L = Math.hypot(dx, dy), dur = Math.max(0.05, L / SHOVE_SPEED) * (wall ? 1 : 1.5), i = Math.max(0, Math.min(w.path.length - 2, Math.floor(enemy.d / T)));
    const dir = L > 1 ? [dx / L, dy / L] : [w.path[i][0] - w.path[i + 1][0], w.path[i][1] - w.path[i + 1][1]];   /* back along the path */
    if (L > 1) { const k = pfx.drawScale('skid'); juice.slide(enemy, x, y, enemy.d, dur, wall); if (L > 8) pfx.playOn('skid', x, y, 0, null, { to: [dx / k, dy / k], dur, seed: (enemy.id || 1) % 31 + 1 }); }
    if (!wall) return;
    juice.onSlam(enemy, bodyOf(enemy).lift, v.speed, { dir, wait: L > 1 ? dur : 0, hard: Math.max(0, 1 - L / SPEAR.push) });
    if (slammed !== world.tick) { slammed = world.tick; setTimeout(() => { if (!hooks.coop) v.hitStop = Math.max(v.hitStop || 0, HIT_STOP * 1.2 / Math.sqrt(Math.max(1, v.speed))); }, dur * 1000 / Math.max(1, v.speed)); }
  });
  w.ev.on('sanctuary', ({ enemy }) => { if (fxOn()) { const s = w.path[0]; juice.onSanctuary(enemy.x, enemy.y, (s[0] + 0.5) * T, (s[1] + 0.5) * T, v.speed); } });
  w.ev.on('heresy', ({ hero, paid }) => {   /* Dec 20: black fire runs out from him over the whole map and takes hold of each hero as it passes */
    if (!fxOn()) return;
    /* Dec 21: she lifts her flail and a stream of red shadow runs from it to every hero, nearest first; each takes hold as it lands (fx/druids-ult.js LINK) */
    const others = w.heroes.filter(h => h !== hero).sort((a, b) => Math.hypot(a.x - hero.x, a.y - hero.y) - Math.hypot(b.x - hero.x, b.y - hero.y));
    const at = streamTo(hero, 'heresy', others.map(h => [h.x, h.y + HERO_FEET - 30]), 'blood');
    juice.onHeresy(w.heroes, paid, v.speed, h => (h === hero ? 0 : at[others.indexOf(h)] || 0));
  });
  shamanCues(w, { v, bodyOf, shotFrom, markOn, critLands });   /* the Shaman and his forms (shaman-fx.js) */
  w.ev.on('damage', ({ hero, enemy, kind, crit }) => { if (kind !== 'ailment' && isSwinger(hero) && !(kind === 'other' && hero.def.ultimate === 'consecration')) {   /* not his holy ground's ticks */ const l = swingHits.get(hero) || []; if (l.length < 16) l.push([enemy.x - hero.x, enemy.y - hero.y, !!crit, enemy]); swingHits.set(hero, l); } });   /* the sweep's sparks (above) */
  w.ev.on('groundSlam', ({ hero, r }) => {
    const hits = swingHits.get(hero); swingHits.delete(hero);   /* its hits are the slam's, not his next swing's */
    const crit = !!(hits && hits.some(q => q[2]));   /* one roll for the whole slam (combat.js critMult): a crit slam (Dec 13) */
    const face = heroFace(v, hero) || -1, sw = v.swings.get(hero.id); if (sw && hero.def.id === 'warrior') sw.pose = 'slam';   /* his overhead cut (render.js POSES) */
    if (fxOn()) juice.onSlamGather(hero, r, crit, face);
    if (fxOn()) setTimeout(() => {
    const k = pfx.drawScale('slamBack'), hit = w.enemies.filter(e => !e.dead && (e.x - hero.x) ** 2 + (e.y - hero.y) ** 2 <= r * r);   /* a crack to each enemy in reach, and the floor bursts open under it */
    const foes = () => hit.map(e => ({ id: e, x: (e.x - hero.x) / k, y: (e.y - hero.y) / k, h: bodyOf(e).h / k }));
    if (juice.onGroundSlam(hero, r, v.speed, foes, crit, face) && !hooks.coop) v.hitStop = HIT_STOP * (crit ? 1.3 : 0.6) / Math.sqrt(Math.max(1, v.speed));   /* a short freeze as it lands, longer on a crit */
  }, SLAM_LANDS * 1000 / (v.speed || 1)); });   /* Empower: the Warrior's slam, when his blade comes down */
  w.ev.on('orbBurst', ({ x, y, r, crit }) => { if (w.fx) { if (calm()) addAnim(v.vfx, 'fx_explosion', x, y, r * 2, 0.45, 5); else if (pfx.playOn('fusionBlast', x, y, 0, null, { R: r / pfx.drawScale('fusionBlast'), crit: !!crit })) { juice.shake(0.22, v.speed); if (crit) critLands(); for (const e of w.enemies) if (!e.dead && Math.hypot(e.x - x, e.y - y) < r + e.def.radius) markOn('tripleMark', e, !!crit, 0.2); } else juice.onOrb(x, y, r, v.speed); } });   /* the Mage's bomb: the three burst out to its reach (fx/fusion.js); a critical one freezes and shakes */   /* Empower: the Mage's orb, a pixel burst (pixelfx.js; rings and an explosion before it) */
  w.ev.on('wolfBite', ({ hero, enemies, ang, crit, big }) => {   /* the Animalic's wolf: a cut on each, like a swing's */
    if (!w.fx || calm()) return;
    for (const e of enemies) {   /* Dec 19: the fangs snap shut on it, and its wounds run (fx/druids.js, fx/rogues.js SCAR) */
      const b = bodyOf(e), k = pfx.drawScale('scar'), len = Math.max(16, b.h * (big ? 0.5 : 0.36) / k), side = Math.cos(ang) < 0 ? -1 : 1;
      pfx.playOn('jaws', e.x, e.y, b.lift, null, { dir: [side, 0], crit, big });
      for (const s of [-1, 1]) pfx.playOn('scar', e.x + s * 4, e.y, b.lift, null, { a: side * 1.15, len: len * (s < 0 ? 1 : 0.75), crit, tint: 'amber', bleed: Math.round(b.lift / k), seed: 3 + s });
    }
  });
  w.ev.on('trap', ({ zone, crit }) => {
    const blast = () => { if (fxOn() && !pfx.playOn('poisonBlast', zone.x, zone.y, 0, null, { R: zone.r / pfx.drawScale('poisonBlast'), big: !!crit })) juice.onTrap(zone.x, zone.y, v.speed); };
    const wait = (hideUntil.get(zone) || 0) - performance.now() / 1000; if (wait > 0) setTimeout(blast, wait * 1000); else blast();   /* Dec 21: laid under an enemy it goes off at once; it shows when its arrow lands */
  });   /* the Poacher's boiling pool bursts out to its reach (fx/venom.js) */
  /* summoned bosses' abilities, relics and the wave's pay */
  const mine = () => (coopInfo ? coopInfo.me : 0);
  w.ev.on('split', ({ enemy, twin }) => { if (fxOn()) { const b = bodyOf(enemy); juice.onSplit(enemy, twin, b.lift, v.speed, b.h); } });
  w.ev.on('ward', ({ enemy, type }) => { if (fxOn()) { const b = bodyOf(enemy); juice.onWard(enemy, type, b.lift, v.speed, b.h); } });
  w.ev.on('steal', ({ enemy, gold }) => { if (fxOn() && gold[mine()] > 0) { juice.onSteal(enemy, bodyOf(enemy).lift, v.speed); goldPop(-gold[mine()]); } });
  w.ev.on('blink', ({ enemy, x, y }) => { if (fxOn()) juice.onBlink(enemy, x, y, v.speed, bodyOf(enemy).h); });
  w.ev.on('relic', ({ player, relic, ri }) => {   /* the relic's own icon pops up over each hero, in its rarity's colour (pixelfx.js) */
    if (!fxOn() || player !== mine()) return;
    const hs = w.heroes.filter(h => (h.owner || 0) === player && !h.echoOf && (!relic || relicHelps(relic, h.def))), color = relic && relic.match ? LEGENDARY_RELIC.color : (RARITIES[ri] || RARITIES[0]).color;   /* only over the heroes it helps */
    const icon = relic ? pfx.imageCells(sprite(relic.icon || relicIcon(relic.name))) : null;
    if (relic && relic.match) { legendaryPop(hs, icon); return; }   /* a Legendary relic: its own moment */
    if (!hs.length || !hs.every(h => pfx.playOn('relic', h.x, h.y + HERO_FEET, 0, null, { color, icon, ...RELIC_OVER }))) juice.onRelic(hs, color, v.speed);
  });
  w.ev.on('killGold', ({ player, gold }) => { if (player === mine()) v.killGold = (v.killGold || 0) + gold; });
  w.ev.on('wavePay', ({ player, gold }) => { if (w.fx && player === mine() && gold > 0) goldPop(gold); });
  w.ev.on('ultimate', ({ hero }) => { if (w.fx && !calm() && !hero.echoOf) { const col = castColor(hero.def); juice.onUltimate(hero, col, v.speed, !!pfx.playOn('ultimate', hero.x, hero.y + HERO_FEET, 0, null, { color: col, face: heroFace(v, hero), open: wingsReady(hero.id) })); juice.flashHero(hero, 0.2, juice.ULT_WIND * 0.6 / Math.max(1, v.speed)); } });   /* its wings (fx/ult-wings.js) and a flash on the hero */
  w.ev.on('ultimate', ({ hero }) => { if (w.fx && !calm() && !hero.echoOf) { const col = castColor(hero.def), look = lookOf(hero.def.ultimate); pfx.playOn('ultCastBack', hero.x, hero.y + HERO_FEET, 0, null, { color: col, part: 'back', look }); pfx.playOn('ultCast', hero.x, hero.y + HERO_FEET, 0, null, { color: col, part: 'front', look }); spotOn(hero.x, hero.y + HERO_FEET, v.speed); ultCue(hero); } });   /* the ultimate's own moment (fx/ult-cast.js), then its picture */
  w.ev.on('moonbeam', ({ hero, enemy, crit }) => { if (w.fx && !calm()) pfx.playOn('moonMark', enemy.x, enemy.y, bodyOf(enemy).lift, null, { crit });   /* Dec 19: a crescent left shining on it */
    if (w.fx && !pfx.playOn('moonBeam', enemy.x, enemy.y, 0, null, { crit })) w.fx.beam(hero.x, hero.y - 6, enemy.x, enemy.y, 0.14, crit ? '#ffffff' : 'rgba(200,220,255,.75)', crit ? 3 : 2); });
  /* the Priest and her forms (Dec 19, fx/holy.js): the nova's hits, the aura wrapping what it burns, Gospel's notes to the
     heroes she gives energy to, Conversion */
  w.ev.on('damage', ({ hero, enemy, kind, crit }) => {
    if (!w.fx || !hero || kind === 'ailment' || calm() || enemy.dead) return;
    const u = hero.def.ultimate;
    if (u === 'nova' && kind === 'other') pfx.playOn('holyFlash', enemy.x, enemy.y, bodyOf(enemy).lift, null, { big: true, crit: !!crit, dir: [enemy.x - hero.x, enemy.y - hero.y] });
    else if (u === 'infernal') markOn('infernoWrap', enemy, !!crit, 1.5, { small: true, hell: true }, bodyOf(enemy).lift * 0.4);   /* Dec 20: his fire stays on them */
    else if (u === 'crescendo') pfx.playOn('auraWrap', enemy.x, enemy.y, 0, enemy, { h: Math.round(bodyOf(enemy).h / PX), crit: !!crit });
  });
  /* the Warlock and his forms (Dec 19, fx/umbra.js): a critical tick of Soul drain, the Occult's pulse closing round those it
     Hexes, the living bomb going off, the circle the demon climbs out of, its claws */
  w.ev.on('damage', ({ hero, enemy, kind, crit }) => {
    if (!w.fx || !hero || calm()) return;
    const u = hero.def.ultimate, d = hero.demon;
    if (u === 'souldrain' && kind === 'other' && crit) pfx.playOn('darkHit', enemy.x, enemy.y, bodyOf(enemy).lift, null, { crit: true, dir: [hero.x - enemy.x, hero.y - enemy.y] });
    else if (u === 'demongate' && kind === 'minion' && d && d.cleave === 0.2) pfx.playOn('impHit', enemy.x, enemy.y, bodyOf(enemy).lift, null, { big: true, crit: !!crit, dir: [enemy.x - d.x, enemy.y - d.y] });
  });
  /* the Paladin's holy ground (Dec 19, fx/oath.js): fire runs up each enemy it hits, a critical one far bigger */
  w.ev.on('damage', ({ hero, enemy, kind, crit, type }) => { if (w.fx && hero && kind === 'other' && type === 'holy' && hero.def.ultimate === 'consecration' && !calm() && !enemy.dead && !hidden(hero)) { pfx.playOn('holyBurn', enemy.x, enemy.y, 0, enemy, { h: Math.round(bodyOf(enemy).h / PX), crit: !!crit, seed: (world.tick + (enemy.id || 1)) % 97 + 1 }); if (crit) critLands(); } });
  w.ev.on('auraTouch', ({ hero, r2 }) => { if (w.fx && !calm() && !hero.echoOf) for (const e of w.enemies) if (!e.dead && (e.x - hero.x) ** 2 + (e.y - hero.y) ** 2 <= r2) pfx.playOn('darkWrap', e.x, e.y, 0, e, { h: Math.round(bodyOf(e).h / PX) }); });
  w.ev.on('psalm', ({ hero, to }) => { if (!w.fx || calm() || hero.echoOf) return; const k = pfx.drawScale('hymnGift'); for (const o of to.slice(0, 6)) pfx.playOn('hymnGift', o.x, o.y + HERO_FEET, 0, null, { from: [(hero.x - o.x) / k, (hero.y - o.y) / k], h: Math.round(56 / k), seed: (o.id || 1) % 31 + 1 }); });
  w.ev.on('convert', ({ hero, enemy }) => {   /* Dec 21: her book blazes and a gold stream runs to the one she converts; the light wraps it as it lands */
    if (!w.fx || calm()) return;
    const x = enemy.x, y = enemy.y, h = Math.round(bodyOf(enemy).h / PX), [at] = streamTo(hero, 'conversion', [[x, y - 20]], 'gold');
    setTimeout(() => pfx.playOn('convert', x, y, 0, null, { h }), at * 1000 / Math.max(0.05, v.speed || 1));
  });
  w.ev.on('thornHit', ({ enemy, big, crit }) => { if (w.fx && !calm()) { pfx.playOn(big ? 'thornStabBig' : 'thornStab', enemy.x, enemy.y, 0, enemy, { big: !!big, crit: !!crit }); vinesOn(enemy, !!crit, true); } });
  w.ev.on('spikesUp', ({ zone, crit }) => { zone.spikeCrit = crit; });   /* for the picture: bigger thorns (render.js ZONE_ART.thorns) */   /* the Naturist's thorns (fx/bramble.js) */
  w.ev.on('rootsUp', ({ enemy, crit }) => { if (w.fx && !calm()) setTimeout(() => pfx.playOn('rootSnare', enemy.x, enemy.y, 0, enemy, { crit: !!crit }), ROOTS_AT * 1000 / Math.max(0.05, v.speed || 1)); });   /* the Druid's Grasping roots (fx/roots.js); Dec 21: once his roots have raced to it (ultCue) */   /* the Druid's Grasping roots (fx/roots.js) */
  w.ev.on('shade', ({ hero, x, y }) => { if (w.fx) addShade(hero, x, y); if (!hero.echoOf) SHADES.push({ hero, x, y, at: performance.now() }); });   /* SHADES: the Shadow clones' spots, for their return (ultCue) */   /* the Assassin's Shadow clones (render.js) */
  w.ev.on('burst', ({ x, y, r, look, enemy, crit }) => { if (w.fx && look === 'toxic') pfx.playOn('toxicBurst', x, y, 0, null, { r: r * 2, h: enemy ? Math.round(bodyOf(enemy).lift * 2) + 10 : 30, ring: r / pfx.drawScale('toxicBurst'), big: !!crit }); });   /* the Poacher's arrows */
  /* the map's life (pixelfx.js): the zone's weather. The portal where the enemies come in and the torches where they head are
     off for now (Dec 12: "they dont fit the style"); PIXEL-ART-TODO.md keeps the painted options to come back to. */
  pfx.clearBoard();
  if (GATE_ART && w.path && w.path.length) {
    const a = w.path[0], b = w.path[w.path.length - 1];
    pfx.keepOn('portal', (a[0] + 0.5) * T, (a[1] + 0.5) * T);
    gateTorches.length = 0;
    for (const s of [-0.42, 0.42]) { pfx.keepOn('torch', (b[0] + 0.5 + s) * T, (b[1] + 0.5) * T); gateTorches.push([(b[0] + 0.5 + s) * T, (b[1] + 0.5) * T]); }
  }
  pfx.setWeather(stageDef(stageN).zone, w.mapEffect);
  w.ev.on('effect', () => pfx.setWeather(stageDef(stageN).zone, w.mapEffect));
  w.ev.on('moonfall', ({ zone, crit }) => { if (w.fx && !heavyLands(zone, 'moon', !!crit) && !pfx.playOn('moonburst', zone.x, zone.y, 0, null, { r: zone.r * 2, box: groundBox(zone.r * 2, 70) })) addAnim(v.vfx, 'fx_moonburst', zone.x, zone.y, zone.r * 2.3, 0.45, 5); });   /* pixelfx (fx/impact.js); the sheet if it can't play */
  { const c = $('c'), o = $('over'); if (c && c.classList) c.classList.remove('fallen'); if (o && o.classList) o.classList.remove('late'); }
  pend.length = 0; v.selected = v.moving = v.evo = null; ui.hideEvoPick(); resetShop(); pickTile(null); resetVote(); resetBossBar(); v.bossHold = 0; if (v.speed > topSpeed()) v.speed = 1; v.vfx.beams.length = 0; v.vfx.slashes.length = 0; swingHits.clear(); v.vfx.anims.length = 0; juice.clear(); v.swings.clear(); v.needFit = true;
  if (!c && !resumeLog && playOnPickSaved()) apply(world, { type: 'playOnPick', on: true });
  if (!c && !resumeLog && getPrefs().auto) apply(world, { type: 'auto', on: true });   /* Settings: Auto-start on */
  if (!c) v.speed = Math.min(topSpeed(), getPrefs().speed);   /* Settings: the speed to start at */   /* logged, so the replay plays the same way */
  v.sel = -1;   /* no hero picked until the player picks one (its card, a key, or a hero on the map) */
  ui.setLineup(w);
  ui.setCoop(coopInfo);
  $('newRun').hidden = !!c;                 /* a co-op match is started from its lobby */
  $('quitQ').textContent = world.stage.endless ? 'End and save this run?' : c ? 'Leave this match?' : 'Quit this match?';
  setPaused(!!resumeLog);   /* a resumed run waits, paused, until the player is ready */
  v.pickObj = undefined; ui.hidePick(); ui.hideOver(); ui.renderMeter(w); ui.renderInspector(w, v);
  syncPick();
  if (c && c.transport.onLeave) c.transport.onLeave(peerLeft);
  if (!resumeLog && hooks.onRunStart) hooks.onRunStart({ seed, stage: stageN });
}
/* Co-op: someone's game closed. The host plays a guest's leaving into the match (their heroes stay); if the host goes, the
   match cannot go on, and each guest saves what it reached. */
const LEAVE_GRACE_MS = 5000;     /* a dropped connection that comes back within this is not a leave */
function peerLeft(uid) {
  const c = hooks.coop, mine = world;
  setTimeout(() => { if (world === mine && !(c.transport.members && c.transport.members()[uid])) peerGone(uid); }, LEAVE_GRACE_MS);
}
function peerGone(uid) {
  const c = hooks.coop; if (!c || !net || world.phase === 'over' || netDead) return;
  const i = c.config.players.findIndex(p => p.uid === uid);
  if (i < 0 || i === c.me) return;
  if (net.isHost) { net.guestLeft(i); return; }
  if (i === c.host) {
    netDead = true; v.moving = null;
    ui.hidePick(); closeEvolve();
    ui.showOver('The host left', 'The match ended at wave ' + world.wave + (world.stage.endless ? '' : ' of ' + world.maxWave) + '.', 'Saving your run…', false);
    ui.renderSummary(w);
    const mine = world;
    Promise.resolve(hooks.onRunEnd({ waves: Math.max(1, world.wave), kills: world.kills, bosses: world.bossKills, summoned: world.summonKills, stage: stageN, won: false, log: exportLog(world) }))
      .catch(() => 'Could not save your run.').then(msg => { if (mine === world) ui.setOverMsg(msg || ''); });
  }
}
/* A counter jumps for a moment (CSS: #gold.bump, #lives.hurt), replayed on every call. */
function bump(id, cls) { const e = $(id); if (!e) return; e.classList.remove(cls); void e.offsetWidth; e.classList.add(cls); }
/* A short line in the middle of the board (a wave cleared), in the menu's outlined pixel letters; it rises and goes. */
let bannerT = 0;
function banner(text, kind = '') {
  const b = $('waveBanner'); if (!b) return;
  b.textContent = text; b.hidden = false; b.className = kind; void b.offsetWidth; b.classList.add('show');
  clearTimeout(bannerT); bannerT = setTimeout(() => { b.hidden = true; }, 1700);
}
/* "+N" (or "-N", in red) rising from the gold counter: the wave's pay, gold stolen. */
function goldPop(n) {
  const g = $('goldPop'); if (!g || !g.classList) return;
  g.textContent = (n > 0 ? '+' : '') + n; g.hidden = false; g.className = n > 0 ? '' : 'lose'; void g.offsetWidth; g.classList.add('show');
  bump('gold', n > 0 ? 'bump' : 'lose');
  clearTimeout(goldPopT); goldPopT = setTimeout(() => { g.hidden = true; }, 1200);
}
let goldPopT = 0;
function netBanner(text) { const b = $('netBanner'); if (b) { b.textContent = text; b.hidden = !text; } }

async function finish(done, won) {
  const world = done;   /* the world that ended (a new run may have started by the time the server answers) */
  v.moving = null; setPaused(false);
  ui.showOver(won ? 'Level cleared!' : world.stage.endless && world.lives > 0 ? 'Run ended' : 'The gate has fallen',
    won ? '' : world.lives > 0 && world.wave >= world.maxWave && !world.stage.endless ? 'The final boss got through.' : 'You reached wave ' + world.wave + (world.stage.endless ? '.' : ' of ' + world.maxWave + '.'), 'Saving your run…', won && stageN < STAGES.length && !hooks.coop);
  ui.renderSummary(w);
  { const t = $('overTitle'); uiPulse(t, won ? 'won' : 'lost'); if (won && !calm()) setTimeout(() => { if (!$('over').hidden) uiBurst(t, '#ffe08a', { n: 22, a: 3, sparks: 6, spread: 70 }); }, 1350); }   /* the title: springs in with glints, or sinks */
  let msg = '';
  const log = exportLog(world);
  /* Save replay (solo only): the match as a file, for the balance bot (tools/replay.mjs) */
  const rb = $('overReplay'); rb.hidden = !!hooks.coop; rb.onclick = () => replayFile(log, world);
  try { msg = await hooks.onRunEnd({ waves: world.wave, kills: world.kills, bosses: world.bossKills, summoned: world.summonKills, stage: stageN, won, log }); } catch (e) { msg = 'Could not save your run.'; }
  if (done === currentWorld()) ui.setOverMsg(msg || '');
}
const currentWorld = () => world;

/* Sends a command to the world and refreshes whatever it could have changed. */
function act(cmd) {
  if (netDead) return { ok: false, reason: 'over' };
  const r = net ? net.submit(cmd) : apply(world, cmd);
  if (r.sent) pend.push({ cmd, until: performance.now() + PENDING_MS });
  if (!r.ok) return r;
  syncPick();
  ui.renderInspector(w, v);
  return r;
}
/* Co-op guests: a command takes effect when it comes back from the host (about half a second). Until then it is shown as
   pending (a faded hero where it was placed or moved to, Ready already pressed, the relic button busy), so clicks feel
   instant; a command the host refused just fades away after PENDING_MS. */
const PENDING_MS = 3000;
const pend = [];
function landed(c) {
  if (c.type === 'place') return !!w.unitOf(heroIndex(c.hero));
  if (c.type === 'move') { const h = w.heroes.find(x => x.id === c.id); return !h || (h.cx === c.cx && h.cy === c.cy); }
  if (c.type === 'wave') return w.me.ready || w.phase !== 'build';
  if (c.type === 'buyRelic') return !!w.pick;
  return true;
}
function updatePending() {
  const now = performance.now();
  for (let i = pend.length; i--;) if (now > pend[i].until || landed(pend[i].cmd)) pend.splice(i, 1);
  v.pending = pend;
  v.pendWave = pend.some(p => p.cmd.type === 'wave');
  v.pendRelic = pend.some(p => p.cmd.type === 'buyRelic');
}
const pendingPlace = id => pend.some(p => p.cmd.type === 'place' && p.cmd.hero === id);

/* The relic picker follows the player's pick: opened, redrawn after a reroll or banish, closed. In co-op a command takes
   effect when it comes back from the host, so this also runs every frame. */
function syncPick() {
  const p = w.pick, uses = p ? p.uses : -1;
  if (p === v.pickObj && uses === v.pickUses) return;
  v.pickObj = p; v.pickUses = uses;
  if (p) ui.showPick(w); else ui.hidePick();
}

/* A window that covers the match (a choice, the shop, the keys, the end) takes the keyboard: the controls behind it are out of
   reach (inert) and its first button gets the focus. Tooltips close when one opens. */
const MODALS = ['keysBox', 'pick', 'evoPick', 'voteBox', 'over'];
let modalOpen = null;
function syncModal() {
  const open = MODALS.find(id => !$(id).hidden) || null;
  if (open === modalOpen) return;
  modalOpen = open; hideTip();
  const hud = document.querySelector && document.querySelector('#screen-play .hud-layer');
  if (hud) hud.inert = !!open;
  const first = open && $(open).querySelector && $(open).querySelector('button:not(:disabled), input');
  if (first && first.focus) first.focus({ preventScroll: true });
}
/* The Keys window (H, ? or the ? button). It does not pause the match. */
function toggleKeys(on = $('keysBox').hidden) { if (on) renderKeys($('keysList')); $('keysBox').hidden = !on; }
$('keysBtn').onclick = () => toggleKeys(true);
$('keysClose').onclick = () => toggleKeys(false);

/* ---- Pause: the Menu button pauses and asks before quitting; P pauses, Esc resumes ---- */
function setPaused(on) {
  v.paused = on;
  $('pauseBanner').hidden = !on; $('menuConfirm').hidden = !on; $('menuBtn').hidden = on;
}
function onMenu() {
  if (!w || w.phase === 'over' || netDead) return hooks.onExit();
  if (hooks.coop) { $('menuConfirm').hidden = false; $('menuBtn').hidden = true; return; }   /* co-op never pauses: just ask */
  setPaused(true);
}
const closeMenu = () => { if (hooks.coop) { $('menuConfirm').hidden = true; $('menuBtn').hidden = false; } else setPaused(false); };

/* A boss comes onto the map (a wave's or a summoned one; not the halves of a split): solo, the match holds still for
   BOSS_HOLD seconds of real time so it can be seen, while its arrival and the screen keep moving (Dec 9 notes). Co-op
   never holds (everyone shares one clock). */
/* The hero's feet above its tile's middle (render.js HERO_FOOT): where the moments on a hero play from. */
/* the frame of a wave over the whole map: the map and a tile more above and below it (the view shows a little past its edge) */
const waveBox = (x, y, k) => [Math.ceil(MAP_W / k), Math.ceil((MAP_H + 2 * T) / k), Math.round(x / k), Math.round((y + T) / k)];
const HERO_FEET = T * 0.3, FIRE_SPEED = 900;   /* how fast the Heresy's wall of flame runs, px/s */
/* The ultimates whose effect is on the whole map or an aura, with no shot or zone of their own to show (Dec 12 notes:
   "Ult like blizzard doesn't seem to have any effects"; fx/cues.js). Blizzard: gusts of snow over the map, each a little
   later than the one upwind (left to right), so the storm is seen sweeping across. Doom: a dark wave out of the warlock to
   the edge of his aura, then a dark burst on every enemy it reached. */
/* Dec 21: an ultimate he plays with his own attack drawings (render.js POSES); ang: which way he turns (else as he was); hold:
   how long he holds its last picture. Returns which way he faces (-1 left, 1 right). */
const laid = new WeakSet(), SHADES = [];
const OIL_SHOTS = [0.16, 0.34, 0.52].map(x => x - 0.04);   /* when the Alchemist lobs each puddle's bottle (render.js POSES oil) */   /* the rings and traps whose arrows were already loosed */
const TRAP_SHOTS = [0.24, 0.46, 0.8].map(x => x - 0.06);   /* when the Poacher looses each trap's arrow (render.js POSES traps) */
/* Dec 21: streams from a hero's weapon to each of pts (world points), nearest first (fx/druids-ult.js LINK); returns when
   each lands (game s from now) */
const JUDGED = 16;   /* enemies Purge's light falls on, the nearest */
const WEAPON = { heresy: [13, -24], tornado: [25, -50], flies: [14, -57], surge: [17, -57], judgement: [12, -56], conversion: [12, -50], infernal: [28, -57] };   /* where each one's weapon is, from the feet (facing +x) */
function streamTo(hero, pose, pts, tint) {
  const face = strike(hero, pose, pts.length ? Math.atan2(pts[0][1] - hero.y, pts[0][0] - hero.x) : undefined), k = pfx.drawScale('stream'), fy = hero.y + HERO_FEET, s = Math.max(0.05, v.speed || 1);
  const [wx, wy] = WEAPON[pose] || [12, -30], from = [face * wx / k, wy / k];
  return pts.map(([x, y], i) => {
    const to = [(x - hero.x) / k, (y - fy) / k], wait = 0.12 + i * 0.06;
    setTimeout(() => pfx.playOn('stream', hero.x, fy, 0, null, { from, to, tint, up: 0.2, box: spanBox([from, to], 40, 80), seed: hero.id + i + 1 }), wait * 1000 / s);
    return wait + LINK_TIME.wait + LINK_TIME.run;
  });
}
function strike(hero, pose, ang, hold) {
  const old = v.swings.get(hero.id);
  v.swings.set(hero.id, { ang: ang ?? (old ? old.ang : Math.PI), start: -1, pose, hold });
  return heroFace(v, hero);
}
const flags = new WeakMap();   /* each Commander's standing banner */
function ultCue(hero) {
  const u = hero.def.ultimate;
  if (u === 'inferno') {   /* Dec 15: the board turns red and every enemy is engulfed in fire. Dec 21: she raises her staff, the fire gathers in its head and streams out of it to every enemy, nearest first, each catching fire as its stream lands (fx/mages-ult.js PYRE, fx/pyre.js) */
    const face = strike(hero, 'inferno'), k = pfx.drawScale('pyre'), fy = hero.y + HERO_FEET, s = Math.max(0.05, v.speed || 1), [sx, sy] = staffOf('inferno', face);
    setTimeout(() => tintScreen('#ff5a2a', 1.5 / Math.max(1, v.speed)), PYRE_TIME.flare * 1000 / s);
    const foes = w.enemies.filter(e => !e.dead).map(e => ({ e, x: (e.x - hero.x) / k, y: (e.y - bodyOf(e).lift * 0.5 - fy) / k })).sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y)), near = foes.slice(0, 24);
    pfx.playOn('pyre', hero.x, fy, 0, null, { face, foes: near.map(f => ({ x: f.x, y: f.y })), box: spanBox([...near.map(f => [f.x, f.y]), [sx, sy]], 40, 80), seed: hero.id + 1 });
    for (const f of foes) pfx.playOn('infernoWrap', f.e.x, f.e.y, 0, f.e, { delay: pyreLands(Math.hypot(f.x - sx, f.y - sy), k), h: bodyOf(f.e).lift * 2 / pfx.drawScale('infernoWrap'), big: !!(f.e.def && f.e.def.boss), seed: (f.e.id || 1) % 97 + 1 });
  } else if (u === 'blizzard') {   /* Dec 15: a nova of frost rolling out from her feet over the whole map, at the rules' pace (fx/frost.js). Dec 21: the frost gathers into her staff and runs down it into the floor first (fx/mages-ult.js RIME) */
    const face = strike(hero, 'blizzard'), k = pfx.drawScale('frostNova'), fy = hero.y + HERO_FEET, far = Math.max(...[[0, 0], [MAP_W, 0], [0, MAP_H], [MAP_W, MAP_H]].map(([x, y]) => Math.hypot(x - hero.x, y - fy)));
    pfx.playOn('rime', hero.x, fy, 0, null, { face, seed: hero.id + 1 });
    pfx.playOn('frostNova', hero.x, fy, 0, null, { box: waveBox(hero.x, fy, k), R: far / k, speed: NOVA_SPEED / k, wait: NOVA_WAIT, seed: hero.id + 1 });
  } else if (u === 'fusionorb') {   /* Dec 21: she draws the staff back and thrusts it; fire, frost and lightning spiral into its crystal and the orb is born there (fx/mages-ult.js FUSE, render.js orbBorn) */
    const p = w.projs.filter(q => q.type === 'orb' && q.owner === hero).at(-1), face = strike(hero, 'fusionorb', p ? Math.atan2(p.ty - hero.y, p.tx - hero.x) : undefined);
    const [sx, sy] = staffOf('fusionorb', face), fy = hero.y + HERO_FEET;
    if (p) orbBorn.set(p, { x: hero.x + sx, y: fy + sy, t0: performance.now() / 1000, s: Math.max(0.05, v.speed || 1) });
    pfx.playOn('fuse', hero.x, fy, 0, null, { face, crit: !!(p && p.crit), seed: hero.id + 1 });
  } else if (u === 'storm') {   /* Dec 21: she raises her staff to the sky and a bolt strikes it; then the storm (fx/tempest.js) */
    const face = strike(hero, 'storm'), [sx, sy] = staffOf('storm', face), s = Math.max(0.05, v.speed || 1);
    setTimeout(() => pfx.playOn('strike', hero.x + sx, hero.y + HERO_FEET + sy, 0, null, { crit: true }), 80 / s);
  } else if (u === 'nova') {   /* Dec 19: the Priest's Holy nova rolls out to her range at the rules' pace (fx/holy.js) */
    const k = pfx.drawScale('holyNova');
    pfx.playOn('holyNova', hero.x, hero.y, 0, null, { R: hero.s.range / k, speed: HOLY_NOVA.speed / k, wait: HOLY_NOVA.wait, seed: hero.id + 1 });
  } else if (u === 'purge') {   /* Dec 22: the mace strikes and a church window opens on the ground; a shaft of light strips each enemy in turn (nearest first) and fills its part of the window; full, it blazes and breaks (fx/purge.js) */
    const face = strike(hero, 'purge'), k = pfx.drawScale('purgeWindow'), R = Math.round(hero.s.range / k), now = performance.now() / 1000, s = Math.max(0.05, v.speed || 1), far = e => Math.hypot(e.x - hero.x, e.y - hero.y);
    const judged = w.enemies.filter(e => !e.dead && far(e) <= hero.s.range).sort((a, b) => far(a) - far(b)).slice(0, JUDGED), { foes: when, toll } = judge(judged.length), fps = 30 / Math.max(1, s);   /* past JUDGED: only the old way, its shield cracking (drawOaths) */
    pfx.playOn('purgeWindow', hero.x, hero.y, 0, null, { fps, part: 'floor', R, foes: () => judged.map(e => ({ x: (e.x - hero.x) / k, y: (e.y - hero.y) / k, h: 0 })), box: areaBox(R, 40), seed: hero.id + 1 });
    pfx.playOn('purgeMace', hero.x, hero.y + HERO_FEET, 0, null, { fps, part: 'mace', tip: [face * 11 / k, -4 / k], endAt: STRIKE + 0.5, box: [240, 180, 120, 130], seed: hero.id + 1 });
    judged.forEach((e, i) => {
      const at = { ...when[i], toll }, h = Math.round(bodyOf(e).h / k);
      pfx.playOn('purgeLight', e.x, e.y, 0, e, { fps, part: 'foe', h, ...turnOf(when[i], toll), n: judged.length, alive: () => !e.dead, box: foeBox(h), seed: (e.id || i) % 97 + 1 });
      if (calm()) return;
      juice.raise(e, liftKeys(at).map(([t, y]) => [t, y * k]), [[at.land, juice.flash], [at.split - 0.14, q => juice.shudder(q, 0.14)], [at.split, juice.flash], [toll, juice.flash]]); juice.squeeze(e, squashKeys(at));
      if (e.fx.purge) hideUntil.set(e.fx.purge, now + (toll + 0.35) / s);   /* its mist, once the window has broken: not over the scene */
    });
    juice.shake(0.2, v.speed, STRIKE / s); juice.shake(0.4, v.speed, toll / s);
  } else if (u === 'roots' || u === 'spikes') {   /* Dec 21: green gathers into his staff and runs down it into the floor; roots race to each enemy in reach (the Naturist's to her patches: render.js thorns), each caught as they arrive */
    const face = strike(hero, u), s = Math.max(0.05, v.speed || 1);
    pfx.playOn('rime', hero.x, hero.y + HERO_FEET, 0, null, { face, tint: 'leaf', ult: u, seed: hero.id + 1 });
    if (u === 'roots') { const r = hero.s.range, foes = w.enemies.filter(e => !e.dead && Math.hypot(e.x - hero.x, e.y - hero.y) <= r).map(e => ({ owner: hero, x: e.x, y: e.y })); setTimeout(() => foes.forEach(z => rootsRun(z, true)), RIME_TIME * 1000 / s); }
    else { const now = performance.now() / 1000; for (const z of w.zones) if (z.type === 'thorns' && z.owner === hero) hideUntil.set(z, now + RIME_TIME / s); }
    juice.shake(0.2, v.speed);
  } else if (u === 'enrage' || u === 'moonfall') {   /* Dec 21: a stream from his staff to what he calls: the wolf, which grows as it lands; the moon, up in the sky where it starts to fall (fx/druids-ult.js LINK) */
    const k = pfx.drawScale('stream'), fy = hero.y + HERO_FEET, arrive = LINK_TIME.wait + LINK_TIME.run;
    let to = null;
    if (u === 'enrage' && hero.wolf) to = [hero.wolf.x - hero.x, hero.wolf.y - 14 - fy];
    const moon = u === 'moonfall' && w.zones.filter(z => z.type === 'moonfall' && z.owner === hero).sort((a, b) => b.r - a.r)[0];
    if (moon) { const kk = Math.max(0, 1 - arrive / moon.fall); to = [moon.x + 90 * kk - hero.x, moon.y - 30 - 300 * (1 - (1 - kk) * (1 - kk)) - fy]; }
    const face = strike(hero, u, to ? Math.atan2(to[1], to[0]) : undefined); if (!to) return;
    const from = staffOf(u, face), pts = [from, to].map(q => q.map(c => c / k));
    pfx.playOn('stream', hero.x, fy, 0, null, { from: pts[0], to: pts[1], tint: u === 'enrage' ? 'amber' : 'moon', up: u === 'enrage' ? 0.25 : 0.05, box: spanBox(pts, 40, 80), seed: hero.id + 1 });
    if (u === 'enrage') juice.shake(0.3, v.speed);
  } else if (u === 'frenzy') {   /* Dec 21: he throws his blade up and roars; his rage shoves every enemy in reach (fx/forms-ult.js) */
    const face = strike(hero, 'frenzy'), k = pfx.drawScale('frenzyFront'), fy = hero.y + HERO_FEET, r = hero.s.range * 1.15;
    const hit = w.enemies.filter(e => !e.dead && Math.hypot(e.x - hero.x, e.y - hero.y) <= r);
    const foes = () => hit.map(e => { const b = bodyOf(e); return { x: (e.x - hero.x) / k, y: (e.y - b.lift - fy) / k, h: b.h / k }; });
    const o = { R: r / k, foes, face, box: frenzyBox(r / k), seed: hero.id + 1 };
    pfx.playOn('frenzyBack', hero.x, fy, 0, null, { ...o, part: 'back' }); pfx.playOn('frenzyFront', hero.x, fy, 0, null, { ...o, part: 'front' });
    juice.shake(0.45, v.speed, FRENZY_TIME.roar / Math.max(1, v.speed));
  } else if (u === 'rally') {   /* Dec 22: his war banner drops from the sky and sticks beside him; it snaps open and a gust runs out to his reach; each hero it hits flashes with light, then sparks are drawn into them (buff-marks.js) until the banner vaporizes (fx/rally-banner.js) */
    const face = strike(hero, 'rally'), k = pfx.drawScale('rallyBanner'), s = Math.max(0.05, v.speed || 1), reach = rallyReach(hero), far = h => Math.hypot(h.x - hero.x, h.y - hero.y);
    const mine = h => (h.buffs || []).find(b => b.id === 'rally' && b.t > 0), life = mine(hero) ? mine(hero).t : RALLY.seconds, flip = face > 0, fps = 30 / Math.max(1, s), seed = hero.id + 1;
    const flag = { gone: false }, old = flags.get(hero); if (old) old.gone = true; flags.set(hero, flag);   /* cast again while it stands: the old one goes as the new one comes */
    const to = w.heroes.filter(h => h !== hero && !h.echoOf && mine(h)).map(h => ({ x: (h.x - hero.x) / k, y: (h.y + HERO_FEET - hero.y) / k }));   /* who takes the energy the wind carries */
    pfx.playOn('rallyGust', hero.x, hero.y, 0, null, { fps, part: 'gust', to, R: reach / k, box: gustBox(reach / k, waveBox(hero.x, hero.y, k)), startIn: SNAP, endAt: GUST_END, seed });
    const o = { fps, life, flip, over: () => flag.gone, endAt: bannerEnd(life), seed };
    pfx.playOn('rallyGround', hero.x, hero.y, 0, null, { ...o, part: 'ground', box: crackBox(flip) }); pfx.playOn('rallyBanner', hero.x, hero.y, 0, null, { ...o, part: 'banner', box: bannerBox(flip) });
    for (const h of w.heroes) {
      const b = mine(h), hit = h === hero ? SNAP : hitAt(far(h), reach); if (!b || hit === null || h.echoOf) continue;
      pfx.playOn('rallyLit', h.x, h.y + HERO_FEET, 0, null, { fps, startIn: hit, seed: h.id + 1 });
      if (!calm()) juice.act(h, t => rallied(t, hit), hit + RALLIED);   /* no sparks before the gust has got there (its wait) */
    }
    juice.shake(0.45, v.speed, LAND / s);
  } else if (u === 'barricade') {   /* Dec 21: he drives his sword into the ground; a seam of gold runs from it to where the stone bursts up, lit while he holds it */
    const z = w.zones.filter(q => q.type === 'barrier' && q.owner === hero).at(-1); if (!z) return;
    const face = strike(hero, 'barricade', z.x > hero.x ? 0 : Math.PI, z.t), k = pfx.drawScale('plantBack'), fy = hero.y + HERO_FEET, to = [(z.x - hero.x) / k, (z.y - fy) / k];
    const o = { to, hold: z.t, face, box: spanBox([to, plantSpot(face)], 40, 60), seed: hero.id + 1 };
    pfx.playOn('plantBack', hero.x, fy, 0, null, { ...o, part: 'back' }); pfx.playOn('plantFront', hero.x, fy, 0, null, { ...o, part: 'front' });
  } else if (u === 'piercing') {   /* Dec 21: she draws her bow and holds it while the wind gathers round the arrow, then looses it */
    const p = w.projs.filter(q => q.type === 'pierce' && q.owner === hero).at(-1); strike(hero, 'piercing', p ? Math.atan2(p.dy, p.dx) : undefined);
  } else if (u === 'fan') {   /* Dec 21: she throws with every wave, a glint at her hand as each leaves it */
    const z = w.zones.filter(q => q.type === 'fan' && q.owner === hero).at(-1), face = strike(hero, 'fan', z ? z.a : undefined), s = Math.max(0.05, v.speed || 1), hand = handOf(face);
    for (let i = 0; i < (z ? z.waves : 5); i++) setTimeout(() => pfx.playOn('flick', hero.x, hero.y + HERO_FEET, 0, null, { at: hand, tint: 'teal', big: !i, seed: i + 1 }), (i * FAN.every + 0.1) * 1000 / s);
  } else if (u === 'poisonflask') {   /* Dec 21: she throws the bottle, a splash of poison at her hand */
    const p = w.projs.filter(q => q.type === 'flask' && q.owner === hero).at(-1), face = strike(hero, 'poisonflask', p ? Math.atan2(p.ty - hero.y, p.tx - hero.x) : undefined);
    pfx.playOn('flick', hero.x, hero.y + HERO_FEET, 0, null, { at: handOf(face), tint: 'venom', big: true, seed: hero.id + 1 });
  } else if (u === 'clones') {   /* Dec 21: once the clones have struck, their shadows stream back into her, nearest first (fx/rogues-ult.js RETURN) */
    const now = performance.now(), mine = SHADES.filter(q => q.hero === hero && now - q.at < 60), k = pfx.drawScale('shadesReturn'), fy = hero.y + HERO_FEET; SHADES.length = 0;
    const from = mine.map(q => [(q.x - hero.x) / k, (q.y - fy) / k]).sort((a, b) => Math.hypot(...a) - Math.hypot(...b)).slice(0, 20);
    if (from.length) pfx.playOn('shadesReturn', hero.x, fy, 0, null, { from, chest: [0, -40], box: spanBox(from, 40, 80), seed: hero.id + 1 });
  } else if (u === 'oil') {   /* Dec 21: she lobs a bottle for each puddle; each opens where it lands */
    const mine = w.zones.filter(q => q.type === 'oil' && q.owner === hero && !laid.has(q)).slice(-3); if (!mine.length) return;
    mine.forEach(z => laid.add(z));
    const face = strike(hero, 'oil', Math.atan2(mine[0].y - hero.y, mine[0].x - hero.x)), k = pfx.drawScale('loose'), fy = hero.y + HERO_FEET, now = performance.now() / 1000, s = Math.max(0.05, v.speed || 1);
    const shots = mine.map((z, i) => ({ to: [(z.x - hero.x) / k, (z.y - fy) / k], at: OIL_SHOTS[i] }));
    pfx.playOn('loose', hero.x, fy, 0, null, { from: handOf(face), shots, tint: 'amber', arc: 0.5, bottle: true, box: spanBox(shots.map(q => q.to), 50, 150), seed: hero.id + 1 });
    mine.forEach((z, i) => hideUntil.set(z, now + (shots[i].at + LOOSE_FLY) / s));
  } else if (u === 'ricochet' || u === 'traps') {   /* Dec 21: the Ranger shoots a gold arrow into the toughest enemy and her ring opens where it lands; the Poacher lobs three green ones and a trap opens where each lands */
    const ring = u === 'ricochet', mine = w.zones.filter(q => q.type === (ring ? 'ricochet' : 'trap') && q.owner === hero && !laid.has(q)).slice(-3); if (!mine.length) return;
    mine.forEach(z => laid.add(z));
    const face = strike(hero, u, Math.atan2(mine[0].y - hero.y, mine[0].x - hero.x)), k = pfx.drawScale('loose'), fy = hero.y + HERO_FEET, now = performance.now() / 1000, s = Math.max(0.05, v.speed || 1);
    const shots = mine.map((z, i) => ({ to: [(z.x - hero.x) / k, (z.y - fy) / k], at: ring ? 0.2 : TRAP_SHOTS[i] }));
    pfx.playOn('loose', hero.x, fy, 0, null, { from: bowOf(face), shots, tint: ring ? 'gold' : 'venom', arc: ring ? 0.12 : 0.45, box: spanBox(shots.map(q => q.to), 50, 140), seed: hero.id + 1 });
    mine.forEach((z, i) => hideUntil.set(z, now + (shots[i].at + LOOSE_FLY) / s));
  } else if (u === 'orbit') {   /* Dec 21: she throws it, and it starts circling where her throw reaches */
    const face = strike(hero, 'orbit'), k = pfx.drawScale('throwOrbit'), n = w.projs.filter(q => q.type === 'orbit' && q.owner === hero).length || 1, s = Math.max(0.05, v.speed || 1);
    pfx.playOn('throwOrbit', hero.x, hero.y + HERO_FEET, 0, null, { R: Math.min(90, hero.s.range * 0.45) / k, face, lead: (hero.orbitA || 0) + ORBIT_SPIN * (1 + ORBIT_MORE * (n - 1)) * 0.38, seed: hero.id + 1 });
    hideUntil.set(hero, performance.now() / 1000 + 0.38 / s);
  } else if (u === 'consecration') {   /* Dec 21: she swings her hammer overhead and slams it down; holy fire runs out from it and the ground catches fire as it reaches the edge (fx/paladins-ult.js SEAMS) */
    const face = strike(hero, 'consecration'), s = Math.max(0.05, v.speed || 1), z = w.zones.filter(q => q.look === 'consecrate' && q.owner === hero).at(-1), k = pfx.drawScale('seams');
    pfx.playOn('seams', hero.x, hero.y + HERO_FEET, 0, null, { face, R: (z ? z.r : 70) / k, seed: hero.id + 1 });
    const show = performance.now() / 1000 + (SLAM_AT + SEAM_RUN * 0.6) / s; if (z) hideUntil.set(z, show); hideUntil.set(hero, show);
    setTimeout(() => juice.shake(0.3, v.speed, 0.1 / Math.max(1, v.speed)), SLAM_AT * 1000 / s);
  } else if (u === 'spear') {   /* Dec 21: she throws it with her own throwing drawing, a glint at her hand */
    const p = w.projs.filter(q => q.type === 'spear' && q.owner === hero).at(-1), face = strike(hero, 'spear', p ? Math.atan2(p.dy, p.dx) : undefined);
    pfx.playOn('flick', hero.x, hero.y + HERO_FEET, 0, null, { at: [face * 26, -52], tint: 'sand', big: true, seed: hero.id + 1 });
  } else if (u === 'tornado') {   /* Dec 21: he thrusts his staff and the wind runs from it to where the tornado forms (shaman-fx.js) */
    const z = w.zones.filter(q => q.type === 'tornado' && q.owner === hero).at(-1); if (z) streamTo(hero, 'tornado', [[z.x, z.y - 20]], 'azure');
  } else if (u === 'flies') {   /* Dec 21: he flings out his hand and the plague pours from his skull staff to the gate, where the swarm sets off */
    const g = w.path.at(-1); if (g) streamTo(hero, 'flies', [[(g[0] + 0.5) * T, (g[1] + 0.5) * T - 10]], 'venom');
  } else if (u === 'surge') {   /* Dec 21: his staff blazes and the power runs from it to every one of his totems */
    streamTo(hero, 'surge', w.zones.filter(q => q.type === 'totem' && q.owner === hero && q.t > 0).map(q => [q.x, q.y - 24]), 'azure');
  } else if (u === 'tectonic') {   /* Dec 21: he slams his hammer down as the ground heaves (fx/tectonic.js) */
    strike(hero, 'tectonic');
  } else if (u === 'judgement') {   /* Dec 21: she raises her staff, light runs from it up over the one she judges, then the sword falls there (fx/holy.js HOLY_SWORD) */
    const zs = w.zones.filter(q => q.type === 'judgement' && q.owner === hero && !hideUntil.has(q)), s = Math.max(0.05, v.speed || 1);
    zs.forEach(z => hideUntil.set(z, Infinity));   /* the zone's own picture stays hidden: the sword is played below, when the light arrives */
    const at = streamTo(hero, 'judgement', zs.map(z => [z.x, z.y - 120]), 'gold');
    zs.forEach((z, i) => setTimeout(() => { pfx.playOn('holySword', z.x, z.y, 0, null, { r: z.r * 2 / pfx.drawScale('holySword'), crit: !!z.crit }); juice.shake(0.55, v.speed, 0.17 / Math.max(1, v.speed)); }, at[i] * 1000 / s));
  } else if (u === 'infernal') {   /* Dec 21: he raises his staff's flame and sends a stream of fire up into the sky; the meteor comes down (kit-art.js) */
    streamTo(hero, 'infernal', [[hero.x - heroFace(v, hero) * 10, hero.y - 190]], 'ember');
  } else if (u === 'conversion') {   /* the stream to the one she converts is played by the 'convert' event (it knows the enemy) */
  } else if (u === 'demongate' && hero.demon) {   /* Dec 19: the circle burns in, the ground bursts, the demon climbs out (fx/umbra.js SUMMON) */
    const d = hero.demon, o = { rise: DEMON.rise, r: 40, seed: hero.id + 1 };
    pfx.playOn('summonGround', d.x, d.y + 14, 0, null, { ...o, part: 'back' }); pfx.playOn('summonBurst', d.x, d.y + 14, 0, null, { ...o, part: 'front' });
    juice.shake(0.35, v.speed, DEMON.rise * 0.36 / Math.max(1, v.speed));
  }
}
const GATE_ART = false;   /* the portal and the gate's torches (see the map's life in startMatch) */
const gateTorches = [];   /* where the gate's torches burn (they flare when an enemy gets through) */
/* Empower's Ground slam: its ring and dust wait this long (s at x1) for the Warrior's blade to come down (his attack's
   wind-up, art/pixellab/attacks). */
const SLAM_LANDS = 0.35;
export const BOSS_HOLD = 0.9;
const bossesSeen = new WeakSet();
function bossArrived() {
  let now = false;
  for (const e of world.enemies) if (e.def && e.def.boss && !bossesSeen.has(e)) { bossesSeen.add(e); if ((e.d || 0) < T) now = true; }
  return now;
}

/* ---- Loop: fixed steps, driven by requestAnimationFrame while visible and by a timer while the tab is hidden ---- */
function frame(now) {
  if (!active) return;
  if (last < 0) last = now;
  const real = Math.min(MAX_CATCHUP, Math.max(0, (now - last) / 1000)); last = now;
  const hidden = !!document.hidden;
  /* Solo: the Menu, the evolve picker and (unless the player chose otherwise) the relic picker pause. Co-op never pauses. */
  if (bossArrived() && !hooks.coop && !hidden) v.bossHold = BOSS_HOLD;
  const holding = v.bossHold > 0; if (holding) v.bossHold -= real;
  const stopped = v.hitStop > 0; if (stopped) v.hitStop -= real;   /* a freeze-frame as something heavy lands (heavyLands; solo only) */
  const running = hooks.coop ? world.phase !== 'over' && !netDead : !v.paused && !v.evo && !v.tile && !holding && !stopped && world.phase !== 'over' && (!w.picking || w.playOnPick);
  world.fx = hidden ? null : v.fx;
  if (net && !net.isHost) v.speed = net.speed;   /* a guest plays at the host's speed */
  const speed = v.speed;
  acc = running ? acc + real * speed : 0;
  const deadline = performance.now() + (hidden ? 150 : 8);
  if (net && !net.isHost) {
    /* A guest keeps its own pace, a little behind the host (js/net/lockstep.js). */
    let n = running ? net.stepsFor(real) : 0;
    acc = 0;
    while (n-- > 0) {
      if (!step(world)) break;
      net.afterStep();
      if (performance.now() > deadline + (hidden ? 0 : 8)) break;
    }
  } else {
    while (acc >= STEP) {
      if (!step(world)) { acc = 0; break; }
      acc -= STEP;
      if (performance.now() > deadline) break;
    }
  }
  if (net && net.isHost) { net.setSpeed(v.speed); net.flush(); }
  if (hidden) return;
  try { render(running ? real * v.speed : holding && !stopped ? real : 0, real); }   /* held for a boss: the effects and idles go on */ catch (err) { if (!drawErr) { drawErr = true; console.error('Drawing failed (the game keeps running):', err); } }
}
function render(dt, real = 0) {
  updatePending();
  if (v.selected && !w.heroes.includes(v.selected)) { v.selected = v.moving = null; ui.renderInspector(w, v); }
  v.placing = canPlace(v.sel);
  tickBeams(v.vfx, dt); tickSlashes(v.vfx, dt); tickAnims(v.vfx, dt); pfx.tickBoard(dt, v.cam && v.cw ? [-v.cam.x / v.cam.z, -v.cam.y / v.cam.z, (v.cw - v.cam.x) / v.cam.z, (v.ch - v.cam.y) / v.cam.z] : null);   /* the world box on screen: effects outside it are not drawn */ if (w.fx) boltImpacts(w, v);
  juice.tick(dt, real); v.frameDt = dt;
  v.trails = !!w.fx && !calm();
  juice.setCursed(!calm() && w.curse && w.curse.wave === w.wave);   /* a cursed wave's enemies glow violet */
  if (w.fx && !calm()) { juice.watch(w.enemies, dt, v.speed, bodyOf); juice.watchHeroes(w.heroes, v.speed); }
  { const l = $('lives'); if (l && l.classList) l.classList.toggle('low', w.lives <= 3 && w.lives > 0 && w.phase !== 'over'); }   /* few lives left: it pulses red */   /* ailments, bosses arriving, shields breaking; heroes landing or stunned */
  if (gambleFx) {   /* the gamble's burst comes out of its result box */
    const t = $('gambleToast');
    if (t && !t.hidden && t.getBoundingClientRect && cv.getBoundingClientRect) {
      const a = t.getBoundingClientRect(), r = cv.getBoundingClientRect(), k = cv.width / (r.width || 1);
      juice.onGamble(gambleFx, [(a.left + a.width / 2 - r.left) * k, (a.top + a.height / 2 - r.top) * k, a.width / 2 * k, a.height / 2 * k], Math.max(2, Math.round(3 * k)));
      if (gambleFx === 'jackpot') bump('gold', 'bump');
      if (juice.GAMBLE_BOX[gambleFx]) bump('gambleToast', juice.GAMBLE_BOX[gambleFx]);   /* the box pops (a win) or sags (a loss) */
      gambleFx = null;
    } else if (!t || !t.getBoundingClientRect) { juice.onGamble(gambleFx); gambleFx = null; }
  }
  if (juice.coinsFlying()) { const g = $('gold'), c = ctx.canvas; if (g && c && g.getBoundingClientRect && c.getBoundingClientRect) { const a = g.getBoundingClientRect(), r = c.getBoundingClientRect(), k = c.width / (r.width || 1); juice.setGoldAt((a.left + a.width / 2 - r.left) * k, (a.top + a.height / 2 - r.top) * k); juice.setAim((e, lift) => { const [X, Y] = toScreen(v.cam, e.x, e.y - lift); return [X * k, Y * k]; }); } }
  if (juice.takeCoins()) bump('gold', 'bump');
  const [sx, sy] = juice.shakeOffset(); v.cam.x += sx; v.cam.y += sy;   /* the screen shake moves the camera for this frame only */
  try { draw(ctx, w, v); } finally { v.cam.x -= sx; v.cam.y -= sy; }
  if (tctx) { if (topDirty) tctx.clearRect(0, 0, top.width, top.height); topDirty = juice.drawScreen(tctx); }
  ui.renderHUD(w, v); updateBossBar(w, (typeof performance !== 'undefined' ? performance.now() : Date.now()) / 1000);
  syncModal();
  if (v.needFit) { v.needFit = false; fitToScreen(); }
  syncPick();
  if (w.picking) ui.updatePick(w);
  updateVote(w, coopInfo && coopInfo.names);
  updateShop(w, dt / Math.max(1, v.speed));   /* the shop panel (top left) */
  if (v.tile && w.phase === 'over') pickTile(null);
  if ((uiT += 1 / 60) >= 0.25) { uiT = 0; ui.renderMeter(w); if (v.selected) ui.renderInspector(w, v); }
}
function loopRaf(t) { raf = requestAnimationFrame(loopRaf); frame(t); }   /* the next frame is booked first, so an error can never stop the loop */
function startBg() {
  if (bgWorker || bgTimer) return;
  try {
    bgWorker = new Worker(URL.createObjectURL(new Blob(['setInterval(function(){postMessage(0)},200)'], { type: 'text/javascript' })));
    bgWorker.onmessage = () => frame(performance.now());
  } catch (e) { bgTimer = setInterval(() => frame(performance.now()), 500); }
}
function stopBg() {
  if (bgWorker) { bgWorker.terminate(); bgWorker = null; }
  if (bgTimer) { clearInterval(bgTimer); bgTimer = 0; }
}
function onVisibility() {
  if (!active) return;
  cancelAnimationFrame(raf);
  if (document.hidden) startBg(); else { stopBg(); raf = requestAnimationFrame(loopRaf); }
}
if (document.addEventListener) document.addEventListener('visibilitychange', onVisibility);

/* ---- Canvas size and camera ---- */
/* The part of the screen not covered by the HUD, so the fitted map does not sit under buttons or panels. */
function freeRect() {
  const c = cv.getBoundingClientRect(), W = c.width, H = c.height, pad = 10;
  const box = id => {
    const e = $(id); if (!e || e.hidden) return null;
    const b = e.getBoundingClientRect(); return b.width ? { l: b.left - c.left, t: b.top - c.top, r: b.right - c.left, b: b.bottom - c.top } : null;
  };
  let top = pad, bottom = H - pad, left = pad, right = W - pad;
  for (const id of ['hud', 'hudTopRight']) { const b = box(id); if (b && b.b < H / 3) top = Math.max(top, b.b + pad); }
  const bar = box('hudBottom'); if (bar && bar.t > H / 2) bottom = Math.min(bottom, bar.t - pad);
  const meter = box('meterPanel'); if (meter && meter.l > W * 0.55) right = Math.min(right, meter.l - pad);
  const shop = box('shopCard'); if (shop && shop.r < W * 0.3) left = Math.max(left, shop.r + pad);
  const cam = box('hudCam'); if (cam && cam.r < W * 0.2 && cam.t < bottom) left = Math.max(left, cam.r + pad);
  if (right - left < W * 0.4) { left = pad; right = W - pad; }
  if (bottom - top < H * 0.35) { top = pad; bottom = H - pad; }
  return { x: left, y: top, w: right - left, h: bottom - top };
}
/* Centres the map on the screen, as large as it can be while staying clear of the HUD on every side
   (the margins are mirrored, so the centre stays in the middle). On screens too small for that, it uses the free space as it is. */
function fitToScreen(keep = false) {
  const r = freeRect(), W = v.cw, H = v.ch;
  const mx = Math.max(r.x, W - (r.x + r.w)), my = Math.max(r.y, H - (r.y + r.h));
  const centred = { x: mx, y: my, w: W - 2 * mx, h: H - 2 * my };
  const ok = centred.w >= W * 0.4 && centred.h >= H * 0.35;
  fitCamera(v.cam, ok ? centred : r, keep);
}
function resize() {
  const r = cv.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const dpr = Math.min(2, globalThis.devicePixelRatio || 1), pw = Math.round(r.width * dpr), ph = Math.round(r.height * dpr);
  v.cw = r.width; v.ch = r.height; v.dpr = v.cam.dpr = dpr;
  if (cv.width !== pw || cv.height !== ph) { cv.width = pw; cv.height = ph; }
  if (top && (top.width !== pw || top.height !== ph)) { top.width = pw; top.height = ph; }
  fitToScreen(v.cam.touched);   /* a moved or zoomed camera keeps its zoom and place; the picture is re-pinned */
}
if (typeof ResizeObserver !== 'undefined') new ResizeObserver(resize).observe(cv);
const zoomBy = f => { zoomAt(v.cam, v.cw / 2, v.ch / 2, f); clampCamera(v.cam, v.cw, v.ch); };
const pan = (dx, dy) => { panBy(v.cam, dx, dy); clampCamera(v.cam, v.cw, v.ch); };

/* ---- Map input: click to place or select; drag to move the map; wheel or pinch to zoom ---- */
const pointers = new Map();
let dragged = false, pinch = null;
const local = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const cellAt = (px, py) => { const [x, y] = toWorld(v.cam, px, py); return [Math.floor(x / T), Math.floor(y / T)]; };
/* The hero whose figure is under a screen point: anywhere on its sprite (about 1.6 tiles tall above its feet, 0.8 wide),
   not only its tile. The one in front wins where two overlap. */
function heroAt(px, py) {
  let best = null, by = -Infinity;
  for (const h of w.heroes) {
    const fy = h.y + T * 0.3, [X, Y] = toScreen(v.cam, h.x, fy), s = scaleAt(fy) * v.cam.z, hw = 0.4 * T * s, hh = 1.6 * T * s;
    if (px > X - hw && px < X + hw && py > Y - hh && py < Y + 0.15 * T * s && fy > by) { best = h; by = fy; }
  }
  return best;
}

cv.addEventListener('pointerdown', e => {
  const [x, y] = local(e), id = e.pointerId ?? 1;
  pointers.set(id, { x, y, sx: x, sy: y, button: e.button ?? 0 });
  try { cv.setPointerCapture(id); } catch (err) { /* not supported: fine */ }
  if (pointers.size === 1) dragged = false;
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 }; dragged = true; }
});
cv.addEventListener('pointermove', e => {
  const [x, y] = local(e), p = pointers.get(e.pointerId ?? 1);
  if (!p) { if (e.pointerType !== 'touch') { setHover(cellAt(x, y)); v.hoverHero = heroAt(x, y); } return; }
  if (pointers.size === 2 && pinch) {
    const [a, b] = [...pointers.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    p.x = x; p.y = y;
    const [a2, b2] = [...pointers.values()], d = Math.hypot(a2.x - b2.x, a2.y - b2.y) || 1, mx2 = (a2.x + b2.x) / 2, my2 = (a2.y + b2.y) / 2;
    zoomAt(v.cam, mx2, my2, d / pinch.d); pinch.d = d; pan(mx2 - mx, my2 - my);
    return;
  }
  if (!dragged && Math.hypot(x - p.sx, y - p.sy) > 6) dragged = true;   /* any button drags the map */
  if (dragged) { pan(x - p.x, y - p.y); cv.classList.add('dragging'); }
  p.x = x; p.y = y;
  if (e.pointerType !== 'touch') setHover(cellAt(x, y));
});
/* Hovering the land outside the map shows a "not allowed" cursor. */
function setHover(c) {
  v.hover = c;
  const outside = !!c && !(c[0] >= 0 && c[1] >= 0 && c[0] < COLS && c[1] < ROWS);
  cv.classList.toggle('blocked', outside);
}
function endPointer(e, cancelled) {
  const id = e.pointerId ?? 1, p = pointers.get(id);
  if (!p) return;
  pointers.delete(id);
  if (pointers.size < 2) pinch = null;
  if (pointers.size === 0) {
    cv.classList.remove('dragging');
    if (!cancelled && !dragged) {
      const [x, y] = local(e); v.hover = cellAt(x, y);
      const hit = heroAt(x, y);   /* a click anywhere on a hero's figure counts as on that hero */
      if (p.button === 0) clickCell(...v.hover, hit);
      else if (p.button === 2) rightClickCell(...v.hover, hit);   /* right-click: move the selected hero (or the one clicked) */
    }
    dragged = false;
  }
}
cv.addEventListener('pointerup', e => endPointer(e, false));
cv.addEventListener('pointercancel', e => endPointer(e, true));
cv.addEventListener('pointerleave', e => { if (!pointers.size) { v.hover = null; v.hoverHero = null; } });
cv.addEventListener('contextmenu', e => e.preventDefault && e.preventDefault());
cv.addEventListener('wheel', e => {
  if (e.preventDefault) e.preventDefault();
  const [x, y] = local(e);
  zoomAt(v.cam, x, y, Math.exp(-(e.deltaY || 0) * 0.0015)); clampCamera(v.cam, v.cw, v.ch);
}, { passive: false });

function clickCell(cx, cy, hit = null) {
  if (w.phase === 'over' || w.picking) return;
  const inside = cx >= 0 && cy >= 0 && cx < COLS && cy < ROWS;
  if (v.tile) {   /* a ground effect bought in the shop: click the tile it goes on */
    if (!inside) return pickTile(null);
    const r = act({ type: 'buyTile', effect: v.tile, cx, cy });
    if (r.ok) pickTile(null); else tileHint(r.reason === 'blocked' ? 'Not there: not on the path, and one effect a tile' : 'You cannot buy that now');
    return;
  }
  if (hit && !v.moving && !canPlace(v.sel)) { v.selected = hit; ui.renderInspector(w, v); return; }   /* clicked on a hero's figure */
  const existing = inside && w.heroes.find(t => t.cx === cx && t.cy === cy);
  if (v.moving) {
    if (existing === v.moving || !inside) { v.moving = null; ui.renderInspector(w, v); return; }
    if (act({ type: 'move', id: v.moving.id, cx, cy }).ok) v.moving = null;
    ui.renderInspector(w, v); return;
  }
  if (existing) { v.selected = existing; ui.renderInspector(w, v); return; }   /* anyone's hero can be looked at */
  if (!inside || !canPlace(v.sel)) { closeInspector(); return; }
  if (act({ type: 'place', hero: HEROES[v.sel].id, cx, cy }).ok) {
    v.selected = null; v.sel = -1;   /* placed: nothing picked until the player picks again */
    ui.renderInspector(w, v);
  }
}
/* Right-click: on one of your heroes, select it and start moving it; elsewhere, start (or stop) moving the selected hero.
   While moving, the grid shows; a click on the new spot moves it there, Esc or a right-click cancels. */
function rightClickCell(cx, cy, hit = null) {
  if (w.phase === 'over' || w.picking) return;
  if (v.tile) return pickTile(null);
  if (v.moving) { v.moving = null; ui.renderInspector(w, v); return; }
  const h = (hit && w.mine(hit) ? hit : null) || w.heroes.find(t => t.cx === cx && t.cy === cy && w.mine(t));
  if (h) { v.selected = h; v.sel = h.type; }
  toggleMove();
}
/* A hero can be placed if it is in the lineup and not on the map yet (one of each, for HERO_COST gold). */
const unitOf = i => w.unitOf(i);   /* your hero of that class (in co-op others may have one too) */
const canPlace = i => i >= 0 && w.lineup.includes(HEROES[i].id) && !unitOf(i) && !pendingPlace(HEROES[i].id);

/* Clicking a hero card: choose it for placing, or, once it is on the map, select it there. */
const selectType = i => {
  if (i < 0 || !w.lineup.includes(HEROES[i].id)) return;
  v.moving = null;
  const unit = unitOf(i);
  if (unit) { v.selected = unit; v.sel = i; } else { v.sel = i; v.selected = null; }
  ui.renderInspector(w, v);
};
/* Selecting a hero on the map (also what the Evolve button above its card does: the hero panel then shows the choices). */
const selectHero = h => { v.moving = null; v.selected = h; v.sel = h.type; ui.renderInspector(w, v); };
const closeInspector = () => { v.selected = v.moving = null; ui.renderInspector(w, v); };
/* Evolving: the Evolve button above a hero's card (or key E on the selected hero) opens the evolution picker, which pauses
   the game like the relic picker. Choosing a form spends the gold and evolves the hero; Cancel or Esc closes it. */
function openEvolve(h) {
  const step = h && nextStep(h);
  if (!step || !w.mine(h) || h.level < w.evolveLevel(h) || w.phase === 'over' || w.picking || (w.vote && !w.coop)) return;
  v.evo = h; v.selected = h; v.sel = h.type; ui.renderInspector(w, v); ui.showEvoPick(w, h);
}
/* The match shop is on the screen (shop-ui.js). Choosing where a ground effect goes pauses a solo match until it is placed. */
const gamble = () => { if (w && w.me.shop && w.phase !== 'over' && !w.picking && !(w.vote && !w.coop)) act({ type: 'gamble' }); };
function tileHint(text) { $('tileHint').textContent = text || ''; $('tileHint').hidden = !text; }
/* Choosing where a ground effect goes (effect: its id), or not any more (null). */
function pickTile(effect) {
  v.tile = effect;
  tileHint(effect ? TILE_EFFECTS[effect].name + ' · ' + tileCost(w, w.me) + ' gold: click a tile. Esc or right-click cancels.' : '');
}
initVote(i => act({ type: 'vote', index: i }));
initShop({ onAct: c => { act(c); updateShop(w); }, onTile: id => { v.moving = null; pickTile(v.tile === id ? null : id); } });
const closeEvolve = () => { v.evo = null; ui.hideEvoPick(); };
const evolveSelected = () => openEvolve(v.selected);
const chooseEvolution = i => {
  const h = v.evo, st = h && nextStep(h), c = st && !st.upgrade && st.choices[i], base = h && (h.def.core || h.def);   /* before it evolves */
  if (h && act({ type: 'evolve', id: h.id, choice: i }).ok) {
    closeEvolve(); ui.renderInspector(w, v);
    /* the first time this form is reached (on this browser): its picture big over the board for a moment */
    if (c && firstTime('form:' + c.id)) ui.showFormMoment(evolvedDef(base, c), base.name);
  }
};
const toggleMove = () => { if (v.selected && w.mine(v.selected) && w.phase !== 'over') { v.moving = v.moving === v.selected ? null : v.selected; ui.renderInspector(w, v); } };
ui.initUI({
  onSelectType: selectType, onEvolveHero: i => openEvolve(unitOf(i)), onCloseInspector: closeInspector, onEvolveChoice: chooseEvolution, maxSpeed: () => topSpeed(),
  onChoose: i => act({ type: 'choose', index: i }), onPlayOnPick: setPlayOnPick, onReroll: () => act({ type: 'reroll' }), onBanish: i => act({ type: 'banish', index: i }),
  heroInfo: i => {
    const def = HEROES[i], unit = w && unitOf(i), tier = unit ? unit.tier : 0, evo = unit ? nextStep(unit) : evolutionStep(def, 0);   /* a step: { level, cost, choices } */
    const evoCost = evo && w ? Math.round(evo.cost * w.gs.evolveCost) : evo ? evo.cost : null;
    const evoLevel = evo && w ? Math.max(1, evo.level + w.gs.evolveLevel) : evo ? evo.level : null;
    const path = !tier && w && w.paths && w.paths[def.id] ? pathChoice(def.id, w.paths[def.id]) : null;   /* the form chosen before the match */
    return { stats: unit ? unit.s : heroStats(def, w ? w.mods : []), unit, evo, evoCost, evoLevel, gold: w ? w.gold : 0, path };
  },
  onLayoutChange: () => { if (!v.cam.touched) v.needFit = true; },
  playerName: i => (coopInfo ? coopInfo.names[i] : '')
});
$('go').onclick = () => act({ type: 'wave' });
$('relic').onclick = () => act({ type: 'buyRelic' });
$('auto').onclick = () => act({ type: 'auto', on: !w.auto });
/* 1x up to the fastest speed the player has unlocked (hooks.maxSpeed, from js/content/unlocks.js). */
function topSpeed() { return (hooks && hooks.maxSpeed) || 1; }
$('spd').onclick = () => { if (net && !net.isHost) return; v.speed = v.speed < topSpeed() ? v.speed + 1 : 1; };
$('menuBtn').onclick = onMenu;
$('evoCancel').onclick = closeEvolve;
/* Quitting gives a run up, except in endless: there it is saved (in co-op, for the player who leaves). */
let quitting = false;
function quit() {
  if (!w || !w.stage.endless || w.phase === 'over' || w.wave < 1 || netDead) return hooks.onExit();
  if (!hooks.coop) { setPaused(false); act({ type: 'retire' }); step(world); return; }
  if (quitting) return;
  quitting = true;
  Promise.resolve(hooks.onRunEnd({ waves: world.wave, kills: world.kills, bosses: world.bossKills, summoned: world.summonKills, stage: stageN, won: false, log: exportLog(world) })).catch(() => '').then(() => { quitting = false; hooks.onExit(); });
}
$('quitYes').onclick = quit;
$('resumeBtn').onclick = closeMenu;
$('camIn').onclick = () => zoomBy(1.25);
$('camOut').onclick = () => zoomBy(0.8);
$('camFit').onclick = () => fitToScreen();
$('newRun').onclick = () => { if (!hooks.coop) { newRun(); acc = 0; } };
$('overNext').onclick = () => hooks.onNext && hooks.onNext();
$('overMenu').onclick = () => hooks.onExit();
const PAN_KEYS = { arrowleft: [1, 0], a: [1, 0], arrowright: [-1, 0], d: [-1, 0], arrowup: [0, 1], w: [0, 1], arrowdown: [0, -1], s: [0, -1] };
addEventListener('keydown', e => {
  if (!active || e.target.tagName === 'INPUT') return;
  const k = e.key.toLowerCase();
  if (k === 'h' || k === '?') { toggleKeys(); return; }
  if (!$('keysBox').hidden) { if (k === 'escape') toggleKeys(false); return; }   /* the Keys window: only it answers */
  if (v.evo && /^[1-9]$/.test(k)) { const i = ui.evoKeyChoice(+k - 1); if (i !== null) chooseEvolution(i); return; }   /* the evolution picker's cards */
  /* While choosing a relic, 1, 2 and 3 pick one; otherwise the number keys choose heroes. */
  if (w.vote && !w.picking && /^[0-9]$/.test(k) && +k <= w.vote.offers.length) act({ type: 'vote', index: +k - 1 });   /* 1, 2, 3: that effect; 0: none */
  else if (w.picking && w.pick && +e.key >= 1 && +e.key <= w.pick.offers.length) act({ type: 'choose', index: +e.key - 1 });
  else if (+e.key >= 1 && +e.key <= w.lineup.length) selectType(heroIndex(w.lineup[+e.key - 1]));
  else if (k === ' ' || k === 'r') { e.preventDefault && e.preventDefault(); if (!w.picking && !v.evo && !v.tile && !(w.vote && !w.coop)) act({ type: 'buyRelic' }); }   /* Space (or R): buy a relic */
  else if (k === 'm') toggleMove();
  else if (k === 'g') gamble();   /* G: gamble (the shop) */
  else if (k === 'e') evolveSelected();
  else if (k === 'p') { if (w.phase !== 'over' && !hooks.coop) setPaused(!v.paused); }
  else if (k === 'escape') { if (v.tile) pickTile(null); else if (v.evo) closeEvolve(); else if (!$('menuConfirm').hidden) closeMenu(); else if (v.moving) { v.moving = null; ui.renderInspector(w, v); } else if (canPlace(v.sel) && !v.selected) { v.sel = -1; ui.renderInspector(w, v); } else closeInspector(); }
  else if (k === 'f') fitToScreen();
  else if (k === '+' || k === '=') zoomBy(1.25);
  else if (k === '-') zoomBy(0.8);
  else if (PAN_KEYS[k]) { e.preventDefault && e.preventDefault(); pan(PAN_KEYS[k][0] * 60, PAN_KEYS[k][1] * 60); }
  else if (k === 'enter' && w.phase === 'build' && !w.picking && !v.evo && !v.tile && !(w.vote && !w.coop)) { e.preventDefault && e.preventDefault(); act({ type: 'wave' }); }   /* Enter: start the wave */
});

/* ---- Public API used by the Play screen ---- */
export function startGame(h) {
  hooks = h; stageN = h.stage || 1; active = true; acc = 0; last = -1;
  if (document.body?.dataset) document.body.dataset.zone = String(stageDef(stageN).zone);   /* the zone's colour for the HUD (index.html, UI zones) */
  preloadArt();
  newRun(h.resume || null); resize();
  cancelAnimationFrame(raf); stopBg();
  if (document.hidden) startBg(); else raf = requestAnimationFrame(loopRaf);
}
export function stopGame() { active = false; setPaused(false); cancelAnimationFrame(raf); stopBg(); net = null; }
/* For tests and debugging in the browser console: the live world (as the local player sees it), the screen state and the net. */
export const _debug = () => ({ world: w, raw: world, view: v, net });
/* The current run's log, to save it (so a page refresh does not lose the run), or null when there is no run going on.
   Co-op matches are not saved: they cannot be picked up again without the others. */
export const snapshot = () => (world && world.log && world.phase !== 'over' && !hooks.coop ? exportLog(world) : null);
