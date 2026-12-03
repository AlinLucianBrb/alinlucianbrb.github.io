/* How the smart bot decides, the way a good player would:
   - where to stand: free tiles ranked by how much path the hero covers from there with its real range; path the heroes
     already placed cover counts less (each extra hero on a stretch adds less), so the team spreads along the path and
     no hero is left where the others have already killed everything (heroes that may stand on the path, the Archangel
     and the Crusader, can take path tiles too); never a tile the map does not allow building on (w.noBuild). Grouping
     every hero where it covers the most helped on level 5-5 but lost on other levels (benchmark 99.0 against 101.1), and
     trying the spread, grouped and in-between tiles ahead in copies lost too (90.5 against 93.7 on the quick benchmark):
     a short look ahead cannot tell which placement pays off late in the match;
   - which relic: a match relic by what it does for this team (matchRelicValue: an element's relic by the share of the damage
     of that element, a placement relic by where the heroes stand); gold relics by the relics their gold will buy at the
     prices still to come (goldRelicValue: early copies pay, late ones do not), extra lives only once lives are being lost,
     energy and duration by how much they raise the stat; an old stat
     relic (starting relics) by how much it raises the team's damage per second (power()); a poor offer is rerolled while
     rerolls are free or cheap, and a relic that does nothing for the team is banished while there are banishes; with look
     ahead, the offers are also tried in copies, but only while lives are being lost (LOOKAHEAD.calmWaves): when the team
     kills everything as it comes, every copy deals the same damage and the pick was close to random (Dec 1: quick
     benchmark 103.4 to 108.7);
   - legendaries and match effects by what they do for the team (legendaryValue, effectValue), none when every effect hurts;
     with look ahead, tried in copies too, again only while lives are being lost (Dec 1: quick benchmark 112.0 to 114.2);
   - the shop (when the player has it): a Greed tile under the hero that kills the most, upgraded when gold is plentiful,
     and a summoned boss when the last waves cost no lives and a copy that summons it ends better (LOOKAHEAD.summonSeconds;
     summoning whenever things were calm lost runs: the benchmark went from 94.5 to 101.1 with this); a gamble when it is
     the cheaper way to a relic (GAMBLE_PER_RELIC in tools/bot.mjs) and nothing got through last wave;
   - which form (and which level-30 upgrade): a look ahead. The match is copied (cloneWorld), each copy evolves the hero
     into one form and plays on through the next boss wave (if one comes within LOOKAHEAD.bossWithin waves) or for
     LOOKAHEAD.seconds, with LOOKAHEAD.placeStress times the enemy health so a stronger form shows (Dec 1: quick benchmark
     108.7 to 112.0); the copy that lost the fewest lives, killed its boss and dealt the most damage (damage to bosses
     counting LOOKAHEAD.bossWeight times) wins, so a form that clears crowds but cannot kill bosses is not picked;
   - after an evolution changes a hero's range, it moves to a better tile if one is clearly better and, with look ahead,
     a copy that moves does better than one that stays (movePays, with tougher enemies: LOOKAHEAD.placeStress times the
     health, so the damage dealt shows how long the heroes reach them; quick benchmark 93.7 to 94.3);
   - two damage heroes trade tiles when that raises their damage (swapPair): the shortest range is placed first, which
     used to leave a long-range carry the worst tile (Dec 1);
   - supports stand where they help the others, not where they cover the most path: a curse aura (Occult) and the
     Inquisitor (whose Verdict stacks pay off only when the others hit the same enemies) where the other heroes' ranges
     overlap the path inside theirs, a blessing aura (Incantation) and the forms that help the heroes
     around them (Gospel's energy) among as many heroes as possible; they are checked again after every evolution, since
     the others move too. */
import { T, COLS, ROWS, RARITIES, nextStep } from '../../js/content/data.js';
import { cloneWorld } from '../../js/engine/snapshot.js';
import { step } from '../../js/engine/world.js';
import { apply, relicPool } from '../../js/engine/commands.js';
import { affected } from '../../js/engine/stats.js';
import { isBossWave, waveCount } from '../../js/engine/enemies.js';
import { relicPrice, tierOdds } from '../../js/content/match-relics.js';
import { MATCH_EFFECTS } from '../../js/content/match-effects.js';

/* Dec 2: every look ahead a quarter as long as before (seconds 60, summon 120, form 150, boss 420...), Alin's choice for
   quicker balance tests: the benchmark ran 2.8 times faster and scored about 2 points lower (-3.4 and -0.4 on the two seed
   sets; half as long scored the same in half the time). Balance numbers from this bot may need about 5% of slack. */
