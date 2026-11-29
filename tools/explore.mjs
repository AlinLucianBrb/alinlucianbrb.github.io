/* The explorer: a bot that tries everything. It plays matches through the same commands a player uses, making varied but
   legal choices (every command: placing, moving, evolving into any form, level-30 upgrades, relics with rerolls and
   banishes, legendaries, match effects and map votes, the shop's tiles, gamble and summoned bosses, Auto-start, co-op with
   2 to 4 players and leaving, endless and retiring), on every kind of level, with random talents and gear (with gems).
   It is not trying to win; it is a tester:
   - after every wave it checks the world: no error, every number a real number, no negative gold or lives, every relic
     owned once, energy within its bar, enemies where they can be;
   - at the end of each match it plays the match's log again (replay, and resume) and checks it ends in the same world;
   - it counts what came up, so the report lists what was never offered, taken or seen (a relic nobody was offered, a
     form never picked, an outcome that never happened, a command never used).
   Run: node tools/explore.mjs [matches=40] [seed=1] [--json]   (npm run explore). The tests run a short version. */
import { HEROES, STAGES, ENDLESS, COLS, ROWS, nextStep, HERO_LEVELS } from '../js/content/data.js';
import { TREES, TREE_ID, pathTo, pointsFor } from '../js/content/talents.js';
import { MATCH_RELICS, relicDef } from '../js/content/match-relics.js';
import { LEGENDARIES } from '../js/content/legendaries.js';
import { MATCH_EFFECTS } from '../js/content/match-effects.js';
import { MAP_EFFECTS } from '../js/content/map-effects.js';
import { OUTCOMES, TILE_EFFECTS } from '../js/content/shop.js';
import { UPGRADES } from '../js/content/upgrades.js';
import { GEM_TYPES, GEM_TYPE_IDS, SOCKETS } from '../js/content/gems.js';
import { createWorld, step } from '../js/engine/world.js';
import { apply, COMMANDS } from '../js/engine/commands.js';
import { exportLog, replay, resume } from '../js/engine/replay.js';
import { hashWorld } from '../js/engine/hash.js';
import { cloneWorld } from '../js/engine/snapshot.js';
import { gearFor, GEAR_TIERS } from './balance/gear.mjs';
import { spotsFor } from './balance/smart.mjs';

/* The explorer's own dice (seeded, so a run can be repeated). */
function dice(seed) {
  let s = (seed * 2654435761) >>> 0 || 1;
  const next = () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
  return { next, int: n => Math.floor(next() * n), pick: a => a[Math.floor(next() * a.length)], chance: p => next() < p };
}

/* What there is to cover, for the report. */
export function catalog() {
  const forms = HEROES.flatMap(h => h.evolutions.flatMap(s => s.choices.map(c => c.id)));
  return {
    commands: Object.keys(COMMANDS),
    relics: MATCH_RELICS.map(r => r.name),
    forms,
    upgrades: forms.flatMap(f => (UPGRADES[f] || []).map(u => f + ': ' + u.name)),
    legendaries: Object.keys(LEGENDARIES),
    effects: Object.keys(MATCH_EFFECTS),
    maps: Object.keys(MAP_EFFECTS),
    gamble: OUTCOMES.map(o => o.id),
    tiles: Object.keys(TILE_EFFECTS),
    ultimates: [...new Set(forms.map(f => HEROES.find(h => h.evolutions.some(s => s.choices.some(c => c.id === f))).id).concat(forms))]
  };
}
export const newCoverage = () => ({ matches: 0, waves: 0, ticks: 0, modes: {}, commands: {}, refused: {}, offered: {}, relics: {}, forms: {}, upgrades: {},
  legendaries: {}, legendOffered: {}, effects: {}, maps: {}, gamble: {}, tiles: {}, ultimates: {}, enemies: {}, ailments: {}, events: {}, problems: [] });
