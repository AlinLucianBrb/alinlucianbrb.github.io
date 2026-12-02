/* The role tests: what each evolved form adds to a team, by its role (damage, support, control: `role` in
   js/content/legendaries.js). Every form joins the same two-hero teams (ROLE_PAIRS: two damage forms; each damage form is in
   one pair) and plays the same levels and seeds as the pair alone. A form skips the pairs that already have its hero.
   What it measures, averaged over the pairs, levels and seeds:
   - adds: how much further the team gets with the form than the pair alone (the benchmark's run score: cleared waves as a
     share of the level, 0 to 100, plus the lives kept on a win). The one number every role is judged by;
   - wins: the team's wins with the form, out of its runs;
   - share: the form's part of the team's damage (the carry test);
   - pair: the pair's damage with the form, against the pair alone, up to the last wave both cleared (the support test;
     damage dealt is capped by the enemies' health, so a form that kills a lot itself lowers it: read it next to `adds`);
   - held: the share of the enemies' time on the path that crowd control took from them, minus the pair's own (the control
     test; tools/balance/collect.mjs).
   The enemies have ROLE_HP times their usual health, so the teams do not all win and the scores do not bunch at the top.
   The climb test (--climb, Dec 2): "adds" bunches up (a team that already wins or already loses gets no credit for more
   power), so here the enemies grow CLIMB.growth times faster every wave and every team falls somewhere; how far it got (cleared
   waves, with the share of the last wave killed) says how much enemy health it can take. Per form:
   - power: how much more enemy health its teams took than the average form's, in the same pair, level and seed (so the
     pair, the map and the luck of the seed cancel out), as a percent: +20 means it holds 20% tougher enemies;
   - se: the standard error of that (its spread over the runs, divided by the root of their number);
   - capped: runs that reached the end of the level anyway (their power is then too low).
     node tools/roles.mjs                 every form (27 x up to 8 pairs x 3 levels x 2 seeds; about 20 minutes)
     --quick                              one level and one seed
     --only assassin,priest               only these forms (and the pairs alone)
     --hp 1.5                             another health multiplier
     --seeds 1,2,3,4                      other seeds (more seeds: steadier numbers, slower)
     --tune N                             N rounds of tuning: each round plays every form with the current table (FORM_TUNING
                                          for every form, and Hex for the Occult, whose aura deals no damage) and moves each
                                          form's number toward the average of the round (TUNE). Saves the table each round
                                          in tools/balance/out/role-tuning.json; --from that file goes on from it
     --climb                              the climb test instead (CLIMB); saves tools/balance/out/climb.json
     --forms lunar=0.25,alchemist=2       with --climb: try these FORM_TUNING numbers (times the form's damage per second)
     --workers N                          threads (default: every core)
   Saves tools/balance/out/roles.json (every run, and the table). */
import { cpus } from 'node:os';
import { mkdirSync, writeFileSync } from 'node:fs';
import { readFileSync, existsSync } from 'node:fs';
import { HEROES, STAGES, stageDef, FORM_TUNING } from '../js/content/data.js';
import { EFFECTS } from '../js/engine/effects.js';
import { LEGENDARIES } from '../js/content/legendaries.js';
import { runJobs } from './balance/run.mjs';
import { BENCH_LEVELS } from './balance/suites.mjs';
import { runScore } from './bench.mjs';

/* Two damage forms of different heroes each; every damage form once. */
export const ROLE_PAIRS = [
  ['berserker', 'firemage'], ['marksman', 'toxicologist'], ['boomeranger', 'summoner'], ['lightningmage', 'inquisitor'],
  ['assassin', 'lunar'], ['alchemist', 'witchdoctor'], ['animalic', 'heretic'], ['archangel', 'infernalist']
];
/* An early, a middle and a late level, at the player level and gear the benchmark gives them. */
export const ROLE_LEVELS = [5, 13, 23].map(n => BENCH_LEVELS.find(L => L.stage === n));
export const ROLE_SEEDS = [1, 2];
export const ROLE_HP = 1.5;
/* The climb test: enemy health growth per wave times CLIMB.growth (on top of the level's own), from the level's usual start. */
export const CLIMB = { growth: 1.05, hp: 1 };

const heroOf = form => HEROES.find(h => h.evolutions[0].choices.some(c => c.id === form)).id;
export const FORMS = HEROES.flatMap(h => h.evolutions[0].choices.map(c => c.id));
export const roleOf = form => (LEGENDARIES[form] && LEGENDARIES[form].role) || 'damage';

