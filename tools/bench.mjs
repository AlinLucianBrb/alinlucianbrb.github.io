/* The bot benchmark: how well does the smart bot play? A fixed set of runs (levels from every act at the player level and
   gear a player usually has there, several teams, two seeds; the shop from act 3 and match effects from act 4, as in the
   game) played on every core, scored, and compared with the last saved score. Change the bot, run it again: keep the change
   only if the score goes up.
   Score of a run: how far it got (cleared waves as a share of the level, 0 to 100) plus, when it won, the lives it kept.
   The total is the average over the runs.
     node tools/bench.mjs                 run, compare with tools/balance/out/bench.json, save as the new one
     --save name                          also keep it as bench-<name>.json (and compare with --vs name later)
     --vs name                            compare with bench-<name>.json instead of the last run
     --opt key=value,key=value            playRun options for every run (e.g. --opt look=false to try the bot without
                                          its look ahead)
     --quick                              one seed, every other setting (for a fast check)
     --workers N                          threads (default: every core) */
import { cpus } from 'node:os';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { stageDef } from '../js/content/data.js';
import { runJobs } from './balance/run.mjs';

/* Levels, with the player level and gear a player usually has there (the balance report's progression, carried on). */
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

export function benchJobs({ quick = false, opt = {} } = {}) {
  const jobs = [];
  BENCH_LEVELS.forEach((L, li) => BENCH_TEAMS.forEach((team, ti) => {
    if (quick && (li + ti) % 2) return;
    for (const seed of quick ? BENCH_SEEDS.slice(0, 1) : BENCH_SEEDS) {
      const act = stageDef(L.stage).zone;
      jobs.push({ key: L.stage + '/' + team.join(',') + '/' + seed, stage: L.stage,
        opts: { seed, stage: L.stage, lineup: team, level: L.level, gear: L.gear, shop: act >= 3, effects: act >= 4, ...opt } });
    }
  }));
  return jobs;
}
export const runScore = r => r.error ? 0 : 100 * r.cleared / stageDef(r.stage).waves + (r.won ? r.lives : 0);

export function summarize(results) {
  const byLevel = {}, out = { runs: results.length, errors: results.filter(r => r.error).length, score: 0, wins: 0, levels: byLevel, each: {} };
  for (const r of results) {
    const s = runScore(r); out.score += s; out.wins += r.won ? 1 : 0; out.each[r.key] = +s.toFixed(2);
    (byLevel[r.stage] ||= { score: 0, wins: 0, n: 0 }); byLevel[r.stage].score += s; byLevel[r.stage].wins += r.won ? 1 : 0; byLevel[r.stage].n++;
  }
  out.score = +(out.score / Math.max(1, results.length)).toFixed(2);
  for (const k in byLevel) byLevel[k].score = +(byLevel[k].score / byLevel[k].n).toFixed(1);
  return out;
}

async function main() {
  const args = {}; const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) { const k = argv[i].slice(2); args[k] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; }
  const opt = {};
  for (const kv of String(args.opt || '').split(',').filter(Boolean)) { const [k, v] = kv.split('='); opt[k] = v === 'true' ? true : v === 'false' ? false : isNaN(+v) ? v : +v; }
  const jobs = benchJobs({ quick: !!args.quick, opt }), t0 = Date.now();
  process.stdout.write('Bot benchmark: ' + jobs.length + ' runs' + (Object.keys(opt).length ? ' with ' + JSON.stringify(opt) : '') + '\n');
  const results = await runJobs(jobs, +(args.workers || cpus().length), (d, n) => process.stdout.write('\r  ' + d + ' / ' + n + '   '));
  const s = summarize(results); s.at = new Date().toISOString(); s.opt = opt; s.quick = !!args.quick; s.secs = Math.round((Date.now() - t0) / 1000);
  const dir = new URL('./balance/out/', import.meta.url); mkdirSync(dir, { recursive: true });
  const prevFile = new URL(args.vs ? 'bench-' + args.vs + '.json' : 'bench.json', dir), prev = existsSync(prevFile) ? JSON.parse(readFileSync(prevFile, 'utf8')) : null;
  const d = (a, b) => (b == null ? '' : ' (' + (a - b >= 0 ? '+' : '') + (a - b).toFixed(1) + ')');
  console.log('\n\nScore ' + s.score + (prev && prev.quick === s.quick ? d(s.score, prev.score) : '') + '   wins ' + s.wins + ' of ' + s.runs + (prev && prev.quick === s.quick ? d(s.wins, prev.wins) : '') + (s.errors ? '   ERRORS ' + s.errors : '') + '   (' + s.secs + ' s)');
  for (const k of Object.keys(s.levels).sort((a, b) => a - b)) { const L = s.levels[k], P = prev && prev.quick === s.quick && prev.levels[k]; console.log('  level ' + String(k).padStart(2) + '  score ' + String(L.score).padStart(5) + (P ? d(L.score, P.score).padEnd(9) : '         ') + '  wins ' + L.wins + '/' + L.n); }
  if (prev && prev.quick === s.quick) {
    const diffs = Object.keys(s.each).filter(k => k in prev.each).map(k => [k, s.each[k] - prev.each[k]]).filter(([, v]) => Math.abs(v) >= 5).sort((a, b) => a[1] - b[1]);
    if (diffs.length) console.log('  changed most: ' + diffs.slice(0, 4).concat(diffs.slice(-4)).filter((x, i, a) => a.indexOf(x) === i).map(([k, v]) => k + ' ' + (v > 0 ? '+' : '') + v.toFixed(0)).join(', '));
  }
  for (const r of results.filter(r => r.error).slice(0, 3)) console.log('  error in ' + r.key + ': ' + r.error.split('\n').slice(0, 3).join(' | '));
  writeFileSync(new URL('bench.json', dir), JSON.stringify(s));
  if (args.save) writeFileSync(new URL('bench-' + args.save + '.json', dir), JSON.stringify(s));
}
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/bench.mjs')) main();
