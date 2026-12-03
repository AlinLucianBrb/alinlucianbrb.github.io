/* Match effects (from act 4, js/content/unlocks.js): after clearing the waves in MATCH_PICKS (endless has its own) the players choose one of three, or
   none, for the rest of the match; each is good and bad at once, and none comes twice. In co-op everyone votes. The engine side
   is js/engine/match-effects.js.
   mods: modifiers for every hero. flags: what the engine reads from w.fxm (FX_BASE); numbers multiply, true switches on.
   once: something done at the moment it is chosen. */
export const MATCH_PICKS = { waves: [15, 30, 45], endless: [10, 20, 30], offers: 3, seconds: 20 };   /* seconds: how long a co-op vote stays open */
const all = (stat, type, value) => ({ stat, type, value, scope: ['all'] });
export const MATCH_EFFECTS = {
  finetaste:  { name: 'Fine taste',   good: 'All relics are Epic from now on', bad: 'Relics from now on are 35% weaker', flags: { allEpic: true, relicPower: 0.65 } },
  meltingpot: { name: 'Melting pot',  good: '+1% damage for every relic you have, now and later', bad: 'You lose a random relic', once: 'melt', perRelic: 0.01 },   /* 6% before Dec 3: with ~50 relics by the end it was +300% */
  glass:      { name: 'Glass cannon', good: 'Heroes deal +40% damage', bad: 'Enemies that get through cost double lives', mods: [all('damage', 'more', 0.4)], flags: { leak: 2 } },
  adrenaline: { name: 'Adrenaline',   good: 'Heroes attack and cast 25% faster', bad: 'Enemies are 20% faster', mods: [all('speed', 'more', 0.25), all('castSpeed', 'more', 0.25)], flags: { enemySpeed: 1.2 } },
  giants:     { name: 'Giants',       good: 'Double gold and XP per kill', bad: 'Half as many enemies, each with 2.3 times the life', flags: { half: true, life: 2.3, killGold: 2, xp: 2 } },
  bloodmoney: { name: 'Blood money',  good: '+60% gold from kills', bad: 'No gold for clearing waves and no interest', flags: { killGold: 1.6, noWaveGold: true } },
  hoarder:    { name: 'Hoarder',      good: 'Every 3rd relic you take from now on counts twice', bad: 'Relics cost 20% more', flags: { hoard: true, relicCost: 1.2 } }
};
/* A match with no effects. */
export const FX_BASE = { allEpic: false, relicPower: 1, leak: 1, enemySpeed: 1, half: false, life: 1, killGold: 1, xp: 1, noWaveGold: false, hoard: false, relicCost: 1 };
/* Hoarder: every `every`th relic taken from then on counts twice. */
export const HOARD = { every: 3 };