export const LOOKAHEAD = { seconds: 15, bossWithin: 5, bossWeight: 3, maxSeconds: 105, summonSeconds: 30, moveSeconds: 25, placeStress: 3, calmWaves: 3, formSeconds: 40, firstSeconds: 25 };

/* Free tiles for a hero, best first: { cx, cy, score }. def decides whether path tiles are allowed. */
export function spotsFor(w, range, def = null) {
  const out = [], n = w.path.length, onPath = !!(def && (def.flying || def.onPath));
  const cells = w.path.map(([x, y], i) => { const px = (x + 0.5) * T, py = (y + 0.5) * T;
    const covered = w.heroes.filter(h => supportKind(h.def) !== 'team' && (h.x - px) ** 2 + (h.y - py) ** 2 <= h.s.range * h.s.range).length;   /* 'team' heroes (minions, links) kill little on their own: they do not count */
    return [px, py, (1 + 0.3 * i / n) / (1 + covered)]; });
  const taken = new Set(w.heroes.map(h => h.cx + ',' + h.cy).concat(w.zones.filter(z => z.blocks).map(z => z.cx + ',' + z.cy)));
  for (let cx = 0; cx < COLS; cx++) for (let cy = 0; cy < ROWS; cy++) {
    const key = cx + ',' + cy;
    if (taken.has(key) || (w.noBuild && w.noBuild.has(key)) || (w.pathSet.has(key) && !onPath)) continue;   /* no building on decorations */
    const px = (cx + 0.5) * T, py = (cy + 0.5) * T;
    let score = 0;
    for (const [x, y, wt] of cells) if ((x - px) ** 2 + (y - py) ** 2 <= range * range) score += wt;
    if (score) out.push({ cx, cy, score });
  }
  return out.sort((a, b) => b.score - a.score || a.cy - b.cy || a.cx - b.cx);
}
export function coverage(w, x, y, range) {
  let s = 0; const n = w.path.length;
  w.path.forEach(([cx, cy], i) => { if (((cx + 0.5) * T - x) ** 2 + ((cy + 0.5) * T - y) ** 2 <= range * range) s += 1 + 0.6 * i / n; });
  return s;
}

/* A hero's damage per second, roughly: a hit (with added damage, crits and some of its extra targets) times hits per second, times how
   much path it covers. Minion forms use their minion multiplier. Enough to compare one relic with another. */
export function dps(w, h) {
  const s = h.s, d = h.def;
  let hit = s.damage;
  for (const k in s) if (k.endsWith('Damage') && k !== 'critDamage' && !k.startsWith('minion')) hit += s[k] || 0;
  if (d.tags.includes('minion')) hit *= s.minionDamage || 1;
  const rate = (d.rate === 'castSpeed' ? s.castSpeed : s.speed) / Math.max(0.05, s.cooldown || 1);
  const crit = 1 + Math.min(1, s.critChance || 0) * ((s.critDamage || 1.5) - 1);
  return hit * rate * crit * (1 + 0.35 * (Math.max(1, s.targets || 1) - 1)) * Math.sqrt(1 + coverage(w, h.x, h.y, s.range));   /* extra targets: often there is no second enemy in range */
}
export const power = (w, p = w.players[0]) => w.heroes.filter(h => (h.owner || 0) === p.i).reduce((a, h) => a + dps(w, h), 0);

/* ---- Match relics, legendaries and match effects: what each is worth to this team now, in "percent of the team's damage"
   (gold and lives are turned into the same scale). Rough on purpose: enough to tell a relic that fits the build from one that
   does nothing for it. ---- */
const START = new WeakMap();   /* the lives a run started with (livesLost) */
export const noteStart = w => { if (!START.has(w)) START.set(w, w.lives); };
export const livesLost = w => Math.max(0, (START.get(w) ?? w.lives) - w.lives);
const mineOf = (w, p) => w.heroes.filter(h => (h.owner || 0) === p.i && !h.echoOf);
/* The share of the player's damage from heroes with any of these tags (0 to 1). */
export function share(w, p, tags) {
  const hs = mineOf(w, p), all = hs.reduce((a, h) => a + dps(w, h), 0) || 1;
  return hs.filter(h => tags.some(t => h.def.tags.includes(t))).reduce((a, h) => a + dps(w, h), 0) / all;
}
const heroShare = (w, p, h) => { const all = mineOf(w, p).reduce((a, x) => a + dps(w, x), 0) || 1; return h ? dps(w, h) / all : 0; };
const AILMENT_TAGS = ['fire', 'cold', 'lightning', 'toxic', 'shadow'];
const tileDist = (a, b) => Math.max(Math.abs(a.cx - b.cx), Math.abs(a.cy - b.cy));
const avgCrit = (w, p) => { const hs = mineOf(w, p); return hs.length ? hs.reduce((a, h) => a + Math.min(1, h.s.critChance || 0), 0) / hs.length : 0; };