/* tune: { forms: { formId: FORM_TUNING number }, hex } tried in memory for every run (tools/balance/worker.mjs). */
export function roleJobs({ quick = false, only = null, hp = ROLE_HP, seeds: S = ROLE_SEEDS, tune = null, climb = false } = {}) {
  const levels = quick ? [ROLE_LEVELS[1]] : ROLE_LEVELS, seeds = quick ? S.slice(0, 1) : S, jobs = [];
  const job = (forms, pair, L, seed, form) => {
    const act = stageDef(L.stage).zone, st = STAGES.find(s => s.n === L.stage), base = st.hpMult;
    const stage = climb ? { hpMult: base * CLIMB.hp, growth: st.growth * CLIMB.growth } : { hpMult: base * hp };
    return { key: (form || '-') + '/' + pair.join('+') + '/' + L.stage + '/' + seed, form, pair: pair.join('+'), stage: L.stage, seed,
      opts: { seed, stage: L.stage, lineup: forms.map(heroOf), form: forms.join(','), paths: true, level: L.level, gear: L.gear, shop: act >= 3, effects: act >= 4 },
      overrides: { stages: { [L.stage]: stage }, ...(tune ? { forms: tune.forms, hex: tune.hex } : {}) } };
  };
  for (const pair of ROLE_PAIRS) for (const L of levels) for (const seed of seeds) {
    jobs.push(job(pair, pair, L, seed, null));
    for (const f of FORMS) {
      if (only && !only.includes(f)) continue;
      if (pair.some(p => heroOf(p) === heroOf(f))) continue;
      jobs.push(job([...pair, f], pair, L, seed, f));
    }
  }
  return jobs;
}

/* Per form: { form, role, n, adds, wins, share, pair, held }. */
export function roleTable(results) {
  const alone = new Map();
  for (const r of results) if (!r.form && !r.error) alone.set(r.pair + '/' + r.stage + '/' + r.seed, r);
  const dmg = (r, forms, wave = null) => r.heroes.filter(h => forms.includes(h.form || h.path)).reduce((a, h) => a + (wave === null ? h.damage : (h.byWave || [])[wave - 1] || 0), 0);
  const cleared = r => Math.max(0, ...r.heroes.map(h => (h.byWave || []).length));
  const rows = new Map();
  for (const r of results) {
    if (!r.form || r.error) continue;
    const a = alone.get(r.pair + '/' + r.stage + '/' + r.seed); if (!a) continue;
    const pair = r.pair.split('+'), total = r.heroes.reduce((s, h) => s + h.damage, 0) || 1;
    const x = rows.get(r.form) || { form: r.form, role: roleOf(r.form), n: 0, pn: 0, adds: 0, wins: 0, share: 0, pair: 0, held: 0 };
    x.n++; x.adds += runScore(r) - runScore(a); x.wins += r.won ? 1 : 0; x.share += dmg(r, [r.form]) / total;
    const both = Math.min(cleared(r), cleared(a));
    if (both > 0) { x.pair += dmg(r, pair, both) / Math.max(1, dmg(a, pair, both)) - 1; x.pn++; } x.held += (r.held || 0) - (a.held || 0);
    rows.set(r.form, x);
  }
  return [...rows.values()].map(x => ({ form: x.form, role: x.role, n: x.n, adds: +(x.adds / x.n).toFixed(1), wins: x.wins,
    share: +(100 * x.share / x.n).toFixed(1), pair: +(100 * x.pair / Math.max(1, x.pn)).toFixed(1), held: +(100 * x.held / x.n).toFixed(1) }))
    .sort((a, b) => b.adds - a.adds);
}