const bump = (o, k, n = 1) => { o[k] = (o[k] || 0) + n; };
/* Coverage-guided: mostly pick the option seen least so far (so a run reaches everything sooner), sometimes any. */
const fresh = (d, n, seen) => {
  if (n <= 0 || d.chance(0.25)) return d.int(Math.max(1, n));
  let best = [], low = Infinity;
  for (let i = 0; i < n; i++) { const c = seen(i) || 0; if (c < low) { low = c; best = [i]; } else if (c === low) best.push(i); }
  return d.pick(best);
};

/* Random talents for a player level: whole tracks in a random order, then single talents. */
function randomTalents(d, level) {
  const points = pointsFor(level), picked = new Set(), clusters = [...TREES[TREE_ID].clusters];
  for (let i = clusters.length - 1; i > 0; i--) { const j = d.int(i + 1); [clusters[i], clusters[j]] = [clusters[j], clusters[i]]; }
  for (const c of clusters) for (const n of c.nodes) {
    if (picked.size >= points) break;
    const way = pathTo(picked, n.id);
    if (way && picked.size + way.length <= points) for (const id of way) picked.add(id);
  }
  return [...picked];
}
/* Gear at a random tier, with random gems in some sockets. */
function randomGear(d, lineup, paths) {
  const gear = gearFor(lineup, d.pick(GEAR_TIERS), paths);
  for (const id in gear) for (const it of gear[id]) if (d.chance(0.5)) {
    it.ilvl = 1 + d.int(60);
    it.gems = Array.from({ length: SOCKETS }, () => { if (!d.chance(0.6)) return null; const type = d.pick(GEM_TYPE_IDS); return { type, stat: d.pick(GEM_TYPES[type].stats).stat, rarity: d.int(4), ilvl: 1 + d.int(60) }; });
  }
  return gear;
}
/* A match set-up: 1 to 4 players (co-op), a level (often an act 5 one for its map effects, sometimes endless). */
function setup(d, cov = newCoverage()) {
  const n = d.chance(0.6) ? 1 : 2 + d.int(3), endless = d.chance(0.2);
  const stage = endless ? d.pick(ENDLESS).n : d.chance(0.3) ? d.pick(STAGES.slice(-5)).n : d.pick(STAGES).n;
  const players = Array.from({ length: n }, () => {
    const lineup = [], formsOf = h => h.evolutions[0].choices.map(c => c.id);
    while (lineup.length < 3) {
      const left = HEROES.filter(h => !lineup.includes(h.id));
      lineup.push(left[fresh(d, left.length, i => Math.min(...formsOf(left[i]).map(f => cov.forms[f] || 0)))].id);
    }
    const paths = {};
    for (const id of lineup) if (d.chance(0.3)) { const fs = formsOf(HEROES.find(h => h.id === id)); paths[id] = fs[fresh(d, fs.length, i => cov.forms[fs[i]])]; }
    return { talents: randomTalents(d, 1 + d.int(100)), lineup, items: randomGear(d, lineup, paths), paths, shop: d.chance(0.85) };
  });
  return { seed: 1 + d.int(1e9), stage, matchEffects: d.chance(0.8), players };
}

