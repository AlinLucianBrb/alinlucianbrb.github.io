/* A player's match, next to the bot: plays back a replay file (the game's Save replay button, js/game/replay-file.js) and
   prints what the player did, wave by wave, with what the smart bot would have done at the same moment:
   - placing or moving a hero: the tile, how much path it covers, and the bot's best tile (spotsFor) with its coverage;
   - a relic or legendary choice: every offer with the bot's value (offerValue / legendaryValue), the player's pick and the
     bot's; with --look, also each offer tried ahead in copies of the match (lookAhead), as the strong bot does;
   - an evolution: the form or upgrade taken and, with --look, the one the bot's look ahead picks (bestForm);
   - shop, votes, rerolls and banishes as they happened; lives and gold at the end of every wave.
   The end lists how often the bot agreed with the player.

   node tools/replay.mjs <replay.json> [--look] [--from <wave>] [--to <wave>]

   A replay plays back only on the engine version it was recorded with (ENGINE_VERSION, js/engine/world.js). */
import { readFileSync } from 'node:fs';
import { createWorld, step, ENGINE_VERSION } from '../js/engine/world.js';
import { apply } from '../js/engine/commands.js';
import { logSetup } from '../js/engine/replay.js';
import { HEROES, T, nextStep, stageDef } from '../js/content/data.js';
import { heroStats } from '../js/engine/stats.js';
import { spotsFor, swapPair, offerValue, legendaryValue, lookAhead, bestForm, noteStart } from './balance/smart.mjs';


const offerName = o => (o.relic ? o.relic.name : o.id);
const heroName = id => (HEROES.find(h => h.id === id) || { name: id }).name;
const pathCovered = (w, cx, cy, range) => w.path.filter(([x, y]) => ((x - cx) * T) ** 2 + ((y - cy) * T) ** 2 <= range * range).length;

/* Plays the log back, calling notes(world, command) just before each command is applied. Returns the world at the end. */
export function walk(log, notes = () => {}, { maxTicks = 10000000 } = {}) {
  if (log.ver !== ENGINE_VERSION) throw new Error('This replay was recorded with engine version ' + log.ver + ' (game ' + (log.game || '?') + '); this is engine version ' + ENGINE_VERSION + ', so it would not play back the same.');
  const w = createWorld({ ...logSetup(log), record: true })   /* recording: the look ahead copies the match */, cmds = log.commands; let i = 0;
  noteStart(w);   /* the lives it started with, as the bot notes them (livesLost: Reinforced gate, Glass cannon, Last stand) */
  for (;;) {
    while (i < cmds.length && cmds[i].t <= w.tick) {
      const c = cmds[i++]; notes(w, c);
      const r = apply(w, c);
      if (!r.ok) throw new Error('Command ' + (i - 1) + ' (' + c.type + ') failed on playback: ' + r.reason);
    }
    if (w.tick >= log.ticks && i >= cmds.length) break;
    if (!step(w) && i >= cmds.length) break;
    if (w.tick > maxTicks) throw new Error('Replay ran too long');
  }
  return w;
}

