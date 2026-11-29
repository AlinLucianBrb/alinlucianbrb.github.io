/* Ultimate relics at work (the data is js/content/legendaries.js). A player has at most one: p.legendary (a form id, or
   null). statsFor (world.js) gives it to that player's hero of that form (h.urelic, with legendMods' stats); the attacks and
   ultimates ask relicOf(hero, form) (legend-perks.js) where their effect happens. */
import { LEGENDARIES, LEGENDARY } from '../content/legendaries.js';
import { giveRelic } from './relics.js';

/* ---- The choice ---- */
/* One card for each of the player's evolved heroes on the map (at most LEGENDARY.offers). */
function drawLegendaries(w, p) {
  return [...new Set(w.heroes.filter(h => (h.owner || 0) === p.i && h.def.form && LEGENDARIES[h.def.form]).map(h => h.def.form))].slice(0, LEGENDARY.offers);
}
/* Called when a wave has been cleared (never on the last one). A player still choosing a relic gets it right after; one with
   no evolved hero gets none. */
export function openLegendaries(w) {
  if (w.wave !== LEGENDARY.wave) return;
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

/* A relic newly taken by a player (the shop's choice, the gamble). */
export function takeRelic(w, p, def, ri) { giveRelic(w, p, def, ri); return false; }

/* ---- Stats ---- */
/* Puts the player's ultimate relic on the hero if it is that form's (h.urelic), and returns the stats it gives the hero, or null. */
export function legendMods(w, h) {
  const p = w.players[h.owner || 0], l = p && p.legendary && LEGENDARIES[p.legendary];
  h.urelic = l && h.def.form === l.form ? l : null;
  return h.urelic && h.urelic.mods ? h.urelic.mods.map(m => ({ ...m, scope: ['all'], source: l.name, ri: -7 })) : null;
}
/* Its part of a world's fingerprint (hash.js). */
export const legendHash = w => w.players.map(p => [p.legendary || '', p.legendDue ? 1 : 0, p.pick && p.pick.legendary ? p.pick.offers.map(o => o.id).join('+') : ''].join('/')).join(';');
