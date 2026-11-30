/* Ultimate relics (Nov 30, v0.89; until v0.88 they were general and class "legendary" relics, and the code keeps the old
   names: LEGENDARIES, p.legendary, w.pick.legendary). One for each evolved form; each pushes that form further in its role
   (v0.92): damage forms hit much harder, support forms buff more and further, control forms hold enemies longer. After the
   middle boss (wave 28 of a 55-wave level, or the first boss once a hero has evolved: js/engine/legendaries.js) each player
   chooses one, for free, once per match, from one card for each of its evolved heroes on the map. They cannot be bought,
   rerolled or lost. The id is the form's id; the numbers are read where the form's attack or ultimate happens (relicOf,
   js/engine/legend-perks.js), next to its level-30 upgrade, and never repeat what an upgrade does. slot: which of the
   hero's abilities it changes (shown on the card). mods: stats for that hero only (none use it now). */
import { SOURCES } from './sources.js';
export const LEGENDARY = { offers: 3, color: SOURCES.ultimate.color };
const pc = x => +(x * 100).toFixed(2) + '%';
const L = {
  /* Damage forms: the hero hits much harder. */
  berserker: { role: 'damage', name: 'Rampage', slot: 'ultimate', more: 1, longer: 2, text: l => 'Frenzy gives +' + pc(l.more) + ' damage instead of +50%, and lasts ' + l.longer + ' seconds longer' },
  marksman:  { role: 'damage', name: 'Killing ring', slot: 'ultimate', scale: 2, text: () => 'Arrows inside the Ricochet ring deal double damage' },
  boomeranger: { role: 'damage', name: 'Razor wind', slot: 'ultimate', often: 2, more: 0.5, text: l => 'Spinning blade hits twice as often and deals +' + pc(l.more) + ' damage' },
  firemage:  { role: 'damage', name: 'Ignition', slot: 'ultimate', scale: 3, text: l => 'Inferno also hits every enemy it sets on fire for ' + l.scale + ' times a bolt' },
  lightningmage: { role: 'damage', name: 'Overcharge', slot: 'ultimate', often: 2, text: () => 'The storm strikes twice as often' },
  assassin:  { role: 'damage', name: 'Thousand cuts', slot: 'ultimate', strikes: 4, text: l => 'Each shadow clone strikes ' + l.strikes + ' times instead of twice' },
  toxicologist: { role: 'damage', name: 'Potent brew', slot: 'ultimate', wider: 2, poison: 2, text: () => 'The Poison flask puddle is twice as big, and its poison deals double damage' },
  alchemist: { role: 'damage', name: 'Unstable oil', slot: 'ultimate', every: 2, scale: 1, text: l => 'Oil puddles explode every ' + l.every + ' seconds on their own, burning or not' },
  animalic:  { role: 'damage', name: 'Alpha wolf', slot: 'ultimate', times: 2, bite: 3, text: () => 'Enrage lasts twice as long, and the wolf deals triple damage instead of double while enraged' },
  lunar:     { role: 'damage', name: 'Full moon', slot: 'ultimate', scale: 2, wider: 1.5, text: l => 'Moonfall deals double damage and smashes a ' + pc(l.wider - 1) + ' wider area' },
  archangel: { role: 'damage', name: 'Wrath of heaven', slot: 'ultimate', scale: 2, execute: 0.4, text: l => 'Judgement deals double damage, and a non-boss left under ' + pc(l.execute) + ' life dies (instead of 25%)' },
  summoner:  { role: 'damage', name: 'Demon pact', slot: 'ultimate', times: 2, cleave: 1.5, text: l => 'The Greater Demon stays twice as long and cleaves ' + pc(l.cleave - 1) + ' harder' },
  infernalist: { role: 'damage', name: 'Meteor shower', slot: 'ultimate', meteors: 3, gap: 0.3, scale: 0.5, text: l => l.meteors + ' smaller meteors follow the first, for half its damage each' },
  heretic:   { role: 'damage', name: 'Zealotry', slot: 'ultimate', more: 1, paid: 1.5, text: l => 'Heresy gives every hero +' + pc(l.more) + ' damage without paying a life, or +' + pc(l.paid) + ' when he pays one' },
  inquisitor: { role: 'damage', name: 'Final verdict', slot: 'attack', max: 15, execute: 0.25, text: l => 'Verdict stacks up to ' + l.max + ', and at ' + l.max + ' stacks a non-boss under ' + pc(l.execute) + ' life dies' },
  witchdoctor: { role: 'damage', name: 'Black swarm', slot: 'ultimate', poison: 3, wider: 2, text: () => 'Plague of locusts poisons three times as hard, and the swarm is twice as wide' },
  /* Support forms: their buffs are stronger and reach further. */
  commander: { role: 'support', name: 'Battle standard', slot: 'ultimate', wider: 2, speed: 0.2, text: l => 'Rally reaches twice as far, and the heroes in it also attack ' + pc(l.speed) + ' faster' },
  incantation: { role: 'support', name: 'Choir', slot: 'attack', wider: 0.5, speed: 0.15, text: l => 'The aura is ' + pc(l.wider) + ' wider, and heroes inside attack and cast 30% faster instead of 15%' },
  gospel:    { role: 'support', name: 'Sermon', slot: 'attack', energy: 2, wider: 2, text: () => 'Each Psalm gives 6 energy instead of 3, to heroes twice as far away' },
  occult:    { role: 'support', name: 'Dark covenant', slot: 'attack', hex: 0.15, wider: 0.3, text: l => 'Hexed enemies take 40% more damage from everyone instead of 25%, and the aura is ' + pc(l.wider) + ' wider' },
  totemist:  { role: 'support', name: 'Spirit totems', slot: 'attack', radius: 2, bless: [{ stat: 'damage', type: 'inc', value: 0.15 }, { stat: 'speed', type: 'inc', value: 0.15 }], text: l => 'Each totem gives the heroes within ' + l.radius + ' tiles of it +15% damage and +15% attack speed' },
  /* Control forms: their slows, roots, freezes and stuns last longer. */
  sentinel:  { role: 'control', name: 'Bulwark', slot: 'ultimate', stun: 1.5, text: l => 'When the Barricade falls, the enemies it held stay stunned for ' + l.stun + ' more seconds' },
  hunter:    { role: 'control', name: 'Snare traps', slot: 'ultimate', root: 3, text: l => 'Traps root the enemies they hit for ' + l.root + ' seconds' },
  coldmage:  { role: 'control', name: 'Long winter', slot: 'ultimate', freeze: 2.5, slow: 3, text: l => 'Blizzard freezes for ' + l.freeze + ' seconds instead of 1, and enemies stay slowed for ' + l.slow + ' seconds after' },
  naturist:  { role: 'control', name: 'Brambles', slot: 'attack', times: 2, root: 2, text: l => 'Thorns last twice as long, and the first enemy to step into each patch is rooted for ' + l.root + ' seconds' },
  crusader:  { role: 'control', name: 'Impale', slot: 'ultimate', stun: 2, slow: 3, text: l => 'Spear throw stuns twice as long (up to 3 seconds), and every enemy it pushes is slowed by 50% for ' + l.slow + ' seconds' },
  earthcaller: { role: 'control', name: 'Quake', slot: 'ultimate', stun: 1.5, text: l => 'Tectonic shift also stuns every enemy for ' + l.stun + ' seconds' }
};
export const LEGENDARIES = Object.fromEntries(Object.entries(L).map(([id, l]) => [id, { id, form: id, ...l, desc: l.text(l) }]));
