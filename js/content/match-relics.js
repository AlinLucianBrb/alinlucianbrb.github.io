/* Legendary relics (Nov 30; they were the only match relics from v0.81 to v0.87): the rare relics of a match. Each one
   changes how a build plays rather than adding a few percent; no rarity, never twice. A relic offer is one of the plain stat
   relics (RELICS in data.js, at a rarity, copies stack) or, now and then, one of these: relic luck (Four-leaf clover) makes
   them turn up more often, like the rarer rarities (relicTier).
   name, group (for the list in the README), icon (assets/<icon>.png), mods(k): what it gives, k = its strength (1, or more with
   the Collector ultimate relic, less with the Fine taste match effect), desc(k): what it does in one sentence.
   needs: hero tags the player's heroes must have between them (every one); forms: only for these forms; excludes: relics it
   cannot be taken with. Relics for some heroes only are offered when the player has them (relicFits, commands.js).
   What the effect stats do: js/engine/procs.js, world.js, ultimates.js, effects.js. */
import { EFFECT_STATS, GLOBAL_EFFECTS } from './effect-stats.js';
import { RELICS, rarityWeights } from './data.js';

/* The price of a player's next relic: first, then `more` for each one bought (as before v0.81; Merchant talents make it cheaper). */
export const RELIC_PRICE = { first: 48, more: 12 };
/* Legendary relics: their colour, and their weight next to the rarities' (Common 55, Uncommon 28, Rare 13, Epic 4). Relic luck
   multiplies it by (1 + luck) once per step above Common, as for the rarities: with no luck about 1 offer in 100. */
export const LEGENDARY_RELIC = { name: 'Legendary', weight: 1, color: '#ff9a3c' };
/* An offer's tier: 0-3 a rarity (RARITIES), 4 Legendary. r01: a random number in [0, 1) from the engine's generator. */
export const LEGENDARY_TIER = 4;
export const tierWeights = (luck = 0) => [...rarityWeights(luck), LEGENDARY_RELIC.weight * Math.pow(1 + Math.max(0, luck), LEGENDARY_TIER)];
export function relicTier(r01, luck = 0) {
  const w = tierWeights(luck);
  let r = r01 * w.reduce((a, b) => a + b, 0);
  for (let i = 0; i < w.length; i++) { if ((r -= w[i]) < 0) return i; }
  return 0;
}
/* The chance of each tier, 0 to 1, for the odds under the relic choice. */
export const tierOdds = (luck = 0) => { const w = tierWeights(luck), sum = w.reduce((a, b) => a + b, 0); return w.map(x => x / sum); };

const fx = (stat, value, scope = ['all']) => ({ stat, type: 'flat', value, scope });
const g = (stat, value) => ({ stat, type: 'flat', value, scope: 'global' });
const text = m => (EFFECT_STATS[m.stat] ? EFFECT_STATS[m.stat].text(m.value) : GLOBAL_EFFECTS[m.stat] ? GLOBAL_EFFECTS[m.stat](m.value) : '');
const R = (name, group, icon, mods, extra = {}) => ({
  name, group, icon, match: true,
  mods: k => mods.map(m => ({ ...m, value: m.value * k })),
  desc: k => mods.map(m => ({ ...m, value: m.value * k })).map(text).filter(Boolean).join('. '),
  ...extra
});
const legacy = name => 'relic_' + name.toLowerCase().replace(/[^a-z0-9]+/g, '_');   /* an existing relic's icon (sprites.js relicIcon) */

