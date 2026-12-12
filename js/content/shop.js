/* The match shop (unlocked in act 3, js/content/unlocks.js): ground effects for tiles, a gamble, and a boss to summon for gold.
   The engine side is js/engine/shop.js (buying), tiles.js (ground effects) and boss-gimmicks.js. Prices are match gold. */
import { SUMMONS } from './rules.js';

/* Ground effects: bought for a tile, upgraded twice, there for the rest of the match. They work for their owner's hero
   standing on the tile. values: one per level.
   - greed: gold from that hero's kills is multiplied;
   - conduit: that share of the stats of the owner's heroes on the 8 tiles around it moves to the hero inside (they lose it):
     damage, the three attributes, crits and penetration; not range, speed or energy. */
export const TILE_EFFECTS = {
  greed:   { name: 'Greed',   color: '#f2b84b', values: [2, 2.5, 3], text: x => '×' + x + ' gold from the kills of its hero' },
  conduit: { name: 'Conduit', color: '#b58cf0', values: [0.5, 0.6, 0.7], text: x => 'Its hero gains ' + Math.round(x * 100) + '% of the damage, attributes, crit and penetration of your heroes next to it' }
};
export const TILES = { max: 4, first: 300, more: 150, upgrade: [400, 800], levels: 3 };

/* Gambling: `first` gold, `more` for each one before it this match, at most perWave times a wave. Chances are in %.
   It never takes a relic (Nov 30: the old 15% "lose a relic" went to a relic and the jackpot). Dec 12 notes: 40% nothing,
   20% jackpot, 20% two relics, 20% curse (no single relic any more). An outcome that cannot happen becomes `otherwise`. */
export const GAMBLE = { first: 150, more: 50, perWave: 3 };
export const OUTCOMES = [
  { id: 'nothing', chance: 40, text: 'Nothing' },
  { id: 'jackpot', chance: 20, text: 'Jackpot: 4× your gold back' },
  { id: 'two',     chance: 20, text: 'Two relics' },
  { id: 'curse',   chance: 20, text: 'Cursed: next wave +30% life, ×2 gold', otherwise: 'nothing' }
];
export const JACKPOT = 4;
export const CURSE = { life: 0.3, gold: 1 };          /* per curse on the same wave: they add up */

/* Summoned bosses: one at a time joins the wave, then `cooldown` waves must pass. Each one after the first has `life` more
   life and pays `pay` more. No items, not a kill. kinds: enemy types (enemies.js), what each does is in boss-gimmicks.js. */
export const SUMMON_BOSS = { cooldown: SUMMONS.cooldown, gold: 300, perWave: 30, life: 0.15, pay: 0.25,   /* Nov 23: twice the prize (was 150 + 15 a wave) */
  kinds: {
    bossSplitter: { name: 'Splitter', text: 'Splits into two halves at half its life.' },
    bossCharger:  { name: 'Charger',  text: 'Speeds up as it loses life.' },
    bossWarded:   { name: 'Warded',   text: 'Every 5s: 75% resist to the damage type that hurt it most.' },
    bossThief:    { name: 'Thief',    text: 'Steals 10 gold every 3s; pays it back ×2 when killed.' },
    bossBlinker:  { name: 'Blinker',  text: 'Jumps 2 tiles forward at 75%, 50% and 25% life.' }
  } };
export const summonReward = (wave, before) => Math.floor((SUMMON_BOSS.gold + SUMMON_BOSS.perWave * wave) * Math.pow(1 + SUMMON_BOSS.pay, before));
