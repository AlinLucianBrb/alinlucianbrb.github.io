/* How each damage type and each ailment looks in the code-drawn effects (js/game/juice.js). Data only: a recipe says which
   pixel piece to throw (kind), its colour (c), its size (n for lumps, flames, shards and bubbles; a for glints), how many,
   how it moves (vx sideways, vz up, in world px a second, as [min, max]; g gravity; drag) and how many pictures it lives
   (life, in steps of 1/12 s). To add a type or an ailment: add a line here. */

/* A small spray where a hit lands, by the hit's damage type (also thrown, three times over, when it kills). */
export const TYPE_HIT = {
  physical:  { kind: 'glint',  c: '#e8e4da', a: 1, count: 2, vx: [-60, 60], vz: [20, 60], drag: 4, life: [2, 3] },
  fire:      { kind: 'flame',  c: '#ff9a3c', n: 2, count: 3, vx: [-25, 25], vz: [40, 90], drag: 2, life: [4, 6] },
  cold:      { kind: 'shard',  c: '#a8dcff', n: 2, count: 3, vx: [-70, 70], vz: [40, 100], g: 420, life: [4, 6] },
  toxic:     { kind: 'bubble', c: '#8fdc4a', n: 1, count: 2, vx: [-15, 15], vz: [25, 50], drag: 1, life: [5, 7] },
  lightning: { kind: 'spark',  c: '#c9a8ff', count: 2, vx: [-90, 90], vz: [-40, 80], drag: 6, life: [2, 3] },
  holy:      { kind: 'glint',  c: '#ffe08a', a: 2, count: 2, vx: [-20, 20], vz: [40, 80], drag: 2, life: [3, 5] },
  shadow:    { kind: 'puff',   c: '#6a3fa0', n: 2, count: 2, vx: [-15, 15], vz: [20, 45], drag: 1, life: [4, 6] },
  arcane:    { kind: 'glint',  c: '#d58cff', a: 1, count: 3, vx: [-50, 50], vz: [20, 70], drag: 3, life: [3, 4] }
};

/* The Spirit death in the colour of the blow that killed: the silhouette's tint and its ring. */
export const SPIRIT = {
  physical: { body: '#ffe7a0', ring: '#ffc94a' }, fire: { body: '#ffc48a', ring: '#ff8a3d' }, cold: { body: '#d2eeff', ring: '#8fd3ff' },
  toxic: { body: '#d2f2a0', ring: '#8fdc4a' }, lightning: { body: '#e6d6ff', ring: '#b48cff' }, holy: { body: '#fff2c0', ring: '#ffe08a' },
  shadow: { body: '#c8a8e8', ring: '#8a5cc8' }, arcane: { body: '#f2c4ff', ring: '#d58cff' }
};

/* Ailments on an enemy's body: rate pieces a second while it lasts (fewer when sped up or busy). Freeze (an icy tint) and
   stun (stars round the head) are drawn on the enemy instead (juice.js drawEnemyFx). */
export const AIL_LOOK = {
  burn:       { kind: 'flame',  c: '#ff8a3d', n: 2, rate: 7, vx: [-8, 8], vz: [30, 60], drag: 1, life: [3, 5] },
  wildfire:   { kind: 'flame',  c: '#ffb43a', n: 3, rate: 5, vx: [-8, 8], vz: [30, 60], drag: 1, life: [3, 5] },
  poison:     { kind: 'bubble', c: '#8fdc4a', n: 1, rate: 3, vx: [-6, 6], vz: [18, 36], drag: 1, life: [5, 8] },
  corruption: { kind: 'bubble', c: '#9a5cd0', n: 1, rate: 3, vx: [-6, 6], vz: [18, 36], drag: 1, life: [5, 8] },
  bleed:      { kind: 'drop',   c: '#d0382c', rate: 3, vx: [-10, 10], vz: [0, 20], g: 260, life: [4, 6] },
  oiled:      { kind: 'drop',   c: '#6a5028', rate: 1.5, vx: [-6, 6], vz: [0, 10], g: 200, life: [4, 6] },
  chill:      { kind: 'glint',  c: '#bfe6ff', a: 1, rate: 3, vx: [-10, 10], vz: [-25, -5], life: [4, 6] },
  frostbite:  { kind: 'shard',  c: '#8fd3ff', n: 1, rate: 3, vx: [-10, 10], vz: [-20, 0], life: [4, 6] },
  shock:      { kind: 'spark',  c: '#e6d26a', rate: 4, vx: [-40, 40], vz: [-20, 30], drag: 6, life: [2, 3] },
  hex:        { kind: 'puff',   c: '#6b3fa0', n: 1, rate: 2.5, vx: [-6, 6], vz: [14, 28], drag: 1, life: [5, 7] },
  doom:       { kind: 'puff',   c: '#3c1460', n: 2, rate: 3, vx: [-6, 6], vz: [14, 28], drag: 1, life: [5, 7] },
  verdict:    { kind: 'glint',  c: '#ffe08a', a: 1, rate: 1.5, vx: [-6, 6], vz: [20, 40], drag: 1, life: [4, 6] },
  purge:      { kind: 'glint',  c: '#fff6c8', a: 1, rate: 1.5, vx: [-6, 6], vz: [20, 40], drag: 1, life: [4, 6] }
};
/* The tint a frozen enemy wears, and the stars round a stunned one's head. */
export const FROZEN = '#bfe6ff', STUN_STARS = '#ffe08a';

/* The colours of single moments: a finishing blow, a summoner calling, a shield breaking, kit moments, a hero landing. */
export const MOMENT = {
  execute: '#ff5a48', summon: '#8a4cc8', shield: '#c8a0ff', slam: '#c8b48c', sanctuary: '#ffe08a', heresy: '#d04a3a', heresyPaid: '#ff8a3d',
  tectonic: '#9a7a50', trap: '#d8d8d0', land: '#bfae8c', heroStun: '#ffe08a'
};

/* Projectile trails: the colour of the shot's damage type (a fading line of pixels behind it). */
export const TRAIL = { physical: '#d8d0c0', fire: '#ff9a3c', cold: '#a8dcff', toxic: '#8fdc4a', lightning: '#c9a8ff', holy: '#ffe08a', shadow: '#8a5cc8', arcane: '#d58cff' };
/* A hit armour or a resistance mostly stopped (half or more): a dull grey clink instead of the type's spray. */
export const BLOCKED = { share: 0.5, c: '#b8bcc4' };
/* Summoned bosses' abilities and other enemy moments: a split, the enrage glow, a ward (in the colour of the type it now
   resists: TRAIL), stolen gold, a blink, healing. */
export const BOSS_LOOK = { split: '#e0a0ff', enrage: '#ff4a30', steal: '#ffc94a', blink: '#b8a8ff', heal: '#7ee08a' };
/* Rewards and the end: a legendary relic, the gamble's results, Second Chance, a boss prize. */
export const REWARD = { legendary: '#ffb43a', gambleWin: '#ffe08a', gambleLoss: '#9a9488', curse: '#8a4cc8', saved: '#fff0b0', win: '#ffe08a' };
