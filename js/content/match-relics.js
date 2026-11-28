/* Match relics: the relics offered during a match (bought with gold, js/engine/commands.js). Each one changes how a build
   plays rather than adding a few percent; there are no rarities and no duplicates. The plain stat relics (RELICS in data.js)
   are no longer offered in a match: they live on as item bonuses (js/content/items.js).
   name, group (for the list in the README), icon (assets/<icon>.png), mods(k): what it gives, k = its strength (1, or more with
   the Collector legendary, less with the Fine taste match effect), desc(k): what it does in one sentence.
   needs: hero tags the player's heroes must have between them (every one); forms: only for these forms; excludes: relics it
   cannot be taken with. Relics for some heroes only are offered when the player has them (relicFits, commands.js).
   What the effect stats do: js/engine/procs.js, world.js, ultimates.js, effects.js. */
import { EFFECT_STATS, GLOBAL_EFFECTS } from './effect-stats.js';
import { RELICS } from './data.js';

/* The price of a player's next relic: first, then times growth for each one bought (Merchant talents make it cheaper). */
export const RELIC_PRICE = { first: 400, growth: 1.6 };
/* Match relics have no rarity: one colour for their cards and chips. */
export const RELIC_COLOR = '#f2d08a';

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
export const relicDef = name => BY_NAME.get(name) || RELICS.find(r => r.name === name) || null;