/* The lines of the comparison: [{ wave, text }], and the agreement counts { relics: [same, all], tiles: [...], forms: [...] }. */
export function compare(log, { look = false } = {}) {
  const lines = [], agree = { relics: [0, 0], tiles: [0, 0], forms: [0, 0] };
  const say = (w, text) => lines.push({ wave: w.wave, text });
  let lastWave = -1;
  const w = walk(log, (w, c) => {
    if (w.wave !== lastWave) { lastWave = w.wave; say(w, `-- wave ${w.wave}: ${w.lives} lives, ${Math.round(w.gold)} gold`); }
    const mate = c.type === 'move' && w.heroes.find(x => x.id !== c.id && x.cx === c.cx && x.cy === c.cy);
    if (mate) {   /* onto a teammate: a swap, as the bot's swapPair */
      const h = w.heroes.find(x => x.id === c.id), sw = swapPair(w), same = !!sw && [sw[0].id, sw[1].id].sort().join() === [h.id, mate.id].sort().join();
      agree.tiles[1]++; if (same) agree.tiles[0]++;
      say(w, `Swap ${heroName(h.base.id)} and ${heroName(mate.base.id)}.` + (same ? ' The bot swaps them too.' : sw ? ` The bot would swap ${heroName(sw[0].base.id)} and ${heroName(sw[1].base.id)}.` : ' The bot would leave them.'));
    } else if (c.type === 'place' || c.type === 'move') {
      const h = c.type === 'move' ? w.heroes.find(x => x.id === c.id) : null, id = h ? h.base.id : c.hero;
      const def = h ? h.def : HEROES.find(x => x.id === id), range = h ? h.s.range : heroStats(def, w.mods).range;
      const best = spotsFor(w, range, def)[0], mine = pathCovered(w, c.cx, c.cy, range);
      const same = best && best.cx === c.cx && best.cy === c.cy; agree.tiles[1]++; if (same) agree.tiles[0]++;
      say(w, `${c.type === 'move' ? 'Move' : 'Place'} ${heroName(id)} at ${c.cx},${c.cy}: covers ${mine} of ${w.path.length} path tiles.` +
        (best ? same ? ' The bot picks the same tile.' : ` The bot would pick ${best.cx},${best.cy} (covers ${pathCovered(w, best.cx, best.cy, range)}).` : ''));
    } else if (c.type === 'choose' && w.pick) {
      const os = w.pick.offers, legendary = !!w.pick.legendary;
      const v = os.map(o => (legendary ? legendaryValue(w, o.id) : offerValue(w, o)));
      const ahead = look && os.length > 1 ? lookAhead(w, os.map((_, i) => x => apply(x, { type: 'choose', index: i }).ok), null, { toBoss: false }).scores : null;
      const score = ahead || v, botPick = score.indexOf(Math.max(...score));
      agree.relics[1]++; if (botPick === c.index) agree.relics[0]++;
      say(w, `${legendary ? 'Legendary' : 'Relic'}: took ${offerName(os[c.index])}` + (botPick === c.index ? ' (the bot agrees).' : `; the bot would take ${offerName(os[botPick])}.`) +
        ' Offers: ' + os.map((o, i) => `${offerName(o)} ${v[i].toFixed(1)}${ahead ? ' / ahead ' + Math.round(ahead[i]) : ''}`).join(', '));
    } else if (c.type === 'evolve') {
      const h = w.heroes.find(x => x.id === c.id), st = h && nextStep(h);
      const k = c.choice ?? 0, choice = st && st.choices[k];
      let text = `Evolve ${heroName(h.base.id)} (level ${h.level}) into ${choice ? choice.name : '?'}`;
      if (look && st && st.choices.length > 1) { const b = bestForm(w, h, null); agree.forms[1]++; if (b === k) agree.forms[0]++; text += b === k ? ' (the bot agrees).' : `; the bot would take ${st.choices[b].name}.`; }
      say(w, text + '.');
    } else if (c.type !== 'wave') {
      say(w, c.type + ' ' + JSON.stringify(Object.fromEntries(Object.entries(c).filter(([k]) => k !== 'type' && k !== 't'))));
    }
  });
  say(w, `-- end: ${w.won ? 'won' : 'lost at wave ' + w.wave}, ${w.lives} lives, ${w.kills} kills`);
  return { lines, agree, world: w };
}

function main() {
  const argv = process.argv.slice(2), file = argv.find(a => !a.startsWith('--') && !/^\d+$/.test(a));
  const opt = k => { const i = argv.indexOf('--' + k); return i < 0 ? null : argv[i + 1]; };
  if (!file) { console.log('node tools/replay.mjs <replay.json> [--look] [--from <wave>] [--to <wave>]'); process.exit(1); }
  const log = JSON.parse(readFileSync(file, 'utf8'));
  const st = stageDef(log.stage);
  console.log(`Replay: level ${st ? st.code + ' ' + st.name : log.stage}, game ${log.game || '?'}, heroes ${log.lineup.map(heroName).join(', ')}` +
    (log.paths && Object.keys(log.paths).length ? ', paths ' + Object.values(log.paths).join(', ') : '') + `, ${log.talents.length} talents, ${Object.values(log.items || {}).flat().length} items`);
  const from = +(opt('from') || 0), to = +(opt('to') || Infinity);
  const { lines, agree } = compare(log, { look: argv.includes('--look') });
  for (const l of lines) if (l.wave >= from && l.wave <= to) console.log(l.text.startsWith('--') ? l.text : '   ' + l.text);
  const pct = ([a, n]) => (n ? `${a} of ${n}` : 'none');
  console.log(`\nThe bot agreed on: tiles ${pct(agree.tiles)}, relics ${pct(agree.relics)}` + (argv.includes('--look') ? `, forms ${pct(agree.forms)}` : ''));
}
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('tools/replay.mjs')) main();
