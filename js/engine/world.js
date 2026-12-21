/* The simulation. A world holds all game state and advances in fixed steps; players change it only through commands (commands.js).
   Nothing in js/engine touches the page, the clock or Math.random, so a world can run in a browser, in Node (tests, the balance bot)
   or on a server, and the same seed plus the same commands always gives the same result. */
import { HEROES, stageDef, nextStep, COLS, ROWS, LINEUP_SIZE, RARITIES, START_GOLD } from '../content/data.js';
import { MAPS } from '../content/maps.js';
import { itemMods, asItem } from '../content/items.js';
import { createBus } from '../core/bus.js';
import { talentMods } from '../content/talents.js';
import { resolve, heroStats, minionStats } from './stats.js';
import { attack, dotDamage, rollAttack } from './combat.js';
import { BEHAVIORS } from './behaviors.js';
import { spawnEnemy, updateEnemies, sweep, waveCount, spawnDelay, waveEnemyType, cursesOn, isBossWave } from './enemies.js';
import { CURSE } from '../content/shop.js';
import { greedMult, applyConduits, hasConduit } from './tiles.js';
import { payPrize, rollBossKind } from './shop.js';
import './boss-gimmicks.js';
import { freshFx, openVote, openMapVote, mapVoteOpen, tickVote, meltMods } from './match-effects.js';
import { setupMap, leyMods, updateMap } from './map-effects.js';
import { MAP_EFFECT_OF } from '../content/map-effects.js';
import { LEVELS_PER_ZONE } from '../content/zones.js';
import { updateAbilities, isShielded } from './enemy-abilities.js';
import { attachUpgrades } from './upgrades.js';
import { attachProcs, trackFocus, crowdHaste } from './procs.js';
import { PROC } from '../content/effect-stats.js';
import { relicPrice, relicDef } from '../content/match-relics.js';
import { giveRelic } from './relics.js';
import { openLegendaries, legendMods } from './legendaries.js';
import { updateProjectiles } from './projectiles.js';
import { updateZones } from './zones.js';
import { createMeter } from './meter.js';
import { createRng } from './rng.js';
import { attackMult, endAttack, gainEnergy, erupt } from './ultimates.js';
import { gainXp } from './levels.js';
import { coopHpMult } from '../content/rules.js';
import { damageTaken, EFFECT_HOOKS } from './effects.js';
import './kits/index.js';
import { cleanPaths, pathChoice, pathDef, previewMods, syncPreview, updatePreview, previewHit } from './preview.js';   /* the newer heroes' behaviors, ultimates and zones register themselves */

export const STEP = 1 / 60;          /* seconds of game time per step */
export const REROLL_GOLD = 0.25;
export const ENGINE_VERSION = 75;     /* bump when a rule change would make old command logs play out differently */
/* Shots that are critical or not from the moment they are made (Dec 15: "Don't forget to also do the crits!!!"), so every
   hero's shot can look critical in flight and land with the freeze and the shake. */
const CRIT_AT_CAST = new Set(['bolt', 'flask', 'pierce', 'boomerang', 'orbit', 'orb', 'line', 'lance']);

/* Checks a lineup: up to LINEUP_SIZE different, playable heroes. Returns a clean copy, or the full roster if it is empty. */
export function cleanLineup(lineup) {
  const out = [];
  for (const id of lineup || []) if (HEROES.some(h => h.id === id) && !out.includes(id) && out.length < LINEUP_SIZE) out.push(id);
  return out.length ? out : HEROES.slice(0, LINEUP_SIZE).map(h => h.id);
}

/* One player's side of a match: its heroes' lineup, talents and items, and its own gold, relics and relic choice.
   In co-op every player has one (the map, the enemies, the lives and the waves are shared; gold and relics are not). */