/* The world is sound: real numbers, nothing negative that cannot be, every relic owned once. Returns what is wrong. */
export function checkWorld(w) {
  const bad = [], num = (v, what) => { if (typeof v !== 'number' || !Number.isFinite(v)) bad.push(what + ' is ' + v); };
  num(w.lives, 'lives'); if (w.lives < 0) bad.push('lives below 0');
  for (const p of w.players) {
    num(p.gold, 'player ' + p.i + ' gold'); if (p.gold < 0) bad.push('player ' + p.i + ' gold ' + p.gold);
    const names = p.relics.map(r => r.name).filter(n => relicDef(n) && relicDef(n).match);   /* Legendary relics: never twice (stat relics stack) */
    if (new Set(names).size !== names.length) bad.push('player ' + p.i + ' owns a Legendary relic twice: ' + names.join(', '));
    for (const k in p.gs) num(p.gs[k], 'player ' + p.i + ' ' + k);
  }
  for (const h of w.heroes) {
    const who = h.def.name + ' #' + h.id;
    for (const k in h.s) if (typeof h.s[k] === 'number' && !Number.isFinite(h.s[k])) bad.push(who + ' ' + k + ' is ' + h.s[k]);
    num(h.x, who + ' x'); num(h.y, who + ' y'); num(h.energy, who + ' energy'); num(h.level, who + ' level');
    if (h.energy < -1e-9 || h.energy > h.s.energyMax + 1e-6) bad.push(who + ' energy ' + h.energy + ' of ' + h.s.energyMax);
    if (h.level < 1 || h.level > HERO_LEVELS.max) bad.push(who + ' level ' + h.level);
    if (h.cx < 0 || h.cy < 0 || h.cx >= COLS || h.cy >= ROWS) bad.push(who + ' off the map');
  }
  for (const e of w.enemies) { num(e.hp, e.type + ' hp'); num(e.x, e.type + ' x'); num(e.y, e.type + ' y'); if (!(e.max > 0)) bad.push(e.type + ' max life ' + e.max); }
  return bad;
}

