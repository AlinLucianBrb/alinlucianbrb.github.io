/* What a relic or boon is doing right now, for the effects that build up, come in turn or depend on where the heroes stand:
   a short badge on its icon (the relics in the shop card, the boons in the bar at the top) and a line per hero in its
   tooltip. Read only: it looks at the world the local player sees (playerView) and changes nothing. */
import { PROC } from '../content/effect-stats.js';
import { HOARD, MATCH_EFFECTS } from '../content/match-effects.js';
import { RARITIES } from '../content/data.js';
import { relicDef } from '../content/match-relics.js';
import { within, beside } from '../engine/procs.js';

const pc = x => '+' + Math.round(x * 100) + '%';
/* The local player's heroes that have this effect stat. */
const holders = (g, stat) => g.heroes.filter(h => !h.echoOf && g.mine(h) && h.s && h.s[stat] > 0);

/* Hero relics: stat (the effect stat the relic gives), badge(g, h) and line(g, h) for one hero. The badge shows the selected
   hero's state, or the first hero that has the relic. */
const HERO_LIVE = {
  'Encore': { stat: 'encore',
    badge: (g, h) => (h.ults % PROC.encoreEvery) + '/' + PROC.encoreEvery,
    line: (g, h) => { const k = h.ults % PROC.encoreEvery; return k === PROC.encoreEvery - 1 ? 'next ultimate comes twice' : 'ultimate ' + k + ' of ' + PROC.encoreEvery; } },
  'Steady aim': { stat: 'steady',
    badge: (g, h) => pc(h.s.steady * Math.min(PROC.steadyMost, h.still || 0)),
    line: (g, h) => (h.still || 0) + ' waves in place: ' + pc(h.s.steady * Math.min(PROC.steadyMost, h.still || 0)) + ' (up to ' + pc(h.s.steady * PROC.steadyMost) + ')' },
  'Precision': { stat: 'overload',
    badge: (g, h) => pc(Math.max(0, h.s.critChance - 1) * h.s.overload),
    line: (g, h) => Math.round(h.s.critChance * 100) + '% crit chance' + (h.s.critChance > 1 ? ': ' + pc((h.s.critChance - 1) * h.s.overload) + ' crit damage' : ': none above 100% yet') },
  'Lone wolf': { stat: 'lone',
    badge: (g, h) => (within(g, h, PROC.loneReach) ? 'off' : 'on'),
    line: (g, h) => (within(g, h, PROC.loneReach) ? 'off: a hero within ' + PROC.loneReach + ' tiles' : 'on: ' + pc(h.s.lone) + ' damage') },
  'Brotherhood': { stat: 'brother',
    badge: (g, h) => pc(h.s.brother * beside(g, h)),
    line: (g, h) => beside(g, h) + ' heroes beside: ' + pc(h.s.brother * beside(g, h)) + ' damage' },
  'Last stand': { stat: 'lastStand',
    badge: (g, h) => pc(h.s.lastStand * Math.max(0, (g.livesStart || 0) - g.lives)),
    line: (g, h) => Math.max(0, (g.livesStart || 0) - g.lives) + ' lives lost: ' + pc(h.s.lastStand * Math.max(0, (g.livesStart || 0) - g.lives)) + ' damage' }
};
/* Waves until Bounty Board pays (it pays when every 10th wave is cleared). */
const bountyIn = g => { const now = g.phase === 'wave' ? g.wave : g.wave + 1; return Math.ceil(now / PROC.bountyEvery) * PROC.bountyEvery - now + 1; };
const PLAYER_LIVE = {
  'Bounty Board': { on: g => g.gs.bountyBoard > 0, badge: g => bountyIn(g) + 'w',
    lines: g => [bountyIn(g) === 1 ? 'Pays when this wave is cleared' : 'Pays in ' + bountyIn(g) + ' waves (wave ' + (Math.ceil((g.phase === 'wave' ? g.wave : g.wave + 1) / PROC.bountyEvery) * PROC.bountyEvery) + ')'] }
};

/* A relic chip's live part: { badge, lines } or null. sel: the selected hero (or null). */
export function relicLive(g, name, sel = null) {
  const hl = HERO_LIVE[name];
  if (hl) {
    const hs = holders(g, hl.stat);
    if (!hs.length) return null;
    const h = sel && hs.includes(sel) ? sel : hs[0];
    return { badge: hl.badge(g, h), lines: hs.map(x => x.def.name + ': ' + hl.line(g, x)) };
  }
  const pl = PLAYER_LIVE[name];
  return pl && pl.on(g) ? { badge: pl.badge(g), lines: pl.lines(g) } : null;
}

/* A boon chip's live part: { badge, lines } or null. */
export function boonLive(g, id) {
  const p = g.me;
  if (id === 'hoarder') {
    const n = (p.hoardN || 0) % HOARD.every;
    return { badge: n + '/' + HOARD.every, lines: [n === HOARD.every - 1 ? 'The next relic you take counts twice' : 'Relic ' + n + ' of ' + HOARD.every + ': the ' + HOARD.every + 'rd counts twice'] };
  }
  if (id === 'meltingpot') {
    const e = MATCH_EFFECTS.meltingpot, m = p.melted, def = m && relicDef(m.name);
    return { badge: pc(e.perRelic * p.relics.length),
      lines: [pc(e.perRelic * p.relics.length) + ' damage now (' + p.relics.length + ' relics)', ...(m ? ['Lost: ' + (def && def.match ? 'Legendary ' : (RARITIES[m.r] || RARITIES[0]).name + ' ') + m.name] : [])] };
  }
  if (id === 'bloodmoney') return { badge: 'no int.', lines: ['Interest and wave gold are off'] };
  return null;
}
/* What the Melting pot took, in words (for the message when the boon is chosen). */
export function meltText(m) {
  if (!m) return '';
  const def = relicDef(m.name);
  return 'Melting pot took your ' + (def && def.match ? 'Legendary ' : (RARITIES[m.r] || RARITIES[0]).name + ' ') + m.name + '.';
}