function makePlayer(i, { talents = [], lineup = null, items = {}, paths = {}, relics = [], shop = false } = {}) {
  const team = cleanLineup(lineup), equipped = {}, path = cleanPaths(paths, team);
  for (const id of team) if (items && items[id]) { const list = (Array.isArray(items[id]) ? items[id] : [items[id]]).filter(Boolean).map(asItem); if (list.length) equipped[id] = list; }
  /* Gear that does not fit its wearer (as it will play: its path's tags included) counts as its general version. */
  const wearerOf = id => { const d = HEROES.find(x => x.id === id), c = path[id] && pathChoice(id, path[id]); return d && { tags: c ? pathDef(d, c).tags : d.tags, rate: d.rate || 'speed' }; };
  const mods = [...talentMods(talents), ...itemMods(equipped, wearerOf)];
  return {
    i, talents: [...talents], lineup: team, paths: path, items: equipped, mods, startRelics: cleanRelics(relics), gold: START_GOLD + resolve(0, 'startGold', mods), gs: null,
    shop: !!shop, gambles: 0, gambleWave: -1, gambleN: 0, lastGamble: null,   /* the match shop (shop.js) */
    relics: [], relicsBought: 0, banned: new Set(), legendary: null, picking: false, pick: null, playOnPick: false, auto: false, ready: false,
    /* Free relic rerolls and banishes for this match: they come only from talents. */
    rerolls: Math.round(resolve(0, 'rerolls', mods)), banishes: Math.round(resolve(0, 'banishes', mods)),
    freeEvolves: resolve(0, 'freeEvolve', mods) > 0 ? 1 : 0   /* Veterans: the first evolution of the match is free */
  };
}
/* Starting relics (for experiments: the balance bot gives a player relics before the match): [{ name, ri }], known relics only
   (match relics or the old stat relics); a match relic once (it has no rarity: ri 0). */
const cleanRelics = list => {
  const out = [];
  for (const r of list || []) {
    const def = r && relicDef(r.name);
    if (!def || !RARITIES[r.ri | 0] || (def.match && out.some(x => x.name === def.name))) continue;
    out.push({ name: def.name, ri: def.match ? 0 : r.ri | 0 });
  }
  return out;
};

/* The fields that belong to a player. On the world they mean player 1's (w.gold, w.relics...), so solo code reads as before. */
export const PLAYER_FIELDS = ['talents', 'lineup', 'paths', 'items', 'mods', 'gold', 'gs', 'relics', 'relicsBought', 'banned', 'legendary', 'picking', 'pick', 'playOnPick',
  'auto', 'ready', 'rerolls', 'banishes', 'shop', 'gambles', 'gambleWave', 'gambleN', 'lastGamble'];

/* lineup: the hero ids brought into the match. items: { heroId: [{ type, rarity, bonuses }] } equipped before the match
   (see js/content/items.js; a plain item type id also works, as a Common item with no bonuses).
   Co-op: players: [{ talents, lineup, items }, ...] instead, one per player (2 to 4); enemies get that many times the life. */
