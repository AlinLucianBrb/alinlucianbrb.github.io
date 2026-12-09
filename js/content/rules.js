/* The rules the server also has to know, in ONE place. The game reads them from here, and tools/rules-sql.mjs writes the
   database's copy from them (the rule_* functions in supabase-*.sql), so the two can never drift apart. Change a number
   here, run `npm run sql`, then run supabase-update.sql. Content the server needs (heroes, item types, item bonuses, the
   talent tree) is copied the same way by tools/content-sql.mjs; item rolls use ROLL and SELL in items.js, rarities and
   levels (STAGES) data.js. */

/* FOR TESTING: true opens every level, Endless and everything the acts unlock, for every player, in the game and on the server.
   The levels a player has really cleared are still kept as before. Back to normal: false, `npm run sql`, supabase-update.sql. */
export const UNLOCK_ALL = true;
/* What the game asks (the tests switch it off to check the locks). */
export const TESTING = { unlockAll: UNLOCK_ALL };

/* Account levels: XP needed to go from level L to L + 1, and the top level (each level is a talent point: 100 talents). */
export const ACCOUNT = { xpBase: 50, xpPerLevel: 50, maxLevel: 100 };
export const xpNeed = level => ACCOUNT.xpBase + level * ACCOUNT.xpPerLevel;

/* What a match pays into the account: XP per wave reached and per kill, gold per wave (talents add their bonus on top). */
export const REWARDS = { xpPerWave: 10, xpPerKill: 1, goldPerWave: 5 };
/* bonus: the reward bonuses from talents, { gold, xp } as fractions (see rewardBonus in js/content/talents.js). */
export const runRewards = (waves, kills, bonus = {}) => ({
  xp: Math.round((waves * REWARDS.xpPerWave + kills * REWARDS.xpPerKill) * (1 + (bonus.xp || 0))),
  gold: Math.round(waves * REWARDS.goldPerWave * (1 + (bonus.gold || 0)))
});

/* Waves: how many enemies wave w has, and the seconds between two of them. */
export const WAVES = { base: 5, perWave: 2 };
export const waveCount = w => WAVES.base + w * WAVES.perWave;
export const SPAWN = { start: 0.85, perWave: 0.02, min: 0.35 };
export const spawnDelay = w => Math.max(SPAWN.min, SPAWN.start - w * SPAWN.perWave);
/* The most kills a run that reached `waves` can have: every enemy of every wave (the waves add up to base x W + per x W(W+1)/2). */
export const killCap = waves => WAVES.base * waves + WAVES.perWave * waves * (waves + 1) / 2;

/* Bosses: the last wave of every level, and the middle wave too from level middleFromStage on. */
export const BOSSES = { middleFromStage: 3 };
/* Bosses summoned from the match shop (js/content/shop.js): one, then `cooldown` waves must pass (the first can come on
   wave 1). Each one killed counts as a boss (achievements) and, at the end of the match, gives an item (itemChance) or
   Rough Stone as a boss does (Dec 9 notes). summonCap: the most a run that reached `waves` can have killed. */
export const SUMMONS = { cooldown: 5, itemChance: 0.5 };
export const summonCap = waves => (waves >= 1 ? Math.floor((waves - 1) / SUMMONS.cooldown) + 1 : 0);
/* Endless (one per zone, after the last level): bosses every bossEvery waves, the special enemies again every `special` waves, and
   items at the bracket of waves reached (`bracket` waves wide, never below minItemLevel). It stops at maxWaves. */
export const ENDLESS_RULES = { maxWaves: 1000, bossEvery: 10, special: 55, bracket: 25, minItemLevel: 75 };
/* The item levels a run that reached `waves` can drop: [lowest, highest]. 500 waves: 475 to 500. */
export function endlessBracket(waves) {
  const low = ENDLESS_RULES.bracket * (Math.ceil(Math.max(1, waves) / ENDLESS_RULES.bracket) - 1);
  return [Math.max(ENDLESS_RULES.minItemLevel, low), Math.max(ENDLESS_RULES.minItemLevel, Math.min(waves, low + ENDLESS_RULES.bracket))];
}
export const isBossWave = (wave, stage) => stage.endless ? wave > 0 && wave % ENDLESS_RULES.bossEvery === 0 : wave === stage.waves || (stage.n >= BOSSES.middleFromStage && wave === Math.round(stage.waves / 2));

/* Special enemies (enemies.js has what each one does): the waves each kind comes on, and how many of that wave's enemies
   they replace (wave sizes stay the same). */
export const SPECIALS = {
  stunner:  { waves: [7, 27, 47],  count: 4 },
  tough:    { waves: [13, 43],     count: 4 },
  immune:   { waves: [18, 28, 38], count: 8 },
  regener:  { waves: [22, 52],     count: 6 },
  summoner: { waves: [27],         count: 3 }
};
/* The special enemies of a wave, in the order they come, spread evenly: the kinds take turns when a wave has several. */
export function specialsOf(wave, stage = null) {
  if (stage && stage.endless) wave = (wave - 1) % ENDLESS_RULES.special + 1;
  const list = [];
  for (const [id, s] of Object.entries(SPECIALS)) if (s.waves.includes(wave)) for (let k = 0; k < s.count; k++) list.push({ id, at: (k + 0.5) / s.count });
  return list.sort((a, b) => a.at - b.at).map(x => x.id);
}

/* Anti-cheat timing: a finished run must have lasted at least `floor` seconds, and at least `share` of the time its waves
   take to spawn (at 1x; the game runs up to 3x). */
export const MIN_RUN = { floor: 15, share: 0.25 };
export const minRunSeconds = waves => {
  let t = 0;
  for (let w = 1; w <= waves; w++) t += MIN_RUN.share * (waveCount(w) - 1) * spawnDelay(w);   /* the first enemy comes at once */
  return t;
};

/* Item drops at the end of a match: a win always drops one; a loss has lossChance x (waves reached / waves in the level).
   Every boss defeated adds one. A player can hold at most maxItems. */
export const DROPS = { lossChance: 0.5, maxItems: 200 };

/* Co-op: up to maxPlayers in a lobby; enemy life is multiplied by the number of players (2 players x2, 3 x3, 4 x4). */
export const COOP = { maxPlayers: 4, hpPerPlayer: 1 };
export const coopHpMult = players => 1 + COOP.hpPerPlayer * (Math.max(1, players) - 1);