export function matchRelicValue(w, r, p = w.players[0]) {
  const hs = mineOf(w, p), n = Math.max(1, hs.length);
  switch (r.name) {
    case 'Spreading flames': return 25 * share(w, p, ['fire']);
    case 'Thunderhead': return 35 * share(w, p, ['lightning']);
    case 'Pestilence': return 20 * share(w, p, ['fire', 'toxic', 'shadow']);
    case 'Embers': { const c = avgCrit(w, p); return 100 * c * 0.5 * share(w, p, ['fire', 'toxic', 'shadow']); }
    case 'Precision': { const c = avgCrit(w, p), cd = 1.5, cc = Math.min(1, c + 0.25); return 100 * ((cc * cd + 1 - cc) / (c * cd + 1 - c) - 1); }
    case 'Far sight': return 14;
    case 'Thick of battle': return 15;
    case 'Charged strikes': return 8;
    case 'Conductor': return 60 * Math.min(share(w, p, ['fire']), share(w, p, ['lightning']));
    case 'Permafrost': return 15 * share(w, p, ['cold']);
    case 'Rot': return 30 * share(w, p, ['toxic']) * (share(w, p, ['shadow']) > 0 ? 1 : 0);
    case 'Cruel Streak': return 4 * 0.7 * AILMENT_TAGS.filter(t => share(w, p, [t]) > 0).length;
    case 'Hex Mark': return 12 * (n - 1) / n * 0.8;
    case 'Chain reaction': return 25 * avgCrit(w, p);
    case 'Momentum': return 7;
    case 'Opening Volley': return 8;
    case 'Rhythm': return 12;
    case 'Steady aim': return Math.min(14, 2 + (w.maxWave - w.wave) / 3);
    case 'Ricochet shot': return 14;
    case 'Lone wolf': return 100 * hs.filter(h => !hs.some(o => o !== h && tileDist(o, h) <= 3)).reduce((a, h) => a + heroShare(w, p, h), 0);
    case 'Brotherhood': return 25 * hs.reduce((a, h) => a + heroShare(w, p, h) * hs.filter(o => o !== h && tileDist(o, h) <= 1).length, 0);
    case 'Overflow': return 4 * (n - 1);
    case 'Afterglow': return 8;
    case 'Battery': return 5;
    case 'Encore': return 8;
    case 'Last stand': return 2 + 5 * livesLost(w);
    case 'Bounty Board': return 5 * (w.maxWave - w.wave) / 10;
    default: return 3;
  }
}
/* An ultimate relic (ids: form ids, js/content/legendaries.js): worth more for the hero that does more of the team's damage. */
export function legendaryValue(w, id, p = w.players[0]) {
  const h = mineOf(w, p).find(x => x.def.form === id);
  return h ? 8 + 30 * heroShare(w, p, h) : 0;
}
/* A match effect (js/content/match-effects.js); below 0 the bot votes for none. */
export function effectValue(w, id, p = w.players[0]) {
  const n = p.relics.length;
  switch (id) {
    case 'glass': return livesLost(w) <= 2 ? 25 : -10;
    case 'adrenaline': return 8;
    case 'giants': return 2;
    case 'bloodmoney': return -2;
    case 'finetaste': return 2;
    case 'hoarder': return Math.min(8, 2 * (w.maxWave - w.wave) / 10) - 2;
    case 'meltingpot': return 100 * MATCH_EFFECTS.meltingpot.perRelic * n - 12;   /* 6n - 12 at the old +6% */
    default: return 0;
  }
}

/* How much a stat goes up across the player's heroes with these modifiers (0.1: 10%). */
function statGain(w, p, mods, stat) {
  const sum = () => mineOf(w, p).reduce((a, h) => a + (h.s[stat] || 0), 0), before = sum();
  p.mods.push(...mods); for (const h of w.heroes) w.statsFor(h);
  const after = sum();
  p.mods.splice(p.mods.length - mods.length, mods.length); for (const h of w.heroes) w.statsFor(h);
  return before > 0 ? after / before - 1 : 0;
}
/* A gold relic: the gold it brings in the waves left, turned into relics at the price they will cost by then (relics get
   dearer as they are bought, js/content/match-relics.js), each worth RELIC_WORTH. Early copies pay for several relics,
   late ones for a fraction of one. */