export function createWorld({ seed = 1, stage = 1, talents = [], lineup = null, items = {}, paths = {}, relics = [], shop = false, matchEffects = false, mapEffect = MAP_EFFECT_OF[stage] || null, players = null, record = true } = {}) {
  const def = stageDef(stage);
  if (!def) throw new Error('Unknown stage ' + stage);
  const root = createRng(seed), rng = { path: root.fork('path'), relic: root.fork('relic'), combat: root.fork('combat'), gold: root.fork('gold'), shop: root.fork('shop'), fx: root.fork('fx'), map: root.fork('map') };
  const ps = (players && players.length ? players : [{ talents, lineup, items, paths, relics, shop }]).map((p, i) => makePlayer(i, p));
  const path = MAPS[def.endless ? (def.zone - 1) * LEVELS_PER_ZONE + rng.path.int(LEVELS_PER_ZONE) : def.n - 1].map(c => [...c]), coop = ps.length > 1;   /* each level's fixed map (maps.js) */
  const w = {
    seed: seed >>> 0, stageN: stage, stage: def, maxWave: def.waves, rng, path, pathSet: new Set(path.map(c => c.join(','))),
    tick: 0, phase: 'build', won: false, autoT: 3, players: ps, coop, hpMult: coopHpMult(ps.length),
    lives: 20 + ps.reduce((a, p) => a + resolve(0, 'startLives', p.mods), 0),
    wave: 0, spawnLeft: 0, spawnT: 0, kills: 0, bossKills: 0, nextHeroId: 1,
    heroes: [], enemies: [], projs: [], zones: [],
    tiles: [], curse: null, bossesSummoned: 0, summonKills: 0, bossNext: 1, bossKind: null,   /* the match shop */
    matchEffects: !!matchEffects, effects: [], vote: null, fxm: freshFx(),   /* match-effects.js; the map's: map-effects.js */
    ev: createBus(), fx: null,
    log: record ? { v: 1, ver: ENGINE_VERSION, seed: seed >>> 0, stage, talents: [...ps[0].talents], lineup: [...ps[0].lineup], paths: { ...ps[0].paths }, ...(ps[0].shop ? { shop: true } : {}), ...(matchEffects ? { matchEffects: true } : {}), ...(mapEffect !== (MAP_EFFECT_OF[stage] || null) ? { mapEffect } : {}), ...(ps[0].startRelics.length ? { relics: ps[0].startRelics.map(r => ({ ...r })) } : {}), items: JSON.parse(JSON.stringify(ps[0].items)), commands: [], ticks: 0,
      ...(coop ? { players: ps.map(p => ({ talents: [...p.talents], lineup: [...p.lineup], paths: { ...p.paths }, ...(p.shop ? { shop: true } : {}), relics: p.startRelics.map(r => ({ ...r })), items: JSON.parse(JSON.stringify(p.items)) })) } : {}) } : null
  };
  for (const k of PLAYER_FIELDS) Object.defineProperty(w, k, { get: () => ps[0][k], set: v => { ps[0][k] = v; }, enumerable: true });
  w.bossKind = rollBossKind(w);
  w.setMap = id => setupMap(w, id);
  setupMap(w, mapEffect);
  if (def.endless && !mapEffect) openMapVote(w);
  w.ownerOf = h => ps[h.owner || 0];
  w.hit = (hero, e, amount, type, quiet) => hit(w, hero, e, amount, type, quiet);
  w.livesStart = w.lives;   /* the Heretic's blood price counts the lives lost since */
  w.attack = (hero, e, scale, rate, as, s) => {
    const r = attack(w, hero, e, scale, rate, as, s);
    if (hero.preview && !hero.echoOf) previewHit(w, hero, e);   /* the Sentinel's push, the Inquisitor's Verdict */
    return r;
  };
  w.dot = (src, e, amount, type) => dotDamage(w, src, e, amount, type);
  w.attackMult = (h, target) => attackMult(w, h, target);
  w.afterAttack = h => endAttack(w, h);   /* behaviors.js charge: the end of an attack */
  w.gainEnergy = (h, amount) => gainEnergy(h, amount);
  /* Gold for a hero's next evolution, or null when it has none left (its owner's talents can make it cheaper). */
  w.evolveCost = h => { const e = nextStep(h), p = w.ownerOf(h); return e ? (p.freeEvolves > 0 ? 0 : Math.round(e.cost * p.gs.evolveCost)) : null; };
  /* The level a hero needs for its next evolution: the step's level, lowered by Training talents (never below 1). */
  w.evolveLevel = h => { const e = nextStep(h); return e ? Math.max(1, (e.level || 1) + w.ownerOf(h).gs.evolveLevel) : null; };
  /* Relics get dearer with each one bought, per player, with no cap (relicPrice, js/content/match-relics.js). */
  w.relicCost = (p = ps[0]) => Math.max(1, Math.round(relicPrice(p.relicsBought) * p.gs.relicCost * w.fxm.relicCost));   /* Merchant talents make it cheaper, Hoarder dearer */
  /* Rerolling the relic offers: free while the player has rerolls (talents); after that it costs gold, a quarter of what the
     relic cost, one quarter more for every gold reroll of the same choice (400 gold relic: 100, 200, 300...); Merchant talents make it cheaper. */
  w.rerollCost = (p = ps[0]) => (!p.pick || p.pick.legendary || p.rerolls > 0 ? 0 : Math.max(1, Math.round(REROLL_GOLD * p.pick.paid * (1 + (p.pick.goldRerolls || 0)) * p.gs.rerollCost)));
  w.previewRange = (i, p = ps[0]) => resolve(HEROES[i].stats.range, 'range', p.mods, HEROES[i].tags);
  w.meter = createMeter(w.ev);
  w.ev.on('kill', ({ hero, enemy }) => {
    if (enemy.def.minion) return;   /* summoned: no gold, no XP, not a kill (the server counts only the wave's own enemies) */
    if (enemy.def.summoned) {          /* a boss from the shop: its prize instead, and not a kill either */
      payPrize(w, enemy);
      for (const h of w.heroes) gainXp(w, h, enemy.def.xp || 0);
      return;
    }
    const curse = (1 + CURSE.gold * cursesOn(w)) * w.fxm.killGold, greed = hero ? greedMult(w, hero) : 1;   /* a cursed wave pays more; Greed pays the hero's owner */
    for (const p of ps) {   /* every player is paid for every kill */
      const gold = Math.round((Math.round(p.gs.bounty * enemy.def.bounty) + bonusGold(w, p)) * curse * (hero && (hero.owner || 0) === p.i ? greed : 1));
      p.gold += gold; w.ev.emit('killGold', { player: p.i, gold });   /* for the HUD's "Kills +N" */
    }
    w.kills++;
    if (enemy.def.boss) w.bossKills++;   /* each boss defeated guarantees an item at the end of the match (finish_run) */
    for (const h of w.heroes) gainXp(w, h, (enemy.def.xp || 0) * w.fxm.xp * (enemy.def.boss && w.ownerOf(h).gs.bossXp > 0 ? 2 : 1));   /* every hero on the field learns from every kill; Trophy Hunter: bosses twice */
  });
  attachUpgrades(w);
  attachProcs(w);
  w.statsFor = h => statsFor(w, h);
  w.addBuff = (h, id, name, mods, seconds, by) => addBuff(w, h, id, name, mods, seconds, by);
  w.erupt = h => erupt(w, h);   /* Naturist Druid's spikes */
  /* A boss that gets through on the last wave ends the run: a level is only won by beating its final boss. */
  w.ev.on('escape', ({ enemy }) => {
    {
      let lost = enemy.def.leak * w.fxm.leak;
      if (lost > 0 && !w.refunded && w.players.some(p => p.gs.lifeRefund > 0)) { w.refunded = true; lost = Math.max(0, lost - 1); w.ev.emit('lifeRefund', {}); }   /* Second Chance */
      w.lives = Math.max(0, w.lives - lost);
    }
    if (enemy.prize) { enemy.prize.lost = true; payPrize(w, enemy); }
    if (w.lives <= 0 || (enemy.def.boss && !enemy.def.summoned && w.wave >= w.maxWave)) endRun(w, false);
  });
  /* Starting relics count as if picked before the first wave (same effect as the choose command). */
  for (const p of ps) for (const r of p.startRelics) {
    giveRelic(w, p, relicDef(r.name), r.ri, 1);
  }
  recalc(w);
  return w;
}

