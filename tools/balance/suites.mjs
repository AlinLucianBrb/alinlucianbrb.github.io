/* The balance experiments: each suite is a list of jobs (playRun options plus what the job is about). The runner
   (run.mjs) plays them all, analyze.mjs turns the results into the numbers the report shows.
   - forms:      every evolution form alone (levels 1 and 2), taken as an evolution path, at player level 30 with epic gear:
                 who holds up alone, who kills bosses;
   - comps:      every team of three different heroes with every combination of their forms (84 hero teams, 2268 form
                 teams) on level 5: how well each form's teams do against the average team, overall, next to strong
                 partners and next to weak ones (so supports, whose worth is in what they add to the others, are judged
                 fairly), the best and worst teams and pairs;
   - difficulty: every level at player levels 1, 10, 20 and 30 (gear growing with them: none, common, rare, epic) with three
                 different lineups: win rate, how far runs get, where they fail, leaks per wave;
   - relics:     every match relic, one at a time, given at the start to several teams it does something for,
                 the bot shopping as usual, against the same teams and seeds with no relic given, on level 5 (where runs
                 fail, so every relic shows in how far they get); the smart bot's picks in the other suites give pick rates;
   - gear:       player level x gear tier on level 4: how much talents and items each add;
   - skill:      every level (1 to 25) played by every team of three heroes (forms chosen on paper) by the weak, average
                 and strong bot, each with its own gear from the previous zone, against a target win rate per skill; then
                 the enemy health that would bring each level closest to the targets (see skill.mjs).
   seeds: how many runs per setting (more is steadier, slower); compSeeds: the same for the comps (one is already 2268
   games). quick: one seed and fewer settings (a sample of the teams). */
import { HEROES, STAGES, stageDef } from '../../js/content/data.js';
import { MATCH_RELICS } from '../../js/content/match-relics.js';
import { playedDef } from './gear.mjs';
import { affected } from '../../js/engine/stats.js';
import { kitOf } from '../../js/content/hero-kits.js';
import { skillJobs } from './skill.mjs';

export const LINEUPS = {
  classic: ['warrior', 'ranger', 'mage'],
  holy:    ['paladin', 'druid', 'warlock'],
  cunning: ['rogue', 'priest', 'shaman']
};
export const GEAR_BY_LEVEL = { 1: 'none', 10: 'common', 20: 'rare', 30: 'epic' };
/* The progression curve: the player level and gear a player usually has on reaching each level. Each level is tuned at
   its point here (tune.mjs), so that the weakest tenth of teams clears it about TARGET.weak % of the time and the
   strongest tenth about TARGET.strong %, the single worst and best team within TARGET.spread points of their tenth. */
export const PROGRESSION = { 1: { level: 1, gear: 'none' }, 2: { level: 5, gear: 'none' }, 3: { level: 10, gear: 'common' }, 4: { level: 20, gear: 'rare' }, 5: { level: 30, gear: 'epic' } };
/* exclude: forms whose teams are left out of the targets. Lunar Druid and Earthcaller slow and stun whole crowds, which
   helps the entire team more than any damage buff to the others can make up for; teams with them clear far more often. */
export const TARGET = { weak: 40, strong: 60, spread: 5, exclude: ['lunar', 'earthcaller'] };
/* Relics: each one in `comps` teams it does something for, `seeds` runs each, with and without it. */
export const RELIC_SETUP = { stage: 5, level: 10, gear: 'common', comps: 6, seeds: 2 };
/* Forms alone on two levels; every team on a harder one (hard enough that they do not all win). */
/* Forms alone: one hero on a level made for three, so at player level 30 with epic gear (lower, nearly every form loses). */
export const FORM_SETUP = { solo: [1, 2], level: 30, gear: 'epic' };
/* Teams on the last level, where even the best teams rarely win: a clean win is the top score, so on an easier level
   what a support adds to a strong team would be cut off. */
export const COMP_SETUP = { stage: 5, level: 10, gear: 'rare' };

/* Every team of three different heroes, with every combination of their forms: [{ heroes: [ids], forms: [ids] }]. */
export function formTeams() {
  const out = [];
  for (let i = 0; i < HEROES.length; i++) for (let j = i + 1; j < HEROES.length; j++) for (let k = j + 1; k < HEROES.length; k++) {
    const hs = [HEROES[i], HEROES[j], HEROES[k]], cs = hs.map(h => h.evolutions[0].choices.map(c => c.id));
    for (const a of cs[0]) for (const b of cs[1]) for (const c of cs[2]) out.push({ heroes: hs.map(h => h.id), forms: [a, b, c] });
  }
  return out;
}
/* Does a relic do anything for this team? The rules of the offers (needs: the team has every one of these tags; forms: one
   of these forms), then a hero of the types it works for (relics for everyone, and gold ones, always count). */
