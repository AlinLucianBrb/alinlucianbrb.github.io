/* What each hero and form does in a match with its own kit (no gear, talents or relics): the effects it puts on enemies, and
   a few other things relics care about. Relics with `needs` (match-relics.js, and the stat relics in data.js) are offered only
   when the player's heroes have those between them (relicFits in commands.js, which also follows the evolution path: an
   evolved hero or one with a path counts only as that form, a basic hero with no path as itself and every form it could
   become). The relic book (js/game/relic-book.js) lists only the heroes that have them.
   Words: an effect id (js/content/combat.js AILMENTS: bleed, poison, burn, shock, freeze, root, corruption; and chill, stun),
   a damage type it deals that its tags do not show (the Totemist's flame totem: fire), and multishot (its attack hits more
   enemies with the targets stat: Split bolt). Its tags (data.js) count too: damage types, minion, melee...
   tests/hero-kits.test.mjs plays every form and checks the effects here are the ones it really puts on enemies. */

export const KITS = {
  warrior: [], berserker: ['bleed'], commander: [], sentinel: [],
  ranger: [], marksman: [], boomeranger: [], hunter: ['poison'],
  mage: ['burn', 'chill', 'shock', 'multishot'], firemage: ['burn', 'multishot'], coldmage: ['chill', 'freeze', 'multishot'], lightningmage: ['shock', 'multishot'],
  rogue: [], assassin: [], toxicologist: ['poison'], alchemist: ['burn', 'poison'],
  druid: ['root', 'multishot'], animalic: ['bleed', 'root'], naturist: ['root'], lunar: ['chill', 'root'],
  priest: ['multishot'], incantation: [], archangel: [], gospel: ['multishot'],
  warlock: ['corruption', 'multishot'], occult: [], summoner: ['corruption'], infernalist: ['burn', 'corruption'],
  paladin: ['burn'], heretic: ['burn', 'corruption'], inquisitor: [], crusader: ['stun'],
  shaman: ['shock'], witchdoctor: ['poison'], totemist: ['burn', 'chill', 'shock', 'fire'], earthcaller: ['stun']
};
/* The effects the test checks (the others a kit makes, like the Rogue's Mark or the Occult's Hex, no relic asks about). */
export const KIT_EFFECTS = ['bleed', 'poison', 'burn', 'shock', 'freeze', 'root', 'corruption', 'chill', 'stun'];
/* Groups a relic can need: ailment (the ones Cruel Streak counts), dot (damage over time: Pestilence, Embers). */
export const KIT_GROUPS = {
  ailment: ['bleed', 'burn', 'chill', 'shock', 'poison', 'corruption'],
  dot: ['bleed', 'burn', 'poison', 'corruption']
};
/* How the relic book says what a relic needs: "Offered when your heroes ..." */
export const KIT_LABEL = {
  ailment: 'cause ailments (bleed, burn, chill, shock, poison, corruption)', dot: 'deal damage over time (bleed, burn, poison, corruption)',
  bleed: 'make enemies bleed', poison: 'poison enemies', burn: 'burn enemies', shock: 'shock enemies', freeze: 'freeze enemies',
  root: 'root enemies', corruption: 'corrupt enemies', chill: 'chill enemies', stun: 'stun enemies', multishot: 'fire bolts that can hit more targets',
  minion: 'fight with minions'
};

/* Everything a hero definition (a base hero, evolvedDef's form, or a path's preview, engine/preview.js) has for `needs`: its
   tags, its kit, and the groups. */
export function kitOf(def) {
  const out = new Set([...(def.tags || []), ...(KITS[def.form || def.preview || def.id] || [])]);
  for (const g in KIT_GROUPS) if (KIT_GROUPS[g].some(x => out.has(x))) out.add(g);
  return out;
}