/* Prospector: each copy is a 25% (Common) to 100% (Epic) chance of +2 gold per kill. Copies add up; every full 100% is a
   sure +2, and the rest is a chance of 2 more. Uses its own random stream so it never changes combat rolls. */
export const BONUS_GOLD = 2;
function bonusGold(w, p) {
  const c = p.gs.bountyChance;
  if (!(c > 0)) return 0;
  const sure = Math.floor(c);
  return BONUS_GOLD * (sure + (w.rng.gold.next() < c - sure ? 1 : 0));
}

/* Central damage function: all damage ends here (already reduced by armor and resistances, see combat.js), so the meter,
   kills and gold hook in one place. Heroes attack through w.attack(); damage over time comes through w.dot().
   Curses make the enemy take more (damageTaken). quiet: damage passed on by an effect (the Witch Doctor's link), which
   must not set off the effects again. */
export function hit(w, hero, e, amount, type = 'physical', quiet = false) {
  if (e.dead || !(amount > 0) || isShielded(e)) return;
  amount *= damageTaken(e);
  if (e.taken) { e.taken[type] = (e.taken[type] || 0) + amount; if (e.ward && e.ward.type === type) amount *= e.ward.mult; }   /* the Warded boss */
  const dealt = Math.min(amount, e.hp);
  if (amount > e.hp) e.overkill = amount - Math.max(0, e.hp);   /* the extra damage of the killing hit (Judgement) */
  e.hp -= amount; if (hero) e.last = hero;
  if (hero) w.ev.emit('damage', { hero, enemy: e, amount: dealt, type, kind: w.hitKind || 'other', crit: !!w.hitCrit });   /* kind, crit: set by combat.js for the meter */
  if (!quiet && e.fx) for (const id in e.fx) { const f = EFFECT_HOOKS.damage[id]; if (f) f(w, hero, e, dealt, type, e.fx[id]); }
  if (e.hp <= 0 && !e.dead) {
    e.dead = true; w.ev.emit('kill', { hero: hero || e.last, enemy: e });
    if (e.fx) for (const id in e.fx) { const f = EFFECT_HOOKS.death[id]; if (f) f(w, e, e.fx[id]); }
  }
}