export const RELIC_WORTH = 3;
export function goldRelicValue(w, name, m, p = w.players[0]) {
  const left = Math.max(0, w.maxWave - w.wave), mid = (w.wave + w.maxWave) / 2;
  if (!left) return 0;
  const perWave = name === 'Tax collector' ? 0.25 * m * (15 + 3 * mid)
    : name === 'Compound interest' ? Math.min(60 * m, 0.05 * m * Math.max(p.gold, w.relicCost(p)))
    : 0.25 * m * 2 * waveCount(Math.round(mid));   /* Prospector: a chance of +2 gold a kill */
  const n = p.relicsBought, later = n / Math.max(1, w.wave) * left;
  const price = w.relicCost(p) * relicPrice(n + later / 2) / relicPrice(n);
  return perWave * left / price * RELIC_WORTH;
}

/* An offer's worth to the bot right now. */
/* Four-leaf clover (relic luck): better offers on the relic buys still to come. A buy is worth its offer's average rarity
   (CLOVER.perRarity a rarity step) plus the chance of a Legendary relic times CLOVER.legendary (an Epic one when no Legendary
   relic is left to offer); the clover is worth how much that rises, times the buys left at the pace so far. */
export const CLOVER = { perRarity: 2, legendary: 15 };
export function cloverValue(w, luck, p = w.players[0]) {
  const left = (p.relicsBought + 1) / Math.max(1, w.wave) * Math.max(0, w.maxWave - w.wave);
  const legend = relicPool(w, p).length ? CLOVER.legendary : RARITIES[RARITIES.length - 1].mult * CLOVER.perRarity;
  const worth = l => { const t = tierOdds(l); return t.reduce((a, x, i) => a + x * (i < RARITIES.length ? RARITIES[i].mult * CLOVER.perRarity : legend), 0); };
  const now = p.gs.relicLuck || 0;
  return left * (worth(now + luck) - worth(now));
}
export function offerValue(w, o, p = w.players[0]) {
  if (o.relic && o.relic.match) return matchRelicValue(w, o.relic, p);
  const m = RARITIES[o.ri].mult, r = o.relic, left = Math.max(0, 1 - w.wave / w.maxWave);
  const a = affected(r, m, w.heroes);
  if (a.global) {
    switch (r.name) {
      case 'Reinforced gate': return (w.lives < 10 ? 6 : livesLost(w) > 0 ? 1.5 : 0.3) * m;   /* lives only matter once they are being lost */
      case 'Prospector': case 'Tax collector': case 'Compound interest': return goldRelicValue(w, r.name, m, p);
      case 'Four-leaf clover': return cloverValue(w, r.mods(m)[0].value, p);
      default: return m;
    }
  }
  /* hero relics: the team's damage with it, compared to without (the relic's modifiers added for a moment) */
  const before = power(w, p), mods = r.mods ? r.mods(m).map(x => ({ ...x, source: '(bot test)', ri: o.ri })) : [];
  p.mods.push(...mods); for (const h of w.heroes) w.statsFor(h);
  const after = power(w, p);
  p.mods.splice(p.mods.length - mods.length, mods.length); for (const h of w.heroes) w.statsFor(h);
  let v = before > 0 ? (after - before) / before * 100 : 0;
  /* ultimates sooner, longer effects: not in the damage estimate; worth a share of how much they raise the stat, so a
     tenth copy counts for less than the first */
  if (/energy/.test(r.desc(m))) v += 30 * statGain(w, p, mods, 'energyPerSecond');
  if (r.name === 'Duration') v += 20 * statGain(w, p, mods, 'duration');
  return v;
}

/* Look ahead: each try is played out in its own copy of the match (js/engine/snapshot.js) and scored. tries: functions
   (copy) => true when the try could be made. Each copy plays on (spend(copy) between waves) through the next boss wave if
   one comes within LOOKAHEAD.bossWithin waves (toBoss), else for `seconds`. The score: damage dealt (to bosses counting
   LOOKAHEAD.bossWeight times), minus 2000 a life lost, plus a killed boss, minus a boss that got through, minus a lost run.
   stress: enemies that spawn in the copies have that many times the health (movePays: so the damage dealt shows how long
   the heroes reach them, not how fast an easy wave dies).
   Returns { scores, dealt, lost } (dealt: each copy's plain damage, for turning scores into percents; lost: its lives lost). */
