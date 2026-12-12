/* The balance bot: plays the game through the same commands a player uses, as a repeatable yardstick for balance ("how often
   does a good player win level 3 with these heroes?") and a source of long, realistic test runs. It places each hero on the
   best tile it can find, then spends gold on evolutions and relics. Three skills (SKILLS): 'strong' (the default) plays like
   a good player (tools/balance/smart.mjs) and tries its choices ahead in copies of the match; 'average' decides the same
   way but by the values in smart.mjs alone, without trying ahead; 'weak' is the first, plainer bot. The experiments and the HTML report built on it are
   in tools/balance/ (npm run balance:report). */
import { HEROES, RARITIES, stageDef, T, HERO_COST, nextStep } from '../js/content/data.js';
import { TREES, TREE_ID, pathTo, pointsFor, COMBAT_CLUSTERS, QOL_CLUSTERS } from '../js/content/talents.js';
import { createWorld, step, summary } from '../js/engine/world.js';
import { apply } from '../js/engine/commands.js';
import { exportLog } from '../js/engine/replay.js';
import { affected, heroStats } from '../js/engine/stats.js';
import { spotsFor, swapPair, movePays, offerValue, bestForm, betterSpot, supportKind, legendaryValue, effectValue, noteStart, livesLost, dps, lookAhead, asPercents, longTerm, LOOKAHEAD } from './balance/smart.mjs';
import { tileCost, gambleCost, gamblesLeft } from '../js/engine/shop.js';
import { TILES, OUTCOMES, JACKPOT } from '../js/content/shop.js';
import { gearFor, playedDef } from './balance/gear.mjs';
import { attach } from './balance/collect.mjs';

/* What a relic costs by gambling, in gambles' price: what a gamble loses on average (the jackpot pays some back) over the
   relics it gives on average (about 0.5 with the Dec 12 odds in js/content/shop.js: 1.4 before). */
const pct = id => (OUTCOMES.find(o => o.id === id) || { chance: 0 }).chance / 100;
export const GAMBLE_PER_RELIC = (1 - pct('jackpot') * JACKPOT) / (pct('relic') + 2 * pct('two'));

/* Lineups the bot can play with. */
export const STRATEGIES = {
  trio: ['warrior', 'ranger', 'mage'],
  warrior: ['warrior'],
  ranger: ['ranger'],
  mage: ['mage'],
  rogue: ['rogue'],
  rogue3: ['rogue', 'ranger', 'mage'],
  druid: ['druid'],
  druid3: ['druid', 'ranger', 'mage'],
  priest: ['priest'], priest3: ['priest', 'ranger', 'warrior'],
  warlock: ['warlock'], warlock3: ['warlock', 'ranger', 'warrior'],
  paladin: ['paladin'], paladin3: ['paladin', 'ranger', 'mage'],
  shaman: ['shaman'], shaman3: ['shaman', 'ranger', 'warrior']
};

/* Talents for a player of the given level: whole tracks (js/content/talents.js), first the combat tracks of the team's
   types (the more heroes of a type, the sooner: a fire team takes Fire, a team of melee heroes Melee), then Energy, then the
   quality-of-life tracks that help in a match (Training, Head Start, Merchant, Relics, Economy, Bounty), then the rest.
   paths: { hero: form } so a hero taken as a form counts that form's types too. */
const MATCH_QOL = ['training', 'headstart', 'merchant', 'relics', 'economy', 'bounty'];
export function talentsFor(level, strategy = 'trio', paths = {}, first = []) {
  const points = pointsFor(level), picked = new Set(), team = Array.isArray(strategy) ? strategy : STRATEGIES[strategy];
  const tags = team.map(id => new Set(playedDef(id, paths[id]).tags.concat(...HEROES.find(h => h.id === id).evolutions[0].choices.filter(c => c.id === paths[id]).map(c => c.tags || []))));
  const count = key => tags.filter(t => t.has(key)).length;
  const combat = COMBAT_CLUSTERS.filter(k => k !== 'energy' && count(k) > 0).sort((a, b) => count(b) - count(a));
  const order = [...new Set([...first, ...combat, 'energy', ...MATCH_QOL, ...QOL_CLUSTERS, ...COMBAT_CLUSTERS])];
  const clusters = TREES[TREE_ID].clusters;
  for (const key of order) {
    const cl = clusters.find(c => c.key === key); if (!cl) continue;
    for (const node of cl.nodes) {
      const way = pathTo(picked, node.id);
      if (!way || picked.size + way.length > points) continue;
      for (const id of way) picked.add(id);
    }
  }
  return [...picked];
}

