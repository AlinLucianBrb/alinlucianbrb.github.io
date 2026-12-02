/* The three-part test: what each evolved form gives a team, in three parts, measured apart and then added up.
   Every part puts the form at level 30 on its best tile beside the path (the bot's spotsFor) against enemies that cannot die
   (PARTS.hp life each), with the defenses of wave PARTS.wave on level PARTS.stage. No bot, no relics, gear or talents: only the
   form's kit and its FORM_TUNING number, so every form takes about a second. Ultimates fire on their own when the energy is
   full. Damage that takes a whole enemy at once (the Gospel's Conversion) is left out, and since nothing dies, so are
   executes (Inquisitor, Archangel) and on-kill effects (the Toxicologist's poison jump).
   1. Damage (dpsOf): its own damage per second, alone, in two setups:
      - crowd: a grunt every PARTS.crowdEvery seconds walks the path (a late wave's pace);
      - single: one Brute at a time (the next comes when it leaves).
   2. Buffs and debuffs (buffOf): two plain level-30 heroes (PROBES, not its own hero) on the tiles next to it hit a row of
      enemies that stand still on the path; how much more damage they deal with the form there than without it. Standing
      enemies, so its slows and roots cannot help here: only auras, buffs, energy, curses and other debuffs.
   3. Crowd control (ccOf): the crowd setup again; the share of the enemies' walking time that the form took from them (slows,
      roots, stuns, freezes, pushes back), like `held` in tools/balance/collect.mjs.
   The total, in "heroes" (1 = the median form's damage), with the weights in WEIGHTS:
   - damage = crowd^WEIGHTS.crowd x single^(1 - WEIGHTS.crowd), each over the median form's;
   - buffs = WEIGHTS.buffs x the gain;
   - crowd control = WEIGHTS.cc x (1 / (1 - held) - 1) (enemies that take 1 / (1 - held) as long to cross give the team that much
     more time to hit them).
   score = the total over the median form's total; climb = score^WEIGHTS.climb - 1, the fit's guess at its climb-test power
   (so a +-20% band means the same in both tests).
   WEIGHTS were fitted (Dec 2) to the climb test (tools/roles.mjs --climb, 4 seeds): the weights whose total best predicts each
   form's climb power. The same weights came out of the climb runs before and after the v0.99.0 kit change (crowd 0.6, buffs 3,
   crowd control 8 to 12). The fit explains about half of the climb test's differences (R2 0.56; 0.42 for a form left out of
   the fit, and the order of the forms 0.55 alike): good for finding which part of a form is off and trying numbers quickly,
   not a replacement for the climb test. Its biggest misses are forms that grow with relics, gear and talents in a real run
   (the Animalic Druid's wolf) or lose to things a bare kit does not show (the Alchemist, Heretic, Toxicologist, Totemist).
     node tools/dps.mjs                                  every form, the three parts and the score
     node tools/dps.mjs --only lunar,alchemist           only these (the medians stay those of every form)
     node tools/dps.mjs --forms lunar=0.25,alchemist=2   also with these FORM_TUNING numbers (next to today's) */
import { HEROES, applyFormTuning, FORM_TUNING } from '../js/content/data.js';
import { createWorld, step } from '../js/engine/world.js';
import { spawnEnemy } from '../js/engine/enemies.js';
import { apply } from '../js/engine/commands.js';
import { levelMods } from '../js/engine/levels.js';
import { heroStats } from '../js/engine/stats.js';
import { spotsFor } from './balance/smart.mjs';
import { roleOf } from './roles.mjs';

export const PARTS = { stage: 13, wave: 25, level: 30, seconds: 120, hp: 1e12, crowdEvery: 0.35, allies: 2 };
export const DPS = PARTS;
export const WEIGHTS = { crowd: 0.6, buffs: 3, cc: 10, climb: 0.44 };
/* The heroes the buff test measures: the first two that are not the form's own hero. */
export const PROBES = ['ranger', 'mage', 'warrior'];
const STEP = 1 / 60;
export const FORMS = HEROES.flatMap(h => h.evolutions[0].choices.map(c => ({ hero: h, form: c.id, choice: h.evolutions[0].choices.indexOf(c) })));
const T = 40;