/* Timed buffs on a hero (Frenzy, Rally): { id, name, mods, t }. Giving a buff the hero already has refreshes it instead
   of stacking. Stats are recomputed when a buff starts or ends. */
/* by: the hero that gives it (default: the hero itself); its duration stat (the Duration relic) makes the buff last longer. */
export function addBuff(w, h, id, name, mods, seconds, by = h) {
  if (by && by.s && by.s.duration > 0) seconds *= by.s.duration;
  const list = (h.buffs ||= []), cur = list.find(b => b.id === id);
  if (cur) { cur.t = Math.max(cur.t, seconds); return; }
  list.push({ id, name, t: seconds, mods: mods.map(m => ({ ...m, scope: ['all'], source: name, ri: -5 })) });
  statsFor(w, h);
}
function tickBuffs(w, h, dt) {
  if (!h.buffs || !h.buffs.length) return;
  let changed = false, j = 0;
  for (const b of h.buffs) { if ((b.t -= dt) > 0) h.buffs[j++] = b; else changed = true; }
  h.buffs.length = j;
  if (changed) statsFor(w, h);
}

/* Recomputes cached numbers after anything that changes modifiers (relics, talents at start), for every player. */
export function recalc(w) {
  meltMods(w);   /* Melting pot: +1% damage a relic, as relics come and go */
  for (const p of w.players) {
    const m = p.mods;
    p.gs = {
      bounty: resolve(5, 'bounty', m), evolveCost: Math.max(0.25, resolve(1, 'evolveCost', m)),
      waveGold: resolve(1, 'waveGold', m), interest: resolve(0, 'interest', m), interestCap: resolve(0, 'interestCap', m),
      relicLuck: resolve(0, 'relicLuck', m), bountyChance: resolve(0, 'bountyChance', m),
      heroXp: Math.max(0, resolve(1, 'heroXp', m)),
      relicCost: Math.max(0.25, resolve(1, 'relicCost', m)), rerollCost: Math.max(0.1, resolve(1, 'rerollCost', m)),
      heroStartLevel: Math.max(0, Math.round(resolve(0, 'heroStartLevel', m))), evolveLevel: Math.min(0, Math.round(resolve(0, 'evolveLevel', m))),
      /* talent notables for the whole match (GLOBAL_EFFECTS in effect-stats.js) */
      bossInterest: resolve(0, 'bossInterest', m), betterOffer: resolve(0, 'betterOffer', m), waveReroll: resolve(0, 'waveReroll', m),
      freeEvolve: resolve(0, 'freeEvolve', m), bossXp: resolve(0, 'bossXp', m), lifeRefund: resolve(0, 'lifeRefund', m),
      /* match relics for the whole match (match-relics.js) */
      bountyBoard: resolve(0, 'bountyBoard', m)
    };
  }
  for (const h of w.heroes) statsFor(w, h);
}
/* A hero's stats: its owner's modifiers (talents, items, relics) plus its own (evolutions, level, timed buffs). */
export function statsFor(w, h) {
  const shared = w.players[h.owner || 0].mods;
  let own = h.lvlMods && h.lvlMods.length ? h.mods.concat(h.lvlMods) : h.mods;
  if (h.buffs && h.buffs.length) for (const b of h.buffs) own = own.concat(b.mods);
  const lg = legendMods(w, h);
  if (lg) own = own.concat(lg);
  const ley = leyMods(w, h);
  if (ley) own = own.concat(ley);
  if (h.preview) { h.pvMods = previewMods(h); own = own.concat(h.pvMods); }   /* a path's preview, at the hero's level */
  const all = own.length ? shared.concat(own) : shared;
  h.s = heroStats(h.def, all);
  if (h.preview) syncPreview(h, all);
  h.ms = h.def.tags.includes('minion') ? minionStats(h.s) : null;   /* its minion's stats (the wolf) */
  if (h.energy > h.s.energyMax) h.energy = h.s.energyMax;
  h.raw = h.s;                          /* its own stats; a Conduit moves some between heroes */
  if (hasConduit(w)) applyConduits(w);
  return h.s;
}

