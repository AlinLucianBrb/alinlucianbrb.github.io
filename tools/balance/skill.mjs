/* The player-skill experiment: every level played by every team of three heroes (with forms that make sense on paper) at
   two skills, each with its own gear, against a target win rate (Dec 3, Alin: one target, 80% wins for the average bot; the
   bots are not built to match weak, average and strong players, so the 40/60/80% per skill and the weak bot were dropped). And, for each level, the enemy health that
   would bring it closest to the targets (suggested only: nothing in the game changes).

   - Skills (SKILLS in tools/bot.mjs): average (the smart bot by fixed values), strong (the smart bot trying its choices
     ahead; shown, no target). Target: SKILL_TARGET (AIM is the skill the health is set for).
   - Gear: five items of the skill's rarity (SKILL_RARITY: Common, Rare, Epic), with the bonuses that fit the hero
     (gear.mjs), at the item level the previous zone drops (itemLevelAt: its last level's; the first zone: level 1-1's).
   - Player level (talent points): the same for every skill, the account level of a player who beat every earlier level
     once (playerLevelAt, from the XP rules in js/content/rules.js).
   - Teams: all 84 teams of three different heroes, each with the form combination that sounds best on paper (paperTeams):
     forms whose debuffs open enemies to a teammate's damage type (the synergy ring, js/content/synergies.js), at most one
     support or semi-support, and something that hits groups.
   - Suggested health: on a sample of the teams (every SEARCH.every-th), the level is played again with its enemy health
     multiplied by other factors (searchHealth: a few rounds homing in on AIM's target), and fitScale picks the factor whose
     win rate comes closest to it. */
import { HEROES, STAGES } from '../../js/content/data.js';
import { ILVL } from '../../js/content/items.js';
import { ACCOUNT, xpNeed, runRewards, killCap } from '../../js/content/rules.js';
import { RING, RING_ALL, DEBUFF_FROM } from '../../js/content/synergies.js';
import { gearOf, playedDef } from './gear.mjs';
import { roleOf } from './roles.mjs';

export const SKILL_NAMES = ['average', 'strong'];
export const SKILL_TARGET = { average: 80, strong: null };
export const AIM = 'average';
/* Rarity index (js/content/data.js RARITIES: 0 Common, 1 Uncommon, 2 Rare, 3 Epic). */
export const SKILL_RARITY = { weak: 0, average: 2, strong: 3 };
export const SKILL_LEVELS = STAGES.filter(s => !s.endless).map(s => s.n);
/* The health search: every how many-th paper team it plays, the rounds, and when a level is close enough (AIM's win rate
   within `close` of its target). */
export const SEARCH = { every: 4, rounds: 3, close: 3, step: 1.6 };

/* The item level a player brings to a level: what the previous zone's last level drops (the first zone: level 1-1's). */
export function itemLevelAt(stage) {
  const z = STAGES[stage - 1].zone;
  if (z <= 1) return ILVL.perLevel;
  return ILVL.perLevel * Math.max(...STAGES.filter(s => !s.endless && s.zone === z - 1).map(s => s.n));
}
/* The account level of a player who beat every level before this one once (every enemy killed). */
export function playerLevelAt(stage) {
  let xp = 0;
  for (const s of STAGES) if (!s.endless && s.n < stage) xp += runRewards(s.waves, killCap(s.waves)).xp;
  let level = 1;
  while (level < ACCOUNT.maxLevel && xp >= xpNeed(level)) { xp -= xpNeed(level); level++; }
  return level;
}

/* ---- teams on paper ---- */
const ELEMENTS = Object.keys(RING);
const typesOf = m => playedDef(m.hero, m.form).tags.filter(t => ELEMENTS.includes(t));
const debuffsOf = m => Object.keys(DEBUFF_FROM).filter(d => DEBUFF_FROM[d].includes(m.form) || DEBUFF_FROM[d].includes(m.hero));
/* How good a team looks on paper: 2 for every hero whose debuffs open enemies to a teammate's damage type, minus 3 for
   every support or semi-support beyond the first (someone has to deal the damage), plus 1 if something hits groups. */
export function paperScore(team) {
  let links = 0;
  for (const a of team) for (const b of team) if (a !== b) { const ds = debuffsOf(a); if (ds.some(d => RING_ALL.includes(d)) || typesOf(b).some(t => RING[t].some(d => ds.includes(d)))) links++; }
  const helpers = team.filter(m => roleOf(m.form) !== 'damage').length;
  const groups = team.some(m => playedDef(m.hero, m.form).tags.some(t => t === 'area' || t === 'chain'));
  return 2 * links - 3 * Math.max(0, helpers - 1) + (groups ? 1 : 0);
}
/* Every team of three different heroes with its best form combination on paper (ties: the forms used least so far, so
   every form is tested). */
let paper = null;
export function paperTeams() {
  if (paper) return paper;
  paper = [];
  const H = HEROES, used = {};
  for (let i = 0; i < H.length; i++) for (let j = i + 1; j < H.length; j++) for (let k = j + 1; k < H.length; k++) {
    const heroes = [H[i], H[j], H[k]];
    let best = null, bs = -Infinity, bu = Infinity;
    for (const a of heroes[0].evolutions[0].choices) for (const b of heroes[1].evolutions[0].choices) for (const c of heroes[2].evolutions[0].choices) {
      const team = [a, b, c].map((f, n) => ({ hero: heroes[n].id, form: f.id })), s = paperScore(team), u = team.reduce((x, m) => x + (used[m.form] || 0), 0);
      if (s > bs || (s === bs && u < bu)) { bs = s; bu = u; best = team; }
    }
    for (const m of best) used[m.form] = (used[m.form] || 0) + 1;
    paper.push({ ids: best.map(m => m.hero), forms: best.map(m => m.form), score: bs });
  }
  return paper;
}