function levelUp(w, h) { h.level = PARTS.level; h.lvlMods = levelMods(PARTS.level); w.statsFor(h); }
/* The form placed, levelled and evolved on its best tile. */
function placeForm(w, f) {
  const spot = spotsFor(w, heroStats(f.hero, w.mods).range, f.hero)[0];
  if (!apply(w, { type: 'place', hero: f.hero.id, cx: spot.cx, cy: spot.cy }).ok) throw new Error('cannot place ' + f.form);
  const h = w.heroes.at(-1);
  levelUp(w, h);
  if (!apply(w, { type: 'evolve', id: h.id, choice: f.choice }).ok) throw new Error('cannot evolve ' + f.form);
  const best = spotsFor(w, h.s.range, h.def)[0];   /* the evolved form's range may want another tile */
  if (best && (best.cx !== h.cx || best.cy !== h.cy)) apply(w, { type: 'move', id: h.id, cx: best.cx, cy: best.cy });
  h.settle = 0;
  return h;
}
function startWave(w) { w.gold = 1e9; w.lives = 1e9; w.phase = 'wave'; w.wave = PARTS.wave; w.spawnLeft = 1; }   /* no wave end, no spawns of its own */
const huge = e => { e.hp = e.max = PARTS.hp; return e; };
/* Runs PARTS.seconds; each(tick) before every step. */
function run(w, each) {
  for (let i = 0, n = Math.round(PARTS.seconds / STEP); i < n; i++) { w.spawnT = 1e12; each(i * STEP); if (w.pick) apply(w, { type: 'choose', index: 0 }); step(w); }
}
/* Damage per second dealt by the heroes in `who` (not whole enemies at once). */
function meter(w, who) {
  const m = { dealt: 0 };
  w.ev.on('damage', ({ hero, amount }) => { if (who.includes(hero) && amount < PARTS.hp / 1000) m.dealt += amount; });
  return m;
}

/* 1 and 3: the form alone; setup 'crowd' or 'single'. Returns { dps, held }. */
export function soloOf(form, setup, seed = 1) {
  const f = FORMS.find(x => x.form === form), w = createWorld({ seed, stage: PARTS.stage, lineup: [f.hero.id] });
  w.gold = 1e9;
  const h = placeForm(w, f), m = meter(w, [h]);
  startWave(w);
  let next = 0, alive = 0, lost = 0;
  const at = new Map();
  run(w, t => {
    for (const e of w.enemies) if (!e.dead && !e.escaped && e.speed > 0 && at.has(e)) { alive++; lost += Math.max(0, 1 - (e.d - at.get(e)) / (e.speed * STEP)); }
    if (setup === 'crowd') { if (t >= next) { huge(spawnEnemy(w, 'grunt')); next += PARTS.crowdEvery; } }
    else if (!w.enemies.some(e => !e.dead && !e.escaped)) huge(spawnEnemy(w, 'brute'));
    at.clear(); for (const e of w.enemies) at.set(e, e.d);
  });
  return { dps: m.dealt / PARTS.seconds, held: alive ? lost / alive : 0 };
}
export const dpsOf = (form, setup, seed = 1) => soloOf(form, setup, seed).dps;
export const ccOf = (form, seed = 1) => soloOf(form, 'crowd', seed).held;

/* 2: how much more damage two plain heroes next to the form deal with it than without it (0.25: 25% more). */
export function buffOf(form, seed = 1) {
  const f = FORMS.find(x => x.form === form), probes = PROBES.filter(id => id !== f.hero.id).slice(0, PARTS.allies);
  const w = createWorld({ seed, stage: PARTS.stage, lineup: [f.hero.id, ...probes] });
  w.gold = 1e9;
  const h = placeForm(w, f), tiles = [];
  for (const id of probes) {   /* the best tile for it right next to the form (auras reach the tiles around it) */
    const range = heroStats(HEROES.find(x => x.id === id), w.mods).range;
    const s = spotsFor(w, range, HEROES.find(x => x.id === id)).find(p => Math.max(Math.abs(p.cx - h.cx), Math.abs(p.cy - h.cy)) <= 1) || spotsFor(w, range, HEROES.find(x => x.id === id))[0];
    if (!apply(w, { type: 'place', hero: id, cx: s.cx, cy: s.cy }).ok) throw new Error('cannot place ' + id);
    levelUp(w, w.heroes.at(-1)); tiles.push([id, s.cx, s.cy]);
  }
  const probeDps = (w, mine) => {
    const m = meter(w, mine);
    startWave(w);
    /* a row of standing enemies on every path tile within reach of the probes */
    w.path.forEach(([x, y], i) => {
      const px = (x + 0.5) * T, py = (y + 0.5) * T;
      if (!mine.some(p => (px - p.x) ** 2 + (py - p.y) ** 2 <= (p.s.range + 20) ** 2)) return;
      const e = huge(spawnEnemy(w, 'grunt', (i + 0.5) * T)); e.speed = 0;
    });
    run(w, () => {});
    return m.dealt / PARTS.seconds;
  };
  const withIt = probeDps(w, w.heroes.filter(x => x !== h));
  const v = createWorld({ seed, stage: PARTS.stage, lineup: probes });
  v.gold = 1e9;
  for (const [id, cx, cy] of tiles) { if (!apply(v, { type: 'place', hero: id, cx, cy }).ok) throw new Error('cannot place ' + id); levelUp(v, v.heroes.at(-1)); }
  const without = probeDps(v, [...v.heroes]);
  return without > 0 ? withIt / without - 1 : 0;
}