export function startWave(w) {
  w.wave++; w.waveT = 0; w.spawnLeft = w.fxm.half ? Math.ceil(waveCount(w.wave) / 2) : waveCount(w.wave);   /* Giants: half as many, twice as far apart */ w.spawnT = 0; w.phase = 'wave';
  for (const p of w.players) { p.ready = false; if (p.gs.waveReroll > 0 && p.rerolls < 1) p.rerolls = 1; }   /* Relic Hunter: a free reroll every wave */
  w.ev.emit('waveStart', { wave: w.wave });
}

/* What clearing the current wave pays a player, with the gold they have now: { gold (the wave's own pay), interest }.
   The HUD shows it before the wave ends (js/game/ui.js). */
export function wavePay(w, p) {
  if (w.fxm.noWaveGold) return { gold: 0, interest: 0 };   /* Blood money */
  let interest = Math.min(Math.floor(p.gs.interestCap + 1e-9), Math.floor(p.gold * p.gs.interest + 1e-9));   /* 1e-9: float noise */
  if (p.gs.bossInterest > 0 && isBossWave(w.wave, w.stage)) interest *= 2;   /* Compounding */
  return { gold: Math.round((15 + w.wave * 3) * p.gs.waveGold), interest };
}

function waveCleared(w) {
  for (const p of w.players) {   /* each player's own wave gold and interest */
    if (w.fxm.noWaveGold) continue;       /* Blood money */
    const { gold, interest } = wavePay(w, p), pay = gold + interest;
    p.gold += pay;
    w.ev.emit('wavePay', { player: p.i, gold: pay, interest });
  }
  for (const p of w.players) if (p.gs.bountyBoard > 0 && w.wave % PROC.bountyEvery === 0) p.gold += Math.round(w.relicCost(p) * p.gs.bountyBoard);   /* Bounty Board */
  for (const h of w.heroes) h.still = (h.still || 0) + 1;   /* Steady aim: waves without moving (commands.js settle starts again) */
  w.ev.emit('waveClear', { wave: w.wave });
  if (w.wave >= w.maxWave) { endRun(w, !w.stage.endless); return; }   /* endless is never won, only ended */
  w.phase = 'build'; w.autoT = 3;
  openVote(w);
  openLegendaries(w);
}

/* Ends the run. The 'end' event is sent only once the current step has fully finished (see step), so anything that
   saves the run on 'end' sees the final tick count, and replaying that log reaches exactly the same ending. */
export function endRun(w, won) {
  if (w.phase === 'over') return;
  w.phase = 'over'; w.won = won;
  for (const p of w.players) { p.picking = false; p.pick = null; }
  w.endPending = { won };
}

function flushEnd(w) { const e = w.endPending; w.endPending = null; w.ev.emit('end', e); }

/* Advances the game by one step. Returns false (and does nothing) while the game is over, or, solo, waiting on a relic
   choice (unless the player chose to keep playing while choosing: playOnPick). A co-op match never waits for one player.
   The next wave starts by itself when every player has Auto-start on (after the countdown). */