export function lookAhead(w, tries, spend, { seconds = LOOKAHEAD.seconds, toBoss = true, stress = 1 } = {}) {
  const scores = [], dealtBy = [], lostBy = [];
  for (const tryIt of tries) {
    const c = cloneWorld(w);
    if (stress !== 1) c.hpMult = (c.hpMult || 1) * stress;
    if (!tryIt(c)) { scores.push(-Infinity); dealtBy.push(0); lostBy.push(Infinity); continue; }
    if (c.phase === 'build' && !c.vote && !c.pick) apply(c, { type: 'wave' });
    let boss = 0, bossKilled = 0, bossLost = 0;
    c.ev.on('damage', ({ enemy, amount }) => { if (enemy.def.boss) boss += amount; });
    c.ev.on('kill', ({ enemy }) => { if (enemy.def.boss && !enemy.escaped) bossKilled++; });
    c.ev.on('escape', ({ enemy }) => { if (enemy.def.boss) bossLost++; });
    let target = null;
    if (toBoss) for (let k = c.wave; k <= Math.min(c.maxWave, c.wave + LOOKAHEAD.bossWithin); k++) if (isBossWave(k, c.stage)) { target = k; break; }
    const lives = c.lives, dealt = c.heroes.reduce((a, x) => a + x.dealt, 0), limit = (target ? LOOKAHEAD.maxSeconds : seconds) * 60;
    for (let t = 0; t < limit && c.phase !== 'over'; t++) {
      if (c.pick) apply(c, { type: 'choose', index: 0 });                                   /* a relic or legendary choice: the first */
      if (c.vote && !(0 in c.vote.votes)) apply(c, { type: 'vote', index: c.vote.kind === 'map' ? 0 : -1 });
      if (c.phase === 'build') { if (target && c.wave >= target) break; if (spend) spend(c); apply(c, { type: 'wave' }); }
      step(c);
    }
    const plain = c.heroes.reduce((a, x) => a + x.dealt, 0) - dealt;
    dealtBy.push(plain); lostBy.push(lives - c.lives);
    scores.push(plain + boss * (LOOKAHEAD.bossWeight - 1) - (lives - c.lives) * 2000
      + bossKilled * 1e5 - bossLost * 1e6 - (c.phase === 'over' && !c.won ? 1e9 : 0));
  }
  return { scores, dealt: dealtBy, lost: lostBy };
}
/* Scores as percents of the average damage of the tries (so they can be added to the long-term values of relics). */
export function asPercents({ scores, dealt }) {
  const ok = dealt.filter((d, i) => scores[i] > -Infinity), base = ok.reduce((a, d) => a + d, 0) / Math.max(1, ok.length);
  const mean = scores.filter(x => x > -Infinity).reduce((a, x) => a + x, 0) / Math.max(1, ok.length);
  return scores.map(x => (x === -Infinity ? -Infinity : base > 0 ? 100 * (x - mean) / base : 0));
}

/* Whether a move pays, by look ahead: a copy that stays and one that moves, with tougher enemies. */
export function movePays(w, h, to, spend) {
  const { scores } = lookAhead(w, [() => true, c => apply(c, { type: 'move', id: h.id, cx: to.cx, cy: to.cy }).ok], spend, { seconds: LOOKAHEAD.moveSeconds, toBoss: false, stress: LOOKAHEAD.placeStress });
  return scores[1] > scores[0];
}

/* The form (or level-30 upgrade) to evolve into, by look ahead. Returns the choice index. */
export function bestForm(w, h, spend) {
  const st = nextStep(h);
  if (!st || st.choices.length < 2) return 0;
  const { scores } = lookAhead(w, st.choices.map((_, i) => c => apply(c, { type: 'evolve', id: h.id, choice: i }).ok), spend, { stress: LOOKAHEAD.placeStress, seconds: LOOKAHEAD.formSeconds });
  return scores.indexOf(Math.max(...scores));
}

/* Relics whose worth is mostly later than a look ahead can see (gold, growing damage, risk): their long-term part, added to
   what the look ahead measured. */
export function longTerm(w, r, p = w.players[0]) {
  switch (r.name) {
    case 'Bounty Board': return matchRelicValue(w, r, p);
    default: return 0;
  }
}

