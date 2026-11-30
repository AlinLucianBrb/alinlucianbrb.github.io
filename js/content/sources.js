/* Where a bonus comes from. Each kind of reward has its own label and colour on every card and tooltip, so the player can
   tell at a glance what gave it. Stat relics take their rarity's colour (RARITIES, data.js) and a level-30 upgrade takes
   its hero's colour, so those two have no colour here. */
export const SOURCES = {
  relic: { label: 'Relic' },
  legendary: { label: 'Legendary relic', color: '#ff9a3c' },
  ultimate: { label: 'Ultimate relic', color: '#ff4d4d' },
  boon: { label: 'Boon', color: '#3fd0c0' },
  upgrade: { label: 'Level-30 upgrade' }
};