function scoreOffer(w, o) {
  const m = RARITIES[o.ri].mult, a = affected(o.relic, m, w.heroes);
  if (a.global) return (o.relic.name === 'Reinforced gate' ? 2 : 1.5) * m;
  let n = 0; for (const c of a.types.values()) n += c;
  return n * 3 * m;
}

/* The bot's skills: how a weak, an average and a strong player decide. Benchmark (npm run bench, Nov 28): weak 93.1 (16 wins
   of 120), average 96.4 (31), strong 101.1 (45). */
export const SKILLS = {
  weak:    { smart: false, look: false, about: 'the first bot: the best tile once, the first form, relics by how many heroes they touch' },
  average: { smart: true, look: false, about: 'good tiles, forms tried ahead, relics, legendaries and effects by the values in smart.mjs' },
  strong:  { smart: true, look: true, about: 'as average, and every relic, legendary, match effect and summoned boss tried ahead' }
};
const SKILL_ALIAS = { smart: 'strong', simple: 'weak' };

/* Plays one run and returns { world, result, log, stage, strategy, level, maxWave, metrics }.
   lineup (or strategy, a name in STRATEGIES): the heroes. level: the player level (its talents, see talentsFor).
   skill: 'strong' (default), 'average' or 'weak' (SKILLS; the old names 'smart' and 'simple' are 'strong' and 'weak'). form: forms to take, by id, comma-separated ('firemage,hunter'); others are chosen by the
   skill. paths: true takes those forms as evolution paths before the match. gear: 'none', 'common', 'rare' or 'epic'
   (tools/balance/gear.mjs; items overrides it). relics: false buys none. startRelics: [{ name, ri }] given before wave 1.
   legendary: which legendary relic to take if offered (an id; null: the smart bot's pick, legendaryValue).
   effects: true turns on the match effects (votes at waves 15, 30 and 45; the smart bot votes by effectValue).
   shop: true opens the match shop (the smart bot buys Greed tiles; with look, it also summons a boss when trying it ahead
   shows it pays).
   look: the smart bot tries its relic, legendary and match effect choices ahead in copies of the match (default true;
   false: by the values in smart.mjs alone). lookSeconds: how long each try plays (60).
   prefer / avoid: relic names the smart bot always takes when offered / never takes (a plan, like a player's).
   talentsFirst: talent tracks (cluster keys) taken before the others. carryTile: the ground effect bought first ('auto': a Conduit when the teammates around are mostly supports, else Greed), under the
   hero that deals the most ('greed' or 'conduit'); the others get Greed.
   collect: true also returns the measurements of tools/balance/collect.mjs. talents: these talents instead of the ones the
   bot would take at  (to play a player's replay with the player's own talents). */