export function relicApplies(rel, team) {
  if (rel.lineup && !rel.lineup.some(id => team.heroes.includes(id))) return false;
  const defs = team.heroes.map((id, k) => playedDef(id, team.forms[k]));
  if (rel.needs && !rel.needs.every(t => defs.some(d => kitOf(d).has(t)))) return false;   /* as relicFits (commands.js) */
  if (rel.forms && !rel.forms.some(f => team.forms.includes(f))) return false;
  const a = affected(rel, 1, defs.map((def, k) => ({ type: k, def })));
  return a.global || a.types.size > 0;
}
/* A fixed shuffle, so the same teams are picked every run. */
function shuffled(list, seed = 7) {
  const a = [...list]; let x = seed;
  for (let i = a.length - 1; i > 0; i--) { x = (x * 1103515245 + 12345) % 2147483648; const j = x % (i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
/* The teams each relic is tested with: the first `n` of a fixed shuffle that it does something for. */
export function relicTeams(rel, n = RELIC_SETUP.comps) { return shuffled(formTeams()).filter(t => relicApplies(rel, t)).slice(0, n); }
export const GEAR_STAGE = 4;

/* The bot benchmark's runs (tools/bench.mjs): levels with the player level and gear a player usually
   has there (the progression carried on), the shop from act 3 and match effects from act 4, as in the game. */
export const BENCH_LEVELS = [
  { stage: 3, level: 8, gear: 'common' }, { stage: 5, level: 12, gear: 'common' },
  { stage: 8, level: 18, gear: 'rare' }, { stage: 10, level: 22, gear: 'rare' },
  { stage: 13, level: 28, gear: 'rare' }, { stage: 15, level: 32, gear: 'epic' },
  { stage: 18, level: 40, gear: 'epic' }, { stage: 20, level: 45, gear: 'epic' },
  { stage: 23, level: 55, gear: 'epic' }, { stage: 25, level: 60, gear: 'epic' }
];
export const BENCH_TEAMS = [
  ['warrior', 'ranger', 'mage'], ['paladin', 'druid', 'warlock'], ['rogue', 'priest', 'shaman'],
  ['warrior', 'mage', 'priest'], ['ranger', 'warlock', 'shaman'], ['rogue', 'druid', 'paladin']
];
export const BENCH_SEEDS = [11, 12];

export function benchJobs({ quick = false, seeds = BENCH_SEEDS, opt = {} } = {}) {
  const jobs = [];
  BENCH_LEVELS.forEach((L, li) => BENCH_TEAMS.forEach((team, ti) => {
    if (quick && (li + ti) % 2) return;
    for (const seed of quick ? seeds.slice(0, 1) : seeds) {
      const act = stageDef(L.stage).zone;
      jobs.push({ key: L.stage + '/' + team.join(',') + '/' + seed, stage: L.stage, team: team.join(','), seed,
        opts: { seed, stage: L.stage, lineup: team, level: L.level, gear: L.gear, shop: act >= 3, effects: act >= 4, ...opt } });
    }
  }));
  return jobs;
}

export function suites({ seeds = 3, quick = false, compSeeds = 1 } = {}) {
  const S = Array.from({ length: quick ? 1 : seeds }, (_, i) => i + 1), jobs = [];
  /* forms */
  for (const h of HEROES) for (const c of h.evolutions[0].choices) {
    for (const stage of quick ? [FORM_SETUP.solo[0]] : FORM_SETUP.solo) for (const seed of S)
      jobs.push({ suite: 'forms', mode: 'solo', hero: h.id, form: c.id, stage, seed, opts: { seed, stage, lineup: [h.id], level: FORM_SETUP.level, gear: FORM_SETUP.gear, form: c.id, paths: true } });
  }
  /* comps: every form team (quick: every 12th) */
  const C = COMP_SETUP, all = formTeams();
  for (const [n, t] of all.entries()) if (!quick || n % 12 === 0) for (let seed = 1; seed <= (quick ? 1 : compSeeds); seed++)
    jobs.push({ suite: 'comps', ids: t.heroes, forms: t.forms, seed, opts: { seed, stage: C.stage, lineup: t.heroes, level: C.level, gear: C.gear, form: t.forms.join(','), paths: true } });
  /* difficulty */
  for (const st of STAGES.filter(s => PROGRESSION[s.n])) for (const level of quick ? [10] : [1, 10, 20, 30])   /* the tuned zone */ for (const name of quick ? ['classic'] : Object.keys(LINEUPS)) for (const seed of S)
    jobs.push({ suite: 'difficulty', stage: st.n, level, lineup: name, seed, opts: { seed, stage: st.n, lineup: LINEUPS[name], level, gear: GEAR_BY_LEVEL[level] } });
  /* relics */
  const R = RELIC_SETUP;
  const RS = Array.from({ length: quick ? 1 : R.seeds }, (_, i) => i + 1), bases = new Map();
  const job = (relic, t, seed) => ({ suite: 'relics', relic, team: t.forms.join(','), ids: t.heroes, forms: t.forms, seed,
    opts: { seed, stage: R.stage, lineup: t.heroes, level: R.level, gear: R.gear, form: t.forms.join(','), paths: true, relics: true,
      startRelics: relic ? [{ name: relic, ri: 0 }] : [] } });
  for (const rel of MATCH_RELICS) for (const t of relicTeams(rel, quick ? 2 : R.comps)) for (const seed of RS) {
    jobs.push(job(rel.name, t, seed));
    const key = t.forms.join(',') + '#' + seed;
    if (!bases.has(key)) { bases.set(key, true); jobs.push(job(null, t, seed)); }   /* the same team and seed with no relic */
  }
  /* gear x talents */
  for (const level of quick ? [1, 30] : [1, 10, 20, 30]) for (const gear of quick ? ['none', 'epic'] : ['none', 'common', 'rare', 'epic']) for (const seed of S)
    jobs.push({ suite: 'gear', level, gear, seed, opts: { seed, stage: GEAR_STAGE, lineup: LINEUPS.classic, level, gear } });
  /* skill: every level x paper team x skill (skill.mjs); quick: every 6th team */
  jobs.push(...skillJobs({ quick }));
  return jobs;
}
