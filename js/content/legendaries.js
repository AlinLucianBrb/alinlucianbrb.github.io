/* Ultimate relics (Nov 30, v0.89; until v0.88 they were general and class "legendary" relics, and the code keeps the old
   names: LEGENDARIES, p.legendary, w.pick.legendary). One for each evolved form, powering up that form's basic attack
   (slot 'attack') or its ultimate (slot 'ultimate'). After the first boss wave (wave 28 of a 55-wave level, or the first boss
   once a hero has evolved: js/engine/legendaries.js) each player chooses one, for free, once per match, from one card for each of its evolved heroes on the map. They cannot be bought,
   rerolled or lost. The id is the form's id; the numbers are used where the form's attack or ultimate happens (relicOf,
   js/engine/legend-perks.js), next to its level-30 upgrade, and never repeat what an upgrade does.
   vs/more, full, extraStack: shapes the passives also use (js/engine/synergy.js). mods: stats for that hero only. */
import { SOURCES } from './sources.js';
export const LEGENDARY = { offers: 3, color: SOURCES.ultimate.color };
const pc = x => +(x * 100).toFixed(2) + '%';
const L = {
  /* Warrior */
  berserker: { name: 'Rampage', slot: 'ultimate', radius: 80, speed: 0.25, text: l => 'Frenzy also gives the heroes within 2 tiles +' + pc(l.speed) + ' attack speed while it lasts' },
  commander: { name: 'Sword rain', slot: 'attack', every: 4, swords: 3, spread: 0.35, text: l => 'Every ' + l.every + 'th throw launches ' + l.swords + ' swords in a fan' },
  sentinel:  { name: 'Bulwark', slot: 'ultimate', seconds: 3, more: 0.5, text: l => 'Enemies stopped by the Barricade take +' + pc(l.more) + ' damage from everyone for ' + l.seconds + ' seconds' },
  /* Hunter */
  marksman:  { name: 'Split arrow', slot: 'attack', every: 4, arrows: 3, spread: 0.3, text: l => 'Every ' + l.every + 'th shot is ' + l.arrows + ' piercing arrows in a fan' },
  boomeranger: { name: 'Serrated edge', slot: 'attack', mods: [{ stat: 'bleedChance', type: 'flat', value: 1 }], text: () => 'Boomerang hits always make enemies bleed' },
  hunter:    { name: 'Snare traps', slot: 'ultimate', root: 2, scale: 2, text: l => 'Traps deal twice the damage and root the enemies they hit for ' + l.root + ' seconds' },
  /* Mage */
  firemage:  { name: 'Kindling', slot: 'attack', vs: ['burn'], more: 0.5, text: l => 'Bolts deal +' + pc(l.more) + ' damage to burning enemies' },
  coldmage:  { name: 'Frostbreak', slot: 'attack', vs: ['freeze'], more: 2, text: () => 'Hits deal triple damage to frozen enemies (Blizzard freezes them all)' },
  lightningmage: { name: 'Overcharge', slot: 'ultimate', times: 2, text: () => 'The storm lasts twice as long' },
  /* Rogue */
  assassin:  { name: 'Ambush', slot: 'attack', full: 1, text: () => 'Strikes on an enemy at full life deal double damage' },
  toxicologist: { name: 'Venom blades', slot: 'attack', extraStack: { ailment: 'poison', vs: null }, text: () => 'Each poison she inflicts adds 2 stacks at once' },
  alchemist: { name: 'Unstable oil', slot: 'ultimate', every: 2, scale: 1, text: l => 'Oil puddles explode every ' + l.every + ' seconds on their own, burning or not' },
  /* Druid */
  animalic:  { name: 'Alpha wolf', slot: 'attack', reach: 2, text: () => 'The wolf always bites twice as far, as when enraged' },
  naturist:  { name: 'Brambles', slot: 'attack', times: 2, root: 1, text: l => 'Thorns last twice as long, and the first enemy to step into each patch is rooted for ' + l.root + ' second' },
  lunar:     { name: 'Full moon', slot: 'ultimate', freeze: 1, text: l => 'Moonfall freezes the enemies it hits for ' + l.freeze + ' second' },
  /* Priest */
  incantation: { name: 'Choir', slot: 'attack', slow: 0.2, wider: 0.1, text: l => 'The aura slows enemies inside by ' + pc(l.slow) + ', and is ' + pc(l.wider) + ' wider for each other hero inside it' },
  archangel: { name: 'Lance of heaven', slot: 'attack', every: 3, scale: 2, width: 2, text: l => 'Every ' + l.every + 'rd lance is twice as wide and deals double damage' },
  gospel:    { name: 'Miracle', slot: 'ultimate', sanctuary: 2, times: 2, text: l => 'Sanctuary turns back ' + l.sanctuary + ' enemies a wave, and Conversion lasts twice as long' },
  /* Warlock */
  occult:    { name: 'Spreading hex', slot: 'ultimate', seconds: 4, text: l => 'During Doom, the explosions Hex every enemy they hit for ' + l.seconds + ' seconds' },
  summoner:  { name: 'Demon pact', slot: 'ultimate', times: 2, text: () => 'The Greater Demon stays twice as long' },
  infernalist: { name: 'Meteor shower', slot: 'ultimate', meteors: 3, gap: 0.3, scale: 0.5, text: l => l.meteors + ' smaller meteors follow the first, for half its damage each' },
  /* Paladin */
  heretic:   { name: 'Martyr', slot: 'attack', per: 0.06, text: l => 'The flail grows ' + pc(l.per) + ' stronger for each life lost (instead of 3%)' },
  inquisitor: { name: 'Final verdict', slot: 'attack', max: 15, execute: 0.25, text: l => 'Verdict stacks up to ' + l.max + ', and at ' + l.max + ' stacks a non-boss under ' + pc(l.execute) + ' life dies' },
  crusader:  { name: 'Lance storm', slot: 'ultimate', spears: 3, spread: 0.45, text: l => 'He throws ' + l.spears + ' spears in a fan' },
  /* Shaman */
  witchdoctor: { name: 'Toxic darts', slot: 'attack', extraStack: { ailment: 'poison', vs: null }, text: () => 'Each dart adds 2 poison stacks at once' },
  totemist:  { name: 'Ancient totems', slot: 'ultimate', times: 2, pulses: 5, text: l => 'Totems last twice as long, and Totem surge pulses ' + l.pulses + ' times' },
  earthcaller: { name: 'Quake', slot: 'ultimate', delay: 1, text: l => 'Tectonic shift heaves a second time ' + l.delay + ' second later' }
};
export const LEGENDARIES = Object.fromEntries(Object.entries(L).map(([id, l]) => [id, { id, form: id, ...l, desc: l.text(l) }]));