/* The climb table: per form { form, role, n, power, se, capped, share, held }, best first (see the top of the file). */
export function climbTable(results) {
  const ok = results.filter(r => r.form && !r.error), groups = new Map();
  for (const r of ok) { const k = r.pair + '/' + r.stage + '/' + r.seed; (groups.get(k) || groups.set(k, []).get(k)).push(r); }
  const rows = new Map();
  for (const [, g] of groups) {
    const mean = g.reduce((a, r) => a + r.cleared, 0) / g.length;
    for (const r of g) {
      const lnG = Math.log(STAGES.find(s => s.n === r.stage).growth * CLIMB.growth), d = (r.cleared - mean) * lnG;
      const x = rows.get(r.form) || { form: r.form, role: roleOf(r.form), n: 0, sum: 0, sq: 0, capped: 0, share: 0, held: 0 };
      const total = r.heroes.reduce((s, h) => s + h.damage, 0) || 1, me = r.heroes.find(h => (h.form || h.path) === r.form);
      x.n++; x.sum += d; x.sq += d * d; x.capped += r.won ? 1 : 0; x.share += (me ? me.damage : 0) / total; x.held += r.held || 0;
      rows.set(r.form, x);
    }
  }
  return [...rows.values()].map(x => {
    const m = x.sum / x.n, sd = Math.sqrt(Math.max(0, x.sq / x.n - m * m) * x.n / Math.max(1, x.n - 1)), se = sd / Math.sqrt(x.n);
    return { form: x.form, role: x.role, n: x.n, power: +(100 * (Math.exp(m) - 1)).toFixed(1), se: +(100 * se).toFixed(1), capped: x.capped,
      share: +(100 * x.share / x.n).toFixed(1), held: +(100 * x.held / x.n).toFixed(1) };
  }).sort((a, b) => b.power - a.power);
}

/* Tuning: a form within TUNE.band of the average is left alone; the others move by a secant on the log of their number
   (from their last two rounds), or by TUNE.power of how far off they are when there is only one, never more than
   TUNE.step a round and within TUNE.range. */
export const TUNE = { band: 0.1, power: 0.6, step: 1.6, range: [0.3, 4], hex: [0.05, 0.8] };
export function nextTable(tune, table, history) {
  const avg = table.reduce((a, x) => a + x.adds, 0) / table.length, out = { forms: { ...tune.forms }, hex: tune.hex };
  for (const x of table) {
    const occ = x.form === 'occult', now = occ ? tune.hex : (tune.forms[x.form] || 1);
    if (Math.abs(x.adds - avg) <= TUNE.band * avg) continue;
    const h = (history[x.form] || []).filter(p => Math.abs(Math.log(p.m) - Math.log(now)) > 0.02);
    let step;
    const last = h[h.length - 1], slope = last ? (x.adds - last.adds) / (Math.log(now) - Math.log(last.m)) : 0;
    if (slope > 1) step = Math.exp((avg - x.adds) / slope);   /* adds rise with the number: aim at the average */
    else step = Math.pow(avg / Math.max(1, x.adds), TUNE.power);
    step = Math.min(TUNE.step, Math.max(1 / TUNE.step, step));
    const [lo, hi] = occ ? TUNE.hex : TUNE.range;
    const next = +Math.min(hi, Math.max(lo, now * step)).toFixed(3);
    if (occ) out.hex = next; else out.forms[x.form] = next;
  }
  return out;
}