/* Two of the player's damage heroes that should trade places: the bot places the shortest range first, so the hero that
   ends up dealing the most damage (often a long-range carry) can be left a corner tile. Returns [a, b] when swapping them
   raises the pair's damage (dps without its coverage part, times the root of the coverage at the new tile) by over 5%;
   supports are left where their own score put them. */
export function swapPair(w, p = w.players[0]) {
  const mine = w.heroes.filter(h => (h.owner || 0) === p.i && !h.echoOf && !supportKind(h.def));
  const at = (h, x, y) => dps(w, h) / Math.sqrt(1 + coverage(w, h.x, h.y, h.s.range)) * Math.sqrt(1 + coverage(w, x, y, h.s.range));
  let best = null, gain = 1.05;
  for (const a of mine) for (const b of mine) {
    if (a.id >= b.id) continue;
    const now = at(a, a.x, a.y) + at(b, b.x, b.y), then = at(a, b.x, b.y) + at(b, a.x, a.y);
    if (now > 0 && then / now > gain) { gain = then / now; best = [a, b]; }
  }
  return best;
}

/* After an evolution: a better tile for the new range, if it beats the current one by a fifth. */
export function betterSpot(w, h) {
  if (supportKind(h.def)) return betterSupportSpot(w, h);
  const here = coverage(w, h.x, h.y, h.s.range), best = spotsFor(w, h.s.range, h.def)[0];
  return best && best.score > here * 1.2 + 0.5 ? best : null;
}

/* What kind of help a form gives: 'curse' (enemies in its aura take more from everyone), 'allies' (heroes near it get
   faster or get energy), 'team' (ranged minions: the Summoner's imps go to its target, the Totemist's totems stand by it, so it fights
   best where the others already hit), or null. 'team' heroes are placed like a curse, and the spread rule does not count
   them as covering the path: it used to send them to the end of the path, where the others had killed everything (Dec 1:
   the Summoner did 0-1% of the damage there, 20% next to the others). Tried and left out (bot benchmark worse): the
   Witch Doctor (its links did as well on a tile of its own) and the Animalic Druid (its wolves fight by its side). */
export function supportKind(def) {
  if ((def.aura && def.aura.curse) || def.kind === 'verdict') return 'curse';   /* Hex, and the Inquisitor's Verdict stacks */
  if (def.tags.includes('minion') && !def.tags.includes('melee')) return 'team';   /* not the Animalic Druid: its wolves fight by its side */
  if ((def.aura && def.aura.bless) || def.kind === 'psalm') return 'allies';
  return null;
}
/* How much a support helps from (x, y): curse, path inside its range weighted by how many other heroes reach it; allies,
   other heroes inside its range (plus a little path, for the auras that also hurt enemies). */
export function supportScore(w, h, x, y) {
  const R2 = h.s.range * h.s.range, others = w.heroes.filter(o => o !== h);
  if (supportKind(h.def) === 'curse' || supportKind(h.def) === 'team') {
    let s = 0;
    for (const [cx, cy] of w.path) { const px = (cx + 0.5) * T, py = (cy + 0.5) * T;
      if ((px - x) ** 2 + (py - y) ** 2 > R2) continue;
      s += others.filter(o => (o.x - px) ** 2 + (o.y - py) ** 2 <= o.s.range * o.s.range).length; }
    return s;
  }
  const near = others.filter(o => (o.x - x) ** 2 + (o.y - y) ** 2 <= R2).length;
  return near * 10 + (h.def.aura ? coverage(w, x, y, h.s.range) * 0.5 : 0);
}
function betterSupportSpot(w, h) {
  const onPath = !!(h.def.flying || h.def.onPath), taken = new Set(w.heroes.map(o => o.cx + ',' + o.cy).concat(w.zones.filter(z => z.blocks).map(z => z.cx + ',' + z.cy)));
  const here = supportScore(w, h, h.x, h.y);
  let best = null;
  for (let cx = 0; cx < COLS; cx++) for (let cy = 0; cy < ROWS; cy++) {
    const key = cx + ',' + cy;
    if (taken.has(key) || (w.noBuild && w.noBuild.has(key)) || (w.pathSet.has(key) && !onPath)) continue;   /* no building on decorations */
    const sc = supportScore(w, h, (cx + 0.5) * T, (cy + 0.5) * T);
    if (!best || sc > best.score) best = { cx, cy, score: sc };
  }
  return best && best.score > here * 1.15 + 0.5 ? best : null;
}