export const MATCH_RELICS = [
  /* Damage types: for teams built around one element or ailment. */
  R('Wildfire', 'Damage types', 'icon_talent_fire', [fx('wildfire', 2, ['fire'])], { needs: ['fire'] }),
  R('Conductor', 'Damage types', 'icon_talent_lightning', [fx('conductor', 0.3, ['fire'])], { needs: ['fire', 'lightning'] }),
  R('Permafrost', 'Damage types', 'icon_talent_cold', [fx('frozenFirst', 1)], { needs: ['cold'] }),
  R('Rot', 'Damage types', 'icon_talent_toxins', [fx('rot', 1, ['toxic'])], { needs: ['toxic', 'shadow'] }),
  /* Debuffs. */
  R('Cruel Streak', 'Debuffs', 'icon_dmg_shadow', [fx('cruel', 0.04)]),
  R('Hex Mark', 'Debuffs', 'icon_dmg_holy', [fx('hexMark', 0.12)]),
  /* Crits and hits. */
  R('Chain reaction', 'Crits and hits', legacy('Chain reaction'), [fx('chainCrit', 0.1)]),
  R('Momentum', 'Crits and hits', legacy('Momentum'), [fx('momentum', 0.01)]),
  R('Opening Volley', 'Crits and hits', 'icon_talent_marksman', [fx('opening', 0.4)]),
  /* Enemy health. */
  R('Executioner', 'Enemy health', legacy('Executioner'), [fx('execute', 0.1)]),
  R('Ambush', 'Enemy health', 'icon_talent_martial', [fx('ambush', 1)]),
  /* Placement. */
  R('Lone wolf', 'Placement', legacy('Lone wolf'), [fx('lone', 0.06)]),
  R('Brotherhood', 'Placement', legacy('Brotherhood'), [fx('brother', 0.25)]),
  R('Vanguard', 'Placement', 'icon_talent_sunder', [fx('vanguard', 0.2)]),
  R('Rear Guard', 'Placement', 'icon_talent_gate', [fx('rearguard', 0.2)]),
  /* Ultimates and energy. */
  R('Overflow', 'Ultimates and energy', legacy('Overflow'), [fx('overflow', 15)]),
  R('Afterglow', 'Ultimates and energy', 'icon_talent_energy', [fx('afterglow', 0.5)]),
  R('Battery', 'Ultimates and energy', 'icon_energy', [{ stat: 'energyPerSecond', type: 'inc', value: 0.4, scope: ['all'] }, fx('battery', 0.15)],
    { desc: k => 'Energy fills ' + +(40 * k).toFixed(1) + '% faster, but normal attacks deal ' + +(15 * k).toFixed(1) + '% less' }),
  R('Encore', 'Ultimates and energy', 'icon_talent_sorcery', [fx('encore', 1)]),
  /* Minions (the Summoner's imps; one or the other). */
  R('Swarm', 'Minions', 'icon_minion', [fx('swarm', 1, ['minion'])], { forms: ['summoner'], excludes: ['Alpha'] }),
  R('Alpha', 'Minions', 'icon_minion', [fx('alpha', 2, ['minion'])], { forms: ['summoner'], excludes: ['Swarm'] }),
  /* Risk and reward. */
  R('Last stand', 'Risk and reward', legacy('Last stand'), [fx('lastStand', 0.03)]),
  R('Hazard Pay', 'Risk and reward', 'icon_talent_investor', [g('hazardPay', 50)]),
  R('Reckless', 'Risk and reward', 'icon_talent_tempo', [{ stat: 'damage', type: 'more', value: 1, scope: ['all'] }, g('reckless', 1)],
    { desc: k => '+' + +(100 * k).toFixed(1) + '% damage, but every enemy that gets through costs 5 times the lives' }),
  /* Gold and growth. */
  R('Fever', 'Gold and growth', legacy('Fever'), [fx('fever', 0.01)]),
  R('Body Count', 'Gold and growth', legacy('Trophy hunter'), [fx('trophy', 0.01)]),
  R('Bounty Board', 'Gold and growth', 'icon_talent_fortune', [g('bountyBoard', 0.5)])
];
const BY_NAME = new Map(MATCH_RELICS.map(r => [r.name, r]));
/* A relic by name: a match relic, or one of the old ones (starting relics in old saved runs and the balance tools). */
/* The stat relics offered in a match (and as item bonuses): RELICS, except the old versions of relics that are Legendary now
   (Executioner, Momentum, Overflow...): the Legendary one replaces them. */
export const STAT_RELICS = RELICS.filter(r => !BY_NAME.has(r.name));
export const relicDef = name => BY_NAME.get(name) || RELICS.find(r => r.name === name) || null;