async function main() {
  const args = {}; const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) { const k = argv[i].slice(2); args[k] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; }
  const seeds = args.seeds ? String(args.seeds).split(',').map(Number) : ROLE_SEEDS;
  if (args.tune) return tuneRounds(+args.tune, args, seeds);
  if (args.climb) return climbMain(args, seeds);
  const jobs = roleJobs({ quick: !!args.quick, only: args.only ? String(args.only).split(',') : null, hp: args.hp ? +args.hp : ROLE_HP, seeds }), t0 = Date.now();
  process.stdout.write('Role tests: ' + jobs.length + ' runs\n');
  const results = await runJobs(jobs, +(args.workers || cpus().length), (d, n) => process.stdout.write('\r  ' + d + ' / ' + n + '   '));
  const table = roleTable(results), errors = results.filter(r => r.error);
  const dir = new URL('./balance/out/', import.meta.url); mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('roles.json', dir), JSON.stringify({ at: new Date().toISOString(), hp: args.hp ? +args.hp : ROLE_HP, quick: !!args.quick, table, results }, null, 1));
  const alone = results.filter(r => !r.form && !r.error);
  console.log('\n\n' + Math.round((Date.now() - t0) / 1000) + ' s. Pairs alone: score ' + (alone.reduce((s, r) => s + runScore(r), 0) / Math.max(1, alone.length)).toFixed(1) + ', wins ' + alone.filter(r => r.won).length + ' of ' + alone.length + (errors.length ? '. ERRORS: ' + errors.length + ' (' + errors[0].error.split('\n')[0] + ')' : ''));
  for (const role of ['damage', 'support', 'control']) {
    console.log('\n' + role.toUpperCase() + '   form            adds   wins     share   pair dmg   held');
    for (const x of table.filter(x => x.role === role))
      console.log('          ' + x.form.padEnd(14) + String(x.adds).padStart(6) + ('   ' + x.wins + '/' + x.n).padEnd(9) + String(x.share + '%').padStart(7) + String((x.pair >= 0 ? '+' : '') + x.pair + '%').padStart(10) + String((x.held >= 0 ? '+' : '') + x.held + '%').padStart(8));
  }
}
async function climbMain(args, seeds) {
  const forms = args.forms ? Object.fromEntries(String(args.forms).split(',').map(x => x.split('=')).map(([k, v]) => [k, +v])) : null;
  const jobs = roleJobs({ quick: !!args.quick, only: args.only ? String(args.only).split(',') : null, seeds, climb: true, tune: forms ? { forms } : null }), t0 = Date.now();
  process.stdout.write('Climb test: ' + jobs.length + ' runs\n');
  const results = await runJobs(jobs, +(args.workers || cpus().length), (d, n) => process.stdout.write('\r  ' + d + ' / ' + n + '   '));
  const table = climbTable(results), errors = results.filter(r => r.error), alone = results.filter(r => !r.form && !r.error);
  const dir = new URL('./balance/out/', import.meta.url); mkdirSync(dir, { recursive: true });
  writeFileSync(new URL('climb.json', dir), JSON.stringify({ at: new Date().toISOString(), seeds, climb: CLIMB, forms, table, results }, null, 1));
  console.log('\n\n' + Math.round((Date.now() - t0) / 1000) + ' s. Pairs alone reach wave ' + (alone.reduce((s, r) => s + r.cleared, 0) / Math.max(1, alone.length)).toFixed(1)
    + ' on average' + (errors.length ? '. ERRORS: ' + errors.length + ' (' + errors[0].error.split('\n')[0] + ')' : ''));
  for (const role of ['damage', 'support', 'control']) {
    console.log('\n' + role.toUpperCase() + '   form            power    +-se  capped   share    held');
    for (const x of table.filter(x => x.role === role))
      console.log('          ' + x.form.padEnd(14) + String((x.power >= 0 ? '+' : '') + x.power + '%').padStart(8) + String(x.se).padStart(7) + String(x.capped).padStart(7) + String(x.share + '%').padStart(9) + String(x.held + '%').padStart(8));
  }
}
async function tuneRounds(rounds, args, seeds) {
  const dir = new URL('./balance/out/', import.meta.url); mkdirSync(dir, { recursive: true });
  const file = new URL('role-tuning.json', dir);
  const saved = args.from && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : null;
  let tune = saved ? saved.tune : { forms: Object.fromEntries(FORMS.map(f => [f, FORM_TUNING[f] || 1])), hex: EFFECTS.hex.taken };
  const history = saved ? saved.history : {}, log = saved ? saved.rounds : [];
  for (let r = 0; r < rounds; r++) {
    const jobs = roleJobs({ quick: !!args.quick, hp: args.hp ? +args.hp : ROLE_HP, seeds, tune });
    process.stdout.write('Tuning round ' + (log.length + 1) + ': ' + jobs.length + ' runs\n');
    const results = await runJobs(jobs, +(args.workers || cpus().length), (d, n) => process.stdout.write('\r  ' + d + ' / ' + n + '   '));
    const table = roleTable(results), avg = table.reduce((a, x) => a + x.adds, 0) / table.length;
    const off = table.filter(x => Math.abs(x.adds - avg) > 0.2 * avg);
    console.log('\n  average ' + avg.toFixed(1) + ', outside +-20%: ' + (off.map(x => x.form + ' ' + x.adds).join(', ') || 'none'));
    for (const x of table) (history[x.form] ||= []).push({ m: x.form === 'occult' ? tune.hex : (tune.forms[x.form] || 1), adds: x.adds });
    log.push({ tune, avg: +avg.toFixed(2), table: table.map(x => ({ form: x.form, adds: x.adds, held: x.held, share: x.share })) });
    tune = nextTable(tune, table, history);
    writeFileSync(file, JSON.stringify({ at: new Date().toISOString(), seeds, tune, history, rounds: log }, null, 1));
  }
  console.log('next table', JSON.stringify(tune));
}
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/roles.mjs')) main();