/* The jobs: each level x team x skill. scale multiplies the level's enemy health (the health search). */
export function skillJobs({ quick = false, teams = paperTeams(), stages = SKILL_LEVELS, scale = 1, seed = 1 } = {}) {
  const jobs = [], T = quick ? teams.filter((_, i) => i % 6 === 0) : teams;
  for (const stage of stages) {
    const st = STAGES[stage - 1], level = playerLevelAt(stage), ilvl = itemLevelAt(stage);
    for (const t of T) {
      const paths = Object.fromEntries(t.ids.map((id, n) => [id, t.forms[n]]));
      for (const skill of SKILL_NAMES) jobs.push({ suite: scale === 1 ? 'skill' : 'skillscale', skill, stage, scale, team: t.forms.join(','), ids: t.ids, forms: t.forms, seed,
        opts: { seed, stage, lineup: t.ids, level, items: gearOf(t.ids, SKILL_RARITY[skill], ilvl, paths), form: t.forms.join(','), paths: true, skill,
          shop: st.zone >= 3, effects: st.zone >= 4 },
        ...(scale !== 1 ? { overrides: { stages: { [stage]: { hpMult: +(st.hpMult * scale).toFixed(4) } } } } : {}) });
    }
  }
  return jobs;
}

/* Win rates by skill, in %, of a set of runs. */
export const winRates = rs => Object.fromEntries(SKILL_NAMES.map(k => { const a = rs.filter(r => r.skill === k); return [k, a.length ? 100 * a.filter(r => r.won).length / a.length : null]; }));
const meanWin = w => w[AIM] ?? 0;
const MEAN_TARGET = SKILL_TARGET[AIM];

/* The health factor that brings the win rates closest to the targets (least squares, skills with a target only), from measured points
   [{ scale, win: { weak, average, strong } }]: each skill's win rate is read between the measured factors (straight lines on
   a log scale), never beyond them. Returns { scale, predicted, error } or null. */
export function fitScale(points) {
  const P = points.filter(p => SKILL_NAMES.every(k => p.win[k] !== null)).sort((a, b) => a.scale - b.scale);
  if (!P.length) return null;
  const at = (k, s) => {
    if (s <= P[0].scale) return P[0].win[k];
    for (let i = 1; i < P.length; i++) if (s <= P[i].scale) { const a = P[i - 1], b = P[i], f = Math.log(s / a.scale) / Math.log(b.scale / a.scale); return a.win[k] + f * (b.win[k] - a.win[k]); }
    return P[P.length - 1].win[k];
  };
  let best = null;
  const lo = Math.log(P[0].scale), hi = Math.log(P[P.length - 1].scale), n = P.length > 1 ? 200 : 0;
  for (let i = 0; i <= n; i++) {
    const s = Math.exp(n ? lo + (hi - lo) * i / n : lo), predicted = Object.fromEntries(SKILL_NAMES.map(k => [k, at(k, s)]));
    const error = SKILL_NAMES.reduce((a, k) => a + (SKILL_TARGET[k] == null ? 0 : (predicted[k] - SKILL_TARGET[k]) ** 2), 0);
    if (!best || error < best.error - 1e-9) best = { scale: s, predicted, error };
  }
  return best;
}

/* The sample of teams the search plays, and its points for a level from runs at every factor. */
export const searchTeams = (teams = paperTeams(), quick = false) => teams.filter((_, i) => i % (quick ? 6 : SEARCH.every) === 0);
export function pointsFor(runs, stage, sample) {
  const keys = new Set(sample.map(t => t.forms.join(','))), by = new Map();
  for (const r of runs) if (r.stage === stage && keys.has(r.team) && (r.suite === 'skill' || r.suite === 'skillscale')) { const s = r.scale || 1; if (!by.has(s)) by.set(s, []); by.get(s).push(r); }
  return [...by].map(([scale, rs]) => ({ scale, win: winRates(rs), n: rs.length }));
}

/* The search: rounds of runs at new factors for every level not yet close to the targets. run(jobs) plays jobs and returns
   their results. Returns every run it played (suite 'skillscale'). */
export async function searchHealth(base, run, { quick = false, stages = SKILL_LEVELS, onRound = () => {} } = {}) {
  const sample = searchTeams(paperTeams(), quick), out = [];
  for (let round = 0; round < (quick ? 2 : SEARCH.rounds); round++) {
    const jobs = [];
    for (const stage of stages) {
      const pts = pointsFor([...base, ...out], stage, sample).map(p => ({ ...p, m: meanWin(p.win) }));
      if (!pts.length || pts.some(p => Math.abs(p.m - MEAN_TARGET) <= SEARCH.close)) continue;
      const easy = pts.filter(p => p.m > MEAN_TARGET).sort((a, b) => b.scale - a.scale)[0];   /* the hardest that is still too easy */
      const hard = pts.filter(p => p.m < MEAN_TARGET).sort((a, b) => a.scale - b.scale)[0];   /* the easiest that is still too hard */
      let next;
      if (easy && hard) {   /* between the two, where the line through them meets the target (log scale) */
        const f = (easy.m - MEAN_TARGET) / (easy.m - hard.m);
        next = Math.exp(Math.log(easy.scale) + f * (Math.log(hard.scale) - Math.log(easy.scale)));
      } else next = easy ? easy.scale * SEARCH.step : hard.scale / SEARCH.step;
      next = +next.toFixed(3);
      if (pts.some(p => Math.abs(p.scale - next) < 0.01)) continue;
      jobs.push(...skillJobs({ teams: sample, stages: [stage], scale: next }));
    }
    if (!jobs.length) break;
    onRound(round + 1, jobs.length);
    out.push(...await run(jobs));
  }
  return out;
}