/* All three parts of every form, with a FORM_TUNING table. */
export function partsOf(forms, table = FORM_TUNING) {
  applyFormTuning(table);
  try {
    return Object.fromEntries(forms.map(f => {
      const c = soloOf(f, 'crowd'), s = soloOf(f, 'single');
      return [f, { crowd: c.dps, single: s.dps, held: c.held, buff: buffOf(f) }];
    }));
  } finally { applyFormTuning(FORM_TUNING); }
}
const median = v => { const s = [...v].sort((a, b) => a - b); return s.length % 2 ? s[s.length >> 1] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2; };
/* The totals, in heroes, against the medians of `ref` (every form with today's numbers). */
export function scoreParts(p, ref) {
  const mc = median(Object.values(ref).map(x => x.crowd)), ms = median(Object.values(ref).map(x => x.single));
  const one = x => {
    const damage = Math.pow(Math.max(0, x.crowd / mc), WEIGHTS.crowd) * Math.pow(Math.max(0, x.single / ms), 1 - WEIGHTS.crowd);
    const buffs = WEIGHTS.buffs * x.buff, cc = WEIGHTS.cc * (1 / (1 - Math.min(0.95, x.held)) - 1);
    return { damage, buffs, cc, total: damage + buffs + cc };
  };
  const refTotal = median(Object.values(ref).map(x => one(x).total));
    return Object.fromEntries(Object.entries(p).map(([f, x]) => { const o = one(x), score = o.total / refTotal; return [f, { ...o, score, climb: Math.pow(Math.max(1e-6, score), WEIGHTS.climb) - 1 }]; }));
}

function main() {
  const args = {}; const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) { const k = argv[i].slice(2); args[k] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true; }
  const all = FORMS.map(f => f.form), only = args.only ? String(args.only).split(',') : null, forms = all.filter(f => !only || only.includes(f));
  const trial = args.forms ? Object.fromEntries(String(args.forms).split(',').map(x => x.split('=')).map(([k, v]) => [k, +v])) : null;
  const t0 = Date.now(), ref = partsOf(all), now = scoreParts(ref, ref);
  const then = trial ? scoreParts(partsOf(forms, { ...FORM_TUNING, ...trial }), ref) : null;
  const h = x => x.toFixed(2).padStart(6), p = x => (Math.round(100 * x) + '%').padStart(6);
  console.log('Three-part test: level ' + PARTS.level + ', wave ' + PARTS.wave + ' of level ' + PARTS.stage + ', ' + PARTS.seconds + ' s each ('
    + Math.round((Date.now() - t0) / 1000) + ' s). Parts in heroes (1 = the median form\'s damage); score: the total over the median form\'s.\n');
  console.log('form           role       damage  buffs     cc    total  score  climb' + (then ? '   ->  damage  buffs     cc  score  climb   (number)' : '      raw: crowd single  buff  held'));
  const order = forms.slice().sort((a, b) => (then || now)[b].score - (then || now)[a].score);
  const mc = median(all.map(f => ref[f].crowd)), ms = median(all.map(f => ref[f].single));
  for (const f of order) {
    const a = now[f], r = ref[f];
    const c = x => ((x >= 0 ? '+' : '') + Math.round(100 * x) + '%').padStart(7);
    let line = f.padEnd(14) + ' ' + roleOf(f).padEnd(8) + h(a.damage) + h(a.buffs) + h(a.cc) + h(a.total) + p(a.score) + c(a.climb);
    if (then) { const b = then[f]; line += '   ->' + h(b.damage) + h(b.buffs) + h(b.cc) + p(b.score) + c(b.climb) + '   (' + (FORM_TUNING[f] || 1) + ' -> ' + ((trial && trial[f]) || FORM_TUNING[f] || 1) + ')'; }
    else line += '      ' + p(r.crowd / mc) + p(r.single / ms) + p(r.buff) + p(r.held);
    console.log(line);
  }
}
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/dps.mjs')) main();
