/* Legendary relics (Nov 30; they were the only match relics from v0.81 to v0.87): the rare relics of a match. Each one
   changes how a build plays rather than adding a few percent; no rarity, never twice. A relic offer is one of the plain stat
   relics (RELICS in data.js, at a rarity, copies stack) or, now and then, one of these: relic luck (Four-leaf clover) makes
   them turn up more often, like the rarer rarities (relicTier).
   name, group (for the list in the README), icon (assets/<icon>.png), mods(k): what it gives, k = its strength (1, or less with
   the Fine taste match effect), desc(k): what it does in one sentence.
   needs: what the player's heroes must have between them (every one): their tags or kit words (js/content/hero-kits.js:
   burn, shock, ailment, dot...); forms: only for these forms; excludes: relics it
   cannot be taken with. Relics for some heroes only are offered when the player has them (relicFits, commands.js).
   What the effect stats do: js/engine/procs.js, world.js, ultimates.js, effects.js. */
import { EFFECT_STATS, GLOBAL_EFFECTS } from './effect-stats.js';
import { RELICS, rarityWeights } from './data.js';
import { SOURCES } from './sources.js';

/* The price of a player's next relic: (first + more x bought) x (1 + growth)^bought (Merchant talents make it cheaper).
   Since Nov 30 (v0.97) it grows by 4% a relic on top of the 12, so late relics cost far more (relic 30 about 1300, 50 about
   4600, 70 about 13800) and gold relics, which pay a fixed amount, stop paying for themselves as the match goes on. */
export const RELIC_PRICE = { first: 48, more: 12, growth: 0.04 };
export const relicPrice = n => (RELIC_PRICE.first + RELIC_PRICE.more * n) * Math.pow(1 + RELIC_PRICE.growth, n);
/* Legendary relics: their colour, and their weight next to the rarities' (Common 55, Uncommon 28, Rare 13, Epic 4). Relic luck
   multiplies it by (1 + luck) once per step above Common, as for the rarities: with no luck about 1 offer in 100. */
export const LEGENDARY_RELIC = { name: 'Legendary', weight: 1, color: SOURCES.legendary.color };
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
  R('Spreading flames', 'Damage types', 'icon_talent_fire', [fx('wildfire', 2)], { needs: ['burn'] }),
  R('Conductor', 'Damage types', 'icon_talent_lightning', [fx('conductor', 0.3)], { needs: ['fire', 'shock'] }),
  R('Permafrost', 'Damage types', 'icon_talent_cold', [fx('permafrost', 0.15)], { needs: ['chill'] }),
  R('Rot', 'Damage types', 'icon_talent_toxins', [fx('rot', 1, ['toxic'])], { needs: ['poison', 'corruption'] }),
  R('Thunderhead', 'Damage types', legacy('Thunderhead'), [fx('thunder', 0.25)], { needs: ['shock'] }),
  /* Debuffs. */
  R('Cruel Streak', 'Debuffs', 'icon_dmg_shadow', [fx('cruel', 0.04)], { needs: ['ailment'] }),
  R('Hex Mark', 'Debuffs', 'icon_dmg_holy', [fx('hexMark', 0.12)]),
  R('Pestilence', 'Debuffs', legacy('Plague'), [fx('pestilence', 2)], { needs: ['dot'] }),
  R('Embers', 'Debuffs', 'icon_dmg_fire', [fx('embers', 1)], { needs: ['dot'] }),
  /* Crits and hits. */
  R('Chain reaction', 'Crits and hits', legacy('Chain reaction'), [fx('chainHit', 0.25)]),
  R('Momentum', 'Crits and hits', legacy('Momentum'), [fx('momentum', 0.01)]),
  R('Opening Volley', 'Crits and hits', 'icon_talent_marksman', [fx('opening', 0.4)]),
  R('Precision', 'Crits and hits', legacy('Overload'), [fx('critChance', 0.25), fx('overload', 2)],
    { desc: k => '+' + +(25 * k).toFixed(1) + '% crit chance, and each 1% of crit chance above 100% gives +' + +(2 * k).toFixed(2) + '% crit damage' }),
  /* Basic attacks (v0.90). */
  R('Rhythm', 'Basic attacks', 'icon_talent_might', [fx('rhythm', 0.06)]),
  R('Steady aim', 'Basic attacks', 'icon_talent_precision', [fx('steady', 0.04)]),
  R('Ricochet shot', 'Basic attacks', legacy('Ricochet'), [fx('ricochet', 0.4)]),
  /* Placement. */
  R('Lone wolf', 'Placement', legacy('Lone wolf'), [fx('lone', 1)]),
  R('Brotherhood', 'Placement', legacy('Brotherhood'), [fx('brother', 0.25)]),
  R('Thick of battle', 'Placement', 'icon_talent_tempo', [fx('crowd', 0.05)]),
  /* Ultimates and energy. */
  R('Overflow', 'Ultimates and energy', legacy('Overflow'), [fx('overflow', 15)]),
  R('Afterglow', 'Ultimates and energy', 'icon_talent_energy', [fx('afterglow', 0.5)]),
  R('Battery', 'Ultimates and energy', 'icon_energy', [{ stat: 'energyPerSecond', type: 'inc', value: 0.4, scope: ['all'] }, fx('battery', 0.15)],
    { desc: k => 'Energy fills ' + +(40 * k).toFixed(1) + '% faster, but normal attacks deal ' + +(15 * k).toFixed(1) + '% less' }),
  R('Encore', 'Ultimates and energy', 'icon_talent_sorcery', [fx('encore', 1)]),
  R('Charged strikes', 'Ultimates and energy', 'icon_ultimate', [fx('charged', 0.03)]),
  /* Your build. */
  R('Far sight', 'Your build', legacy('Long barrels'), [{ stat: 'range', type: 'more', value: 0.3, scope: ['all'] }, fx('farSight', 0.5)],
    { desc: k => '+' + +(30 * k).toFixed(1) + '% range, and hits on enemies in the outer third of the range deal +' + +(50 * k).toFixed(1) + '%' }),
  /* Risk and reward. */
  R('Last stand', 'Risk and reward', legacy('Last stand'), [fx('lastStand', 0.05)]),
  /* Gold and growth. */
  R('Bounty Board', 'Gold and growth', 'icon_talent_fortune', [g('bountyBoard', 0.5)])
];
const BY_NAME = new Map(MATCH_RELICS.map(r => [r.name, r]));
/* A relic by name: a match relic, or one of the old ones (starting relics in old saved runs and the balance tools). */
/* The stat relics offered in a match: RELICS, except the retired ones and the old rule relics (gearOnly: Executioner, Momentum,
   Thunderhead...), which are only item bonuses now. Plain numbers only (Split bolt is the one exception). */
export const STAT_RELICS = RELICS.filter(r => !r.retired && !r.gearOnly && !BY_NAME.has(r.name));
export const relicDef = name => BY_NAME.get(name) || RELICS.find(r => r.name === name) || null;