/* One match. Returns the coverage it added to `cov`. */
export function exploreMatch(cfg, d, cov = newCoverage(), { maxTicks = 60 * 60 * 40, every = 20 } = {}) {
  const w = createWorld(cfg), coop = cfg.players.length > 1, me = { stage: cfg.stage, players: cfg.players.length };
  const problem = (what, extra = {}) => cov.problems.push({ what, stage: cfg.stage, seed: cfg.seed, players: cfg.players.length, wave: w.wave, tick: w.tick, ...extra });
  cov.matches++; bump(cov.modes, w.stage.endless ? 'endless' : coop ? 'co-op ' + cfg.players.length : 'solo'); if (w.mapEffect) bump(cov.maps, w.mapEffect);
  w.ev.on('ultimate', ({ hero }) => { bump(cov.ultimates, hero.def.form || hero.base.id); });
  w.ev.on('evolve', ({ hero, evolution }) => { if (hero.tier >= 2) bump(cov.upgrades, hero.path[0] + ': ' + evolution.name); else bump(cov.forms, evolution.id); });
  w.ev.on('legendary', ({ id }) => bump(cov.legendaries, id));
  w.ev.on('effect', ({ id }) => { if (id && MATCH_EFFECTS[id]) bump(cov.effects, id); else if (id && MAP_EFFECTS[id]) bump(cov.maps, id); });
  w.ev.on('gamble', ({ result }) => bump(cov.gamble, result.id));
  w.ev.on('ailment', ({ id }) => bump(cov.ailments, id));
  for (const ev of ['summonBoss', 'lifeRefund', 'execute', 'gate', 'prize', 'levelUp', 'escape', 'heroStun']) w.ev.on(ev, () => bump(cov.events, ev));
  w.ev.on('waveClear', () => {
    cov.waves++;
    for (const b of checkWorld(w)) problem(b);
  });
  const act = (c, p) => {
    let r;
    try { r = apply(w, { ...c, p }); } catch (e) { problem('command ' + c.type + ' threw: ' + e.message, { cmd: c, stack: String(e.stack).split('\n').slice(0, 4).join(' | ') }); return { ok: false }; }
    if (r.ok) bump(cov.commands, c.type); else { cov.refused[c.type] ||= {}; bump(cov.refused[c.type], r.reason); }
    return r;
  };
  const free = () => { const out = []; for (let cx = 0; cx < COLS; cx++) for (let cy = 0; cy < ROWS; cy++) if (!w.pathSet.has(cx + ',' + cy) && !w.noBuild.has(cx + ',' + cy) && !w.heroes.some(h => h.cx === cx && h.cy === cy)) out.push([cx, cy]); return out; };

  /* What one player does now: a few things, each with some chance. */
  function play(p) {
    const pl = w.players[p];
    if (pl.left) return;
    if (pl.pick) {
      if (pl.pick.legendary) { const os = pl.pick.offers; for (const o of os) bump(cov.legendOffered, o.id); act({ type: 'choose', index: fresh(d, os.length, i => cov.legendaries[os[i].id]) }, p); return; }
      for (const o of pl.pick.offers) bump(cov.offered, o.relic.name);
      if (d.chance(0.2)) act({ type: 'reroll' }, p);
      if (d.chance(0.2)) act({ type: 'banish', index: d.int(pl.pick.offers.length) }, p);
      if (pl.pick) { const os = pl.pick.offers, k = fresh(d, os.length, i => os[i].relic && cov.relics[os[i].relic.name]); const name = pl.pick.offers[k] && pl.pick.offers[k].relic.name; if (act({ type: 'choose', index: k }, p).ok && name) bump(cov.relics, name); }
      return;
    }
    if (w.vote && !(w.vote.votes && p in w.vote.votes)) { const os = w.vote.offers; act({ type: 'vote', index: d.chance(0.15) ? -1 : fresh(d, os.length, i => (w.vote.kind === 'map' ? cov.maps : cov.effects)[os[i]]) }, p); }
    for (const id of pl.lineup) if (!w.heroes.some(h => h.base.id === id && (h.owner || 0) === p)) {
      const spots = d.chance(0.7) ? spotsFor(w, 120).map(s => [s.cx, s.cy]) : free();
      if (spots.length) act({ type: 'place', hero: id, cx: spots[0][0], cy: spots[0][1] }, p);
    }
    const mine = w.heroes.filter(h => (h.owner || 0) === p && !h.echoOf);
    for (const h of mine) { const st = nextStep(h); if (st && h.level >= w.evolveLevel(h) && pl.gold >= w.evolveCost(h)) act({ type: 'evolve', id: h.id, choice: fresh(d, st.choices.length, i => st.upgrade ? cov.upgrades[h.path[0] + ': ' + st.choices[i].name] : cov.forms[st.choices[i].id]) }, p); }
    if (mine.length && d.chance(0.04)) { const f = free(), t = d.pick(f.length ? f : [[0, 0]]); act({ type: 'move', id: d.pick(mine).id, cx: t[0], cy: t[1] }, p); }
    if (mine.length > 1 && d.chance(0.02)) { const [a, b] = [d.pick(mine), d.pick(mine)]; act({ type: 'move', id: a.id, cx: b.cx, cy: b.cy }, p); }   /* a swap */
    if (d.chance(0.35)) act({ type: 'buyRelic' }, p);
    if (pl.shop) {
      if (d.chance(0.05)) { const f = free(); if (f.length) { const t = d.pick(f); act({ type: 'buyTile', effect: d.pick(Object.keys(TILE_EFFECTS)), cx: t[0], cy: t[1] }, p); } }
      const mineT = w.tiles.filter(t => t.owner === p);
      if (mineT.length && d.chance(0.05)) { const t = d.pick(mineT); act({ type: 'upgradeTile', cx: t.cx, cy: t.cy }, p); }
      if (d.chance(0.06)) act({ type: 'gamble' }, p);
      if (w.phase === 'wave' && d.chance(0.02)) act({ type: 'summonBoss' }, p);
      for (const t of w.tiles) bump(cov.tiles, t.effect, 0);
    }
    if (d.chance(0.01)) act({ type: 'auto', on: d.chance(0.7) }, p);
    if (d.chance(0.005)) act({ type: 'playOnPick', on: d.chance(0.5) }, p);
    if (d.chance(0.003)) act({ type: 'teleport' }, p);   /* an unknown command: refused */
    if (coop && p > 0 && w.wave > 8 && d.chance(0.0008)) act({ type: 'leave' }, p);
    if (w.phase === 'build') act({ type: 'wave' }, p);
  }

  let stuck = 0, retired = false;
  const retireAt = w.stage.endless && !coop && d.chance(0.8) ? w.wave + 1 + d.int(4) : Infinity;   /* most solo endless runs retire */
  /* Copies of the match (snapshot.js) at two random moments: each must end exactly like the match itself. */
  const copyAt = [d.int(60 * 60 * 6), d.int(60 * 60 * 20)], copies = [];
  while (w.phase !== 'over' && w.tick < maxTicks) {
    if (copyAt.includes(w.tick)) try { copies.push(cloneWorld(w)); } catch (e) { problem('copying the match threw: ' + e.message, { stack: String(e.stack).split('\n').slice(0, 4).join(' | ') }); }
    if (w.tick % every === 0 || w.phase === 'build') for (let p = 0; p < w.players.length; p++) play(p);
    if (w.wave >= retireAt && w.phase !== 'over' && !retired) { retired = true; act({ type: 'retire' }, 0); }
    for (const e of w.enemies) bump(cov.enemies, e.type, 0);
    const t0 = w.tick;
    try { step(w); } catch (e) { problem('step threw: ' + e.message, { stack: String(e.stack).split('\n').slice(0, 4).join(' | ') }); break; }
    if (w.tick === t0) { if (++stuck > 600) { problem('the match stopped moving (phase ' + w.phase + ')'); break; } } else stuck = 0;
  }
  for (const e of w.enemies) bump(cov.enemies, e.type, 0);
  for (const t of w.tiles) bump(cov.tiles, t.effect);
  cov.ticks += w.tick;
  for (const b of checkWorld(w)) problem('at the end: ' + b);
  /* The log plays back to the same world. */
  try {
    const log = exportLog(w), h = hashWorld(w);
    const r = replay(log, { maxTicks: w.tick });
    if (hashWorld(r) !== h) problem('the replay ends differently (tick ' + r.tick + ' vs ' + w.tick + ')');
    if (w.phase !== 'over') { const s = resume(log); if (hashWorld(s) !== h) problem('resuming the run ends differently'); }
  } catch (e) { problem('replaying threw: ' + e.message, { stack: String(e.stack).split('\n').slice(0, 4).join(' | ') }); }
  for (const c of copies) try {
    const t0 = c.tick, cmds = w.log.commands.filter(x => x.t >= t0); let i = 0;
    while (c.tick < w.tick || i < cmds.length) {
      while (i < cmds.length && cmds[i].t <= c.tick) { const { t, ...cmd } = cmds[i++]; apply(c, cmd); }
      if (c.tick >= w.tick || (!step(c) && (i >= cmds.length || cmds[i].t > c.tick))) break;
    }
    cov.copies = (cov.copies || 0) + 1;
    if (hashWorld(c) !== hashWorld(w)) problem('a copy of the match (made at tick ' + t0 + ') ends differently');
  } catch (e) { problem('playing a copy on threw: ' + e.message, { stack: String(e.stack).split('\n').slice(0, 4).join(' | ') }); }
  return { cov, world: w, me };
}

