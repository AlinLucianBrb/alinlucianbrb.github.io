/* Ultimate relics at work (the data is js/content/legendaries.js). A player has at most one: p.legendary (a form id, or
   null). statsFor (world.js) gives it to that player's hero of that form (h.urelic, with legendMods' stats); the attacks and
   ultimates ask relicOf(hero, form) (legend-perks.js) where their effect happens. */
import { LEGENDARIES, LEGENDARY } from '../content/legendaries.js';
import { giveRelic } from './relics.js';
import { HOARD } from '../content/match-effects.js';
import { isBossWave } from '../content/rules.js';

/* ---- The choice ---- */
/* One card for each of the player's evolved heroes on the map (at most LEGENDARY.offers). */
function drawLegendaries(w, p) {
  return [...new Set(w.heroes.filter(h => (h.owner || 0) === p.i && h.def.form && LEGENDARIES[h.def.form]).map(h => h.def.form))].slice(0, LEGENDARY.offers);
}
/* Called when a wave has been cleared (never on the last one): after a boss wave (in a level, the middle boss: wave 28 of 55).
   A player still choosing a relic gets it right after; one with no evolved hero yet gets none, and is asked again after the
   next boss (endless). */
export function openLegendaries(w) {
  if (!isBossWave(w.wave, w.stage)) return;
  for (const p of w.players) if (!p.left && !p.legendary && drawLegendaries(w, p).length) { p.legendDue = true; legendDue(w, p); }
}
export function legendDue(w, p) {
  if (!p.legendDue || p.pick || w.phase === 'over') return;
  p.legendDue = false;
  const offers = drawLegendaries(w, p);
  if (!offers.length) return;
  p.pick = { legendary: true, offers: offers.map(id => ({ id })), uses: 0 };
  p.picking = true;
}
export function takeLegendary(w, p, id) { p.legendary = id; w.ev.emit('legendary', { player: p.i, id }); }

/* A relic newly taken by a player (the shop's choice, the gamble). With the Hoarder match effect every 3rd one from then on
   counts twice (p.hoardN counts them); a Legendary relic is never had twice, so it is twice as strong. Returns whether it did. */
export function takeRelic(w, p, def, ri) {
  w.ev?.emit('relic', { player: p.i, relic: def, ri });
  const twice = w.fxm.hoard && (p.hoardN = (p.hoardN || 0) + 1) % HOARD.every === 0;
  if (twice && def.match) { giveRelic(w, p, def, ri, w.fxm.relicPower * 2); return false; }
  giveRelic(w, p, def, ri);
  if (twice) giveRelic(w, p, def, ri);
  return twice;
}

/* ---- Stats ---- */
/* Puts the player's ultimate relic on the hero if it is that form's (h.urelic), and returns the stats it gives the hero, or null. */
export function legendMods(w, h) {
  const p = w.players[h.owner || 0], l = p && p.legendary && LEGENDARIES[p.legendary];
  h.urelic = l && h.def.form === l.form ? l : null;
  return h.urelic && h.urelic.mods ? h.urelic.mods.map(m => ({ ...m, scope: ['all'], source: l.name, ri: -7 })) : null;
}
/* Its part of a world's fingerprint (hash.js). */
export const legendHash = w => w.players.map(p => [p.legendary || '', p.legendDue ? 1 : 0, p.pick && p.pick.legendary ? p.pick.offers.map(o => o.id).join('+') : ''].join('/')).join(';');