export function step(w) {
  if (w.endPending) flushEnd(w);   /* ended between steps (retire) */
  if (w.phase === 'over' || (!w.coop && ((w.picking && !w.playOnPick) || w.vote))) return false;
  if (w.phase === 'build' && !mapVoteOpen(w) && w.players.every(p => p.auto) && (w.autoT -= STEP) <= 0) startWave(w);
  if (w.phase === 'wave' && w.spawnLeft > 0 && (w.spawnT -= STEP) <= 0) {
    spawnEnemy(w, waveEnemyType(w.wave, w.spawnLeft, w.stage)); w.spawnLeft--; w.spawnT = spawnDelay(w.wave) * (w.fxm.half ? 2 : 1);
  }
  tickVote(w, STEP, recalc);
  updateMap(w, STEP);
  updateAbilities(w, STEP);
  updateEnemies(w, STEP);
  if (w.phase === 'wave') { w.waveT = (w.waveT || 0) + STEP; w.meter.addTime(STEP); }   /* the meter's damage per second */
  for (const h of w.heroes) {
    tickBuffs(w, h, STEP);
    if (h.s.focus > 0 || h.near) trackFocus(w, h, STEP);   /* Relentless */
    if (h.stun > 0) { h.stun -= STEP; continue; }   /* stunned by an enemy: it does nothing until it wears off */
    if (h.settle > 0) h.settle -= STEP;   /* just moved: resting before its next attack (shown on screen) */
    if (h.s.crowd > 0 && w.phase === 'wave') h.cd -= STEP * crowdHaste(w, h);   /* Thick of battle: attacks come sooner */
    if (h.s.energyPerSecond > 0 && w.phase === 'wave') gainEnergy(h, h.s.energyPerSecond * STEP);
    /* one attack, one critical roll (combat.js critMult): every enemy its swing hits and every projectile it fires share it */
    const shot0 = w.projs.length;
    w.attackRoll = {};
    BEHAVIORS[h.def.kind].update(w, h, STEP);
    for (let i = shot0; i < w.projs.length; i++) {
      const p = w.projs[i];
      if (!p.attackRoll) p.attackRoll = w.attackRoll;
      /* every shot (bolts of every caster, bottles, the Piercing shot, boomerangs, spinning blades, the Fusion orb; CRIT_AT_CAST) is critical or not from the moment
         they leave his hand (Dec 15: "they need crit variants", "now for crit"), so they can look it all the way: the same
         roll the first hit would make (combat.js rollAttack). A spinning blade keeps its roll for all its hits, as before. */
      if (p.owner === h && CRIT_AT_CAST.has(p.type) && p.crit === undefined) { const own = w.attackRoll; w.attackRoll = p.attackRoll; p.crit = rollAttack(w, h); w.attackRoll = own; }
    }
    w.attackRoll = null;
    if (h.preview) updatePreview(w, h, STEP);
    w.basicNow = null;   /* a basic attack's hits end with its hero's turn (ultimates.js) */
  }
  updateProjectiles(w, STEP);
  updateZones(w, STEP);
  sweep(w.enemies);
  if (w.phase === 'wave' && w.spawnLeft === 0 && !w.enemies.length) waveCleared(w);
  w.tick++;
  if (w.endPending) flushEnd(w);
  return true;
}

export const summary = w => ({ waves: w.wave, kills: w.kills, bosses: w.bossKills, won: w.won, over: w.phase === 'over', lives: w.lives, gold: w.gold, ticks: w.tick });

/* A player's view of the world, for the screen: the player's own fields (gold, relics, relic choice...) on top of the shared
   world (map, heroes, enemies, waves). Solo, player 1's view reads exactly like the world. */
export function playerView(w, i = 0) {
  const p = w.players[i] || w.players[0], own = new Set(PLAYER_FIELDS);
  return new Proxy(w, {
    get: (t, k) => (own.has(k) ? p[k] : k === 'me' ? p : k === 'relicCost' ? () => w.relicCost(p) : k === 'rerollCost' ? () => w.rerollCost(p) : k === 'wavePay' ? () => wavePay(w, p) : k === 'previewRange' ? hi => w.previewRange(hi, p)
      : k === 'unitOf' ? type => w.heroes.find(h => h.type === type && (h.owner || 0) === p.i) : k === 'mine' ? h => !!h && (h.owner || 0) === p.i : t[k]),
    set: (t, k, v) => { if (own.has(k)) p[k] = v; else t[k] = v; return true; }
  });
}