export function playRun({ seed = 1, stage = 1, strategy = 'trio', lineup = null, level = 1, relics = true, startRelics = [], items = null, gear = 'none',
  form = '', paths = false, legendary = null, skill = 'strong', collect = false, effects = false, shop = false, look = true, lookSeconds = LOOKAHEAD.seconds, maxTicks = 4000000, prefer = [], avoid = [], talentsFirst = [], carryTile = 'auto', talents = null } = {}) {
  const sk = SKILL_ALIAS[skill] || skill;
  if (!SKILLS[sk]) throw new Error('playRun: no skill ' + skill + ' (' + Object.keys(SKILLS).join(', ') + ')');
  const smart = SKILLS[sk].smart; look = look && SKILLS[sk].look;
  const wanted = String(form || '').split(',').filter(Boolean);
  const team = lineup || STRATEGIES[strategy];
  const way = {};
  if (paths) for (const id of team) { const c = HEROES.find(h => h.id === id).evolutions[0].choices.find(x => wanted.includes(x.id)); if (c) way[id] = c.id; }
  const w = createWorld({ seed, stage, talents: talents || talentsFor(level, team, way, talentsFirst), lineup: team, items: items || gearFor(team, gear, way), paths: way, relics: startRelics, shop, matchEffects: effects });
  noteStart(w);
  const rec = collect ? attach(w) : null;
  const rangeOf = id => heroStats(playedDef(id, way[id]), w.mods).range;
  /* Place the heroes, the shortest range first, so it gets the tiles right next to the path. Each costs HERO_COST gold:
     the first at the start, the others as soon as there is gold for them (before relics and evolutions). */
  const order = [...team].sort((a, b) => rangeOf(a) - rangeOf(b));
  const unplaced = g => order.filter(id => !g.heroes.some(h => h.base.id === id && (h.owner || 0) === 0));
  function placeNext(g) {
    for (const id of unplaced(g)) {
      if (g.gold < HERO_COST) return;
      const def = playedDef(id, way[id]);
      for (const s of (smart ? spotsFor(g, rangeOf(id), def) : simpleSpots(g, rangeOf(id)))) if (apply(g, { type: 'place', hero: id, cx: s.cx, cy: s.cy }).ok) { if (rec && g === w) rec.spend('hero', HERO_COST); break; }
    }
  }
  /* The first hero: the smart bot tries each one alone (at its first spot, LOOKAHEAD.firstSeconds) and starts with
     the one that holds best; the shortest range may be one that cannot hold the first waves alone (a Cold mage). */
  if (smart && order.length > 1) {
    const at = id => (spotsFor(w, rangeOf(id), playedDef(id, way[id]))[0]);
    const { scores } = lookAhead(w, order.map(id => c => { const s = at(id); return !!s && apply(c, { type: 'place', hero: id, cx: s.cx, cy: s.cy }).ok; }), () => {}, { seconds: LOOKAHEAD.firstSeconds, toBoss: false });
    const best = scores.indexOf(Math.max(...scores));
    if (best > 0) order.unshift(...order.splice(best, 1));
  }
  placeNext(w);
  const evolveCost = h => w.evolveCost(h);
  function spend(g = w) {
    placeNext(g);
    if (unplaced(g).length) return;   /* saving for the next hero */
    if (smart && g === w && g.phase === 'build') { const sw = swapPair(g); if (sw) apply(g, { type: 'move', id: sw[0].id, cx: sw[1].cx, cy: sw[1].cy }); }   /* the carry takes the best tile */
    for (const h of g.heroes) {
      const st = nextStep(h);
      if (!st || h.level < g.evolveLevel(h) || g.gold < g.evolveCost(h)) continue;
      let i = st.choices.findIndex(c => wanted.includes(c.id));
      if (i < 0 && h.preview) i = st.choices.findIndex(c => c.id === h.preview.form);
      if (i < 0 && st.upgrade && !smart) i = 0;
      if (i < 0) i = smart && g === w ? bestForm(w, h, spendSimple) : Math.max(0, st.choices.findIndex(c => !(c.aura && c.aura.harmless)));
      const gold = g.gold;
      if (apply(g, { type: 'evolve', id: h.id, choice: i }).ok && g === w) {
        if (rec) rec.spend('evolve', gold - g.gold);
        const to = smart && betterSpot(g, h);
        if (to && (!look || movePays(g, h, to, spendSimple))) apply(g, { type: 'move', id: h.id, cx: to.cx, cy: to.cy });
        /* the others moved or changed: supports find their best spot again */
        if (smart) for (const o of g.heroes) if (o !== h && o.tier > 0 && supportKind(o.def)) { const t = betterSpot(g, o); if (t) apply(g, { type: 'move', id: o.id, cx: t.cx, cy: t.cy }); }
      }
    }
    /* Relics: keep the gold an evolution coming up soon will need. */
    const soon = g.heroes.find(h => nextStep(h) && h.level >= g.evolveLevel(h) - (smart ? 2 : 0));
    const reserve = soon ? evolveCost(soon) : 0;
    /* the smart bot buys as long as it can afford one (one a second at most); the simple one stops at 12 */
    if (relics && (smart || g.relicsBought < 12) && g.gold >= g.relicCost() + (smart ? reserve : 0) && !(!smart && soon)) {
      const gold = g.gold;
      if (apply(g, { type: 'buyRelic' }).ok) {
        if (smart) pickRelic(g, reserve); else { let best = 0, bs = -Infinity; g.pick.offers.forEach((o, i) => { const v = scoreOffer(g, o); if (v > bs) { bs = v; best = i; } }); apply(g, { type: 'choose', index: best }); }
        if (rec && g === w) rec.spend('relic', gold - g.gold);
      }
    }
    if (smart && shop && g === w) shopping(g, reserve);
  }
  /* The smart bot's relic choice: banish what does nothing for the team (while there are banishes), reroll a poor offer
     (while rerolls are free, or cost little of the gold beyond what an evolution needs), then take the best. */
  function pickRelic(g, reserve) {
    const plan = (o, x) => (o.relic && prefer.includes(o.relic.name) ? x + 1e6 : o.relic && avoid.includes(o.relic.name) ? x - 1e6 : x);
    const values = () => g.pick.offers.map(o => plan(o, offerValue(g, o)));
    for (let k = 0; k < 4 && g.pick; k++) {
      const v = values(), worst = v.indexOf(Math.min(...v));
      if (g.banishes > 0 && v[worst] <= 0.5) { if (!apply(g, { type: 'banish', index: worst }).ok) break; continue; }
      const cost = g.rerollCost();
      if (Math.max(...v) < 5 && (g.rerolls > 0 || cost <= 0.25 * (g.gold - reserve))) { if (!apply(g, { type: 'reroll' }).ok) break; continue; }
      break;
    }
    let v = values();
    /* try each ahead (what it does now, plus the long-term part of gold and growing relics), only while lives are being lost:
       when the team kills everything as it comes, every copy deals the same damage and the look ahead picks at random */
    if (look && g === w && v.length > 1 && calm < LOOKAHEAD.calmWaves) {
      const ahead = asPercents(lookAhead(g, g.pick.offers.map((_, i) => c => apply(c, { type: 'choose', index: i }).ok), spendSimple, { seconds: lookSeconds, toBoss: false }));
      v = g.pick.offers.map((o, i) => plan(o, ahead[i] + (o.relic && o.relic.match ? longTerm(g, o.relic) : 0)));
    }
    v = g.pick.offers.map((o, i) => plan(o, v[i]));
    apply(g, { type: 'choose', index: v.indexOf(Math.max(...v)) });
  }
  /* The shop: a Greed tile under the hero that deals the most (more gold from its kills), upgraded when there is gold to
     spare; a summoned boss for its prize when the last waves cost no lives and trying it ahead shows it pays without costing
     a life (the prize is gold: a killed boss outscores a few lives in the look ahead, and a player would not trade them). */
  let calm = 0, lastLives = w.lives;
  w.ev.on('waveClear', () => { calm = w.lives === lastLives ? calm + 1 : 0; lastLives = w.lives; });
  /* The first ground effect, under the hero that deals the most: 'auto' (the default) a Conduit when the teammates on the
     tiles around it are mostly supports (a Conduit takes a share of their damage, attributes and crits, which a curse aura or
     an energy giver does not need: one carry, as a player builds it); else Greed. */
  function firstTile(g, carry) {
    if (carryTile !== 'auto') return carryTile;
    const around = g.heroes.filter(o => o !== carry && (o.owner || 0) === 0 && Math.max(Math.abs(o.cx - carry.cx), Math.abs(o.cy - carry.cy)) <= 1);
    const helpers = around.filter(o => supportKind(o.def)).length;
    return helpers >= 1 && helpers >= around.length - helpers ? 'conduit' : 'greed';
  }
  function shopping(g, reserve) {
    if (unplaced(g).length || g.wave < 2) return;
    const mine = g.heroes.filter(h => !h.echoOf).sort((a, b) => dps(g, b) - dps(g, a));
    const tiles = g.tiles.filter(t => t.owner === 0);
    const bare = mine.find(h => !tiles.some(t => t.cx === h.cx && t.cy === h.cy));
    if (bare && tiles.length < Math.min(TILES.max, mine.length) && g.gold >= tileCost(g, g.players[0]) + reserve) apply(g, { type: 'buyTile', effect: tiles.length ? 'greed' : firstTile(g, bare), cx: bare.cx, cy: bare.cy });
    const low = tiles.filter(t => t.level < TILES.levels).sort((a, b) => a.level - b.level)[0];
    if (low && g.gold >= TILES.upgrade[low.level - 1] + reserve)   /* after the relics: only gold a relic could not use */ apply(g, { type: 'upgradeTile', cx: low.cx, cy: low.cy });
    /* a gamble, when it is the cheaper way to a relic (GAMBLE_PER_RELIC gambles' price per relic) and nothing got through lately
       (a curse makes the next wave tougher) */
    const p = g.players[0];
    while (calm >= 1 && gamblesLeft(g, p) > 0 && GAMBLE_PER_RELIC * gambleCost(p) < g.relicCost() && g.gold >= gambleCost(p) + reserve)
      if (!apply(g, { type: 'gamble' }).ok) break;
    /* a summoned boss: tried ahead (LOOKAHEAD.summonSeconds), summoned only when the copy that did ends better; never without look */
    if (g.phase === 'wave' && calm >= 3 && livesLost(g) <= 2 && look && g === w) {
      const { scores, lost } = lookAhead(g, [() => true, c => apply(c, { type: 'summonBoss' }).ok], spendSimple, { seconds: LOOKAHEAD.summonSeconds, toBoss: false });
      if (scores[1] > scores[0] && lost[1] <= lost[0]) apply(g, { type: 'summonBoss' });
      calm = 0;
    }
  }
  /* What the copies in a look ahead do between waves: the simple rules, so the look ahead stays quick. */
  function spendSimple(g) {
    placeNext(g);
    for (const h of g.heroes) { const st = nextStep(h); if (st && h.level >= g.evolveLevel(h) && g.gold >= g.evolveCost(h)) apply(g, { type: 'evolve', id: h.id, choice: h.preview && !h.tier ? undefined : 0 }); }
  }
  while (w.phase !== 'over' && w.tick < maxTicks) {
    if (w.vote && !(0 in w.vote.votes)) apply(w, { type: 'vote', index: voteFor(w) });
    if (w.pick && w.pick.legendary) {
      const os = w.pick.offers, k = os.findIndex(o => o.id === legendary);
      const v = smart && look && k < 0 && calm < LOOKAHEAD.calmWaves ? lookAhead(w, os.map((_, i) => c => apply(c, { type: 'choose', index: i }).ok), spendSimple, { seconds: lookSeconds * 2, toBoss: false }).scores : os.map(o => legendaryValue(w, o.id));
      apply(w, { type: 'choose', index: k >= 0 ? k : smart ? v.indexOf(Math.max(...v)) : seed % os.length });
    }
    if (w.phase === 'build') { spend(); apply(w, { type: 'wave' }); }
    else if (w.tick % 60 === 0) spend();
    if (!step(w)) break;
    if (rec) rec.tick();
  }
  /* A vote: a map effect, the first offered; a match effect, the smart bot's best if it helps (none otherwise). */
  function voteFor(g) {
    if (g.vote.kind === 'map' || !smart) return g.vote.kind === 'map' ? 0 : -1;
    if (look && calm < LOOKAHEAD.calmWaves) {   /* each effect and none, tried ahead (only while lives are being lost, as for relics) */
      const idx = [...g.vote.offers.keys(), -1], { scores } = lookAhead(g, idx.map(i => c => apply(c, { type: 'vote', index: i }).ok), spendSimple, { seconds: lookSeconds * 2, toBoss: false });
      return idx[scores.indexOf(Math.max(...scores))];
    }
    const v = g.vote.offers.map(id => effectValue(g, id)), best = Math.max(...v);
    return best > 0 ? v.indexOf(best) : -1;
  }
  return { world: w, result: summary(w), log: exportLog(w), stage, strategy, lineup: team, level, maxWave: stageDef(stage).waves, metrics: rec ? rec.finish() : null };
}

/* The first bot's tiles: free tiles ranked by path covered (kept for skill: 'weak'). */
function simpleSpots(w, range) {
  const out = [], cells = w.path.map(([x, y], i) => [(x + 0.5) * T, (y + 0.5) * T, 1 + i / w.path.length]);
  for (let cx = 0; cx < 16; cx++) for (let cy = 0; cy < 10; cy++) {
    if (w.pathSet.has(cx + ',' + cy)) continue;
    const px = (cx + 0.5) * T, py = (cy + 0.5) * T;
    let score = 0;
    for (const [x, y, wt] of cells) if ((x - px) ** 2 + (y - py) ** 2 <= range * range) score += wt;
    if (score) out.push({ cx, cy, score });
  }
  return out.sort((a, b) => b.score - a.score);
}