/* Many matches. */
export function explore({ matches = 40, seed = 1, maxTicks, onMatch = null } = {}) {
  const d = dice(seed), cov = newCoverage();
  for (let i = 0; i < matches; i++) {
    const cfg = setup(d, cov), { world } = exploreMatch(cfg, d, cov, { maxTicks });
    if (onMatch) onMatch(i, cfg, world, cov);
  }
  return cov;
}

/* What never came up: { relics: [...], forms: [...], ... } (only the lists with something missing). */
export function missing(cov) {
  const cat = catalog(), out = {};
  const pairs = { commands: cov.commands, relics: cov.relics, forms: cov.forms, upgrades: cov.upgrades, legendaries: cov.legendaries, effects: cov.effects, maps: cov.maps, gamble: cov.gamble, tiles: cov.tiles, ultimates: cov.ultimates };
  for (const k in pairs) { const miss = cat[k].filter(x => !pairs[k][x]); if (miss.length) out[k] = miss; }
  const never = cat.relics.filter(x => !cov.offered[x]); if (never.length) out.neverOffered = never;
  return out;
}

export function report(cov) {
  const cat = catalog(), lines = [], pct = (k, o) => Math.round(100 * cat[k].filter(x => o[x]).length / cat[k].length) + '% (' + cat[k].filter(x => o[x]).length + '/' + cat[k].length + ')';
  lines.push('Explorer: ' + cov.matches + ' matches (' + Object.entries(cov.modes).map(([k, v]) => v + ' ' + k).join(', ') + '), ' + cov.waves + ' waves, ' + Math.round(cov.ticks / 3600) + ' game minutes');
  lines.push('Copies of a match played on: ' + (cov.copies || 0));
  lines.push('', 'Problems: ' + (cov.problems.length ? cov.problems.length : 'none'));
  const seen = new Map(); for (const p of cov.problems) { const k = p.what.replace(/#\d+/g, '#').replace(/-?\d+(\.\d+)?(e[-+]?\d+)?/g, 'N'); if (!seen.has(k)) seen.set(k, { n: 0, first: p }); seen.get(k).n++; }
  for (const [, { n, first }] of seen) lines.push('  ' + n + 'x ' + first.what + '  [stage ' + first.stage + ', seed ' + first.seed + ', ' + first.players + ' player(s), wave ' + first.wave + ']' + (first.stack ? '\n      ' + first.stack : ''));
  lines.push('', 'Covered:');
  for (const [k, o] of [['commands', cov.commands], ['relics', cov.relics], ['forms', cov.forms], ['upgrades', cov.upgrades], ['legendaries', cov.legendaries], ['effects', cov.effects], ['maps', cov.maps], ['gamble', cov.gamble], ['tiles', cov.tiles], ['ultimates', cov.ultimates]])
    lines.push('  ' + k.padEnd(12) + pct(k, o));
  lines.push('  ' + 'offered'.padEnd(12) + pct('relics', cov.offered));
  const miss = missing(cov);
  if (Object.keys(miss).length) { lines.push('', 'Never came up:'); for (const k in miss) lines.push('  ' + k + ': ' + miss[k].join(', ')); }
  const refused = Object.entries(cov.refused).map(([c, rs]) => c + ' (' + Object.entries(rs).map(([r, n]) => r + ' ' + n).join(', ') + ')');
  lines.push('', 'Refused commands (expected: the explorer tries things that are not allowed): ' + refused.join('; '));
  lines.push('Ailments seen: ' + Object.keys(cov.ailments).join(', '), 'Events: ' + Object.entries(cov.events).map(([k, v]) => k + ' ' + v).join(', '), 'Enemy kinds seen: ' + Object.keys(cov.enemies).length);
  return lines.join('\n');
}

if (import.meta.url === 'file://' + (process.argv[1] || '').replace(/\\/g, '/').replace(/^([A-Za-z]):/, '/$1:') || process.argv[1]?.endsWith('explore.mjs')) {
  const args = process.argv.slice(2).filter(a => !a.startsWith('--')), json = process.argv.includes('--json');
  const n = +(args[0] || 40), seed = +(args[1] || 1), t0 = Date.now();
  const cov = explore({ matches: n, seed, onMatch: (i, cfg, w) => { if (!json) process.stdout.write('\r' + (i + 1) + '/' + n + ' matches, last: stage ' + cfg.stage + ', ' + cfg.players.length + ' player(s), wave ' + w.wave + '      '); } });
  if (json) console.log(JSON.stringify(cov));
  else console.log('\n' + report(cov) + '\n(' + Math.round((Date.now() - t0) / 1000) + ' s)');
}
